import { Order, PaymentStatus } from '../types';

export const COMPLETED_ORDER_STATUSES = ['Completed', 'Delivered'] as const;
export const ACTIVE_ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
] as const;
export const CANCELLED_ORDER_STATUSES = ['Cancelled', 'Refunded'] as const;

export function isCompletedOrderStatus(status?: string | null): boolean {
  return status === 'Completed' || status === 'Delivered';
}

export function isActiveOrderStatus(status?: string | null): boolean {
  return (
    status === 'Pending' ||
    status === 'Confirmed' ||
    status === 'Processing' ||
    status === 'Shipped' ||
    status === 'Out for Delivery'
  );
}

export function isCancelledOrRefundedStatus(status?: string | null): boolean {
  return status === 'Cancelled' || status === 'Refunded';
}

export function getCompletedOrders(orders: Order[]): Order[] {
  return orders.filter((o) => isCompletedOrderStatus(o.status));
}

export function calculateTotalRevenue(orders: Order[]): number {
  return getCompletedOrders(orders).reduce((sum, o) => sum + (Number(o.grandTotal) || 0), 0);
}

export function calculateAverageOrderValue(orders: Order[]): number {
  const completed = getCompletedOrders(orders);
  if (completed.length === 0) return 0;
  const total = completed.reduce((sum, o) => sum + (Number(o.grandTotal) || 0), 0);
  return Math.round(total / completed.length);
}

/**
 * Sums remaining unpaid balances across non-cancelled/non-refunded orders.
 */
export function calculateTotalBalanceOwed(orders: Order[]): number {
  return orders.reduce((sum, o) => {
    if (isCancelledOrRefundedStatus(o.status)) return sum;
    const due = Number(o.balanceDue);
    return sum + (Number.isFinite(due) && due > 0 ? due : 0);
  }, 0);
}

/**
 * Keeps paymentStatus, amountReceived, and balanceDue mathematically consistent.
 */
export function normalizeOrderPayment(
  grandTotal: number,
  paymentStatus: PaymentStatus,
  amountReceived: number
): { paymentStatus: PaymentStatus; amountReceived: number; balanceDue: number } {
  const safeTotal = Math.max(0, Number.isFinite(grandTotal) ? grandTotal : 0);
  const rawReceived = Math.max(0, Number.isFinite(amountReceived) ? amountReceived : 0);

  if (paymentStatus === 'Paid') {
    const normalizedReceived = Math.max(safeTotal, rawReceived);
    return {
      paymentStatus: 'Paid',
      amountReceived: normalizedReceived,
      balanceDue: 0,
    };
  }

  if (paymentStatus === 'Unpaid') {
    return {
      paymentStatus: 'Unpaid',
      amountReceived: 0,
      balanceDue: safeTotal,
    };
  }

  // Partially Paid
  const clampedReceived = Math.min(rawReceived, safeTotal);
  const balanceDue = Math.max(0, safeTotal - clampedReceived);
  return {
    paymentStatus: balanceDue === 0 && safeTotal > 0 ? 'Paid' : 'Partially Paid',
    amountReceived: clampedReceived,
    balanceDue,
  };
}

export function getLocalMonthKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function isOrderInLocalMonth(
  createdAt: number,
  targetYear: number,
  targetMonth1Based: number
): boolean {
  if (!Number.isFinite(createdAt)) return false;
  const date = new Date(createdAt);
  return date.getFullYear() === targetYear && date.getMonth() + 1 === targetMonth1Based;
}

export function parseLocalDateStartMs(ymd: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((ymd || '').trim());
  if (!match) return null;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, monthIndex, day, 0, 0, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d.getTime();
}

export function parseLocalDateEndMs(ymd: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((ymd || '').trim());
  if (!match) return null;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, monthIndex, day, 23, 59, 59, 999);
  return Number.isNaN(d.getTime()) ? null : d.getTime();
}

export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function escapeHtml(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
