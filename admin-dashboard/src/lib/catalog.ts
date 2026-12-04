import { supabase, isSupabaseConfigured, resolvedUrl, resolvedKey } from './supabase';

const MOCK_PRODUCTS_STORAGE_KEY = 'sawah_admin_mock_products_v2';
const MOCK_COLLECTIONS_STORAGE_KEY = 'sawah_admin_mock_collections_v2';

function getInitialMockProducts(): AdminProduct[] {
  return [
    {
      id: 'prod-001',
      slug: 'a4-matte-charcoal-portrait',
      name: 'A4 Matte Charcoal Frame · Portrait',
      tagline: 'Contemporary architectural profile · 210 × 297 mm',
      description: 'Handcrafted contemporary frame with shatterproof acrylic front protection and protective backing board. Handcrafted and assembled with care in Dhaka.',
      base_price: 499,
      status: 'published',
      dimensions: '210 × 297 mm',
      finish: 'black',
      orientation: 'portrait',
      profile_depth: '24mm',
      profile_width: '20mm',
      glazing: 'Shatterproof Acrylic Front Protection',
      weight_estimate: '1.1 kg',
      featured: true,
      sort_order: 1,
      attributes: {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      images: [
        {
          id: 'img-mock-1',
          product_id: 'prod-001',
          storage_key: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=800&auto=format&fit=crop&q=80',
          alt_text: 'A4 Matte Charcoal Frame Cover',
          display_order: 0,
          is_primary: true,
          content_type: 'image/webp',
          file_size_bytes: 184500,
          width: 2480,
          height: 3508,
          created_at: new Date().toISOString(),
        },
      ],
      collection_ids: ['col-001'],
    },
    {
      id: 'prod-002',
      slug: 'a4-studio-white-landscape',
      name: 'A4 Studio White Frame · Landscape',
      tagline: 'Minimal architectural profile · 297 × 210 mm',
      description: 'Handcrafted satin studio finish frame crafted for contemporary workspaces. Handcrafted and assembled with care in Dhaka.',
      base_price: 499,
      status: 'published',
      dimensions: '297 × 210 mm',
      finish: 'white',
      orientation: 'landscape',
      profile_depth: '24mm',
      profile_width: '20mm',
      glazing: 'Shatterproof Acrylic Front Protection',
      weight_estimate: '1.1 kg',
      featured: true,
      sort_order: 2,
      attributes: {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      images: [],
      collection_ids: ['col-001'],
    },
  ];
}

function getInitialMockCollections(): AdminCollection[] {
  return [
    {
      id: 'col-001',
      slug: 'architectural-monoliths',
      title: 'Architectural Monoliths',
      tagline: 'Geometric structural studies in monochrome',
      description: 'A curated selection of precision architectural studies rendered on fine art paper.',
      lead_story: 'Rooted in brutalism and classical proportion.',
      curatorial_note: 'Curated by SAWAH Studio Dhaka.',
      cover_image_key: null,
      status: 'published',
      featured: true,
      is_purchasable: true,
      sort_order: 1,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      product_count: 2,
      product_ids: ['prod-001', 'prod-002'],
    },
  ];
}

function loadMockProducts(): AdminProduct[] {
  try {
    const raw = localStorage.getItem(MOCK_PRODUCTS_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    // fallback
  }
  const initial = getInitialMockProducts();
  try {
    localStorage.setItem(MOCK_PRODUCTS_STORAGE_KEY, JSON.stringify(initial));
  } catch (e) {}
  return initial;
}

function saveMockProducts(products: AdminProduct[]) {
  try {
    localStorage.setItem(MOCK_PRODUCTS_STORAGE_KEY, JSON.stringify(products));
  } catch (e) {}
}

function loadMockCollections(): AdminCollection[] {
  try {
    const raw = localStorage.getItem(MOCK_COLLECTIONS_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  const initial = getInitialMockCollections();
  try {
    localStorage.setItem(MOCK_COLLECTIONS_STORAGE_KEY, JSON.stringify(initial));
  } catch (e) {}
  return initial;
}

function saveMockCollections(cols: AdminCollection[]) {
  try {
    localStorage.setItem(MOCK_COLLECTIONS_STORAGE_KEY, JSON.stringify(cols));
  } catch (e) {}
}

export type CatalogStatus = 'draft' | 'published' | 'archived';
export type FrameFinish = 'black' | 'white';
export type FrameOrientation = 'portrait' | 'landscape';

export interface AdminProductImage {
  id: string;
  product_id: string;
  storage_key: string;
  alt_text: string;
  display_order: number;
  is_primary: boolean;
  content_type: string;
  file_size_bytes: number;
  width?: number;
  height?: number;
  created_at: string;
}

export interface AdminProduct {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string;
  base_price: number;
  status: CatalogStatus;
  dimensions: string | null;
  finish: FrameFinish | null;
  orientation: FrameOrientation | null;
  profile_depth: string | null;
  profile_width: string | null;
  glazing: string | null;
  weight_estimate: string | null;
  featured: boolean;
  sort_order: number;
  attributes: Record<string, any>;
  created_at: string;
  updated_at: string;
  // Joins
  images?: AdminProductImage[];
  collection_ids?: string[];
}

export interface AdminCollection {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  description: string;
  lead_story: string | null;
  curatorial_note: string | null;
  cover_image_key: string | null;
  status: CatalogStatus;
  featured: boolean;
  is_purchasable: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
  product_count?: number;
  product_ids?: string[];
}

const DEFAULT_MEDIA_WORKER_URL = 'https://sawah-media.farazkayanhaque-official.workers.dev';
const DEFAULT_STOREFRONT_URL = 'https://sawah.farazkh.dev';

export function getStorefrontBaseUrl(): string {
  const envUrl =
    typeof import.meta !== 'undefined' && import.meta?.env
      ? (import.meta.env.VITE_STOREFRONT_URL || '').trim()
      : '';
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location) {
    const { protocol, hostname, origin } = window.location;
    if (hostname.startsWith('admin.')) {
      return `${protocol}//${hostname.slice('admin.'.length)}`;
    }
    if (hostname === 'adminsawah.pages.dev') {
      return DEFAULT_STOREFRONT_URL;
    }
    return origin.replace(/\/+$/, '');
  }
  return DEFAULT_STOREFRONT_URL;
}

export function getStorefrontUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${getStorefrontBaseUrl()}${cleanPath}`;
}

export function assertValidCoverImageKey(key: string | null | undefined): void {
  if (typeof key === 'string' && key.trim().toLowerCase().startsWith('blob:')) {
    throw new Error(
      'Temporary browser preview URLs cannot be saved as a collection cover image. Please upload the image to Backblaze B2 first.'
    );
  }
}

export function computeCollectionMembershipDiff(
  existingCollectionIds: string[],
  nextCollectionIds: string[]
): { toRemove: string[]; toAdd: string[] } {
  const existingSet = new Set(existingCollectionIds);
  const nextUnique = Array.from(new Set(nextCollectionIds));
  const nextSet = new Set(nextUnique);

  const toRemove = existingCollectionIds.filter((colId) => !nextSet.has(colId));
  const toAdd = nextUnique.filter((colId) => !existingSet.has(colId));

  return { toRemove, toAdd };
}

export function getMediaUrl(storageKey?: string | null): string {
  if (!storageKey) return '';
  if (storageKey.startsWith('http://') || storageKey.startsWith('https://')) return storageKey;
  const base = (import.meta.env.VITE_MEDIA_WORKER_URL || DEFAULT_MEDIA_WORKER_URL).replace(/\/+$/, '');
  const clean = storageKey.replace(/^\/+/, '');
  return `${base}/${clean}`;
}

// ==============================================================================
// PRODUCTS API
// ==============================================================================

export async function fetchProducts(): Promise<AdminProduct[]> {
  if (!isSupabaseConfigured()) {
    return loadMockProducts();
  }

  const { data: prods, error } = await supabase
    .from('products')
    .select(`
      *,
      images:product_images(*),
      collection_products(collection_id)
    `)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to fetch products:', error);
    throw error;
  }

  return (prods || []).map((p: any) => ({
    ...p,
    collection_ids: (p.collection_products || []).map((cp: any) => cp.collection_id),
    images: (p.images || []).sort((a: any, b: any) => a.display_order - b.display_order),
  }));
}

export async function fetchProduct(id: string): Promise<AdminProduct | null> {
  if (!isSupabaseConfigured()) {
    return loadMockProducts().find((p) => p.id === id) || null;
  }

  const { data, error } = await supabase
    .from('products')
    .select(`
      *,
      images:product_images(*),
      collection_products(collection_id)
    `)
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    ...data,
    collection_ids: (data.collection_products || []).map((cp: any) => cp.collection_id),
    images: (data.images || []).sort((a: any, b: any) => a.display_order - b.display_order),
  };
}

export async function createProduct(payload: Partial<AdminProduct> & { collection_ids?: string[] }): Promise<AdminProduct> {
  if (!isSupabaseConfigured()) {
    const prods = loadMockProducts();
    const newProd: AdminProduct = {
      id: `prod-${Date.now()}`,
      slug: payload.slug || `frame-${Date.now()}`,
      name: payload.name || 'Untitled Frame',
      tagline: payload.tagline || null,
      description: payload.description || '',
      base_price: payload.base_price ?? 499,
      status: payload.status || 'draft',
      dimensions: payload.dimensions || '210 × 297 mm',
      finish: payload.finish || 'black',
      orientation: payload.orientation || 'portrait',
      profile_depth: payload.profile_depth || '24mm',
      profile_width: payload.profile_width || '20mm',
      glazing: payload.glazing || 'Clear Optical Acrylic',
      weight_estimate: payload.weight_estimate || '1.1 kg',
      featured: !!payload.featured,
      sort_order: payload.sort_order || 0,
      attributes: payload.attributes || {},
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      images: payload.images || [],
      collection_ids: payload.collection_ids || [],
    };
    prods.unshift(newProd);
    saveMockProducts(prods);
    return newProd;
  }

  const { collection_ids, images, ...productData } = payload;

  const { data: newProd, error } = await supabase
    .from('products')
    .insert({
      slug: productData.slug,
      name: productData.name,
      tagline: productData.tagline || null,
      description: productData.description || '',
      base_price: productData.base_price ?? 499,
      status: productData.status || 'draft',
      dimensions: productData.dimensions || null,
      finish: productData.finish || null,
      orientation: productData.orientation || null,
      profile_depth: productData.profile_depth || null,
      profile_width: productData.profile_width || null,
      glazing: productData.glazing || null,
      weight_estimate: productData.weight_estimate || null,
      featured: !!productData.featured,
      sort_order: productData.sort_order || 0,
      attributes: productData.attributes || {},
    })
    .select()
    .single();

  if (error) throw error;

  if (collection_ids && collection_ids.length > 0) {
    const junctionRows = collection_ids.map((colId, idx) => ({
      collection_id: colId,
      product_id: newProd.id,
      sort_order: idx,
    }));
    const { error: linkErr } = await supabase.from('collection_products').insert(junctionRows);
    if (linkErr) throw linkErr;
  }

  return newProd;
}

export async function updateProduct(
  id: string,
  updates: Partial<AdminProduct> & { collection_ids?: string[] }
): Promise<AdminProduct> {
  if (!isSupabaseConfigured()) {
    const prods = loadMockProducts();
    const idx = prods.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Product not found');
    prods[idx] = { ...prods[idx], ...updates, updated_at: new Date().toISOString() };
    saveMockProducts(prods);
    return prods[idx];
  }

  const { collection_ids, images, ...productData } = updates;

  const { data: updated, error } = await supabase
    .from('products')
    .update(productData)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;

  if (collection_ids !== undefined) {
    // Diff collection memberships so curated sort_order set in CollectionEditor is preserved
    const { data: existingLinks, error: existingErr } = await supabase
      .from('collection_products')
      .select('collection_id, sort_order')
      .eq('product_id', id);

    if (existingErr) throw existingErr;

    const existingColIds = (existingLinks || []).map((row: any) => row.collection_id as string);
    const { toRemove, toAdd } = computeCollectionMembershipDiff(existingColIds, collection_ids);

    // Guard: ensure removing this product won't leave any published purchasable collection with < 2 published frames
    if (toRemove.length > 0) {
      const { data: impactedCols, error: colCheckErr } = await supabase
        .from('collections')
        .select('id, title, status, is_purchasable, collection_products(product_id, products(id, status))')
        .in('id', toRemove)
        .eq('status', 'published')
        .eq('is_purchasable', true);

      if (colCheckErr) throw colCheckErr;

      for (const col of impactedCols || []) {
        const remainingPublished = (col.collection_products || []).filter((cp: any) => {
          if (cp.product_id === id) return false;
          const linked = Array.isArray(cp.products) ? cp.products[0] : cp.products;
          return linked && linked.status === 'published';
        }).length;

        if (remainingPublished < 2) {
          throw new Error(
            `Cannot remove this frame from published purchasable collection "${col.title}" because a purchasable set must retain at least 2 published frames.`
          );
        }
      }

      const { error: unlinkErr } = await supabase
        .from('collection_products')
        .delete()
        .eq('product_id', id)
        .in('collection_id', toRemove);
      if (unlinkErr) throw unlinkErr;
    }

    if (toAdd.length > 0) {
      const { data: maxOrderRows, error: maxErr } = await supabase
        .from('collection_products')
        .select('collection_id, sort_order')
        .in('collection_id', toAdd);

      if (maxErr) throw maxErr;

      const maxByCollection = new Map<string, number>();
      for (const row of maxOrderRows || []) {
        const currentMax = maxByCollection.get(row.collection_id) ?? -1;
        const orderVal = typeof row.sort_order === 'number' ? row.sort_order : -1;
        if (orderVal > currentMax) {
          maxByCollection.set(row.collection_id, orderVal);
        }
      }

      const junctionRows = toAdd.map((colId) => ({
        collection_id: colId,
        product_id: id,
        sort_order: (maxByCollection.get(colId) ?? -1) + 1,
      }));
      const { error: relinkErr } = await supabase.from('collection_products').insert(junctionRows);
      if (relinkErr) throw relinkErr;
    }
  }

  return updated;
}

export async function setProductStatus(id: string, status: CatalogStatus): Promise<void> {
  if (!isSupabaseConfigured()) {
    const prods = loadMockProducts();
    const p = prods.find((x) => x.id === id);
    if (p) {
      p.status = status;
      saveMockProducts(prods);
    }
    return;
  }

  const { error } = await supabase
    .from('products')
    .update({ status })
    .eq('id', id);

  if (error) throw error;
}

// ==============================================================================
// IMAGE MANAGEMENT & B2 DIRECT UPLOAD API
// ==============================================================================

export async function uploadMediaAsset(
  file: File,
  entityType: 'product' | 'collection',
  entityId: string,
  altText: string = ''
): Promise<{ success: boolean; image?: AdminProductImage; storageKey?: string; isFallback?: boolean }> {
  // Strict Architectural & Storage Enforcement:
  // Only converted WebP files are permitted to reach Backblaze B2.
  // Original PDFs, JPEGs, and PNGs must be converted client-side first.
  if (file.type !== 'image/webp' || !file.name.toLowerCase().endsWith('.webp')) {
    throw new Error(
      `Storage Restriction: Only optimized WebP files may be uploaded to Backblaze B2. Received "${file.name}" (${file.type}). All PDFs and images must be converted to WebP before upload.`
    );
  }

  if (!isSupabaseConfigured()) {
    const blobUrl = URL.createObjectURL(file);
    const simulatedKey = entityType === 'collection' ? blobUrl : `products/${Date.now()}-${file.name}`;
    const newImage: AdminProductImage = {
      id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      product_id: entityId,
      storage_key: blobUrl,
      alt_text: altText || file.name.replace(/\.webp$/i, ''),
      display_order: 99,
      is_primary: false,
      content_type: 'image/webp',
      file_size_bytes: file.size,
      created_at: new Date().toISOString(),
    };

    if (entityType === 'product') {
      const prods = loadMockProducts();
      const p = prods.find((prod) => prod.id === entityId);
      if (p) {
        if (!p.images) p.images = [];
        newImage.display_order = p.images.length;
        if (p.images.length === 0) newImage.is_primary = true;
        p.images.push(newImage);
        saveMockProducts(prods);
      }
    } else if (entityType === 'collection') {
      const cols = loadMockCollections();
      const c = cols.find((col) => col.id === entityId);
      if (c) {
        c.cover_image_key = blobUrl;
        saveMockCollections(cols);
      }
    }
    return { success: true, image: newImage, storageKey: simulatedKey };
  }

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const session = sessionData?.session;

  if (sessionError || !session?.access_token) {
    throw new Error('Active admin session required to upload media. Please sign in again and retry.');
  }

  const fnUrl = `${resolvedUrl.replace(/\/+$/, '')}/functions/v1/product-media-storage`;

  // Step 1: Request presigned upload URL
  const initRes = await fetch(fnUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: resolvedKey,
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({
      action: 'create-upload-url',
      entityType,
      entityId,
      filename: file.name,
      contentType: file.type,
      fileSizeBytes: file.size,
    }),
  });

  if (!initRes.ok) {
    const errData = await initRes.json().catch(() => ({}));
    throw new Error(errData.error || `Upload authorization failed (${initRes.status})`);
  }

  const { uploadUrl, storageKey } = await initRes.json();

  // Step 2: Direct browser PUT binary to Backblaze B2 (presigned URL)
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': file.type,
    },
    body: file,
  });

  if (!putRes.ok) {
    throw new Error(`Direct B2 upload failed with status ${putRes.status}`);
  }

  // Step 3: Complete upload with server-side magic byte inspection
  const completeRes = await fetch(fnUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: resolvedKey,
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({
      action: 'complete-upload',
      entityType,
      entityId,
      storageKey,
      altText,
    }),
  });

  if (!completeRes.ok) {
    const errData = await completeRes.json().catch(() => ({}));
    throw new Error(errData.error || `Finalizing upload failed (${completeRes.status})`);
  }

  return await completeRes.json();
}

export async function setPrimaryImage(productId: string, imageId: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const prods = loadMockProducts();
    const p = prods.find((x) => x.id === productId);
    if (p && p.images) {
      p.images.forEach((img) => {
        img.is_primary = img.id === imageId;
      });
      saveMockProducts(prods);
    }
    return;
  }

  const { error } = await supabase
    .from('product_images')
    .update({ is_primary: true })
    .eq('id', imageId)
    .eq('product_id', productId);

  if (error) throw error;
}

export async function reorderImages(productId: string, imageIds: string[]): Promise<void> {
  if (!isSupabaseConfigured()) {
    const prods = loadMockProducts();
    const p = prods.find((x) => x.id === productId);
    if (p && p.images) {
      const orderMap = new Map(imageIds.map((id, index) => [id, index]));
      p.images.sort((a, b) => (orderMap.get(a.id) ?? 99) - (orderMap.get(b.id) ?? 99));
      p.images.forEach((img, idx) => {
        img.display_order = idx;
        img.is_primary = idx === 0;
      });
      saveMockProducts(prods);
    }
    return;
  }

  const { error } = await supabase.rpc('reorder_product_images', {
    p_product_id: productId,
    p_image_ids: imageIds,
  });

  if (error) throw error;
}

export async function deleteProductImage(imageId: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    const prods = loadMockProducts();
    for (const p of prods) {
      if (p.images) {
        p.images = p.images.filter((img) => img.id !== imageId);
      }
    }
    saveMockProducts(prods);
    return;
  }

  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('Active admin session required to remove media.');
  }
  const fnUrl = `${resolvedUrl.replace(/\/+$/, '')}/functions/v1/product-media-storage`;

  const res = await fetch(fnUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: resolvedKey,
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({
      action: 'delete-image',
      imageId,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to remove image');
  }
}

// ==============================================================================
// COLLECTIONS API
// ==============================================================================

export async function fetchCollections(): Promise<AdminCollection[]> {
  if (!isSupabaseConfigured()) {
    return loadMockCollections();
  }
  const { data: cols, error } = await supabase
    .from('collections')
    .select(`
      *,
      collection_products(product_id, sort_order)
    `)
    .order('sort_order', { ascending: true });

  if (error) throw error;

  return (cols || []).map((c: any) => {
    const sortedLinks = [...(c.collection_products || [])].sort(
      (a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
    );
    return {
      ...c,
      product_count: sortedLinks.length,
      product_ids: sortedLinks.map((cp: any) => cp.product_id),
    };
  });
}

export async function fetchCollection(id: string): Promise<AdminCollection | null> {
  if (!isSupabaseConfigured()) {
    return loadMockCollections().find((c) => c.id === id) || null;
  }

  const { data, error } = await supabase
    .from('collections')
    .select(`
      *,
      collection_products(product_id, sort_order)
    `)
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const sortedLinks = [...(data.collection_products || [])].sort(
    (a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
  );

  return {
    ...data,
    product_count: sortedLinks.length,
    product_ids: sortedLinks.map((cp: any) => cp.product_id),
  };
}

export async function createCollection(payload: Partial<AdminCollection> & { product_ids?: string[] }): Promise<AdminCollection> {
  if (!isSupabaseConfigured()) {
    const cols = loadMockCollections();
    const newCol: AdminCollection = {
      id: `col-${Date.now()}`,
      slug: payload.slug || `collection-${Date.now()}`,
      title: payload.title || 'Untitled Collection',
      tagline: payload.tagline || null,
      description: payload.description || '',
      lead_story: payload.lead_story || null,
      curatorial_note: payload.curatorial_note || null,
      cover_image_key: payload.cover_image_key || null,
      status: payload.status || 'draft',
      featured: !!payload.featured,
      is_purchasable: !!payload.is_purchasable,
      sort_order: payload.sort_order || 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      product_count: (payload.product_ids || []).length,
      product_ids: payload.product_ids || [],
    };
    cols.unshift(newCol);
    saveMockCollections(cols);
    return newCol;
  }

  const { product_ids, ...colData } = payload;
  assertValidCoverImageKey(colData.cover_image_key);
  const requestedStatus: CatalogStatus = colData.status || 'draft';
  const needsTwoStepPublish = Boolean(colData.is_purchasable) && requestedStatus === 'published';

  // Insert as draft first when creating a published purchasable collection so
  // collection_products rows exist before validate_purchasable_collection_on_publish runs.
  const { data: newCol, error } = await supabase
    .from('collections')
    .insert({
      slug: colData.slug,
      title: colData.title,
      tagline: colData.tagline || null,
      description: colData.description || '',
      lead_story: colData.lead_story || null,
      curatorial_note: colData.curatorial_note || null,
      cover_image_key: colData.cover_image_key || null,
      status: needsTwoStepPublish ? 'draft' : requestedStatus,
      featured: !!colData.featured,
      is_purchasable: !!colData.is_purchasable,
      sort_order: colData.sort_order || 0,
    })
    .select()
    .single();

  if (error) throw error;

  if (product_ids && product_ids.length > 0) {
    const junctionRows = product_ids.map((pid, idx) => ({
      collection_id: newCol.id,
      product_id: pid,
      sort_order: idx,
    }));
    const { error: linkErr } = await supabase.from('collection_products').insert(junctionRows);
    if (linkErr) throw linkErr;
  }

  if (needsTwoStepPublish) {
    const { data: publishedCol, error: publishErr } = await supabase
      .from('collections')
      .update({ status: 'published' })
      .eq('id', newCol.id)
      .select()
      .single();
    if (publishErr) throw publishErr;
    return {
      ...publishedCol,
      product_count: (product_ids || []).length,
      product_ids: product_ids || [],
    };
  }

  return {
    ...newCol,
    product_count: (product_ids || []).length,
    product_ids: product_ids || [],
  };
}

export async function updateCollection(
  id: string,
  updates: Partial<AdminCollection> & { product_ids?: string[] }
): Promise<AdminCollection> {
  if (!isSupabaseConfigured()) {
    const cols = loadMockCollections();
    const idx = cols.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error('Collection not found');
    cols[idx] = {
      ...cols[idx],
      ...updates,
      ...(updates.product_ids !== undefined ? { product_count: updates.product_ids.length } : {}),
      updated_at: new Date().toISOString(),
    };
    saveMockCollections(cols);
    return cols[idx];
  }

  const { product_ids, ...colData } = updates;
  assertValidCoverImageKey(colData.cover_image_key);

  let previousLinks: Array<{ collection_id: string; product_id: string; sort_order: number }> | null = null;

  const restorePreviousLinks = async () => {
    if (!previousLinks) return;
    await supabase.from('collection_products').delete().eq('collection_id', id);
    if (previousLinks.length > 0) {
      await supabase.from('collection_products').insert(previousLinks);
    }
  };

  const syncCollectionProducts = async () => {
    if (product_ids === undefined) return;
    const { data: existingRows, error: fetchLinksErr } = await supabase
      .from('collection_products')
      .select('collection_id, product_id, sort_order')
      .eq('collection_id', id)
      .order('sort_order', { ascending: true });
    if (fetchLinksErr) throw fetchLinksErr;
    previousLinks = (existingRows || []).map((r: any) => ({
      collection_id: r.collection_id,
      product_id: r.product_id,
      sort_order: r.sort_order ?? 0,
    }));

    const { error: unlinkErr } = await supabase.from('collection_products').delete().eq('collection_id', id);
    if (unlinkErr) throw unlinkErr;
    if (product_ids.length > 0) {
      const junctionRows = product_ids.map((pid, idx) => ({
        collection_id: id,
        product_id: pid,
        sort_order: idx,
      }));
      const { error: relinkErr } = await supabase.from('collection_products').insert(junctionRows);
      if (relinkErr) {
        await restorePreviousLinks().catch(() => {});
        throw relinkErr;
      }
    }
  };

  // Sync collection_products BEFORE updating collections when publishing/enabling purchasable
  // so DB validation sees the updated linked products; otherwise update metadata first.
  const shouldSyncProductsFirst =
    product_ids !== undefined && (colData.status === 'published' || colData.is_purchasable === true);

  if (shouldSyncProductsFirst) {
    await syncCollectionProducts();
  }

  const { data: updated, error } = await supabase
    .from('collections')
    .update(colData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    if (shouldSyncProductsFirst) {
      await restorePreviousLinks().catch(() => {});
    }
    throw error;
  }

  if (!shouldSyncProductsFirst) {
    await syncCollectionProducts();
  }

  return {
    ...updated,
    ...(product_ids !== undefined
      ? { product_count: product_ids.length, product_ids }
      : {}),
  };
}
