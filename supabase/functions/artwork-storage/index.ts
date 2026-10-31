import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { S3Client, PutObjectCommand, GetObjectCommand } from "npm:@aws-sdk/client-s3@3.750.0";
import { getSignedUrl } from "npm:@aws-sdk/s3-request-presigner@3.750.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-guest-session-id, x-upload-session-token, x-guest-session-token, x-idempotency-key, idempotency-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

const BUCKET_NAME = "sawah-customer-artworks";
const B2_ENDPOINT = Deno.env.get("B2_ARTWORKS_ENDPOINT") || "https://s3.eu-central-003.backblazeb2.com";
const B2_REGION = Deno.env.get("B2_ARTWORKS_REGION") || "eu-central-003";
const B2_KEY_ID = Deno.env.get("B2_ARTWORKS_KEY_ID") || "";
const B2_APP_KEY = Deno.env.get("B2_ARTWORKS_APPLICATION_KEY") || "";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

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

const ALLOWED_CONTENT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB max

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    // Check optional authenticated user
    const authHeader = req.headers.get("Authorization");
    let requestingUser = null;
    let isAdmin = false;

    if (authHeader) {
      const token = authHeader.replace("Bearer ", "");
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

    const body = await req.json();
    const { action } = body;

    // Helper to resolve guest upload session
    const rawSessionToken = (
      req.headers.get("x-upload-session-token") ||
      req.headers.get("x-guest-session-token") ||
      req.headers.get("x-guest-session-id") ||
      body.uploadSessionToken ||
      body.guestSessionToken ||
      body.guestSessionId ||
      ""
    ).trim();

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
      const purpose = body.purpose || "custom_framing_checkout";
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

      // Authorization verification: user must be authenticated customer OR hold valid guest session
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

      if (!contentType || !ALLOWED_CONTENT_TYPES.has(contentType.toLowerCase())) {
        return new Response(
          JSON.stringify({
            error: "Unsupported file type. Please upload a high-resolution JPEG, PNG, or WebP image.",
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (fileSizeBytes && fileSizeBytes > MAX_FILE_SIZE_BYTES) {
        return new Response(
          JSON.stringify({ error: "File exceeds the 25 MB upload limit." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Generate secure non-guessable object key strictly controlled by server
      const fileExt = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
      const assetId = crypto.randomUUID();
      const storageKey = `artworks/${new Date().toISOString().slice(0, 10)}/${assetId}.${fileExt}`;

      const s3 = getS3Client();
      const command = new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: storageKey,
        ContentType: contentType,
        ServerSideEncryption: "AES256",
        Metadata: {
          "asset-id": assetId,
          "uploaded-by": requestingUser?.id || (guestSession ? `guest-${guestSession.id}` : "guest"),
        },
      });

      // 15-minute presigned upload window
      const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 900 });

      // Record metadata in artwork_assets table
      const { data: assetRecord, error: dbError } = await supabaseAdmin
        .from("artwork_assets")
        .insert({
          id: assetId,
          user_id: requestingUser?.id || null,
          guest_session_id: requestingUser ? null : (guestSession ? guestSession.session_token : null),
          storage_key: storageKey,
          bucket_name: BUCKET_NAME,
          original_filename: filename || "artwork",
          content_type: contentType,
          file_size_bytes: fileSizeBytes || null,
          is_verified: false,
        })
        .select()
        .single();

      if (dbError) {
        throw new Error(`Database error storing artwork metadata: ${dbError.message}`);
      }

      // Increment upload count on guest session if guest
      if (guestSession) {
        await supabaseAdmin
          .from("guest_upload_sessions")
          .update({ upload_count: guestSession.upload_count + 1 })
          .eq("id", guestSession.id);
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

    // 3. CONFIRM UPLOAD SUCCESS
    if (action === "confirm-upload") {
      const { assetId } = body;
      if (!assetId) {
        return new Response(
          JSON.stringify({ error: "Missing assetId parameter" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Verify asset exists and caller is authorized
      const { data: asset, error: fetchErr } = await supabaseAdmin
        .from("artwork_assets")
        .select("*")
        .eq("id", assetId)
        .maybeSingle();

      if (fetchErr || !asset) {
        return new Response(
          JSON.stringify({ error: "Artwork asset not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const isOwner = requestingUser && asset.user_id === requestingUser.id;
      const isGuestOwner = !requestingUser && rawSessionToken && asset.guest_session_id === rawSessionToken;
      if (!isAdmin && !isOwner && !isGuestOwner) {
        return new Response(
          JSON.stringify({ error: "Forbidden: You are not authorized to confirm this artwork." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { error: updateError } = await supabaseAdmin
        .from("artwork_assets")
        .update({ is_verified: true })
        .eq("id", assetId);

      if (updateError) {
        throw updateError;
      }

      return new Response(
        JSON.stringify({ success: true, message: "Artwork verified successfully" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 4. GENERATE SHORT-LIVED SIGNED DOWNLOAD URL (Strictly Admin or Owner Only)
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

      // Authorization check: User must be an Admin OR authenticated asset owner OR authorized guest session owner
      const isOwner = requestingUser && asset.user_id === requestingUser.id;
      const isGuestOwner = !requestingUser && rawSessionToken && asset.guest_session_id === rawSessionToken;

      if (!isAdmin && !isOwner && !isGuestOwner) {
        return new Response(
          JSON.stringify({ error: "Forbidden: You are not authorized to download or view this artwork." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const s3 = getS3Client();
      const command = new GetObjectCommand({
        Bucket: BUCKET_NAME,
        Key: asset.storage_key,
      });

      // 15-minute presigned download window
      const downloadUrl = await getSignedUrl(s3, command, { expiresIn: 900 });

      return new Response(
        JSON.stringify({
          success: true,
          downloadUrl,
          filename: asset.original_filename,
          contentType: asset.content_type,
          expiresInSeconds: 900,
        }),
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
      JSON.stringify({ error: err.message || "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
