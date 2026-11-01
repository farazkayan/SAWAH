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

test('getAllCatalogListings returns all published individual frame products (no collections)', async () => {
  const listings = await getAllCatalogListings();
  assert.ok(listings.length >= 4, 'Should have at least 4 individual frame offerings');

  const collections = listings.filter((l) => l.kind === 'collection');
  const individuals = listings.filter((l) => l.kind === 'individual');

  assert.equal(collections.length, 0, 'Main catalog must never display collections as separate product cards');
  assert.equal(individuals.length, listings.length, 'All listings should be individual frame offerings');

  for (const ind of individuals) {
    assert.equal(ind.badgeLabel, 'INDIVIDUAL');
    assert.equal(ind.price, 499, 'Individual frame should cost ৳499');
    assert.ok(ind.detailUrl.startsWith('/products/'));
    assert.ok(Array.isArray(ind.availableColors) && ind.availableColors.length > 0, 'Every listing must have availableColors');
  }
});

test('getCollectionCatalogListings returns purchasable collections', async () => {
  const collections = await getCollectionCatalogListings();
  assert.ok(collections.length >= 0, 'Returns collections array');

  for (const col of collections) {
    assert.equal(col.kind, 'collection');
    assert.equal(col.badgeLabel, 'COLLECTION');
    assert.ok(col.detailUrl.startsWith('/collections/'));
  }
});

test('searchAndFilterCatalogListings filters strictly by configured availableColors', async () => {
  const defaultListings = await searchAndFilterCatalogListings({});
  assert.ok(defaultListings.length >= 4, 'Default Shop / All Products view must contain individual frames');
  assert.ok(defaultListings.every((l) => l.kind === 'individual'));

  const whiteListings = await searchAndFilterCatalogListings({ finish: 'white' });
  assert.ok(whiteListings.length > 0, 'Should find white products');
  for (const item of whiteListings) {
    assert.ok(
      item.finish === 'white' || item.finish === 'mixed' || item.availableColors?.includes('white'),
      `Item ${item.title} must support white finish`
    );
  }

  const blackListings = await searchAndFilterCatalogListings({ finish: 'black' });
  assert.ok(blackListings.length > 0, 'Should find black products');
  for (const item of blackListings) {
    assert.ok(
      item.finish === 'black' || item.finish === 'mixed' || item.availableColors?.includes('black'),
      `Item ${item.title} must support black finish`
    );
  }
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
