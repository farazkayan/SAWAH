import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { S3Client, PutObjectCommand, HeadObjectCommand, GetObjectCommand, DeleteObjectCommand } from "npm:@aws-sdk/client-s3@3.750.0";
import { getSignedUrl } from "npm:@aws-sdk/s3-request-presigner@3.750.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

const BUCKET_NAME = "sawah-product-media";
const B2_ENDPOINT = Deno.env.get("B2_ENDPOINT") || Deno.env.get("B2_ARTWORKS_ENDPOINT") || "https://s3.eu-central-003.backblazeb2.com";
const B2_REGION = Deno.env.get("B2_REGION") || Deno.env.get("B2_ARTWORKS_REGION") || "eu-central-003";
const B2_KEY_ID = Deno.env.get("B2_KEY_ID") || Deno.env.get("B2_ARTWORKS_KEY_ID") || "";
const B2_APP_KEY = Deno.env.get("B2_APP_KEY") || Deno.env.get("B2_ARTWORKS_APPLICATION_KEY") || "";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

function getS3Client() {
  if (!B2_KEY_ID || !B2_APP_KEY) {
    throw new Error("Backblaze B2 credentials are not configured in environment.");
  }
  return new S3Client({
    region: B2_REGION,
    endpoint: B2_ENDPOINT,
    credentials: {
      accessKeyId: B2_KEY_ID,
      secretAccessKey: B2_APP_KEY,
    },
    forcePathStyle: true,
  });
}

const ALLOWED_CONTENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB max

function isValidUUID(str: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(str);
}

function verifyMagicBytes(bytes: Uint8Array, contentType: string): boolean {
  if (bytes.length < 12) return false;

  if (contentType === "image/jpeg") {
    // JPEG starts with FF D8 FF
    return bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF;
  }

  if (contentType === "image/png") {
    // PNG starts with 89 50 4E 47 0D 0A 1A 0A
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4E &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0D &&
      bytes[5] === 0x0A &&
      bytes[6] === 0x1A &&
      bytes[7] === 0x0A
    );
  }

  if (contentType === "image/webp") {
    // WebP: RIFF at bytes 0-3 and WEBP at bytes 8-11
    const isRiff =
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46;
    const isWebp =
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50;
    return isRiff && isWebp;
  }

  return false;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    // 1. Mandatory Admin Authentication
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized: Missing Authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace("Bearer ", "").trim();
    const { data: { user }, error: userErr } = await supabaseAdmin.auth.getUser(token);

    if (userErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized: Invalid auth token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: adminRecord } = await supabaseAdmin
      .from("admin_users")
      .select("id, role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!adminRecord) {
      return new Response(JSON.stringify({ error: "Forbidden: Administrator privileges required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const { action } = body;

    // =========================================================================
    // 2. ACTION: CREATE PRESIGNED UPLOAD URL
    // =========================================================================
    if (action === "create-upload-url") {
      const { entityType, entityId, filename, contentType, fileSizeBytes } = body;

      if (entityType !== "product" && entityType !== "collection") {
        return new Response(JSON.stringify({ error: "Invalid entityType. Must be 'product' or 'collection'." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (!entityId || !isValidUUID(entityId)) {
        return new Response(JSON.stringify({ error: "Invalid entityId. Must be a valid UUID." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (!contentType || !ALLOWED_CONTENT_TYPES.has(contentType.toLowerCase())) {
        return new Response(JSON.stringify({ error: "Unsupported image type. Use JPEG, PNG, or WebP." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (fileSizeBytes && fileSizeBytes > MAX_FILE_SIZE_BYTES) {
        return new Response(JSON.stringify({ error: "Image file exceeds 25 MB limit." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const ext = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
      const storageKey = entityType === "product"
        ? `products/${entityId}/${Date.now()}-${crypto.randomUUID()}.${ext}`
        : `collections/${entityId}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

      const s3 = getS3Client();
      const command = new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: storageKey,
        ContentType: contentType,
        Metadata: {
          "entity-type": entityType,
          "entity-id": entityId,
          "uploaded-by": user.id,
          "original-filename": encodeURIComponent(filename || "image"),
        },
      });

      const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 900 });

      return new Response(
        JSON.stringify({
          success: true,
          uploadUrl,
          storageKey,
          expiresInSeconds: 900,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // =========================================================================
    // 3. ACTION: COMPLETE UPLOAD & VERIFY CONTENT
    // =========================================================================
    if (action === "complete-upload") {
      const { entityType, entityId, storageKey, altText } = body;

      if (!storageKey || typeof storageKey !== "string") {
        return new Response(JSON.stringify({ error: "storageKey is required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Strict namespace binding validation
      const expectedPrefix = entityType === "product" ? `products/${entityId}/` : `collections/${entityId}/`;
      if (!storageKey.startsWith(expectedPrefix)) {
        return new Response(JSON.stringify({ error: "Storage key namespace does not match specified entity ID." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const s3 = getS3Client();

      // 3.1 Verify object existence and metadata via HeadObject
      let head;
      try {
        head = await s3.send(new HeadObjectCommand({ Bucket: BUCKET_NAME, Key: storageKey }));
      } catch (err: any) {
        return new Response(JSON.stringify({ error: `Uploaded object not found in B2: ${err.message}` }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const contentLength = head.ContentLength || 0;
      const contentType = (head.ContentType || "image/webp").toLowerCase();

      // 3.2 Magic Byte Binary Signature Validation (first 512 bytes)
      try {
        const getRange = await s3.send(new GetObjectCommand({
          Bucket: BUCKET_NAME,
          Key: storageKey,
          Range: "bytes=0-511",
        }));

        const chunk = await getRange.Body?.transformToByteArray();
        if (!chunk || !verifyMagicBytes(chunk, contentType)) {
          // Delete corrupted/fraudulent binary from B2 immediately
          await s3.send(new DeleteObjectCommand({ Bucket: BUCKET_NAME, Key: storageKey }));
          return new Response(JSON.stringify({ error: "Invalid image content: Binary header does not match declared image type." }), {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      } catch (err: any) {
        return new Response(JSON.stringify({ error: `Failed to inspect image binary: ${err.message}` }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // 3.3 Persist verified record to Supabase
      if (entityType === "product") {
        // Query next display order
        const { data: existingImages } = await supabaseAdmin
          .from("product_images")
          .select("display_order")
          .eq("product_id", entityId)
          .order("display_order", { ascending: false })
          .limit(1);

        const nextOrder = existingImages && existingImages.length > 0 ? (existingImages[0].display_order + 1) : 0;

        const { data: newImage, error: dbErr } = await supabaseAdmin
          .from("product_images")
          .insert({
            product_id: entityId,
            storage_key: storageKey,
            alt_text: altText || "",
            display_order: nextOrder,
            content_type: contentType,
            file_size_bytes: contentLength,
          })
          .select()
          .single();

        if (dbErr) {
          throw new Error(`Database error saving product image: ${dbErr.message}`);
        }

        return new Response(
          JSON.stringify({ success: true, image: newImage }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } else {
        // Collection cover image update
        const { data: updatedCollection, error: colErr } = await supabaseAdmin
          .from("collections")
          .update({ cover_image_key: storageKey })
          .eq("id", entityId)
          .select()
          .single();

        if (colErr) {
          throw new Error(`Database error updating collection cover: ${colErr.message}`);
        }

        return new Response(
          JSON.stringify({ success: true, collection: updatedCollection }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // =========================================================================
    // 4. ACTION: DELETE IMAGE
    // =========================================================================
    if (action === "delete-image") {
      const { imageId } = body;
      if (!imageId || !isValidUUID(imageId)) {
        return new Response(JSON.stringify({ error: "Invalid imageId UUID." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Fetch image record to retrieve storage key
      const { data: img } = await supabaseAdmin
        .from("product_images")
        .select("id, storage_key, product_id")
        .eq("id", imageId)
        .maybeSingle();

      if (!img) {
        return new Response(JSON.stringify({ success: true, message: "Image already deleted" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Delete database row (trigger handle_product_image_after_delete automatically promotes next image)
      const { error: delErr } = await supabaseAdmin
        .from("product_images")
        .delete()
        .eq("id", imageId);

      if (delErr) {
        throw new Error(`Failed to delete image record: ${delErr.message}`);
      }

      return new Response(
        JSON.stringify({ success: true, message: "Image removed successfully" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ error: `Unknown action: ${action}` }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
