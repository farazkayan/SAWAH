import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateComposeYaml,
  SUPPORTED_FORMAT_VERSION,
  generateSlug,
  normalizeFrameFinish,
  normalizeOrientation,
} from '../admin-dashboard/src/lib/yaml-importer/validator.ts';
import { AdminCollection } from '../admin-dashboard/src/lib/catalog.ts';

const mockCollections: AdminCollection[] = [
  {
    id: 'col-001',
    slug: 'the-black-collection',
    title: 'The Black Collection',
    tagline: 'Matte charcoal black frames',
    description: 'Two A4 frames in matte black.',
    lead_story: null,
    curatorial_note: null,
    cover_image_key: null,
    status: 'published',
    featured: true,
    is_purchasable: true,
    sort_order: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 'col-002',
    slug: 'the-white-collection',
    title: 'The White Collection',
    tagline: 'Studio satin white frames',
    description: 'Two A4 frames in studio white.',
    lead_story: null,
    curatorial_note: null,
    cover_image_key: null,
    status: 'published',
    featured: true,
    is_purchasable: true,
    sort_order: 2,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

describe('SAWAH Product Compose Importer Verification', () => {

  it('1. Imports a single valid product configuration', () => {
    const yaml = `
format: sawah-products/v1
products:
  - name: "Classic White Frame · Landscape"
    description: "Contemporary minimalist white picture frame."
    price: 499
    currency: "BDT"
    colour: "White"
    orientation: "landscape"
    dimensions:
      width: 297
      height: 210
      unit: "mm"
    collection: "The White Collection"
    category: "Frames"
    tags:
      - minimal
      - contemporary
`;
    const result = validateComposeYaml(yaml, mockCollections);
    assert.strictEqual(result.isValid, true);
    assert.strictEqual(result.totalProducts, 1);
    assert.strictEqual(result.validProductsCount, 1);
    assert.strictEqual(result.errorCount, 0);

    const product = result.products[0];
    assert.strictEqual(product.name, 'Classic White Frame · Landscape');
    assert.strictEqual(product.slug, 'classic-white-frame-landscape');
    assert.strictEqual(product.base_price, 499);
    assert.strictEqual(product.finish, 'white');
    assert.strictEqual(product.orientation, 'landscape');
    assert.strictEqual(product.dimensions, '297 × 210 mm');
    assert.deepStrictEqual(product.collection_ids, ['col-002']);
    assert.deepStrictEqual(product.tags, ['minimal', 'contemporary']);
  });

  it('2. Imports multiple products with defaults inheritance', () => {
    const yaml = `
format: sawah-products/v1
defaults:
  price: 499
  currency: "BDT"
  category: "Frames"
  status: "draft"
products:
  - name: "Black Diptych Left"
    colour: "Black"
    orientation: "portrait"
    dimensions: "210 × 297 mm"
    collection: "The Black Collection"
  - name: "Black Diptych Right"
    colour: "Black"
    orientation: "landscape"
    dimensions: "297 × 210 mm"
    collection: "The Black Collection"
`;
    const result = validateComposeYaml(yaml, mockCollections);
    assert.strictEqual(result.isValid, true);
    assert.strictEqual(result.totalProducts, 2);
    assert.strictEqual(result.validProductsCount, 2);
    assert.strictEqual(result.products[0].base_price, 499);
    assert.strictEqual(result.products[1].base_price, 499);
    assert.strictEqual(result.products[0].finish, 'black');
    assert.strictEqual(result.products[1].finish, 'black');
    assert.strictEqual(result.products[0].orientation, 'portrait');
    assert.strictEqual(result.products[1].orientation, 'landscape');
  });

  it('3. Flags missing required properties (name, format)', () => {
    const missingFormatYaml = `
products:
  - name: "Frame without format"
`;
    const resFormat = validateComposeYaml(missingFormatYaml, mockCollections);
    assert.strictEqual(resFormat.isValid, false);
    assert.ok(resFormat.generalIssues.some((i) => i.path === 'format'));

    const missingNameYaml = `
format: sawah-products/v1
products:
  - price: 499
    colour: "Black"
`;
    const resName = validateComposeYaml(missingNameYaml, mockCollections);
    assert.strictEqual(resName.isValid, false);
    assert.ok(resName.products[0].issues.some((i) => i.path.includes('.name')));
  });

  it('4. Handles invalid YAML syntax safely without throwing unhandled exceptions', () => {
    const invalidSyntaxYaml = `
format: sawah-products/v1
products:
  - name: "Broken Frame
    invalid: [unclosed list
`;
    const res = validateComposeYaml(invalidSyntaxYaml, mockCollections);
    assert.strictEqual(res.isValid, false);
    assert.strictEqual(res.errorCount >= 1, true);
    assert.ok(res.generalIssues.some((i) => i.path === 'syntax'));
  });

  it('5. Validates price and dimensions constraints', () => {
    const invalidValuesYaml = `
format: sawah-products/v1
products:
  - name: "Bad Values Frame"
    price: -250
    dimensions:
      width: -10
      height: 0
`;
    const res = validateComposeYaml(invalidValuesYaml, mockCollections);
    assert.strictEqual(res.isValid, false);
    const issues = res.products[0].issues;
    assert.ok(issues.some((i) => i.path.includes('.price') && i.severity === 'error'));
    assert.ok(issues.some((i) => i.path.includes('.dimensions') && i.severity === 'error'));
  });

  it('6. Resolves known collections and warns for unknown ones', () => {
    const yaml = `
format: sawah-products/v1
products:
  - name: "Frame With Unknown Collection"
    collection: "Fictional Minimalist Set"
`;
    const res = validateComposeYaml(yaml, mockCollections);
    const issues = res.products[0].issues;
    assert.ok(issues.some((i) => i.path.includes('.collection') && i.severity === 'warning'));
  });

  it('7. Enforces SAWAH allowed colours (Black and White only)', () => {
    const invalidColourYaml = `
format: sawah-products/v1
products:
  - name: "Gold Leaf Frame"
    colour: "Gold"
`;
    const res = validateComposeYaml(invalidColourYaml, mockCollections);
    assert.strictEqual(res.isValid, false);
    assert.ok(res.products[0].issues.some((i) => i.path.includes('.colour') && i.severity === 'error'));
  });

  it('8. Detects duplicate products within the YAML import', () => {
    const duplicateYaml = `
format: sawah-products/v1
products:
  - name: "Classic A4 Frame"
    slug: "classic-a4-frame"
  - name: "Classic A4 Frame"
    slug: "classic-a4-frame"
`;
    const res = validateComposeYaml(duplicateYaml, mockCollections);
    assert.strictEqual(res.isValid, false);
    assert.ok(res.products[1].issues.some((i) => i.path.includes('.slug') && i.severity === 'error'));
  });

  it('9. Re-validates cleanly after correcting YAML', () => {
    let yaml = `
format: sawah-products/v1
products:
  - name: "Fixable Frame"
    colour: "Neon Green"
`;
    let res = validateComposeYaml(yaml, mockCollections);
    assert.strictEqual(res.isValid, false);

    // Correct the colour
    yaml = `
format: sawah-products/v1
products:
  - name: "Fixable Frame"
    colour: "Matte Black"
`;
    res = validateComposeYaml(yaml, mockCollections);
    assert.strictEqual(res.isValid, true);
    assert.strictEqual(res.products[0].finish, 'black');
  });

  it('10. Enforces image exclusion rule and issues warnings if images are declared', () => {
    const yamlWithImages = `
format: sawah-products/v1
products:
  - name: "Frame With Attempted Image"
    colour: "White"
    image: "https://example.com/photo.jpg"
`;
    const res = validateComposeYaml(yamlWithImages, mockCollections);
    // Should still parse product metadata but issue clear warning regarding manual image workflow
    assert.strictEqual(res.products.length, 1);
    assert.ok(res.products[0].issues.some((i) => i.path.includes('.image') && i.severity === 'warning'));
  });

  it('11. Preserves single-finish colour rule without introducing multi-color variants', () => {
    const finishNormBlack = normalizeFrameFinish('Matte Black');
    assert.strictEqual(finishNormBlack.finish, 'black');
    assert.strictEqual(finishNormBlack.error, undefined);

    const finishNormWhite = normalizeFrameFinish('Studio White');
    assert.strictEqual(finishNormWhite.finish, 'white');
    assert.strictEqual(finishNormWhite.error, undefined);

    const finishNormInvalid = normalizeFrameFinish('Silver Metallic');
    assert.ok(finishNormInvalid.error !== undefined);
  });
});
