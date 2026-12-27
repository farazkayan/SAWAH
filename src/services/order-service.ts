import { CustomerOrder, ShippingDetails, CartItem, DeliverySpeed } from '../types';
import { calculateCartFrameCount, calculateFramePricing } from '../utils/pricing';
import {
  cartHasCustomPhotoItems,
  OrderLegalConsent,
  validateCheckoutLegalConsent,
} from '../utils/legal-consent';
import { supabase, isSupabaseConfigured } from './supabase';
import { createRequestKey } from '../utils/request-key';

const STORAGE_KEY = 'sawah_confirmed_orders';
const LEGACY_STORAGE_KEY = 'sawah_demo_orders';

export interface OrderSubmissionPayload {
  items: CartItem[];
  subtotal: number;
  savings?: number;
  deliveryFee: number;
  total: number;
  shippingAddress: ShippingDetails;
  deliverySpeed: DeliverySpeed;
  paymentMethod: 'cash_on_delivery' | 'bank_transfer';
  specialNotes?: string;
  idempotencyKey?: string;
  guestSessionId?: string;
  legalConsent: OrderLegalConsent;
}

/**
 * Submits an order through the Supabase order operations backend.
 * Validates the authoritative server response and guarantees no fake order confirmation.
 */
export async function submitOrder(
  payload: OrderSubmissionPayload
): Promise<{ success: boolean; order: CustomerOrder; isIdempotentRetry?: boolean }> {
  if (!payload.items || payload.items.length === 0) {
    throw new Error('Your cart is empty. Please add items before checking out.');
  }

  if (!payload.shippingAddress || !payload.shippingAddress.fullName || !payload.shippingAddress.addressLine) {
    throw new Error('Please provide complete recipient and delivery address details.');
  }

  const hasCustomPhotoItems = cartHasCustomPhotoItems(payload.items);
  const consentValidation = validateCheckoutLegalConsent({
    termsAccepted: Boolean(payload.legalConsent?.termsAccepted),
    photoRightsConfirmed: Boolean(payload.legalConsent?.photoRightsConfirmed),
    hasCustomPhotoItems,
  });
  if (!consentValidation.valid) {
    throw new Error(
      consentValidation.summaryError ||
        'Please accept SAWAH’s Terms & Conditions before placing your order.'
    );
  }

  const idempotencyKey = payload.idempotencyKey?.trim() || createRequestKey('sw');

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (!isSupabaseConfigured() || !supabaseUrl || !supabaseKey) {
    throw new Error('Checkout service is currently unconfigured or unavailable. Please verify connection.');
  }

  const { data: { session } } = await supabase.auth.getSession();
  const authToken = session?.access_token || supabaseKey;

  const fnUrl = `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/order-operations`;
  
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: supabaseKey,
    Authorization: `Bearer ${authToken}`,
    'x-idempotency-key': idempotencyKey,
  };

  const guestSessionId = payload.guestSessionId || (() => {
    try {
      if (typeof sessionStorage !== 'undefined') {
        return sessionStorage.getItem('sawah_upload_session_token') || undefined;
      }
    } catch {}
    return undefined;
  })();

  if (guestSessionId) {
    headers['x-guest-session-id'] = guestSessionId;
  }

  // Sanitize cart items before sending to backend order-operations.
  // Ensure customArtworkId is strictly a valid UUID format or omitted.
  // Local/fallback artwork IDs (e.g. "local-...", "art_...") are ephemeral client references
  // and must never be passed as UUIDs to PostgreSQL atomic transactions.
  const isUuid = (val: unknown): val is string =>
    typeof val === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val.trim());

  const sanitizedItems = payload.items.map((item) => {
    const hasValidArtworkId = isUuid(item.customArtworkId);
    return {
      ...item,
      customArtworkId: hasValidArtworkId ? item.customArtworkId!.trim() : undefined,
    };
  });

  let res: Response;
  try {
    res = await fetch(fnUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        action: 'create-order',
        items: sanitizedItems,
        shippingAddress: payload.shippingAddress,
        deliverySpeed: payload.deliverySpeed,
        paymentMethod: payload.paymentMethod,
        specialNotes: payload.specialNotes,
        idempotencyKey,
        guestSessionId,
        legalConsent: payload.legalConsent,
      }),
    });
  } catch (err: any) {
    const isFetchFailure = err instanceof TypeError || (err?.message && err.message.toLowerCase().includes('fetch'));
    const message = isFetchFailure
      ? 'Network or CORS connection error: Unable to reach the order service. Please check your network connection and retry.'
      : (err?.message || 'Failed to submit order due to a network connection issue.');
    throw new Error(message);
  }

  if (!res.ok) {
    let serverErrorMessage = `Order placement failed (status ${res.status})`;
    try {
      const errJson = await res.json();
      // Prefer the sentence written for customers; `error` is often only a code such as EMAIL_NOT_VERIFIED
      if (errJson?.message || errJson?.error) {
        serverErrorMessage = errJson.message || errJson.error;
      }
    } catch {
      try {
        const text = await res.text();
        if (text) serverErrorMessage = text;
      } catch {}
    }
    throw new Error(serverErrorMessage);
  }

  let data: any;
  try {
    data = await res.json();
  } catch {
    throw new Error('Order verification failed: Invalid response format received from order service.');
  }

  if (!data?.success || !data?.order || !data?.order?.id) {
    throw new Error(data?.error || 'Order placement was not confirmed by the server.');
  }

  const dbOrder = data.order;
  if (typeof dbOrder.id !== 'string' || !dbOrder.id.startsWith('SW-')) {
    throw new Error(`Server returned an invalid order reference (${dbOrder.id}). Order not verified.`);
  }

  const confirmedOrder: CustomerOrder = {
    id: dbOrder.id,
    orderId: dbOrder.id, // Strictly server-issued SW-XXXX
    orderNumber: dbOrder.order_number,
    createdAt: dbOrder.created_at || new Date().toISOString(),
    updatedAt: dbOrder.updated_at || new Date().toISOString(),
    items: payload.items,
    subtotal: Number(dbOrder.total_price),
    savings: Number(dbOrder.bundle_savings),
    deliveryFee: Number(dbOrder.delivery_charge),
    total: Number(dbOrder.grand_total),
    totalFrames: dbOrder.quantity,
    bundleTierLabel: `${dbOrder.quantity} ${dbOrder.quantity === 1 ? 'frame' : 'frames'}`,
    // Show what was actually saved: on a retry that can differ from what is in the form now
    shippingAddress: {
      ...payload.shippingAddress,
      fullName: dbOrder.customer_name || payload.shippingAddress.fullName,
      phoneNumber: dbOrder.phone || payload.shippingAddress.phoneNumber,
      addressLine: dbOrder.address || payload.shippingAddress.addressLine,
    },
    deliverySpeed: payload.deliverySpeed,
    deliveryMethod: dbOrder.delivery_method || (payload.deliverySpeed === 'express' ? 'Express Delivery' : 'Standard Delivery'),
    district: dbOrder.district || (payload.shippingAddress.cityZone === 'dhaka' ? 'Dhaka' : undefined),
    paymentMethod: payload.paymentMethod,
    paymentStatus: dbOrder.payment_status || 'Unpaid',
    amountReceived: dbOrder.amount_received !== undefined ? Number(dbOrder.amount_received) : undefined,
    balanceDue: dbOrder.balance_due !== undefined ? Number(dbOrder.balance_due) : undefined,
    status: dbOrder.status || 'Pending',
    trackingNumber: dbOrder.tracking_number,
    courier: dbOrder.courier,
  };

  saveLocalOrder(confirmedOrder);
  return { success: true, order: confirmedOrder, isIdempotentRetry: !!data.isIdempotentRetry };
}

function saveLocalOrder(order: CustomerOrder) {
  try {
    const existing = getStoredOrders();
    // Prepend without duplicates
    const filtered = existing.filter((o) => o.orderId !== order.orderId);
    filtered.unshift(order);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered.slice(0, 30)));
  } catch {
    // Ignore storage quota errors
  }
}

export function getStoredOrders(): CustomerOrder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clearStoredOrders(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

/**
 * Fetches all orders belonging to the currently authenticated customer.
 */
export async function fetchCustomerOrders(): Promise<CustomerOrder[]> {
  if (!isSupabaseConfigured()) {
    return getStoredOrders();
  }

  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('orders')
      .select(`
        id,
        order_number,
        created_at,
        updated_at,
        customer_name,
        phone,
        address,
        district,
        city_zone,
        delivery_method,
        delivery_speed,
        payment_method,
        payment_status,
        status,
        quantity,
        unit_price,
        total_price,
        bundle_savings,
        delivery_charge,
        grand_total,
        amount_received,
        balance_due,
        tracking_number,
        courier,
        special_notes,
        order_items (
          id,
          product_id,
          product_name,
          frame_finish,
          orientation,
          quantity,
          unit_price,
          total_price,
          is_custom_frame,
          custom_thumbnail_url
        )
      `)
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false });

    if (error || !data) {
      console.warn('Failed to fetch customer orders:', error);
      return [];
    }

    return data.map((row: any) => ({
      id: row.id,
      orderId: row.id,
      orderNumber: row.order_number,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      items: (row.order_items || []).map((item: any, idx: number) => ({
        id: item.id || `item-${idx}`,
        productId: item.product_id,
        variantId: `v-${item.frame_finish}`,
        name: item.product_name,
        sizeName: 'A4',
        dimensions: item.orientation === 'landscape' ? '297 × 210 mm' : '210 × 297 mm',
        price: Number(item.unit_price),
        quantity: item.quantity,
        imagePath: item.custom_thumbnail_url || (item.frame_finish === 'white' ? '/images/products/a4-white-portrait.webp' : '/images/products/a4-black-portrait.webp'),
        frameTone: item.frame_finish === 'white' ? 'white' : 'black',
        isCustomFrame: item.is_custom_frame,
        frameFinish: item.frame_finish,
        orientation: item.orientation,
        customThumbnailUrl: item.custom_thumbnail_url,
      })),
      subtotal: Number(row.total_price),
      savings: Number(row.bundle_savings || 0),
      deliveryFee: Number(row.delivery_charge || 0),
      total: Number(row.grand_total),
      totalFrames: row.quantity,
      bundleTierLabel: `${row.quantity} ${row.quantity === 1 ? 'frame' : 'frames'}`,
      shippingAddress: {
        fullName: row.customer_name,
        phoneNumber: row.phone,
        addressLine: row.address,
        cityZone: row.city_zone as any,
        specialNotes: row.special_notes,
      },
      deliverySpeed: row.delivery_speed as any,
      deliveryMethod: row.delivery_method || undefined,
      district: row.district || undefined,
      paymentMethod: row.payment_method as any,
      paymentStatus: row.payment_status as any,
      amountReceived: row.amount_received !== undefined && row.amount_received !== null ? Number(row.amount_received) : undefined,
      balanceDue: row.balance_due !== undefined && row.balance_due !== null ? Number(row.balance_due) : undefined,
      status: row.status as any,
      trackingNumber: row.tracking_number,
      courier: row.courier,
      specialNotes: row.special_notes,
    }));
  } catch (err) {
    console.warn('Error fetching customer orders:', err);
    return [];
  }
}

/**
 * Fetches single order detail along with its immutable status history.
 */
export async function getOrderById(orderId: string): Promise<CustomerOrder | null> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select(`
          id,
          order_number,
          created_at,
          updated_at,
          customer_name,
          phone,
          address,
          district,
          city_zone,
          delivery_method,
          delivery_speed,
          payment_method,
          payment_status,
          status,
          quantity,
          unit_price,
          total_price,
          bundle_savings,
          delivery_charge,
          grand_total,
          amount_received,
          balance_due,
          tracking_number,
          courier,
          special_notes,
          order_items (
            id,
            product_id,
            product_name,
            frame_finish,
            orientation,
            quantity,
            unit_price,
            total_price,
            is_custom_frame,
            custom_thumbnail_url
          )
        `)
        .eq('id', orderId)
        .maybeSingle();

      if (!error && data) {
        // Query status history
        const { data: historyData } = await supabase
          .from('order_status_history')
          .select('*')
          .eq('order_id', orderId)
          .order('created_at', { ascending: true });

        const history = (historyData || []).map((h: any) => ({
          id: h.id,
          orderId: h.order_id,
          status: h.status,
          notes: h.notes,
          trackingNumber: h.tracking_number,
          courier: h.courier,
          actor: h.actor,
          actorId: h.actor_id,
          createdAt: h.created_at,
        }));

        const order: CustomerOrder = {
          id: data.id,
          orderId: data.id,
          orderNumber: data.order_number,
          createdAt: data.created_at,
          updatedAt: data.updated_at,
          items: (data.order_items || []).map((item: any, idx: number) => ({
            id: item.id || `item-${idx}`,
            productId: item.product_id,
            variantId: `v-${item.frame_finish}`,
            name: item.product_name,
            sizeName: 'A4',
            dimensions: item.orientation === 'landscape' ? '297 × 210 mm' : '210 × 297 mm',
            price: Number(item.unit_price),
            quantity: item.quantity,
            imagePath: item.custom_thumbnail_url || (item.frame_finish === 'white' ? '/images/products/a4-white-portrait.webp' : '/images/products/a4-black-portrait.webp'),
            frameTone: item.frame_finish === 'white' ? 'white' : 'black',
            isCustomFrame: item.is_custom_frame,
            frameFinish: item.frame_finish,
            orientation: item.orientation,
            customThumbnailUrl: item.custom_thumbnail_url,
          })),
          subtotal: Number(data.total_price),
          savings: Number(data.bundle_savings || 0),
          deliveryFee: Number(data.delivery_charge || 0),
          total: Number(data.grand_total),
          totalFrames: data.quantity,
          bundleTierLabel: `${data.quantity} ${data.quantity === 1 ? 'frame' : 'frames'}`,
          shippingAddress: {
            fullName: data.customer_name,
            phoneNumber: data.phone,
            addressLine: data.address,
            cityZone: data.city_zone as any,
            specialNotes: data.special_notes,
          },
          deliverySpeed: data.delivery_speed as any,
          deliveryMethod: data.delivery_method || undefined,
          district: data.district || undefined,
          paymentMethod: data.payment_method as any,
          paymentStatus: data.payment_status as any,
          amountReceived: data.amount_received !== undefined && data.amount_received !== null ? Number(data.amount_received) : undefined,
          balanceDue: data.balance_due !== undefined && data.balance_due !== null ? Number(data.balance_due) : undefined,
          status: data.status as any,
          trackingNumber: data.tracking_number,
          courier: data.courier,
          specialNotes: data.special_notes,
          history,
        };
        saveLocalOrder(order);
        return order;
      }
      if (error) {
        // Lookup failed (for example a dropped connection right after checkout). Show the copy this
        // device saved when the server confirmed the order, instead of "order not found".
        console.warn('Order lookup failed, using the saved copy:', error);
        return getStoredOrders().find((o) => o.orderId === orderId) || null;
      }
      return null;
    } catch (err) {
      console.warn('Error fetching order from Supabase:', err);
      return getStoredOrders().find((o) => o.orderId === orderId) || null;
    }
  }

  // Fallback to local storage cache only when Supabase is not configured
  const localOrders = getStoredOrders();
  return localOrders.find((o) => o.orderId === orderId) || null;
}

// ==============================================================================
// REALTIME CUSTOMER ORDER TRACKING SUBSCRIPTION MANAGER
// Multiplexed channel pooling: ensures single channel per order and clean cleanup
// ==============================================================================
interface OrderSubscriptionEntry {
  listeners: Set<() => void>;
  channel: any;
  pollInterval: any;
}

const orderSubscriptions = new Map<string, OrderSubscriptionEntry>();

export function subscribeToCustomerOrder(
  orderId: string,
  callback: () => void
): () => void {
  if (!orderId) return () => {};

  let entry = orderSubscriptions.get(orderId);
  if (!entry) {
    const listeners = new Set<() => void>();
    listeners.add(callback);

    let channel: any = null;
    if (isSupabaseConfigured()) {
      try {
        channel = supabase
          .channel(`order-track-${orderId}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'order_status_history',
              filter: `order_id=eq.${orderId}`,
            },
            () => {
              listeners.forEach((l) => l());
            }
          )
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'orders',
              filter: `id=eq.${orderId}`,
            },
            () => {
              listeners.forEach((l) => l());
            }
          )
          .subscribe();
      } catch (err) {
        console.warn(`Failed to initialize Realtime channel for order ${orderId}:`, err);
      }
    }

    // 15-second background polling fallback
    const pollInterval = setInterval(() => {
      listeners.forEach((l) => l());
    }, 15000);

    entry = { listeners, channel, pollInterval };
    orderSubscriptions.set(orderId, entry);
  } else {
    entry.listeners.add(callback);
  }

  // Cleanup handler
  return () => {
    const currentEntry = orderSubscriptions.get(orderId);
    if (!currentEntry) return;

    currentEntry.listeners.delete(callback);

    if (currentEntry.listeners.size === 0) {
      if (currentEntry.pollInterval) {
        clearInterval(currentEntry.pollInterval);
      }
      if (currentEntry.channel) {
        try {
          supabase.removeChannel(currentEntry.channel);
        } catch (err) {
          console.warn(`Error removing Realtime channel for order ${orderId}:`, err);
        }
      }
      orderSubscriptions.delete(orderId);
    }
  };
}

export function subscribeToCustomerOrdersList(
  userId: string,
  callback: () => void
): () => void {
  if (!userId || !isSupabaseConfigured()) return () => {};

  let channel: any = null;
  try {
    channel = supabase
      .channel(`customer-orders-list-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          callback();
        }
      )
      .subscribe();
  } catch (err) {
    console.warn(`Failed to initialize Realtime channel for user orders ${userId}:`, err);
  }

  return () => {
    if (channel) {
      try {
        supabase.removeChannel(channel);
      } catch (err) {
        console.warn(`Error removing Realtime channel for user orders ${userId}:`, err);
      }
    }
  };
}
