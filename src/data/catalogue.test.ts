import test from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS } from './products';
import { COLLECTIONS } from './collections';
import { getProductsByCollection, getCollections, getProductBySlug } from '../services/product-service';

test('catalogue contains exactly the 4 permitted A4 configurations', () => {
  assert.equal(PRODUCTS.length, 4, 'Should contain exactly 4 product configurations');

  const configs = PRODUCTS.map((p) => `${p.finish}-${p.orientation}`);
  assert.ok(configs.includes('black-portrait'), 'Must include Black Portrait');
  assert.ok(configs.includes('black-landscape'), 'Must include Black Landscape');
  assert.ok(configs.includes('white-portrait'), 'Must include White Portrait');
  assert.ok(configs.includes('white-landscape'), 'Must include White Landscape');
});

test('every product is strictly priced at 499 BDT base price and has A4 dimensions', () => {
  for (const product of PRODUCTS) {
    assert.equal(product.basePrice, 499, `${product.id} price must be 499 BDT`);
    assert.ok(
      product.dimensions.includes('210') && product.dimensions.includes('297'),
      `${product.id} must be standard A4 dimensions (210 × 297 mm or 297 × 210 mm)`
    );
    assert.ok(
      product.finish === 'black' || product.finish === 'white',
      `${product.id} finish must be black or white`
    );
    assert.ok(
      product.orientation === 'portrait' || product.orientation === 'landscape',
      `${product.id} orientation must be portrait or landscape`
    );
    assert.equal(product.availableVariants.length, 1);
    assert.equal(product.availableVariants[0].price, 499);
  }
});

test('collections properly resolve matching products with zero empty states', async () => {
  const collections = await getCollections();
  assert.equal(collections.length, 4, 'Should have 4 collections');

  for (const col of collections) {
    const products = await getProductsByCollection(col.id);
    assert.ok(products.length >= 2, `Collection ${col.title} (${col.id}) should have at least 2 matching frames`);
  }
});

test('getProductBySlug resolves each configuration slug', async () => {
  const p1 = await getProductBySlug('a4-black-portrait');
  const p2 = await getProductBySlug('a4-black-landscape');
  const p3 = await getProductBySlug('a4-white-portrait');
  const p4 = await getProductBySlug('a4-white-landscape');

  assert.ok(p1 && p1.finish === 'black' && p1.orientation === 'portrait');
  assert.ok(p2 && p2.finish === 'black' && p2.orientation === 'landscape');
  assert.ok(p3 && p3.finish === 'white' && p3.orientation === 'portrait');
  assert.ok(p4 && p4.finish === 'white' && p4.orientation === 'landscape');
});
