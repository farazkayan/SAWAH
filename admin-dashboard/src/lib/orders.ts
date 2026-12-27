import { supabase, isSupabaseConfigured, resolvedUrl, resolvedKey } from './supabase';
import { Order, OrderStatus } from '../types';

const LOCAL_STORAGE_ORDERS_KEY = 'sawah_admin_orders';

function mapDbRowToOrder(row: any): Order {
  return {
    id: row.id,
    orderNumber: row.order_number,
    customerName: row.customer_name,
    phone: row.phone,
    address: row.address,
    district: row.district || 'Dhaka',
    productType: row.product_type || 'A4 Framed Glossy Print',
    frameColor: row.frame_color || 'Black',
    designSelected: row.design_selected || 'Standard Print',
    quantity: row.quantity,
    unitPrice: Number(row.unit_price),
    totalPrice: Number(row.total_price),
    bundleSavings:
      row.bundle_savings !== undefined && row.bundle_savings !== null
        ? Number(row.bundle_savings)
        : Math.max(0, Number(row.quantity) * Number(row.unit_price) - Number(row.total_price)),
    deliveryCharge: Number(row.delivery_charge),
    grandTotal: Number(row.grand_total),
    specialNotes: row.special_notes || undefined,
    deliveryMethod: row.delivery_method || 'Courier',
    estimatedDeliveryDate: row.estimated_delivery_date || '',
    paymentStatus: row.payment_status as any,
    amountReceived: Number(row.amount_received || 0),
    balanceDue: Number(row.balance_due),
    status: row.status as OrderStatus,
    packagingChecklist: Array.isArray(row.packaging_checklist) ? row.packaging_checklist : [],
    courier: row.courier || undefined,
    trackingNumber: row.tracking_number || undefined,
    createdBy: row.created_by || 'admin',
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : Date.now(),
  };
}

function getLocalOrders(): Order[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_ORDERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalOrders(orders: Order[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_ORDERS_KEY, JSON.stringify(orders));
  } catch (err) {
    console.warn('Failed to cache orders locally:', err);
  }
}

export async function createOrder(
  orderData: Omit<Order, 'id' | 'orderNumber' | 'createdAt' | 'updatedAt'>
): Promise<Order> {
  const timestamp = Date.now();

  if (isSupabaseConfigured()) {
    let failureMessage = 'Could not create order in database.';

    // Authoritative Edge Function manual order creation (uses service_role atomic transaction)
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      throw new Error('Active admin session required to create orders. Please sign in again.');
    }

    const fnUrl = `${resolvedUrl.replace(/\/+$/, '')}/functions/v1/order-operations`;
    const res = await fetch(fnUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: resolvedKey,
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        action: 'create-order',
        manualOrderData: orderData,
      }),
    });

    const result = await res.json().catch(() => ({}));
    if (!res.ok || !result?.success || !result?.order) {
      throw new Error(result?.error || `${failureMessage} (HTTP ${res.status})`);
    }

    const fullOrder = mapDbRowToOrder(result.order);
    const local = getLocalOrders();
    saveLocalOrders([fullOrder, ...local]);
    fetchAllOrders();
    return fullOrder;
  }

  // Resilient fallback for local testing
  const localOrders = getLocalOrders();
  const nextNum = localOrders.length > 0 ? Math.max(...localOrders.map(o => o.orderNumber)) + 1 : 1;
  const orderId = `SW-${nextNum.toString().padStart(4, '0')}`;

  const fullOrder: Order = {
    ...orderData,
    id: orderId,
    orderNumber: nextNum,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  const nextOrders = [fullOrder, ...localOrders];
  cachedOrders = nextOrders;
  saveLocalOrders(nextOrders);
  notifyOrdersListeners(nextOrders);
  return fullOrder;
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  options?: { courier?: string; trackingNumber?: string }
): Promise<void> {
  const timestamp = Date.now();
  const normalizedCourier =
    options?.courier !== undefined ? options.courier.trim() || undefined : undefined;
  const normalizedTracking =
    options?.trackingNumber !== undefined ? options.trackingNumber.trim() || undefined : undefined;

  if (isSupabaseConfigured()) {
    const updatePayload: any = {
      status,
      updated_at: new Date(timestamp).toISOString(),
    };
    if (options?.courier !== undefined) updatePayload.courier = normalizedCourier ?? null;
    if (options?.trackingNumber !== undefined) updatePayload.tracking_number = normalizedTracking ?? null;

    const { error } = await supabase
      .from('orders')
      .update(updatePayload)
      .eq('id', orderId);

    if (error) throw error;
  }

  // Update in-memory and local cache immediately and notify subscribers
  const base = cachedOrders.length > 0 ? cachedOrders : getLocalOrders();
  const updated = base.map((o) =>
    o.id === orderId
      ? {
          ...o,
          status,
          ...(options?.courier !== undefined ? { courier: normalizedCourier } : {}),
          ...(options?.trackingNumber !== undefined ? { trackingNumber: normalizedTracking } : {}),
          updatedAt: timestamp,
        }
      : o
  );
  cachedOrders = updated;
  saveLocalOrders(updated);
  notifyOrdersListeners(updated);
}

export async function updateOrder(orderId: string, orderData: Partial<Order>): Promise<void> {
  const timestamp = Date.now();
  const sanitizedData: Partial<Order> = {
    ...orderData,
    ...(orderData.specialNotes !== undefined
      ? { specialNotes: orderData.specialNotes.trim() || undefined }
      : {}),
    ...(orderData.courier !== undefined
      ? { courier: orderData.courier.trim() || undefined }
      : {}),
    ...(orderData.trackingNumber !== undefined
      ? { trackingNumber: orderData.trackingNumber.trim() || undefined }
      : {}),
  };

  if (isSupabaseConfigured()) {
    const dbUpdates: any = {
      updated_at: new Date(timestamp).toISOString(),
    };

    if (sanitizedData.customerName !== undefined) dbUpdates.customer_name = sanitizedData.customerName;
    if (sanitizedData.phone !== undefined) dbUpdates.phone = sanitizedData.phone;
    if (sanitizedData.address !== undefined) dbUpdates.address = sanitizedData.address;
    if (sanitizedData.district !== undefined) dbUpdates.district = sanitizedData.district;
    if (sanitizedData.productType !== undefined) dbUpdates.product_type = sanitizedData.productType;
    if (sanitizedData.frameColor !== undefined) dbUpdates.frame_color = sanitizedData.frameColor;
    if (sanitizedData.designSelected !== undefined) dbUpdates.design_selected = sanitizedData.designSelected;
    if (sanitizedData.quantity !== undefined) dbUpdates.quantity = sanitizedData.quantity;
    if (sanitizedData.unitPrice !== undefined) dbUpdates.unit_price = sanitizedData.unitPrice;
    if (sanitizedData.totalPrice !== undefined) dbUpdates.total_price = sanitizedData.totalPrice;
    if (sanitizedData.bundleSavings !== undefined) dbUpdates.bundle_savings = sanitizedData.bundleSavings;
    if (sanitizedData.deliveryCharge !== undefined) dbUpdates.delivery_charge = sanitizedData.deliveryCharge;
    if (sanitizedData.grandTotal !== undefined) dbUpdates.grand_total = sanitizedData.grandTotal;
    if (sanitizedData.amountReceived !== undefined) dbUpdates.amount_received = sanitizedData.amountReceived;
    if (sanitizedData.balanceDue !== undefined) dbUpdates.balance_due = sanitizedData.balanceDue;
    if (sanitizedData.status !== undefined) dbUpdates.status = sanitizedData.status;
    if (sanitizedData.paymentStatus !== undefined) dbUpdates.payment_status = sanitizedData.paymentStatus;
    if (sanitizedData.packagingChecklist !== undefined) dbUpdates.packaging_checklist = sanitizedData.packagingChecklist;
    if (orderData.specialNotes !== undefined) dbUpdates.special_notes = sanitizedData.specialNotes || null;
    if (sanitizedData.deliveryMethod !== undefined) dbUpdates.delivery_method = sanitizedData.deliveryMethod;
    if (sanitizedData.estimatedDeliveryDate !== undefined) {
      dbUpdates.estimated_delivery_date = sanitizedData.estimatedDeliveryDate.trim() || null;
    }
    if (orderData.courier !== undefined) dbUpdates.courier = sanitizedData.courier || null;
    if (orderData.trackingNumber !== undefined) dbUpdates.tracking_number = sanitizedData.trackingNumber || null;

    const { error } = await supabase
      .from('orders')
      .update(dbUpdates)
      .eq('id', orderId);

    if (error) throw error;

    // Orders entered by hand have one summary line. Keep it in step so receipts match the order.
    const itemUpdates: Record<string, unknown> = {};
    if (sanitizedData.quantity !== undefined) itemUpdates.quantity = sanitizedData.quantity;
    if (sanitizedData.unitPrice !== undefined) itemUpdates.unit_price = sanitizedData.unitPrice;
    if (sanitizedData.totalPrice !== undefined) itemUpdates.total_price = sanitizedData.totalPrice;
    if (sanitizedData.productType !== undefined) itemUpdates.product_name = sanitizedData.productType;
    if (sanitizedData.designSelected !== undefined) itemUpdates.design_selected = sanitizedData.designSelected;
    if (sanitizedData.frameColor !== undefined) {
      itemUpdates.frame_finish = sanitizedData.frameColor.toLowerCase().includes('white') ? 'white' : 'black';
    }
    if (Object.keys(itemUpdates).length > 0) {
      const { error: itemError } = await supabase
        .from('order_items')
        .update(itemUpdates)
        .eq('order_id', orderId)
        .eq('product_id', 'manual-frame');
      if (itemError) throw itemError;
    }
  }

  // Update in-memory and local cache immediately and notify subscribers
  const base = cachedOrders.length > 0 ? cachedOrders : getLocalOrders();
  const updated = base.map((o) => (o.id === orderId ? { ...o, ...sanitizedData, updatedAt: timestamp } : o));
  cachedOrders = updated;
  saveLocalOrders(updated);
  notifyOrdersListeners(updated);
}

export async function deleteOrder(orderId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    throw new Error(
      'Orders cannot be permanently deleted because SAWAH enforces immutable audit retention. Cancel the order instead so history and customer tracking stay accurate.'
    );
  }

  const base = cachedOrders.length > 0 ? cachedOrders : getLocalOrders();
  const remaining = base.filter((o) => o.id !== orderId);
  cachedOrders = remaining;
  saveLocalOrders(remaining);
  notifyOrdersListeners(remaining);
}

export async function getOrdersByPhone(phone: string): Promise<Order[]> {
  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .eq('phone', phone)
        .order('created_at', { ascending: false })
        .limit(5);

      if (!error && data) {
        return data.map(mapDbRowToOrder);
      }
    } catch (err) {
      console.warn('Error querying orders by phone in Supabase:', err);
    }
  }

  const local = getLocalOrders();
  return local.filter(o => o.phone === phone).slice(0, 5);
}

// Shared Singleton Realtime Subscription Manager
type OrdersListener = (orders: Order[]) => void;
const ordersListeners = new Set<OrdersListener>();
let cachedOrders: Order[] = [];
let ordersChannel: any = null;
let ordersPollInterval: ReturnType<typeof setInterval> | null = null;
let isFetchingOrders = false;
let pendingOrdersRefresh = false;

/** The API returns at most 1,000 rows per request, so read page by page or totals would silently stop growing. */
async function fetchAllOrderRows(): Promise<{ data: any[] | null; error: { message: string } | null }> {
  const pageSize = 1000;
  const rows: any[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + pageSize - 1);
    if (error || !data) return { data: null, error };
    rows.push(...data);
    if (data.length < pageSize) return { data: rows, error: null };
  }
}

export async function fetchAllOrders(): Promise<Order[]> {
  if (isFetchingOrders) {
    pendingOrdersRefresh = true;
    return cachedOrders.length > 0 ? cachedOrders : getLocalOrders();
  }

  isFetchingOrders = true;
  try {
    if (isSupabaseConfigured()) {
      const { data, error } = await fetchAllOrderRows();

      if (!error && data) {
        const mapped = data.map(mapDbRowToOrder);
        cachedOrders = mapped;
        saveLocalOrders(mapped);
        notifyOrdersListeners(mapped);
        return mapped;
      } else if (error) {
        console.warn('Supabase fetchAllOrders query returned error:', error.message);
        return cachedOrders;
      }
    }
  } catch (err) {
    console.warn('Supabase fetchAllOrders network error:', err);
    if (isSupabaseConfigured()) {
      return cachedOrders;
    }
  } finally {
    isFetchingOrders = false;
    if (pendingOrdersRefresh) {
      pendingOrdersRefresh = false;
      fetchAllOrders();
    }
  }

  const local = getLocalOrders();
  cachedOrders = local;
  notifyOrdersListeners(local);
  return local;
}

function notifyOrdersListeners(orders: Order[]) {
  for (const listener of ordersListeners) {
    try {
      listener(orders);
    } catch (err) {
      console.error('Error invoking orders listener:', err);
    }
  }
}

export function subscribeToOrders(callback: (orders: Order[]) => void): () => void {
  ordersListeners.add(callback);

  // 1. Immediately emit current cached orders or localStorage orders
  const initial = cachedOrders.length > 0 ? cachedOrders : getLocalOrders();
  if (initial.length > 0) {
    callback(initial);
  }

  // 2. If this is the first active listener, initialize the shared Realtime channel and poller
  if (ordersListeners.size === 1) {
    if (isSupabaseConfigured()) {
      try {
        const channel = supabase.channel('admin-orders-stream');
        channel
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'orders' },
            () => {
              fetchAllOrders();
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'order_items' },
            () => {
              fetchAllOrders();
            }
          )
          .subscribe((status: string, err?: Error) => {
            if (err || status === 'CHANNEL_ERROR') {
              console.warn('Realtime orders channel warning:', status, err);
            }
          });
        ordersChannel = channel;
      } catch (err) {
        console.warn('Failed to initialize Realtime orders channel:', err);
      }
    }

    // Perform fresh server fetch
    fetchAllOrders();

    // Start background poll fallback for multi-tab sync and connection resilience
    ordersPollInterval = setInterval(() => {
      fetchAllOrders();
    }, 10000);
  } else {
    // If channel is already active, trigger a fetch to ensure latest data
    fetchAllOrders();
  }

  // 3. Return cleanup handler
  return () => {
    ordersListeners.delete(callback);

    // If no more components are listening, cleanly terminate Realtime channel and interval
    if (ordersListeners.size === 0) {
      if (ordersPollInterval) {
        clearInterval(ordersPollInterval);
        ordersPollInterval = null;
      }
      if (ordersChannel) {
        try {
          supabase.removeChannel(ordersChannel);
        } catch (err) {
          console.warn('Error removing orders Realtime channel:', err);
        }
        ordersChannel = null;
      }
    }
  };
}
