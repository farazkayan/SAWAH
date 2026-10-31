import { supabase, isSupabaseConfigured } from './supabase';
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
    // 1. Authoritative Edge Function manual order creation (uses service_role atomic transaction)
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://iwfcwwzbijwanxyucwru.supabase.co';
      const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
      const { data: { session } } = await supabase.auth.getSession();
      const authToken = session?.access_token || supabaseKey;

      const fnUrl = `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/order-operations`;
      const res = await fetch(fnUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabaseKey,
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
      }
    } catch (edgeFnErr) {
      console.warn('Edge function manual order creation failed, attempting direct Supabase query:', edgeFnErr);
    }

    // 2. Direct Supabase RPC / table fallback
    try {
      const { data: seqData, error: seqError } = await supabase.rpc('next_order_reference');
      if (!seqError && seqData) {
        const seq = Array.isArray(seqData) ? seqData[0] : seqData;
        const orderNumber = seq?.order_number;
        const orderId = seq?.order_id;

        if (orderNumber && orderId) {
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

          if (!error && data) {
            await supabase.from('order_items').insert({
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

            const fullOrder = mapDbRowToOrder(data);
            const local = getLocalOrders();
            saveLocalOrders([fullOrder, ...local]);
            fetchAllOrders();
            return fullOrder;
          }
        }
      }
    } catch (err: any) {
      console.warn('Direct Supabase createOrder fallback failed:', err);
    }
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

  saveLocalOrders([fullOrder, ...localOrders]);
  return fullOrder;
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  options?: { courier?: string; trackingNumber?: string }
): Promise<void> {
  const timestamp = Date.now();
  if (isSupabaseConfigured()) {
    try {
      const updatePayload: any = {
        status,
        updated_at: new Date(timestamp).toISOString(),
      };
      if (options?.courier !== undefined) updatePayload.courier = options.courier;
      if (options?.trackingNumber !== undefined) updatePayload.tracking_number = options.trackingNumber;

      const { error } = await supabase
        .from('orders')
        .update(updatePayload)
        .eq('id', orderId);

      if (error) throw error;
    } catch (err) {
      console.warn('Error updating status in Supabase:', err);
    }
  }

  // Update local cache
  const local = getLocalOrders();
  const updated = local.map(o =>
    o.id === orderId
      ? {
          ...o,
          status,
          ...(options?.courier ? { courier: options.courier } : {}),
          ...(options?.trackingNumber ? { trackingNumber: options.trackingNumber } : {}),
          updatedAt: timestamp,
        }
      : o
  );
  saveLocalOrders(updated);
}

export async function updateOrder(orderId: string, orderData: Partial<Order>): Promise<void> {
  const timestamp = Date.now();
  if (isSupabaseConfigured()) {
    try {
      const dbUpdates: any = {
        updated_at: new Date(timestamp).toISOString(),
      };

      if (orderData.customerName !== undefined) dbUpdates.customer_name = orderData.customerName;
      if (orderData.phone !== undefined) dbUpdates.phone = orderData.phone;
      if (orderData.address !== undefined) dbUpdates.address = orderData.address;
      if (orderData.district !== undefined) dbUpdates.district = orderData.district;
      if (orderData.productType !== undefined) dbUpdates.product_type = orderData.productType;
      if (orderData.frameColor !== undefined) dbUpdates.frame_color = orderData.frameColor;
      if (orderData.designSelected !== undefined) dbUpdates.design_selected = orderData.designSelected;
      if (orderData.quantity !== undefined) dbUpdates.quantity = orderData.quantity;
      if (orderData.unitPrice !== undefined) dbUpdates.unit_price = orderData.unitPrice;
      if (orderData.totalPrice !== undefined) dbUpdates.total_price = orderData.totalPrice;
      if (orderData.deliveryCharge !== undefined) dbUpdates.delivery_charge = orderData.deliveryCharge;
      if (orderData.grandTotal !== undefined) dbUpdates.grand_total = orderData.grandTotal;
      if (orderData.amountReceived !== undefined) dbUpdates.amount_received = orderData.amountReceived;
      if (orderData.balanceDue !== undefined) dbUpdates.balance_due = orderData.balanceDue;
      if (orderData.status !== undefined) dbUpdates.status = orderData.status;
      if (orderData.paymentStatus !== undefined) dbUpdates.payment_status = orderData.paymentStatus;
      if (orderData.packagingChecklist !== undefined) dbUpdates.packaging_checklist = orderData.packagingChecklist;
      if (orderData.specialNotes !== undefined) dbUpdates.special_notes = orderData.specialNotes;
      if (orderData.deliveryMethod !== undefined) dbUpdates.delivery_method = orderData.deliveryMethod;
      if (orderData.estimatedDeliveryDate !== undefined) dbUpdates.estimated_delivery_date = orderData.estimatedDeliveryDate;
      if (orderData.courier !== undefined) dbUpdates.courier = orderData.courier;
      if (orderData.trackingNumber !== undefined) dbUpdates.tracking_number = orderData.trackingNumber;

      const { error } = await supabase
        .from('orders')
        .update(dbUpdates)
        .eq('id', orderId);

      if (error) throw error;
    } catch (err) {
      console.warn('Error updating order in Supabase:', err);
    }
  }

  // Update local cache
  const local = getLocalOrders();
  const updated = local.map(o => o.id === orderId ? { ...o, ...orderData, updatedAt: timestamp } : o);
  saveLocalOrders(updated);
}

export async function deleteOrder(orderId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    try {
      const { error } = await supabase.from('orders').delete().eq('id', orderId);
      if (error) throw error;
    } catch (err) {
      console.warn('Error deleting order in Supabase:', err);
    }
  }

  const local = getLocalOrders();
  saveLocalOrders(local.filter(o => o.id !== orderId));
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
