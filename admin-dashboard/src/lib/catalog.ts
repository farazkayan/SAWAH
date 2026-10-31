import { supabase } from './supabase';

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
  const { collection_ids, images, ...productData } = payload;

  const { data: newProd, error } = await supabase
    .from('products')
    .insert({
      slug: productData.slug,
      name: productData.name,
      tagline: productData.tagline || null,
      description: productData.description || '',
      base_price: productData.base_price || 499,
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
    await supabase.from('collection_products').insert(junctionRows);
  }

  return newProd;
}

export async function updateProduct(
  id: string,
  updates: Partial<AdminProduct> & { collection_ids?: string[] }
): Promise<AdminProduct> {
  const { collection_ids, images, ...productData } = updates;

  const { data: updated, error } = await supabase
    .from('products')
    .update(productData)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;

  if (collection_ids !== undefined) {
    // Synchronize collections
    await supabase.from('collection_products').delete().eq('product_id', id);
    if (collection_ids.length > 0) {
      const junctionRows = collection_ids.map((colId, idx) => ({
        collection_id: colId,
        product_id: id,
        sort_order: idx,
      }));
      await supabase.from('collection_products').insert(junctionRows);
    }
  }

  return updated;
}

export async function setProductStatus(id: string, status: CatalogStatus): Promise<void> {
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
): Promise<{ success: boolean; image?: AdminProductImage; storageKey?: string }> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('Authentication required for asset upload.');
  }

  const fnUrl = `${import.meta.env.VITE_SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/product-media-storage`;

  // Step 1: Request presigned upload URL
  const initRes = await fetch(fnUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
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
  const { error } = await supabase
    .from('product_images')
    .update({ is_primary: true })
    .eq('id', imageId)
    .eq('product_id', productId);

  if (error) throw error;
}

export async function reorderImages(productId: string, imageIds: string[]): Promise<void> {
  const { error } = await supabase.rpc('reorder_product_images', {
    p_product_id: productId,
    p_image_ids: imageIds,
  });

  if (error) throw error;
}

export async function deleteProductImage(imageId: string): Promise<void> {
  const { data: { session } } = await supabase.auth.getSession();
  const fnUrl = `${import.meta.env.VITE_SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/product-media-storage`;

  const res = await fetch(fnUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session?.access_token}`,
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
  const { data: cols, error } = await supabase
    .from('collections')
    .select(`
      *,
      collection_products(product_id)
    `)
    .order('sort_order', { ascending: true });

  if (error) throw error;

  return (cols || []).map((c: any) => ({
    ...c,
    product_count: (c.collection_products || []).length,
    product_ids: (c.collection_products || []).map((cp: any) => cp.product_id),
  }));
}

export async function fetchCollection(id: string): Promise<AdminCollection | null> {
  const { data, error } = await supabase
    .from('collections')
    .select(`
      *,
      collection_products(product_id)
    `)
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    ...data,
    product_count: (data.collection_products || []).length,
    product_ids: (data.collection_products || []).map((cp: any) => cp.product_id),
  };
}

export async function createCollection(payload: Partial<AdminCollection> & { product_ids?: string[] }): Promise<AdminCollection> {
  const { product_ids, ...colData } = payload;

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
      status: colData.status || 'draft',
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
    await supabase.from('collection_products').insert(junctionRows);
  }

  return newCol;
}

export async function updateCollection(
  id: string,
  updates: Partial<AdminCollection> & { product_ids?: string[] }
): Promise<AdminCollection> {
  const { product_ids, ...colData } = updates;

  const { data: updated, error } = await supabase
    .from('collections')
    .update(colData)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;

  if (product_ids !== undefined) {
    await supabase.from('collection_products').delete().eq('collection_id', id);
    if (product_ids.length > 0) {
      const junctionRows = product_ids.map((pid, idx) => ({
        collection_id: id,
        product_id: pid,
        sort_order: idx,
      }));
      await supabase.from('collection_products').insert(junctionRows);
    }
  }

  return updated;
}
