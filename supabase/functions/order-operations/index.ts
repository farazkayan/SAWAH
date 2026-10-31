import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-guest-session-id",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const FIRST_FRAME_PRICE = 499;
const ADDITIONAL_FRAME_PRICE = 400;
const SAVINGS_PER_ADDITIONAL_FRAME = 99;
const FREE_DELIVERY_THRESHOLD = 5000;

const DELIVERY_RATES = {
  dhaka: { standard: 120, express: 250 },
  outside: { standard: 220, express: 380 },
} as const;

function calculateAuthoritativeSubtotal(frameCount: number): number {
  if (frameCount <= 0) return 0;
  return FIRST_FRAME_PRICE + (frameCount - 1) * ADDITIONAL_FRAME_PRICE;
}

function calculateAuthoritativeDeliveryFee(
  subtotal: number,
  cityZone: "dhaka" | "outside",
  speed: "standard" | "express"
): number {
  const isFreeEligible = subtotal >= FREE_DELIVERY_THRESHOLD;
  if (isFreeEligible && speed === "standard" && cityZone === "dhaka") {
    return 0;
  }
  const baseRate = DELIVERY_RATES[cityZone][speed];
  if (isFreeEligible) {
    if (cityZone === "dhaka" && speed === "express") {
      return Math.max(0, baseRate - DELIVERY_RATES.dhaka.standard);
    }
    if (cityZone === "outside") {
      return Math.max(80, baseRate - DELIVERY_RATES.dhaka.standard);
    }
  }
  return baseRate;
}

function validateBangladeshiPhone(input: string): { valid: boolean; normalized: string } {
  const cleaned = (input || "").replace(/[\s-]/g, "");
  const regex = /^(?:\+?88)?(01[3-9]\d{8})$/;
  const match = cleaned.match(regex);
  if (!match) {
    return { valid: false, normalized: "" };
  }
  return { valid: true, normalized: match[1] };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    // Check auth
    const authHeader = req.headers.get("Authorization");
    let requestingUser = null;
    let isAdmin = false;

    if (authHeader) {
      const token = authHeader.replace("Bearer ", "");
      const { data: { user } } = await supabaseAdmin.auth.getUser(token);
      requestingUser = user;
      if (user) {
        const { data: adminRecord } = await supabaseAdmin
          .from("admin_users")
          .select("id, role")
          .eq("user_id", user.id)
          .maybeSingle();
        isAdmin = !!adminRecord;
      }
    }

    const body = await req.json();
    const { action } = body;

    // 1. CALCULATE PRICING (AUTHORITATIVE SERVER-SIDE)
    if (action === "calculate-pricing") {
      const { items = [], cityZone = "dhaka", deliverySpeed = "standard" } = body;

      let totalFrames = 0;
      for (const item of items) {
        const qty = Number(item.quantity) || 0;
        const multiplier = item.frameCount && item.frameCount > 0 ? item.frameCount : 1;
        totalFrames += Math.max(0, qty * multiplier);
      }

      const subtotal = calculateAuthoritativeSubtotal(totalFrames);
      const savings = totalFrames > 1 ? (totalFrames - 1) * SAVINGS_PER_ADDITIONAL_FRAME : 0;
      const deliveryFee = calculateAuthoritativeDeliveryFee(subtotal, cityZone, deliverySpeed);
      const grandTotal = subtotal + deliveryFee;

      return new Response(
        JSON.stringify({
          success: true,
          totalFrames,
          subtotal,
          savings,
          deliveryFee,
          grandTotal,
          qualifiesForFreeDelivery: subtotal >= FREE_DELIVERY_THRESHOLD,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. CREATE ORDER
    if (action === "create-order") {
      const {
        items = [],
        shippingAddress,
        deliverySpeed = "standard",
        paymentMethod = "cash_on_delivery",
        specialNotes,
        manualOrderData, // For admin-created manual orders
      } = body;

      // Handle Admin Manual Order
      if (isAdmin && manualOrderData) {
        const {
          customerName,
          phone,
          address,
          district = "Dhaka",
          productType = "A4 Framed Glossy Print",
          frameColor = "Black",
          designSelected = "Standard Print",
          quantity = 1,
          unitPrice = 480,
          totalPrice,
          deliveryCharge = 60,
          grandTotal,
          amountReceived = 0,
          balanceDue,
          deliveryMethod = "Courier (Pathao)",
          estimatedDeliveryDate,
          paymentStatus = "Unpaid",
          packagingChecklist = [],
          notes,
        } = manualOrderData;

        // Atomically acquire next SW-XXXX
        const { data: seqData, error: seqErr } = await supabaseAdmin.rpc("next_order_reference");
        if (seqErr || !seqData) {
          throw new Error(`Failed to generate order reference: ${seqErr?.message || "Sequence error"}`);
        }

        const orderNumber = seqData.order_number;
        const orderId = seqData.order_id;

        const calculatedTotal = totalPrice || (quantity * unitPrice);
        const calculatedGrand = grandTotal || (calculatedTotal + deliveryCharge);
        const calculatedBalance = balanceDue !== undefined ? balanceDue : (calculatedGrand - amountReceived);

        const { data: order, error: insertOrderErr } = await supabaseAdmin
          .from("orders")
          .insert({
            id: orderId,
            order_number: orderNumber,
            user_id: null,
            customer_name: customerName,
            phone: phone,
            address: address,
            district: district,
            city_zone: district.toLowerCase().includes("dhaka") ? "dhaka" : "outside",
            delivery_method: deliveryMethod,
            delivery_speed: "standard",
            payment_method: "cash_on_delivery",
            payment_status: paymentStatus,
            status: "Pending",
            quantity: quantity,
            unit_price: unitPrice,
            total_price: calculatedTotal,
            bundle_savings: 0,
            delivery_charge: deliveryCharge,
            grand_total: calculatedGrand,
            amount_received: amountReceived,
            balance_due: calculatedBalance,
            packaging_checklist: packagingChecklist,
            special_notes: notes || specialNotes || null,
            estimated_delivery_date: estimatedDeliveryDate || null,
            product_type: productType,
            frame_color: frameColor,
            design_selected: designSelected,
            created_by: requestingUser?.email || "admin",
          })
          .select()
          .single();

        if (insertOrderErr) {
          throw insertOrderErr;
        }

        // Insert primary relational order item
        await supabaseAdmin.from("order_items").insert({
          order_id: orderId,
          product_id: "manual-frame",
          product_name: productType,
          frame_finish: frameColor.toLowerCase().includes("white") ? "white" : "black",
          orientation: "portrait",
          quantity: quantity,
          unit_price: unitPrice,
          total_price: calculatedTotal,
          design_selected: designSelected,
        });

        return new Response(
          JSON.stringify({ success: true, order }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Handle Customer Storefront Online Order (Authenticated or Guest)
      if (!items || items.length === 0) {
        return new Response(
          JSON.stringify({ error: "Cart cannot be empty" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (!shippingAddress || !shippingAddress.fullName || !shippingAddress.addressLine) {
        return new Response(
          JSON.stringify({ error: "Complete shipping details are required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const phoneCheck = validateBangladeshiPhone(shippingAddress.phoneNumber);
      if (!phoneCheck.valid) {
        return new Response(
          JSON.stringify({ error: "Please provide a valid 11-digit Bangladeshi mobile number" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Calculate server-side totals
      let totalFrames = 0;
      for (const item of items) {
        const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
        const multiplier = item.frameCount && item.frameCount > 0 ? item.frameCount : 1;
        totalFrames += qty * multiplier;
      }

      const verifiedSubtotal = calculateAuthoritativeSubtotal(totalFrames);
      const verifiedSavings = totalFrames > 1 ? (totalFrames - 1) * SAVINGS_PER_ADDITIONAL_FRAME : 0;
      const cityZone = shippingAddress.cityZone === "outside" ? "outside" : "dhaka";
      const verifiedDeliveryFee = calculateAuthoritativeDeliveryFee(verifiedSubtotal, cityZone, deliverySpeed);
      const verifiedGrandTotal = verifiedSubtotal + verifiedDeliveryFee;

      // Acquire next SW-XXXX reference
      const { data: seqData, error: seqErr } = await supabaseAdmin.rpc("next_order_reference");
      if (seqErr || !seqData) {
        throw new Error(`Failed to generate order reference: ${seqErr?.message || "Sequence error"}`);
      }

      const orderNumber = seqData.order_number;
      const orderId = seqData.order_id;

      // Master order row
      const { data: newOrder, error: orderInsertErr } = await supabaseAdmin
        .from("orders")
        .insert({
          id: orderId,
          order_number: orderNumber,
          user_id: requestingUser?.id || null,
          customer_name: shippingAddress.fullName.trim(),
          phone: phoneCheck.normalized,
          address: shippingAddress.addressLine.trim(),
          district: cityZone === "dhaka" ? "Dhaka Metropolitan" : "Outside Dhaka",
          city_zone: cityZone,
          delivery_method: `Courier (${cityZone === "dhaka" ? "Pathao / Paperfly" : "Steadfast"})`,
          delivery_speed: deliverySpeed,
          payment_method: paymentMethod,
          payment_status: "Unpaid",
          status: "Pending",
          quantity: totalFrames,
          unit_price: FIRST_FRAME_PRICE,
          total_price: verifiedSubtotal,
          bundle_savings: verifiedSavings,
          delivery_charge: verifiedDeliveryFee,
          grand_total: verifiedGrandTotal,
          amount_received: 0,
          balance_due: verifiedGrandTotal,
          packaging_checklist: [false, false, false, false, false, false],
          special_notes: specialNotes || shippingAddress.specialNotes || null,
          estimated_delivery_date: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10),
          product_type: items[0]?.name || "A4 Framed Contemporary Art",
          frame_color: items[0]?.frameFinish === "white" ? "White" : "Black",
          design_selected: items[0]?.isCustomFrame ? "Custom Customer Artwork" : (items[0]?.name || "Standard"),
          created_by: requestingUser ? "customer-account" : "guest-checkout",
        })
        .select()
        .single();

      if (orderInsertErr) {
        throw orderInsertErr;
      }

      // Relational order_items
      const relationalItems = items.map((item: any) => ({
        order_id: orderId,
        product_id: item.productId || "a4-frame",
        product_name: item.name || "A4 Frame",
        frame_finish: item.frameFinish === "white" ? "white" : "black",
        orientation: item.orientation === "landscape" ? "landscape" : "portrait",
        quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
        unit_price: Number(item.price) || FIRST_FRAME_PRICE,
        total_price: (Number(item.price) || FIRST_FRAME_PRICE) * Math.max(1, Math.floor(Number(item.quantity) || 1)),
        is_custom_frame: !!item.isCustomFrame,
        custom_artwork_id: item.customArtworkId || null,
        custom_thumbnail_url: item.customThumbnailUrl || null,
        custom_crop: item.customCrop || null,
        design_selected: item.name || "A4 Contemporary Frame",
      }));

      const { error: itemsErr } = await supabaseAdmin.from("order_items").insert(relationalItems);
      if (itemsErr) {
        console.error("Order items insertion error:", itemsErr);
      }

      // Clear saved cart for authenticated user
      if (requestingUser) {
        const { data: cart } = await supabaseAdmin
          .from("saved_carts")
          .select("id")
          .eq("user_id", requestingUser.id)
          .maybeSingle();

        if (cart) {
          await supabaseAdmin.from("saved_cart_items").delete().eq("cart_id", cart.id);
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          order: newOrder,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: `Unknown action: ${action}` }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("order-operations edge function error:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
