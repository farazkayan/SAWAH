import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SITE_URL,
  getCanonicalUrl,
  getOrganizationSchema,
  getWebSiteSchema,
  getProductSchema,
  getCollectionSchema,
  getBreadcrumbSchema,
  getFaqPageSchema,
  getCustomFrameStudioSchema,
} from '../src/data/seo-config';
import { PRODUCTS } from '../src/data/products';
import { COLLECTIONS } from '../src/data/collections';

describe('SAWAH — Comprehensive Technical SEO & Structured Data Verification', () => {
  const rootDir = process.cwd();

  describe('1. robots.txt Verification', () => {
    const robotsPath = path.resolve(rootDir, 'public/robots.txt');

    it('verifies public/robots.txt exists and is accessible', () => {
      assert.strictEqual(fs.existsSync(robotsPath), true, 'public/robots.txt must exist');
    });

    it('verifies public/robots.txt specifies correct User-agent and Allow rules', () => {
      const content = fs.readFileSync(robotsPath, 'utf-8');
      assert.match(content, /User-agent:\s*\*/i);
      assert.match(content, /Allow:\s*\//);
      assert.match(content, /Allow:\s*\/custom-frame/);
      assert.match(content, /Allow:\s*\/shop/);
      assert.match(content, /Allow:\s*\/collections/);
      assert.match(content, /Allow:\s*\/products\//);
    });

    it('verifies public/robots.txt excludes admin portals while allowing noindex tag discovery on transactional routes', () => {
      const content = fs.readFileSync(robotsPath, 'utf-8');
      assert.match(content, /Disallow:\s*\/admin/);
      assert.match(content, /Disallow:\s*\/admin-dashboard\//);
      assert.match(content, /Disallow:\s*\/dashboard/);
      // Ensure transactional routes are NOT blocked in robots.txt so Googlebot can discover their noindex meta tag
      assert.strictEqual(content.includes('Disallow: /checkout'), false);
      assert.strictEqual(content.includes('Disallow: /account'), false);
      assert.strictEqual(content.includes('Disallow: /order-confirmation'), false);
    });

    it('verifies public/robots.txt references the production sitemap URL', () => {
      const content = fs.readFileSync(robotsPath, 'utf-8');
      assert.match(content, /Sitemap:\s*https:\/\/sawah\.farazkh\.dev\/sitemap\.xml/);
    });
  });

  describe('2. sitemap.xml Verification', () => {
    const sitemapPath = path.resolve(rootDir, 'public/sitemap.xml');

    it('verifies public/sitemap.xml exists and has valid XML urlset structure', () => {
      assert.strictEqual(fs.existsSync(sitemapPath), true, 'public/sitemap.xml must exist');
      const content = fs.readFileSync(sitemapPath, 'utf-8');
      assert.strictEqual(content.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), true);
      assert.match(content, /<urlset\s+xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
    });

    it('verifies core static, editorial guide, and live catalog routes are present in sitemap.xml', () => {
      const content = fs.readFileSync(sitemapPath, 'utf-8');
      const expectedRoutes = [
        'https://sawah.farazkh.dev/',
        'https://sawah.farazkh.dev/custom-frame',
        'https://sawah.farazkh.dev/framing-guide',
        'https://sawah.farazkh.dev/guides',
        'https://sawah.farazkh.dev/guides/photo-frame-gift-ideas-dhaka',
        'https://sawah.farazkh.dev/guides/how-to-build-a-gallery-wall',
        'https://sawah.farazkh.dev/guides/acrylic-vs-glass-picture-frames',
        'https://sawah.farazkh.dev/shop',
        'https://sawah.farazkh.dev/collections',
        'https://sawah.farazkh.dev/collections/solar-system-collection',
        'https://sawah.farazkh.dev/collections/remembrance-collection',
        'https://sawah.farazkh.dev/collections/apex-collection',
        'https://sawah.farazkh.dev/products/earth-planetary-spec-sheet',
        'https://sawah.farazkh.dev/products/sabr-patience-in-flow',
        'https://sawah.farazkh.dev/products/porsche-911-gt3-rs',
        'https://sawah.farazkh.dev/delivery',
        'https://sawah.farazkh.dev/faq',
        'https://sawah.farazkh.dev/about',
        'https://sawah.farazkh.dev/contact',
      ];

      for (const route of expectedRoutes) {
        assert.strictEqual(
          content.includes(`<loc>${route}</loc>`),
          true,
          `sitemap.xml must contain canonical loc: ${route}`
        );
      }
    });

    it('verifies non-indexable private routes are NOT in sitemap.xml', () => {
      const content = fs.readFileSync(sitemapPath, 'utf-8');
      const forbiddenRoutes = ['/checkout', '/account', '/order-confirmation', '/admin', '/dashboard'];

      for (const forbidden of forbiddenRoutes) {
        assert.strictEqual(
          content.includes(`<loc>https://sawah.farazkh.dev${forbidden}`),
          false,
          `sitemap.xml must NEVER contain private route: ${forbidden}`
        );
      }
    });

    it('verifies image sitemap tags are present for product photographs', () => {
      const content = fs.readFileSync(sitemapPath, 'utf-8');
      assert.match(content, /xmlns:image="http:\/\/www\.google\.com\/schemas\/sitemap-image\/1\.1"/);
      assert.match(content, /<image:loc>https:\/\/sawah\.farazkh\.dev\/images\/products\/a4-black-portrait\.webp<\/image:loc>/);
      assert.match(content, /<image:title>.*?<\/image:title>/);
    });
  });

  describe('3. index.html Baseline Metadata & Structured Data', () => {
    const indexPath = path.resolve(rootDir, 'index.html');
    const content = fs.readFileSync(indexPath, 'utf-8');

    it('verifies title and description targeting Dhaka, Bangladesh', () => {
      assert.match(content, /<title>SAWAH — Custom Photo Frames &amp; A4 Framed Wall Art in Dhaka<\/title>/);
      assert.match(content, /<meta\s+name="description"\s+content="[^"]*Dhaka[^"]*"/s);
    });

    it('verifies canonical tag', () => {
      assert.match(content, /<link\s+rel="canonical"\s+href="https:\/\/sawah\.farazkh\.dev\/"\s*\/?>/);
    });

    it('verifies Open Graph and Twitter card tags', () => {
      assert.match(content, /<meta\s+property="og:site_name"\s+content="SAWAH"/);
      assert.match(content, /<meta\s+property="og:image"\s+content="https:\/\/sawah\.farazkh\.dev\/images\/products\/a4-black-portrait\.webp"/);
      assert.match(content, /<meta\s+name="twitter:card"\s+content="summary_large_image"/);
    });

    it('verifies local geographic meta tags for Dhaka without misleading coordinates', () => {
      assert.match(content, /<meta\s+name="geo\.region"\s+content="BD-13"/);
      assert.match(content, /<meta\s+name="geo\.placename"\s+content="Dhaka, Bangladesh"/);
      assert.strictEqual(content.includes('geo.position'), false, 'Must not include fake lat/long coordinates');
      assert.strictEqual(content.includes('ICBM'), false, 'Must not include ICBM coordinates');
    });

    it('verifies embedded baseline OnlineStore & WebSite JSON-LD schema graph', () => {
      assert.match(content, /<script\s+type="application\/ld\+json">/);
      assert.match(content, /"@type":\s*"OnlineStore"/);
      assert.match(content, /"@type":\s*"WebSite"/);
      assert.match(content, /"@type":\s*"SearchAction"/);
      assert.strictEqual(content.includes('"legalName"'), false, 'Must not invent legalName');
      assert.strictEqual(content.includes('"alternateName"'), false, 'Must not invent alternateName');
    });
  });

  describe('4. Schema.org JSON-LD Generators Invariants', () => {
    it('verifies getOrganizationSchema complies with real business details', () => {
      const org = getOrganizationSchema();
      assert.strictEqual(org['@type'], 'OnlineStore');
      assert.strictEqual(org.name, 'SAWAH');
      assert.strictEqual((org as any).legalName, undefined, 'Must not include unverified legalName');
      assert.strictEqual(org.currenciesAccepted, 'BDT');
      assert.strictEqual(org.areaServed.name, 'Dhaka');
      assert.strictEqual(org.url, 'https://sawah.farazkh.dev/');
      assert.strictEqual(Array.isArray(org.sameAs), true);
      assert.strictEqual(org.sameAs.includes('https://www.instagram.com/sawah.bd/'), true);
      assert.strictEqual(org.sameAs.includes('https://www.facebook.com/profile.php?id=61590185577800'), true);
      assert.strictEqual(org.sameAs.includes('https://wa.me/8801643945890'), false, 'WhatsApp belongs in contactPoint, not sameAs');
      assert.strictEqual(org.contactPoint[0].url, 'https://wa.me/8801643945890');
      assert.strictEqual(org.contactPoint[0].telephone, '+8801643945890');
    });

    it('verifies getWebSiteSchema preserves clean SAWAH name without keyword-stuffing alternateName', () => {
      const site = getWebSiteSchema();
      assert.strictEqual(site['@type'], 'WebSite');
      assert.strictEqual(site.url, 'https://sawah.farazkh.dev/');
      assert.strictEqual(site.name, 'SAWAH');
      assert.strictEqual((site as any).alternateName, undefined, 'Omit alternateName unless confirmed');
      assert.strictEqual(site.potentialAction['@type'], 'SearchAction');
      assert.match(site.potentialAction.target.urlTemplate, /\/shop\?q=/);
    });

    it('verifies getProductSchema generates valid Product & Offer schemas for all catalogue items', () => {
      for (const prod of PRODUCTS) {
        const schema = getProductSchema(prod);
        assert.strictEqual(schema['@type'], 'Product');
        assert.strictEqual(schema.name, prod.name);
        assert.strictEqual(schema.brand.name, 'SAWAH');
        assert.strictEqual(schema.offers.price, prod.basePrice);
        assert.strictEqual(schema.offers.priceCurrency, 'BDT');
        assert.strictEqual(schema.offers.availability, 'https://schema.org/InStock');
        assert.strictEqual(schema.offers.areaServed.name, 'Dhaka');
        assert.strictEqual(schema.countryOfOrigin.name, 'Bangladesh');
        assert.strictEqual((schema as any).aggregateRating, undefined, 'Must NEVER fabricate fake reviews or ratings');
      }
    });

    it('verifies getCollectionSchema generates valid CollectionPage schema', () => {
      const col = COLLECTIONS[0];
      const memberProds = PRODUCTS.filter((p) => col.productIds.includes(p.id));
      const schema = getCollectionSchema(col, memberProds);
      assert.strictEqual(schema['@type'], 'CollectionPage');
      assert.strictEqual(schema.name, col.title);
      assert.strictEqual(schema.mainEntity['@type'], 'ItemList');
      assert.strictEqual(schema.mainEntity.numberOfItems, memberProds.length);
    });

    it('verifies getBreadcrumbSchema formats hierarchical positions correctly', () => {
      const crumbs = [
        { name: 'Home', path: '/' },
        { name: 'Frames', path: '/shop' },
        { name: 'A4 Black Frame', path: '/products/a4-black-portrait' },
      ];
      const schema = getBreadcrumbSchema(crumbs);
      assert.strictEqual(schema['@type'], 'BreadcrumbList');
      assert.strictEqual(schema.itemListElement.length, 3);
      assert.strictEqual(schema.itemListElement[0].position, 1);
      assert.strictEqual(schema.itemListElement[0].item, 'https://sawah.farazkh.dev/');
      assert.strictEqual(schema.itemListElement[2].position, 3);
      assert.strictEqual(schema.itemListElement[2].item, 'https://sawah.farazkh.dev/products/a4-black-portrait');
    });

    it('verifies getFaqPageSchema maps question and answer entities', () => {
      const faqs = [
        { q: 'Can I frame my own photo?', a: 'Yes, in our Custom Studio.' },
      ];
      const schema = getFaqPageSchema(faqs);
      assert.strictEqual(schema['@type'], 'FAQPage');
      assert.strictEqual(schema.mainEntity[0]['@type'], 'Question');
      assert.strictEqual(schema.mainEntity[0].name, 'Can I frame my own photo?');
      assert.strictEqual(schema.mainEntity[0].acceptedAnswer.text, 'Yes, in our Custom Studio.');
    });

    it('verifies getCustomFrameStudioSchema generates valid WebApplication schema', () => {
      const appSchema = getCustomFrameStudioSchema();
      assert.strictEqual(appSchema['@type'], 'WebApplication');
      assert.strictEqual(appSchema.name, 'SAWAH Custom Frame Studio');
      assert.strictEqual(appSchema.offers.price, 499);
      assert.strictEqual(appSchema.offers.priceCurrency, 'BDT');
    });
  });

  describe('5. Page-Level SEO Integration Invariants', () => {
    it('verifies HomePage mounts SEOHead without duplicating baseline index.html schema', () => {
      const content = fs.readFileSync(path.resolve(rootDir, 'src/pages/HomePage.tsx'), 'utf-8');
      assert.strictEqual(content.includes('SEOHead'), true);
      assert.strictEqual(content.includes('jsonLd='), false, 'HomePage must not duplicate baseline schema in client DOM');
    });

    it('verifies FramingGuidePage imports and mounts SEOHead with getFramingGuideSchema', () => {
      const content = fs.readFileSync(path.resolve(rootDir, 'src/pages/FramingGuidePage.tsx'), 'utf-8');
      assert.strictEqual(content.includes('SEOHead'), true);
      assert.strictEqual(content.includes('getFramingGuideSchema'), true);
      assert.match(content, /canonicalPath="\/framing-guide"/);
    });

    it('verifies CustomFramePage imports and mounts SEOHead with WebApplication schema', () => {
      const content = fs.readFileSync(path.resolve(rootDir, 'src/pages/CustomFramePage.tsx'), 'utf-8');
      assert.strictEqual(content.includes('SEOHead'), true);
      assert.strictEqual(content.includes('getCustomFrameStudioSchema'), true);
      assert.match(content, /canonicalPath="\/custom-frame"/);
    });

    it('verifies ShopPage imports and mounts SEOHead with ItemList schema', () => {
      const content = fs.readFileSync(path.resolve(rootDir, 'src/pages/ShopPage.tsx'), 'utf-8');
      assert.strictEqual(content.includes('SEOHead'), true);
      assert.match(content, /canonicalPath="\/shop"/);
    });

    it('verifies CollectionsPage imports and mounts SEOHead', () => {
      const content = fs.readFileSync(path.resolve(rootDir, 'src/pages/CollectionsPage.tsx'), 'utf-8');
      assert.strictEqual(content.includes('SEOHead'), true);
      assert.match(content, /canonicalPath="\/collections"/);
    });

    it('verifies CollectionDetailPage imports and mounts dynamic SEOHead with getCollectionSchema', () => {
      const content = fs.readFileSync(path.resolve(rootDir, 'src/pages/CollectionDetailPage.tsx'), 'utf-8');
      assert.strictEqual(content.includes('SEOHead'), true);
      assert.strictEqual(content.includes('getCollectionSchema'), true);
    });

    it('verifies ProductDetailPage imports and mounts dynamic SEOHead with getProductSchema', () => {
      const content = fs.readFileSync(path.resolve(rootDir, 'src/pages/ProductDetailPage.tsx'), 'utf-8');
      assert.strictEqual(content.includes('SEOHead'), true);
      assert.strictEqual(content.includes('getProductSchema'), true);
    });

    it('verifies FaqPage mounts SEOHead with getFaqPageSchema', () => {
      const content = fs.readFileSync(path.resolve(rootDir, 'src/pages/FaqPage.tsx'), 'utf-8');
      assert.strictEqual(content.includes('SEOHead'), true);
      assert.strictEqual(content.includes('getFaqPageSchema'), true);
    });

    it('verifies DeliveryPage and AboutPage mount SEOHead', () => {
      const delivery = fs.readFileSync(path.resolve(rootDir, 'src/pages/DeliveryPage.tsx'), 'utf-8');
      const about = fs.readFileSync(path.resolve(rootDir, 'src/pages/AboutPage.tsx'), 'utf-8');
      assert.strictEqual(delivery.includes('SEOHead'), true);
      assert.strictEqual(about.includes('SEOHead'), true);
    });

    it('verifies private and 404 pages enforce noindex={true}', () => {
      const checkout = fs.readFileSync(path.resolve(rootDir, 'src/pages/CheckoutPage.tsx'), 'utf-8');
      const account = fs.readFileSync(path.resolve(rootDir, 'src/pages/AccountPage.tsx'), 'utf-8');
      const confirmation = fs.readFileSync(path.resolve(rootDir, 'src/pages/OrderConfirmationPage.tsx'), 'utf-8');
      const notFound = fs.readFileSync(path.resolve(rootDir, 'src/pages/NotFoundPage.tsx'), 'utf-8');

      assert.strictEqual(checkout.includes('noindex={true}'), true, 'Checkout must have noindex={true}');
      assert.strictEqual(account.includes('noindex={true}'), true, 'Account must have noindex={true}');
      assert.strictEqual(confirmation.includes('noindex={true}'), true, 'Confirmation must have noindex={true}');
      assert.strictEqual(notFound.includes('noindex={true}'), true, 'NotFound must have noindex={true}');
    });
  });
});
