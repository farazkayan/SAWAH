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
    try {
      // 1. Acquire next SW-XXXX order sequence atomically from Supabase
      const { data: seqData, error: seqError } = await supabase.rpc('next_order_reference');
      if (seqError || !seqData) {
        throw new Error(`Failed to generate order ID: ${seqError?.message || 'Sequence error'}`);
      }

      const seq = Array.isArray(seqData) ? seqData[0] : seqData;
      const orderNumber = seq?.order_number;
      const orderId = seq?.order_id;

      if (!orderNumber || !orderId) {
        throw new Error('Sequence failed to yield a valid order number and ID');
      }

      // 2. Insert into orders table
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
        throw error || new Error('Order insertion failed');
      }

      // 3. Insert relational order_item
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
      return fullOrder;
    } catch (err: any) {
      console.error('Supabase createOrder error, falling back to local state:', err);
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

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const timestamp = Date.now();
  if (isSupabaseConfigured()) {
    try {
      const { error } = await supabase
        .from('orders')
        .update({
          status,
          updated_at: new Date(timestamp).toISOString(),
        })
        .eq('id', orderId);

      if (error) throw error;
    } catch (err) {
      console.warn('Error updating status in Supabase:', err);
    }
  }

  // Update local cache
  const local = getLocalOrders();
  const updated = local.map(o => o.id === orderId ? { ...o, status, updatedAt: timestamp } : o);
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

export function subscribeToOrders(callback: (orders: Order[]) => void) {
  let isCancelled = false;

  async function fetchAll() {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('orders')
          .select('*')
          .order('created_at', { ascending: false });

        if (!error && data) {
          const mapped = data.map(mapDbRowToOrder);
          saveLocalOrders(mapped);
          if (!isCancelled) callback(mapped);
          return;
        }
      } catch (err) {
        console.warn('Supabase subscribeToOrders error:', err);
      }
    }

    if (!isCancelled) {
      callback(getLocalOrders());
    }
  }

  fetchAll();

  // Supabase Realtime channel for live updates
  let channel: any = null;
  if (isSupabaseConfigured()) {
    channel = supabase
      .channel('schema-orders-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => {
          fetchAll();
        }
      )
      .subscribe();
  }

  // Periodic poll fallback for live multi-tab synchronization
  const interval = setInterval(() => {
    fetchAll();
  }, 10000);

  return () => {
    isCancelled = true;
    clearInterval(interval);
    if (channel) {
      supabase.removeChannel(channel);
    }
  };
}
