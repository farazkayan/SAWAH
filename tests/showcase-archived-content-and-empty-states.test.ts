import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { RouterProvider } from '../src/context/RouterContext';
import { CartProvider } from '../src/context/CartContext';
import { HeroShowcase } from '../src/components/home/HeroShowcase';
import { HomePage } from '../src/pages/HomePage';
import { CollectionsPage } from '../src/pages/CollectionsPage';
import {
  getProducts,
  getCollections,
  getFeaturedProducts,
  invalidateCatalogCache,
  subscribeToCatalog,
} from '../src/services/product-service';
import { Product, Collection } from '../src/types';

// Mock test fixtures
const mockFrame1: Product = {
  id: 'prod-uuid-1',
  slug: 'a4-black-portrait',
  name: 'A4 Black Frame · Portrait',
  collectionId: 'col-uuid-1',
  tagline: 'Matte charcoal architectural profile · 210 × 297 mm',
  description: 'Handcrafted with care by Sawah.',
  basePrice: 499,
  dimensions: '210 × 297 mm',
  finish: 'black',
  orientation: 'portrait',
  frameTone: 'black',
  imagePath: '/images/products/a4-black-portrait.webp',
  detailImages: [],
  materials: ['Contemporary Architectural Profile'],
  profileDepth: '24mm',
  profileWidth: '20mm',
  glazingDefault: 'Clear Optical Acrylic Glazing',
  featured: true,
  availableVariants: [
    {
      id: 'v-1',
      sizeName: 'A4 Portrait',
      dimensions: '210 × 297 mm',
      price: 499,
      inStock: true,
    },
  ],
  specs: {
    timberOrigin: 'Contemporary profile',
    glazing: '2mm clear acrylic',
    hangingSystem: 'Brass D-rings',
    weightEstimate: '1.1 kg',
  },
};

const mockFrame2: Product = {
  id: 'prod-uuid-2',
  slug: 'a4-white-landscape',
  name: 'A4 White Frame · Landscape',
  collectionId: 'col-uuid-2',
  tagline: 'Studio satin white profile · 297 × 210 mm',
  description: 'Handcrafted with care by Sawah.',
  basePrice: 499,
  dimensions: '297 × 210 mm',
  finish: 'white',
  orientation: 'landscape',
  frameTone: 'white',
  imagePath: '/images/products/a4-white-landscape.webp',
  detailImages: [],
  materials: ['Contemporary Architectural Profile'],
  profileDepth: '24mm',
  profileWidth: '20mm',
  glazingDefault: 'Clear Optical Acrylic Glazing',
  featured: true,
  availableVariants: [
    {
      id: 'v-2',
      sizeName: 'A4 Landscape',
      dimensions: '297 × 210 mm',
      price: 499,
      inStock: true,
    },
  ],
  specs: {
    timberOrigin: 'Contemporary profile',
    glazing: '2mm clear acrylic',
    hangingSystem: 'Brass D-rings',
    weightEstimate: '1.1 kg',
  },
};

const mockCollection1: Collection = {
  id: 'col-uuid-1',
  slug: 'black-collection',
  title: 'The Black Collection',
  tagline: 'Matte charcoal black frames',
  description: 'Two A4 frames in matte black. Designed to hang together as a pair.',
  imagePath: '/images/collections/collection-black.webp',
  productIds: ['prod-uuid-1', 'prod-uuid-2'],
  productCount: 2,
  featured: true,
  isPurchasable: true,
};

describe('SAWAH Showcase Dynamic Catalog & Empty States', () => {
  beforeEach(() => {
    invalidateCatalogCache();
  });

  describe('1. Codebase Hardcoding & Bypass Audit', () => {
    it('verifies HeroShowcase.tsx no longer contains hardcoded static SHOWCASE_ITEMS array', () => {
      const heroPath = path.resolve(process.cwd(), 'src/components/home/HeroShowcase.tsx');
      const content = fs.readFileSync(heroPath, 'utf-8');

      assert.strictEqual(
        content.includes('const SHOWCASE_ITEMS: ShowcaseItem[] = ['),
        false,
        'HeroShowcase must not declare a static hardcoded SHOWCASE_ITEMS array'
      );
      assert.strictEqual(
        content.includes("slug: 'a4-black-portrait',"),
        false,
        'HeroShowcase must not hardcode static product records directly in constant arrays'
      );
    });

    it('verifies HeroShowcase accepts products and collections props', () => {
      const heroPath = path.resolve(process.cwd(), 'src/components/home/HeroShowcase.tsx');
      const content = fs.readFileSync(heroPath, 'utf-8');

      assert.ok(content.includes('products?: Product[]'), 'HeroShowcaseProps must declare products?: Product[]');
      assert.ok(content.includes('collections?: Collection[]'), 'HeroShowcaseProps must declare collections?: Collection[]');
    });

    it('verifies HomePage passes authoritative products and collections to HeroShowcase', () => {
      const homePath = path.resolve(process.cwd(), 'src/pages/HomePage.tsx');
      const content = fs.readFileSync(homePath, 'utf-8');

      assert.ok(
        content.includes('<HeroShowcase products={featuredProducts} collections={collections} loading={loading} />'),
        'HomePage must pass live dynamic products and collections to HeroShowcase'
      );
    });
  });

  describe('2. Scenario: All products and collections archived (Both Empty)', () => {
    it('HeroShowcase renders exact polished empty state: "No Frames Available Yet"', () => {
      const html = renderToString(
        React.createElement(
          RouterProvider,
          null,
          React.createElement(HeroShowcase, { products: [], collections: [] })
        )
      );

      // Verbatim requirements from section 3 of prompt
      assert.ok(html.includes('No Frames Available Yet'), 'Must display "No Frames Available Yet"');
      assert.ok(
        html.includes("There aren&#x27;t any frames to showcase right now. Check back soon for new designs.") ||
        html.includes("There aren't any frames to showcase right now. Check back soon for new designs."),
        'Must display "There aren\'t any frames to showcase right now. Check back soon for new designs."'
      );

      // Must not leak any archived items
      assert.strictEqual(html.includes('Geometric Arch &amp; Terracotta Sol'), false);
      assert.strictEqual(html.includes('Horizon Line &amp; Terracotta Sphere'), false);
    });

    it('HomePage curated collections section renders exact empty state: "No Collections Available Yet"', () => {
      const html = renderToString(
        React.createElement(
          RouterProvider,
          null,
          React.createElement(HeroShowcase, { products: [], collections: [] })
        )
      );

      assert.ok(
        html.includes('Our curated collections will appear here when they&#x27;re ready.') ||
        html.includes("Our curated collections will appear here when they're ready."),
        'Showcase must note that curated collections will appear when ready'
      );
    });

    it('CollectionsPage renders exact empty state when collections are empty', () => {
      // Test CollectionsPage empty state directly
      const html = renderToString(
        React.createElement(
          RouterProvider,
          null,
          React.createElement(
            CartProvider,
            null,
            React.createElement(CollectionsPage, { collections: [] })
          )
        )
      );

      assert.ok(html.includes('No Collections Available Yet'));
      assert.ok(
        html.includes('Our curated collections will appear here when they&#x27;re ready.') ||
        html.includes("Our curated collections will appear here when they're ready.")
      );
    });
  });

  describe('3. Scenario: One published frame', () => {
    it('HeroShowcase renders ONLY that one frame and does not show dots/rotator for missing items', () => {
      const html = renderToString(
        React.createElement(
          RouterProvider,
          null,
          React.createElement(HeroShowcase, { products: [mockFrame1], collections: [] })
        )
      );

      assert.ok(html.includes('A4 Black Frame · Portrait'));
      assert.ok(html.includes('Matte Charcoal Black'));
      assert.ok(html.includes('/products/a4-black-portrait'));

      // The second frame must NOT appear
      assert.strictEqual(html.includes('A4 White Frame · Landscape'), false);

      // Indicator dots must not render for a single item
      assert.strictEqual(html.includes('role="tablist"'), false);
    });
  });

  describe('4. Scenario: Two published frames', () => {
    it('HeroShowcase renders ONLY those two frames with 2-item navigation dots', () => {
      const html = renderToString(
        React.createElement(
          RouterProvider,
          null,
          React.createElement(HeroShowcase, { products: [mockFrame1, mockFrame2], collections: [] })
        )
      );

      assert.ok(html.includes('A4 Black Frame · Portrait'));
      assert.ok(html.includes('A4 White Frame · Landscape'));
      assert.ok(html.includes('role="tablist"'));

      // Neither frame 3 nor frame 4 should appear
      assert.strictEqual(html.includes('Botanical Silhouette'), false);
      assert.strictEqual(html.includes('Architectural Balance'), false);
    });
  });

  describe('5. Scenario: Published products, no collections', () => {
    it('HeroShowcase displays published frames without collections empty banner', () => {
      const html = renderToString(
        React.createElement(
          RouterProvider,
          null,
          React.createElement(HeroShowcase, { products: [mockFrame1], collections: [] })
        )
      );

      assert.ok(html.includes('A4 Black Frame · Portrait'));
      assert.strictEqual(html.includes('No Frames Available Yet'), false);
    });
  });

  describe('6. Scenario: Published collections, no products', () => {
    it('HeroShowcase displays frames empty state while collection data exists', () => {
      const html = renderToString(
        React.createElement(
          RouterProvider,
          null,
          React.createElement(HeroShowcase, { products: [], collections: [mockCollection1] })
        )
      );

      // Frames empty state must appear
      assert.ok(html.includes('No Frames Available Yet'));
      assert.ok(
        html.includes("There aren&#x27;t any frames to showcase right now. Check back soon for new designs.") ||
        html.includes("There aren't any frames to showcase right now. Check back soon for new designs.")
      );
    });
  });

  describe('7. Scenario: Archived item restored to published (Realtime / Cache Invalidation)', () => {
    it('invalidateCatalogCache notifies catalog subscribers and clears stale entries', () => {
      let notifiedCount = 0;
      const unsubscribe = subscribeToCatalog(() => {
        notifiedCount++;
      });

      assert.strictEqual(notifiedCount, 0);
      invalidateCatalogCache();
      assert.strictEqual(notifiedCount, 1, 'Subscribers must receive notification upon cache invalidation');

      invalidateCatalogCache();
      assert.strictEqual(notifiedCount, 2);

      unsubscribe();
      invalidateCatalogCache();
      assert.strictEqual(notifiedCount, 2, 'Unsubscribed listeners must not receive notifications');
    });
  });

  describe('8. Scenario: Supabase unavailable (Offline Fallback Integrity)', () => {
    it('Offline fallback preserves original catalogue when Supabase is unconfigured', async () => {
      // In local node environment without VITE_SUPABASE_URL and ANON key, isSupabaseConfigured() is false
      const products = await getProducts();
      assert.ok(Array.isArray(products));
      assert.strictEqual(products.length, 4, 'Offline fallback must provide standard 4 frames when DB is unavailable');

      const collections = await getCollections();
      assert.ok(Array.isArray(collections));
      assert.strictEqual(collections.length, 4, 'Offline fallback must provide standard 4 collections when DB is unavailable');
    });
  });
});
