import * as YAML from 'yaml';
import { AdminCollection, FrameFinish, FrameOrientation, CatalogStatus } from '../catalog';
import {
  ComposeValidationResult,
  StagedProduct,
  ValidationIssue,
  ValidationSeverity,
} from './types';

export const SUPPORTED_FORMAT_VERSION = 'sawah-products/v1';

export const ALLOWED_FRAME_FINISHES = ['black', 'white'] as const;
export const ALLOWED_ORIENTATIONS = ['portrait', 'landscape'] as const;
export const ALLOWED_CATALOG_STATUSES = ['draft', 'published', 'archived'] as const;
export const STANDARD_CATEGORIES = ['Frames', 'Picture Frames', 'Contemporary Frames', 'Wall Art', 'Diptych Sets'] as const;

export const EXAMPLE_YAML_SINGLE = `format: sawah-products/v1

products:
  - name: "Classic White Frame · Landscape"
    tagline: "Minimal architectural profile · 297 × 210 mm"
    description: "Handcrafted contemporary A4 frame in quiet studio satin white with shatterproof acrylic front protection. Handcrafted and assembled with care in Dhaka."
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
    featured: true
    tags:
      - minimal
      - contemporary
      - studio-white
`;

export const EXAMPLE_YAML_MULTI = `format: sawah-products/v1

defaults:
  price: 499
  currency: "BDT"
  category: "Frames"
  status: "draft"
  profile_depth: "24mm"
  profile_width: "20mm"
  glazing: "Shatterproof Acrylic Front Protection"
  weight_estimate: "1.1 kg"

products:
  - name: "Contemporary Charcoal Frame · Portrait"
    tagline: "Contemporary architectural profile · 210 × 297 mm"
    description: "Handcrafted contemporary profile with velvety matte charcoal black finish and shatterproof acrylic front protection. Handcrafted and assembled with care in Dhaka."
    colour: "Black"
    orientation: "portrait"
    dimensions: "210 × 297 mm"
    collection: "The Black Collection"
    featured: true
    sort_order: 1
    tags:
      - matte-black
      - portrait
      - architectural

  - name: "Contemporary Charcoal Frame · Landscape"
    tagline: "Contemporary architectural profile · 297 × 210 mm"
    description: "Handcrafted contemporary profile proportioned specifically for horizontal prints and photography. Handcrafted and assembled with care in Dhaka."
    colour: "Black"
    orientation: "landscape"
    dimensions: "297 × 210 mm"
    collection: "The Black Collection"
    featured: true
    sort_order: 2
    tags:
      - matte-black
      - landscape
      - architectural

  - name: "Studio Satin White Frame · Portrait"
    tagline: "Light-reflecting studio profile · 210 × 297 mm"
    description: "Handcrafted airy A4 portrait frame in quiet studio white designed to soften visual boundaries. Handcrafted and assembled with care in Dhaka."
    colour: "White"
    orientation: "portrait"
    dimensions: "210 × 297 mm"
    collection: "The White Collection"
    featured: false
    sort_order: 3
    tags:
      - studio-white
      - portrait
`;

export const EXAMPLE_YAML_SPEC_FULL = `format: sawah-products/v1

defaults:
  currency: "BDT"
  status: "draft"

products:
  - name: "Gallery Exhibition Frame · Portrait"
    slug: "gallery-exhibition-portrait"
    tagline: "Precision architectural profile · 210 × 297 mm"
    description: "Handcrafted contemporary frame with shatterproof acrylic front protection and wall-hanging hook. Handcrafted and assembled with care in Dhaka."
    price: 499
    colour: "Black"
    orientation: "portrait"
    dimensions:
      width: 210
      height: 297
      unit: "mm"
    collection: "The Black Collection"
    category: "Frames"
    featured: true
    sort_order: 10
    profile_depth: "24mm"
    profile_width: "20mm"
    glazing: "Shatterproof Acrylic Front Protection"
    weight_estimate: "1.1 kg"
    tags:
      - handcrafted
      - gallery
    materials:
      - "Contemporary Architectural Profile"
      - "Matte Charcoal Finish"
      - "Shatterproof Acrylic Front Protection"
      - "Wall-Hanging Hook"
`;

// Helper: Normalize Finish
export function normalizeFrameFinish(val: any): { finish?: FrameFinish; error?: string } {
  if (!val) return { finish: 'black' };
  const str = String(val).trim().toLowerCase();
  if (str === 'black' || str === 'matte black' || str === 'charcoal' || str === 'matte charcoal') {
    return { finish: 'black' };
  }
  if (str === 'white' || str === 'studio white' || str === 'satin white' || str === 'satin') {
    return { finish: 'white' };
  }
  return {
    error: `Unsupported frame colour '${val}'. Allowed colours are 'Black' (Matte Charcoal) and 'White' (Studio White).`,
  };
}

// Helper: Normalize Orientation
export function normalizeOrientation(val: any, inferred?: FrameOrientation): { orientation?: FrameOrientation; error?: string } {
  if (!val) return { orientation: inferred || 'portrait' };
  const str = String(val).trim().toLowerCase();
  if (str === 'portrait' || str === 'vertical') return { orientation: 'portrait' };
  if (str === 'landscape' || str === 'horizontal') return { orientation: 'landscape' };
  return {
    error: `Unsupported orientation '${val}'. Allowed values are 'portrait' and 'landscape'.`,
  };
}

// Helper: Slug generator
export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Known top-level keys
const KNOWN_ROOT_KEYS = new Set(['format', 'products', 'product', 'default_currency', 'defaults']);

// Known product keys
const KNOWN_PRODUCT_KEYS = new Set([
  'name',
  'title',
  'slug',
  'tagline',
  'description',
  'price',
  'base_price',
  'currency',
  'colour',
  'color',
  'finish',
  'orientation',
  'dimensions',
  'dimension',
  'collection',
  'collections',
  'category',
  'status',
  'featured',
  'sort_order',
  'sortorder',
  'priority',
  'profile_depth',
  'profiledepth',
  'profile_width',
  'profilewidth',
  'glazing',
  'weight_estimate',
  'weightestimate',
  'tags',
  'materials',
  'attributes',
  'specs',
  'timber_origin',
  'timberorigin',
  'hanging_system',
  'hangingsystem',
]);

/**
 * Validates and parses a raw YAML string against the SAWAH Product Compose schema.
 */
export function validateComposeYaml(
  yamlContent: string,
  availableCollections: AdminCollection[] = []
): ComposeValidationResult {
  const generalIssues: ValidationIssue[] = [];
  const stagedProducts: StagedProduct[] = [];

  const trimmed = yamlContent.trim();
  if (!trimmed) {
    return {
      isValid: false,
      formatVersion: '',
      totalProducts: 0,
      validProductsCount: 0,
      errorCount: 1,
      warningCount: 0,
      generalIssues: [
        {
          severity: 'error',
          path: 'root',
          message: 'The YAML configuration is empty. Please paste a valid Compose specification.',
        },
      ],
      products: [],
      rawYaml: yamlContent,
    };
  }

  // Step 1: Parse YAML syntax
  let doc: any;
  try {
    doc = YAML.parse(yamlContent);
  } catch (err: any) {
    return {
      isValid: false,
      formatVersion: '',
      totalProducts: 0,
      validProductsCount: 0,
      errorCount: 1,
      warningCount: 0,
      generalIssues: [
        {
          severity: 'error',
          path: 'syntax',
          message: `YAML Syntax Error: ${err.message || 'Malformed YAML structure'}`,
        },
      ],
      products: [],
      rawYaml: yamlContent,
    };
  }

  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    return {
      isValid: false,
      formatVersion: '',
      totalProducts: 0,
      validProductsCount: 0,
      errorCount: 1,
      warningCount: 0,
      generalIssues: [
        {
          severity: 'error',
          path: 'root',
          message: 'Expected a top-level YAML map with "format" and "products" keys.',
        },
      ],
      products: [],
      rawYaml: yamlContent,
    };
  }

  // Step 2: Validate root keys and format
  for (const key of Object.keys(doc)) {
    if (!KNOWN_ROOT_KEYS.has(key)) {
      generalIssues.push({
        severity: 'warning',
        path: `root.${key}`,
        message: `Unknown top-level property '${key}'. Expected format, products, default_currency, or defaults.`,
      });
    }
  }

  const format = doc.format;
  if (!format) {
    generalIssues.push({
      severity: 'error',
      path: 'format',
      message: `Missing 'format' identifier. Expected 'format: ${SUPPORTED_FORMAT_VERSION}'.`,
    });
  } else if (format !== SUPPORTED_FORMAT_VERSION) {
    generalIssues.push({
      severity: 'error',
      path: 'format',
      message: `Unsupported format version '${format}'. Expected '${SUPPORTED_FORMAT_VERSION}'.`,
    });
  }

  // Check products field
  let rawProductsList: any[] = [];
  if (doc.products) {
    if (Array.isArray(doc.products)) {
      rawProductsList = doc.products;
    } else {
      generalIssues.push({
        severity: 'error',
        path: 'products',
        message: `'products' must be a list/array of product definitions.`,
      });
    }
  } else if (doc.product) {
    if (Array.isArray(doc.product)) {
      rawProductsList = doc.product;
    } else if (typeof doc.product === 'object' && doc.product !== null) {
      rawProductsList = [doc.product];
    }
  } else {
    generalIssues.push({
      severity: 'error',
      path: 'products',
      message: `Missing 'products' list. Define at least one product under 'products:'.`,
    });
  }

  if (rawProductsList.length === 0 && generalIssues.filter((i) => i.severity === 'error').length === 0) {
    generalIssues.push({
      severity: 'error',
      path: 'products',
      message: `'products' list contains no items. Add at least one product definition.`,
    });
  }

  const defaults = typeof doc.defaults === 'object' && doc.defaults !== null ? doc.defaults : {};
  const globalCurrency = String(doc.default_currency || defaults.currency || 'BDT').toUpperCase();

  // Track duplicate names and slugs
  const seenSlugs = new Map<string, number>(); // slug -> index
  const seenNames = new Map<string, number>(); // lowercase name -> index

  // Step 3: Validate individual product items
  rawProductsList.forEach((rawItem: any, idx: number) => {
    const itemPath = `products[${idx}]`;
    const issues: ValidationIssue[] = [];

    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
      issues.push({
        severity: 'error',
        path: itemPath,
        message: `Expected a map/object representing product #${idx + 1}.`,
      });
      stagedProducts.push({
        id: `staged-${idx}-${Date.now()}`,
        rawYamlIndex: idx,
        name: `Product #${idx + 1}`,
        slug: `product-${idx + 1}`,
        tagline: '',
        description: '',
        base_price: 499,
        currency: globalCurrency,
        status: 'draft',
        finish: 'black',
        orientation: 'portrait',
        dimensions: '210 × 297 mm',
        profile_depth: '24mm',
        profile_width: '20mm',
        glazing: 'Clear Optical Acrylic Glazing',
        weight_estimate: '1.1 kg',
        featured: false,
        sort_order: idx + 1,
        category: 'Frames',
        tags: [],
        materials: [],
        collection_ids: [],
        collection_names: [],
        attributes: {},
        issues,
        isValid: false,
        hasWarnings: false,
      });
      return;
    }

    // Merge with defaults
    const merged = { ...defaults, ...rawItem };

    // Check unknown product keys
    for (const key of Object.keys(rawItem)) {
      const lower = key.toLowerCase();
      if (lower === 'image' || lower === 'images' || lower === 'image_url' || lower === 'photo' || lower === 'photos') {
        issues.push({
          severity: 'warning',
          path: `${itemPath}.${key}`,
          message: `Images are deliberately excluded from Compose import. High-resolution photographs must be added manually in the product editor using the WebP pipeline.`,
        });
      } else if (!KNOWN_PRODUCT_KEYS.has(lower)) {
        issues.push({
          severity: 'warning',
          path: `${itemPath}.${key}`,
          message: `Unknown property '${key}'. It will be saved into custom attributes.`,
        });
      }
    }

    // 1. Name validation
    const rawName = merged.name || merged.title;
    let name = '';
    if (!rawName || typeof rawName !== 'string' || !rawName.trim()) {
      issues.push({
        severity: 'error',
        path: `${itemPath}.name`,
        message: `'name' is required for product #${idx + 1}.`,
      });
      name = `Untitled Product #${idx + 1}`;
    } else {
      name = rawName.trim();
      const normName = name.toLowerCase();
      if (seenNames.has(normName)) {
        issues.push({
          severity: 'warning',
          path: `${itemPath}.name`,
          message: `Duplicate product name '${name}' found (matches product #${seenNames.get(normName)! + 1}).`,
        });
      } else {
        seenNames.set(normName, idx);
      }
    }

    // 2. Slug validation
    let slug = '';
    if (merged.slug && typeof merged.slug === 'string' && merged.slug.trim()) {
      slug = generateSlug(merged.slug.trim());
      if (merged.slug.trim() !== slug) {
        issues.push({
          severity: 'warning',
          path: `${itemPath}.slug`,
          message: `Slug '${merged.slug}' normalized to '${slug}'.`,
        });
      }
    } else {
      slug = generateSlug(name) || `frame-${idx + 1}`;
    }

    if (seenSlugs.has(slug)) {
      issues.push({
        severity: 'error',
        path: `${itemPath}.slug`,
        message: `Duplicate product slug '${slug}' found in import (matches product #${seenSlugs.get(slug)! + 1}). Slugs must be unique.`,
      });
    } else {
      seenSlugs.set(slug, idx);
    }

    // 3. Price validation
    let price = 499;
    const rawPrice = merged.price !== undefined ? merged.price : merged.base_price;
    if (rawPrice !== undefined) {
      if (typeof rawPrice === 'number') {
        if (isNaN(rawPrice) || rawPrice < 0) {
          issues.push({
            severity: 'error',
            path: `${itemPath}.price`,
            message: `Expected a valid non-negative number for price. Found: ${rawPrice}.`,
          });
        } else {
          price = Math.floor(rawPrice);
        }
      } else if (typeof rawPrice === 'string') {
        const cleaned = rawPrice.replace(/[^0-9.]/g, '');
        const parsed = parseFloat(cleaned);
        if (isNaN(parsed) || parsed < 0) {
          issues.push({
            severity: 'error',
            path: `${itemPath}.price`,
            message: `Expected a valid non-negative number for price. Found string: "${rawPrice}".`,
          });
        } else {
          price = Math.floor(parsed);
        }
      } else {
        issues.push({
          severity: 'error',
          path: `${itemPath}.price`,
          message: `Expected a valid non-negative number for price.`,
        });
      }
    }

    // 4. Currency
    const currency = String(merged.currency || globalCurrency || 'BDT').toUpperCase();
    if (currency !== 'BDT' && currency !== 'TK' && currency !== '৳') {
      issues.push({
        severity: 'warning',
        path: `${itemPath}.currency`,
        message: `Non-standard currency '${currency}'. SAWAH catalogue operates in BDT (৳).`,
      });
    }

    // 5. Dimensions and Orientation
    let dimensionsStr = '210 × 297 mm';
    let inferredOrientation: FrameOrientation | undefined = undefined;

    const rawDim = merged.dimensions || merged.dimension;
    if (rawDim) {
      if (typeof rawDim === 'string') {
        dimensionsStr = rawDim.trim();
        // Check if string contains width and height numbers to infer orientation
        const match = dimensionsStr.match(/(\d+(?:\.\d+)?)\s*[x×✕\s]\s*(\d+(?:\.\d+)?)/i);
        if (match) {
          const w = parseFloat(match[1]);
          const h = parseFloat(match[2]);
          if (w > h) inferredOrientation = 'landscape';
          else if (h > w) inferredOrientation = 'portrait';
        }
      } else if (typeof rawDim === 'object' && rawDim !== null) {
        const w = Number(rawDim.width);
        const h = Number(rawDim.height);
        const unit = String(rawDim.unit || 'mm').trim();
        if (isNaN(w) || isNaN(h) || w <= 0 || h <= 0) {
          issues.push({
            severity: 'error',
            path: `${itemPath}.dimensions`,
            message: `Dimensions width and height must be positive numbers. Received: width=${rawDim.width}, height=${rawDim.height}.`,
          });
        } else {
          dimensionsStr = `${w} × ${h} ${unit}`;
          if (w > h) inferredOrientation = 'landscape';
          else if (h > w) inferredOrientation = 'portrait';
        }
      } else {
        issues.push({
          severity: 'warning',
          path: `${itemPath}.dimensions`,
          message: `Unrecognized dimensions format. Defaulting to '210 × 297 mm'.`,
        });
      }
    }

    // 6. Finish / Colour
    const rawColour = merged.colour || merged.color || merged.finish;
    const { finish, error: finishError } = normalizeFrameFinish(rawColour);
    if (finishError) {
      issues.push({
        severity: 'error',
        path: `${itemPath}.colour`,
        message: finishError,
      });
    }

    // 7. Orientation
    const rawOrient = merged.orientation;
    const { orientation, error: orientError } = normalizeOrientation(rawOrient, inferredOrientation);
    if (orientError) {
      issues.push({
        severity: 'error',
        path: `${itemPath}.orientation`,
        message: orientError,
      });
    }

    // 8. Tagline & Description
    const tagline = String(
      merged.tagline || `${finish === 'white' ? 'Studio satin white' : 'Matte charcoal'} profile · ${dimensionsStr}`
    ).trim();
    const description = String(merged.description || '').trim();

    // 9. Status
    let status: CatalogStatus = 'draft';
    const rawStatus = String(merged.status || 'draft').trim().toLowerCase();
    if (ALLOWED_CATALOG_STATUSES.includes(rawStatus as any)) {
      status = rawStatus as CatalogStatus;
    } else {
      issues.push({
        severity: 'warning',
        path: `${itemPath}.status`,
        message: `Unknown status '${merged.status}'. Defaulting to 'draft'.`,
      });
    }

    // 10. Featured & Sort Order
    const featured = Boolean(merged.featured);
    const sort_order = parseInt(merged.sort_order ?? merged.sortorder ?? merged.priority ?? (idx + 1), 10) || 0;

    // 11. Physical specs
    const profile_depth = String(merged.profile_depth || merged.profiledepth || '24mm').trim();
    const profile_width = String(merged.profile_width || merged.profilewidth || '20mm').trim();
    const glazing = String(merged.glazing || 'Clear Optical Acrylic Glazing').trim();
    const weight_estimate = String(merged.weight_estimate || merged.weightestimate || '1.1 kg').trim();

    // 12. Category
    const category = String(merged.category || 'Frames').trim();
    if (category && !STANDARD_CATEGORIES.some((c) => c.toLowerCase() === category.toLowerCase())) {
      issues.push({
        severity: 'warning',
        path: `${itemPath}.category`,
        message: `Category '${category}' is non-standard. Standard SAWAH category is 'Frames'.`,
      });
    }

    // 13. Collection Resolution
    const resolvedCollectionIds: string[] = [];
    const resolvedCollectionNames: string[] = [];

    const rawCollections = merged.collections || merged.collection;
    if (rawCollections) {
      const colList: string[] = Array.isArray(rawCollections)
        ? rawCollections.map((c) => String(c).trim()).filter(Boolean)
        : [String(rawCollections).trim()].filter(Boolean);

      for (const colRef of colList) {
        if (!colRef) continue;
        const normRef = colRef.toLowerCase();

        // Find matches in available collections
        const matches = availableCollections.filter(
          (c) =>
            c.id === colRef ||
            c.slug.toLowerCase() === normRef ||
            c.title.toLowerCase() === normRef
        );

        if (matches.length === 1) {
          resolvedCollectionIds.push(matches[0].id);
          resolvedCollectionNames.push(matches[0].title);
        } else if (matches.length > 1) {
          issues.push({
            severity: 'error',
            path: `${itemPath}.collection`,
            message: `Ambiguous collection reference '${colRef}' matched multiple collections (${matches.map((m) => m.title).join(', ')}).`,
          });
        } else {
          // If no collections loaded yet or no match
          if (availableCollections.length > 0) {
            const availableNames = availableCollections.map((c) => `"${c.title}"`).join(', ');
            issues.push({
              severity: 'warning',
              path: `${itemPath}.collection`,
              message: `Referenced collection '${colRef}' was not found in the catalogue. Available collections: ${availableNames}.`,
            });
          } else {
            // Offline / unconfigured or initial load: record the name anyway
            resolvedCollectionNames.push(colRef);
          }
        }
      }
    }

    // 14. Tags & Materials
    const rawTags = Array.isArray(merged.tags) ? merged.tags.map((t: any) => String(t).trim()) : [];
    const rawMaterials = Array.isArray(merged.materials)
      ? merged.materials.map((m: any) => String(m).trim())
      : [
          'Contemporary Architectural Profile',
          finish === 'white' ? 'Studio Satin White Finish' : 'Matte Charcoal Finish',
          glazing,
          'Wall-Hanging Hook',
        ];

    // Build custom attributes JSON
    const attributes: Record<string, any> = {
      ...(typeof merged.attributes === 'object' && merged.attributes !== null ? merged.attributes : {}),
      category,
      tags: rawTags,
      materials: rawMaterials,
      available_colors: [finish || 'black'],
      timberOrigin: merged.timber_origin || merged.timberOrigin || 'Contemporary architectural profile. Handcrafted and assembled with care in Dhaka.',
      hangingSystem:
        merged.hanging_system ||
        merged.hangingSystem ||
        `Pre-installed wall-hanging hook for ${orientation || 'portrait'} hanging`,
    };

    const hasErrors = issues.some((i) => i.severity === 'error');
    const hasWarnings = issues.some((i) => i.severity === 'warning');

    stagedProducts.push({
      id: `staged-${idx}-${Date.now()}`,
      rawYamlIndex: idx,
      name,
      slug,
      tagline,
      description,
      base_price: price,
      currency,
      status,
      finish: finish || 'black',
      orientation: orientation || 'portrait',
      dimensions: dimensionsStr,
      profile_depth,
      profile_width,
      glazing,
      weight_estimate,
      featured,
      sort_order,
      category,
      tags: rawTags,
      materials: rawMaterials,
      collection_ids: resolvedCollectionIds,
      collection_names: resolvedCollectionNames,
      attributes,
      issues,
      isValid: !hasErrors,
      hasWarnings,
    });
  });

  const totalErrors =
    generalIssues.filter((i) => i.severity === 'error').length +
    stagedProducts.reduce((sum, p) => sum + p.issues.filter((i) => i.severity === 'error').length, 0);

  const totalWarnings =
    generalIssues.filter((i) => i.severity === 'warning').length +
    stagedProducts.reduce((sum, p) => sum + p.issues.filter((i) => i.severity === 'warning').length, 0);

  const validProductsCount = stagedProducts.filter((p) => p.isValid).length;

  return {
    isValid: totalErrors === 0 && stagedProducts.length > 0,
    formatVersion: doc.format || '',
    totalProducts: stagedProducts.length,
    validProductsCount,
    errorCount: totalErrors,
    warningCount: totalWarnings,
    generalIssues,
    products: stagedProducts,
    rawYaml: yamlContent,
  };
}
