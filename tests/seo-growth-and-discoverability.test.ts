import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildCollectionSeoMeta,
  buildProductAltText,
  buildProductSeoMeta,
  getAliasRedirectTarget,
  isShopSearchQuery,
  normalizeCanonicalPath,
  resolveAbsoluteSeoImageUrl,
} from '../src/utils/seo-content';
import {
  getCustomFrameProductSchema,
  getEditorialArticleSchema,
  getProductSchema,
} from '../src/data/seo-config';
import { EDITORIAL_GUIDES, getEditorialGuideBySlug } from '../src/data/editorial-guides';
import {
  buildCollectionEdgeSeoPayload,
  buildProductEdgeSeoPayload,
  buildSitemapXml,
  getEdgeAliasRedirect,
  resolveEdgeSeoForRequest,
  shouldBypassEdgeSeo,
} from '../functions/_seo-edge';
import { Collection, Product } from '../src/types';

const SAMPLE_PRODUCT: Product = {
  id: 'prod-earth',
  slug: 'earth-planetary-spec-sheet',
  name: 'EARTH // Planetary Spec Sheet',
  collectionId: 'col-solar',
  tagline: 'ISO A4 Planetary Edition',
  description: 'Minimalist planetary data sheet framed in handcrafted A4 moulding.',
  basePrice: 499,
  imagePath: 'products/earth-planetary-spec-sheet.webp',
  detailImages: ['products/earth-detail.webp'],
  materials: ['Handcrafted Moulding', '2mm Shatterproof Acrylic'],
  frameTone: 'black',
  finish: 'black',
  availableColors: ['black', 'white'],
  orientation: 'portrait',
  dimensions: '210 × 297 mm',
  glazingDefault: '2mm Shatterproof Acrylic',
  featured: true,
  stockStatus: 'in_stock',
  availableVariants: [],
  specs: {
    timberOrigin: 'Dhaka',
    glazing: '2mm Shatterproof Acrylic',
    hangingSystem: 'Wall hook',
    matting: 'Archival board',
    weightEstimate: '1.1 kg',
  },
};

const SAMPLE_COLLECTION: Collection = {
  id: 'col-solar',
  slug: 'solar-system-collection',
  title: 'Solar System Collection',
  tagline: '10 Planetary Spec Sheets',
  description: 'Coordinated astronomy wall art editions crafted in Dhaka.',
  leadStory: 'Ten structured planetary spec sheets scaled uniformly to ISO A4.',
  imagePath: '',
  productIds: ['prod-earth'],
};

describe('SAWAH SEO Growth & Organic Discoverability Suite', () => {
  describe('1. Canonical Normalization, Alias Redirects & Shop Search Noindex', () => {
    it('normalizes trailing slashes, duplicate slashes, and query/hash noise', () => {
      assert.equal(normalizeCanonicalPath('/products/earth///?ref=ig#top'), '/products/earth');
      assert.equal(normalizeCanonicalPath('/'), '/');
      assert.equal(normalizeCanonicalPath(''), '/');
    });

    it('resolves all legacy and singular alias routes to canonical paths', () => {
      assert.equal(getAliasRedirectTarget('/product/earth-planetary-spec-sheet'), '/products/earth-planetary-spec-sheet');
      assert.equal(getAliasRedirectTarget('/collection/solar-system-collection'), '/collections/solar-system-collection');
      assert.equal(getAliasRedirectTarget('/all-products'), '/shop');
      assert.equal(getAliasRedirectTarget('/products'), '/shop');
      assert.equal(getAliasRedirectTarget('/product'), '/shop');
      assert.equal(getAliasRedirectTarget('/collection'), '/collections');
      assert.equal(getAliasRedirectTarget('/guide'), '/framing-guide');
      assert.equal(getAliasRedirectTarget('/products/earth-planetary-spec-sheet'), null);
    });

    it('detects internal /shop search queries for noindex, follow handling', () => {
      assert.equal(isShopSearchQuery('?q=earth'), true);
      assert.equal(isShopSearchQuery('?q=   '), false);
      assert.equal(isShopSearchQuery('?collection=solar'), false);
      assert.equal(isShopSearchQuery(''), false);
    });
  });

  describe('2. Product & Collection Metadata, Image URLs & Alt Text', () => {
    it('resolves relative B2/Worker media keys and local paths to valid HTTPS URLs', () => {
      const workerResolved = resolveAbsoluteSeoImageUrl('products/earth-planetary-spec-sheet.webp');
      assert.match(workerResolved, /^https:\/\/sawah-media\./);
      assert.ok(workerResolved.endsWith('/products/earth-planetary-spec-sheet.webp'));

      const localResolved = resolveAbsoluteSeoImageUrl('/images/products/a4-black-portrait.webp');
      assert.equal(localResolved, 'https://sawah.farazkh.dev/images/products/a4-black-portrait.webp');

      const blobFallback = resolveAbsoluteSeoImageUrl('blob:https://sawah.farazkh.dev/123');
      assert.equal(blobFallback, 'https://sawah.farazkh.dev/images/products/a4-black-portrait.webp');
    });

    it('builds truthful non-repetitive alt text across primary, card, detail, and thumbnail views', () => {
      const primary = buildProductAltText(SAMPLE_PRODUCT, { view: 'primary' });
      const detail = buildProductAltText(SAMPLE_PRODUCT, { view: 'detail', detailIndex: 1 });
      const card = buildProductAltText(SAMPLE_PRODUCT, { view: 'card' });

      assert.ok(primary.includes('EARTH // Planetary Spec Sheet'));
      assert.ok(primary.includes('matte black'));
      assert.ok(detail.includes('view 2'));
      assert.notEqual(primary, detail);
      assert.notEqual(primary, card);
    });

    it('builds accurate collection metadata without hardcoding "Diptych"', () => {
      const tenProducts = Array.from({ length: 10 }, (_, idx) => ({
        ...SAMPLE_PRODUCT,
        id: `p-${idx}`,
        slug: `planet-${idx}`,
        name: `Planet ${idx}`,
      }));
      const meta = buildCollectionSeoMeta(SAMPLE_COLLECTION, tenProducts);
      assert.equal(meta.title.includes('Diptych'), false);
      assert.ok(meta.title.includes('Solar System Collection'));
      assert.ok(meta.description.includes('10 framed A4 editions'));
      assert.match(meta.ogImage, /^https:\/\//);
    });

    it('reflects real stockStatus, resolved HTTPS images, and slug SKU in Product JSON-LD', () => {
      const inStock = getProductSchema(SAMPLE_PRODUCT);
      assert.equal(inStock.sku, 'earth-planetary-spec-sheet');
      assert.equal(inStock.offers.availability, 'https://schema.org/InStock');
      assert.ok(inStock.image.every((img: string) => /^https:\/\//.test(img)));
      assert.equal((inStock as any).aggregateRating, undefined);

      const outOfStock = getProductSchema({ ...SAMPLE_PRODUCT, stockStatus: 'out_of_stock' });
      assert.equal(outOfStock.offers.availability, 'https://schema.org/OutOfStock');

      const customProduct = getCustomFrameProductSchema();
      assert.equal(customProduct['@type'], 'Product');
      assert.equal(customProduct.offers.price, 499);
      assert.equal(customProduct.offers.priceCurrency, 'BDT');

      const prodMeta = buildProductSeoMeta(SAMPLE_PRODUCT);
      assert.ok(prodMeta.title.includes('EARTH // Planetary Spec Sheet'));
      assert.ok(prodMeta.description.includes('৳499'));
    });
  });

  describe('3. High-Intent Editorial Framing Guides', () => {
    it('provides 3 distinct, thorough Dhaka framing guides with unique slugs, real studio images, and Article JSON-LD', () => {
      assert.equal(EDITORIAL_GUIDES.length, 3);
      const slugs = new Set<string>();

      for (const guide of EDITORIAL_GUIDES) {
        assert.equal(slugs.has(guide.slug), false, `Duplicate guide slug: ${guide.slug}`);
        slugs.add(guide.slug);
        assert.ok(guide.sections.length >= 3, `Guide ${guide.slug} should have >=3 sections`);
        assert.ok(guide.recommendedLinks.length >= 3, `Guide ${guide.slug} should link internally`);
        assert.equal(
          fs.existsSync(path.resolve(process.cwd(), 'public', guide.heroImage.replace(/^\//, ''))),
          true,
          `Hero image must exist in public/: ${guide.heroImage}`
        );
        assert.equal(getEditorialGuideBySlug(guide.slug)?.slug, guide.slug);

        const articleSchema = getEditorialArticleSchema({
          slug: guide.slug,
          path: guide.path,
          headline: guide.title,
          description: guide.description,
          imagePath: guide.heroImage,
          datePublished: guide.datePublished,
          dateModified: guide.dateModified,
          keywords: guide.keywords,
        });
        assert.equal(articleSchema['@type'], 'Article');
        assert.match(articleSchema.image, /^https:\/\/sawah\.farazkh\.dev\//);
      }
    });
  });

  describe('4. Cloudflare Edge SEO Middleware & Dynamic Sitemap Logic', () => {
    it('bypasses llms.txt, .well-known ARD manifests, robots.txt, sitemap.xml, and static assets', () => {
      for (const p of [
        '/llms.txt',
        '/.well-known/ard.json',
        '/.well-known/ai-catalog.json',
        '/robots.txt',
        '/sitemap.xml',
        '/assets/index-123.js',
        '/images/products/a4-black-portrait.webp',
        '/admin-dashboard/',
      ]) {
        assert.equal(shouldBypassEdgeSeo(p), true, `Expected edge SEO bypass for ${p}`);
      }
      assert.equal(shouldBypassEdgeSeo('/products/earth-planetary-spec-sheet'), false);
      assert.equal(shouldBypassEdgeSeo('/guides/photo-frame-gift-ideas-dhaka'), false);
    });

    it('computes 301 alias redirects at the edge', () => {
      assert.equal(getEdgeAliasRedirect('/product/earth-planetary-spec-sheet'), '/products/earth-planetary-spec-sheet');
      assert.equal(getEdgeAliasRedirect('/collection/solar-system-collection'), '/collections/solar-system-collection');
      assert.equal(getEdgeAliasRedirect('/all-products'), '/shop');
      assert.equal(getEdgeAliasRedirect('/guide'), '/framing-guide');
    });

    it('returns genuine HTTP 404 + noindex for nonexistent routes and missing slugs', async () => {
      const notFoundRoute = await resolveEdgeSeoForRequest('/does-not-exist-404', '', {});
      assert.equal(notFoundRoute.status, 404);
      assert.equal(notFoundRoute.robots, 'noindex, nofollow');

      // Simulate Supabase returning empty array [] for unknown product slug
      const mockEmptyFetch = (async () =>
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch;

      const missingProd = await resolveEdgeSeoForRequest(
        '/products/nonexistent-product-slug',
        '',
        { VITE_SUPABASE_ANON_KEY: 'test-key' },
        mockEmptyFetch
      );
      assert.equal(missingProd.status, 404);
      assert.equal(missingProd.robots, 'noindex, nofollow');
    });

    it('marks /shop?q=... as noindex, follow and transactional routes as noindex, nofollow', async () => {
      const shopSearch = await resolveEdgeSeoForRequest('/shop', '?q=porsche', {});
      assert.equal(shopSearch.status, 200);
      assert.equal(shopSearch.robots, 'noindex, follow');
      assert.equal(shopSearch.canonicalUrl, 'https://sawah.farazkh.dev/shop');

      const checkout = await resolveEdgeSeoForRequest('/checkout', '', {});
      assert.equal(checkout.status, 200);
      assert.equal(checkout.robots, 'noindex, nofollow');
    });

    it('injects LCP preload image URL on Homepage and Product pages when Supabase catalog responds', async () => {
      const mockFetch = (async (input: RequestInfo | URL) => {
        const urlStr = String(input);
        if (urlStr.includes('limit=1') && urlStr.includes('featured=eq.true')) {
          return new Response(
            JSON.stringify([
              {
                slug: 'earth-planetary-spec-sheet',
                featured: true,
                product_images: [
                  {
                    storage_key: 'products/earth-planetary-spec-sheet.webp',
                    is_primary: true,
                    display_order: 0,
                  },
                ],
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(JSON.stringify([]), { status: 200 });
      }) as typeof fetch;

      const homeSeo = await resolveEdgeSeoForRequest(
        '/',
        '',
        { VITE_SUPABASE_ANON_KEY: 'test-key' },
        mockFetch
      );
      assert.equal(homeSeo.status, 200);
      assert.equal(
        homeSeo.preloadImageUrl,
        'https://sawah-media.farazkayanhaque-official.workers.dev/products/earth-planetary-spec-sheet.webp'
      );

      const prodPayload = buildProductEdgeSeoPayload({
        id: '1',
        slug: 'earth-planetary-spec-sheet',
        name: 'EARTH // Planetary Spec Sheet',
        base_price: 499,
        image_path: 'products/earth-planetary-spec-sheet.webp',
        stock_status: 'in_stock',
      });
      assert.equal(prodPayload.status, 200);
      assert.equal(prodPayload.ogType, 'product');
      assert.equal(
        prodPayload.preloadImageUrl,
        'https://sawah-media.farazkayanhaque-official.workers.dev/products/earth-planetary-spec-sheet.webp'
      );

      const colPayload = buildCollectionEdgeSeoPayload(
        { id: 'c1', slug: 'solar-system-collection', title: 'Solar System Collection' },
        [{ id: '1', slug: 'earth-planetary-spec-sheet', name: 'EARTH // Planetary Spec Sheet', image_path: 'products/earth.webp' }]
      );
      assert.equal(colPayload.status, 200);
      assert.ok(colPayload.title.includes('Solar System Collection'));
    });

    it('generates valid XML sitemap covering static routes, guides, collections, and products', () => {
      const xml = buildSitemapXml(
        [{ id: 'c1', slug: 'solar-system-collection', title: 'Solar System Collection', updated_at: '2026-12-01T00:00:00Z' }],
        [{ id: 'p1', slug: 'earth-planetary-spec-sheet', name: 'EARTH // Planetary Spec Sheet', image_path: 'products/earth.webp', featured: true, updated_at: '2026-12-02T00:00:00Z' }]
      );
      assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
      assert.ok(xml.includes('<loc>https://sawah.farazkh.dev/guides/photo-frame-gift-ideas-dhaka</loc>'));
      assert.ok(xml.includes('<loc>https://sawah.farazkh.dev/collections/solar-system-collection</loc>'));
      assert.ok(xml.includes('<loc>https://sawah.farazkh.dev/products/earth-planetary-spec-sheet</loc>'));
      assert.ok(
        xml.includes(
          '<image:loc>https://sawah-media.farazkayanhaque-official.workers.dev/products/earth.webp</image:loc>'
        )
      );
      assert.equal(xml.includes('/checkout'), false);
    });

    it('verifies public/sitemap.xml covers all 104 live canonical URLs (including legal pages) and omits stale starter mockups', () => {
      const xml = fs.readFileSync(path.resolve(process.cwd(), 'public/sitemap.xml'), 'utf-8');
      const locMatches = xml.match(/<loc>[^<]+<\/loc>/g) || [];
      assert.equal(locMatches.length, 104, `Expected 104 canonical URLs in public/sitemap.xml, found ${locMatches.length}`);
      assert.equal(
        xml.includes('<loc>https://sawah.farazkh.dev/products/a4-black-portrait</loc>'),
        false,
        'Stale offline starter mockup slug must not be in sitemap.xml'
      );
      assert.equal(
        xml.includes('<loc>https://sawah.farazkh.dev/collections/black-collection</loc>'),
        false,
        'Stale offline starter collection slug must not be in sitemap.xml'
      );
    });
  });
});
