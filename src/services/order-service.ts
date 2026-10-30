import { CustomerOrder, ShippingDetails, CartItem, DeliverySpeed } from '../types';
import { generateOrderReference, calculateCartFrameCount, calculateFramePricing } from '../utils/pricing';

const STORAGE_KEY = 'sawah_demo_orders';

export interface OrderSubmissionPayload {
  items: CartItem[];
  subtotal: number;
  savings?: number;
  deliveryFee: number;
  total: number;
  shippingAddress: ShippingDetails;
  deliverySpeed: DeliverySpeed;
  paymentMethod: 'cash_on_delivery' | 'bank_transfer';
}

/**
 * Frontend demo order submission service.
 * In production this will call POST /api/orders, but in Phase 1 it safely simulates
 * order persistence in localStorage for realistic evaluation without collecting sensitive payment data.
 */
export async function submitOrder(
  payload: OrderSubmissionPayload
): Promise<{ success: boolean; order: CustomerOrder }> {
  // Simulate network dispatch latency (250ms)
  await new Promise((resolve) => setTimeout(resolve, 250));

  const totalFrames = calculateCartFrameCount(payload.items);
  const pricingSnapshot = calculateFramePricing(payload.items);

  const orderId = generateOrderReference();
  const newOrder: CustomerOrder = {
    orderId,
    createdAt: new Date().toISOString(),
    items: payload.items,
    subtotal: payload.subtotal,
    savings: payload.savings ?? pricingSnapshot.savings,
    deliveryFee: payload.deliveryFee,
    total: payload.total,
    totalFrames,
    bundleTierLabel: pricingSnapshot.tierLabel,
    shippingAddress: payload.shippingAddress,
    deliverySpeed: payload.deliverySpeed,
    paymentMethod: payload.paymentMethod,
    status: 'confirmed',
  };

  try {
    const existing = getStoredOrders();
    existing.unshift(newOrder);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing.slice(0, 20)));
  } catch {
    // Gracefully handle storage errors
  }

  return {
    success: true,
    order: newOrder,
  };
}

export function getStoredOrders(): CustomerOrder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function getOrderById(orderId: string): CustomerOrder | null {
  const orders = getStoredOrders();
  return orders.find((o) => o.orderId === orderId) || null;
}
