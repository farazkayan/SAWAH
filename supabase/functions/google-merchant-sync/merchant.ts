/**
 * SAWAH Google Merchant API v1 — Core Mapping, Validation, OAuth, Retry & Status Module
 *
 * Pure, runtime-agnostic TypeScript module (Web Crypto + Fetch API) shared between:
 *   - Deno Supabase Edge Function (`supabase/functions/google-merchant-sync/index.ts`)
 *   - Node.js unit/integration test suite (`tests/google-merchant-sync.test.ts`)
 */

// ==============================================================================
// CONSTANTS & CONFIGURATION
// ==============================================================================

export const MERCHANT_ACCOUNT_ID = "5910526192";
export const MERCHANT_DATA_SOURCE_ID = "10796753105";
export const MERCHANT_DATA_SOURCE_RESOURCE =
  `accounts/${MERCHANT_ACCOUNT_ID}/dataSources/${MERCHANT_DATA_SOURCE_ID}`;

export const MERCHANT_API_BASE_URL =
  `https://merchantapi.googleapis.com/products/v1/accounts/${MERCHANT_ACCOUNT_ID}`;

export const MERCHANT_PRODUCT_INPUTS_INSERT_URL =
  `${MERCHANT_API_BASE_URL}/productInputs:insert?dataSource=${
    encodeURIComponent(MERCHANT_DATA_SOURCE_RESOURCE)
  }`;

export const MERCHANT_PRODUCTS_LIST_URL = `${MERCHANT_API_BASE_URL}/products`;

export const GOOGLE_OAUTH_SCOPE = "https://www.googleapis.com/auth/content";
export const DEFAULT_GOOGLE_TOKEN_URI = "https://oauth2.googleapis.com/token";

export const DEFAULT_STOREFRONT_SITE_URL = "https://sawah.farazkh.dev";
export const DEFAULT_MEDIA_WORKER_URL =
  "https://sawah-media.farazkayanhaque-official.workers.dev";

export const DEFAULT_CONTENT_LANGUAGE = "en" as const;
export const DEFAULT_FEED_LABEL = "BD" as const;

export const MAX_ADDITIONAL_IMAGES = 10;
export const MAX_TITLE_LENGTH = 150;
export const MAX_DESCRIPTION_LENGTH = 5000;
export const MIN_DESCRIPTION_LENGTH = 20;
export const MIN_IMAGE_DIMENSION_PX = 100;
export const RECOMMENDED_IMAGE_DIMENSION_PX = 800;

export const DEFAULT_REFRESH_WINDOW_DAYS = 25;
export const EXPIRATION_LEAD_DAYS = 5;
export const DEFAULT_BATCH_SIZE = 15;
export const DEFAULT_MAX_CONCURRENCY = 3;
export const STALE_RUN_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

export const INITIAL_VERIFIED_PRODUCT_ID =
  "4ee6bf7b-50f3-4bef-97f9-1c758af52aac";

const ALLOWED_IMAGE_MIME_TYPES = new Set<string>([
  "image/webp",
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
]);

const PLACEHOLDER_DESCRIPTION_PATTERNS: RegExp[] = [
  /\blorem\s+ipsum\b/i,
  /\b(?:todo|tbd|placeholder|coming\s+soon)\b/i,
  /^\s*(?:test|sample|demo|asdf|n\/a|none)\s*$/i,
];

/**
 * Advisory IP/trademark keyword heuristics for admin review warnings.
 * IMPORTANT: Matching or not matching these patterns NEVER determines legal safety.
 * Final rights confirmation is always the responsibility of the SAWAH administrator.
 */
const ADVISORY_IP_PATTERNS: Array<{ category: string; pattern: RegExp }> = [
  {
    category: "Automotive / Motorsport Brand",
    pattern:
      /\b(porsche|ferrari|lamborghini|bugatti|mclaren|mercedes|amg|bmw|audi|nissan|gt-?r|skyline|supra|toyota|honda|nsx|mazda|rx-?7|subaru|mitsubishi|aston\s+martin|koenigsegg|pagani|ford\s+gt|mustang|corvette|chevrolet|dodge|viper|bentley|rolls[\s-]royce|maserati|alfa\s+romeo|lotus|f1|formula\s*1|red\s+bull\s+racing|scuderia|le\s+mans|martini\s+racing|gulf\s+racing)\b/i,
  },
  {
    category: "Anime / Manga / Entertainment IP",
    pattern:
      /\b(naruto|one\s+piece|luffy|zoro|dragon\s+ball|goku|vegeta|attack\s+on\s+titan|aot|demon\s+slayer|jujutsu\s+kaisen|gojo|sukuna|bleach|ichigo|berserk|guts|evangelion|akira|ghibli|totoro|spirited\s+away|cowboy\s+bebop|death\s+note|chainsaw\s+man|pokemon|pikachu|marvel|spider[\s-]?man|batman|superman|star\s+wars|disney|pixar|nike|adidas|jordan|supreme|gucci|louis\s+vuitton|rolex|barcelona|real\s+madrid|manchester\s+united|arsenal|liverpool|chelsea|messi|ronaldo)\b/i,
  },
];

// ==============================================================================
// TYPES
// ==============================================================================

export interface DbProductImage {
  id: string;
  product_id: string;
  storage_key: string;
  alt_text: string | null;
  display_order: number | null;
  is_primary: boolean | null;
  content_type?: string | null;
  file_size_bytes?: number | null;
  width?: number | null;
  height?: number | null;
  created_at?: string | null;
}

export interface DbProduct {
  id: string;
  slug: string;
  name: string;
  tagline?: string | null;
  description: string | null;
  base_price: number;
  status: string;
  dimensions?: string | null;
  finish?: string | null;
  orientation?: string | null;
  attributes?: Record<string, unknown> | null;
  product_images?: DbProductImage[] | null;
}

export interface DbMerchantControl {
  product_id: string;
  approved_for_sync: boolean;
  rights_confirmed: boolean;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  review_notes?: string | null;
  last_synced_at?: string | null;
  last_payload_hash?: string | null;
  last_sync_status?: string | null;
  last_sync_error?: string | null;
  google_product_name?: string | null;
  google_product_input_name?: string | null;
  managed_offer_id?: string | null;
  managed_by_integration: boolean;
  google_status?: string | null;
  google_destination_statuses?: unknown[];
  google_item_level_issues?: unknown[];
  google_creation_date?: string | null;
  google_last_update_date?: string | null;
  google_expiration_date?: string | null;
  status_checked_at?: string | null;
}

export interface MerchantPrice {
  amountMicros: string;
  currencyCode: "BDT";
}

export interface MerchantProductAttributes {
  title: string;
  description: string;
  link: string;
  imageLink: string;
  additionalImageLinks?: string[];
  availability: "IN_STOCK";
  condition: "NEW";
  price: MerchantPrice;
  brand: "SAWAH";
  identifierExists: false;
}

export interface MerchantProductInput {
  offerId: string;
  contentLanguage: "en";
  feedLabel: "BD";
  productAttributes: MerchantProductAttributes;
}

export interface ValidationIssue {
  code: string;
  field: string;
  message: string;
}

export interface ImageCheckResult {
  imageId: string;
  storageKey: string;
  url: string;
  isPrimary: boolean;
  ok: boolean;
  status: number | null;
  contentType: string | null;
  contentLength: number | null;
  methodUsed: "HEAD" | "GET" | "NONE";
  error?: string;
}

export interface ProductMappingResult {
  valid: boolean;
  payload: MerchantProductInput | null;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  selectedPrimaryImage: {
    id: string;
    storageKey: string;
    url: string;
    altText: string;
    width: number | null;
    height: number | null;
  } | null;
  additionalImages: Array<{
    id: string;
    storageKey: string;
    url: string;
    altText: string;
  }>;
}

export interface ServiceAccountCredentials {
  type?: string;
  project_id?: string;
  private_key_id?: string;
  private_key: string;
  client_email: string;
  token_uri?: string;
}

export interface CachedAccessToken {
  accessToken: string;
  expiresAtMs: number;
  clientEmail: string;
}

export type NormalizedGoogleStatus =
  | "unknown"
  | "pending"
  | "approved"
  | "disapproved"
  | "limited";

export interface ParsedDestinationStatus {
  reportingContext: string;
  approvedCountries: string[];
  pendingCountries: string[];
  disapprovedCountries: string[];
}

export interface ParsedItemLevelIssue {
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

export interface ParsedGoogleProductStatus {
  name: string;
  offerId: string;
  contentLanguage: string;
  feedLabel: string;
  normalizedStatus: NormalizedGoogleStatus;
  destinationStatuses: ParsedDestinationStatus[];
  itemLevelIssues: ParsedItemLevelIssue[];
  creationDate: string | null;
  lastUpdateDate: string | null;
  googleExpirationDate: string | null;
}

// ==============================================================================
// VALIDATION, SECURITY & GUARD HELPERS
// ==============================================================================

export function isValidUUID(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      .test(value)
  );
}

/**
 * Constant-time string comparison for cron secret authentication.
 */
export function verifyCronSecret(
  provided: string | null | undefined,
  expected: string | null | undefined,
): boolean {
  if (!provided || !expected) return false;
  const a = new TextEncoder().encode(provided.trim());
  const b = new TextEncoder().encode(expected.trim());
  if (a.length === 0 || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Checks whether a product is explicitly approved and rights-confirmed for Merchant Center sync.
 */
export function isProductApprovedForSync(
  control: Pick<DbMerchantControl, "approved_for_sync" | "rights_confirmed"> | null | undefined,
): boolean {
  return Boolean(control?.approved_for_sync && control?.rights_confirmed);
}

/**
 * Partition products for the admin-only `approve_all_published` action:
 *   - Selects ONLY `status === 'published'` products not already approved & rights-confirmed.
 *   - Explicitly skips `draft`, `archived`, and already-approved products.
 *   - Advisory IP warnings never block selection.
 */
export function selectProductsForBulkApproval(
  products: Array<Pick<DbProduct, "id" | "slug" | "status">>,
  controlsByProductId: Map<
    string,
    Pick<DbMerchantControl, "approved_for_sync" | "rights_confirmed">
  >,
): {
  toApprove: Array<Pick<DbProduct, "id" | "slug" | "status">>;
  alreadyApprovedCount: number;
  skippedNonPublishedCount: number;
} {
  const toApprove: Array<Pick<DbProduct, "id" | "slug" | "status">> = [];
  let alreadyApprovedCount = 0;
  let skippedNonPublishedCount = 0;

  for (const product of products) {
    if (product.status !== "published") {
      skippedNonPublishedCount += 1;
      continue;
    }
    const control = controlsByProductId.get(product.id);
    if (isProductApprovedForSync(control)) {
      alreadyApprovedCount += 1;
      continue;
    }
    toApprove.push(product);
  }

  return {
    toApprove,
    alreadyApprovedCount,
    skippedNonPublishedCount,
  };
}

/**
 * Checks whether a previously managed product is eligible for controlled deletion.
 * Only products explicitly created/managed by this integration may ever be deleted.
 */
export function isEligibleForControlledDeletion(
  product: Pick<DbProduct, "status"> | null | undefined,
  control: Pick<
    DbMerchantControl,
    "approved_for_sync" | "rights_confirmed" | "managed_by_integration" | "managed_offer_id"
  > | null | undefined,
): boolean {
  if (!control || !control.managed_by_integration || !control.managed_offer_id) {
    return false;
  }
  if (!product) {
    return true;
  }
  const isPublished = product.status === "published";
  const isApproved = isProductApprovedForSync(control);
  return !isPublished || !isApproved;
}

/**
 * Advisory IP/trademark warning labels for admin review UI and preview output.
 */
export function detectIpReviewWarnings(
  product: Pick<DbProduct, "name" | "slug" | "tagline" | "description">,
): ValidationIssue[] {
  const haystack = [
    product.name || "",
    product.slug || "",
    product.tagline || "",
    product.description || "",
  ].join(" ");

  const warnings: ValidationIssue[] = [];
  for (const rule of ADVISORY_IP_PATTERNS) {
    const match = haystack.match(rule.pattern);
    if (match) {
      warnings.push({
        code: "IP_TRADEMARK_REVIEW_ADVISORY",
        field: "rights_confirmed",
        message:
          `Advisory (${rule.category}): matched "${match[0]}". Verify commercial ownership or licensing before approving. Absence of a warning does not guarantee legal clearance.`,
      });
    }
  }
  return warnings;
}

/**
 * Convert BDT price (e.g. 499) into Google Merchant API integer micros string ("499000000").
 */
export function priceToAmountMicros(basePrice: number): string | null {
  if (
    typeof basePrice !== "number" ||
    !Number.isFinite(basePrice) ||
    basePrice <= 0
  ) {
    return null;
  }
  const micros = Math.round(basePrice * 1_000_000);
  if (!Number.isSafeInteger(micros) || micros <= 0) {
    return null;
  }
  return String(micros);
}

/**
 * Build the canonical storefront product landing page URL.
 */
export function buildCanonicalProductLink(
  slug: string,
  siteUrl: string = DEFAULT_STOREFRONT_SITE_URL,
): string {
  const cleanSite = siteUrl.replace(/\/+$/, "");
  const cleanSlug = slug.trim().replace(/^\/+|\/+$/g, "");
  return `${cleanSite}/products/${encodeURIComponent(cleanSlug)}`;
}

/**
 * Build the deterministic Merchant API v1 productInput resource ID (`en~BD~<offerId>`).
 */
export function buildProductInputId(
  offerId: string,
  contentLanguage: string = DEFAULT_CONTENT_LANGUAGE,
  feedLabel: string = DEFAULT_FEED_LABEL,
): string {
  return `${contentLanguage}~${feedLabel}~${offerId.trim()}`;
}

export function buildProductInputDeleteUrl(
  offerId: string,
  contentLanguage: string = DEFAULT_CONTENT_LANGUAGE,
  feedLabel: string = DEFAULT_FEED_LABEL,
): string {
  const inputId = buildProductInputId(offerId, contentLanguage, feedLabel);
  return `${MERCHANT_API_BASE_URL}/productInputs/${encodeURIComponent(inputId)}?dataSource=${
    encodeURIComponent(MERCHANT_DATA_SOURCE_RESOURCE)
  }`;
}

/**
 * Compute a deterministic SHA-256 hex digest of a MerchantProductInput payload
 * so unchanged products can be skipped during automated sync runs.
 */
function canonicalizeJson(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeJson);
  }
  if (value && typeof value === "object") {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) {
        sorted[key] = canonicalizeJson(v);
      }
    }
    return sorted;
  }
  return value;
}

export async function computePayloadHash(
  payload: MerchantProductInput,
): Promise<string> {
  const canonical = JSON.stringify(canonicalizeJson(payload));
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(canonical),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Determine whether an unchanged synced product still requires a refresh
 * to avoid Merchant Center's 30-day product expiration.
 */
export function needsExpirationRefresh(
  lastSyncedAt: string | null | undefined,
  googleExpirationDate: string | null | undefined,
  refreshWindowDays: number = DEFAULT_REFRESH_WINDOW_DAYS,
  nowMs: number = Date.now(),
): { refreshRequired: boolean; reason: string | null } {
  if (!lastSyncedAt) {
    return { refreshRequired: true, reason: "Never synced previously" };
  }

  const syncedMs = Date.parse(lastSyncedAt);
  if (!Number.isFinite(syncedMs)) {
    return { refreshRequired: true, reason: "Invalid last_synced_at timestamp" };
  }

  const windowMs = Math.max(1, refreshWindowDays) * 24 * 60 * 60 * 1000;
  if (nowMs - syncedMs >= windowMs) {
    return {
      refreshRequired: true,
      reason: `Approaching 30-day Merchant expiration (last synced >= ${refreshWindowDays} days ago)`,
    };
  }

  if (googleExpirationDate) {
    const expMs = Date.parse(googleExpirationDate);
    if (Number.isFinite(expMs)) {
      const leadMs = EXPIRATION_LEAD_DAYS * 24 * 60 * 60 * 1000;
      if (expMs - nowMs <= leadMs) {
        return {
          refreshRequired: true,
          reason: `Google expiration date (${googleExpirationDate}) is within ${EXPIRATION_LEAD_DAYS} days`,
        };
      }
    }
  }

  return { refreshRequired: false, reason: null };
}

/**
 * Compute the next 02:00 Asia/Dhaka (20:00 UTC) scheduled run ISO timestamp.
 */
export function getNextDhakaScheduledRun(now: Date = new Date()): string {
  const next = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    20, // 20:00 UTC = 02:00 Asia/Dhaka (UTC+6, no DST)
    0,
    0,
    0,
  ));
  if (next.getTime() <= now.getTime()) {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  return next.toISOString();
}

// ==============================================================================
// IMAGE RESOLUTION & PRODUCT MAPPING
// ==============================================================================

export function resolvePermanentProductImageUrl(
  storageKey: string | null | undefined,
  mediaWorkerUrl: string = DEFAULT_MEDIA_WORKER_URL,
): { ok: true; url: string; normalizedKey: string } | {
  ok: false;
  reason: string;
} {
  if (typeof storageKey !== "string" || storageKey.trim().length === 0) {
    return { ok: false, reason: "storage_key is empty or missing." };
  }

  const raw = storageKey.trim();
  const lower = raw.toLowerCase();

  if (lower.startsWith("blob:") || lower.startsWith("data:")) {
    return {
      ok: false,
      reason: "blob: and data: URLs are not permitted for Merchant Center.",
    };
  }

  if (
    lower.includes("backblazeb2.com") ||
    lower.includes("x-amz-signature") ||
    lower.includes("x-amz-credential") ||
    lower.includes("x-amz-expires")
  ) {
    return {
      ok: false,
      reason:
        "Direct or presigned Backblaze B2 / S3 URLs are not permitted. Use the Cloudflare Worker URL.",
    };
  }

  if (
    lower.includes("/storage/v1/object/") ||
    lower.includes(".supabase.co/storage")
  ) {
    return {
      ok: false,
      reason: "Supabase Storage URLs are not permitted for catalogue images.",
    };
  }

  if (/[\x00-\x1F\x7F]/.test(raw)) {
    return { ok: false, reason: "storage_key contains invalid control characters." };
  }

  const workerBase = mediaWorkerUrl.trim().replace(/\/+$/, "");
  let parsedWorkerBase: URL;
  try {
    parsedWorkerBase = new URL(workerBase);
  } catch {
    return { ok: false, reason: "Configured MEDIA_WORKER_URL is invalid." };
  }

  if (parsedWorkerBase.protocol !== "https:") {
    return { ok: false, reason: "MEDIA_WORKER_URL must use HTTPS." };
  }

  let relativeKey = raw;

  if (lower.startsWith("http://") || lower.startsWith("https://")) {
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      return { ok: false, reason: "storage_key contains a malformed URL." };
    }

    if (parsed.protocol !== "https:") {
      return { ok: false, reason: "Image URL must use HTTPS." };
    }

    if (parsed.origin !== parsedWorkerBase.origin) {
      return {
        ok: false,
        reason:
          `Image URL origin (${parsed.origin}) does not match the authorized SAWAH media worker (${parsedWorkerBase.origin}).`,
      };
    }

    if (parsed.search || parsed.hash) {
      return {
        ok: false,
        reason: "Image URL must not contain query parameters or fragments.",
      };
    }

    relativeKey = parsed.pathname.replace(/^\/+/, "");
  } else {
    if (raw.includes("?") || raw.includes("#")) {
      return {
        ok: false,
        reason: "storage_key must not contain query parameters or fragments.",
      };
    }

    if (lower.startsWith("/images/") || lower.startsWith("images/")) {
      return {
        ok: false,
        reason:
          "Local static fallback paths (/images/...) are not allowed as B2 product_images keys.",
      };
    }

    relativeKey = raw.replace(/^\/+/, "");
  }

  if (relativeKey.length === 0) {
    return { ok: false, reason: "storage_key resolves to an empty path." };
  }

  const segments = relativeKey.split("/");
  for (const seg of segments) {
    if (seg.length === 0 || seg === "." || seg === ".." || seg.includes("\\")) {
      return {
        ok: false,
        reason: "storage_key contains invalid path segments or traversal.",
      };
    }
  }

  const encodedPath = segments.map((s) => encodeURIComponent(s)).join("/");
  return {
    ok: true,
    url: `${workerBase}/${encodedPath}`,
    normalizedKey: relativeKey,
  };
}

export function sortProductImages(images: DbProductImage[]): DbProductImage[] {
  return [...images].sort((a, b) => {
    const orderA = a.display_order ?? 0;
    const orderB = b.display_order ?? 0;
    if (orderA !== orderB) return orderA - orderB;
    return (
      new Date(a.created_at || 0).getTime() -
      new Date(b.created_at || 0).getTime()
    );
  });
}

export function selectPrimaryAndAdditionalImages(
  rawImages: DbProductImage[],
): {
  primary: DbProductImage | null;
  additional: DbProductImage[];
} {
  if (!Array.isArray(rawImages) || rawImages.length === 0) {
    return { primary: null, additional: [] };
  }

  const sorted = sortProductImages(rawImages);
  const primary = rawImages.find((img) => Boolean(img.is_primary)) ??
    sorted[0] ?? null;

  const additional = primary
    ? sorted.filter((img) => img.id !== primary.id)
    : [];

  return { primary, additional };
}

export function buildValidatedDescription(
  rawDescription: string | null | undefined,
  rawTagline: string | null | undefined,
): { ok: true; description: string } | { ok: false; error: ValidationIssue } {
  const desc = typeof rawDescription === "string"
    ? rawDescription.replace(/\s+/g, " ").trim()
    : "";

  if (desc.length === 0) {
    return {
      ok: false,
      error: {
        code: "DESCRIPTION_EMPTY",
        field: "productAttributes.description",
        message:
          "Product description is empty. Populate a clear, accurate product description before syncing to Google Merchant Center.",
      },
    };
  }

  if (desc.length < MIN_DESCRIPTION_LENGTH) {
    return {
      ok: false,
      error: {
        code: "DESCRIPTION_TOO_SHORT",
        field: "productAttributes.description",
        message:
          `Product description is too short (${desc.length} chars; minimum ${MIN_DESCRIPTION_LENGTH} chars). Provide an accurate description of the framed product.`,
      },
    };
  }

  for (const pattern of PLACEHOLDER_DESCRIPTION_PATTERNS) {
    if (pattern.test(desc)) {
      return {
        ok: false,
        error: {
          code: "DESCRIPTION_PLACEHOLDER_OR_MISLEADING",
          field: "productAttributes.description",
          message:
            "Product description appears to contain placeholder or non-production text. Update it before syncing.",
        },
      };
    }
  }

  const tagline = typeof rawTagline === "string"
    ? rawTagline.replace(/\s+/g, " ").trim()
    : "";

  let combined = desc;
  if (
    tagline.length > 0 &&
    !desc.toLowerCase().includes(tagline.toLowerCase())
  ) {
    const candidate = `${desc} ${tagline}`;
    if (candidate.length <= MAX_DESCRIPTION_LENGTH) {
      combined = candidate;
    }
  }

  if (combined.length > MAX_DESCRIPTION_LENGTH) {
    combined = combined.slice(0, MAX_DESCRIPTION_LENGTH).trim();
  }

  return { ok: true, description: combined };
}

export function mapProductToMerchantInput(
  product: DbProduct,
  options?: {
    siteUrl?: string;
    mediaWorkerUrl?: string;
  },
): ProductMappingResult {
  const siteUrl = options?.siteUrl || DEFAULT_STOREFRONT_SITE_URL;
  const mediaWorkerUrl = options?.mediaWorkerUrl || DEFAULT_MEDIA_WORKER_URL;

  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [...detectIpReviewWarnings(product)];

  if (product.status !== "published") {
    errors.push({
      code: "PRODUCT_NOT_PUBLISHED",
      field: "status",
      message:
        `Product status is "${product.status}". Only products with status = 'published' may be synced.`,
    });
  }

  const offerId = typeof product.slug === "string" ? product.slug.trim() : "";
  if (offerId.length === 0) {
    errors.push({
      code: "OFFER_ID_MISSING",
      field: "offerId",
      message: "Product slug is empty; cannot derive offerId or canonical link.",
    });
  } else if (offerId.length > 50) {
    errors.push({
      code: "OFFER_ID_TOO_LONG",
      field: "offerId",
      message:
        `Product slug "${offerId}" exceeds Google Merchant Center's 50-character offerId limit (${offerId.length} chars).`,
    });
  }

  const title = typeof product.name === "string"
    ? product.name.replace(/\s+/g, " ").trim()
    : "";
  if (title.length === 0) {
    errors.push({
      code: "TITLE_MISSING",
      field: "productAttributes.title",
      message: "Product name is empty.",
    });
  } else if (title.length > MAX_TITLE_LENGTH) {
    errors.push({
      code: "TITLE_TOO_LONG",
      field: "productAttributes.title",
      message:
        `Product title exceeds ${MAX_TITLE_LENGTH} characters (${title.length} chars).`,
    });
  }

  const descResult = buildValidatedDescription(
    product.description,
    product.tagline,
  );
  let description = "";
  if (descResult.ok) {
    description = descResult.description;
  } else {
    errors.push(descResult.error);
  }

  const amountMicros = priceToAmountMicros(product.base_price);
  if (!amountMicros) {
    errors.push({
      code: "PRICE_INVALID",
      field: "productAttributes.price",
      message:
        `Invalid base_price (${String(product.base_price)}). Must be a positive number in BDT.`,
    });
  }

  const rawImages = Array.isArray(product.product_images)
    ? product.product_images
    : [];
  const { primary, additional } = selectPrimaryAndAdditionalImages(rawImages);

  let selectedPrimaryImage: ProductMappingResult["selectedPrimaryImage"] = null;
  let primaryImageUrl = "";

  if (!primary) {
    errors.push({
      code: "PRIMARY_IMAGE_MISSING",
      field: "productAttributes.imageLink",
      message:
        "Product has no product_images records. At least one permanent image is required.",
    });
  } else {
    const resolved = resolvePermanentProductImageUrl(
      primary.storage_key,
      mediaWorkerUrl,
    );
    if (!resolved.ok) {
      errors.push({
        code: "PRIMARY_IMAGE_INVALID_URL",
        field: "productAttributes.imageLink",
        message: `Primary image (${primary.id}) rejected: ${resolved.reason}`,
      });
    } else {
      primaryImageUrl = resolved.url;
      selectedPrimaryImage = {
        id: primary.id,
        storageKey: primary.storage_key,
        url: resolved.url,
        altText: (primary.alt_text || "").trim(),
        width: typeof primary.width === "number" ? primary.width : null,
        height: typeof primary.height === "number" ? primary.height : null,
      };

      if (
        typeof primary.width === "number" &&
        typeof primary.height === "number"
      ) {
        if (
          primary.width < MIN_IMAGE_DIMENSION_PX ||
          primary.height < MIN_IMAGE_DIMENSION_PX
        ) {
          errors.push({
            code: "PRIMARY_IMAGE_TOO_SMALL",
            field: "productAttributes.imageLink",
            message:
              `Primary image dimensions (${primary.width}x${primary.height}px) are below Google Merchant Center's ${MIN_IMAGE_DIMENSION_PX}x${MIN_IMAGE_DIMENSION_PX}px minimum.`,
          });
        } else if (
          primary.width < RECOMMENDED_IMAGE_DIMENSION_PX ||
          primary.height < RECOMMENDED_IMAGE_DIMENSION_PX
        ) {
          warnings.push({
            code: "PRIMARY_IMAGE_BELOW_RECOMMENDED_SIZE",
            field: "productAttributes.imageLink",
            message:
              `Primary image dimensions (${primary.width}x${primary.height}px) are below Google's recommended ${RECOMMENDED_IMAGE_DIMENSION_PX}x${RECOMMENDED_IMAGE_DIMENSION_PX}px.`,
          });
        }
      }
    }
  }

  const validAdditionalImages: ProductMappingResult["additionalImages"] = [];
  const seenUrls = new Set<string>(primaryImageUrl ? [primaryImageUrl] : []);

  for (const img of additional) {
    if (validAdditionalImages.length >= MAX_ADDITIONAL_IMAGES) {
      warnings.push({
        code: "ADDITIONAL_IMAGES_TRUNCATED",
        field: "productAttributes.additionalImageLinks",
        message:
          `Product has more than ${MAX_ADDITIONAL_IMAGES} additional images; only the first ${MAX_ADDITIONAL_IMAGES} valid images are included.`,
      });
      break;
    }

    const resolved = resolvePermanentProductImageUrl(
      img.storage_key,
      mediaWorkerUrl,
    );
    if (!resolved.ok) {
      warnings.push({
        code: "ADDITIONAL_IMAGE_SKIPPED",
        field: "productAttributes.additionalImageLinks",
        message: `Additional image (${img.id}) skipped: ${resolved.reason}`,
      });
      continue;
    }

    if (seenUrls.has(resolved.url)) {
      continue;
    }
    seenUrls.add(resolved.url);

    validAdditionalImages.push({
      id: img.id,
      storageKey: img.storage_key,
      url: resolved.url,
      altText: (img.alt_text || "").trim(),
    });
  }

  if (selectedPrimaryImage) {
    const primaryAlt = selectedPrimaryImage.altText.toLowerCase();
    const mentionsFramedMockup =
      /\b(framed|mockup|mock-up|lifestyle|wall|in\s+frame)\b/i.test(primaryAlt);

    if (!mentionsFramedMockup) {
      warnings.push({
        code: "PRIMARY_IMAGE_CSS_FRAME_MISMATCH_RISK",
        field: "productAttributes.imageLink",
        message:
          "Storefront renders the primary image inside a CSS frame overlay (FramePreview.tsx) that Google Merchant Center cannot see. Visually verify that `imageLink` depicts the actual framed product rather than raw unframed artwork.",
      });
    }
  }

  if (errors.length > 0) {
    return {
      valid: false,
      payload: null,
      errors,
      warnings,
      selectedPrimaryImage,
      additionalImages: validAdditionalImages,
    };
  }

  const productAttributes: MerchantProductAttributes = {
    title,
    description,
    link: buildCanonicalProductLink(offerId, siteUrl),
    imageLink: primaryImageUrl,
    ...(validAdditionalImages.length > 0
      ? { additionalImageLinks: validAdditionalImages.map((i) => i.url) }
      : {}),
    availability: "IN_STOCK",
    condition: "NEW",
    price: {
      amountMicros: amountMicros!,
      currencyCode: "BDT",
    },
    brand: "SAWAH",
    identifierExists: false,
  };

  const payload: MerchantProductInput = {
    offerId,
    contentLanguage: DEFAULT_CONTENT_LANGUAGE,
    feedLabel: DEFAULT_FEED_LABEL,
    productAttributes,
  };

  return {
    valid: true,
    payload,
    errors,
    warnings,
    selectedPrimaryImage,
    additionalImages: validAdditionalImages,
  };
}

// ==============================================================================
// IMAGE URL ACCESSIBILITY VERIFICATION
// ==============================================================================

export async function verifyImageAccessibility(
  image: { id: string; storageKey: string; url: string; isPrimary: boolean },
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 8000,
): Promise<ImageCheckResult> {
  const attempt = async (
    method: "HEAD" | "GET",
  ): Promise<{
    ok: boolean;
    status: number;
    contentType: string | null;
    contentLength: number | null;
  }> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const headers: Record<string, string> = {
        "User-Agent": "Googlebot-Image/1.0",
      };
      if (method === "GET") {
        headers["Range"] = "bytes=0-0";
      }
      const res = await fetchImpl(image.url, {
        method,
        headers,
        redirect: "follow",
        signal: controller.signal,
      });
      if (method === "GET" && res.body) {
        try {
          await res.body.cancel();
        } catch {
          // ignore cancel errors
        }
      }
      const rawContentType = res.headers.get("content-type");
      const contentType = rawContentType
        ? rawContentType.split(";")[0].trim().toLowerCase()
        : null;
      const rawLen = res.headers.get("content-length");
      const contentLength = rawLen !== null && /^\d+$/.test(rawLen.trim())
        ? Number(rawLen.trim())
        : null;

      return {
        ok: res.status === 200 || res.status === 206,
        status: res.status,
        contentType,
        contentLength,
      };
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let result = await attempt("HEAD");
    let methodUsed: "HEAD" | "GET" = "HEAD";

    if (!result.ok && result.status === 405) {
      result = await attempt("GET");
      methodUsed = "GET";
    }

    if (!result.ok) {
      return {
        imageId: image.id,
        storageKey: image.storageKey,
        url: image.url,
        isPrimary: image.isPrimary,
        ok: false,
        status: result.status,
        contentType: result.contentType,
        contentLength: result.contentLength,
        methodUsed,
        error: `Image URL returned HTTP ${result.status}.`,
      };
    }

    if (
      !result.contentType ||
      !ALLOWED_IMAGE_MIME_TYPES.has(result.contentType)
    ) {
      return {
        imageId: image.id,
        storageKey: image.storageKey,
        url: image.url,
        isPrimary: image.isPrimary,
        ok: false,
        status: result.status,
        contentType: result.contentType,
        contentLength: result.contentLength,
        methodUsed,
        error:
          `Unsupported Content-Type "${result.contentType || "missing"}". Expected WebP, JPEG, PNG, or GIF.`,
      };
    }

    return {
      imageId: image.id,
      storageKey: image.storageKey,
      url: image.url,
      isPrimary: image.isPrimary,
      ok: true,
      status: result.status,
      contentType: result.contentType,
      contentLength: result.contentLength,
      methodUsed,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Network request failed";
    return {
      imageId: image.id,
      storageKey: image.storageKey,
      url: image.url,
      isPrimary: image.isPrimary,
      ok: false,
      status: null,
      contentType: null,
      contentLength: null,
      methodUsed: "NONE",
      error: `Failed to reach image URL: ${message}`,
    };
  }
}

// ==============================================================================
// RETRY WITH EXPONENTIAL BACKOFF & CONTROLLED CONCURRENCY
// ==============================================================================

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  sleepImpl?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 ||
    status === 504;
}

export async function fetchWithRetry(
  url: string,
  init: RequestInit,
  fetchImpl: typeof fetch = fetch,
  options?: RetryOptions,
): Promise<{ response: Response; attempts: number }> {
  const maxRetries = options?.maxRetries ?? 3;
  const baseDelayMs = options?.baseDelayMs ?? 400;
  const maxDelayMs = options?.maxDelayMs ?? 8000;
  const sleep = options?.sleepImpl ?? defaultSleep;

  let attempts = 0;
  let lastError: unknown = null;

  while (attempts <= maxRetries) {
    attempts += 1;
    try {
      const response = await fetchImpl(url, init);
      if (!isRetryableStatus(response.status) || attempts > maxRetries) {
        return { response, attempts };
      }

      // Respect Retry-After header when present
      let delayMs = Math.min(
        maxDelayMs,
        baseDelayMs * Math.pow(2, attempts - 1),
      );
      const retryAfter = response.headers.get("retry-after");
      if (retryAfter && /^\d+$/.test(retryAfter.trim())) {
        delayMs = Math.min(maxDelayMs, Number(retryAfter.trim()) * 1000);
      }

      // Cancel unused response body before retrying
      if (response.body) {
        try {
          await response.body.cancel();
        } catch {
          // ignore
        }
      }

      await sleep(delayMs);
    } catch (err) {
      lastError = err;
      if (attempts > maxRetries) {
        throw err;
      }
      const delayMs = Math.min(
        maxDelayMs,
        baseDelayMs * Math.pow(2, attempts - 1),
      );
      await sleep(delayMs);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Request failed after retries");
}

/**
 * Process items with bounded concurrency, preserving order and isolating individual failures.
 */
export async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (items.length === 0) return [];
  const limit = Math.max(1, Math.min(concurrency, items.length));
  const results = new Array<R>(items.length);
  let cursor = 0;

  const runner = async () => {
    while (true) {
      const idx = cursor;
      cursor += 1;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  };

  await Promise.all(Array.from({ length: limit }, () => runner()));
  return results;
}

// ==============================================================================
// GOOGLE SERVICE ACCOUNT JWT OAUTH (WEB CRYPTO RS256)
// ==============================================================================

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlEncodeJson(obj: Record<string, unknown>): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  return base64UrlEncodeBytes(bytes);
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const normalized = pem
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");

  if (!normalized) {
    throw new Error("Service account private key is empty or malformed.");
  }

  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function parseServiceAccountJson(
  rawJson: string | undefined,
): ServiceAccountCredentials {
  if (!rawJson || rawJson.trim().length === 0) {
    throw new Error(
      "GOOGLE_SERVICE_ACCOUNT_JSON secret is not configured in the Edge Function environment.",
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON must be a JSON object.");
  }

  const creds = parsed as Record<string, unknown>;
  if (
    typeof creds.client_email !== "string" ||
    creds.client_email.trim().length === 0
  ) {
    throw new Error("Service account JSON is missing client_email.");
  }

  if (
    typeof creds.private_key !== "string" ||
    !creds.private_key.includes("PRIVATE KEY")
  ) {
    throw new Error("Service account JSON is missing a valid private_key.");
  }

  return {
    type: typeof creds.type === "string" ? creds.type : undefined,
    project_id: typeof creds.project_id === "string"
      ? creds.project_id
      : undefined,
    private_key_id: typeof creds.private_key_id === "string"
      ? creds.private_key_id
      : undefined,
    private_key: creds.private_key,
    client_email: creds.client_email.trim(),
    token_uri:
      typeof creds.token_uri === "string" && creds.token_uri.trim().length > 0
        ? creds.token_uri.trim()
        : DEFAULT_GOOGLE_TOKEN_URI,
  };
}

export async function createSignedServiceAccountJwt(
  credentials: ServiceAccountCredentials,
  scope: string = GOOGLE_OAUTH_SCOPE,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<string> {
  const tokenUri = credentials.token_uri || DEFAULT_GOOGLE_TOKEN_URI;

  const header: Record<string, unknown> = {
    alg: "RS256",
    typ: "JWT",
  };
  if (credentials.private_key_id) {
    header.kid = credentials.private_key_id;
  }

  const payload: Record<string, unknown> = {
    iss: credentials.client_email,
    scope,
    aud: tokenUri,
    iat: nowSeconds,
    exp: nowSeconds + 3600,
  };

  const signingInput = `${base64UrlEncodeJson(header)}.${
    base64UrlEncodeJson(payload)
  }`;

  const keyBuffer = pemToArrayBuffer(credentials.private_key);
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    keyBuffer,
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256",
    },
    false,
    ["sign"],
  );

  const signatureBuffer = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    new TextEncoder().encode(signingInput),
  );

  const signature = base64UrlEncodeBytes(new Uint8Array(signatureBuffer));
  return `${signingInput}.${signature}`;
}

let cachedToken: CachedAccessToken | null = null;
const TOKEN_REFRESH_BUFFER_MS = 60_000;

export function clearCachedGoogleAccessToken(): void {
  cachedToken = null;
}

export async function getGoogleAccessToken(
  credentials: ServiceAccountCredentials,
  options?: {
    scope?: string;
    fetchImpl?: typeof fetch;
    nowMs?: number;
  },
): Promise<string> {
  const nowMs = options?.nowMs ?? Date.now();
  const fetchImpl = options?.fetchImpl ?? fetch;
  const scope = options?.scope ?? GOOGLE_OAUTH_SCOPE;

  if (
    cachedToken &&
    cachedToken.clientEmail === credentials.client_email &&
    cachedToken.expiresAtMs - TOKEN_REFRESH_BUFFER_MS > nowMs
  ) {
    return cachedToken.accessToken;
  }

  const assertion = await createSignedServiceAccountJwt(
    credentials,
    scope,
    Math.floor(nowMs / 1000),
  );

  const tokenUri = credentials.token_uri || DEFAULT_GOOGLE_TOKEN_URI;
  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion,
  });

  const res = await fetchImpl(tokenUri, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (!res.ok) {
    let errorCode = `HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      if (errJson && typeof errJson.error === "string") {
        errorCode = errJson.error;
      }
    } catch {
      // never expose raw token endpoint payload
    }
    throw new Error(
      `Google OAuth token exchange failed (${errorCode}). Verify service account permissions and Merchant Center access.`,
    );
  }

  const data = await res.json();
  if (!data || typeof data.access_token !== "string" || !data.access_token) {
    throw new Error(
      "Google OAuth token response did not include an access token.",
    );
  }

  const expiresInSeconds =
    typeof data.expires_in === "number" && Number.isFinite(data.expires_in)
      ? data.expires_in
      : 3600;

  cachedToken = {
    accessToken: data.access_token,
    expiresAtMs: nowMs + expiresInSeconds * 1000,
    clientEmail: credentials.client_email,
  };

  return data.access_token;
}

// ==============================================================================
// GOOGLE MERCHANT API v1 CLIENT (INSERT, DELETE, LIST + STATUS PARSING)
// ==============================================================================

export interface MerchantApiResult {
  ok: boolean;
  status: number;
  attempts: number;
  data: Record<string, unknown>;
}

export function sanitizeGoogleApiResponse(
  raw: unknown,
): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { rawType: typeof raw };
  }

  const REDACTED_KEYS = new Set([
    "access_token",
    "private_key",
    "authorization",
    "token",
    "secret",
  ]);

  const clean = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      return value.map(clean);
    }
    if (value && typeof value === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (REDACTED_KEYS.has(k.toLowerCase())) {
          continue;
        }
        out[k] = clean(v);
      }
      return out;
    }
    return value;
  };

  return clean(raw) as Record<string, unknown>;
}

export async function insertMerchantProductInput(
  payload: MerchantProductInput,
  accessToken: string,
  fetchImpl: typeof fetch = fetch,
  retryOptions?: RetryOptions,
): Promise<MerchantApiResult> {
  const { response: res, attempts } = await fetchWithRetry(
    MERCHANT_PRODUCT_INPUTS_INSERT_URL,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify(payload),
    },
    fetchImpl,
    retryOptions,
  );

  let parsed: unknown = null;
  try {
    parsed = await res.json();
  } catch {
    parsed = { statusText: res.statusText };
  }

  return {
    ok: res.ok,
    status: res.status,
    attempts,
    data: sanitizeGoogleApiResponse(parsed),
  };
}

export async function deleteMerchantProductInput(
  offerId: string,
  accessToken: string,
  fetchImpl: typeof fetch = fetch,
  retryOptions?: RetryOptions,
): Promise<MerchantApiResult> {
  const url = buildProductInputDeleteUrl(offerId);
  const { response: res, attempts } = await fetchWithRetry(
    url,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    fetchImpl,
    retryOptions,
  );

  // 404 means the product input is already absent on Google's side
  if (res.status === 404) {
    return {
      ok: true,
      status: 404,
      attempts,
      data: { alreadyDeleted: true },
    };
  }

  let parsed: unknown = {};
  if (res.status !== 204) {
    try {
      parsed = await res.json();
    } catch {
      parsed = { statusText: res.statusText };
    }
  }

  return {
    ok: res.ok,
    status: res.status,
    attempts,
    data: sanitizeGoogleApiResponse(parsed),
  };
}

/**
 * Parse a single Google Merchant API v1 Product resource into SAWAH's normalized status model.
 */
export function parseGoogleProductStatus(
  raw: Record<string, unknown>,
  targetCountry: string = DEFAULT_FEED_LABEL,
): ParsedGoogleProductStatus {
  const name = typeof raw.name === "string" ? raw.name : "";
  const offerId = typeof raw.offerId === "string" ? raw.offerId : "";
  const contentLanguage = typeof raw.contentLanguage === "string"
    ? raw.contentLanguage
    : DEFAULT_CONTENT_LANGUAGE;
  const feedLabel = typeof raw.feedLabel === "string"
    ? raw.feedLabel
    : DEFAULT_FEED_LABEL;

  const productStatus = (raw.productStatus &&
      typeof raw.productStatus === "object" &&
      !Array.isArray(raw.productStatus))
    ? (raw.productStatus as Record<string, unknown>)
    : {};

  const rawDest = Array.isArray(productStatus.destinationStatuses)
    ? productStatus.destinationStatuses
    : [];
  const destinationStatuses: ParsedDestinationStatus[] = rawDest
    .filter((d): d is Record<string, unknown> =>
      Boolean(d && typeof d === "object" && !Array.isArray(d))
    )
    .map((d) => ({
      reportingContext: typeof d.reportingContext === "string"
        ? d.reportingContext
        : "UNKNOWN",
      approvedCountries: Array.isArray(d.approvedCountries)
        ? d.approvedCountries.filter((c): c is string => typeof c === "string")
        : [],
      pendingCountries: Array.isArray(d.pendingCountries)
        ? d.pendingCountries.filter((c): c is string => typeof c === "string")
        : [],
      disapprovedCountries: Array.isArray(d.disapprovedCountries)
        ? d.disapprovedCountries.filter((c): c is string =>
          typeof c === "string"
        )
        : [],
    }));

  const rawIssues = Array.isArray(productStatus.itemLevelIssues)
    ? productStatus.itemLevelIssues
    : [];
  const itemLevelIssues: ParsedItemLevelIssue[] = rawIssues
    .filter((i): i is Record<string, unknown> =>
      Boolean(i && typeof i === "object" && !Array.isArray(i))
    )
    .map((i) => ({
      code: typeof i.code === "string" ? i.code : "",
      severity: typeof i.severity === "string" ? i.severity : "UNKNOWN",
      resolution: typeof i.resolution === "string" ? i.resolution : "",
      attribute: typeof i.attribute === "string" ? i.attribute : "",
      reportingContext: typeof i.reportingContext === "string"
        ? i.reportingContext
        : "",
      description: typeof i.description === "string" ? i.description : "",
      detail: typeof i.detail === "string" ? i.detail : "",
      documentation: typeof i.documentation === "string" ? i.documentation : "",
      applicableCountries: Array.isArray(i.applicableCountries)
        ? i.applicableCountries.filter((c): c is string =>
          typeof c === "string"
        )
        : [],
    }));

  const creationDate = typeof productStatus.creationDate === "string"
    ? productStatus.creationDate
    : null;
  const lastUpdateDate = typeof productStatus.lastUpdateDate === "string"
    ? productStatus.lastUpdateDate
    : null;
  const googleExpirationDate =
    typeof productStatus.googleExpirationDate === "string"
      ? productStatus.googleExpirationDate
      : null;

  // Derive normalized status from actual destinationStatuses + itemLevelIssues
  const relevantDests = destinationStatuses.filter((d) =>
    d.reportingContext === "FREE_LISTINGS" ||
    d.reportingContext === "SHOPPING_ADS" ||
    destinationStatuses.length > 0
  );

  let approvedCount = 0;
  let pendingCount = 0;
  let disapprovedCount = 0;

  for (const d of relevantDests) {
    if (d.approvedCountries.includes(targetCountry)) approvedCount += 1;
    if (d.pendingCountries.includes(targetCountry)) pendingCount += 1;
    if (d.disapprovedCountries.includes(targetCountry)) disapprovedCount += 1;
  }

  const hasDemotedIssue = itemLevelIssues.some(
    (i) => i.severity.toUpperCase() === "DEMOTED",
  );

  let normalizedStatus: NormalizedGoogleStatus = "unknown";
  if (disapprovedCount > 0 && approvedCount === 0) {
    normalizedStatus = "disapproved";
  } else if (approvedCount > 0 && (disapprovedCount > 0 || hasDemotedIssue)) {
    normalizedStatus = "limited";
  } else if (approvedCount > 0) {
    normalizedStatus = "approved";
  } else if (pendingCount > 0) {
    normalizedStatus = "pending";
  } else if (name) {
    normalizedStatus = "pending";
  }

  return {
    name,
    offerId,
    contentLanguage,
    feedLabel,
    normalizedStatus,
    destinationStatuses,
    itemLevelIssues,
    creationDate,
    lastUpdateDate,
    googleExpirationDate,
  };
}

/**
 * Retrieve all processed products from Merchant API v1 `products.list` with full pagination.
 */
export async function listAllMerchantProducts(
  accessToken: string,
  fetchImpl: typeof fetch = fetch,
  retryOptions?: RetryOptions,
  maxPages = 50,
): Promise<ParsedGoogleProductStatus[]> {
  const results: ParsedGoogleProductStatus[] = [];
  let pageToken: string | null = null;
  let pagesFetched = 0;

  while (pagesFetched < maxPages) {
    pagesFetched += 1;
    const url = new URL(MERCHANT_PRODUCTS_LIST_URL);
    url.searchParams.set("pageSize", "250");
    if (pageToken) {
      url.searchParams.set("pageToken", pageToken);
    }

    const { response: res } = await fetchWithRetry(
      url.toString(),
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
      fetchImpl,
      retryOptions,
    );

    if (!res.ok) {
      throw new Error(
        `Google Merchant API products.list failed with HTTP ${res.status}.`,
      );
    }

    const body = await res.json();
    const products = Array.isArray(body?.products) ? body.products : [];
    for (const item of products) {
      if (item && typeof item === "object" && !Array.isArray(item)) {
        results.push(parseGoogleProductStatus(item as Record<string, unknown>));
      }
    }

    if (typeof body?.nextPageToken === "string" && body.nextPageToken.trim()) {
      pageToken = body.nextPageToken.trim();
    } else {
      break;
    }
  }

  return results;
}
