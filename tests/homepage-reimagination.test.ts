import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  STORYBOARD_SCENES,
  clampProgress,
  getSegmentProgress,
  getActiveStoryboardIndex,
  getActiveStoryboardScene,
  partitionSelectedWorks,
  partitionCollectionsShowcase,
} from '../src/utils/homepage-gallery';
import { PRODUCTS } from '../src/data/products';
import { COLLECTIONS } from '../src/data/collections';

describe('SAWAH Homepage Reimagination — Storyboard & Exhibition Logic', () => {
  describe('1. Scroll Storyboard Progress & Scene Mapping', () => {
    it('clamps out-of-range and non-finite progress values safely', () => {
      assert.equal(clampProgress(-0.5), 0);
      assert.equal(clampProgress(1.4), 1);
      assert.equal(clampProgress(0.42), 0.42);
      assert.equal(clampProgress(Number.NaN), 0);
    });

    it('computes accurate segment progress within scene intervals', () => {
      assert.equal(getSegmentProgress(0.1, 0.25, 0.58), 0);
      assert.equal(getSegmentProgress(0.58, 0.25, 0.58), 1);
      const mid = getSegmentProgress(0.415, 0.25, 0.58);
      assert.ok(Math.abs(mid - 0.5) < 0.01);
    });

    it('maps scroll progress to the 4 chronological storyboard scenes and reverses cleanly', () => {
      assert.equal(getActiveStoryboardIndex(0), 0);
      assert.equal(getActiveStoryboardScene(0.12).id, 'print');
      assert.equal(getActiveStoryboardIndex(0.35), 1);
      assert.equal(getActiveStoryboardScene(0.45).id, 'structure');
      assert.equal(getActiveStoryboardIndex(0.65), 2);
      assert.equal(getActiveStoryboardScene(0.75).id, 'finish');
      assert.equal(getActiveStoryboardIndex(0.9), 3);
      assert.equal(getActiveStoryboardScene(1).id, 'reveal');
      // Reverse scroll back to scene 0
      assert.equal(getActiveStoryboardScene(0.1).id, 'print');
      assert.equal(STORYBOARD_SCENES.length, 4);
    });
  });

  describe('2. Exhibition Selected Works Partitioning', () => {
    it('returns empty partition when catalogue has no products', () => {
      const res = partitionSelectedWorks([]);
      assert.equal(res.statementWork, null);
      assert.deepEqual(res.accompanyingWorks, []);
      assert.deepEqual(res.railWorks, []);
    });

    it('handles single product without fabricating accompanying works', () => {
      const single = PRODUCTS.slice(0, 1);
      const res = partitionSelectedWorks(single);
      assert.equal(res.statementWork?.id, single[0].id);
      assert.equal(res.accompanyingWorks.length, 0);
      assert.equal(res.railWorks.length, 1);
    });

    it('partitions full catalogue into 1 statement work and up to 2 accompanying works', () => {
      const res = partitionSelectedWorks(PRODUCTS);
      assert.equal(res.statementWork?.id, PRODUCTS[0].id);
      assert.equal(res.accompanyingWorks.length, 2);
      assert.equal(res.accompanyingWorks[0].id, PRODUCTS[1].id);
      assert.equal(res.accompanyingWorks[1].id, PRODUCTS[2].id);
      assert.equal(res.railWorks.length, PRODUCTS.length);
    });
  });

  describe('3. Curated Collections Showcase Partitioning', () => {
    it('returns null leadCollection when collections are empty', () => {
      const res = partitionCollectionsShowcase([]);
      assert.equal(res.leadCollection, null);
      assert.deepEqual(res.supportingCollections, []);
    });

    it('splits live collections into 1 lead editorial suite and remaining supporting suites', () => {
      const res = partitionCollectionsShowcase(COLLECTIONS);
      assert.equal(res.leadCollection?.id, COLLECTIONS[0].id);
      assert.equal(res.supportingCollections.length, COLLECTIONS.length - 1);
    });
  });
});
