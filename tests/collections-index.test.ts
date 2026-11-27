import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import {
  buildCollectionIndexEntries,
  buildCollectionsIntroSummary,
  computeCollectionBundlePricing,
  formatCollectionSpecs,
  getCollectionSpreadVariant,
  selectIntroGalleryFrames,
} from '../src/utils/collections-index';
import { COLLECTIONS } from '../src/data/collections';
import { PRODUCTS } from '../src/data/products';
import { Collection } from '../src/types';
import { RouterProvider } from '../src/context/RouterContext';
import { CartProvider } from '../src/context/CartContext';
import { CollectionsPage } from '../src/pages/CollectionsPage';

describe('Collections Index Pure Helpers', () => {
  it('computes authoritative bundle pricing for 0, 1, 2, and 3 frame collections', () => {
    const emptyCol: Collection = { ...COLLECTIONS[0], productIds: [] };
    const singleCol: Collection = { ...COLLECTIONS[0], productIds: ['a4-black-portrait'] };
    const duoCol: Collection = COLLECTIONS[0]; // 2 frames, purchasable
    const trioCol: Collection = {
      ...COLLECTIONS[0],
      productIds: ['a4-black-portrait', 'a4-black-landscape', 'a4-white-portrait'],
    };

    const p0 = computeCollectionBundlePricing(emptyCol);
    assert.equal(p0.frameCount, 0);
    assert.equal(p0.basePrice, 0);
    assert.equal(p0.savings, 0);
    assert.equal(p0.hasBundleSavings, false);

    const p1 = computeCollectionBundlePricing(singleCol);
    assert.equal(p1.frameCount, 1);
    assert.equal(p1.basePrice, 499);
    assert.equal(p1.regularTotal, 499);
    assert.equal(p1.savings, 0);
    assert.equal(p1.hasBundleSavings, false);

    const p2 = computeCollectionBundlePricing(duoCol);
    assert.equal(p2.frameCount, 2);
    assert.equal(p2.basePrice, 899);
    assert.equal(p2.regularTotal, 998);
    assert.equal(p2.savings, 99);
    assert.equal(p2.hasBundleSavings, true);

    const p3 = computeCollectionBundlePricing(trioCol);
    assert.equal(p3.frameCount, 3);
    assert.equal(p3.basePrice, 1299);
    assert.equal(p3.regularTotal, 1497);
    assert.equal(p3.savings, 198);
    assert.equal(p3.hasBundleSavings, true);
  });

  it('disables purchase controls and bundle savings for non-purchasable collections', () => {
    const entries = buildCollectionIndexEntries(COLLECTIONS, PRODUCTS);
    assert.equal(entries.length, 4);

    // First two are purchasable complete sets
    assert.equal(entries[0].indexCode, '01');
    assert.equal(entries[0].canPurchaseSet, true);
    assert.equal(entries[0].pricing.basePrice, 899);
    assert.equal(entries[0].pricing.hasBundleSavings, true);

    assert.equal(entries[1].indexCode, '02');
    assert.equal(entries[1].canPurchaseSet, true);

    // Portrait Gallery & Landscape Editions are non-purchasable curated pairings
    assert.equal(entries[2].indexCode, '03');
    assert.equal(entries[2].collection.slug, 'portrait-gallery');
    assert.equal(entries[2].canPurchaseSet, false);
    assert.equal(entries[2].pricing.hasBundleSavings, false);
    assert.equal(entries[2].classificationLabel, 'Curated Pairing · 2 Frames');

    assert.equal(entries[3].indexCode, '04');
    assert.equal(entries[3].collection.slug, 'landscape-editions');
    assert.equal(entries[3].canPurchaseSet, false);
  });

  it('builds accurate dynamic intro summary for mixed vs non-purchasable catalogues', () => {
    const mixed = buildCollectionsIntroSummary(buildCollectionIndexEntries(COLLECTIONS, PRODUCTS));
    assert.equal(mixed.hasPurchasableSet, true);
    assert.equal(mixed.pricingHighlight, 'Sets from ৳899');

    const nonPurchasableCols = COLLECTIONS.filter((c) => !c.isPurchasable);
    const curatedOnly = buildCollectionsIntroSummary(
      buildCollectionIndexEntries(nonPurchasableCols, PRODUCTS)
    );
    assert.equal(curatedOnly.hasPurchasableSet, false);
    assert.equal(curatedOnly.pricingHighlight, 'Frames from ৳499 · Save ৳99 per extra frame');
  });

  it('cycles spread layout variants across editorial index positions', () => {
    assert.equal(getCollectionSpreadVariant(0), 'sage-lead');
    assert.equal(getCollectionSpreadVariant(1), 'linen-reversed');
    assert.equal(getCollectionSpreadVariant(2), 'paper-asymmetric');
    assert.equal(getCollectionSpreadVariant(3), 'sage-reversed');
    assert.equal(getCollectionSpreadVariant(4), 'sage-lead');
  });

  it('derives accurate spec summaries strictly from matched products', () => {
    const blackDuo = [PRODUCTS[0], PRODUCTS[1]]; // black portrait + black landscape
    assert.equal(
      formatCollectionSpecs(2, blackDuo),
      '2 × A4 · Matte Black · Portrait & Landscape'
    );

    const portraitMix = [PRODUCTS[0], PRODUCTS[2]]; // black portrait + white portrait
    assert.equal(
      formatCollectionSpecs(2, portraitMix),
      '2 × A4 · Matte Black & Studio White · Portrait'
    );

    assert.equal(formatCollectionSpecs(2, []), '2 × A4');
    assert.equal(formatCollectionSpecs(0, []), 'Curated Suite');
  });

  it('selects balanced portrait + landscape real frames for the intro gallery pairing', () => {
    const picked = selectIntroGalleryFrames(COLLECTIONS, PRODUCTS, 2);
    assert.equal(picked.length, 2);
    assert.notEqual(picked[0].orientation, picked[1].orientation);
    assert.equal(selectIntroGalleryFrames([], PRODUCTS, 2).length, 0);
  });
});

describe('CollectionsPage Editorial Index Rendering', () => {
  it('renders purchasable sets with Purchase Set and omits set purchase controls for non-purchasable collections', () => {
    const html = renderToString(
      React.createElement(
        RouterProvider,
        null,
        React.createElement(
          CartProvider,
          null,
          React.createElement(CollectionsPage, { collections: COLLECTIONS, loading: false })
        )
      )
    );

    // Editorial intro headline & archive markers
    assert.ok(html.includes('Frames made to'));
    assert.ok(html.includes('belong together.'));
    assert.ok(html.includes('THE FRAME INDEX'));

    // Collection 01..04 rendered in configured order
    assert.ok(html.includes('collection-feature-black-collection'));
    assert.ok(html.includes('collection-feature-white-collection'));
    assert.ok(html.includes('collection-feature-portrait-gallery'));
    assert.ok(html.includes('collection-feature-landscape-editions'));

    // Exactly 2 Purchase Set buttons (Black Collection + White Collection)
    const purchaseButtons = html.match(/Purchase Set/g) || [];
    assert.equal(purchaseButtons.length, 2);

    // Exactly 4 Explore Collection links
    const exploreLinks = html.match(/Explore Collection/g) || [];
    assert.equal(exploreLinks.length, 4);

    // Non-purchasable collections clearly guide to individual frames instead of fake bundle pricing
    assert.ok(html.includes('Curated Pairing · 2 Frames'));
    assert.ok(html.includes('2 Individual Frames'));
  });

  it('omits Sets from ৳899 and Purchase Set when all collections are curated pairings only', () => {
    const curatedOnly = COLLECTIONS.filter((c) => !c.isPurchasable);
    const html = renderToString(
      React.createElement(
        RouterProvider,
        null,
        React.createElement(
          CartProvider,
          null,
          React.createElement(CollectionsPage, { collections: curatedOnly, loading: false })
        )
      )
    );

    assert.equal(html.includes('Purchase Set'), false);
    assert.equal(html.includes('Sets from ৳899'), false);
    assert.ok(html.includes('Frames from ৳499'));
  });

  it('preserves empty state and omits purchase buttons when collections are empty', () => {
    const html = renderToString(
      React.createElement(
        RouterProvider,
        null,
        React.createElement(
          CartProvider,
          null,
          React.createElement(CollectionsPage, { collections: [], loading: false })
        )
      )
    );

    assert.ok(html.includes('collections-page-empty-state'));
    assert.ok(html.includes('No Collections Available Yet'));
    assert.equal(html.includes('Purchase Set'), false);
  });
});
