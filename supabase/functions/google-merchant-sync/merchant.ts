/**
 * SAWAH Google Merchant API v1 — Core Mapping, Validation & Auth Module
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

export const MERCHANT_PRODUCT_INPUTS_INSERT_URL =
  `https://merchantapi.googleapis.com/products/v1/accounts/${MERCHANT_ACCOUNT_ID}/productInputs:insert?dataSource=${
    encodeURIComponent(MERCHANT_DATA_SOURCE_RESOURCE)
  }`;

export const GOOGLE_OAUTH_SCOPE = "https://www.googleapis.com/auth/content";
export const DEFAULT_GOOGLE_TOKEN_URI = "https://oauth2.googleapis.com/token";

export const DEFAULT_STOREFRONT_SITE_URL = "https://sawah.farazkh.dev";
export const DEFAULT_MEDIA_WORKER_URL =
  "https://sawah-media.farazkayanhaque-official.workers.dev";

export const MAX_ADDITIONAL_IMAGES = 10;
export const MAX_TITLE_LENGTH = 150;
export const MAX_DESCRIPTION_LENGTH = 5000;
export const MIN_DESCRIPTION_LENGTH = 20;
export const MIN_IMAGE_DIMENSION_PX = 100;
export const RECOMMENDED_IMAGE_DIMENSION_PX = 800;

/**
 * Stage-1 catalogue safeguard:
 * Only the explicitly authorized test product may be previewed/synced until
 * copyright, trademark, and licensing review of the full catalogue is completed.
 */
export const AUTHORIZED_TEST_PRODUCT_ID =
  "4ee6bf7b-50f3-4bef-97f9-1c758af52aac";
export const AUTHORIZED_TEST_PRODUCT_IDS = new Set<string>([
  AUTHORIZED_TEST_PRODUCT_ID,
]);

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

// ==============================================================================
// VALIDATION & GUARD HELPERS
// ==============================================================================

export function isValidUUID(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      .test(value)
  );
}

export function isAuthorizedTestProductId(productId: string): boolean {
  return AUTHORIZED_TEST_PRODUCT_IDS.has(productId.toLowerCase());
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
 * Mirrors `src/data/seo-config.ts` (`getProductSchema`) and `src/App.tsx` (`/products/:slug`).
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
 * Strictly validate a `product_images.storage_key` and resolve it into a permanent
 * public Cloudflare Worker HTTPS URL.
 *
 * Explicitly rejects:
 *   - empty values
 *   - blob: and data: URLs
 *   - Backblaze B2 direct/presigned URLs
 *   - Supabase Storage URLs
 *   - path traversal segments
 *   - query strings or fragments (prevents expiring signed URLs)
 *   - arbitrary third-party hosts not matching the configured media worker
 */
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

/**
 * Sort product images identically to `src/services/product-service.ts` (`mapDbProduct`):
 *   1. `display_order` ascending (nullish -> 0)
 *   2. `created_at` ascending
 */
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

/**
 * Select the primary image identically to `src/services/product-service.ts` (`mapDbProduct`):
 *   1. Explicit `is_primary === true`
 *   2. Otherwise first image by `display_order`, then `created_at`
 */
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

/**
 * Compose and validate the product description.
 * - Requires a real, non-empty, non-placeholder `description`.
 * - Appends `tagline` only as supplemental context when non-empty and not already present.
 */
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

/**
 * Build and validate a Google Merchant API v1 ProductInput payload from a database product record.
 */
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
  const warnings: ValidationIssue[] = [];

  // 1. Published status gate
  if (product.status !== "published") {
    errors.push({
      code: "PRODUCT_NOT_PUBLISHED",
      field: "status",
      message:
        `Product status is "${product.status}". Only products with status = 'published' may be synced.`,
    });
  }

  // 2. Offer ID (slug)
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

  // 3. Title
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

  // 4. Description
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

  // 5. Price (BDT -> amountMicros)
  const amountMicros = priceToAmountMicros(product.base_price);
  if (!amountMicros) {
    errors.push({
      code: "PRICE_INVALID",
      field: "productAttributes.price",
      message:
        `Invalid base_price (${String(product.base_price)}). Must be a positive number in BDT.`,
    });
  }

  // 6. Images (storefront primary selection + max 10 additional)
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

      // Check stored pixel dimensions if available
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

  // 7. Storefront CSS Frame Overlay Mismatch Safeguard
  // On SAWAH's storefront (`FramePreview.tsx` + `ProductDetailPage.tsx`), the primary
  // `product_images` file is rendered inside a CSS-generated frame moulding, while
  // subsequent gallery images are framed lifestyle mockups. Google Merchant Center
  // displays the raw image file at `imageLink` WITHOUT the storefront's CSS border.
  if (selectedPrimaryImage) {
    const primaryAlt = selectedPrimaryImage.altText.toLowerCase();
    const mentionsFramedMockup =
      /\b(framed|mockup|mock-up|lifestyle|wall|in\s+frame)\b/i.test(primaryAlt);
    const hasAdditionalMockups = validAdditionalImages.length > 0;

    if (!mentionsFramedMockup) {
      warnings.push({
        code: "PRIMARY_IMAGE_CSS_FRAME_MISMATCH_RISK",
        field: "productAttributes.imageLink",
        message: hasAdditionalMockups
          ? "Storefront renders the primary image inside a CSS frame overlay (FramePreview.tsx) that Google Merchant Center cannot see, while additional gallery images are typically framed mockups. Visually verify that `imageLink` depicts the actual framed product rather than raw unframed artwork before submitting."
          : "Storefront renders the primary image inside a CSS frame overlay (FramePreview.tsx) that Google Merchant Center cannot see. Visually verify that `imageLink` depicts the actual framed product rather than raw unframed artwork before submitting.",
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
    contentLanguage: "en",
    feedLabel: "BD",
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
      // Release body stream if GET returned a body
      if (method === "GET" && res.body) {
        try {
          await res.body.cancel();
        } catch {
          // ignore stream cancel errors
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
      // ignore non-JSON body; never expose raw token endpoint payload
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
// GOOGLE MERCHANT API v1 CLIENT
// ==============================================================================

export interface MerchantInsertResult {
  ok: boolean;
  status: number;
  data: Record<string, unknown>;
}

/**
 * Strip any potentially sensitive keys defensively before returning Google API
 * responses to the admin caller.
 */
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
): Promise<MerchantInsertResult> {
  const res = await fetchImpl(MERCHANT_PRODUCT_INPUTS_INSERT_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify(payload),
  });

  let parsed: unknown = null;
  try {
    parsed = await res.json();
  } catch {
    parsed = { statusText: res.statusText };
  }

  return {
    ok: res.ok,
    status: res.status,
    data: sanitizeGoogleApiResponse(parsed),
  };
}
