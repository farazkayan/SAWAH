import { CartItem, CityZone, DeliverySpeed } from '../types';

/**
 * Official Sawah Pricing Rules:
 * - A4 frames in Matte Black or Studio White, Portrait or Landscape.
 * - Standard frames and custom photo-framed images all follow the EXACT same pricing.
 * - Free photo customization (no design, upload, orientation or finish surcharges).
 * - Total frame bundle price formula for any positive whole-number quantity N:
 *     Total frame price = ৳499 + (N − 1) × ৳400
 * - For an empty cart (N = 0), frame subtotal is ৳0.
 * - Every additional frame costs ৳400, automatically saving ৳99 compared to ৳499 single-frame price.
 * - Bundle savings formula:
 *     Savings = max(0, N - 1) × ৳99 = Quantity × ৳499 − Bundle Total
 */
export const FIRST_FRAME_PRICE = 499;
export const ADDITIONAL_FRAME_PRICE = 400;
export const SAVINGS_PER_ADDITIONAL_FRAME = 99; // 499 - 400
export const BASE_FRAME_PRICE = FIRST_FRAME_PRICE; // 499

/**
 * Advertised pricing examples and promotional milestones.
 * NOTE: These 4 tiers are showcase examples, NOT purchase limits!
 */
export const ADVERTISED_BUNDLE_TIERS: Record<number, number> = {
  1: 499,
  2: 899,
  3: 1299,
  4: 1699,
};

/**
 * For backwards compatibility with existing imports.
 */
export const FRAME_BUNDLE_PRICES = {
  1: 499,
  2: 899,
  3: 1299,
  4: 1699,
} as const;

export type SupportedFrameQuantity = number;

export const FREE_DELIVERY_THRESHOLD = 5000;
export const STANDARD_DELIVERY_FEE = 70;

export const DELIVERY_RATES = {
  dhaka: {
    standard: 70,
    express: 250,
  },
  outside: {
    standard: 220,
    express: 380,
  },
} as const;

/**
 * Central authoritative frame subtotal calculation for positive integer quantity.
 * Formula: ৳499 + (quantity - 1) * ৳400
 * Empty cart (0) = ৳0.
 * Invalid, negative, fractional, or non-finite inputs return null to prevent accidental free orders.
 */
export function calculateFrameSubtotal(quantity: number): number | null {
  if (!Number.isSafeInteger(quantity) || quantity < 0) {
    return null;
  }

  if (quantity === 0) {
    return 0;
  }

  return FIRST_FRAME_PRICE + (quantity - 1) * ADDITIONAL_FRAME_PRICE;
}

/**
 * Calculate bundle savings compared to purchasing each frame at the single-frame price (৳499).
 * Formula: max(0, quantity - 1) * ৳99
 */
export function calculateBundleSavings(quantity: number): number {
  if (!Number.isSafeInteger(quantity) || quantity <= 1) {
    return 0;
  }
  return (quantity - 1) * SAVINGS_PER_ADDITIONAL_FRAME;
}

/**
 * Validates whether quantity is a supported positive whole integer.
 */
export function isValidFrameQuantity(qty: number): boolean {
  return Number.isSafeInteger(qty) && qty >= 1;
}

/**
 * Backward-compatible helper for quantity validation.
 * Supports any positive whole integer (no arbitrary 4-frame cap).
 */
export function isSupportedBundleQuantity(qty: number): qty is SupportedFrameQuantity {
  return isValidFrameQuantity(qty);
}

/**
 * Returns the bundle total for any positive integer quantity of physical frames,
 * or null if the quantity is invalid (negative, non-integer, non-finite).
 */
export function getFrameBundlePrice(qty: number): number | null {
  return calculateFrameSubtotal(qty);
}

/**
 * Count the total physical frames represented across all cart line items.
 * Validates that quantities are positive integers.
 */
export function calculateCartFrameCount(items: CartItem[]): number {
  return items.reduce((sum, item) => {
    const qty = item.quantity;
    const frameMultiplier = item.frameCount && item.frameCount > 0 ? item.frameCount : 1;
    return sum + (Number.isSafeInteger(qty) && qty > 0 ? qty * frameMultiplier : 0);
  }, 0);
}

export interface FramePricingResult {
  totalFrames: number;
  isValidTier: boolean;
  subtotal: number;
  savings: number;
  referencePrice: number; // totalFrames * 499 (undiscounted reference)
  additionalFramePrice: number; // 400
  firstFramePrice: number; // 499
  savingsPerAdditionalFrame: number; // 99
  tierPrice: number | null;
  tierLabel: string;
  savingsMessage?: string;
  exceedsMaxQuantity: boolean;
  requiresQuote: boolean;
  message?: string;
}

/**
 * Authoritative client-side calculation for frame bundle pricing across the whole cart.
 * Accepts either an array of CartItem or a total frame count.
 */
export function calculateFramePricing(input: CartItem[] | number): FramePricingResult {
  const totalFrames = typeof input === 'number' ? input : calculateCartFrameCount(input);

  // Guard against non-integer, negative, or invalid quantities
  if (!Number.isSafeInteger(totalFrames) || totalFrames < 0) {
    return {
      totalFrames: 0,
      isValidTier: false,
      subtotal: 0,
      savings: 0,
      referencePrice: 0,
      additionalFramePrice: ADDITIONAL_FRAME_PRICE,
      firstFramePrice: FIRST_FRAME_PRICE,
      savingsPerAdditionalFrame: SAVINGS_PER_ADDITIONAL_FRAME,
      tierPrice: null,
      tierLabel: 'Invalid quantity',
      exceedsMaxQuantity: false,
      requiresQuote: false,
      message: 'Invalid frame quantity.',
    };
  }

  if (totalFrames === 0) {
    return {
      totalFrames: 0,
      isValidTier: true,
      subtotal: 0,
      savings: 0,
      referencePrice: 0,
      additionalFramePrice: ADDITIONAL_FRAME_PRICE,
      firstFramePrice: FIRST_FRAME_PRICE,
      savingsPerAdditionalFrame: SAVINGS_PER_ADDITIONAL_FRAME,
      tierPrice: 0,
      tierLabel: '0 frames',
      exceedsMaxQuantity: false,
      requiresQuote: false,
    };
  }

  const subtotal = calculateFrameSubtotal(totalFrames)!;
  const savings = calculateBundleSavings(totalFrames);
  const referencePrice = totalFrames * FIRST_FRAME_PRICE;

  const tierLabel = `${totalFrames} ${totalFrames === 1 ? 'piece' : 'pieces'}`;
  const savingsMessage =
    savings > 0
      ? `Save ${formatPrice(savings)} (${formatPrice(SAVINGS_PER_ADDITIONAL_FRAME)} per additional frame)`
      : undefined;

  return {
    totalFrames,
    isValidTier: true,
    subtotal,
    savings,
    referencePrice,
    additionalFramePrice: ADDITIONAL_FRAME_PRICE,
    firstFramePrice: FIRST_FRAME_PRICE,
    savingsPerAdditionalFrame: SAVINGS_PER_ADDITIONAL_FRAME,
    tierPrice: subtotal,
    tierLabel,
    savingsMessage,
    exceedsMaxQuantity: false,
    requiresQuote: false,
  };
}

/**
 * Legacy compatible helper returning integer subtotal for valid cart or 0.
 */
export function calculateSubtotal(items: CartItem[]): number {
  const pricing = calculateFramePricing(items);
  return pricing.subtotal;
}

/**
 * Format an integer or numeric amount into Bangladeshi Taka (BDT) representation.
 * Example: 499 -> "৳499", 1299 -> "৳1,299"
 */
export function formatPrice(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || isNaN(amount)) {
    return '৳—';
  }
  const rounded = Math.round(amount);
  const formatted = new Intl.NumberFormat('en-BD', {
    maximumFractionDigits: 0,
  }).format(rounded);
  return `৳${formatted}`;
}

/**
 * Calculate the shipping fee based on location, delivery speed, and qualifying free shipping threshold.
 * Delivery charges are strictly separate from frame bundle pricing.
 */
export function calculateDeliveryFee(
  subtotal: number,
  cityZone: CityZone = 'dhaka',
  speed: DeliverySpeed = 'standard'
): number {
  if (itemsQualifyForFreeDelivery(subtotal) && speed === 'standard' && cityZone === 'dhaka') {
    return 0;
  }

  const baseRate = DELIVERY_RATES[cityZone][speed];

  // If subtotal qualifies for free shipping, apply discount on other delivery tiers
  if (itemsQualifyForFreeDelivery(subtotal)) {
    if (cityZone === 'dhaka' && speed === 'express') {
      return Math.max(0, baseRate - DELIVERY_RATES.dhaka.standard);
    }
    if (cityZone === 'outside') {
      return Math.max(80, baseRate - DELIVERY_RATES.dhaka.standard);
    }
  }

  return baseRate;
}

export function itemsQualifyForFreeDelivery(subtotal: number): boolean {
  return subtotal >= FREE_DELIVERY_THRESHOLD;
}

export function amountNeededForFreeDelivery(subtotal: number): number {
  return Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);
}

/**
 * Validate Bangladesh mobile phone numbers.
 * Supports: 01712345678, +8801712345678, 8801712345678, with optional spaces or hyphens.
 */
export function validateBangladeshiPhone(input: string): { valid: boolean; normalized: string; error?: string } {
  const cleaned = input.replace(/[\s-]/g, '');

  const regex = /^(?:\+?88)?(01[3-9]\d{8})$/;
  const match = cleaned.match(regex);

  if (!match) {
    if (cleaned.length === 0) {
      return { valid: false, normalized: '', error: 'Phone number is required' };
    }
    return {
      valid: false,
      normalized: cleaned,
      error: 'Please enter a valid 11-digit Bangladeshi mobile number (e.g. 01712-345678)',
    };
  }

  const standard11 = match[1];
  return {
    valid: true,
    normalized: standard11,
  };
}

/**
 * Deterministic or random order reference generator with "SWH-" prefix.
 */
export function generateOrderReference(seed?: number): string {
  if (seed !== undefined) {
    return `SWH-${String(seed).padStart(5, '0')}`;
  }
  const randomNum = Math.floor(10000 + Math.random() * 90000);
  return `SWH-${randomNum}`;
}
