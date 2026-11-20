import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import {
  AUTHORIZED_TEST_PRODUCT_ID,
  DEFAULT_MEDIA_WORKER_URL,
  DEFAULT_STOREFRONT_SITE_URL,
  MERCHANT_ACCOUNT_ID,
  MERCHANT_DATA_SOURCE_ID,
  MERCHANT_PRODUCT_INPUTS_INSERT_URL,
  type DbProduct,
  type ImageCheckResult,
  getGoogleAccessToken,
  insertMerchantProductInput,
  isAuthorizedTestProductId,
  isValidUUID,
  mapProductToMerchantInput,
  parseServiceAccountJson,
  verifyImageAccessibility,
} from "./merchant.ts";

// CORS is intentionally restricted to SAWAH's admin origins, matching
// `supabase/functions/product-media-storage/index.ts`.
// CORS is not an authentication mechanism; every non-preflight request still
// requires a valid Supabase user token and an `admin_users` record below.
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

Deno.serve(async (req: Request): Promise<Response> => {
  const origin = req.headers.get("Origin");
  const corsHeaders = getCorsHeaders(origin);

  // Reject unknown browser origins. Non-browser clients without an Origin header
  // are still permitted through CORS checks but must pass strict admin auth below.
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return jsonResponse(req, { error: "Origin not allowed" }, 403);
  }

  // Gateway verify_jwt = false allows preflight to reach this handler.
  // Actual POST requests are authenticated explicitly below.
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

    // 1. Mandatory administrator authentication (never trust client-supplied user ID)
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

    // 2. Parse JSON request body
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
    if (action !== "preview" && action !== "sync_one") {
      return jsonResponse(
        req,
        {
          error:
            `Invalid action "${String(action ?? "")}". Supported actions: "preview", "sync_one".`,
        },
        400,
      );
    }

    // 3. Enforce explicit productId & Stage-1 single-product allowlist
    const rawProductId = action === "preview" && body.productId === undefined
      ? AUTHORIZED_TEST_PRODUCT_ID
      : body.productId;

    if (!isValidUUID(rawProductId)) {
      return jsonResponse(
        req,
        { error: "Invalid or missing productId. Must be a valid UUID." },
        400,
      );
    }

    if (!isAuthorizedTestProductId(rawProductId)) {
      return jsonResponse(
        req,
        {
          error:
            "Product not authorized for Stage-1 Merchant Center sync. Only the explicitly approved test product UUID is allowed until catalogue licensing review is completed.",
          authorizedTestProductId: AUTHORIZED_TEST_PRODUCT_ID,
        },
        403,
      );
    }

    // 4. For `sync_one`, require explicit confirmation flag
    if (action === "sync_one" && body.confirm !== true) {
      return jsonResponse(
        req,
        {
          error:
            'Explicit confirmation required. Pass "confirm": true to submit this product to Google Merchant Center.',
        },
        400,
      );
    }

    // 5. Fetch product + product_images from Supabase (server-side service role)
    const { data: product, error: productErr } = await supabaseAdmin
      .from("products")
      .select(`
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
      `)
      .eq("id", rawProductId)
      .maybeSingle();

    if (productErr) {
      throw new Error("Failed to query product record from database.");
    }

    if (!product) {
      return jsonResponse(
        req,
        { error: `Product ${rawProductId} was not found.` },
        404,
      );
    }

    const dbProduct = product as unknown as DbProduct;

    if (dbProduct.status !== "published") {
      return jsonResponse(
        req,
        {
          error:
            `Product "${dbProduct.slug}" has status "${dbProduct.status}". Only published products may be synced to Google Merchant Center.`,
        },
        422,
      );
    }

    // 6. Map and validate product payload
    const mapping = mapProductToMerchantInput(dbProduct, {
      siteUrl: SITE_URL,
      mediaWorkerUrl: MEDIA_WORKER_URL,
    });

    // 7. Verify live accessibility of every candidate image URL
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

    const imageChecks: ImageCheckResult[] = await Promise.all(
      imageTargets.map((img) => verifyImageAccessibility(img)),
    );

    const validationErrors = [...mapping.errors];
    const validationWarnings = [...mapping.warnings];

    const primaryCheck = imageChecks.find((c) => c.isPrimary);
    if (primaryCheck && !primaryCheck.ok) {
      validationErrors.push({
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
        validationWarnings.push({
          code: "ADDITIONAL_IMAGE_INACCESSIBLE",
          field: "productAttributes.additionalImageLinks",
          message: `Additional image (${check.imageId}) is inaccessible and excluded: ${
            check.error || "check failed"
          }`,
        });
      }
    }

    // Exclude inaccessible additional images from the final payload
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

    const isValid = validationErrors.length === 0 && finalPayload !== null;

    // --------------------------------------------------------------------------
    // ACTION 1: preview (zero Google API write requests)
    // --------------------------------------------------------------------------
    if (action === "preview") {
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
        validation: {
          valid: isValid,
          errors: validationErrors,
          warnings: validationWarnings,
          imageChecks,
        },
        payload: isValid ? finalPayload : null,
      });
    }

    // --------------------------------------------------------------------------
    // ACTION 2: sync_one (explicitly confirmed single-product write)
    // --------------------------------------------------------------------------
    if (!isValid || !finalPayload) {
      return jsonResponse(
        req,
        {
          success: false,
          action: "sync_one",
          error:
            "Product failed pre-submission validation. Resolve all validation errors before syncing.",
          validation: {
            valid: false,
            errors: validationErrors,
            warnings: validationWarnings,
            imageChecks,
          },
        },
        422,
      );
    }

    const credentials = parseServiceAccountJson(
      Deno.env.get("GOOGLE_SERVICE_ACCOUNT_JSON"),
    );
    const accessToken = await getGoogleAccessToken(credentials);

    const insertResult = await insertMerchantProductInput(
      finalPayload,
      accessToken,
    );

    if (!insertResult.ok) {
      return jsonResponse(
        req,
        {
          success: false,
          action: "sync_one",
          error:
            `Google Merchant API rejected the product input (HTTP ${insertResult.status}).`,
          merchantStatus: insertResult.status,
          merchantResponse: insertResult.data,
          warnings: validationWarnings,
        },
        insertResult.status >= 400 && insertResult.status < 600
          ? insertResult.status
          : 502,
      );
    }

    return jsonResponse(req, {
      success: true,
      action: "sync_one",
      merchant: {
        accountId: MERCHANT_ACCOUNT_ID,
        dataSourceId: MERCHANT_DATA_SOURCE_ID,
        status: insertResult.status,
      },
      submittedOfferId: finalPayload.offerId,
      warnings: validationWarnings,
      merchantResponse: insertResult.data,
    });
  } catch (err) {
    // Never log or return raw secrets, private keys, or access tokens.
    const safeMessage = err instanceof Error
      ? err.message
      : "Internal server error";
    console.error("google-merchant-sync error:", safeMessage);
    return jsonResponse(req, { error: safeMessage }, 500);
  }
});
