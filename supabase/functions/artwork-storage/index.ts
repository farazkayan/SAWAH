import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
  ListObjectVersionsCommand,
} from "npm:@aws-sdk/client-s3@3.750.0";
import { getSignedUrl } from "npm:@aws-sdk/s3-request-presigner@3.750.0";

const DEFAULT_ALLOWED_ORIGINS = new Set([
  "https://sawah.farazkh.dev",
  "https://www.sawah.farazkh.dev",
  "https://admin.sawah.farazkh.dev",
  "https://adminsawah.pages.dev",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return true;
  if (DEFAULT_ALLOWED_ORIGINS.has(origin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.(sawah|adminsawah)\.pages\.dev$/i.test(origin)) return true;
  const extra = (Deno.env.get("ALLOWED_ORIGINS") || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  return extra.includes(origin);
}

function getCorsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-guest-session-id, x-upload-session-token, x-guest-session-token, x-idempotency-key, idempotency-key",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "Cache-Control": "no-store",
  };
  if (origin && isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

const BUCKET_NAME = "sawah-customer-artworks";
const B2_ENDPOINT = Deno.env.get("B2_ARTWORKS_ENDPOINT") || "https://s3.eu-central-003.backblazeb2.com";
const B2_REGION = Deno.env.get("B2_ARTWORKS_REGION") || "eu-central-003";
const B2_KEY_ID = Deno.env.get("B2_ARTWORKS_KEY_ID") || "";
const B2_APP_KEY = Deno.env.get("B2_ARTWORKS_APPLICATION_KEY") || "";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

const ALLOWED_CONTENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB max
const UNVERIFIED_RETENTION_MS = 24 * 60 * 60 * 1000; // 24 hours for unverified/abandoned uploads
const VERIFIED_RETENTION_MS = 45 * 24 * 60 * 60 * 1000; // 45 days default post-verification
const REPLACEMENT_WINDOW_MS = 3 * 24 * 60 * 60 * 1000; // 3-day replacement guarantee protection
const ACTIVE_ORDER_STATUSES = new Set([
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Out for Delivery",
]);

function getS3Client() {
  if (!B2_KEY_ID || !B2_APP_KEY) {
    throw new Error("Backblaze B2 credentials (B2_ARTWORKS_KEY_ID, B2_ARTWORKS_APPLICATION_KEY) are not configured");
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

function detectImageMagicMime(bytes: Uint8Array): string | null {
  if (!bytes || bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
    if (["heic", "heix", "hevc", "hevx"].includes(brand)) return "image/heic";
    if (["mif1", "msf1", "heif"].includes(brand)) return "image/heif";
  }
  return null;
}

function sanitizeDownloadFilename(name: string | null | undefined): string {
  const cleaned = String(name || "sawah-artwork.jpg")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 100);
  return cleaned || "sawah-artwork.jpg";
}

async function deleteAllB2Versions(s3: S3Client, exactKey: string): Promise<void> {
  let keyMarker: string | undefined;
  let versionIdMarker: string | undefined;
  let isTruncated = true;

  while (isTruncated) {
    const listRes = await s3.send(
      new ListObjectVersionsCommand({
        Bucket: BUCKET_NAME,
        Prefix: exactKey,
        KeyMarker: keyMarker,
        VersionIdMarker: versionIdMarker,
      })
    );

    const targets = [
      ...(listRes.Versions || []).filter((v) => v.Key === exactKey && v.VersionId),
      ...(listRes.DeleteMarkers || []).filter((dm) => dm.Key === exactKey && dm.VersionId),
    ];

    for (const target of targets) {
      await s3.send(
        new DeleteObjectCommand({
          Bucket: BUCKET_NAME,
          Key: exactKey,
          VersionId: target.VersionId,
        })
      );
    }

    isTruncated = Boolean(listRes.IsTruncated);
    keyMarker = listRes.NextKeyMarker;
    versionIdMarker = listRes.NextVersionIdMarker;
  }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const corsHeaders = getCorsHeaders(origin);

  if (origin && !isAllowedOrigin(origin)) {
    return new Response(JSON.stringify({ error: "Origin not allowed" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json", "Allow": "POST, OPTIONS" },
    });
  }

  try {
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    // Check optional authenticated user
    const authHeader = req.headers.get("Authorization");
    let requestingUser: any = null;
    let isAdmin = false;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.replace("Bearer ", "").trim();
      const { data: { user } } = await supabaseAdmin.auth.getUser(token);
      requestingUser = user;

      if (user) {
        const { data: adminRecord } = await supabaseAdmin
          .from("admin_users")
          .select("id, role")
          .eq("user_id", user.id)
          .maybeSingle();
        isAdmin = !!adminRecord;
      }
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return new Response(
        JSON.stringify({ error: "Request body must be a JSON object." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const { action } = body;

    // Helper to resolve guest upload session
    const rawSessionToken = String(
      req.headers.get("x-upload-session-token") ||
      req.headers.get("x-guest-session-token") ||
      req.headers.get("x-guest-session-id") ||
      body.uploadSessionToken ||
      body.guestSessionToken ||
      body.guestSessionId ||
      ""
    ).trim().slice(0, 100);

    async function getActiveGuestSession(token: string) {
      if (!token) return null;
      const { data, error } = await supabaseAdmin
        .from("guest_upload_sessions")
        .select("*")
        .eq("session_token", token)
        .maybeSingle();

      if (error || !data) return null;
      if (!data.is_active) return null;
      if (new Date(data.expires_at).getTime() < Date.now()) return null;
      return data;
    }

    // 1. ISSUE SHORT-LIVED GUEST UPLOAD AUTHORIZATION
    if (action === "request-upload-authorization") {
      const purpose = body.purpose === "cart_customization" ? "cart_customization" : "custom_framing_checkout";
      const sessionToken = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour validity

      const { data: sessionRecord, error: sessionErr } = await supabaseAdmin
        .from("guest_upload_sessions")
        .insert({
          session_token: sessionToken,
          purpose,
          expires_at: expiresAt,
          upload_count: 0,
          max_uploads: 5,
          is_active: true,
        })
        .select()
        .single();

      if (sessionErr) {
        throw new Error(`Failed to initialize guest upload authorization: ${sessionErr.message}`);
      }

      return new Response(
        JSON.stringify({
          success: true,
          uploadSessionToken: sessionRecord.session_token,
          expiresAt: sessionRecord.expires_at,
          maxUploads: sessionRecord.max_uploads,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. GENERATE PRESIGNED UPLOAD URL (Requires Auth or Active Guest Session)
    if (action === "create-upload-url") {
      const { contentType, fileSizeBytes, filename } = body;

      let guestSession = null;
      if (!requestingUser) {
        if (!rawSessionToken) {
          return new Response(
            JSON.stringify({
              error: "Upload authorization required: Please obtain a valid checkout upload session token before uploading artwork.",
            }),
            { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        guestSession = await getActiveGuestSession(rawSessionToken);
        if (!guestSession) {
          return new Response(
            JSON.stringify({
              error: "Forbidden: Upload authorization session is invalid or has expired. Please refresh the page.",
            }),
            { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (guestSession.upload_count >= guestSession.max_uploads) {
          return new Response(
            JSON.stringify({
              error: `Upload quota exceeded: Maximum of ${guestSession.max_uploads} artwork uploads allowed per guest session.`,
            }),
            { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }

      const normalizedType = typeof contentType === "string" ? contentType.toLowerCase().trim() : "";
      if (!normalizedType || !ALLOWED_CONTENT_TYPES.has(normalizedType)) {
        return new Response(
          JSON.stringify({
            error: "Unsupported file type. Please upload a high-resolution JPEG, PNG, WebP, or HEIC image.",
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const parsedSize = Number(fileSizeBytes);
      if (!Number.isFinite(parsedSize) || parsedSize <= 0 || parsedSize > MAX_FILE_SIZE_BYTES) {
        return new Response(
          JSON.stringify({ error: "Valid file size up to 25 MB is required." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Reserve one upload slot atomically. The compare-and-set on upload_count means parallel
      // requests cannot all pass the quota check above using the same stale count.
      if (guestSession) {
        const { data: reserved, error: reserveErr } = await supabaseAdmin
          .from("guest_upload_sessions")
          .update({ upload_count: guestSession.upload_count + 1 })
          .eq("id", guestSession.id)
          .eq("upload_count", guestSession.upload_count)
          .select("id");
        if (reserveErr) {
          throw new Error(`Failed to reserve guest upload slot: ${reserveErr.message}`);
        }
        if (!reserved || reserved.length === 0) {
          return new Response(
            JSON.stringify({ error: "Another upload is starting. Please try again in a moment." }),
            { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }

      // Generate secure non-guessable object key strictly controlled by server
      const fileExt =
        normalizedType === "image/png"
          ? "png"
          : normalizedType === "image/webp"
          ? "webp"
          : normalizedType === "image/heic"
          ? "heic"
          : normalizedType === "image/heif"
          ? "heif"
          : "jpg";
      const assetId = crypto.randomUUID();
      const storageKey = `artworks/${new Date().toISOString().slice(0, 10)}/${assetId}.${fileExt}`;

      const s3 = getS3Client();
      const command = new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: storageKey,
        ContentType: normalizedType,
        ContentLength: Math.floor(parsedSize),
        ServerSideEncryption: "AES256",
        Metadata: {
          "asset-id": assetId,
          "uploaded-by": requestingUser?.id || (guestSession ? `guest-${guestSession.id}` : "guest"),
        },
      });

      const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 900 });
      const initialRetentionUntil = new Date(Date.now() + UNVERIFIED_RETENTION_MS).toISOString();

      const { data: assetRecord, error: dbError } = await supabaseAdmin
        .from("artwork_assets")
        .insert({
          id: assetId,
          user_id: requestingUser?.id || null,
          guest_session_id: requestingUser ? null : (guestSession ? guestSession.session_token : null),
          storage_key: storageKey,
          bucket_name: BUCKET_NAME,
          original_filename: sanitizeDownloadFilename(filename),
          content_type: normalizedType,
          file_size_bytes: Math.floor(parsedSize),
          is_verified: false,
          retention_until: initialRetentionUntil,
        })
        .select()
        .single();

      if (dbError) {
        throw new Error(`Database error storing artwork metadata: ${dbError.message}`);
      }

      return new Response(
        JSON.stringify({
          success: true,
          uploadUrl,
          assetId: assetRecord.id,
          storageKey,
          expiresInSeconds: 900,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 3. CONFIRM UPLOAD SUCCESS (Real B2 HeadObject + Binary Magic-Byte Verification)
    if (action === "confirm-upload") {
      const { assetId } = body;
      if (!assetId) {
        return new Response(
          JSON.stringify({ error: "Missing assetId parameter" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: asset, error: fetchErr } = await supabaseAdmin
        .from("artwork_assets")
        .select("*")
        .eq("id", assetId)
        .maybeSingle();

      if (fetchErr || !asset || asset.deleted_at) {
        return new Response(
          JSON.stringify({ error: "Artwork asset not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const isOwner = Boolean(requestingUser && asset.user_id === requestingUser.id);
      let isGuestOwner = false;
      if (!requestingUser && rawSessionToken && asset.guest_session_id === rawSessionToken) {
        const activeGuest = await getActiveGuestSession(rawSessionToken);
        isGuestOwner = Boolean(activeGuest);
      }

      if (!isAdmin && !isOwner && !isGuestOwner) {
        return new Response(
          JSON.stringify({ error: "Forbidden: You are not authorized to confirm this artwork." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Inspect actual uploaded B2 object size and binary magic bytes
      const s3 = getS3Client();
      let actualSize = 0;
      try {
        const head = await s3.send(
          new HeadObjectCommand({
            Bucket: BUCKET_NAME,
            Key: asset.storage_key,
          })
        );
        actualSize = Number(head.ContentLength || 0);
      } catch {
        return new Response(
          JSON.stringify({ error: "Uploaded file could not be verified in private storage." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (actualSize <= 0 || actualSize > MAX_FILE_SIZE_BYTES) {
        await deleteAllB2Versions(s3, asset.storage_key).catch(() => {});
        await supabaseAdmin
          .from("artwork_assets")
          .update({
            deleted_at: new Date().toISOString(),
            deleted_by: "upload-validator",
            deletion_reason: "invalid_file_size",
          })
          .eq("id", assetId);

        return new Response(
          JSON.stringify({ error: "Uploaded file size is invalid or exceeds the 25 MB limit." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const rangeObj = await s3.send(
        new GetObjectCommand({
          Bucket: BUCKET_NAME,
          Key: asset.storage_key,
          Range: "bytes=0-511",
        })
      );
      const headerBytes = rangeObj.Body ? await rangeObj.Body.transformToByteArray() : new Uint8Array();
      const detectedMime = detectImageMagicMime(headerBytes);

      if (!detectedMime || !ALLOWED_CONTENT_TYPES.has(detectedMime)) {
        await deleteAllB2Versions(s3, asset.storage_key).catch(() => {});
        await supabaseAdmin
          .from("artwork_assets")
          .update({
            deleted_at: new Date().toISOString(),
            deleted_by: "upload-validator",
            deletion_reason: "invalid_magic_bytes",
          })
          .eq("id", assetId);

        return new Response(
          JSON.stringify({ error: "Invalid image file signature. Only authentic JPEG, PNG, WebP, or HEIC images are permitted." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const verifiedRetentionUntil = new Date(Date.now() + VERIFIED_RETENTION_MS).toISOString();
      const { error: updateError } = await supabaseAdmin
        .from("artwork_assets")
        .update({
          is_verified: true,
          content_type: detectedMime,
          file_size_bytes: actualSize,
          // Only the first confirmation sets retention, so repeat calls cannot extend it forever
          ...(asset.is_verified ? {} : { retention_until: verifiedRetentionUntil }),
        })
        .eq("id", assetId);

      if (updateError) {
        throw updateError;
      }

      return new Response(
        JSON.stringify({
          success: true,
          message: "Artwork verified successfully",
          verifiedMime: detectedMime,
          fileSizeBytes: actualSize,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 4. GENERATE SHORT-LIVED SIGNED DOWNLOAD URL (Strictly Admin or Active Owner Only)
    if (action === "create-download-url") {
      const { assetId, storageKey } = body;

      let query = supabaseAdmin.from("artwork_assets").select("*");
      if (assetId) {
        query = query.eq("id", assetId);
      } else if (storageKey) {
        query = query.eq("storage_key", storageKey);
      } else {
        return new Response(
          JSON.stringify({ error: "assetId or storageKey required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: asset, error: fetchErr } = await query.maybeSingle();
      if (fetchErr || !asset) {
        return new Response(
          JSON.stringify({ error: "Artwork not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (asset.deleted_at) {
        return new Response(
          JSON.stringify({ error: "This artwork has been permanently deleted per retention policy." }),
          { status: 410, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const isOwner = Boolean(requestingUser && asset.user_id === requestingUser.id);
      let isGuestOwner = false;
      if (!requestingUser && rawSessionToken && asset.guest_session_id === rawSessionToken) {
        const activeGuest = await getActiveGuestSession(rawSessionToken);
        isGuestOwner = Boolean(activeGuest);
      }

      if (!isAdmin && !isOwner && !isGuestOwner) {
        return new Response(
          JSON.stringify({ error: "Forbidden: You are not authorized to download or view this artwork." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const safeFilename = sanitizeDownloadFilename(asset.original_filename);
      const s3 = getS3Client();
      const command = new GetObjectCommand({
        Bucket: BUCKET_NAME,
        Key: asset.storage_key,
        ResponseContentDisposition: `attachment; filename="${safeFilename}"`,
      });

      const downloadUrl = await getSignedUrl(s3, command, { expiresIn: 900 });

      return new Response(
        JSON.stringify({
          success: true,
          downloadUrl,
          filename: safeFilename,
          contentType: asset.content_type,
          expiresInSeconds: 900,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 5. OWNER OR ADMIN EARLY ARTWORK DELETION (Safe against active/unfulfilled orders)
    if (action === "delete-artwork") {
      const { assetId, reason } = body;
      if (!assetId) {
        return new Response(
          JSON.stringify({ error: "Missing assetId parameter" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (!requestingUser) {
        return new Response(
          JSON.stringify({ error: "Authentication required to delete artwork." }),
          { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: asset, error: fetchErr } = await supabaseAdmin
        .from("artwork_assets")
        .select("*")
        .eq("id", assetId)
        .maybeSingle();

      if (fetchErr || !asset) {
        return new Response(
          JSON.stringify({ error: "Artwork not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const isOwner = asset.user_id === requestingUser.id;
      if (!isAdmin && !isOwner) {
        return new Response(
          JSON.stringify({ error: "Forbidden: You are not authorized to delete this artwork." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (asset.deleted_at) {
        return new Response(
          JSON.stringify({ success: true, alreadyDeleted: true }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Check linked orders: never delete artwork needed for active fulfillment or active 3-day replacement window
      const { data: linkedItems, error: linkedErr } = await supabaseAdmin
        .from("order_items")
        .select("order_id, orders(id, status, updated_at)")
        .eq("custom_artwork_id", assetId);

      // Fail closed: deletion is permanent, so never delete when the order check itself failed
      if (linkedErr) {
        throw new Error(`Could not check linked orders before deletion: ${linkedErr.message}`);
      }

      for (const item of linkedItems || []) {
        const order = (item as any).orders;
        if (!order) continue;
        if (ACTIVE_ORDER_STATUSES.has(order.status)) {
          return new Response(
            JSON.stringify({
              error: "ACTIVE_ORDER_PROTECTED",
              message: "This photograph is linked to an active order currently being fulfilled and cannot be deleted until delivery is complete.",
            }),
            { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        if (
          !isAdmin &&
          (order.status === "Delivered" || order.status === "Completed") &&
          order.updated_at &&
          Date.now() - new Date(order.updated_at).getTime() < REPLACEMENT_WINDOW_MS
        ) {
          return new Response(
            JSON.stringify({
              error: "REPLACEMENT_WINDOW_PROTECTED",
              message: "Please wait until the 3-day replacement window concludes or contact SAWAH support for immediate deletion.",
            }),
            { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }

      const s3 = getS3Client();
      await deleteAllB2Versions(s3, asset.storage_key);

      // Clear preview thumbnails from order_items as well
      await supabaseAdmin
        .from("order_items")
        .update({ custom_thumbnail_url: null })
        .eq("custom_artwork_id", assetId);

      await supabaseAdmin
        .from("artwork_assets")
        .update({
          deleted_at: new Date().toISOString(),
          deleted_by: isAdmin ? `admin:${requestingUser.id}` : `customer:${requestingUser.id}`,
          deletion_reason: typeof reason === "string" && reason.trim() ? reason.trim().slice(0, 120) : "user_requested",
        })
        .eq("id", assetId);

      return new Response(
        JSON.stringify({ success: true, message: "Artwork permanently deleted." }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: `Unknown action: ${action}` }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("artwork-storage edge function error:", err);
    return new Response(
      JSON.stringify({ error: "The photo service had a problem. Please try again in a moment." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
