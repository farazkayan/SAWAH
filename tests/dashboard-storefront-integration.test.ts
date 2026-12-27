import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  mapDbCollection,
  mapDbProduct,
  getCollectionPricing,
  invalidateCatalogCache,
  subscribeToCatalog,
} from '../src/services/product-service';
import { buildCollectionIndexEntry } from '../src/utils/collections-index';
import { PRODUCTS } from '../src/data/products';
import {
  computeEditedOrderTotals,
  normalizeOrderPayment,
  calculateTotalRevenue,
  calculateAverageOrderValue,
  calculateTotalBalanceOwed,
} from '../admin-dashboard/src/lib/order-analytics';
import {
  assertValidCoverImageKey,
  computeCollectionMembershipDiff,
  getStorefrontUrl,
} from '../admin-dashboard/src/lib/catalog';
import { DEFAULT_SETTINGS } from '../admin-dashboard/src/lib/settings';
import type { Order } from '../admin-dashboard/src/types';

const ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8').replace(/\r\n/g, '\n');
}

describe('Dashboard <-> Storefront Integration: Order Pricing & Bundle Preservation', () => {
  it('preserves multi-frame storefront bundle discount when editing logistics/payment/customer fields', () => {
    // Storefront 2-frame order: 499 + 400 = 899 subtotal (99 savings) + 70 Dhaka delivery = 969
    const unchanged = computeEditedOrderTotals({
      originalQuantity: 2,
      originalUnitPrice: 499,
      originalTotalPrice: 899,
      originalBundleSavings: 99,
      quantity: 2,
      unitPrice: 499,
      deliveryCharge: 70,
    });

    assert.equal(unchanged.totalPrice, 899);
    assert.equal(unchanged.bundleSavings, 99);
    assert.equal(unchanged.grandTotal, 969);

    // Changing delivery charge to Express (250) still preserves the 99 bundle savings
    const expressUpgrade = computeEditedOrderTotals({
      originalQuantity: 2,
      originalUnitPrice: 499,
      originalTotalPrice: 899,
      originalBundleSavings: 99,
      quantity: 2,
      unitPrice: 499,
      deliveryCharge: 250,
    });
    assert.equal(expressUpgrade.totalPrice, 899);
    assert.equal(expressUpgrade.bundleSavings, 99);
    assert.equal(expressUpgrade.grandTotal, 1149);

    // Marking order as Paid syncs amountReceived to 969 (not corrupted 1068)
    const payment = normalizeOrderPayment(unchanged.grandTotal, 'Paid', 0);
    assert.equal(payment.amountReceived, 969);
    assert.equal(payment.balanceDue, 0);
  });

  it('recalculates sequential SAWAH bundle pricing when quantity changes on standard 499 orders', () => {
    const upgradedToThree = computeEditedOrderTotals({
      originalQuantity: 2,
      originalUnitPrice: 499,
      originalTotalPrice: 899,
      originalBundleSavings: 99,
      quantity: 3,
      unitPrice: 499,
      deliveryCharge: 70,
    });

    assert.equal(upgradedToThree.totalPrice, 1299);
    assert.equal(upgradedToThree.bundleSavings, 198);
    assert.equal(upgradedToThree.grandTotal, 1369);
  });

  it('infers bundle savings accurately even when originalBundleSavings is omitted on legacy rows', () => {
    const inferred = computeEditedOrderTotals({
      originalQuantity: 4,
      originalUnitPrice: 499,
      originalTotalPrice: 1699,
      quantity: 4,
      unitPrice: 499,
      deliveryCharge: 70,
    });

    assert.equal(inferred.totalPrice, 1699);
    assert.equal(inferred.bundleSavings, 297);
    assert.equal(inferred.grandTotal, 1769);
  });

  it('allows custom manual unitPrice overrides without forcing bundle discount', () => {
    const manualOverride = computeEditedOrderTotals({
      originalQuantity: 2,
      originalUnitPrice: 499,
      originalTotalPrice: 899,
      originalBundleSavings: 99,
      quantity: 2,
      unitPrice: 450,
      deliveryCharge: 70,
    });

    assert.equal(manualOverride.totalPrice, 900);
    assert.equal(manualOverride.bundleSavings, 0);
    assert.equal(manualOverride.grandTotal, 970);
  });
});

describe('Dashboard <-> Storefront Integration: Catalog & Media Consistency', () => {
  it('excludes draft, archived, and RLS-hidden products from storefront collections and bundle pricing', () => {
    const rawCollection = {
      id: 'col-1',
      slug: 'editorial-pair',
      title: 'Editorial Pair',
      description: 'Curated set',
      cover_image_key: 'collections/col-1/cover.webp',
      featured: true,
      is_purchasable: true,
      collection_products: [
        { product_id: 'prod-pub-1', sort_order: 0, products: { id: 'prod-pub-1', status: 'published' } },
        { product_id: 'prod-draft', sort_order: 1, products: { id: 'prod-draft', status: 'draft' } },
        { product_id: 'prod-archived', sort_order: 2, products: { id: 'prod-archived', status: 'archived' } },
        { product_id: 'prod-rls-hidden', sort_order: 3, products: null },
        { product_id: 'prod-pub-2', sort_order: 4, products: { id: 'prod-pub-2', status: 'published' } },
      ],
    };

    const mapped = mapDbCollection(rawCollection);
    assert.deepEqual(mapped.productIds, ['prod-pub-1', 'prod-pub-2']);
    assert.equal(mapped.productCount, 2);

    const pricing = getCollectionPricing(mapped);
    assert.equal(pricing.frameCount, 2);
    assert.equal(pricing.basePrice, 899);
    assert.equal(pricing.savings, 99);
  });

  it('disables bundle purchase when a purchasable collection has fewer than 2 published frames', () => {
    const onePublishedCol = mapDbCollection({
      id: 'col-single',
      slug: 'single-left',
      title: 'Single Remaining',
      description: 'Only one published frame remains',
      is_purchasable: true,
      collection_products: [
        { product_id: PRODUCTS[0].id, sort_order: 0, products: { id: PRODUCTS[0].id, status: 'published' } },
        { product_id: PRODUCTS[1].id, sort_order: 1, products: { id: PRODUCTS[1].id, status: 'draft' } },
      ],
    });

    const entry = buildCollectionIndexEntry(onePublishedCol, 0, PRODUCTS);
    assert.equal(entry.pricing.frameCount, 1);
    assert.equal(entry.canPurchaseSet, false);
  });

  it('ignores ephemeral blob: URLs in mapDbCollection and mapDbProduct and rejects them in admin catalog validation', () => {
    const colWithBlob = mapDbCollection({
      id: 'col-blob',
      slug: 'blob-test',
      title: 'Blob Guard',
      cover_image_key: 'blob:https://admin.sawah.farazkh.dev/12345',
      collection_products: [],
    });
    assert.equal(colWithBlob.imagePath, '');

    const prodWithBlob = mapDbProduct({
      id: 'prod-blob',
      slug: 'a4-black-portrait',
      name: 'Test Frame',
      base_price: 499,
      finish: 'black',
      orientation: 'portrait',
      product_images: [
        { id: 'img-1', storage_key: 'blob:https://admin.sawah.farazkh.dev/bad', is_primary: true, display_order: 0 },
        { id: 'img-2', storage_key: 'products/prod-blob/good.webp', is_primary: false, display_order: 1 },
      ],
    });
    assert.ok(prodWithBlob.imagePath.endsWith('/products/prod-blob/good.webp'));
    assert.equal(prodWithBlob.detailImages.length, 0);

    assert.throws(() => assertValidCoverImageKey('blob:https://admin.sawah.farazkh.dev/123'), /Temporary browser preview URLs/);
    assert.doesNotThrow(() => assertValidCoverImageKey('collections/abc/cover.webp'));
    assert.doesNotThrow(() => assertValidCoverImageKey(null));
  });

  it('diffs product collection memberships without clobbering unchanged collection sort_order', () => {
    const diff = computeCollectionMembershipDiff(
      ['col-a', 'col-b', 'col-c'],
      ['col-b', 'col-c', 'col-d', 'col-d']
    );

    assert.deepEqual(diff.toRemove, ['col-a']);
    assert.deepEqual(diff.toAdd, ['col-d']);
  });

  it('resolves storefront links and SAWAH default admin settings accurately', () => {
    const url = getStorefrontUrl('/products/a4-black-portrait');
    assert.ok(url.endsWith('/products/a4-black-portrait'));
    assert.ok(url.startsWith('http://') || url.startsWith('https://'));

    assert.equal(DEFAULT_SETTINGS.defaultUnitPrice, 499);
    assert.equal(DEFAULT_SETTINGS.defaultDeliveryCharge, 70);
    assert.equal(DEFAULT_SETTINGS.instagramHandle, 'sawah.bd');
  });

  it('broadcasts realtime catalog invalidation cleanly to active subscribers and removes unsubscribed listeners', () => {
    let calls = 0;
    const unsub = subscribeToCatalog(() => {
      calls += 1;
    });

    invalidateCatalogCache();
    assert.equal(calls, 1);

    unsub();
    invalidateCatalogCache();
    assert.equal(calls, 1);
  });
});

describe('Dashboard <-> Finance Analytics Consistency', () => {
  const makeOrder = (overrides: Partial<Order>): Order => ({
    id: 'SW-0001',
    orderNumber: 1,
    customerName: 'Test Customer',
    phone: '01712345678',
    address: 'House 12, Dhanmondi',
    district: 'Dhaka',
    productType: 'A4 Frame',
    frameColor: 'Black',
    designSelected: 'Earth',
    quantity: 2,
    unitPrice: 499,
    totalPrice: 899,
    bundleSavings: 99,
    deliveryCharge: 70,
    grandTotal: 969,
    deliveryMethod: 'Courier',
    estimatedDeliveryDate: '2026-12-10',
    paymentStatus: 'Unpaid',
    amountReceived: 0,
    balanceDue: 969,
    status: 'Pending',
    createdBy: 'storefront',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    ...overrides,
  });

  it('keeps completed revenue, AOV, and unpaid balances strictly aligned across statuses', () => {
    const orders: Order[] = [
      makeOrder({ id: 'SW-0001', status: 'Delivered', paymentStatus: 'Paid', amountReceived: 969, balanceDue: 0, grandTotal: 969 }),
      makeOrder({ id: 'SW-0002', status: 'Completed', paymentStatus: 'Paid', amountReceived: 569, balanceDue: 0, grandTotal: 569 }),
      makeOrder({ id: 'SW-0003', status: 'Processing', paymentStatus: 'Partially Paid', amountReceived: 200, balanceDue: 769, grandTotal: 969 }),
      makeOrder({ id: 'SW-0004', status: 'Cancelled', paymentStatus: 'Unpaid', amountReceived: 0, balanceDue: 969, grandTotal: 969 }),
      makeOrder({ id: 'SW-0005', status: 'Refunded', paymentStatus: 'Unpaid', amountReceived: 0, balanceDue: 569, grandTotal: 569 }),
    ];

    assert.equal(calculateTotalRevenue(orders), 969 + 569);
    assert.equal(calculateAverageOrderValue(orders), Math.round((969 + 569) / 2));
    // Cancelled & Refunded must never count toward receivable balance owed
    assert.equal(calculateTotalBalanceOwed(orders), 769);
  });
});

describe('System Architecture & Security Regression Contracts', () => {
  it('isolates admin Supabase auth storageKey from storefront customer sessions', () => {
    const adminSupabase = readRepoFile('admin-dashboard/src/lib/supabase.ts');
    assert.ok(adminSupabase.includes("storageKey: 'sawah-admin-auth-token'"));
  });

  it('prevents fake blob upload fallbacks in admin catalog and enforces real error propagation', () => {
    const adminCatalog = readRepoFile('admin-dashboard/src/lib/catalog.ts');
    assert.equal(adminCatalog.includes('isFallback: true'), false);
    assert.ok(adminCatalog.includes('Active admin session required to upload media'));
  });

  it('removes revoked direct-insert fallback and broken hard-delete from admin orders service', () => {
    const adminOrders = readRepoFile('admin-dashboard/src/lib/orders.ts');
    assert.equal(adminOrders.includes("supabase.rpc('next_order_reference')"), false);
    assert.ok(adminOrders.includes('pendingOrdersRefresh'));
    assert.ok(adminOrders.includes('immutable audit retention'));
  });

  it('subscribes all primary storefront catalog and customer account views to live updates', () => {
    for (const page of [
      'src/pages/HomePage.tsx',
      'src/pages/ShopPage.tsx',
      'src/pages/ProductDetailPage.tsx',
      'src/pages/CollectionsPage.tsx',
      'src/pages/CollectionDetailPage.tsx',
    ]) {
      const src = readRepoFile(page);
      assert.ok(src.includes('subscribeToCatalog'), `${page} must subscribe to subscribeToCatalog`);
    }

    const accountPage = readRepoFile('src/pages/AccountPage.tsx');
    assert.ok(accountPage.includes('subscribeToCustomerOrdersList'));
    assert.ok(accountPage.includes('subscribeToCustomerOrder'));
  });

  it('hardens order-operations and product-media-storage Edge Functions and additive SQL migration', () => {
    const orderOps = readRepoFile('supabase/functions/order-operations/index.ts');
    assert.ok(orderOps.includes('dbProduct.status !== "published"'));
    assert.ok(orderOps.includes('Preserve customer delivery instructions in special_notes'));

    const mediaFn = readRepoFile('supabase/functions/product-media-storage/index.ts');
    assert.ok(mediaFn.includes('"https://sawah.farazkh.dev"'));
    assert.ok(mediaFn.includes('collection: updatedCollection,\n        storageKey,'));
    assert.ok(mediaFn.includes('DeleteObjectCommand'));

    const migration = readRepoFile('supabase/migrations/20261204000000_dashboard_storefront_integration_fixes.sql');
    assert.ok(migration.includes('IF v_published_count < 2 THEN'));
    assert.ok(migration.includes('CREATE OR REPLACE FUNCTION public.sync_collection_products'));
  });
});
