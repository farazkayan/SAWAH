import { supabase, isSupabaseConfigured } from './supabase';
import { getMediaUrl, type AdminProduct } from './catalog';

export interface MerchantDestinationStatus {
  reportingContext: string;
  approvedCountries: string[];
  pendingCountries: string[];
  disapprovedCountries: string[];
}

export interface MerchantItemLevelIssue {
  code: string;
  severity: string;
  resolution: string;
  attribute: string;
  reportingContext: string;
  description: string;
  detail: string;
  documentation: string;
  applicableCountries: string[];
}

export interface MerchantProductControl {
  product_id: string;
  approved_for_sync: boolean;
  rights_confirmed: boolean;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  last_synced_at: string | null;
  last_payload_hash: string | null;
  last_sync_status: 'never' | 'synced' | 'failed' | 'deleted' | 'skipped' | 'invalid';
  last_sync_error: string | null;
  google_product_name: string | null;
  google_product_input_name: string | null;
  managed_offer_id: string | null;
  managed_by_integration: boolean;
  google_status: 'unknown' | 'pending' | 'approved' | 'disapproved' | 'limited';
  google_destination_statuses: MerchantDestinationStatus[];
  google_item_level_issues: MerchantItemLevelIssue[];
  google_creation_date: string | null;
  google_last_update_date: string | null;
  google_expiration_date: string | null;
  status_checked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MerchantSyncRun {
  id: string;
  trigger_source:
    | 'manual_sync_one'
    | 'manual_sync_all'
    | 'scheduled_cron'
    | 'status_refresh'
    | 'manual_delete';
  triggered_by: string | null;
  status:
    | 'queued'
    | 'running'
    | 'completed'
    | 'completed_with_errors'
    | 'failed'
    | 'cancelled';
  total_items: number;
  processed_items: number;
  succeeded_count: number;
  skipped_count: number;
  invalid_count: number;
  failed_count: number;
  deleted_count: number;
  batch_size: number;
  has_more: boolean;
  summary: Record<string, unknown>;
  error_message: string | null;
  started_at: string;
  finished_at: string | null;
  updated_at: string;
}

export interface MerchantSettings {
  id: number;
  scheduled_sync_enabled: boolean;
  schedule_cron: string;
  schedule_timezone: string;
  refresh_window_days: number;
  batch_size: number;
  max_concurrency: number;
  last_successful_run_at: string | null;
  last_run_id: string | null;
  updated_at: string;
}

export interface MerchantCatalogItem {
  product: AdminProduct;
  primaryImageUrl: string;
  control: MerchantProductControl | null;
  ipAdvisoryLabels: string[];
}

export interface MerchantPreviewResponse {
  success: boolean;
  dryRun: boolean;
  merchant: {
    accountId: string;
    dataSourceId: string;
    endpoint: string;
  };
  product: {
    id: string;
    slug: string;
    name: string;
    status: string;
    basePrice: number;
  };
  approval: {
    approvedForSync: boolean;
    rightsConfirmed: boolean;
    managedByIntegration: boolean;
    lastSyncedAt: string | null;
    lastSyncStatus: string;
    googleStatus: string;
  };
  validation: {
    valid: boolean;
    errors: Array<{ code: string; field: string; message: string }>;
    warnings: Array<{ code: string; field: string; message: string }>;
    imageChecks: Array<{
      imageId: string;
      url: string;
      isPrimary: boolean;
      ok: boolean;
      status: number | null;
      contentType: string | null;
      error?: string;
    }>;
  };
  payloadHash: string | null;
  payload: Record<string, unknown> | null;
}

export interface MerchantBulkBatchResponse {
  success: boolean;
  runId: string;
  status: string;
  hasMore: boolean;
  totalItems: number;
  processedItems: number;
  succeededCount: number;
  skippedCount: number;
  invalidCount: number;
  failedCount: number;
  deletedCount: number;
  batchResults: Array<{
    productId: string | null;
    offerId: string;
    operation: string;
    status: string;
    reason?: string;
    httpStatus?: number;
  }>;
}

const ADVISORY_IP_RULES: Array<{ label: string; pattern: RegExp }> = [
  {
    label: 'Automotive / Motorsport Brand',
    pattern:
      /\b(porsche|ferrari|lamborghini|bugatti|mclaren|mercedes|amg|bmw|audi|nissan|gt-?r|skyline|supra|toyota|honda|nsx|mazda|rx-?7|subaru|mitsubishi|aston\s+martin|koenigsegg|pagani|ford\s+gt|mustang|corvette|chevrolet|dodge|viper|bentley|rolls[\s-]royce|maserati|alfa\s+romeo|lotus|f1|formula\s*1|red\s+bull\s+racing|scuderia|le\s+mans|martini\s+racing|gulf\s+racing)\b/i,
  },
  {
    label: 'Anime / Character / Logo IP',
    pattern:
      /\b(naruto|one\s+piece|luffy|zoro|dragon\s+ball|goku|vegeta|attack\s+on\s+titan|aot|demon\s+slayer|jujutsu\s+kaisen|gojo|sukuna|bleach|ichigo|berserk|guts|evangelion|akira|ghibli|totoro|spirited\s+away|cowboy\s+bebop|death\s+note|chainsaw\s+man|pokemon|pikachu|marvel|spider[\s-]?man|batman|superman|star\s+wars|disney|pixar|nike|adidas|jordan|supreme|gucci|louis\s+vuitton|rolex|barcelona|real\s+madrid|manchester\s+united|arsenal|liverpool|chelsea|messi|ronaldo)\b/i,
  },
];

export function detectProductIpAdvisoryLabels(product: AdminProduct): string[] {
  const haystack = [
    product.name || '',
    product.slug || '',
    product.tagline || '',
    product.description || '',
  ].join(' ');

  const labels: string[] = [];
  for (const rule of ADVISORY_IP_RULES) {
    if (rule.pattern.test(haystack)) {
      labels.push(rule.label);
    }
  }
  return labels;
}

export function getNextDhakaRunIso(now: Date = new Date()): string {
  const next = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      20, // 20:00 UTC = 02:00 Asia/Dhaka
      0,
      0,
      0
    )
  );
  if (next.getTime() <= now.getTime()) {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  return next.toISOString();
}

function getMerchantEdgeFunctionUrl(): string {
  const base = (
    import.meta.env.VITE_SUPABASE_URL || 'https://iwfcwwzbijwanxyucwru.supabase.co'
  ).replace(/\/+$/, '');
  return `${base}/functions/v1/google-merchant-sync`;
}

async function invokeMerchantFunction<T>(body: Record<string, unknown>): Promise<T> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error('Administrator session expired. Please sign in again.');
  }

  const res = await fetch(getMerchantEdgeFunctionUrl(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Merchant sync request failed (HTTP ${res.status})`);
  }
  return data as T;
}

export async function fetchMerchantDashboardData(): Promise<{
  items: MerchantCatalogItem[];
  runs: MerchantSyncRun[];
  settings: MerchantSettings | null;
}> {
  if (!isSupabaseConfigured()) {
    return { items: [], runs: [], settings: null };
  }

  const [
    { data: products, error: prodErr },
    { data: controls, error: ctrlErr },
    { data: runs, error: runsErr },
    { data: settings, error: settingsErr },
  ] = await Promise.all([
    supabase
      .from('products')
      .select(`
        *,
        images:product_images(*)
      `)
      .eq('status', 'published')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false }),
    supabase.from('google_merchant_product_controls').select('*'),
    supabase
      .from('google_merchant_sync_runs')
      .select('*')
      .order('started_at', { ascending: false })
      .limit(25),
    supabase
      .from('google_merchant_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle(),
  ]);

  if (prodErr) throw prodErr;
  if (ctrlErr) throw ctrlErr;
  if (runsErr) throw runsErr;
  if (settingsErr) throw settingsErr;

  const controlsByProductId = new Map<string, MerchantProductControl>();
  for (const c of (controls || []) as MerchantProductControl[]) {
    controlsByProductId.set(c.product_id, c);
  }

  const items: MerchantCatalogItem[] = ((products || []) as AdminProduct[]).map((p) => {
    const sortedImages = [...(p.images || [])].sort((a, b) => {
      const orderDiff = (a.display_order ?? 0) - (b.display_order ?? 0);
      if (orderDiff !== 0) return orderDiff;
      return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
    });
    const primary = (p.images || []).find((i) => i.is_primary) || sortedImages[0];
    const primaryImageUrl = primary ? getMediaUrl(primary.storage_key) : '';

    return {
      product: { ...p, images: sortedImages },
      primaryImageUrl,
      control: controlsByProductId.get(p.id) || null,
      ipAdvisoryLabels: detectProductIpAdvisoryLabels(p),
    };
  });

  return {
    items,
    runs: (runs || []) as MerchantSyncRun[],
    settings: (settings as MerchantSettings) || null,
  };
}

export async function approveProductForMerchant(
  productId: string,
  reviewNotes: string
): Promise<void> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) {
    throw new Error('Administrator authentication required.');
  }

  const nowIso = new Date().toISOString();
  const { error } = await supabase.from('google_merchant_product_controls').upsert(
    {
      product_id: productId,
      approved_for_sync: true,
      rights_confirmed: true,
      reviewed_by: session.user.id,
      reviewed_at: nowIso,
      review_notes: reviewNotes.trim() || null,
    },
    { onConflict: 'product_id' }
  );

  if (error) throw error;
}

export interface MerchantBulkApproveResponse {
  success: boolean;
  action: 'approve_all_published';
  approvedCount: number;
  alreadyApprovedCount: number;
  skippedNonPublishedCount: number;
  failedCount: number;
  failures: Array<{
    productId: string;
    slug: string;
    error: string;
  }>;
}

export async function approveAllPublishedForMerchant(
  reviewNotes: string
): Promise<MerchantBulkApproveResponse> {
  return invokeMerchantFunction<MerchantBulkApproveResponse>({
    action: 'approve_all_published',
    confirm: true,
    rightsConfirmed: true,
    reviewNotes: reviewNotes.trim(),
  });
}

export async function revokeProductMerchantApproval(
  productId: string,
  reviewNotes?: string
): Promise<void> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) {
    throw new Error('Administrator authentication required.');
  }

  const nowIso = new Date().toISOString();
  const { error } = await supabase.from('google_merchant_product_controls').upsert(
    {
      product_id: productId,
      approved_for_sync: false,
      rights_confirmed: false,
      reviewed_by: session.user.id,
      reviewed_at: nowIso,
      ...(reviewNotes !== undefined ? { review_notes: reviewNotes.trim() || null } : {}),
    },
    { onConflict: 'product_id' }
  );

  if (error) throw error;
}

export async function updateMerchantSettings(
  updates: Partial<Pick<MerchantSettings, 'scheduled_sync_enabled' | 'refresh_window_days'>>
): Promise<MerchantSettings> {
  const { data, error } = await supabase
    .from('google_merchant_settings')
    .update(updates)
    .eq('id', 1)
    .select('*')
    .single();

  if (error) throw error;
  return data as MerchantSettings;
}

export async function previewMerchantProduct(
  productId: string
): Promise<MerchantPreviewResponse> {
  return invokeMerchantFunction<MerchantPreviewResponse>({
    action: 'preview',
    productId,
  });
}

export async function syncOneMerchantProduct(productId: string): Promise<{
  success: boolean;
  submittedOfferId: string;
  warnings: Array<{ code: string; message: string }>;
}> {
  return invokeMerchantFunction({
    action: 'sync_one',
    productId,
    confirm: true,
  });
}

export async function deleteManagedMerchantProduct(productId: string): Promise<{
  success: boolean;
  deletedOfferId: string;
}> {
  return invokeMerchantFunction({
    action: 'delete_managed',
    productId,
  });
}

export async function syncAllMerchantProductsBatch(options?: {
  runId?: string;
  batchSize?: number;
  force?: boolean;
}): Promise<MerchantBulkBatchResponse> {
  return invokeMerchantFunction<MerchantBulkBatchResponse>({
    action: 'sync_all',
    ...(options?.runId ? { runId: options.runId } : {}),
    ...(options?.batchSize ? { batchSize: options.batchSize } : {}),
    ...(options?.force ? { force: true } : {}),
  });
}

export async function refreshMerchantStatuses(): Promise<{
  success: boolean;
  googleProductsCount: number;
  matchedManagedCount: number;
  statusBreakdown: Record<string, number>;
}> {
  return invokeMerchantFunction({
    action: 'refresh_statuses',
  });
}
