import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  wrap,
  calculateRibbonRepeatCount,
  calculateRollingZIndex,
  calculateA4Dimensions,
  A4_PORTRAIT_RATIO,
  A4_LANDSCAPE_RATIO,
} from './frame-math';

describe('Frame Math & Ribbon Calculations', () => {
  describe('wrap()', () => {
    it('wraps values within [0, 100]', () => {
      assert.strictEqual(wrap(0, 100, 50), 50);
      assert.strictEqual(wrap(0, 100, 105), 5);
      assert.strictEqual(wrap(0, 100, 200), 0);
      assert.strictEqual(wrap(0, 100, -10), 90);
      assert.strictEqual(wrap(0, 100, -100), 0);
      assert.strictEqual(wrap(0, 100, -110), 90);
    });
  });

  describe('calculateRibbonRepeatCount()', () => {
    it('maintains target ribbon density of ~40 items across various catalogue sizes', () => {
      // 4 unique products -> repeat 10 times = 40 items
      assert.strictEqual(calculateRibbonRepeatCount(4), 10);
      // 8 unique products -> repeat 5 times = 40 items
      assert.strictEqual(calculateRibbonRepeatCount(8), 5);
      // 12 unique products -> repeat 4 times = 48 items
      assert.strictEqual(calculateRibbonRepeatCount(12), 4);
      // 20 unique products -> repeat 2 times = 40 items
      assert.strictEqual(calculateRibbonRepeatCount(20), 2);
      // 42 unique products -> repeat 1 time = 42 items
      assert.strictEqual(calculateRibbonRepeatCount(42), 1);
    });

    it('gracefully handles 0 or negative counts', () => {
      assert.strictEqual(calculateRibbonRepeatCount(0), 1);
      assert.strictEqual(calculateRibbonRepeatCount(-5), 1);
    });
  });

  describe('calculateRollingZIndex()', () => {
    it('computes integer z-indices within base and range', () => {
      assert.strictEqual(calculateRollingZIndex(0, 1, 10), 1);
      assert.strictEqual(calculateRollingZIndex(50, 1, 10), 6);
      assert.strictEqual(calculateRollingZIndex(99, 1, 10), 10);
      assert.strictEqual(calculateRollingZIndex(100, 1, 10), 1); // wraps to 0
    });
  });

  describe('A4 Dimensions & Aspect Ratios', () => {
    it('verifies exact ISO 216 A4 ratio of 210 : 297', () => {
      assert.ok(Math.abs(A4_PORTRAIT_RATIO - 0.70707) < 0.001);
      assert.ok(Math.abs(A4_LANDSCAPE_RATIO - 1.41428) < 0.001);
    });

    it('calculates proper height for portrait artwork', () => {
      const { height, aspectRatio } = calculateA4Dimensions(210, 'portrait');
      assert.strictEqual(Math.round(height), 297);
      assert.strictEqual(aspectRatio, A4_PORTRAIT_RATIO);
    });

    it('calculates proper height for landscape artwork', () => {
      const { height, aspectRatio } = calculateA4Dimensions(297, 'landscape');
      assert.strictEqual(Math.round(height), 210);
      assert.strictEqual(aspectRatio, A4_LANDSCAPE_RATIO);
    });
  });
});
