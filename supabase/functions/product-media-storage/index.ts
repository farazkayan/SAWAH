import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "npm:@aws-sdk/client-s3@3.750.0";
import { getSignedUrl } from "npm:@aws-sdk/s3-request-presigner@3.750.0";

// CORS is intentionally restricted to SAWAH's admin origins.
// CORS is not an authentication mechanism; every non-preflight request still
// requires a valid Supabase user token and an admin_users record below.
const ALLOWED_ORIGINS = new Set([
  "https://admin.sawah.farazkh.dev",
  "https://adminsawah.pages.dev",
  "https://sawah.farazkh.dev",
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
  return new Response(JSON.stringify(payload), { status, headers });
}

const BUCKET_NAME = "sawah-product-media";

const B2_ENDPOINT =
  Deno.env.get("B2_ENDPOINT") ||
  Deno.env.get("B2_ARTWORKS_ENDPOINT") ||
  "https://s3.eu-central-003.backblazeb2.com";

const B2_REGION =
  Deno.env.get("B2_REGION") ||
  Deno.env.get("B2_ARTWORKS_REGION") ||
  "eu-central-003";

const B2_KEY_ID =
  Deno.env.get("B2_PRODUCT_MEDIA_KEY_ID") ||
  Deno.env.get("B2_KEY_ID") ||
  Deno.env.get("B2_ARTWORKS_KEY_ID") ||
  "";

const B2_APP_KEY =
  Deno.env.get("B2_PRODUCT_MEDIA_APP_KEY") ||
  Deno.env.get("B2_APP_KEY") ||
  Deno.env.get("B2_ARTWORKS_APPLICATION_KEY") ||
  "";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

function getS3Client(): S3Client {
  if (!B2_KEY_ID || !B2_APP_KEY) {
    throw new Error(
      "Backblaze B2 credentials are not configured in the Edge Function environment.",
    );
  }

  return new S3Client({
    region: B2_REGION,
    endpoint: B2_ENDPOINT,
    credentials: {
      accessKeyId: B2_KEY_ID,
      secretAccessKey: B2_APP_KEY,
    },
    forcePathStyle: true,

    // Avoid automatically adding CRC32 checksums to presigned upload URLs.
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
}

const ALLOWED_CONTENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

type EntityType = "product" | "collection";

function isValidUUID(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      .test(value);
}

function isEntityType(value: unknown): value is EntityType {
  return value === "product" || value === "collection";
}

function getEntityPrefix(
  entityType: EntityType,
  entityId: string,
): string {
  return entityType === "product"
    ? `products/${entityId}/`
    : `collections/${entityId}/`;
}

function verifyMagicBytes(
  bytes: Uint8Array,
  contentType: string,
): boolean {
  if (bytes.length < 12) return false;

  if (contentType === "image/jpeg") {
    return bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff;
  }

  if (contentType === "image/png") {
    return bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
  }

  if (contentType === "image/webp") {
    const isRiff = bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46;

    const isWebp = bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50;

    return isRiff && isWebp;
  }

  return false;
}

Deno.serve(async (req: Request): Promise<Response> => {
  const origin = req.headers.get("Origin");
  const corsHeaders = getCorsHeaders(origin);

  // Reject unknown browser origins. Requests without an Origin header can
  // still be made by non-browser clients, but they must pass admin auth.
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return jsonResponse(req, { error: "Origin not allowed" }, 403);
  }

  // Gateway verify_jwt = false allows preflight to reach this handler.
  // Actual POST requests are authenticated explicitly below.
  if (req.method === "OPTIONS") {
    const requestedMethod = req.headers.get(
      "Access-Control-Request-Method",
    );

    if (requestedMethod && requestedMethod.toUpperCase() !== "POST") {
      return new Response(null, {
        status: 405,
        headers: corsHeaders,
      });
    }

    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  if (req.method !== "POST") {
    corsHeaders.set("Allow", "POST, OPTIONS");
    corsHeaders.set("Content-Type", "application/json; charset=utf-8");

    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      {
        status: 405,
        headers: corsHeaders,
      },
    );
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

    // 1. Mandatory administrator authentication.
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

    const { data: adminRecord, error: adminErr } =
      await supabaseAdmin
        .from("admin_users")
        .select("id, role")
        .eq("user_id", user.id)
        .maybeSingle();

    if (adminErr) {
      throw new Error(
        `Failed to verify administrator permissions: ${adminErr.message}`,
      );
    }

    if (!adminRecord) {
      return jsonResponse(
        req,
        { error: "Forbidden: Administrator privileges required" },
        403,
      );
    }

    let body: Record<string, unknown>;

    try {
      const parsed = await req.json();

      if (
        !parsed ||
        typeof parsed !== "object" ||
        Array.isArray(parsed)
      ) {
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

    // 2. Create a short-lived presigned upload URL.
    if (action === "create-upload-url") {
      const {
        entityType,
        entityId,
        filename,
        contentType,
        fileSizeBytes,
      } = body;

      if (!isEntityType(entityType)) {
        return jsonResponse(
          req,
          {
            error:
              "Invalid entityType. Must be 'product' or 'collection'.",
          },
          400,
        );
      }

      if (!isValidUUID(entityId)) {
        return jsonResponse(
          req,
          { error: "Invalid entityId. Must be a valid UUID." },
          400,
        );
      }

      const normalizedContentType = typeof contentType === "string"
        ? contentType.toLowerCase().trim()
        : "";

      if (!ALLOWED_CONTENT_TYPES.has(normalizedContentType)) {
        return jsonResponse(
          req,
          {
            error: "Unsupported image type. Use JPEG, PNG, or WebP.",
          },
          400,
        );
      }

      if (fileSizeBytes !== undefined) {
        if (
          typeof fileSizeBytes !== "number" ||
          !Number.isFinite(fileSizeBytes) ||
          fileSizeBytes <= 0
        ) {
          return jsonResponse(
            req,
            { error: "fileSizeBytes must be a positive number." },
            400,
          );
        }

        if (fileSizeBytes > MAX_FILE_SIZE_BYTES) {
          return jsonResponse(
            req,
            { error: "Image file exceeds 25 MB limit." },
            400,
          );
        }
      }

      const extension = normalizedContentType === "image/png"
        ? "png"
        : normalizedContentType === "image/webp"
        ? "webp"
        : "jpg";

      const storageKey =
        `${getEntityPrefix(entityType, entityId)}${Date.now()}-${
          crypto.randomUUID()
        }.${extension}`;

      const s3 = getS3Client();

      const safeFilename =
        typeof filename === "string" && filename.length > 0
          ? encodeURIComponent(filename.slice(0, 200))
          : "image";

      const command = new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: storageKey,
        ContentType: normalizedContentType,
        Metadata: {
          "entity-type": entityType,
          "entity-id": entityId,
          "uploaded-by": user.id,
          "original-filename": safeFilename,
        },
      });

      const uploadUrl = await getSignedUrl(
        s3,
        command,
        { expiresIn: 900 },
      );

      return jsonResponse(req, {
        success: true,
        uploadUrl,
        storageKey,
        expiresInSeconds: 900,
      });
    }

    // 3. Verify the uploaded object and persist its catalog record.
    if (action === "complete-upload") {
      const {
        entityType,
        entityId,
        storageKey,
        altText,
      } = body;

      if (!isEntityType(entityType) || !isValidUUID(entityId)) {
        return jsonResponse(
          req,
          { error: "A valid entityType and entityId are required." },
          400,
        );
      }

      if (typeof storageKey !== "string" || storageKey.length === 0) {
        return jsonResponse(
          req,
          { error: "storageKey is required" },
          400,
        );
      }

      const expectedPrefix = getEntityPrefix(entityType, entityId);

      if (
        !storageKey.startsWith(expectedPrefix) ||
        storageKey.length <= expectedPrefix.length
      ) {
        return jsonResponse(
          req,
          {
            error:
              "Storage key namespace does not match specified entity ID.",
          },
          400,
        );
      }

      const s3 = getS3Client();
      let head;

      try {
        head = await s3.send(
          new HeadObjectCommand({
            Bucket: BUCKET_NAME,
            Key: storageKey,
          }),
        );
      } catch (err) {
        console.error("B2 HeadObject failed:", err);

        return jsonResponse(
          req,
          { error: "Uploaded object was not found in B2." },
          404,
        );
      }

      const contentLength = head.ContentLength ?? 0;

      const verifiedContentType = (head.ContentType ?? "")
        .split(";")[0]
        .trim()
        .toLowerCase();

      if (
        contentLength <= 0 ||
        contentLength > MAX_FILE_SIZE_BYTES
      ) {
        await s3.send(
          new DeleteObjectCommand({
            Bucket: BUCKET_NAME,
            Key: storageKey,
          }),
        );

        return jsonResponse(
          req,
          {
            error:
              "Uploaded image is empty or exceeds the 25 MB limit.",
          },
          400,
        );
      }

      if (!ALLOWED_CONTENT_TYPES.has(verifiedContentType)) {
        await s3.send(
          new DeleteObjectCommand({
            Bucket: BUCKET_NAME,
            Key: storageKey,
          }),
        );

        return jsonResponse(
          req,
          {
            error:
              "Unsupported uploaded image type. Use JPEG, PNG, or WebP.",
          },
          400,
        );
      }

      // Verify the actual binary signature, not just the declared MIME type.
      try {
        const rangedObject = await s3.send(
          new GetObjectCommand({
            Bucket: BUCKET_NAME,
            Key: storageKey,
            Range: "bytes=0-511",
          }),
        );

        const bytes = await rangedObject.Body?.transformToByteArray();

        if (
          !bytes ||
          !verifyMagicBytes(bytes, verifiedContentType)
        ) {
          await s3.send(
            new DeleteObjectCommand({
              Bucket: BUCKET_NAME,
              Key: storageKey,
            }),
          );

          return jsonResponse(
            req,
            {
              error:
                "Invalid image content: binary header does not match declared image type.",
            },
            400,
          );
        }
      } catch (err) {
        console.error(
          "B2 image binary inspection failed:",
          err,
        );

        return jsonResponse(
          req,
          { error: "Failed to inspect uploaded image binary." },
          500,
        );
      }

      const normalizedAltText = typeof altText === "string"
        ? altText.slice(0, 500)
        : "";

      if (entityType === "product") {
        const {
          data: existingImages,
          error: imagesErr,
        } = await supabaseAdmin
          .from("product_images")
          .select("display_order")
          .eq("product_id", entityId)
          .order("display_order", { ascending: false })
          .limit(1);

        if (imagesErr) {
          await s3
            .send(new DeleteObjectCommand({ Bucket: BUCKET_NAME, Key: storageKey }))
            .catch(() => {});
          throw new Error(
            `Failed to read existing product images: ${imagesErr.message}`,
          );
        }

        const nextOrder =
          existingImages && existingImages.length > 0
            ? existingImages[0].display_order + 1
            : 0;

        const { data: newImage, error: dbErr } =
          await supabaseAdmin
            .from("product_images")
            .insert({
              product_id: entityId,
              storage_key: storageKey,
              alt_text: normalizedAltText,
              display_order: nextOrder,
              content_type: verifiedContentType,
              file_size_bytes: contentLength,
            })
            .select()
            .single();

        if (dbErr) {
          await s3
            .send(new DeleteObjectCommand({ Bucket: BUCKET_NAME, Key: storageKey }))
            .catch(() => {});
          throw new Error(
            `Database error saving product image: ${dbErr.message}`,
          );
        }

        return jsonResponse(req, {
          success: true,
          image: newImage,
          storageKey,
        });
      }

      const {
        data: updatedCollection,
        error: collectionErr,
      } = await supabaseAdmin
        .from("collections")
        .update({ cover_image_key: storageKey })
        .eq("id", entityId)
        .select()
        .single();

      if (collectionErr) {
        await s3
          .send(new DeleteObjectCommand({ Bucket: BUCKET_NAME, Key: storageKey }))
          .catch(() => {});
        throw new Error(
          `Database error updating collection cover: ${collectionErr.message}`,
        );
      }

      return jsonResponse(req, {
        success: true,
        collection: updatedCollection,
        storageKey,
      });
    }

    // 4. Delete a product gallery image record and clean up unreferenced B2 object.
    if (action === "delete-image") {
      const { imageId } = body;

      if (!isValidUUID(imageId)) {
        return jsonResponse(
          req,
          { error: "Invalid imageId UUID." },
          400,
        );
      }

      const {
        data: image,
        error: imageErr,
      } = await supabaseAdmin
        .from("product_images")
        .select("id, storage_key, product_id")
        .eq("id", imageId)
        .maybeSingle();

      if (imageErr) {
        throw new Error(
          `Failed to fetch product image: ${imageErr.message}`,
        );
      }

      if (!image) {
        return jsonResponse(req, {
          success: true,
          message: "Image already deleted",
        });
      }

      const { error: deleteErr } = await supabaseAdmin
        .from("product_images")
        .delete()
        .eq("id", imageId);

      if (deleteErr) {
        throw new Error(
          `Failed to delete image record: ${deleteErr.message}`,
        );
      }

      // Clean up the underlying B2 object only if no other DB record references it
      if (image.storage_key && !String(image.storage_key).startsWith("http")) {
        const [{ count: remainingImgRefs }, { count: remainingColRefs }] = await Promise.all([
          supabaseAdmin
            .from("product_images")
            .select("id", { count: "exact", head: true })
            .eq("storage_key", image.storage_key),
          supabaseAdmin
            .from("collections")
            .select("id", { count: "exact", head: true })
            .eq("cover_image_key", image.storage_key),
        ]);

        if ((remainingImgRefs ?? 0) === 0 && (remainingColRefs ?? 0) === 0) {
          try {
            const s3 = getS3Client();
            await s3.send(
              new DeleteObjectCommand({
                Bucket: BUCKET_NAME,
                Key: image.storage_key,
              }),
            );
          } catch (cleanupErr) {
            console.warn("Best-effort B2 cleanup after delete-image failed:", cleanupErr);
          }
        }
      }

      // The database trigger promotes the next gallery image when necessary.
      return jsonResponse(req, {
        success: true,
        message: "Image removed successfully",
      });
    }

    return jsonResponse(
      req,
      { error: `Unknown action: ${String(action)}` },
      400,
    );
  } catch (err) {
    console.error("product-media-storage error:", err);

    const message = err instanceof Error
      ? err.message
      : "Internal server error";

    return jsonResponse(req, { error: message }, 500);
  }
});