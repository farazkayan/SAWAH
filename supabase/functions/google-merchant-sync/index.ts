import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.49.1";
import {
  DEFAULT_BATCH_SIZE,
  DEFAULT_MAX_CONCURRENCY,
  DEFAULT_MEDIA_WORKER_URL,
  DEFAULT_REFRESH_WINDOW_DAYS,
  DEFAULT_STOREFRONT_SITE_URL,
  MERCHANT_ACCOUNT_ID,
  MERCHANT_DATA_SOURCE_ID,
  MERCHANT_PRODUCT_INPUTS_INSERT_URL,
  STALE_RUN_TIMEOUT_MS,
  type DbMerchantControl,
  type DbProduct,
  type ImageCheckResult,
  type MerchantProductInput,
  type ValidationIssue,
  buildProductInputId,
  computePayloadHash,
  deleteMerchantProductInput,
  getGoogleAccessToken,
  insertMerchantProductInput,
  isEligibleForControlledDeletion,
  isProductApprovedForSync,
  isValidUUID,
  listAllMerchantProducts,
  mapProductToMerchantInput,
  needsExpirationRefresh,
  parseServiceAccountJson,
  runWithConcurrency,
  selectProductsForBulkApproval,
  verifyCronSecret,
  verifyImageAccessibility,
} from "./merchant.ts";

// CORS is intentionally restricted to SAWAH's admin origins, matching
// `supabase/functions/product-media-storage/index.ts`.
const ALLOWED_ORIGINS = new Set([
  "https://admin.sawah.farazkh.dev",
  "https://adminsawah.pages.dev",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
]);

const ALLOWED_REQUEST_HEADERS = [
  "authorization",
  "x-client-info",
  "apikey",
  "content-type",
  "x-supabase-api-version",
  "x-merchant-cron-secret",
].join(", ");

function getCorsHeaders(origin: string | null): Headers {
  const headers = new Headers({
    "Access-Control-Allow-Headers": ALLOWED_REQUEST_HEADERS,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  });

  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }

  return headers;
}

function jsonResponse(
  req: Request,
  payload: Record<string, unknown>,
  status = 200,
): Response {
  const headers = getCorsHeaders(req.headers.get("Origin"));
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(payload), { status, headers });
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const SITE_URL = Deno.env.get("SITE_URL") || DEFAULT_STOREFRONT_SITE_URL;
const MEDIA_WORKER_URL = Deno.env.get("MEDIA_WORKER_URL") ||
  DEFAULT_MEDIA_WORKER_URL;
const MERCHANT_SYNC_CRON_SECRET =
  Deno.env.get("MERCHANT_SYNC_CRON_SECRET") || "";

const PRODUCT_SELECT = `
  id,
  slug,
  name,
  tagline,
  description,
  base_price,
  status,
  dimensions,
  finish,
  orientation,
  attributes,
  product_images (
    id,
    product_id,
    storage_key,
    alt_text,
    display_order,
    is_primary,
    content_type,
    file_size_bytes,
    width,
    height,
    created_at
  )
`;

interface MerchantSettingsRow {
  id: number;
  scheduled_sync_enabled: boolean;
  schedule_cron: string;
  schedule_timezone: string;
  refresh_window_days: number;
  batch_size: number;
  max_concurrency: number;
  last_successful_run_at: string | null;
  last_run_id: string | null;
}

interface SyncRunItemRow {
  id: string;
  run_id: string;
  product_id: string | null;
  offer_id: string;
  operation: "upsert" | "delete" | "skip" | "status_refresh";
  status: string;
}

async function fetchMerchantSettings(
  supabaseAdmin: SupabaseClient,
): Promise<MerchantSettingsRow> {
  const { data } = await supabaseAdmin
    .from("google_merchant_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  return {
    id: 1,
    scheduled_sync_enabled: Boolean(data?.scheduled_sync_enabled),
    schedule_cron: data?.schedule_cron || "0 20 * * *",
    schedule_timezone: data?.schedule_timezone || "Asia/Dhaka",
    refresh_window_days: typeof data?.refresh_window_days === "number"
      ? data.refresh_window_days
      : DEFAULT_REFRESH_WINDOW_DAYS,
    batch_size: typeof data?.batch_size === "number"
      ? data.batch_size
      : DEFAULT_BATCH_SIZE,
    max_concurrency: typeof data?.max_concurrency === "number"
      ? data.max_concurrency
      : DEFAULT_MAX_CONCURRENCY,
    last_successful_run_at: data?.last_successful_run_at || null,
    last_run_id: data?.last_run_id || null,
  };
}

/**
 * Paginated fetch of all rows from a table (avoids PostgREST 1000-row cap).
 */
async function fetchAllProductsWithImages(
  supabaseAdmin: SupabaseClient,
): Promise<DbProduct[]> {
  const pageSize = 200;
  const all: DbProduct[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabaseAdmin
      .from("products")
      .select(PRODUCT_SELECT)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error(`Failed to fetch products page: ${error.message}`);
    }
    const rows = (data || []) as unknown as DbProduct[];
    all.push(...rows);
    if (rows.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

async function fetchAllMerchantControls(
  supabaseAdmin: SupabaseClient,
): Promise<DbMerchantControl[]> {
  const pageSize = 500;
  const all: DbMerchantControl[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabaseAdmin
      .from("google_merchant_product_controls")
      .select("*")
      .range(from, from + pageSize - 1);

    if (error) {
      throw new Error(`Failed to fetch merchant controls: ${error.message}`);
    }
    const rows = (data || []) as unknown as DbMerchantControl[];
    all.push(...rows);
    if (rows.length < pageSize) break;
    from += pageSize;
  }

  return all;
}

/**
 * Prepare and validate a single product payload including live image accessibility checks.
 */
async function prepareValidatedProduct(dbProduct: DbProduct): Promise<{
  valid: boolean;
  payload: MerchantProductInput | null;
  payloadHash: string | null;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  imageChecks: ImageCheckResult[];
}> {
  const mapping = mapProductToMerchantInput(dbProduct, {
    siteUrl: SITE_URL,
    mediaWorkerUrl: MEDIA_WORKER_URL,
  });

  const imageTargets: Array<{
    id: string;
    storageKey: string;
    url: string;
    isPrimary: boolean;
  }> = [];

  if (mapping.selectedPrimaryImage) {
    imageTargets.push({
      id: mapping.selectedPrimaryImage.id,
      storageKey: mapping.selectedPrimaryImage.storageKey,
      url: mapping.selectedPrimaryImage.url,
      isPrimary: true,
    });
  }

  for (const extra of mapping.additionalImages) {
    imageTargets.push({
      id: extra.id,
      storageKey: extra.storageKey,
      url: extra.url,
      isPrimary: false,
    });
  }

  const imageChecks = await Promise.all(
    imageTargets.map((img) => verifyImageAccessibility(img)),
  );

  const errors = [...mapping.errors];
  const warnings = [...mapping.warnings];

  const primaryCheck = imageChecks.find((c) => c.isPrimary);
  if (primaryCheck && !primaryCheck.ok) {
    errors.push({
      code: "PRIMARY_IMAGE_INACCESSIBLE",
      field: "productAttributes.imageLink",
      message: `Primary image URL is not publicly accessible: ${
        primaryCheck.error || "check failed"
      }`,
    });
  }

  const inaccessibleAdditionalUrls = new Set<string>();
  for (const check of imageChecks) {
    if (!check.isPrimary && !check.ok) {
      inaccessibleAdditionalUrls.add(check.url);
      warnings.push({
        code: "ADDITIONAL_IMAGE_INACCESSIBLE",
        field: "productAttributes.additionalImageLinks",
        message: `Additional image (${check.imageId}) is inaccessible and excluded: ${
          check.error || "check failed"
        }`,
      });
    }
  }

  let finalPayload = mapping.payload;
  if (finalPayload && inaccessibleAdditionalUrls.size > 0) {
    const remaining = (
      finalPayload.productAttributes.additionalImageLinks || []
    ).filter((u) => !inaccessibleAdditionalUrls.has(u));

    const nextAttributes = { ...finalPayload.productAttributes };
    if (remaining.length > 0) {
      nextAttributes.additionalImageLinks = remaining;
    } else {
      delete nextAttributes.additionalImageLinks;
    }
    finalPayload = {
      ...finalPayload,
      productAttributes: nextAttributes,
    };
  }

  const valid = errors.length === 0 && finalPayload !== null;
  const payloadHash = valid && finalPayload
    ? await computePayloadHash(finalPayload)
    : null;

  return {
    valid,
    payload: valid ? finalPayload : null,
    payloadHash,
    errors,
    warnings,
    imageChecks,
  };
}

/**
 * Recover stale runs that exceeded STALE_RUN_TIMEOUT_MS so crashed isolates never deadlock sync.
 */
async function recoverStaleRunningRuns(
  supabaseAdmin: SupabaseClient,
): Promise<void> {
  const cutoffIso = new Date(Date.now() - STALE_RUN_TIMEOUT_MS).toISOString();
  await supabaseAdmin
    .from("google_merchant_sync_runs")
    .update({
      status: "failed",
      error_message:
        "Marked as failed automatically after exceeding stale run timeout.",
      finished_at: new Date().toISOString(),
    })
    .eq("status", "running")
    .lt("updated_at", cutoffIso);
}

/**
 * Execute one batch of pending items for a persistent sync run.
 */
async function processSyncRunBatch(
  supabaseAdmin: SupabaseClient,
  runId: string,
  options: {
    batchSize: number;
    maxConcurrency: number;
    refreshWindowDays: number;
    force: boolean;
    accessToken: string;
  },
): Promise<{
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
  batchResults: Array<Record<string, unknown>>;
}> {
  const { data: pendingItems, error: itemsErr } = await supabaseAdmin
    .from("google_merchant_sync_run_items")
    .select("*")
    .eq("run_id", runId)
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(options.batchSize);

  if (itemsErr) {
    throw new Error(`Failed to fetch queued sync items: ${itemsErr.message}`);
  }

  const items = (pendingItems || []) as unknown as SyncRunItemRow[];

  // Fetch products & controls needed for this batch
  const productIds = items
    .map((i) => i.product_id)
    .filter((id): id is string => Boolean(id));

  const productsById = new Map<string, DbProduct>();
  const controlsById = new Map<string, DbMerchantControl>();

  if (productIds.length > 0) {
    const [{ data: prodRows }, { data: ctrlRows }] = await Promise.all([
      supabaseAdmin
        .from("products")
        .select(PRODUCT_SELECT)
        .in("id", productIds),
      supabaseAdmin
        .from("google_merchant_product_controls")
        .select("*")
        .in("product_id", productIds),
    ]);

    for (const p of (prodRows || []) as unknown as DbProduct[]) {
      productsById.set(p.id, p);
    }
    for (const c of (ctrlRows || []) as unknown as DbMerchantControl[]) {
      controlsById.set(c.product_id, c);
    }
  }

  const batchResults = await runWithConcurrency(
    items,
    options.maxConcurrency,
    async (item) => {
      const nowIso = new Date().toISOString();

      try {
        // ---- DELETE OPERATION (controlled deletion of previously managed inputs only) ----
        if (item.operation === "delete") {
          const control = item.product_id
            ? controlsById.get(item.product_id)
            : null;
          const product = item.product_id
            ? productsById.get(item.product_id)
            : null;

          if (!isEligibleForControlledDeletion(product, control)) {
            await supabaseAdmin
              .from("google_merchant_sync_run_items")
              .update({
                status: "skipped",
                reason:
                  "Product is no longer eligible for deletion (unmanaged or re-approved).",
                processed_at: nowIso,
              })
              .eq("id", item.id);

            return {
              productId: item.product_id,
              offerId: item.offer_id,
              operation: "delete",
              status: "skipped",
              reason: "Not eligible for controlled deletion",
            };
          }

          const offerIdToDelete = control!.managed_offer_id || item.offer_id;
          const delRes = await deleteMerchantProductInput(
            offerIdToDelete,
            options.accessToken,
          );

          if (!delRes.ok) {
            const errMsg =
              `Merchant API delete failed (HTTP ${delRes.status})`;
            await supabaseAdmin
              .from("google_merchant_sync_run_items")
              .update({
                status: "failed",
                reason: errMsg,
                http_status: delRes.status,
                attempts: delRes.attempts,
                processed_at: nowIso,
              })
              .eq("id", item.id);

            if (item.product_id) {
              await supabaseAdmin
                .from("google_merchant_product_controls")
                .update({
                  last_sync_status: "failed",
                  last_sync_error: errMsg,
                })
                .eq("product_id", item.product_id);
            }

            return {
              productId: item.product_id,
              offerId: offerIdToDelete,
              operation: "delete",
              status: "failed",
              httpStatus: delRes.status,
              reason: errMsg,
            };
          }

          await supabaseAdmin
            .from("google_merchant_sync_run_items")
            .update({
              status: "deleted",
              reason: delRes.status === 404
                ? "Already absent from Merchant Center; marked deleted."
                : "Removed previously managed product input from Merchant Center.",
              http_status: delRes.status,
              attempts: delRes.attempts,
              processed_at: nowIso,
            })
            .eq("id", item.id);

          if (item.product_id) {
            await supabaseAdmin
              .from("google_merchant_product_controls")
              .update({
                managed_by_integration: false,
                last_sync_status: "deleted",
                last_sync_error: null,
                last_payload_hash: null,
                google_status: "unknown",
                last_synced_at: nowIso,
              })
              .eq("product_id", item.product_id);
          }

          return {
            productId: item.product_id,
            offerId: offerIdToDelete,
            operation: "delete",
            status: "deleted",
            httpStatus: delRes.status,
          };
        }

        // ---- UPSERT OPERATION ----
        const product = item.product_id ? productsById.get(item.product_id) : null;
        const control = item.product_id ? controlsById.get(item.product_id) : null;

        if (!product || product.status !== "published") {
          const reason = "Product is missing or no longer published.";
          await supabaseAdmin
            .from("google_merchant_sync_run_items")
            .update({ status: "skipped", reason, processed_at: nowIso })
            .eq("id", item.id);
          return {
            productId: item.product_id,
            offerId: item.offer_id,
            operation: "upsert",
            status: "skipped",
            reason,
          };
        }

        if (!isProductApprovedForSync(control)) {
          const reason = "Product is not approved with confirmed rights.";
          await supabaseAdmin
            .from("google_merchant_sync_run_items")
            .update({ status: "skipped", reason, processed_at: nowIso })
            .eq("id", item.id);
          return {
            productId: product.id,
            offerId: product.slug,
            operation: "upsert",
            status: "skipped",
            reason,
          };
        }

        const prepared = await prepareValidatedProduct(product);
        if (!prepared.valid || !prepared.payload || !prepared.payloadHash) {
          const reason = prepared.errors.map((e) => e.message).join(" | ") ||
            "Product failed validation.";
          await supabaseAdmin
            .from("google_merchant_sync_run_items")
            .update({
              status: "invalid",
              reason,
              processed_at: nowIso,
            })
            .eq("id", item.id);

          await supabaseAdmin
            .from("google_merchant_product_controls")
            .update({
              last_sync_status: "invalid",
              last_sync_error: reason,
            })
            .eq("product_id", product.id);

          return {
            productId: product.id,
            offerId: product.slug,
            operation: "upsert",
            status: "invalid",
            reason,
          };
        }

        // Payload hash change detection + 30-day expiration refresh window
        if (!options.force && control?.last_payload_hash === prepared.payloadHash) {
          const refresh = needsExpirationRefresh(
            control.last_synced_at,
            control.google_expiration_date,
            options.refreshWindowDays,
          );

          if (!refresh.refreshRequired) {
            const reason = "Payload unchanged and within active refresh window.";
            await supabaseAdmin
              .from("google_merchant_sync_run_items")
              .update({
                status: "skipped",
                reason,
                payload_hash: prepared.payloadHash,
                processed_at: nowIso,
              })
              .eq("id", item.id);

            return {
              productId: product.id,
              offerId: product.slug,
              operation: "upsert",
              status: "skipped",
              reason,
            };
          }
        }

        const insertRes = await insertMerchantProductInput(
          prepared.payload,
          options.accessToken,
        );

        if (!insertRes.ok) {
          const errMsg =
            `Google Merchant API insert failed (HTTP ${insertRes.status})`;
          await supabaseAdmin
            .from("google_merchant_sync_run_items")
            .update({
              status: "failed",
              reason: errMsg,
              http_status: insertRes.status,
              payload_hash: prepared.payloadHash,
              attempts: insertRes.attempts,
              processed_at: nowIso,
            })
            .eq("id", item.id);

          await supabaseAdmin
            .from("google_merchant_product_controls")
            .update({
              last_sync_status: "failed",
              last_sync_error: errMsg,
            })
            .eq("product_id", product.id);

          return {
            productId: product.id,
            offerId: product.slug,
            operation: "upsert",
            status: "failed",
            httpStatus: insertRes.status,
            reason: errMsg,
          };
        }

        const googleInputName = typeof insertRes.data.name === "string"
          ? insertRes.data.name
          : `accounts/${MERCHANT_ACCOUNT_ID}/productInputs/${
            buildProductInputId(prepared.payload.offerId)
          }`;
        const googleProductName = typeof insertRes.data.product === "string"
          ? insertRes.data.product
          : `accounts/${MERCHANT_ACCOUNT_ID}/products/${
            buildProductInputId(prepared.payload.offerId)
          }`;

        await supabaseAdmin
          .from("google_merchant_sync_run_items")
          .update({
            status: "succeeded",
            reason: "Product input upserted successfully.",
            http_status: insertRes.status,
            payload_hash: prepared.payloadHash,
            attempts: insertRes.attempts,
            processed_at: nowIso,
          })
          .eq("id", item.id);

        await supabaseAdmin
          .from("google_merchant_product_controls")
          .update({
            last_synced_at: nowIso,
            last_payload_hash: prepared.payloadHash,
            last_sync_status: "synced",
            last_sync_error: null,
            google_product_input_name: googleInputName,
            google_product_name: googleProductName,
            managed_offer_id: prepared.payload.offerId,
            managed_by_integration: true,
          })
          .eq("product_id", product.id);

        return {
          productId: product.id,
          offerId: product.slug,
          operation: "upsert",
          status: "succeeded",
          httpStatus: insertRes.status,
        };
      } catch (itemErr) {
        const reason = itemErr instanceof Error
          ? itemErr.message
          : "Unexpected item processing error";

        await supabaseAdmin
          .from("google_merchant_sync_run_items")
          .update({
            status: "failed",
            reason,
            processed_at: nowIso,
          })
          .eq("id", item.id);

        if (item.product_id) {
          await supabaseAdmin
            .from("google_merchant_product_controls")
            .update({
              last_sync_status: "failed",
              last_sync_error: reason,
            })
            .eq("product_id", item.product_id);
        }

        return {
          productId: item.product_id,
          offerId: item.offer_id,
          operation: item.operation,
          status: "failed",
          reason,
        };
      }
    },
  );

  // Recalculate authoritative counts from the persistent run items table
  const { data: allItemStatuses } = await supabaseAdmin
    .from("google_merchant_sync_run_items")
    .select("status")
    .eq("run_id", runId);

  const counts = {
    total: 0,
    pending: 0,
    succeeded: 0,
    skipped: 0,
    invalid: 0,
    failed: 0,
    deleted: 0,
  };

  for (const row of allItemStatuses || []) {
    counts.total += 1;
    if (row.status === "pending") counts.pending += 1;
    else if (row.status === "succeeded") counts.succeeded += 1;
    else if (row.status === "skipped") counts.skipped += 1;
    else if (row.status === "invalid") counts.invalid += 1;
    else if (row.status === "failed") counts.failed += 1;
    else if (row.status === "deleted") counts.deleted += 1;
  }

  const processedItems = counts.total - counts.pending;
  const hasMore = counts.pending > 0;
  const finalStatus = hasMore
    ? "running"
    : counts.failed > 0 || counts.invalid > 0
    ? "completed_with_errors"
    : "completed";

  const nowIso = new Date().toISOString();
  await supabaseAdmin
    .from("google_merchant_sync_runs")
    .update({
      status: finalStatus,
      total_items: counts.total,
      processed_items: processedItems,
      succeeded_count: counts.succeeded,
      skipped_count: counts.skipped,
      invalid_count: counts.invalid,
      failed_count: counts.failed,
      deleted_count: counts.deleted,
      has_more: hasMore,
      finished_at: hasMore ? null : nowIso,
      summary: {
        succeeded: counts.succeeded,
        skipped: counts.skipped,
        invalid: counts.invalid,
        failed: counts.failed,
        deleted: counts.deleted,
      },
    })
    .eq("id", runId);

  if (!hasMore && finalStatus === "completed") {
    await supabaseAdmin
      .from("google_merchant_settings")
      .update({
        last_successful_run_at: nowIso,
        last_run_id: runId,
      })
      .eq("id", 1);
  } else if (!hasMore) {
    await supabaseAdmin
      .from("google_merchant_settings")
      .update({ last_run_id: runId })
      .eq("id", 1);
  }

  return {
    runId,
    status: finalStatus,
    hasMore,
    totalItems: counts.total,
    processedItems,
    succeededCount: counts.succeeded,
    skippedCount: counts.skipped,
    invalidCount: counts.invalid,
    failedCount: counts.failed,
    deletedCount: counts.deleted,
    batchResults,
  };
}

/**
 * Create a new persistent sync run and enqueue all eligible upserts and controlled deletes.
 */
async function createPersistentSyncRun(
  supabaseAdmin: SupabaseClient,
  options: {
    triggerSource: "manual_sync_all" | "scheduled_cron";
    triggeredBy: string | null;
    batchSize: number;
  },
): Promise<{
  conflict?: boolean;
  runId?: string;
  totalItems?: number;
}> {
  await recoverStaleRunningRuns(supabaseAdmin);

  const { data: runRow, error: runErr } = await supabaseAdmin
    .from("google_merchant_sync_runs")
    .insert({
      trigger_source: options.triggerSource,
      triggered_by: options.triggeredBy,
      status: "running",
      batch_size: options.batchSize,
      has_more: false,
    })
    .select("id")
    .single();

  if (runErr) {
    // Unique index violation (23505) means another bulk/scheduled sync is already running
    if (runErr.code === "23505") {
      return { conflict: true };
    }
    throw new Error(`Failed to initialize sync run: ${runErr.message}`);
  }

  const runId = runRow.id as string;

  try {
    const [products, controls] = await Promise.all([
      fetchAllProductsWithImages(supabaseAdmin),
      fetchAllMerchantControls(supabaseAdmin),
    ]);

    const productsById = new Map<string, DbProduct>();
    for (const p of products) {
      productsById.set(p.id, p);
    }

    const queueItems: Array<{
      run_id: string;
      product_id: string | null;
      offer_id: string;
      operation: "upsert" | "delete";
      status: "pending";
    }> = [];

    // 1. Enqueue approved published products for upsert
    for (const control of controls) {
      const product = productsById.get(control.product_id);

      if (
        product &&
        product.status === "published" &&
        isProductApprovedForSync(control)
      ) {
        queueItems.push({
          run_id: runId,
          product_id: product.id,
          offer_id: product.slug,
          operation: "upsert",
          status: "pending",
        });
      } else if (isEligibleForControlledDeletion(product, control)) {
        // 2. Enqueue previously managed products that are now archived/unpublished/unapproved
        queueItems.push({
          run_id: runId,
          product_id: product?.id ?? control.product_id,
          offer_id: control.managed_offer_id || product?.slug || "",
          operation: "delete",
          status: "pending",
        });
      }
    }

    if (queueItems.length > 0) {
      // Insert queue items in chunks of 200
      for (let i = 0; i < queueItems.length; i += 200) {
        const chunk = queueItems.slice(i, i + 200);
        const { error: insertErr } = await supabaseAdmin
          .from("google_merchant_sync_run_items")
          .insert(chunk);
        if (insertErr) {
          throw new Error(`Failed to enqueue sync items: ${insertErr.message}`);
        }
      }
    }

    const nowIso = new Date().toISOString();
    await supabaseAdmin
      .from("google_merchant_sync_runs")
      .update({
        total_items: queueItems.length,
        has_more: queueItems.length > 0,
        ...(queueItems.length === 0
          ? {
            status: "completed",
            finished_at: nowIso,
            summary: {
              succeeded: 0,
              skipped: 0,
              invalid: 0,
              failed: 0,
              deleted: 0,
              message: "No approved or managed products required processing.",
            },
          }
          : {}),
      })
      .eq("id", runId);

    if (queueItems.length === 0) {
      await supabaseAdmin
        .from("google_merchant_settings")
        .update({
          last_successful_run_at: nowIso,
          last_run_id: runId,
        })
        .eq("id", 1);
    }

    return { runId, totalItems: queueItems.length };
  } catch (err) {
    await supabaseAdmin
      .from("google_merchant_sync_runs")
      .update({
        status: "failed",
        error_message: err instanceof Error ? err.message : "Failed to queue run",
        finished_at: new Date().toISOString(),
      })
      .eq("id", runId);
    throw err;
  }
}

/**
 * Retrieve processed product statuses via Merchant API v1 `products.list` and persist them.
 */
async function refreshGoogleMerchantStatuses(
  supabaseAdmin: SupabaseClient,
  accessToken: string,
  triggeredBy: string | null,
): Promise<{
  runId: string;
  googleProductsCount: number;
  matchedManagedCount: number;
  statusBreakdown: Record<string, number>;
}> {
  const nowIso = new Date().toISOString();
  const { data: runRow } = await supabaseAdmin
    .from("google_merchant_sync_runs")
    .insert({
      trigger_source: "status_refresh",
      triggered_by: triggeredBy,
      status: "running",
    })
    .select("id")
    .single();
  const runId = (runRow?.id as string) || "";

  try {
    const [googleProducts, controls, products] = await Promise.all([
      listAllMerchantProducts(accessToken),
      fetchAllMerchantControls(supabaseAdmin),
      fetchAllProductsWithImages(supabaseAdmin),
    ]);

    const slugByProductId = new Map<string, string>();
    for (const p of products) {
      slugByProductId.set(p.id, p.slug);
    }

    const googleByOfferId = new Map<
      string,
      Awaited<ReturnType<typeof listAllMerchantProducts>>[number]
    >();
    for (const gp of googleProducts) {
      if (gp.offerId) {
        googleByOfferId.set(gp.offerId, gp);
      }
    }

    const breakdown: Record<string, number> = {
      approved: 0,
      pending: 0,
      disapproved: 0,
      limited: 0,
      unknown: 0,
    };

    let matched = 0;

    for (const ctrl of controls) {
      const offerId = ctrl.managed_offer_id ||
        slugByProductId.get(ctrl.product_id) || "";
      if (!offerId) continue;

      const gp = googleByOfferId.get(offerId);
      if (!gp) {
        if (ctrl.managed_by_integration) {
          breakdown.pending += 1;
          await supabaseAdmin
            .from("google_merchant_product_controls")
            .update({
              status_checked_at: nowIso,
            })
            .eq("product_id", ctrl.product_id);
        }
        continue;
      }

      matched += 1;
      breakdown[gp.normalizedStatus] =
        (breakdown[gp.normalizedStatus] || 0) + 1;

      await supabaseAdmin
        .from("google_merchant_product_controls")
        .update({
          google_product_name: gp.name || ctrl.google_product_name,
          google_status: gp.normalizedStatus,
          google_destination_statuses: gp.destinationStatuses,
          google_item_level_issues: gp.itemLevelIssues,
          google_creation_date: gp.creationDate,
          google_last_update_date: gp.lastUpdateDate,
          google_expiration_date: gp.googleExpirationDate,
          status_checked_at: nowIso,
        })
        .eq("product_id", ctrl.product_id);
    }

    if (runId) {
      await supabaseAdmin
        .from("google_merchant_sync_runs")
        .update({
          status: "completed",
          total_items: googleProducts.length,
          processed_items: matched,
          succeeded_count: matched,
          finished_at: new Date().toISOString(),
          summary: {
            googleProductsCount: googleProducts.length,
            matchedManagedCount: matched,
            statusBreakdown: breakdown,
          },
        })
        .eq("id", runId);
    }

    return {
      runId,
      googleProductsCount: googleProducts.length,
      matchedManagedCount: matched,
      statusBreakdown: breakdown,
    };
  } catch (err) {
    if (runId) {
      await supabaseAdmin
        .from("google_merchant_sync_runs")
        .update({
          status: "failed",
          error_message: err instanceof Error
            ? err.message
            : "Status refresh failed",
          finished_at: new Date().toISOString(),
        })
        .eq("id", runId);
    }
    throw err;
  }
}

// ==============================================================================
// HTTP HANDLER
// ==============================================================================

Deno.serve(async (req: Request): Promise<Response> => {
  const origin = req.headers.get("Origin");
  const corsHeaders = getCorsHeaders(origin);

  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return jsonResponse(req, { error: "Origin not allowed" }, 403);
  }

  if (req.method === "OPTIONS") {
    const requestedMethod = req.headers.get("Access-Control-Request-Method");
    if (requestedMethod && requestedMethod.toUpperCase() !== "POST") {
      return new Response(null, { status: 405, headers: corsHeaders });
    }
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    corsHeaders.set("Allow", "POST, OPTIONS");
    corsHeaders.set("Content-Type", "application/json; charset=utf-8");
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: corsHeaders,
    });
  }

  try {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error(
        "Supabase service credentials are not configured in the Edge Function environment.",
      );
    }

    const supabaseAdmin = createClient(
      SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      },
    );

    // 1. Parse JSON request body
    let body: Record<string, unknown>;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return jsonResponse(
          req,
          { error: "Request body must be a JSON object" },
          400,
        );
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return jsonResponse(
        req,
        { error: "Request body must contain valid JSON" },
        400,
      );
    }

    const action = body.action;
    const validActions = new Set([
      "preview",
      "sync_one",
      "sync_all",
      "scheduled_sync",
      "refresh_statuses",
      "delete_managed",
      "approve_all_published",
    ]);

    if (typeof action !== "string" || !validActions.has(action)) {
      return jsonResponse(
        req,
        {
          error:
            `Invalid action "${String(action ?? "")}". Supported actions: preview, sync_one, sync_all, scheduled_sync, refresh_statuses, delete_managed, approve_all_published.`,
        },
        400,
      );
    }

    // 2. Authentication & Authorization (Separate Cron Secret vs Admin JWT)
    const cronHeader = req.headers.get("x-merchant-cron-secret");
    const isCronCaller = Boolean(
      cronHeader &&
        MERCHANT_SYNC_CRON_SECRET &&
        verifyCronSecret(cronHeader, MERCHANT_SYNC_CRON_SECRET),
    );

    let adminUserId: string | null = null;

    if (isCronCaller) {
      // Scheduled cron callers are strictly limited to `scheduled_sync`
      if (action !== "scheduled_sync") {
        return jsonResponse(
          req,
          { error: "Forbidden: Cron secret may only invoke scheduled_sync." },
          403,
        );
      }
    } else {
      // Browser/admin caller must present a valid Supabase JWT belonging to `admin_users`
      const authHeader = req.headers.get("Authorization");
      const bearerMatch = authHeader?.match(/^Bearer\s+(.+)$/i);
      const token = bearerMatch?.[1]?.trim();

      if (!token) {
        return jsonResponse(
          req,
          { error: "Unauthorized: Missing or invalid Authorization header" },
          401,
        );
      }

      const {
        data: { user },
        error: userErr,
      } = await supabaseAdmin.auth.getUser(token);

      if (userErr || !user) {
        return jsonResponse(
          req,
          { error: "Unauthorized: Invalid auth token" },
          401,
        );
      }

      const { data: adminRecord, error: adminErr } = await supabaseAdmin
        .from("admin_users")
        .select("id, role")
        .eq("user_id", user.id)
        .maybeSingle();

      if (adminErr) {
        throw new Error("Failed to verify administrator permissions.");
      }

      if (!adminRecord) {
        return jsonResponse(
          req,
          { error: "Forbidden: Administrator privileges required" },
          403,
        );
      }

      adminUserId = user.id;
    }

    // --------------------------------------------------------------------------
    // ACTION: preview (dry-run validation & image checks, zero Google API writes)
    // --------------------------------------------------------------------------
    if (action === "preview") {
      const productId = body.productId;
      if (!isValidUUID(productId)) {
        return jsonResponse(
          req,
          { error: "Invalid or missing productId. Must be a valid UUID." },
          400,
        );
      }

      const [{ data: product, error: productErr }, { data: control }] =
        await Promise.all([
          supabaseAdmin
            .from("products")
            .select(PRODUCT_SELECT)
            .eq("id", productId)
            .maybeSingle(),
          supabaseAdmin
            .from("google_merchant_product_controls")
            .select("*")
            .eq("product_id", productId)
            .maybeSingle(),
        ]);

      if (productErr) {
        throw new Error("Failed to query product record from database.");
      }
      if (!product) {
        return jsonResponse(
          req,
          { error: `Product ${productId} was not found.` },
          404,
        );
      }

      const dbProduct = product as unknown as DbProduct;
      const prepared = await prepareValidatedProduct(dbProduct);

      return jsonResponse(req, {
        success: true,
        action: "preview",
        dryRun: true,
        merchant: {
          accountId: MERCHANT_ACCOUNT_ID,
          dataSourceId: MERCHANT_DATA_SOURCE_ID,
          endpoint: MERCHANT_PRODUCT_INPUTS_INSERT_URL,
        },
        product: {
          id: dbProduct.id,
          slug: dbProduct.slug,
          name: dbProduct.name,
          status: dbProduct.status,
          basePrice: dbProduct.base_price,
        },
        approval: {
          approvedForSync: Boolean(control?.approved_for_sync),
          rightsConfirmed: Boolean(control?.rights_confirmed),
          managedByIntegration: Boolean(control?.managed_by_integration),
          lastSyncedAt: control?.last_synced_at || null,
          lastSyncStatus: control?.last_sync_status || "never",
          googleStatus: control?.google_status || "unknown",
        },
        validation: {
          valid: prepared.valid,
          errors: prepared.errors,
          warnings: prepared.warnings,
          imageChecks: prepared.imageChecks,
        },
        payloadHash: prepared.payloadHash,
        payload: prepared.payload,
      });
    }

    // --------------------------------------------------------------------------
    // ACTION: sync_one (explicitly approved single product upsert)
    // --------------------------------------------------------------------------
    if (action === "sync_one") {
      const productId = body.productId;
      if (!isValidUUID(productId)) {
        return jsonResponse(
          req,
          { error: "Invalid or missing productId. Must be a valid UUID." },
          400,
        );
      }

      if (body.confirm !== true) {
        return jsonResponse(
          req,
          {
            error:
              'Explicit confirmation required. Pass "confirm": true to submit this product to Google Merchant Center.',
          },
          400,
        );
      }

      const [{ data: product, error: productErr }, { data: control }] =
        await Promise.all([
          supabaseAdmin
            .from("products")
            .select(PRODUCT_SELECT)
            .eq("id", productId)
            .maybeSingle(),
          supabaseAdmin
            .from("google_merchant_product_controls")
            .select("*")
            .eq("product_id", productId)
            .maybeSingle(),
        ]);

      if (productErr) {
        throw new Error("Failed to query product record from database.");
      }
      if (!product) {
        return jsonResponse(
          req,
          { error: `Product ${productId} was not found.` },
          404,
        );
      }

      const dbProduct = product as unknown as DbProduct;
      const dbControl = control as unknown as DbMerchantControl | null;

      if (dbProduct.status !== "published") {
        return jsonResponse(
          req,
          {
            error:
              `Product "${dbProduct.slug}" has status "${dbProduct.status}". Only published products may be synced.`,
          },
          422,
        );
      }

      if (!isProductApprovedForSync(dbControl)) {
        return jsonResponse(
          req,
          {
            error:
              "Product is not approved for Google Merchant Center synchronization. An administrator must confirm commercial rights and approve this product first.",
          },
          403,
        );
      }

      const prepared = await prepareValidatedProduct(dbProduct);
      if (!prepared.valid || !prepared.payload || !prepared.payloadHash) {
        await supabaseAdmin
          .from("google_merchant_product_controls")
          .update({
            last_sync_status: "invalid",
            last_sync_error: prepared.errors.map((e) => e.message).join(" | "),
          })
          .eq("product_id", dbProduct.id);

        return jsonResponse(
          req,
          {
            success: false,
            action: "sync_one",
            error:
              "Product failed pre-submission validation. Resolve all validation errors before syncing.",
            validation: {
              valid: false,
              errors: prepared.errors,
              warnings: prepared.warnings,
              imageChecks: prepared.imageChecks,
            },
          },
          422,
        );
      }

      const credentials = parseServiceAccountJson(
        Deno.env.get("GOOGLE_SERVICE_ACCOUNT_JSON"),
      );
      const accessToken = await getGoogleAccessToken(credentials);
      const insertRes = await insertMerchantProductInput(
        prepared.payload,
        accessToken,
      );

      const nowIso = new Date().toISOString();
      const { data: runRow } = await supabaseAdmin
        .from("google_merchant_sync_runs")
        .insert({
          trigger_source: "manual_sync_one",
          triggered_by: adminUserId,
          status: insertRes.ok ? "completed" : "failed",
          total_items: 1,
          processed_items: 1,
          succeeded_count: insertRes.ok ? 1 : 0,
          failed_count: insertRes.ok ? 0 : 1,
          finished_at: nowIso,
          error_message: insertRes.ok
            ? null
            : `Google Merchant API returned HTTP ${insertRes.status}`,
          summary: {
            productId: dbProduct.id,
            offerId: prepared.payload.offerId,
            httpStatus: insertRes.status,
          },
        })
        .select("id")
        .single();

      if (runRow?.id) {
        await supabaseAdmin.from("google_merchant_sync_run_items").insert({
          run_id: runRow.id,
          product_id: dbProduct.id,
          offer_id: prepared.payload.offerId,
          operation: "upsert",
          status: insertRes.ok ? "succeeded" : "failed",
          http_status: insertRes.status,
          payload_hash: prepared.payloadHash,
          attempts: insertRes.attempts,
          reason: insertRes.ok
            ? "Single-product upsert succeeded."
            : `Google Merchant API rejected input (HTTP ${insertRes.status}).`,
          processed_at: nowIso,
        });
      }

      if (!insertRes.ok) {
        await supabaseAdmin
          .from("google_merchant_product_controls")
          .update({
            last_sync_status: "failed",
            last_sync_error:
              `Google Merchant API returned HTTP ${insertRes.status}`,
          })
          .eq("product_id", dbProduct.id);

        return jsonResponse(
          req,
          {
            success: false,
            action: "sync_one",
            error:
              `Google Merchant API rejected the product input (HTTP ${insertRes.status}).`,
            merchantStatus: insertRes.status,
            merchantResponse: insertRes.data,
            warnings: prepared.warnings,
          },
          insertRes.status >= 400 && insertRes.status < 600
            ? insertRes.status
            : 502,
        );
      }

      const googleInputName = typeof insertRes.data.name === "string"
        ? insertRes.data.name
        : `accounts/${MERCHANT_ACCOUNT_ID}/productInputs/${
          buildProductInputId(prepared.payload.offerId)
        }`;
      const googleProductName = typeof insertRes.data.product === "string"
        ? insertRes.data.product
        : `accounts/${MERCHANT_ACCOUNT_ID}/products/${
          buildProductInputId(prepared.payload.offerId)
        }`;

      await supabaseAdmin
        .from("google_merchant_product_controls")
        .update({
          last_synced_at: nowIso,
          last_payload_hash: prepared.payloadHash,
          last_sync_status: "synced",
          last_sync_error: null,
          google_product_input_name: googleInputName,
          google_product_name: googleProductName,
          managed_offer_id: prepared.payload.offerId,
          managed_by_integration: true,
        })
        .eq("product_id", dbProduct.id);

      return jsonResponse(req, {
        success: true,
        action: "sync_one",
        runId: runRow?.id || null,
        merchant: {
          accountId: MERCHANT_ACCOUNT_ID,
          dataSourceId: MERCHANT_DATA_SOURCE_ID,
          status: insertRes.status,
        },
        submittedOfferId: prepared.payload.offerId,
        payloadHash: prepared.payloadHash,
        warnings: prepared.warnings,
        merchantResponse: insertRes.data,
      });
    }

    // --------------------------------------------------------------------------
    // ACTION: delete_managed (controlled removal of a single managed product)
    // --------------------------------------------------------------------------
    if (action === "delete_managed") {
      const productId = body.productId;
      if (!isValidUUID(productId)) {
        return jsonResponse(
          req,
          { error: "Invalid or missing productId. Must be a valid UUID." },
          400,
        );
      }

      const [{ data: product }, { data: control }] = await Promise.all([
        supabaseAdmin
          .from("products")
          .select("id, slug, status")
          .eq("id", productId)
          .maybeSingle(),
        supabaseAdmin
          .from("google_merchant_product_controls")
          .select("*")
          .eq("product_id", productId)
          .maybeSingle(),
      ]);

      const dbControl = control as unknown as DbMerchantControl | null;
      if (!dbControl || !dbControl.managed_by_integration || !dbControl.managed_offer_id) {
        return jsonResponse(
          req,
          {
            error:
              "Refusing to delete: this product is not tracked as a managed product input created by SAWAH's Merchant integration.",
          },
          400,
        );
      }

      const credentials = parseServiceAccountJson(
        Deno.env.get("GOOGLE_SERVICE_ACCOUNT_JSON"),
      );
      const accessToken = await getGoogleAccessToken(credentials);
      const delRes = await deleteMerchantProductInput(
        dbControl.managed_offer_id,
        accessToken,
      );

      const nowIso = new Date().toISOString();
      if (!delRes.ok) {
        await supabaseAdmin
          .from("google_merchant_product_controls")
          .update({
            last_sync_status: "failed",
            last_sync_error: `Delete failed (HTTP ${delRes.status})`,
          })
          .eq("product_id", productId);

        return jsonResponse(
          req,
          {
            success: false,
            action: "delete_managed",
            error: `Merchant API delete failed (HTTP ${delRes.status}).`,
            merchantResponse: delRes.data,
          },
          delRes.status >= 400 && delRes.status < 600 ? delRes.status : 502,
        );
      }

      await supabaseAdmin
        .from("google_merchant_product_controls")
        .update({
          approved_for_sync: false,
          managed_by_integration: false,
          last_sync_status: "deleted",
          last_sync_error: null,
          last_payload_hash: null,
          google_status: "unknown",
          last_synced_at: nowIso,
        })
        .eq("product_id", productId);

      await supabaseAdmin.from("google_merchant_sync_runs").insert({
        trigger_source: "manual_delete",
        triggered_by: adminUserId,
        status: "completed",
        total_items: 1,
        processed_items: 1,
        deleted_count: 1,
        finished_at: nowIso,
        summary: {
          productId,
          offerId: dbControl.managed_offer_id,
          productSlug: product?.slug || dbControl.managed_offer_id,
        },
      });

      return jsonResponse(req, {
        success: true,
        action: "delete_managed",
        deletedOfferId: dbControl.managed_offer_id,
        merchantStatus: delRes.status,
      });
    }

    // --------------------------------------------------------------------------
    // ACTION: sync_all (persistent batched bulk sync with progress reporting)
    // --------------------------------------------------------------------------
    if (action === "sync_all") {
      const settings = await fetchMerchantSettings(supabaseAdmin);
      const requestedBatchSize = typeof body.batchSize === "number" &&
          Number.isFinite(body.batchSize) && body.batchSize >= 1 &&
          body.batchSize <= 50
        ? Math.floor(body.batchSize)
        : settings.batch_size;
      const force = body.force === true;

      let runId = typeof body.runId === "string" && isValidUUID(body.runId)
        ? body.runId
        : null;

      if (!runId) {
        const created = await createPersistentSyncRun(supabaseAdmin, {
          triggerSource: "manual_sync_all",
          triggeredBy: adminUserId,
          batchSize: requestedBatchSize,
        });

        if (created.conflict) {
          return jsonResponse(
            req,
            {
              success: false,
              error:
                "Another bulk or scheduled Merchant Center synchronization is already running. Please wait for it to finish.",
            },
            409,
          );
        }

        runId = created.runId!;
        if (created.totalItems === 0) {
          return jsonResponse(req, {
            success: true,
            action: "sync_all",
            runId,
            status: "completed",
            hasMore: false,
            totalItems: 0,
            processedItems: 0,
            succeededCount: 0,
            skippedCount: 0,
            invalidCount: 0,
            failedCount: 0,
            deletedCount: 0,
            batchResults: [],
          });
        }
      }

      const credentials = parseServiceAccountJson(
        Deno.env.get("GOOGLE_SERVICE_ACCOUNT_JSON"),
      );
      const accessToken = await getGoogleAccessToken(credentials);

      const report = await processSyncRunBatch(supabaseAdmin, runId, {
        batchSize: requestedBatchSize,
        maxConcurrency: settings.max_concurrency,
        refreshWindowDays: settings.refresh_window_days,
        force,
        accessToken,
      });

      return jsonResponse(req, {
        success: true,
        action: "sync_all",
        ...report,
      });
    }

    // --------------------------------------------------------------------------
    // ACTION: scheduled_sync (daily automated run via pg_cron + pg_net)
    // --------------------------------------------------------------------------
    if (action === "scheduled_sync") {
      const settings = await fetchMerchantSettings(supabaseAdmin);

      if (isCronCaller && !settings.scheduled_sync_enabled) {
        return jsonResponse(req, {
          success: true,
          action: "scheduled_sync",
          skipped: true,
          reason:
            "Scheduled synchronization is currently disabled in google_merchant_settings.",
        });
      }

      const created = await createPersistentSyncRun(supabaseAdmin, {
        triggerSource: "scheduled_cron",
        triggeredBy: adminUserId,
        batchSize: settings.batch_size,
      });

      if (created.conflict) {
        return jsonResponse(
          req,
          {
            success: false,
            action: "scheduled_sync",
            error: "Another synchronization run is already in progress.",
          },
          409,
        );
      }

      const runId = created.runId!;
      const credentials = parseServiceAccountJson(
        Deno.env.get("GOOGLE_SERVICE_ACCOUNT_JSON"),
      );
      const accessToken = await getGoogleAccessToken(credentials);

      let latestReport = {
        runId,
        status: "completed",
        hasMore: false,
        totalItems: created.totalItems || 0,
        processedItems: 0,
        succeededCount: 0,
        skippedCount: 0,
        invalidCount: 0,
        failedCount: 0,
        deletedCount: 0,
        batchResults: [] as Array<Record<string, unknown>>,
      };

      // Process multiple batches safely within Edge Function execution time budget (45s)
      const startedMs = Date.now();
      const maxExecutionMs = 45_000;

      if ((created.totalItems || 0) > 0) {
        do {
          latestReport = await processSyncRunBatch(supabaseAdmin, runId, {
            batchSize: settings.batch_size,
            maxConcurrency: settings.max_concurrency,
            refreshWindowDays: settings.refresh_window_days,
            force: false,
            accessToken,
          });
        } while (
          latestReport.hasMore && Date.now() - startedMs < maxExecutionMs
        );
      }

      // Also refresh Google Merchant statuses if time budget permits
      let statusRefreshResult: Record<string, unknown> | null = null;
      if (Date.now() - startedMs < maxExecutionMs) {
        try {
          statusRefreshResult = await refreshGoogleMerchantStatuses(
            supabaseAdmin,
            accessToken,
            adminUserId,
          );
        } catch (refreshErr) {
          statusRefreshResult = {
            error: refreshErr instanceof Error
              ? refreshErr.message
              : "Status refresh failed",
          };
        }
      }

      return jsonResponse(req, {
        success: true,
        action: "scheduled_sync",
        ...latestReport,
        statusRefresh: statusRefreshResult,
      });
    }

    // --------------------------------------------------------------------------
    // ACTION: refresh_statuses (Merchant API v1 products.list monitoring)
    // --------------------------------------------------------------------------
    if (action === "refresh_statuses") {
      const credentials = parseServiceAccountJson(
        Deno.env.get("GOOGLE_SERVICE_ACCOUNT_JSON"),
      );
      const accessToken = await getGoogleAccessToken(credentials);
      const result = await refreshGoogleMerchantStatuses(
        supabaseAdmin,
        accessToken,
        adminUserId,
      );

      return jsonResponse(req, {
        success: true,
        action: "refresh_statuses",
        ...result,
      });
    }

    // --------------------------------------------------------------------------
    // ACTION: approve_all_published (admin-only bulk approval, zero Google sync)
    // --------------------------------------------------------------------------
    if (action === "approve_all_published") {
      if (body.confirm !== true || body.rightsConfirmed !== true) {
        return jsonResponse(
          req,
          {
            error:
              'Explicit confirmation and rights acknowledgement required. Pass "confirm": true and "rightsConfirmed": true.',
          },
          400,
        );
      }

      const rawNotes = typeof body.reviewNotes === "string"
        ? body.reviewNotes.trim().slice(0, 500)
        : "";
      const reviewNotes = rawNotes ||
        "Bulk approved by administrator after catalogue rights review.";

      const [products, controls] = await Promise.all([
        fetchAllProductsWithImages(supabaseAdmin),
        fetchAllMerchantControls(supabaseAdmin),
      ]);

      const controlsByProductId = new Map<string, DbMerchantControl>();
      for (const c of controls) {
        controlsByProductId.set(c.product_id, c);
      }

      const { toApprove, alreadyApprovedCount, skippedNonPublishedCount } =
        selectProductsForBulkApproval(products, controlsByProductId);

      const nowIso = new Date().toISOString();
      let approvedCount = 0;
      const failures: Array<{
        productId: string;
        slug: string;
        error: string;
      }> = [];

      // Upsert in chunks of 100; fall back to per-row upsert on chunk failure so
      // individual errors are reported accurately without aborting the entire batch.
      const chunkSize = 100;
      for (let i = 0; i < toApprove.length; i += chunkSize) {
        const chunk = toApprove.slice(i, i + chunkSize);
        const rows = chunk.map((p) => ({
          product_id: p.id,
          approved_for_sync: true,
          rights_confirmed: true,
          reviewed_by: adminUserId,
          reviewed_at: nowIso,
          review_notes: reviewNotes,
        }));

        const { error: chunkErr } = await supabaseAdmin
          .from("google_merchant_product_controls")
          .upsert(rows, { onConflict: "product_id" });

        if (!chunkErr) {
          approvedCount += chunk.length;
        } else {
          for (const p of chunk) {
            const { error: rowErr } = await supabaseAdmin
              .from("google_merchant_product_controls")
              .upsert(
                {
                  product_id: p.id,
                  approved_for_sync: true,
                  rights_confirmed: true,
                  reviewed_by: adminUserId,
                  reviewed_at: nowIso,
                  review_notes: reviewNotes,
                },
                { onConflict: "product_id" },
              );
            if (rowErr) {
              failures.push({
                productId: p.id,
                slug: p.slug,
                error: rowErr.message,
              });
            } else {
              approvedCount += 1;
            }
          }
        }
      }

      return jsonResponse(req, {
        success: failures.length === 0,
        action: "approve_all_published",
        approvedCount,
        alreadyApprovedCount,
        skippedNonPublishedCount,
        failedCount: failures.length,
        failures,
      });
    }

    return jsonResponse(req, { error: "Unhandled action" }, 400);
  } catch (err) {
    const safeMessage = err instanceof Error
      ? err.message
      : "Internal server error";
    console.error("google-merchant-sync error:", safeMessage);
    return jsonResponse(req, { error: safeMessage }, 500);
  }
});
