import { supabase, isSupabaseConfigured } from './supabase';
import { PRODUCTS as INITIAL_PRODUCTS } from '../data/products';
import { COLLECTIONS as INITIAL_COLLECTIONS } from '../data/collections';
import { Product, Collection, FilterState, CatalogListing, CatalogFilterState } from '../types';
import { FIRST_FRAME_PRICE, calculateFrameSubtotal, calculateBundleSavings } from '../utils/pricing';
import { getProductMediaUrl } from '../utils/media';
import { matchCollectionProducts } from '../utils/catalog';

interface CacheItem<T> {
  data: T;
  timestamp: number;
}

let cachedProducts: CacheItem<Product[]> | null = null;
let cachedCollections: CacheItem<Collection[]> | null = null;
let inFlightProducts: Promise<Product[]> | null = null;
let inFlightCollections: Promise<Collection[]> | null = null;
const CACHE_TTL_MS = 60 * 1000; // 60 seconds

const catalogListeners = new Set<() => void>();

export function invalidateCatalogCache(): void {
  cachedProducts = null;
  cachedCollections = null;
  inFlightProducts = null;
  inFlightCollections = null;
  catalogListeners.forEach((listener) => {
    try {
      listener();
    } catch (e) {
      console.warn('[ProductService] Error in catalog listener:', e);
    }
  });
}

export const clearCatalogCache = invalidateCatalogCache;

export function subscribeToCatalog(callback: () => void): () => void {
  catalogListeners.add(callback);
  return () => {
    catalogListeners.delete(callback);
  };
}

// Subscribe to Supabase Realtime changes for products and collections to invalidate cache automatically
if (typeof window !== 'undefined' && isSupabaseConfigured()) {
  try {
    supabase
      .channel('catalog-realtime-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'products' },
        () => {
          invalidateCatalogCache();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'collections' },
        () => {
          invalidateCatalogCache();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'collection_products' },
        () => {
          invalidateCatalogCache();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'product_images' },
        () => {
          invalidateCatalogCache();
        }
      )
      .subscribe();
  } catch (err) {
    console.warn('[ProductService] Could not establish realtime catalog subscription:', err);
  }
}

export function mapDbProduct(raw: any): Product {
  const rawImages = (raw.product_images || []).filter(
    (img: any) => typeof img?.storage_key === 'string' && !img.storage_key.trim().startsWith('blob:')
  );
  // Sort gallery images by display_order ascending, then created_at
  const sortedImages = [...rawImages].sort((a: any, b: any) => {
    const orderA = a.display_order ?? a.sort_order ?? 0;
    const orderB = b.display_order ?? b.sort_order ?? 0;
    if (orderA !== orderB) return orderA - orderB;
    return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
  });

  // The primary/cover image: explicitly check is_primary first, then first in ordered sequence
  const primaryImg = rawImages.find((i: any) => i.is_primary) || sortedImages[0] || rawImages[0];
  const primaryUrl = primaryImg ? getProductMediaUrl(primaryImg.storage_key) : `/images/products/${raw.slug}.webp`;
  
  // All remaining gallery images are mockup photographs showing the frame in settings
  const remainingImages = sortedImages.filter((i: any) => i.id !== primaryImg?.id);
  const detailImgs = remainingImages.map((i: any) => getProductMediaUrl(i.storage_key));

  const collectionIds = (raw.collection_products || []).map((cp: any) => cp.collection_id);
  const primaryColId = collectionIds[0] || (raw.finish === 'black' ? 'black-collection' : 'white-collection');

  const attrs = raw.attributes || {};
  const materials = Array.isArray(attrs.materials) ? attrs.materials : [
    'Contemporary Architectural Profile',
    raw.finish === 'black' ? 'Matte Charcoal Finish' : 'Studio Satin White Finish',
    'Shatterproof Acrylic Front Protection',
    'Pre-Installed Wall-Hanging Hook',
  ];

  const rawColors = attrs.available_colors || attrs.availableColors || attrs.colors || attrs.finishes;
  let availableColors: ('black' | 'white')[] = [];
  if (Array.isArray(rawColors) && rawColors.length > 0) {
    availableColors = rawColors
      .map((c: any) => String(c).toLowerCase().trim())
      .filter((c: string): c is 'black' | 'white' => c === 'black' || c === 'white');
  }
  if (availableColors.length === 0) {
    const defaultColor = raw.finish === 'white' ? 'white' : 'black';
    availableColors = [defaultColor];
  }

  return {
    id: raw.id,
    slug: raw.slug,
    name: raw.name,
    collectionId: primaryColId,
    tagline: raw.tagline || `${raw.dimensions || 'A4'} · Contemporary Handcrafted Frame`,
    description: raw.description || '',
    // Checkout charges the same price for every design, so show that price, not a stored one
    basePrice: FIRST_FRAME_PRICE,
    imagePath: primaryUrl,
    detailImages: detailImgs,
    materials,
    frameTone: raw.finish || 'black',
    finish: raw.finish || 'black',
    availableColors,
    orientation: raw.orientation || 'portrait',
    dimensions: raw.dimensions || '210 × 297 mm',
    profileDepth: raw.profile_depth || undefined,
    profileWidth: raw.profile_width || undefined,
    glazingDefault: raw.glazing || 'Shatterproof Acrylic Front Protection',
    featured: !!raw.featured,
    availableVariants: [
      {
        id: `v-${raw.id}`,
        sizeName: `A4 ${raw.orientation === 'landscape' ? 'Landscape' : 'Portrait'} · ${raw.dimensions || '210 × 297 mm'}`,
        dimensions: raw.dimensions || '210 × 297 mm',
        price: FIRST_FRAME_PRICE,
        inStock: true,
      },
    ],
    specs: {
      timberOrigin: attrs.timberOrigin || 'Contemporary architectural profile. Handcrafted and assembled with care in Dhaka.',
      glazing: raw.glazing || 'Shatterproof acrylic front protection (lightweight, durable, crystal clarity)',
      hangingSystem: attrs.hangingSystem || 'Pre-installed wall-hanging hook for immediate wall mounting',
      matting: attrs.matting || 'Precision mounting board with protective dust barrier',
      weightEstimate: raw.weight_estimate || '1.1 kg',
    },
  };
}

export function mapDbCollection(raw: any): Collection {
  const rawLinks = Array.isArray(raw.collection_products) ? raw.collection_products : [];
  const memberProductIds = [...rawLinks]
    .filter((cp: any) => {
      if (cp && typeof cp === 'object' && 'products' in cp) {
        if (!cp.products) return false;
        const linked = Array.isArray(cp.products) ? cp.products[0] : cp.products;
        return Boolean(linked && linked.status === 'published');
      }
      return true;
    })
    .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((cp: any) => cp.product_id);

  // If a manual thumbnail was uploaded to Backblaze B2, resolve it; ignore ephemeral blob URLs
  const trimmedCoverKey = typeof raw.cover_image_key === 'string' ? raw.cover_image_key.trim() : '';
  const customCoverUrl = trimmedCoverKey && !trimmedCoverKey.startsWith('blob:')
    ? getProductMediaUrl(trimmedCoverKey)
    : '';

  return {
    id: raw.id,
    slug: raw.slug,
    title: raw.title,
    tagline: raw.tagline || '',
    description: raw.description || '',
    leadStory: raw.lead_story || '',
    curatorialNote: raw.curatorial_note || '',
    imagePath: customCoverUrl,
    productIds: memberProductIds,
    productCount: memberProductIds.length,
    featured: !!raw.featured,
    isPurchasable: !!raw.is_purchasable,
  };
}

export async function getProducts(): Promise<Product[]> {
  const now = Date.now();
  if (cachedProducts && (now - cachedProducts.timestamp < CACHE_TTL_MS)) {
    return cachedProducts.data;
  }

  if (inFlightProducts) {
    return inFlightProducts;
  }

  const request = (async (): Promise<Product[]> => {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('products')
          .select(`
            *,
            product_images(*),
            collection_products(collection_id, sort_order)
          `)
          .eq('status', 'published')
          .order('sort_order', { ascending: true });

        // An empty array is a successful result: it means there are no published products.
        if (!error && data) {
          const mapped = data.map(mapDbProduct);
          cachedProducts = { data: mapped, timestamp: Date.now() };
          return mapped;
        }

        if (error) {
          console.warn('[ProductService] Database fetch failed, using fallback cache:', error);
        }
      } catch (err) {
        console.warn('[ProductService] Database fetch failed, using fallback cache:', err);
      }
    }

    // Pre-activation or offline fallback (only reached when Supabase is unavailable or the query fails)
    const fallback = INITIAL_PRODUCTS;
    cachedProducts = { data: fallback, timestamp: Date.now() };
    return fallback;
  })();

  inFlightProducts = request;
  try {
    return await request;
  } finally {
    if (inFlightProducts === request) {
      inFlightProducts = null;
    }
  }
}

export async function getFeaturedProducts(): Promise<Product[]> {
  const prods = await getProducts();
  return prods.filter((p) => p.featured);
}

export async function getProductBySlug(slug: string): Promise<Product | undefined> {
  const prods = await getProducts();
  return prods.find((p) => p.slug === slug || p.id === slug);
}

export async function getProductsByCollection(collectionId: string): Promise<Product[]> {
  if (!collectionId || collectionId === 'all') {
    return getProducts();
  }

  const collections = await getCollections();
  const col = collections.find((c) => c.id === collectionId || c.slug === collectionId);
  const prods = await getProducts();

  if (col) {
    return matchCollectionProducts(prods, col.productIds || []);
  }

  if (collectionId === 'black-collection') {
    return prods.filter((p) => p.finish === 'black');
  }
  if (collectionId === 'white-collection') {
    return prods.filter((p) => p.finish === 'white');
  }
  if (collectionId === 'portrait-gallery') {
    return prods.filter((p) => p.orientation === 'portrait');
  }
  if (collectionId === 'landscape-editions') {
    return prods.filter((p) => p.orientation === 'landscape');
  }
  return prods.filter((p) => p.collectionId === collectionId);
}

export async function getCollections(): Promise<Collection[]> {
  const now = Date.now();
  if (cachedCollections && (now - cachedCollections.timestamp < CACHE_TTL_MS)) {
    return cachedCollections.data;
  }

  if (inFlightCollections) {
    return inFlightCollections;
  }

  const request = (async (): Promise<Collection[]> => {
    if (isSupabaseConfigured()) {
      try {
        const { data, error } = await supabase
          .from('collections')
          .select(`
            *,
            collection_products(
              product_id,
              sort_order,
              products(id, status)
            )
          `)
          .eq('status', 'published')
          .order('sort_order', { ascending: true });

        // An empty array is a successful result: it means there are no published collections.
        if (!error && data) {
          const mapped = data.map(mapDbCollection);
          cachedCollections = { data: mapped, timestamp: Date.now() };
          return mapped;
        }

        if (error) {
          console.warn('[ProductService] Collections database fetch failed, using fallback cache:', error);
        }
      } catch (err) {
        console.warn('[ProductService] Collections database fetch failed, using fallback cache:', err);
      }
    }

    // Pre-activation or offline fallback (only reached when Supabase is unavailable or the query fails)
    const fallback = INITIAL_COLLECTIONS;
    cachedCollections = { data: fallback, timestamp: Date.now() };
    return fallback;
  })();

  inFlightCollections = request;
  try {
    return await request;
  } finally {
    if (inFlightCollections === request) {
      inFlightCollections = null;
    }
  }
}

export async function getCollectionBySlug(slug: string): Promise<Collection | undefined> {
  const cols = await getCollections();
  return cols.find((c) => c.slug === slug || c.id === slug);
}

export function getCollectionPricing(col: Collection | string): {
  basePrice: number;
  frameCount: number;
  savings: number;
} {
  const targetCol = typeof col === 'string'
    ? (cachedCollections?.data || INITIAL_COLLECTIONS).find((c) => c.id === col || c.slug === col)
    : col;

  const frameCount = targetCol
    ? (targetCol.productIds ? targetCol.productIds.length : 0)
    : 2;
  const price = calculateFrameSubtotal(frameCount) ?? 0;
  const savings = calculateBundleSavings(frameCount);

  return {
    basePrice: price,
    frameCount,
    savings,
  };
}

export async function getRelatedProducts(productId: string, limit = 3): Promise<Product[]> {
  const prods = await getProducts();
  const current = prods.find((p) => p.id === productId || p.slug === productId);
  if (!current) return prods.slice(0, limit);

  return prods.filter((p) => p.id !== current.id && p.slug !== current.slug).slice(0, limit);
}

/**
/**
 * Builds the official catalogue of physical products offered by SAWAH.
 * Products are individual physical frames. Collections are organizational groupings only.
 * When a customer opens Shop / All Products, it returns every published individual frame,
 * exactly once, never combining or displaying collections as product cards.
 */
export async function getAllCatalogListings(): Promise<CatalogListing[]> {
  const prods = await getProducts();

  const individualListings: CatalogListing[] = prods.map((p) => ({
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
    availableColors: p.availableColors,
    orientation: p.orientation,
    dimensions: p.dimensions,
    frameCount: 1,
  }));

  return individualListings;
}

/**
 * Returns purchasable diptych collections for dedicated collection views or bundles.
 * Collections are organizational groupings of frames, not individual products.
 */
export async function getCollectionCatalogListings(): Promise<CatalogListing[]> {
  const [prods, collections] = await Promise.all([getProducts(), getCollections()]);
  const purchasableCollections = collections.filter((c) => Boolean(c.isPurchasable));

  return purchasableCollections
    .map((col): CatalogListing | null => {
      const includedProds = matchCollectionProducts(prods, col.productIds);
      if (includedProds.length < 2) {
        return null;
      }

      const publishedCol: Collection = {
        ...col,
        productIds: includedProds.map((p) => p.id),
        productCount: includedProds.length,
      };
      const pricing = getCollectionPricing(publishedCol);

      const finishes = new Set(includedProds.map((p) => p.finish));
      const finish = finishes.size === 1 ? includedProds[0]?.finish : 'mixed';

      const orientations = new Set(includedProds.map((p) => p.orientation));
      const orientation = orientations.size === 1 ? includedProds[0]?.orientation : 'mixed';

      return {
        id: col.id,
        slug: col.slug,
        kind: 'collection',
        title: col.title,
        subtitle: `${pricing.frameCount} Frames Pair Set · Complete Curated Wall`,
        description: col.description,
        price: pricing.basePrice,
        imagePath: col.imagePath,
        detailUrl: `/collections/${col.slug}`,
        badgeLabel: 'COLLECTION',
        finish,
        orientation,
        dimensions: `${pricing.frameCount} × A4 (210 × 297 mm)`,
        frameCount: pricing.frameCount,
        includedProductIds: publishedCol.productIds || [],
        includedProducts: includedProds,
        savingsAmount: pricing.savings,
      };
    })
    .filter((item): item is CatalogListing => item !== null);
}

export async function searchAndFilterCatalogListings(
  filters: Partial<CatalogFilterState>
): Promise<CatalogListing[]> {
  // If explicitly filtering for collections, query collection offerings.
  // In all other cases (including default, 'all', or 'individual'), query the individual
  // frame products only so that "All Products" contains only individual frames.
  let pool: CatalogListing[];
  if (filters.itemKind === 'collection') {
    pool = await getCollectionCatalogListings();
  } else if ((filters as any).includeCollections) {
    const [individuals, collections] = await Promise.all([
      getAllCatalogListings(),
      getCollectionCatalogListings(),
    ]);
    pool = [...collections, ...individuals];
  } else {
    pool = await getAllCatalogListings();
  }

  let results = [...pool];

  // 1. Filter by itemKind
  if (filters.itemKind && filters.itemKind !== 'all') {
    results = results.filter((item) => item.kind === filters.itemKind);
  }

  // 2. Filter by finish
  if (filters.finish && filters.finish !== 'all') {
    results = results.filter((item) => {
      if (item.availableColors && item.availableColors.length > 0) {
        return item.availableColors.includes(filters.finish as any) || item.finish === 'mixed';
      }
      return item.finish === filters.finish || item.finish === 'mixed';
    });
  }

  // 3. Filter by orientation
  if (filters.orientation && filters.orientation !== 'all') {
    results = results.filter(
      (item) => item.orientation === filters.orientation || item.orientation === 'mixed'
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
      // 'featured': individual items ordered naturally, or collections first if pool has mixed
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
  const allProds = await getProducts();
  let results = [...allProds];

  if (filters.collectionId && filters.collectionId !== 'all') {
    results = await getProductsByCollection(filters.collectionId);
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
