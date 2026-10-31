import { CustomerOrder, ShippingDetails, CartItem, DeliverySpeed } from '../types';
import { calculateCartFrameCount, calculateFramePricing } from '../utils/pricing';
import { supabase, isSupabaseConfigured } from './supabase';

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

  const idempotencyKey = payload.idempotencyKey?.trim() || `sw_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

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

  let res: Response;
  try {
    res = await fetch(fnUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        action: 'create-order',
        items: payload.items,
        shippingAddress: payload.shippingAddress,
        deliverySpeed: payload.deliverySpeed,
        paymentMethod: payload.paymentMethod,
        specialNotes: payload.specialNotes,
        idempotencyKey,
        guestSessionId,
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
      if (errJson?.error) {
        serverErrorMessage = errJson.error;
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
    orderId: dbOrder.id, // Strictly server-issued SW-XXXX
    createdAt: dbOrder.created_at || new Date().toISOString(),
    items: payload.items,
    subtotal: Number(dbOrder.total_price),
    savings: Number(dbOrder.bundle_savings),
    deliveryFee: Number(dbOrder.delivery_charge),
    total: Number(dbOrder.grand_total),
    totalFrames: dbOrder.quantity,
    bundleTierLabel: `${dbOrder.quantity} ${dbOrder.quantity === 1 ? 'frame' : 'frames'}`,
    shippingAddress: payload.shippingAddress,
    deliverySpeed: payload.deliverySpeed,
    paymentMethod: payload.paymentMethod,
    status: 'confirmed',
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
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function getOrderById(orderId: string): Promise<CustomerOrder | null> {
  // Check local cache first
  const localOrders = getStoredOrders();
  const local = localOrders.find((o) => o.orderId === orderId);
  if (local) return local;

  // Query Supabase if configured
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select(`
          id,
          created_at,
          customer_name,
          phone,
          address,
          city_zone,
          delivery_speed,
          payment_method,
          status,
          quantity,
          total_price,
          bundle_savings,
          delivery_charge,
          grand_total,
          order_items (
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
        const order: CustomerOrder = {
          orderId: data.id,
          createdAt: data.created_at,
          items: (data.order_items || []).map((item: any, idx: number) => ({
            id: `item-${idx}`,
            productId: item.product_id,
            variantId: `v-${item.frame_finish}`,
            name: item.product_name,
            sizeName: 'A4',
            dimensions: '210 × 297 mm',
            price: Number(item.unit_price),
            quantity: item.quantity,
            imagePath: item.custom_thumbnail_url || (item.frame_finish === 'white' ? '/images/products/a4-white-portrait.webp' : '/images/products/a4-black-portrait.webp'),
            frameTone: item.frame_finish === 'white' ? 'white' : 'black',
            selectedMat: 'Custom Mount',
            isCustomFrame: item.is_custom_frame,
            frameFinish: item.frame_finish,
            orientation: item.orientation,
            customThumbnailUrl: item.custom_thumbnail_url,
          })),
          subtotal: Number(data.total_price),
          savings: Number(data.bundle_savings),
          deliveryFee: Number(data.delivery_charge),
          total: Number(data.grand_total),
          totalFrames: data.quantity,
          bundleTierLabel: `${data.quantity} pieces`,
          shippingAddress: {
            fullName: data.customer_name,
            phoneNumber: data.phone,
            addressLine: data.address,
            cityZone: data.city_zone as any,
          },
          deliverySpeed: data.delivery_speed as any,
          paymentMethod: data.payment_method as any,
          status: 'confirmed',
        };
        saveLocalOrder(order);
        return order;
      }
    } catch (err) {
      console.warn('Error fetching order from Supabase:', err);
    }
  }

  return null;
}
