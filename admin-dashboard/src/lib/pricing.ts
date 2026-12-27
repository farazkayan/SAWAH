/**
 * SAWAH price rules for orders entered in the dashboard. They must match the storefront
 * (src/utils/pricing.ts) and checkout (supabase/functions/order-operations).
 * tests/admin-storefront-consistency.test.ts compares all three.
 */
export const FIRST_FRAME_PRICE = 499;
export const ADDITIONAL_FRAME_PRICE = 400;
export const FREE_DELIVERY_THRESHOLD = 5000;

export interface OrderSubtotal {
  /** Quantity × unit price, before the bundle discount */
  gross: number;
  bundleSavings: number;
  totalPrice: number;
}

/** The bundle price applies at the standard unit price. Any other unit price is a custom quote and is kept as typed. */
export function computeOrderSubtotal(quantity: number, unitPrice: number): OrderSubtotal {
  const qty = Math.max(1, Math.floor(Number(quantity) || 1));
  const unit = Math.max(0, Number(unitPrice) || 0);
  const gross = qty * unit;
  const bundleSavings =
    unit === FIRST_FRAME_PRICE ? (qty - 1) * (FIRST_FRAME_PRICE - ADDITIONAL_FRAME_PRICE) : 0;
  return { gross, bundleSavings, totalPrice: gross - bundleSavings };
}

/** Standard delivery is free in Dhaka from ৳5,000, as on the storefront. */
export function suggestDeliveryCharge(totalPrice: number, district: string, standardCharge: number): number {
  const place = district.trim().toLowerCase();
  const isDhaka = place === '' || place.includes('dhaka');
  return isDhaka && totalPrice >= FREE_DELIVERY_THRESHOLD ? 0 : standardCharge;
}

/** Stores Bangladeshi mobiles as 01XXXXXXXXX, the format checkout uses. Other numbers are only trimmed. */
export function normalizePhone(input: string): string {
  const match = input.replace(/[\s-]/g, '').match(/^(?:\+?88)?(01[3-9]\d{8})$/);
  return match ? match[1] : input.trim();
}
