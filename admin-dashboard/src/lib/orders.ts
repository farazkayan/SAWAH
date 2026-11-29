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

    // 1. Authoritative Edge Function manual order creation (uses service_role atomic transaction)
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const authToken = session?.access_token || resolvedKey;

      const fnUrl = `${resolvedUrl.replace(/\/+$/, '')}/functions/v1/order-operations`;
      const res = await fetch(fnUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: resolvedKey,
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          action: 'create-order',
          manualOrderData: orderData,
        }),
      });

      if (res.ok) {
        const result = await res.json();
        if (result.success && result.order) {
          const fullOrder = mapDbRowToOrder(result.order);
          const local = getLocalOrders();
          saveLocalOrders([fullOrder, ...local]);
          fetchAllOrders();
          return fullOrder;
        }
      } else {
        const errBody = await res.json().catch(() => ({}));
        if (errBody?.error) failureMessage = errBody.error;
      }
    } catch (edgeFnErr: any) {
      if (edgeFnErr?.message) failureMessage = edgeFnErr.message;
      console.warn('Edge function manual order creation failed, attempting direct Supabase query:', edgeFnErr);
    }

    // 2. Direct Supabase RPC / table fallback
    const { data: seqData, error: seqError } = await supabase.rpc('next_order_reference');
    if (seqError) {
      throw new Error(seqError.message || failureMessage);
    }

    const seq = Array.isArray(seqData) ? seqData[0] : seqData;
    const orderNumber = seq?.order_number;
    const orderId = seq?.order_id;

    if (!orderNumber || !orderId) {
      throw new Error(failureMessage);
    }

    const { data, error } = await supabase
      .from('orders')
      .insert({
        id: orderId,
        order_number: orderNumber,
        customer_name: orderData.customerName,
        phone: orderData.phone,
        address: orderData.address,
        district: orderData.district,
        product_type: orderData.productType,
        frame_color: orderData.frameColor,
        design_selected: orderData.designSelected,
        quantity: orderData.quantity,
        unit_price: orderData.unitPrice,
        total_price: orderData.totalPrice,
        delivery_charge: orderData.deliveryCharge,
        grand_total: orderData.grandTotal,
        special_notes: orderData.specialNotes || null,
        delivery_method: orderData.deliveryMethod,
        estimated_delivery_date: orderData.estimatedDeliveryDate || null,
        payment_status: orderData.paymentStatus,
        amount_received: orderData.amountReceived,
        balance_due: orderData.balanceDue,
        status: orderData.status,
        packaging_checklist: orderData.packagingChecklist || [],
        created_by: orderData.createdBy || 'admin',
        created_at: new Date(timestamp).toISOString(),
        updated_at: new Date(timestamp).toISOString(),
      })
      .select()
      .single();

    if (error || !data) {
      throw new Error(error?.message || failureMessage);
    }

    const { error: itemError } = await supabase.from('order_items').insert({
      order_id: orderId,
      product_id: 'manual-frame',
      product_name: orderData.productType,
      frame_finish: orderData.frameColor.toLowerCase().includes('white') ? 'white' : 'black',
      orientation: 'portrait',
      quantity: orderData.quantity,
      unit_price: orderData.unitPrice,
      total_price: orderData.totalPrice,
      design_selected: orderData.designSelected,
    });
    if (itemError) {
      throw new Error(itemError.message);
    }

    const fullOrder = mapDbRowToOrder(data);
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
    const { error } = await supabase.from('orders').delete().eq('id', orderId);
    if (error) throw error;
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

export async function fetchAllOrders(): Promise<Order[]> {
  if (isFetchingOrders) {
    return cachedOrders.length > 0 ? cachedOrders : getLocalOrders();
  }

  isFetchingOrders = true;
  try {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        const mapped = data.map(mapDbRowToOrder);
        cachedOrders = mapped;
        saveLocalOrders(mapped);
        notifyOrdersListeners(mapped);
        return mapped;
      } else if (error) {
        console.warn('Supabase fetchAllOrders query returned error:', error.message);
      }
    }
  } catch (err) {
    console.warn('Supabase fetchAllOrders network error:', err);
  } finally {
    isFetchingOrders = false;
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
