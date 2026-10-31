import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAllCatalogListings,
  getCollectionCatalogListings,
  getCollectionPricing,
  getCollections,
  getCollectionBySlug,
  getProductsByCollection,
  searchAndFilterCatalogListings,
} from './product-service';
import { calculateCartFrameCount, calculateFramePricing } from '../utils/pricing';
import { CartItem } from '../types';

test('getAllCatalogListings returns all published individual frame products (4 frames, no collections)', async () => {
  const listings = await getAllCatalogListings();
  assert.equal(listings.length, 4, 'Should have exactly 4 individual frame offerings in the main catalog');

  const collections = listings.filter((l) => l.kind === 'collection');
  const individuals = listings.filter((l) => l.kind === 'individual');

  assert.equal(collections.length, 0, 'Main catalog must never display collections as separate product cards');
  assert.equal(individuals.length, 4, 'Should have all 4 individual frame offerings');

  for (const ind of individuals) {
    assert.equal(ind.badgeLabel, 'INDIVIDUAL');
    assert.equal(ind.price, 499, 'Individual frame should cost ৳499');
    assert.ok(ind.detailUrl.startsWith('/products/'));
  }
});

test('getCollectionCatalogListings returns the 2 purchasable diptych collections', async () => {
  const collections = await getCollectionCatalogListings();
  assert.equal(collections.length, 2, 'Should have 2 purchasable collection bundle offerings (The Black Collection, The White Collection)');

  for (const col of collections) {
    assert.equal(col.kind, 'collection');
    assert.equal(col.badgeLabel, 'COLLECTION');
    assert.equal(col.price, 899, '2-frame collection should cost ৳899');
    assert.equal(col.savingsAmount, 99, '2-frame collection should save ৳99');
    assert.ok(col.detailUrl.startsWith('/collections/'));
  }
});

test('searchAndFilterCatalogListings returns individual frames by default and filters by itemKind correctly', async () => {
  const defaultListings = await searchAndFilterCatalogListings({});
  assert.equal(defaultListings.length, 4, 'Default Shop / All Products view must contain exactly the 4 individual frames');
  assert.ok(defaultListings.every((l) => l.kind === 'individual'));

  const onlyCollections = await searchAndFilterCatalogListings({ itemKind: 'collection' });
  assert.equal(onlyCollections.length, 2, 'Should filter to the 2 purchasable collections when requested');
  assert.ok(onlyCollections.every((l) => l.kind === 'collection'));

  const onlyIndividuals = await searchAndFilterCatalogListings({ itemKind: 'individual' });
  assert.equal(onlyIndividuals.length, 4, 'Should filter to the 4 individual frame offerings');
  assert.ok(onlyIndividuals.every((l) => l.kind === 'individual'));
});

test('cart frame counting and pricing handles collection items correctly', () => {
  // A cart containing 1 complete collection (2 frames)
  const collectionCartItem: CartItem = {
    id: 'col-black-collection',
    productId: 'col-black-collection',
    variantId: 'v-black-collection',
    name: 'The Black Collection',
    sizeName: 'Complete Set · 2 Frames',
    dimensions: '2 × A4 (210 × 297 mm)',
    price: 899,
    quantity: 1,
    imagePath: '/images/collections/collection-black.webp',
    frameTone: 'black',
    isCollection: true,
    frameCount: 2,
  };

  const totalFrames = calculateCartFrameCount([collectionCartItem]);
  assert.equal(totalFrames, 2, '1 collection of 2 frames should count as 2 physical frames');

  const pricing = calculateFramePricing([collectionCartItem]);
  assert.equal(pricing.totalFrames, 2);
  assert.equal(pricing.subtotal, 899);
  assert.equal(pricing.savings, 99);

  // When an individual frame is also added (total 3 frames)
  const individualCartItem: CartItem = {
    id: 'a4-white-portrait-mat',
    productId: 'a4-white-portrait',
    variantId: 'v-white-portrait',
    name: 'A4 White Frame · Portrait',
    sizeName: 'A4 Portrait',
    dimensions: '210 × 297 mm',
    price: 499,
    quantity: 1,
    imagePath: '/images/products/a4-white-portrait.webp',
    frameTone: 'white',
  };

  const combinedItems = [collectionCartItem, individualCartItem];
  const combinedFrames = calculateCartFrameCount(combinedItems);
  assert.equal(combinedFrames, 3, '2 frames + 1 frame should count as 3 physical frames');

  const combinedPricing = calculateFramePricing(combinedItems);
  assert.equal(combinedPricing.totalFrames, 3);
  assert.equal(combinedPricing.subtotal, 1299); // 499 + 400 + 400
  assert.equal(combinedPricing.savings, 198); // 99 + 99
});
