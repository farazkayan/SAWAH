import { PRODUCTS } from '../data/products';
import { COLLECTIONS } from '../data/collections';
import { Product, Collection, FilterState, CatalogListing, CatalogFilterState } from '../types';
import { calculateFrameSubtotal, calculateBundleSavings } from '../utils/pricing';

/**
 * Service interface for retrieving product and collection data.
 * Keeps UI components isolated from the concrete data source so a backend API
 * can be plugged in later without altering component trees.
 */
export async function getProducts(): Promise<Product[]> {
  return [...PRODUCTS];
}

export async function getFeaturedProducts(): Promise<Product[]> {
  return PRODUCTS.filter((p) => p.featured);
}

export async function getProductBySlug(slug: string): Promise<Product | undefined> {
  return PRODUCTS.find((p) => p.slug === slug || p.id === slug);
}

export async function getProductsByCollection(collectionId: string): Promise<Product[]> {
  if (!collectionId || collectionId === 'all') {
    return [...PRODUCTS];
  }

  const col = COLLECTIONS.find((c) => c.id === collectionId || c.slug === collectionId);
  if (col && col.productIds && col.productIds.length > 0) {
    return PRODUCTS.filter((p) => col.productIds!.includes(p.id));
  }

  if (collectionId === 'black-collection') {
    return PRODUCTS.filter((p) => p.finish === 'black');
  }
  if (collectionId === 'white-collection') {
    return PRODUCTS.filter((p) => p.finish === 'white');
  }
  if (collectionId === 'portrait-gallery') {
    return PRODUCTS.filter((p) => p.orientation === 'portrait');
  }
  if (collectionId === 'landscape-editions') {
    return PRODUCTS.filter((p) => p.orientation === 'landscape');
  }
  return PRODUCTS.filter((p) => p.collectionId === collectionId);
}

export async function getCollections(): Promise<Collection[]> {
  return COLLECTIONS.map((col) => {
    let count = col.productIds ? col.productIds.length : 0;
    if (count === 0) {
      if (col.id === 'black-collection') {
        count = PRODUCTS.filter((p) => p.finish === 'black').length;
      } else if (col.id === 'white-collection') {
        count = PRODUCTS.filter((p) => p.finish === 'white').length;
      } else if (col.id === 'portrait-gallery') {
        count = PRODUCTS.filter((p) => p.orientation === 'portrait').length;
      } else if (col.id === 'landscape-editions') {
        count = PRODUCTS.filter((p) => p.orientation === 'landscape').length;
      } else {
        count = PRODUCTS.filter((p) => p.collectionId === col.id).length;
      }
    }

    return {
      ...col,
      productCount: count,
    };
  });
}

export async function getCollectionBySlug(slug: string): Promise<Collection | undefined> {
  const col = COLLECTIONS.find((c) => c.slug === slug || c.id === slug);
  if (!col) return undefined;

  const count = col.productIds ? col.productIds.length : (await getProductsByCollection(col.id)).length;
  return {
    ...col,
    productCount: count,
  };
}

export function getCollectionPricing(col: Collection | string): {
  basePrice: number;
  frameCount: number;
  savings: number;
} {
  const targetCol = typeof col === 'string' ? COLLECTIONS.find((c) => c.id === col || c.slug === col) : col;
  const frameCount = targetCol?.productIds ? targetCol.productIds.length : 2;
  const price = calculateFrameSubtotal(frameCount) || 899;
  const savings = calculateBundleSavings(frameCount);

  return {
    basePrice: price,
    frameCount,
    savings,
  };
}

export async function getRelatedProducts(productId: string, limit = 3): Promise<Product[]> {
  const current = PRODUCTS.find((p) => p.id === productId);
  if (!current) return PRODUCTS.slice(0, limit);

  // Return the remaining products from the 4 configurations
  return PRODUCTS.filter((p) => p.id !== productId).slice(0, limit);
}

/**
 * Builds the complete unified catalogue of everything Sawah offers:
 * 1. Individual Frame Designs (with INDIVIDUAL badge)
 * 2. Complete Purchasable Collections (with COLLECTION badge)
 */
export async function getAllCatalogListings(): Promise<CatalogListing[]> {
  const individualListings: CatalogListing[] = PRODUCTS.map((p) => ({
    id: p.id,
    slug: p.slug,
    kind: 'individual',
    title: p.name,
    subtitle: `${p.dimensions} · Shatterproof Acrylic`,
    description: p.description,
    price: p.basePrice,
    imagePath: p.imagePath,
    detailUrl: `/products/${p.slug}`,
    badgeLabel: 'INDIVIDUAL',
    finish: p.finish,
    orientation: p.orientation,
    dimensions: p.dimensions,
    frameCount: 1,
  }));

  const collections = await getCollections();
  const collectionListings: CatalogListing[] = collections.map((col) => {
    const includedProds = PRODUCTS.filter((p) => col.productIds?.includes(p.id));
    const pricing = getCollectionPricing(col);

    // Determine finish uniformity
    const finishes = new Set(includedProds.map((p) => p.finish));
    const finish = finishes.size === 1 ? includedProds[0]?.finish : 'mixed';

    // Determine orientation uniformity
    const orientations = new Set(includedProds.map((p) => p.orientation));
    const orientation = orientations.size === 1 ? includedProds[0]?.orientation : 'mixed';

    return {
      id: `col-${col.id}`,
      slug: col.slug,
      kind: 'collection',
      title: col.title,
      subtitle: `Coordinated Set of ${pricing.frameCount} A4 Frames`,
      description: col.description,
      price: pricing.basePrice,
      imagePath: col.imagePath,
      detailUrl: `/collections/${col.slug}`,
      badgeLabel: 'COLLECTION',
      finish,
      orientation,
      dimensions: `${pricing.frameCount} × A4 (210 × 297 mm)`,
      frameCount: pricing.frameCount,
      includedProductIds: col.productIds,
      includedProducts: includedProds,
      savingsAmount: pricing.savings,
    };
  });

  return [...collectionListings, ...individualListings];
}

/**
 * Filter and sort unified catalog listings for the All Products destination.
 */
export async function searchAndFilterCatalogListings(
  filters: Partial<CatalogFilterState>
): Promise<CatalogListing[]> {
  let results = await getAllCatalogListings();

  // 1. Offering type filter
  if (filters.itemKind && filters.itemKind !== 'all') {
    results = results.filter((item) => item.kind === filters.itemKind);
  }

  // 2. Finish filter
  if (filters.finish && filters.finish !== 'all') {
    results = results.filter(
      (item) => item.finish === filters.finish || (item.kind === 'collection' && item.finish === 'mixed')
    );
  }

  // 3. Orientation filter
  if (filters.orientation && filters.orientation !== 'all') {
    results = results.filter(
      (item) => item.orientation === filters.orientation || (item.kind === 'collection' && item.orientation === 'mixed')
    );
  }

  // 4. Search query
  if (filters.searchQuery && filters.searchQuery.trim().length > 0) {
    const q = filters.searchQuery.toLowerCase().trim();
    results = results.filter((item) => {
      const matchTitle = item.title.toLowerCase().includes(q);
      const matchSubtitle = item.subtitle.toLowerCase().includes(q);
      const matchDesc = item.description.toLowerCase().includes(q);
      const matchFinish = item.finish?.toLowerCase().includes(q);
      const matchKind = item.kind.toLowerCase().includes(q);
      const matchIncluded = item.includedProducts?.some((p) => p.name.toLowerCase().includes(q));
      return matchTitle || matchSubtitle || matchDesc || matchFinish || matchKind || matchIncluded;
    });
  }

  // 5. Sorting
  if (filters.sortBy) {
    if (filters.sortBy === 'price-asc') {
      results.sort((a, b) => a.price - b.price);
    } else if (filters.sortBy === 'price-desc') {
      results.sort((a, b) => b.price - a.price);
    } else if (filters.sortBy === 'name') {
      results.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      // 'featured': collections first, then individual items
      results.sort((a, b) => {
        if (a.kind === 'collection' && b.kind !== 'collection') return -1;
        if (a.kind !== 'collection' && b.kind === 'collection') return 1;
        return 0;
      });
    }
  }

  return results;
}

export async function searchAndFilterProducts(filters: Partial<FilterState>): Promise<Product[]> {
  let results = [...PRODUCTS];

  if (filters.collectionId && filters.collectionId !== 'all') {
    if (filters.collectionId === 'black-collection') {
      results = results.filter((p) => p.finish === 'black');
    } else if (filters.collectionId === 'white-collection') {
      results = results.filter((p) => p.finish === 'white');
    } else if (filters.collectionId === 'portrait-gallery') {
      results = results.filter((p) => p.orientation === 'portrait');
    } else if (filters.collectionId === 'landscape-editions') {
      results = results.filter((p) => p.orientation === 'landscape');
    } else {
      results = results.filter((p) => p.collectionId === filters.collectionId);
    }
  }

  if (filters.finish && filters.finish !== 'all') {
    results = results.filter((p) => p.finish === filters.finish);
  }

  if (filters.orientation && filters.orientation !== 'all') {
    results = results.filter((p) => p.orientation === filters.orientation);
  }

  if (filters.tone && filters.tone !== 'all') {
    results = results.filter((p) => p.frameTone === filters.tone || p.finish === filters.tone);
  }

  if (filters.searchQuery && filters.searchQuery.trim().length > 0) {
    const q = filters.searchQuery.toLowerCase().trim();
    results = results.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.tagline.toLowerCase().includes(q) ||
        p.finish.toLowerCase().includes(q) ||
        p.orientation.toLowerCase().includes(q) ||
        p.materials.some((m) => m.toLowerCase().includes(q))
    );
  }

  if (filters.sortBy) {
    if (filters.sortBy === 'price-asc') {
      results.sort((a, b) => a.basePrice - b.basePrice);
    } else if (filters.sortBy === 'price-desc') {
      results.sort((a, b) => b.basePrice - a.basePrice);
    } else if (filters.sortBy === 'name') {
      results.sort((a, b) => a.name.localeCompare(b.name));
    }
  }

  return results;
}
