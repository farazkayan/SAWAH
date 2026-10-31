import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import {
  S3Client,
  ListObjectVersionsCommand,
  DeleteObjectCommand,
} from "npm:@aws-sdk/client-s3@3.750.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

const BUCKET_NAME = "sawah-customer-artworks";
const B2_ENDPOINT = Deno.env.get("B2_ARTWORKS_ENDPOINT") || "https://s3.eu-central-003.backblazeb2.com";
const B2_REGION = Deno.env.get("B2_ARTWORKS_REGION") || "eu-central-003";
const B2_KEY_ID = Deno.env.get("B2_ARTWORKS_KEY_ID") || "";
const B2_APP_KEY = Deno.env.get("B2_ARTWORKS_APPLICATION_KEY") || "";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const CRON_SECRET = Deno.env.get("CRON_SECRET") || "";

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

/**
 * Enumerate every version and delete marker belonging to exactKey.
 * Handles S3 pagination and filters to prevent deleting unrelated keys that share a prefix.
 */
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

    // 1. Regular file versions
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

    // 2. Delete markers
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
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });

    // 1. Rigorous Authorization Check
    // Can only be triggered by:
    // a) Dedicated x-cron-secret header (retrieved from Supabase Vault at execution time)
    // b) Supabase service role key (trusted backend service)
    // c) Verified admin user in admin_users table
    const authHeader = req.headers.get("Authorization") || "";
    const cronSecretHeader = req.headers.get("x-cron-secret") || "";
    const token = authHeader.replace("Bearer ", "").trim();

    let isAuthorized = false;

    // Check cron secret header first (preferred path from Vault)
    if (CRON_SECRET && cronSecretHeader && cronSecretHeader === CRON_SECRET) {
      isAuthorized = true;
    } else if (token && SUPABASE_SERVICE_ROLE_KEY && token === SUPABASE_SERVICE_ROLE_KEY) {
      isAuthorized = true;
    } else if (token) {
      // Check if user is verified admin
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

    // 2. Query expired artwork assets whose retention_until has passed and deleted_at is null
    const nowIso = new Date().toISOString();
    const { data: expiredAssets, error: queryErr } = await supabaseAdmin
      .from("artwork_assets")
      .select("id, storage_key, bucket_name, retention_until, created_at")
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
          failedCount: 0,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const s3 = getS3Client();
    let deletedCount = 0;
    let failedCount = 0;
    const failures: Array<{ id: string; storageKey: string; error: string }> = [];

    // 3. For each expired asset, enumerate every version and delete marker,
    // permanently delete them specifying VersionId, verify 0 remain, then update database
    for (const asset of expiredAssets) {
      try {
        const targetBucket = asset.bucket_name || BUCKET_NAME;

        // Strict bucket safety guard: only operate on customer artwork bucket
        if (targetBucket !== BUCKET_NAME) {
          throw new Error(`Security violation: Refusing to delete object from unexpected bucket ${targetBucket}`);
        }

        const exactKey = asset.storage_key;

        // Step A: Enumerate all versions and delete markers for this exact key (handling pagination)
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

        // Step C: Verification check - ensure 0 remaining versions exist in Backblaze B2
        const remainingVersions = await enumerateAllObjectVersions(s3, targetBucket, exactKey);
        if (remainingVersions.length > 0) {
          throw new Error(
            `Permanent deletion verification failed: ${remainingVersions.length} version(s) still exist for key ${exactKey}`
          );
        }

        // Step D: Only after confirmed 0 versions remain, record deletion timestamp in database
        const { error: updateErr } = await supabaseAdmin
          .from("artwork_assets")
          .update({
            deleted_at: new Date().toISOString(),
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
