import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPrice,
  calculateSubtotal,
  calculateFrameSubtotal,
  calculateBundleSavings,
  calculateFramePricing,
  calculateCartFrameCount,
  getFrameBundlePrice,
  isSupportedBundleQuantity,
  isValidFrameQuantity,
  calculateDeliveryFee,
  itemsQualifyForFreeDelivery,
  amountNeededForFreeDelivery,
  validateBangladeshiPhone,
  generateOrderReference,
  FIRST_FRAME_PRICE,
  ADDITIONAL_FRAME_PRICE,
  SAVINGS_PER_ADDITIONAL_FRAME,
  ADVERTISED_BUNDLE_TIERS,
  FREE_DELIVERY_THRESHOLD,
  STANDARD_DELIVERY_FEE,
  DELIVERY_RATES,
} from './pricing';
import { SITE_CONFIG } from '../data/site-config';
import { CartItem } from '../types';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

test('official Sawah pricing constants and advertised tiers match specification', () => {
  assert.equal(FIRST_FRAME_PRICE, 499, 'First frame price must be ৳499');
  assert.equal(ADDITIONAL_FRAME_PRICE, 400, 'Additional frame price must be ৳400');
  assert.equal(SAVINGS_PER_ADDITIONAL_FRAME, 99, 'Savings per additional frame must be ৳99');

  assert.equal(ADVERTISED_BUNDLE_TIERS[1], 499);
  assert.equal(ADVERTISED_BUNDLE_TIERS[2], 899);
  assert.equal(ADVERTISED_BUNDLE_TIERS[3], 1299);
  assert.equal(ADVERTISED_BUNDLE_TIERS[4], 1699);
});

test('calculateFrameSubtotal accurately calculates official bundle prices for any positive whole integer', () => {
  // Empty cart
  assert.equal(calculateFrameSubtotal(0), 0);

  // Advertised milestones
  assert.equal(calculateFrameSubtotal(1), 499);
  assert.equal(calculateFrameSubtotal(2), 899);
  assert.equal(calculateFrameSubtotal(3), 1299);
  assert.equal(calculateFrameSubtotal(4), 1699);

  // Extended quantities beyond 4 (no arbitrary 4-frame cap!)
  assert.equal(calculateFrameSubtotal(5), 2099);
  assert.equal(calculateFrameSubtotal(6), 2499);
  assert.equal(calculateFrameSubtotal(10), 4099);
  assert.equal(calculateFrameSubtotal(20), 8099);
  assert.equal(calculateFrameSubtotal(50), 499 + 49 * 400); // 20,099

  // Invalid quantities return null
  assert.equal(calculateFrameSubtotal(-1), null);
  assert.equal(calculateFrameSubtotal(2.5), null);
  assert.equal(calculateFrameSubtotal(NaN), null);
  assert.equal(calculateFrameSubtotal(Infinity), null);
});

test('calculateBundleSavings calculates exact savings versus buying single frames at ৳499', () => {
  // Savings = Quantity * ৳499 - Bundle total = max(0, Quantity - 1) * ৳99
  assert.equal(calculateBundleSavings(0), 0);
  assert.equal(calculateBundleSavings(1), 0);
  assert.equal(calculateBundleSavings(2), 99);
  assert.equal(calculateBundleSavings(3), 198);
  assert.equal(calculateBundleSavings(4), 297);
  assert.equal(calculateBundleSavings(5), 396);
  assert.equal(calculateBundleSavings(6), 495);
  assert.equal(calculateBundleSavings(10), 891);
  assert.equal(calculateBundleSavings(20), 1881);

  // Verifying: Quantity * 499 - calculateFrameSubtotal(Quantity) === calculateBundleSavings(Quantity)
  for (const qty of [1, 2, 3, 4, 5, 6, 10, 20, 50]) {
    const singleTotal = qty * 499;
    const bundleSubtotal = calculateFrameSubtotal(qty)!;
    const expectedSavings = singleTotal - bundleSubtotal;
    assert.equal(calculateBundleSavings(qty), expectedSavings);
  }
});

test('formatPrice formats BDT currency properly with taka symbol', () => {
  assert.equal(formatPrice(499), '৳499');
  assert.equal(formatPrice(899), '৳899');
  assert.equal(formatPrice(1299), '৳1,299');
  assert.equal(formatPrice(1699), '৳1,699');
  assert.equal(formatPrice(2099), '৳2,099');
  assert.equal(formatPrice(4099), '৳4,099');
  assert.equal(formatPrice(8099), '৳8,099');
  assert.equal(formatPrice(0), '৳0');
  assert.equal(formatPrice(null), '৳—');
  assert.equal(formatPrice(undefined), '৳—');
});

test('quantity validation functions support any valid positive integer', () => {
  assert.equal(isValidFrameQuantity(1), true);
  assert.equal(isValidFrameQuantity(2), true);
  assert.equal(isValidFrameQuantity(3), true);
  assert.equal(isValidFrameQuantity(4), true);
  assert.equal(isValidFrameQuantity(5), true);
  assert.equal(isValidFrameQuantity(10), true);
  assert.equal(isValidFrameQuantity(100), true);

  assert.equal(isValidFrameQuantity(0), false);
  assert.equal(isValidFrameQuantity(-1), false);
  assert.equal(isValidFrameQuantity(2.5), false);
  assert.equal(isValidFrameQuantity(NaN), false);

  assert.equal(isSupportedBundleQuantity(5), true);
  assert.equal(isSupportedBundleQuantity(20), true);
});

test('getFrameBundlePrice delegates to central subtotal formula without 4-frame cap', () => {
  assert.equal(getFrameBundlePrice(1), 499);
  assert.equal(getFrameBundlePrice(2), 899);
  assert.equal(getFrameBundlePrice(3), 1299);
  assert.equal(getFrameBundlePrice(4), 1699);
  assert.equal(getFrameBundlePrice(5), 2099);
  assert.equal(getFrameBundlePrice(10), 4099);
  assert.equal(getFrameBundlePrice(20), 8099);
  assert.equal(getFrameBundlePrice(0), 0);
  assert.equal(getFrameBundlePrice(-1), null);
});

test('calculateCartFrameCount accurately sums physical frames across mixed items', () => {
  const mixedItems: CartItem[] = [
    {
      id: 'item-1',
      productId: 'a4-black-portrait',
      variantId: 'v-black-portrait',
      name: 'A4 Black Frame · Portrait',
      sizeName: 'A4',
      dimensions: '210 × 297 mm',
      price: 499,
      quantity: 2,
      imagePath: '/images/products/a4-black-portrait.webp',
      frameTone: 'black',
    },
    {
      id: 'item-2',
      productId: 'a4-white-landscape',
      variantId: 'v-white-landscape',
      name: 'A4 White Frame · Landscape',
      sizeName: 'A4',
      dimensions: '297 × 210 mm',
      price: 499,
      quantity: 3,
      imagePath: '/images/products/a4-white-landscape.webp',
      frameTone: 'white',
    },
  ];

  assert.equal(calculateCartFrameCount(mixedItems), 5);
});

test('calculateFramePricing computes whole-cart bundle subtotal and savings for all quantities', () => {
  // 1 frame
  const r1 = calculateFramePricing(1);
  assert.equal(r1.isValidTier, true);
  assert.equal(r1.subtotal, 499);
  assert.equal(r1.savings, 0);
  assert.equal(r1.referencePrice, 499);
  assert.equal(r1.exceedsMaxQuantity, false);
  assert.equal(r1.requiresQuote, false);

  // 2 frames
  const r2 = calculateFramePricing(2);
  assert.equal(r2.isValidTier, true);
  assert.equal(r2.subtotal, 899);
  assert.equal(r2.savings, 99);
  assert.equal(r2.referencePrice, 998);

  // 3 frames
  const r3 = calculateFramePricing(3);
  assert.equal(r3.isValidTier, true);
  assert.equal(r3.subtotal, 1299);
  assert.equal(r3.savings, 198);
  assert.equal(r3.referencePrice, 1497);

  // 4 frames
  const r4 = calculateFramePricing(4);
  assert.equal(r4.isValidTier, true);
  assert.equal(r4.subtotal, 1699);
  assert.equal(r4.savings, 297);
  assert.equal(r4.referencePrice, 1996);

  // 5 frames (no longer requires direct quote or stops at 4!)
  const r5 = calculateFramePricing(5);
  assert.equal(r5.isValidTier, true);
  assert.equal(r5.subtotal, 2099);
  assert.equal(r5.savings, 396);
  assert.equal(r5.referencePrice, 2495);
  assert.equal(r5.exceedsMaxQuantity, false);
  assert.equal(r5.requiresQuote, false);

  // 6 frames
  const r6 = calculateFramePricing(6);
  assert.equal(r6.isValidTier, true);
  assert.equal(r6.subtotal, 2499);
  assert.equal(r6.savings, 495);

  // 10 frames
  const r10 = calculateFramePricing(10);
  assert.equal(r10.isValidTier, true);
  assert.equal(r10.subtotal, 4099);
  assert.equal(r10.savings, 891);
  assert.equal(r10.referencePrice, 4990);

  // 20 frames
  const r20 = calculateFramePricing(20);
  assert.equal(r20.isValidTier, true);
  assert.equal(r20.subtotal, 8099);
  assert.equal(r20.savings, 1881);
  assert.equal(r20.referencePrice, 9980);
});

test('calculateFramePricing handles whole-cart mixed items (black, white, portrait, landscape, custom framing)', () => {
  // Test case from prompt section 4:
  // - 2 black portrait frames
  // - 1 white portrait frame
  // - 1 black landscape frame
  // - 1 custom-framed picture
  // Total frames = 5, subtotal = ৳2,099, savings = ৳396
  const cart: CartItem[] = [
    {
      id: 'item-black-portrait',
      productId: 'a4-black-portrait',
      variantId: 'v-black-portrait',
      name: 'A4 Black Frame · Portrait',
      sizeName: 'A4',
      dimensions: '210 × 297 mm',
      price: 499,
      quantity: 2,
      imagePath: '/images/products/a4-black-portrait.webp',
      frameTone: 'black',
    },
    {
      id: 'item-white-portrait',
      productId: 'a4-white-portrait',
      variantId: 'v-white-portrait',
      name: 'A4 White Frame · Portrait',
      sizeName: 'A4',
      dimensions: '210 × 297 mm',
      price: 499,
      quantity: 1,
      imagePath: '/images/products/a4-white-portrait.webp',
      frameTone: 'white',
    },
    {
      id: 'item-black-landscape',
      productId: 'a4-black-landscape',
      variantId: 'v-black-landscape',
      name: 'A4 Black Frame · Landscape',
      sizeName: 'A4',
      dimensions: '297 × 210 mm',
      price: 499,
      quantity: 1,
      imagePath: '/images/products/a4-black-landscape.webp',
      frameTone: 'black',
    },
    {
      id: 'custom-art-1',
      productId: 'custom-a4-frame',
      variantId: 'custom-a4-white-landscape',
      name: 'Custom A4 Frame · Studio White',
      sizeName: 'A4 (Landscape)',
      dimensions: '21×29.7 cm',
      price: 499,
      quantity: 1,
      imagePath: 'data:image/jpeg;base64,...',
      frameTone: 'neutral',
      isCustomFrame: true,
      customArtworkId: 'art-123',
    },
  ];

  const pricing = calculateFramePricing(cart);
  assert.equal(pricing.totalFrames, 5);
  assert.equal(pricing.isValidTier, true);
  assert.equal(pricing.subtotal, 2099);
  assert.equal(pricing.savings, 396);
  assert.equal(pricing.referencePrice, 2495);
  assert.equal(pricing.exceedsMaxQuantity, false);
  assert.equal(calculateSubtotal(cart), 2099);
});

test('calculateFramePricing guards against invalid, negative or non-integer quantities', () => {
  const rInvalidNegative = calculateFramePricing(-5);
  assert.equal(rInvalidNegative.isValidTier, false);
  assert.equal(rInvalidNegative.subtotal, 0);

  const rInvalidFraction = calculateFramePricing(3.7);
  assert.equal(rInvalidFraction.isValidTier, false);
  assert.equal(rInvalidFraction.subtotal, 0);
});

test('calculateDeliveryFee keeps delivery charges strictly separate from frame bundle pricing', () => {
  // 1 frame (499) in Dhaka standard
  assert.equal(calculateDeliveryFee(499, 'dhaka', 'standard'), 70);
  assert.equal(calculateDeliveryFee(499, 'dhaka', 'express'), 250);

  // 4 frames (1699) outside Dhaka
  assert.equal(calculateDeliveryFee(1699, 'outside', 'standard'), 220);
  assert.equal(calculateDeliveryFee(1699, 'outside', 'express'), 380);

  // 5 frames (2099) in Dhaka standard
  assert.equal(calculateDeliveryFee(2099, 'dhaka', 'standard'), 70);

  // Free delivery threshold test (5,000 BDT)
  assert.equal(itemsQualifyForFreeDelivery(FREE_DELIVERY_THRESHOLD), true);
  assert.equal(itemsQualifyForFreeDelivery(4999), false);
  assert.equal(amountNeededForFreeDelivery(2099), FREE_DELIVERY_THRESHOLD - 2099);
});

test('validateBangladeshiPhone validates real BD mobile numbers', () => {
  assert.equal(validateBangladeshiPhone('01712345678').valid, true);
  assert.equal(validateBangladeshiPhone('+8801812345678').valid, true);
  assert.equal(validateBangladeshiPhone('8801912345678').valid, true);
  assert.equal(validateBangladeshiPhone('01300-112233').valid, true);

  assert.equal(validateBangladeshiPhone('123456').valid, false);
  assert.equal(validateBangladeshiPhone('01212345678').valid, false);
  assert.equal(validateBangladeshiPhone('').valid, false);
});

test('generateOrderReference creates clean SWH- prefixed identifiers', () => {
  assert.equal(generateOrderReference(123), 'SWH-00123');
  assert.match(generateOrderReference(), /^SWH-\d{5}$/);
});

test('Dhaka standard delivery charge is consistently ৳70 across storefront, checkout, config, and backend source (never ৳120)', () => {
  assert.equal(STANDARD_DELIVERY_FEE, 70);
  assert.equal(DELIVERY_RATES.dhaka.standard, 70);
  assert.equal(SITE_CONFIG.delivery.charge, 70);
  assert.equal(SITE_CONFIG.delivery.dhakaMetroStandard, 70);

  for (const qty of [1, 2, 3, 4, 8]) {
    const subtotal = calculateFrameSubtotal(qty)!;
    assert.equal(calculateDeliveryFee(subtotal, 'dhaka', 'standard'), 70, `Qty ${qty} (৳${subtotal}) delivery must be ৳70`);
  }

  const checkoutSource = readFileSync(resolve(process.cwd(), 'src/pages/CheckoutPage.tsx'), 'utf-8');
  assert.ok(checkoutSource.includes("cityZone: 'dhaka'"), 'CheckoutPage must normalize cityZone to dhaka on submission');

  const edgeFnSource = readFileSync(resolve(process.cwd(), 'supabase/functions/order-operations/index.ts'), 'utf-8');
  assert.ok(
    edgeFnSource.includes('dhaka: { standard: 70, express: 250 }'),
    'order-operations Edge Function must configure Dhaka standard delivery at ৳70'
  );
  assert.equal(
    edgeFnSource.includes('dhaka: { standard: 120'),
    false,
    'order-operations Edge Function must not contain old ৳120 Dhaka delivery rate'
  );
});
