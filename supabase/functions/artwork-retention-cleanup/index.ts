import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import {
  S3Client,
  ListObjectVersionsCommand,
  DeleteObjectCommand,
} from "npm:@aws-sdk/client-s3@3.750.0";

const ALLOWED_ADMIN_ORIGINS = new Set([
  "https://admin.sawah.farazkh.dev",
  "https://adminsawah.pages.dev",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

function getCorsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Vary": "Origin",
    "Cache-Control": "no-store",
  };
  if (origin && ALLOWED_ADMIN_ORIGINS.has(origin)) {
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
const CRON_SECRET = Deno.env.get("CRON_SECRET") || "";

const ACTIVE_ORDER_STATUSES = new Set([
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Out for Delivery",
]);
const POST_DELIVERY_RETENTION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days after delivery (covers 3-day replacement + safety buffer)
const ACTIVE_ORDER_EXTENSION_MS = 14 * 24 * 60 * 60 * 1000; // Extend by 14 days while order is still in fulfillment

/** Compare secrets by digest so response timing reveals nothing about the expected value. */
async function secretsMatch(provided: string, expected: string): Promise<boolean> {
  if (!provided || !expected) return false;
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const left = new Uint8Array(a);
  const right = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
}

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

interface VersionTarget {
  key: string;
  versionId: string;
  isDeleteMarker: boolean;
}

async function enumerateAllObjectVersions(
  s3: S3Client,
  bucketName: string,
  exactKey: string
): Promise<VersionTarget[]> {
  const targets: VersionTarget[] = [];
  let keyMarker: string | undefined = undefined;
  let versionIdMarker: string | undefined = undefined;
  let isTruncated = true;

  while (isTruncated) {
    const listCmd: ListObjectVersionsCommand = new ListObjectVersionsCommand({
      Bucket: bucketName,
      Prefix: exactKey,
      KeyMarker: keyMarker,
      VersionIdMarker: versionIdMarker,
    });

    const response = await s3.send(listCmd);

    if (response.Versions && response.Versions.length > 0) {
      for (const v of response.Versions) {
        if (v.Key === exactKey && v.VersionId) {
          targets.push({
            key: exactKey,
            versionId: v.VersionId,
            isDeleteMarker: false,
          });
        }
      }
    }

    if (response.DeleteMarkers && response.DeleteMarkers.length > 0) {
      for (const dm of response.DeleteMarkers) {
        if (dm.Key === exactKey && dm.VersionId) {
          targets.push({
            key: exactKey,
            versionId: dm.VersionId,
            isDeleteMarker: true,
          });
        }
      }
    }

    isTruncated = !!response.IsTruncated;
    keyMarker = response.NextKeyMarker;
    versionIdMarker = response.NextVersionIdMarker;
  }

  return targets;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const corsHeaders = getCorsHeaders(origin);

  if (origin && !ALLOWED_ADMIN_ORIGINS.has(origin)) {
    return new Response(JSON.stringify({ error: "Origin not allowed" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    // 1. Rigorous Authorization Check
    const authHeader = req.headers.get("Authorization") || "";
    const cronSecretHeader = req.headers.get("x-cron-secret") || "";
    const token = authHeader.replace("Bearer ", "").trim();

    let isAuthorized = false;

    if (await secretsMatch(cronSecretHeader, CRON_SECRET)) {
      isAuthorized = true;
    } else if (await secretsMatch(token, SUPABASE_SERVICE_ROLE_KEY)) {
      isAuthorized = true;
    } else if (token) {
      const { data: { user }, error: userErr } = await supabaseAdmin.auth.getUser(token);
      if (!userErr && user) {
        const { data: adminRecord } = await supabaseAdmin
          .from("admin_users")
          .select("id, role")
          .eq("user_id", user.id)
          .maybeSingle();
        if (adminRecord) {
          isAuthorized = true;
        }
      }
    }

    if (!isAuthorized) {
      return new Response(
        JSON.stringify({ error: "Forbidden: Unauthorized invocation of retention cleanup." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Clean up stale expired guest upload sessions (> 24h past expiry)
    const guestCutoffIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    await supabaseAdmin
      .from("guest_upload_sessions")
      .delete()
      .lt("expires_at", guestCutoffIso);

    // 3. Query expired artwork assets whose retention_until has passed and deleted_at is null
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const { data: expiredAssets, error: queryErr } = await supabaseAdmin
      .from("artwork_assets")
      .select("id, storage_key, bucket_name, retention_until, created_at, is_verified")
      .lte("retention_until", nowIso)
      .is("deleted_at", null)
      .order("retention_until", { ascending: true })
      .limit(100);

    if (queryErr) {
      throw new Error(`Failed to query expired artworks: ${queryErr.message}`);
    }

    if (!expiredAssets || expiredAssets.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          message: "No expired artworks found. Retention schedule is up to date.",
          processedCount: 0,
          deletedCount: 0,
          protectedCount: 0,
          failedCount: 0,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const s3 = getS3Client();
    let deletedCount = 0;
    let protectedCount = 0;
    let failedCount = 0;
    const failures: Array<{ id: string; storageKey: string; error: string }> = [];

    // 4. Protect active/unfulfilled orders & recent deliveries; permanently purge truly expired assets + thumbnails
    for (const asset of expiredAssets) {
      try {
        const targetBucket = asset.bucket_name || BUCKET_NAME;

        if (targetBucket !== BUCKET_NAME) {
          throw new Error(`Security violation: Refusing to delete object from unexpected bucket ${targetBucket}`);
        }

        // Active Order & Post-Delivery Window Guard
        const { data: linkedItems, error: linkedErr } = await supabaseAdmin
          .from("order_items")
          .select("order_id, orders(id, status, updated_at)")
          .eq("custom_artwork_id", asset.id);

        // Fail closed: if the order lookup fails, keep the photo and retry on the next run
        if (linkedErr) {
          throw new Error(`Could not check linked orders: ${linkedErr.message}`);
        }

        let protectUntilMs: number | null = null;
        for (const item of linkedItems || []) {
          const order = (item as any).orders;
          if (!order) continue;

          if (ACTIVE_ORDER_STATUSES.has(order.status)) {
            const candidate = nowMs + ACTIVE_ORDER_EXTENSION_MS;
            protectUntilMs = Math.max(protectUntilMs ?? 0, candidate);
          } else if (order.status === "Delivered" || order.status === "Completed") {
            const deliveredAtMs = order.updated_at ? new Date(order.updated_at).getTime() : nowMs;
            const postDeliveryUntil = deliveredAtMs + POST_DELIVERY_RETENTION_MS;
            if (postDeliveryUntil > nowMs) {
              protectUntilMs = Math.max(protectUntilMs ?? 0, postDeliveryUntil);
            }
          }
        }

        if (protectUntilMs && protectUntilMs > nowMs) {
          await supabaseAdmin
            .from("artwork_assets")
            .update({ retention_until: new Date(protectUntilMs).toISOString() })
            .eq("id", asset.id);
          protectedCount++;
          continue;
        }

        const exactKey = asset.storage_key;

        // Step A: Enumerate all versions and delete markers for this exact key
        const versionsToDelete = await enumerateAllObjectVersions(s3, targetBucket, exactKey);

        // Step B: Permanently delete every version using its VersionId
        for (const target of versionsToDelete) {
          const deleteCmd = new DeleteObjectCommand({
            Bucket: targetBucket,
            Key: exactKey,
            VersionId: target.versionId,
          });
          await s3.send(deleteCmd);
        }

        // Step C: Verify 0 remaining versions exist in Backblaze B2
        const remainingVersions = await enumerateAllObjectVersions(s3, targetBucket, exactKey);
        if (remainingVersions.length > 0) {
          throw new Error(
            `Permanent deletion verification failed: ${remainingVersions.length} version(s) still exist for key ${exactKey}`
          );
        }

        // Step D: Purge base64 preview thumbnails from order_items so no photo copy remains in PostgreSQL
        await supabaseAdmin
          .from("order_items")
          .update({ custom_thumbnail_url: null })
          .eq("custom_artwork_id", asset.id);

        // Step E: Record permanent deletion audit fields in database
        const { error: updateErr } = await supabaseAdmin
          .from("artwork_assets")
          .update({
            deleted_at: new Date().toISOString(),
            deleted_by: "retention-cleanup",
            deletion_reason: asset.is_verified ? "retention_expired" : "abandoned_unverified_upload",
          })
          .eq("id", asset.id);

        if (updateErr) {
          console.error(`Failed to update deleted_at for asset ${asset.id}:`, updateErr);
          failedCount++;
          failures.push({ id: asset.id, storageKey: exactKey, error: updateErr.message });
        } else {
          deletedCount++;
        }
      } catch (err: any) {
        console.error(`Permanent deletion failed for asset ${asset.id}:`, err);
        failedCount++;
        failures.push({
          id: asset.id,
          storageKey: asset.storage_key,
          error: err.message || "Failed permanent deletion",
        });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        processedCount: expiredAssets.length,
        deletedCount,
        protectedCount,
        failedCount,
        failures,
        timestamp: new Date().toISOString(),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("artwork-retention-cleanup error:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
