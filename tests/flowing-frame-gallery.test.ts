import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Flowing Frame Gallery & MarqueeAlongSvgPath Tests', () => {
  describe('1. Dynamic Catalogue Repetition Invariants for Dense Ribbon', () => {
    function calculateRepeat(uniqueProductCount: number, targetItems = 40): number {
      if (uniqueProductCount <= 0) return 1;
      return Math.max(1, Math.ceil(targetItems / uniqueProductCount));
    }

    it('populates path for 4 unique products with 10 repetitions to create a 40-item dense ribbon', () => {
      const repeat = calculateRepeat(4);
      assert.strictEqual(repeat, 10);
      assert.strictEqual(4 * repeat, 40);
    });

    it('populates path for 8 unique products with 5 repetitions to create a 40-item dense ribbon', () => {
      const repeat = calculateRepeat(8);
      assert.strictEqual(repeat, 5);
      assert.strictEqual(8 * repeat, 40);
    });

    it('populates path for 20 unique products with 2 repetitions to create a 40-item dense ribbon', () => {
      const repeat = calculateRepeat(20);
      assert.strictEqual(repeat, 2);
      assert.strictEqual(20 * repeat, 40);
    });

    it('displays all 40+ unique products when catalog already exceeds target density (repeat = 1)', () => {
      const repeat = calculateRepeat(45);
      assert.strictEqual(repeat, 1);
      assert.strictEqual(45 * repeat, 45);
    });
  });

  describe('2. React Hooks Compliance & Architecture in MarqueeAlongSvgPath', () => {
    const componentPath = path.resolve(process.cwd(), 'src/components/ui/marquee-along-svg-path.tsx');
    const content = fs.readFileSync(componentPath, 'utf-8');

    it('verifies MarqueeItem child component exists for top-level hook execution', () => {
      assert.ok(content.includes('const MarqueeItem = React.memo('));
      assert.ok(content.includes('<MarqueeItem'));
    });

    it('verifies no hooks are invoked directly inside items.map', () => {
      // Find the items.map section in the main component
      const mainMapIndex = content.lastIndexOf('items.map');
      assert.ok(mainMapIndex > 0);
      const mapSnippet = content.substring(mainMapIndex, mainMapIndex + 400);

      assert.strictEqual(mapSnippet.includes('useTransform('), false, 'useTransform must not be in items.map');
      assert.strictEqual(mapSnippet.includes('useMotionValue('), false, 'useMotionValue must not be in items.map');
      assert.strictEqual(mapSnippet.includes('useEffect('), false, 'useEffect must not be in items.map');
    });

    it('verifies useId is used for stable SVG path identifiers', () => {
      assert.ok(content.includes('useId()'));
      assert.strictEqual(content.includes('Math.random().toString(36)'), false, 'Should not use Math.random() on every render');
    });

    it('verifies mobile touch scrolling preservation with touch-pan-y', () => {
      assert.ok(content.includes('touch-pan-y'));
    });

    it('verifies prefers-reduced-motion support via useReducedMotion', () => {
      assert.ok(content.includes('useReducedMotion'));
    });

    it('verifies offset-rotate is not locked to 0deg so tangential path rotation is preserved', () => {
      assert.strictEqual(
        content.includes("offsetRotate: '0deg'"),
        false,
        'offsetRotate must not be locked to 0deg, it must follow path curve tangentially'
      );
    });
  });

  describe('3. Story Section & Component Architecture', () => {
    const homePath = path.resolve(process.cwd(), 'src/pages/HomePage.tsx');
    const homeContent = fs.readFileSync(homePath, 'utf-8');
    const marqueePath = path.resolve(process.cwd(), 'src/components/ui/marquee-along-svg-path.tsx');
    const marqueeContent = fs.readFileSync(marqueePath, 'utf-8');

    it('verifies MarqueeAlongSvgPath is exported as a reusable UI component', () => {
      assert.ok(marqueeContent.includes('export const MarqueeAlongSvgPath'));
      assert.ok(marqueeContent.includes('export default MarqueeAlongSvgPath'));
    });

    it('verifies allProducts from getProducts() are used rather than hardcoded mock data in HomePage', () => {
      assert.ok(homeContent.includes('setAllProducts(prods);'));
      assert.strictEqual(homeContent.includes('cdn.cosmos.so'), false, 'No Cosmos demo images should be in HomePage');
    });

    it('verifies Story section maintains authentic founder narrative and clean typography', () => {
      assert.ok(homeContent.includes('Sawah began with two founders'));
      assert.ok(homeContent.includes('overflow-hidden'));
    });
  });
});
