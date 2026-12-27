import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const DEFAULT_ALLOWED_ORIGINS = new Set([
  "https://sawah.farazkh.dev",
  "https://www.sawah.farazkh.dev",
  "https://admin.sawah.farazkh.dev",
  "https://adminsawah.pages.dev",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return true; // Non-browser / server-to-server call
  if (DEFAULT_ALLOWED_ORIGINS.has(origin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.(sawah|adminsawah)\.pages\.dev$/i.test(origin)) return true;
  const extra = (Deno.env.get("ALLOWED_ORIGINS") || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  return extra.includes(origin);
}

function getCorsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-idempotency-key, x-guest-session-id, idempotency-key",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "Cache-Control": "no-store",
  };
  if (origin && isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

const FIRST_FRAME_PRICE = 499;
const ADDITIONAL_FRAME_PRICE = 400;
const SAVINGS_PER_ADDITIONAL_FRAME = 99;
const FREE_DELIVERY_THRESHOLD = 5000;

const DELIVERY_RATES = {
  dhaka: { standard: 70, express: 250 },
  outside: { standard: 220, express: 380 },
} as const;

const ALLOWED_ORDER_STATUSES = [
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Out for Delivery",
  "Delivered",
  "Completed",
  "Cancelled",
  "Refunded",
] as const;

// Input limits. They bound the work one request can trigger and the size of stored rows.
const MAX_CART_LINES = 100;
const MAX_FRAMES_PER_ORDER = 2000;
const MAX_THUMBNAIL_CHARS = 2_000_000; // ~1.5 MB decoded
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  // Strip control characters except tab and newline
  return value.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "").trim().slice(0, maxLength);
}

/** Only inline raster previews are stored: a remote URL would let a customer plant a tracker in the admin dashboard. */
function sanitizeThumbnail(value: unknown): string | null {
  if (typeof value !== "string" || value.length > MAX_THUMBNAIL_CHARS) return null;
  return /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(value) ? value : null;
}

/** Keep only the crop fields the print workflow reads, as finite numbers in range. */
function sanitizeCrop(value: unknown): Record<string, number | string> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const num = (v: unknown, min: number, max: number, fallback: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  return {
    x: num(raw.x, -100, 100, 0),
    y: num(raw.y, -100, 100, 0),
    zoom: num(raw.zoom, 0.1, 10, 1),
    fitMode: raw.fitMode === "fit" ? "fit" : "fill",
  };
}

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

async function computePayloadHash(payload: unknown): Promise<string> {
  const str = JSON.stringify(payload);
  const data = new TextEncoder().encode(str);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const corsHeaders = getCorsHeaders(origin);

  if (origin && !isAllowedOrigin(origin)) {
    return new Response(JSON.stringify({ error: "Origin not allowed" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json", "Allow": "POST, OPTIONS" },
    });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";

    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    // Check caller authentication
    const authHeader = req.headers.get("Authorization");
    let requestingUser: any = null;
    let isAdmin = false;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.replace("Bearer ", "").trim();
      if (token && token !== SUPABASE_ANON_KEY) {
        const { data: { user }, error: userErr } = await supabaseAdmin.auth.getUser(token);
        if (!userErr && user) {
          requestingUser = user;
          const { data: adminRecord } = await supabaseAdmin
            .from("admin_users")
            .select("id, role")
            .eq("user_id", user.id)
            .maybeSingle();
          isAdmin = !!adminRecord;
        }
      }
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return new Response(
        JSON.stringify({ error: "Request body must be a JSON object." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const { action } = body;

    // =========================================================================
    // 1. CALCULATE PRICING (AUTHORITATIVE SERVER-SIDE)
    // =========================================================================
    if (action === "calculate-pricing") {
      const items = Array.isArray(body.items) ? body.items.slice(0, MAX_CART_LINES) : [];
      const cityZone = body.cityZone === "outside" ? "outside" : "dhaka";
      const deliverySpeed = body.deliverySpeed === "express" ? "express" : "standard";

      let totalFrames = 0;
      for (const item of items) {
        const qty = Number(item.quantity) || 0;
        const multiplier = item.frameCount && item.frameCount > 0 
          ? item.frameCount 
          : (item.isCollection || !!item.collectionId || (typeof item.productId === "string" && item.productId.startsWith("col-")) ? 2 : 1);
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

    // =========================================================================
    // 2. CREATE ORDER (MANDATORY AUTHENTICATION & ATOMIC IDEMPOTENCY)
    // =========================================================================
    if (action === "create-order") {
      const {
        items = [],
        shippingAddress,
        deliverySpeed: requestedSpeed,
        paymentMethod: requestedPaymentMethod,
        specialNotes,
        manualOrderData, // For admin-created manual orders
        idempotencyKey: clientKey,
        legalConsent,
      } = body;

      const deliverySpeed = requestedSpeed === "express" ? "express" : "standard";
      const paymentMethod = requestedPaymentMethod === "bank_transfer" ? "bank_transfer" : "cash_on_delivery";

      const headerKey = req.headers.get("x-idempotency-key") || req.headers.get("idempotency-key");
      const idempotencyKey = cleanText(clientKey || headerKey, 200) || null;

      // -----------------------------------------------------------------------
      // A. Handle Admin Manual Order Creation
      // -----------------------------------------------------------------------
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
          unitPrice = 499,
          totalPrice,
          deliveryCharge = 70,
          grandTotal,
          amountReceived = 0,
          balanceDue,
          deliveryMethod = "Courier (Pathao)",
          estimatedDeliveryDate,
          paymentStatus = "Unpaid",
          packagingChecklist = [],
          notes,
          specialNotes: manualSpecialNotes,
        } = manualOrderData;

        const calculatedTotal = Math.max(0, totalPrice ?? (quantity * unitPrice));
        const calculatedGrand = Math.max(0, grandTotal ?? (calculatedTotal + deliveryCharge));
        let normalizedPaymentStatus = paymentStatus;
        let normalizedReceived = Math.max(0, Number(amountReceived) || 0);
        if (normalizedPaymentStatus === "Paid") {
          normalizedReceived = Math.max(calculatedGrand, normalizedReceived);
        } else if (normalizedPaymentStatus === "Unpaid") {
          normalizedReceived = 0;
        } else if (normalizedPaymentStatus === "Partially Paid") {
          if (normalizedReceived >= calculatedGrand && calculatedGrand > 0) {
            normalizedPaymentStatus = "Paid";
          } else if (normalizedReceived <= 0) {
            normalizedPaymentStatus = "Unpaid";
          }
        }
        const calculatedBalance = Math.max(
          0,
          balanceDue !== undefined && normalizedPaymentStatus !== "Paid" && normalizedPaymentStatus !== "Unpaid"
            ? Number(balanceDue)
            : calculatedGrand - normalizedReceived
        );

        // Same phone format as online orders, so the dashboard can match returning customers
        const manualPhone = validateBangladeshiPhone(cleanText(phone, 32));

        const orderPayload = {
          user_id: null, // Admin manual walk-in / phone order
          customer_name: customerName,
          phone: manualPhone.valid ? manualPhone.normalized : cleanText(phone, 32),
          address: address,
          district: district,
          city_zone: district.toLowerCase().includes("dhaka") ? "dhaka" : "outside",
          delivery_method: deliveryMethod,
          delivery_speed: "standard",
          payment_method: "cash_on_delivery",
          payment_status: normalizedPaymentStatus,
          status: "Pending",
          quantity: quantity,
          unit_price: unitPrice,
          total_price: calculatedTotal,
          bundle_savings: Math.max(0, quantity * unitPrice - calculatedTotal),
          delivery_charge: deliveryCharge,
          grand_total: calculatedGrand,
          amount_received: normalizedReceived,
          balance_due: calculatedBalance,
          packaging_checklist: packagingChecklist,
          special_notes: notes || manualSpecialNotes || specialNotes || null,
          estimated_delivery_date: estimatedDeliveryDate || null,
          product_type: productType,
          frame_color: frameColor,
          design_selected: designSelected,
          created_by: requestingUser?.email || "admin",
        };

        const itemPayload = [{
          product_id: "manual-frame",
          product_name: productType,
          frame_finish: frameColor.toLowerCase().includes("white") ? "white" : "black",
          orientation: "portrait",
          quantity: quantity,
          unit_price: unitPrice,
          total_price: calculatedTotal,
          design_selected: designSelected,
        }];

        const payloadHash = idempotencyKey
          ? await computePayloadHash({ orderPayload, itemPayload })
          : null;

        const { data: atomicResult, error: atomicErr } = await supabaseAdmin.rpc("create_order_atomic", {
          p_order: orderPayload,
          p_items: itemPayload,
          p_idempotency_key: idempotencyKey,
          p_payload_hash: payloadHash,
        });

        if (atomicErr) {
          if (atomicErr.code === "23505" || atomicErr.message?.includes("Idempotency conflict")) {
            return new Response(
              JSON.stringify({ error: atomicErr.message }),
              { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          throw new Error(`Failed to create manual order atomically: ${atomicErr.message}`);
        }

        // Authoritatively attribute history record to the admin
        if (atomicResult?.order?.id && !atomicResult.is_idempotent_retry && requestingUser) {
          const { data: initialHist } = await supabaseAdmin
            .from("order_status_history")
            .select("id")
            .eq("order_id", atomicResult.order.id)
            .eq("notes", "Order created")
            .order("created_at", { ascending: true })
            .limit(1)
            .maybeSingle();

          if (initialHist?.id) {
            await supabaseAdmin
              .from("order_status_history")
              .update({
                actor: "admin",
                actor_id: requestingUser.id,
              })
              .eq("id", initialHist.id);
          }
        }

        return new Response(
          JSON.stringify({
            success: true,
            order: atomicResult.order,
            items: atomicResult.items,
            isIdempotentRetry: !!atomicResult.is_idempotent_retry,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // -----------------------------------------------------------------------
      // B. Handle Customer Storefront Online Order
      // MANDATORY AUTHENTICATION & EMAIL VERIFICATION GATING
      // -----------------------------------------------------------------------
      if (!requestingUser) {
        return new Response(
          JSON.stringify({
            error: "AUTHENTICATION_REQUIRED",
            message: "An authenticated customer account is required to complete your order.",
          }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Enforce verified email across ALL registration methods (Email/Password & Google OAuth)
      if (!requestingUser.email_confirmed_at) {
        return new Response(
          JSON.stringify({
            error: "EMAIL_NOT_VERIFIED",
            message: "Please verify your email address before placing an order. A confirmation link has been sent to your inbox.",
          }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (!Array.isArray(items) || items.length === 0) {
        return new Response(
          JSON.stringify({ error: "Cart cannot be empty" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Check size before expanding quantities into rows, so one request cannot exhaust memory
      const requestedUnits = items.reduce(
        (sum: number, item: any) => sum + Math.max(1, Math.floor(Number(item?.quantity) || 1)),
        0
      );
      if (items.length > MAX_CART_LINES || requestedUnits > MAX_FRAMES_PER_ORDER) {
        return new Response(
          JSON.stringify({
            error: `Online orders are limited to ${MAX_FRAMES_PER_ORDER} frames. Please contact us on WhatsApp for a larger order.`,
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const recipientName = cleanText(shippingAddress?.fullName, 120);
      const recipientAddress = cleanText(shippingAddress?.addressLine, 500);
      if (!recipientName || !recipientAddress) {
        return new Response(
          JSON.stringify({ error: "Complete shipping details are required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const phoneCheck = validateBangladeshiPhone(cleanText(shippingAddress.phoneNumber, 32));
      if (!phoneCheck.valid) {
        return new Response(
          JSON.stringify({ error: "Please provide a valid 11-digit Bangladeshi mobile number" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Server-side legal consent enforcement (never rely solely on frontend checkbox)
      if (
        !legalConsent ||
        typeof legalConsent !== "object" ||
        legalConsent.termsAccepted !== true ||
        typeof legalConsent.termsVersion !== "string" ||
        !legalConsent.termsVersion.trim() ||
        typeof legalConsent.privacyVersion !== "string" ||
        !legalConsent.privacyVersion.trim()
      ) {
        return new Response(
          JSON.stringify({
            error: "LEGAL_CONSENT_REQUIRED",
            message: "You must agree to SAWAH’s Terms & Conditions and Privacy Policy before placing an order.",
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // -----------------------------------------------------------------------
      // DECOMPOSE CART ITEMS & VALIDATE BUNDLES
      // -----------------------------------------------------------------------
      type PhysicalFrame = {
        product_id: string;
        product_name: string;
        frame_finish: string;
        orientation: string;
        design_selected: string;
        is_custom_frame: boolean;
        custom_artwork_id?: string | null;
        custom_thumbnail_url?: string | null;
        custom_crop?: any;
      };

      const physicalFrames: PhysicalFrame[] = [];

      for (const item of items) {
        const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
        const isCollection = item.isCollection || !!item.collectionId || (typeof item.productId === "string" && item.productId.startsWith("col-"));

        if (isCollection) {
          const collectionIdentifier = (item.collectionId || (typeof item.productId === "string" ? item.productId.replace(/^col-/, "") : "") || item.productId || "").trim();
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(collectionIdentifier);

          let query = supabaseAdmin
            .from("collections")
            .select(`
              id, title, slug, is_purchasable, status,
              collection_products (
                sort_order,
                product:products (
                  id, name, slug, finish, orientation, status
                )
              )
            `);

          if (isUuid) {
            query = query.eq("id", collectionIdentifier);
          } else {
            query = query.eq("slug", collectionIdentifier);
          }

          const { data: collection, error: colErr } = await query.maybeSingle();

          if (colErr || !collection) {
            // Fallback for hardcoded seeds before migration or fallback mode
            const isHardcodedPurchasable = collectionIdentifier === "black-collection" || collectionIdentifier === "white-collection";
            if (!isHardcodedPurchasable) {
              return new Response(
                JSON.stringify({ error: "Collection not found or not eligible for purchase as a bundle." }),
                { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }
            const isWhite = collectionIdentifier === "white-collection";
            const finish = isWhite ? "white" : "black";
            const colTitle = isWhite ? "The White Collection" : "The Black Collection";

            for (let q = 0; q < qty; q++) {
              physicalFrames.push({
                product_id: isWhite ? "e1a10001-0000-0000-0000-000000000003" : "e1a10001-0000-0000-0000-000000000001",
                product_name: `${colTitle} — Frame 1 (Portrait)`,
                frame_finish: finish,
                orientation: "portrait",
                design_selected: colTitle,
                is_custom_frame: false,
              });
              physicalFrames.push({
                product_id: isWhite ? "e1a10001-0000-0000-0000-000000000004" : "e1a10001-0000-0000-0000-000000000002",
                product_name: `${colTitle} — Frame 2 (Landscape)`,
                frame_finish: finish,
                orientation: "landscape",
                design_selected: colTitle,
                is_custom_frame: false,
              });
            }
          } else {
            if (!collection.is_purchasable || collection.status !== "published") {
              return new Response(
                JSON.stringify({ error: `Collection "${collection.title}" is not available for purchase as a bundle.` }),
                { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }

            const rawMembers = ((collection.collection_products as any[]) || [])
              .sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0))
              .map((cp: any) => cp.product)
              .filter((p: any) => p && p.status === "published");

            if (rawMembers.length < 2) {
              return new Response(
                JSON.stringify({ error: `Purchasable collection "${collection.title}" must contain at least 2 published frames.` }),
                { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }

            for (let q = 0; q < qty; q++) {
              for (let idx = 0; idx < rawMembers.length; idx++) {
                const member = rawMembers[idx];
                physicalFrames.push({
                  product_id: member.id,
                  product_name: `${collection.title} — ${member.name}`,
                  frame_finish: member.finish || (item.frameFinish === "white" ? "white" : "black"),
                  orientation: member.orientation || (idx === 0 ? "portrait" : "landscape"),
                  design_selected: collection.title,
                  is_custom_frame: false,
                });
              }
            }
          }
        } else if (item.isCustomFrame) {
          // Custom uploaded photo frame (always A4 matte black or studio white)
          for (let q = 0; q < qty; q++) {
            physicalFrames.push({
              product_id: cleanText(item.productId, 100) || "custom-a4-frame",
              product_name: cleanText(item.name, 200) || "Custom A4 Frame",
              frame_finish: item.frameFinish === "white" ? "white" : "black",
              orientation: item.orientation === "landscape" ? "landscape" : "portrait",
              design_selected: "Custom Customer Artwork",
              is_custom_frame: true,
              custom_artwork_id: (item.customArtworkId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(item.customArtworkId).trim()))
                ? String(item.customArtworkId).trim()
                : null,
              custom_thumbnail_url: sanitizeThumbnail(item.customThumbnailUrl),
              custom_crop: sanitizeCrop(item.customCrop),
            });
          }
        } else {
          // Standard individual catalog frame — verify against authoritative products table
          const rawProdRef = typeof item.productId === "string" ? item.productId.trim() : "";
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(rawProdRef);
          const LEGACY_STARTER_SLUGS = new Set([
            "a4-black-portrait",
            "a4-black-landscape",
            "a4-white-portrait",
            "a4-white-landscape",
          ]);

          let dbProduct: any = null;
          if (rawProdRef) {
            const query = supabaseAdmin
              .from("products")
              .select("id, slug, name, status, finish, orientation, attributes");
            const { data: prodData } = isUuid
              ? await query.eq("id", rawProdRef).maybeSingle()
              : await query.eq("slug", rawProdRef).maybeSingle();
            dbProduct = prodData;
          }

          if (dbProduct) {
            if (dbProduct.status !== "published") {
              return new Response(
                JSON.stringify({
                  error: `Product "${dbProduct.name}" is currently unavailable for purchase.`,
                }),
                { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
              );
            }

            const requestedFinish = item.frameFinish === "white" ? "white" : item.frameFinish === "black" ? "black" : (dbProduct.finish || "black");
            const rawAllowedColors = dbProduct.attributes?.available_colors || dbProduct.attributes?.availableColors;
            const allowedColors = Array.isArray(rawAllowedColors) && rawAllowedColors.length > 0
              ? rawAllowedColors.map((c: any) => String(c).toLowerCase().trim())
              : [dbProduct.finish || "black"];
            const authoritativeFinish = allowedColors.includes(requestedFinish)
              ? requestedFinish
              : (dbProduct.finish || allowedColors[0] || "black");
            const authoritativeOrientation = dbProduct.orientation === "landscape" ? "landscape" : "portrait";

            for (let q = 0; q < qty; q++) {
              physicalFrames.push({
                product_id: dbProduct.id,
                product_name: dbProduct.name,
                frame_finish: authoritativeFinish,
                orientation: authoritativeOrientation,
                design_selected: dbProduct.name,
                is_custom_frame: false,
              });
            }
          } else if (LEGACY_STARTER_SLUGS.has(rawProdRef)) {
            for (let q = 0; q < qty; q++) {
              physicalFrames.push({
                product_id: rawProdRef,
                product_name: cleanText(item.name, 200) || "A4 Frame",
                frame_finish: item.frameFinish === "white" ? "white" : "black",
                orientation: item.orientation === "landscape" ? "landscape" : "portrait",
                design_selected: cleanText(item.name, 200) || "A4 Contemporary Frame",
                is_custom_frame: false,
              });
            }
          } else {
            return new Response(
              JSON.stringify({
                error: `Product "${item.name || rawProdRef || "Unknown"}" is no longer available in the published catalog.`,
              }),
              { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
        }
      }

      const totalFrames = physicalFrames.length;
      if (totalFrames === 0) {
        return new Response(
          JSON.stringify({ error: "Cart has no physical frame items." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (totalFrames > MAX_FRAMES_PER_ORDER) {
        return new Response(
          JSON.stringify({
            error: `Online orders are limited to ${MAX_FRAMES_PER_ORDER} frames. Please contact us on WhatsApp for a larger order.`,
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const hasCustomPhotoOrder = physicalFrames.some((f) => f.is_custom_frame);
      if (hasCustomPhotoOrder && legalConsent.photoRightsConfirmed !== true) {
        return new Response(
          JSON.stringify({
            error: "PHOTO_RIGHTS_CONFIRMATION_REQUIRED",
            message: "Please confirm that you own or have permission to print the uploaded photograph(s).",
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Every referenced photograph must exist, be verified, and be either unclaimed or already
      // owned by this customer. Without this check an order could take over another customer's photo.
      const linkedArtworkIds = Array.from(
        new Set(
          physicalFrames
            .map((f) => f.custom_artwork_id)
            .filter((id): id is string => typeof id === "string" && id.length > 0)
        )
      );
      if (linkedArtworkIds.length > 0) {
        const { data: artworkRows, error: artworkErr } = await supabaseAdmin
          .from("artwork_assets")
          .select("id, user_id, is_verified, deleted_at")
          .in("id", linkedArtworkIds);
        if (artworkErr) {
          throw new Error(`Artwork ownership check failed: ${artworkErr.message}`);
        }
        const usableIds = new Set(
          (artworkRows || [])
            .filter((a: any) => a.is_verified && !a.deleted_at && (!a.user_id || a.user_id === requestingUser.id))
            .map((a: any) => String(a.id).toLowerCase())
        );
        if (linkedArtworkIds.some((id) => !usableIds.has(id.toLowerCase()))) {
          return new Response(
            JSON.stringify({
              error: "ARTWORK_UNAVAILABLE",
              message: "One of your uploaded photos is no longer available. Please remove that frame from your bag and upload the photo again.",
            }),
            { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }

      // Calculate authoritative server-side totals (Never trust client pricing)
      const verifiedSubtotal = calculateAuthoritativeSubtotal(totalFrames);
      const verifiedSavings = totalFrames > 1 ? (totalFrames - 1) * SAVINGS_PER_ADDITIONAL_FRAME : 0;
      const cityZone = shippingAddress.cityZone === "outside" ? "outside" : "dhaka";
      const verifiedDeliveryFee = calculateAuthoritativeDeliveryFee(verifiedSubtotal, cityZone, deliverySpeed);
      const verifiedGrandTotal = verifiedSubtotal + verifiedDeliveryFee;
      const serverConsentTimestamp = new Date().toISOString();

      // TRUSTED CUSTOMER IDENTITY: Strictly derived from verified JWT user
      const orderPayload = {
        user_id: requestingUser.id,
        guest_session_id: null, // Deprecated: all checkouts require user account
        customer_name: recipientName,
        phone: phoneCheck.normalized,
        address: recipientAddress,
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
        special_notes: cleanText(specialNotes || shippingAddress.specialNotes, 1000) || null,
        estimated_delivery_date: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10),
        product_type: physicalFrames[0]?.product_name || "A4 Framed Contemporary Art",
        frame_color: physicalFrames[0]?.frame_finish === "white" ? "White" : "Black",
        design_selected: physicalFrames[0]?.design_selected || "Standard",
        created_by: "customer-account",
        terms_accepted: true,
        terms_version: String(legalConsent.termsVersion).trim().slice(0, 64),
        privacy_version: String(legalConsent.privacyVersion).trim().slice(0, 64),
        terms_accepted_at: serverConsentTimestamp,
        photo_rights_confirmed: hasCustomPhotoOrder ? true : Boolean(legalConsent.photoRightsConfirmed),
      };

      // Sequential Frame Price Allocation:
      // Frame 1: ৳499. Frame 2..N: ৳400 each.
      // Sum of itemPayload total_price === verifiedSubtotal with zero discrepancy!
      const itemPayload = physicalFrames.map((frame, index) => {
        const framePrice = index === 0 ? FIRST_FRAME_PRICE : ADDITIONAL_FRAME_PRICE;
        return {
          product_id: frame.product_id,
          product_name: frame.product_name,
          frame_finish: frame.frame_finish,
          orientation: frame.orientation,
          quantity: 1,
          unit_price: framePrice,
          total_price: framePrice,
          is_custom_frame: frame.is_custom_frame,
          custom_artwork_id: frame.custom_artwork_id,
          custom_thumbnail_url: frame.custom_thumbnail_url,
          custom_crop: frame.custom_crop,
          design_selected: frame.design_selected,
        };
      });

      // Compute payload fingerprint to prevent idempotency key reuse with different order details
      const payloadHash = idempotencyKey
        ? await computePayloadHash({
            userId: requestingUser.id,
            phone: phoneCheck.normalized,
            grandTotal: verifiedGrandTotal,
            subtotal: verifiedSubtotal,
            items: itemPayload.map((i: any) => ({
              product_id: i.product_id,
              quantity: i.quantity,
              unit_price: i.unit_price,
            })),
          })
        : null;

      // Single atomic database transaction execution via service_role RPC
      const { data: atomicResult, error: atomicErr } = await supabaseAdmin.rpc("create_order_atomic", {
        p_order: orderPayload,
        p_items: itemPayload,
        p_idempotency_key: idempotencyKey,
        p_payload_hash: payloadHash,
      });

      if (atomicErr) {
        if (atomicErr.code === "23505" || atomicErr.message?.includes("Idempotency conflict")) {
          return new Response(
            JSON.stringify({ error: atomicErr.message }),
            { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        throw new Error(`Atomic order insertion failed: ${atomicErr.message}`);
      }

      // An idempotency key must never return an order that belongs to someone else
      if (atomicResult?.is_idempotent_retry && atomicResult.order?.user_id !== requestingUser.id) {
        return new Response(
          JSON.stringify({ error: "IDEMPOTENCY_CONFLICT", message: "This checkout session has expired. Please refresh the page and try again." }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // PRESERVE ACTOR IDENTITY: Authoritatively stamp customer actor on initial history entry
      if (atomicResult?.order?.id && !atomicResult.is_idempotent_retry) {
        const { data: initialHist } = await supabaseAdmin
          .from("order_status_history")
          .select("id")
          .eq("order_id", atomicResult.order.id)
          .eq("notes", "Order created")
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle();

        if (initialHist?.id) {
          await supabaseAdmin
            .from("order_status_history")
            .update({
              actor: "customer",
              actor_id: requestingUser.id,
            })
            .eq("id", initialHist.id);
        }
      }

      // Clear saved cart for customer on successful order creation
      const { data: cart } = await supabaseAdmin
        .from("saved_carts")
        .select("id")
        .eq("user_id", requestingUser.id)
        .maybeSingle();

      if (cart) {
        await supabaseAdmin.from("saved_cart_items").delete().eq("cart_id", cart.id);
      }

      // Bind any guest-uploaded custom artwork assets on this order to the verified customer
      // and ensure their retention window covers order fulfillment + post-delivery window (45 days)
      if (linkedArtworkIds.length > 0) {
        const orderRetentionUntil = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString();
        await supabaseAdmin
          .from("artwork_assets")
          .update({
            user_id: requestingUser.id,
            retention_until: orderRetentionUntil,
          })
          .in("id", linkedArtworkIds)
          .or(`user_id.is.null,user_id.eq.${requestingUser.id}`)
          .is("deleted_at", null);
      }

      return new Response(
        JSON.stringify({
          success: true,
          order: atomicResult.order,
          items: atomicResult.items,
          isIdempotentRetry: !!atomicResult.is_idempotent_retry,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // =========================================================================
    // 3. ADMIN UPDATE ORDER STATUS & TRACKING (STRICT AUTHORIZATION)
    // =========================================================================
    if (action === "update-order-status") {
      if (!requestingUser || !isAdmin) {
        return new Response(
          JSON.stringify({ error: "UNAUTHORIZED", message: "Administrative authorization required." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { orderId, status, trackingNumber, courier, notes, specialNotes } = body;

      if (!orderId) {
        return new Response(
          JSON.stringify({ error: "Order ID is required." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (status && !ALLOWED_ORDER_STATUSES.includes(status)) {
        return new Response(
          JSON.stringify({
            error: "INVALID_STATUS",
            message: `Status must be one of: ${ALLOWED_ORDER_STATUSES.join(", ")}`,
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Use user-scoped client carrying the admin's verified Authorization JWT
      // so auth.uid() in the PostgreSQL trigger evaluates to the admin's UUID
      const adminClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY || SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false },
        global: {
          headers: {
            Authorization: authHeader!,
          },
        },
      });

      const updateData: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };

      if (status) updateData.status = status;
      if (trackingNumber !== undefined) updateData.tracking_number = trackingNumber?.trim() || null;
      if (courier !== undefined) updateData.courier = courier?.trim() || null;
      // Preserve customer delivery instructions in special_notes unless specialNotes is explicitly updated.
      if (specialNotes !== undefined) {
        updateData.special_notes = typeof specialNotes === "string" ? (specialNotes.trim() || null) : specialNotes;
      }

      const trimmedAuditNotes = cleanText(notes, 1000);

      // The trigger only adds a history row when status, tracking or courier changes. Remember the
      // newest row so a note-only update is appended instead of overwriting an earlier entry.
      const { data: previousHist } = await supabaseAdmin
        .from("order_status_history")
        .select("id")
        .eq("order_id", orderId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const recordAuditEntry = async (orderStatus: string, stampActor: boolean) => {
        const { data: latestHist } = await supabaseAdmin
          .from("order_status_history")
          .select("id")
          .eq("order_id", orderId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        const triggerAddedRow = Boolean(latestHist?.id && latestHist.id !== previousHist?.id);
        if (triggerAddedRow) {
          const changes = {
            ...(stampActor ? { actor: "admin", actor_id: requestingUser.id } : {}),
            ...(trimmedAuditNotes ? { notes: trimmedAuditNotes } : {}),
          };
          if (Object.keys(changes).length > 0) {
            await supabaseAdmin.from("order_status_history").update(changes).eq("id", latestHist!.id);
          }
        } else if (trimmedAuditNotes) {
          await supabaseAdmin.from("order_status_history").insert({
            order_id: orderId,
            status: orderStatus,
            notes: trimmedAuditNotes,
            actor: "admin",
            actor_id: requestingUser.id,
          });
        }
      };

      const { data: updatedOrder, error: updateErr } = await adminClient
        .from("orders")
        .update(updateData)
        .eq("id", orderId)
        .select()
        .single();

      if (updateErr) {
        // Fallback to service_role client if RLS check failed due to token scope
        const { data: adminFallbackOrder, error: fallbackErr } = await supabaseAdmin
          .from("orders")
          .update(updateData)
          .eq("id", orderId)
          .select()
          .single();

        if (fallbackErr) {
          throw new Error(`Failed to update order status: ${fallbackErr.message}`);
        }

        // Authoritatively stamp the trigger's latest history record with the verified admin actor & notes
        await recordAuditEntry(adminFallbackOrder.status, true);

        return new Response(
          JSON.stringify({ success: true, order: adminFallbackOrder }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      await recordAuditEntry(updatedOrder.status, false);

      return new Response(
        JSON.stringify({ success: true, order: updatedOrder }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // =========================================================================
    // 4. GET ORDER STATUS HISTORY (OWNERSHIP ENFORCED)
    // =========================================================================
    if (action === "get-order-history") {
      const { orderId } = body;
      if (!orderId) {
        return new Response(
          JSON.stringify({ error: "Order ID is required." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (!requestingUser) {
        return new Response(
          JSON.stringify({ error: "AUTHENTICATION_REQUIRED", message: "Sign in required to view order history." }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Verify customer owns this order (or user is admin)
      if (!isAdmin) {
        const { data: orderCheck } = await supabaseAdmin
          .from("orders")
          .select("user_id")
          .eq("id", orderId)
          .maybeSingle();

        if (!orderCheck || orderCheck.user_id !== requestingUser.id) {
          return new Response(
            JSON.stringify({ error: "UNAUTHORIZED", message: "You are not authorized to view this order history." }),
            { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }

      const { data: history, error: historyErr } = await supabaseAdmin
        .from("order_status_history")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: true });

      if (historyErr) {
        throw new Error(`Failed to retrieve order history: ${historyErr.message}`);
      }

      return new Response(
        JSON.stringify({ success: true, history }),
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
      JSON.stringify({ error: "Something went wrong on our side. Please try again, or message us on WhatsApp if it keeps happening." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
