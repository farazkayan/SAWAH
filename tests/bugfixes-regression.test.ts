import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  isStarterFrameProduct,
  getDisplayProductTitle,
  matchCollectionProducts,
  deriveCollectionFrameTone,
  normalizeFrameQuantity,
  clampFrameQuantity,
} from '../src/utils/catalog';
import {
  normalizePathname,
  parseNavigationTarget,
} from '../src/context/RouterContext';
import {
  isCompletedOrderStatus,
  getCompletedOrders,
  calculateTotalRevenue,
  calculateAverageOrderValue,
  getLocalMonthKey,
  isOrderInLocalMonth,
  parseLocalDateStartMs,
  parseLocalDateEndMs,
  escapeCsvCell,
  escapeHtml,
} from '../admin-dashboard/src/lib/order-analytics';
import type { Product } from '../src/types';
import type { Order } from '../admin-dashboard/src/types';

function makeProduct(overrides: Partial<Product> & { id: string; slug: string; name: string }): Product {
  return {
    id: overrides.id,
    slug: overrides.slug,
    name: overrides.name,
    tagline: overrides.tagline ?? '',
    description: overrides.description ?? '',
    basePrice: overrides.basePrice ?? 499,
    images: overrides.images ?? [],
    finish: overrides.finish ?? 'black',
    orientation: overrides.orientation ?? 'portrait',
    dimensions: overrides.dimensions ?? '210 × 297 mm',
    profileDepth: overrides.profileDepth ?? '24mm',
    profileWidth: overrides.profileWidth ?? '20mm',
    glazing: overrides.glazing ?? 'Clear Optical Acrylic Glazing',
    weightEstimate: overrides.weightEstimate ?? '1.1 kg',
    featured: overrides.featured ?? false,
    collectionIds: overrides.collectionIds ?? [],
    variants: overrides.variants ?? [],
  };
}

function makeOrder(overrides: Partial<Order> & { id: string }): Order {
  return {
    id: overrides.id,
    customerName: overrides.customerName ?? 'Test Customer',
    phone: overrides.phone ?? '01700000000',
    address: overrides.address ?? 'House 1',
    district: overrides.district ?? 'Dhaka',
    productType: overrides.productType ?? 'A4 Frame',
    frameColor: overrides.frameColor ?? 'Black',
    designSelected: overrides.designSelected ?? 'Minimal',
    quantity: overrides.quantity ?? 1,
    totalPrice: overrides.totalPrice ?? 499,
    deliveryCharge: overrides.deliveryCharge ?? 70,
    grandTotal: overrides.grandTotal ?? 569,
    deliveryMethod: overrides.deliveryMethod ?? 'Inside Dhaka Delivery',
    amountReceived: overrides.amountReceived ?? 0,
    balanceDue: overrides.balanceDue ?? 569,
    paymentStatus: overrides.paymentStatus ?? 'Pending',
    status: overrides.status ?? 'New',
    packagingChecklist: overrides.packagingChecklist ?? [],
    orderDate: overrides.orderDate ?? '2026-11-01',
    estimatedDeliveryDate: overrides.estimatedDeliveryDate ?? '2026-11-04',
    createdAt: overrides.createdAt ?? Date.now(),
    updatedAt: overrides.updatedAt ?? Date.now(),
  };
}

describe('Storefront & Admin Bugfix Regression Suite', () => {
  describe('1. Storefront Catalog Utilities', () => {
    it('identifies starter template frames vs custom products cleanly', () => {
      assert.strictEqual(isStarterFrameProduct('A4 Black Frame · Portrait', 'a4-black-portrait'), true);
      assert.strictEqual(isStarterFrameProduct('A4 White Frame · Landscape', 'a4-white-landscape'), true);
      assert.strictEqual(isStarterFrameProduct('Custom Gallery Arch', 'custom-gallery-arch'), false);

      assert.strictEqual(
        getDisplayProductTitle('A4 Black Frame · Portrait', 'black', 'a4-black-portrait'),
        'Black Frame'
      );
      assert.strictEqual(
        getDisplayProductTitle('A4 White Frame · Landscape', 'white', 'a4-white-landscape'),
        'White Frame'
      );
      assert.strictEqual(
        getDisplayProductTitle('Obsidian Walnut Gallery', 'black', 'obsidian-walnut-gallery'),
        'Obsidian Walnut Gallery'
      );
    });

    it('matches collection products preserving configured order and deduplicating IDs/slugs', () => {
      const p1 = makeProduct({ id: 'uuid-1', slug: 'frame-one', name: 'Frame One' });
      const p2 = makeProduct({ id: 'uuid-2', slug: 'frame-two', name: 'Frame Two' });
      const p3 = makeProduct({ id: 'uuid-3', slug: 'frame-three', name: 'Frame Three' });

      const matched = matchCollectionProducts([p1, p2, p3], ['frame-three', 'uuid-1', 'uuid-3']);
      assert.deepStrictEqual(
        matched.map((p) => p.id),
        ['uuid-3', 'uuid-1']
      );
    });

    it('derives collection frame tone from included products or slug fallback', () => {
      const whiteProd = makeProduct({ id: 'w1', slug: 'w1', name: 'W1', finish: 'white' });
      const blackProd = makeProduct({ id: 'b1', slug: 'b1', name: 'B1', finish: 'black' });

      assert.strictEqual(deriveCollectionFrameTone({ id: 'c1', slug: 'anything' }, [whiteProd]), 'white');
      assert.strictEqual(deriveCollectionFrameTone({ id: 'c2', slug: 'anything' }, [blackProd]), 'black');
      assert.strictEqual(deriveCollectionFrameTone({ id: 'black-set', slug: 'black-set' }, []), 'black');
      assert.strictEqual(deriveCollectionFrameTone({ id: 'white-set', slug: 'white-set' }, []), 'white');
    });

    it('normalizes and clamps frame quantities safely', () => {
      assert.strictEqual(normalizeFrameQuantity(''), null);
      assert.strictEqual(normalizeFrameQuantity('0'), null);
      assert.strictEqual(normalizeFrameQuantity('-5'), null);
      assert.strictEqual(normalizeFrameQuantity('12'), 12);
      assert.strictEqual(normalizeFrameQuantity('5000', 999), 999);
      assert.strictEqual(clampFrameQuantity(Number.NaN), 1);
      assert.strictEqual(clampFrameQuantity(0), 1);
      assert.strictEqual(clampFrameQuantity(1200, 1, 999), 999);
    });
  });

  describe('2. Storefront Router Parsing', () => {
    it('normalizes pathnames and preserves hash fragments cleanly', () => {
      assert.strictEqual(normalizePathname('/shop///'), '/shop');
      assert.strictEqual(normalizePathname('collections/black-collection?foo=1#top'), '/collections/black-collection');
      assert.strictEqual(normalizePathname('/'), '/');

      const parsed = parseNavigationTarget('/framing-guide?tab=a4#resolution');
      assert.deepStrictEqual(parsed, {
        path: '/framing-guide',
        queryString: '?tab=a4',
        hash: '#resolution',
        fullUrl: '/framing-guide?tab=a4#resolution',
      });
    });
  });

  describe('3. Admin Order Analytics & Escaping', () => {
    it('treats both Completed and Delivered as completed revenue orders', () => {
      assert.strictEqual(isCompletedOrderStatus('Completed'), true);
      assert.strictEqual(isCompletedOrderStatus('Delivered'), true);
      assert.strictEqual(isCompletedOrderStatus('New'), false);
      assert.strictEqual(isCompletedOrderStatus('Cancelled'), false);

      const orders: Order[] = [
        makeOrder({ id: 'SW-1', status: 'Completed', grandTotal: 569 }),
        makeOrder({ id: 'SW-2', status: 'Delivered', grandTotal: 969 }),
        makeOrder({ id: 'SW-3', status: 'New', grandTotal: 5000 }),
        makeOrder({ id: 'SW-4', status: 'Cancelled', grandTotal: 2000 }),
      ];

      assert.strictEqual(getCompletedOrders(orders).length, 2);
      assert.strictEqual(calculateTotalRevenue(orders), 1538);
      // Average MUST divide by completed order count (2), not total orders (4)
      assert.strictEqual(calculateAverageOrderValue(orders), 769);
    });

    it('uses local calendar month boundaries rather than UTC slicing', () => {
      const novFirstLocal = new Date(2026, 10, 1, 0, 15, 0, 0);
      assert.strictEqual(getLocalMonthKey(novFirstLocal), '2026-11');
      assert.strictEqual(isOrderInLocalMonth(novFirstLocal.getTime(), 2026, 11), true);
      assert.strictEqual(isOrderInLocalMonth(novFirstLocal.getTime(), 2026, 10), false);
    });

    it('parses YYYY-MM-DD local date bounds accurately', () => {
      const start = parseLocalDateStartMs('2026-11-13');
      const end = parseLocalDateEndMs('2026-11-13');
      assert.ok(start !== null && end !== null);
      assert.ok(end > start);

      const startDate = new Date(start);
      const endDate = new Date(end);
      assert.strictEqual(startDate.getFullYear(), 2026);
      assert.strictEqual(startDate.getMonth(), 10);
      assert.strictEqual(startDate.getDate(), 13);
      assert.strictEqual(startDate.getHours(), 0);
      assert.strictEqual(endDate.getHours(), 23);
      assert.strictEqual(endDate.getMinutes(), 59);
      assert.strictEqual(parseLocalDateStartMs('invalid'), null);
    });

    it('escapes CSV cells (quotes, commas, newlines, formula injection) and HTML safely', () => {
      assert.strictEqual(escapeCsvCell('House 4, Road 2'), '"House 4, Road 2"');
      assert.strictEqual(escapeCsvCell('Line "A"\nLine B'), '"Line ""A""\nLine B"');
      assert.strictEqual(escapeCsvCell('=CMD("calc")'), '"\'=CMD(""calc"")"');
      assert.strictEqual(escapeCsvCell('+8801711'), "'+8801711");
      assert.strictEqual(
        escapeHtml(`<script>alert("xss & 'test'")</script>`),
        '&lt;script&gt;alert(&quot;xss &amp; &#39;test&#39;&quot;)&lt;/script&gt;'
      );
    });
  });

  describe('4. Static Security & Bugfix Contracts', () => {
    it('Login.tsx and AuthContext.tsx do not bypass Supabase auth with localStorage', () => {
      const loginPath = path.resolve(process.cwd(), 'admin-dashboard/src/components/Login.tsx');
      const loginCode = fs.readFileSync(loginPath, 'utf-8');
      assert.strictEqual(
        loginCode.includes("catch {\n      // Demo login if Supabase throws"),
        false,
        'Login.tsx must not fall back to localStorage bypass when Supabase throws'
      );
      assert.strictEqual(
        /signInWithPassword[\s\S]*catch[\s\S]*sawah_admin_session/.test(loginCode),
        false,
        'Login.tsx catch block must not write sawah_admin_session after Supabase auth fails'
      );

      const authPath = path.resolve(process.cwd(), 'admin-dashboard/src/lib/AuthContext.tsx');
      const authCode = fs.readFileSync(authPath, 'utf-8');
      assert.ok(
        authCode.includes('if (!configured)'),
        'AuthContext.tsx must gate sawah_admin_session reading strictly on !configured'
      );
    });

    it('ProductDetailPage.tsx renders Not Found instead of falling back to prods[0]', () => {
      const pdpPath = path.resolve(process.cwd(), 'src/pages/ProductDetailPage.tsx');
      const pdpCode = fs.readFileSync(pdpPath, 'utf-8');
      assert.strictEqual(
        pdpCode.includes('prods[0]'),
        false,
        'ProductDetailPage must not silently substitute prods[0] when slug is invalid'
      );
      assert.ok(pdpCode.includes('Frame Not Found'));
    });

    it('No forbidden window dialog/popup calls exist in Finance, OrderDetail, or ProductImageManager', () => {
      const files = [
        'admin-dashboard/src/components/Finance.tsx',
        'admin-dashboard/src/components/OrderDetail.tsx',
        'admin-dashboard/src/components/catalog/ProductImageManager.tsx',
      ];
      for (const rel of files) {
        const content = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf-8');
        assert.strictEqual(/window\.(alert|confirm|prompt|open)\b/.test(content), false, `${rel} must not use window.alert/confirm/prompt/open`);
      }
    });

    it('Order edge function and collection bundle editors support >= 2 frame bundles and 499 base price', () => {
      const edgeFn = fs.readFileSync(
        path.resolve(process.cwd(), 'supabase/functions/order-operations/index.ts'),
        'utf-8'
      );
      assert.ok(edgeFn.includes('unitPrice = 499'));
      assert.ok(edgeFn.includes('rawMembers.length < 2'));

      const colList = fs.readFileSync(
        path.resolve(process.cwd(), 'admin-dashboard/src/components/catalog/CollectionsList.tsx'),
        'utf-8'
      );
      assert.strictEqual(
        colList.includes('Purchasable Bundle · ৳899'),
        false,
        'CollectionsList.tsx should compute bundle price dynamically instead of hardcoding ৳899'
      );
    });
  });
});
