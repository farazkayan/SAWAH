import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { RouterProvider } from '../src/context/RouterContext';
import { FramePreview } from '../src/components/ui/FramePreview';
import { HeroShowcase } from '../src/components/home/HeroShowcase';
import { adaptProductsToPictureRailItems } from '../src/utils/picture-rail-adapter';
import { Product } from '../src/types';

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function makeSampleProducts(count: number): Product[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `prod-${idx + 1}`,
    slug: `earth-spec-${idx + 1}`,
    name: `Artwork ${idx + 1} // Planetary Spec Sheet`,
    collectionId: 'black-collection',
    tagline: '210 × 297 mm · Contemporary Handcrafted Frame',
    description: 'Archival A4 frame crafted in Dhaka.',
    basePrice: 499,
    imagePath: `https://sawah-media.farazkayanhaque-official.workers.dev/products/sample-${idx + 1}.webp`,
    detailImages: [],
    materials: ['Matte Charcoal Finish'],
    frameTone: idx % 2 === 0 ? 'black' : 'white',
    finish: idx % 2 === 0 ? 'black' : 'white',
    availableColors: ['black', 'white'],
    orientation: idx % 3 === 0 ? 'landscape' : 'portrait',
    dimensions: idx % 3 === 0 ? '297 × 210 mm' : '210 × 297 mm',
    glazingDefault: 'Shatterproof Acrylic Front Protection',
    featured: true,
    availableVariants: [],
    specs: {
      timberOrigin: 'Dhaka',
      glazing: 'Shatterproof Acrylic Front Protection',
      hangingSystem: 'Wall hook',
      matting: 'Archival board',
      weightEstimate: '1.1 kg',
    },
  }));
}

describe('SAWAH Performance & Accessibility Remediation (P1, P2, P3)', () => {
  describe('P1 — LCP Image Priority in FramePreview', () => {
    it('sets loading="eager", fetchpriority="high", and decoding="async" when priority=true', () => {
      const html = renderToString(
        React.createElement(FramePreview, {
          src: 'https://sawah-media.farazkayanhaque-official.workers.dev/products/earth.webp',
          alt: 'EARTH // Planetary Spec Sheet',
          priority: true,
        })
      );

      const imgTag = html.match(/<img[^>]+>/)?.[0] || '';
      assert.ok(imgTag.includes('loading="eager"'), 'Expected loading="eager" on priority FramePreview');
      assert.ok(
        /fetchpriority="high"/i.test(imgTag),
        'Expected fetchpriority="high" on priority FramePreview'
      );
      assert.ok(imgTag.includes('decoding="async"'), 'Expected decoding="async" on priority FramePreview');
    });

    it('keeps loading="lazy" and omits fetchpriority="high" when priority=false', () => {
      const html = renderToString(
        React.createElement(FramePreview, {
          src: 'https://sawah-media.farazkayanhaque-official.workers.dev/products/non-priority.webp',
          alt: 'Secondary Artwork',
          priority: false,
        })
      );

      const imgTag = html.match(/<img[^>]+>/)?.[0] || '';
      assert.ok(imgTag.includes('loading="lazy"'), 'Expected loading="lazy" on non-priority FramePreview');
      assert.equal(
        /fetchpriority="high"/i.test(imgTag),
        false,
        'Non-priority FramePreview must not set fetchpriority="high"'
      );
    });
  });

  describe('P2 — Slide Rendering, Lazy Gallery Split, and Forced-Reflow Guards', () => {
    it('mounts only 1 active FramePreview slide on initial render even with 15 products while rendering all 15 accessible tabs', () => {
      const products = makeSampleProducts(15);
      const html = renderToString(
        React.createElement(
          RouterProvider,
          null,
          React.createElement(HeroShowcase, { products, loading: false })
        )
      );

      const frameStages = html.match(/data-testid="frame-preview-stage"/g) || [];
      const tabButtons = html.match(/role="tab"/g) || [];
      const imgTags = html.match(/<img[^>]+>/g) || [];
      const highPriorityImgs = imgTags.filter((tag) => /fetchpriority="high"/i.test(tag));

      assert.equal(frameStages.length, 1, 'HeroShowcase should mount only 1 FramePreview at rest');
      assert.equal(tabButtons.length, 15, 'HeroShowcase must still render all 15 slide indicator tabs');
      assert.equal(highPriorityImgs.length, 1, 'Exactly one active hero image should receive fetchpriority="high"');
      const normalizedText = html.replace(/<!--.*?-->/g, '');
      assert.ok(normalizedText.includes('INDEX 01 / 15'));
      assert.ok(html.includes('View Artwork 15 // Planetary Spec Sheet'));
    });

    it('adapts products via pure picture-rail-adapter utility', () => {
      const products = makeSampleProducts(3);
      const items = adaptProductsToPictureRailItems(products);
      assert.equal(items.length, 3);
      assert.equal(items[0].title, 'Artwork 1 // Planetary Spec Sheet');
      assert.equal(items[0].frame, 'black');
      assert.equal(items[1].frame, 'white');
      assert.ok(items[0].aspect && items[0].aspect > 1);
      assert.ok(items[1].aspect && items[1].aspect < 1);
    });

    it('verifies HomePage lazy-loads PictureRailGallery with IntersectionObserver and reserved fallback', () => {
      const homeSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/HomePage.tsx'), 'utf-8');
      assert.ok(homeSrc.includes("import('../components/ui/picture-rail-gallery')"));
      assert.ok(homeSrc.includes('React.lazy('));
      assert.ok(homeSrc.includes('IntersectionObserver'));
      assert.ok(homeSrc.includes('<PictureRailGallery'));
      assert.ok(homeSrc.includes('<PictureRailFallback'));
    });

    it('verifies PictureRailGallery avoids synchronous stage.clientWidth in useLayoutEffect and uses scaleX indicators', () => {
      const gallerySrc = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/ui/picture-rail-gallery.tsx'),
        'utf-8'
      );
      assert.equal(
        gallerySrc.includes('measure(stage.clientWidth)'),
        false,
        'PictureRailGallery must not measure stage.clientWidth synchronously on mount'
      );
      assert.equal(
        gallerySrc.includes('transition-[width,background-color]'),
        false,
        'Indicator dots should animate scaleX instead of layout-triggering width'
      );
      assert.ok(gallerySrc.includes('scale-x-100'));
    });
  });

  describe('P3 — WCAG AA Color Contrast & Accessible Touch Target Sizing', () => {
    it('ensures muted light-surface color #6B695E passes WCAG 4.5:1 on all SAWAH light surfaces', () => {
      const surfaces = ['#F4F0E8', '#FAF8F5', '#EFE9DF', '#F2EDE4'];
      for (const bg of surfaces) {
        const ratio = contrastRatio('#6B695E', bg);
        assert.ok(
          ratio >= 4.5,
          `Expected #6B695E on ${bg} to achieve >= 4.5:1 contrast, got ${ratio.toFixed(2)}:1`
        );
      }
    });

    it('preserves dark-mode muted text contrast override in src/index.css', () => {
      const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
      assert.ok(css.includes('html.dark .text-\\[\\#6B695E\\]'));
      assert.ok(css.includes('color: #B4B0A3 !important;'));
    });

    it('ensures HeroShowcase and PictureRailGallery carousel indicator buttons meet >=24px width and 44px mobile height', () => {
      const heroSrc = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/home/HeroShowcase.tsx'),
        'utf-8'
      );
      const gallerySrc = fs.readFileSync(
        path.resolve(process.cwd(), 'src/components/ui/picture-rail-gallery.tsx'),
        'utf-8'
      );

      assert.ok(heroSrc.includes('min-w-[24px]'));
      assert.ok(heroSrc.includes('min-h-[28px]'));
      assert.ok(heroSrc.includes('min-h-[44px]'));
      assert.ok(gallerySrc.includes('min-w-[24px]'));
      assert.ok(gallerySrc.includes('min-h-[28px]'));
      assert.ok(gallerySrc.includes('min-h-[44px]'));
    });
  });
});
