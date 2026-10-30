/**
 * Sawah Media Delivery Worker
 *
 * Secure Cloudflare Worker integration for private Backblaze B2 product media.
 * Adapted from official Backblaze B2 integration (github.com/backblaze-b2-samples/cloudflare-b2).
 *
 * Bucket: sawah-product-media (s3.eu-central-003.backblazeb2.com)
 * Key permissions: sawah-product-read (Read Only)
 */

import { AwsClient } from 'aws4fetch';
import { Env } from './types';

// Headers that appear in incoming Cloudflare requests but are stripped or rewritten upstream
const UNSIGNABLE_HEADERS = [
  'x-forwarded-proto',
  'x-real-ip',
  'accept-encoding',
  'if-match',
  'if-modified-since',
  'if-none-match',
  'if-range',
  'if-unmodified-since',
];

// Target protocol & port for Backblaze B2 S3 API
const HTTPS_PROTOCOL = 'https:';
const HTTPS_PORT = '443';

// Retry attempts for byte range requests if content-range header is initially missing
const RANGE_RETRY_ATTEMPTS = 3;

// Internal or sensitive headers that must NEVER be returned downstream to clients
const SENSITIVE_RESPONSE_HEADERS = new Set([
  'server',
  'x-amz-request-id',
  'x-amz-id-2',
  'x-amz-version-id',
  'x-amz-delete-marker',
  'x-amz-server-side-encryption',
  'x-amz-server-side-encryption-customer-algorithm',
  'x-amz-server-side-encryption-customer-key-md5',
  'x-bz-upload-timestamp',
  'x-bz-file-id',
  'x-bz-file-name',
  'x-bz-content-sha1',
  'x-bz-info-src_last_modified_millis',
]);

/**
 * Filter out unsignable, Cloudflare-internal, and non-whitelisted headers before AWS SigV4 signing.
 */
export function filterUpstreamHeaders(headers: Headers, env: Env): Headers {
  const allowed = env.ALLOWED_HEADERS ? new Set(env.ALLOWED_HEADERS.map((h) => h.toLowerCase())) : null;
  const filtered = new Headers();

  for (const [key, value] of headers.entries()) {
    const lowerKey = key.toLowerCase();
    if (UNSIGNABLE_HEADERS.includes(lowerKey)) {
      continue;
    }
    if (lowerKey.startsWith('cf-')) {
      continue;
    }
    if (allowed && !allowed.has(lowerKey)) {
      continue;
    }
    filtered.set(key, value);
  }

  return filtered;
}

/**
 * Sanitize and filter downstream response headers to prevent leaking B2/S3 internals
 * while guaranteeing correct Content-Type, Content-Length, ETags, and edge caching.
 */
export function filterDownstreamHeaders(upstreamHeaders: Headers, isSuccess: boolean): Headers {
  const cleanHeaders = new Headers();

  for (const [key, value] of upstreamHeaders.entries()) {
    const lowerKey = key.toLowerCase();

    // Block B2 internal metadata, AWS transaction headers, and server details
    if (
      SENSITIVE_RESPONSE_HEADERS.has(lowerKey) ||
      lowerKey.startsWith('x-amz-') ||
      lowerKey.startsWith('x-bz-')
    ) {
      continue;
    }

    cleanHeaders.set(key, value);
  }

  if (isSuccess) {
    // Preserve upstream Cache-Control if already public, otherwise enforce our 24h edge cache
    const existingCache = upstreamHeaders.get('cache-control');
    if (!existingCache || existingCache.includes('private') || existingCache.includes('no-store')) {
      cleanHeaders.set('Cache-Control', 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400');
    }
  } else {
    // Never cache 4xx or 5xx errors
    cleanHeaders.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  }

  cleanHeaders.set('X-Content-Type-Options', 'nosniff');

  return cleanHeaders;
}

/**
 * Validates the requested path against directory traversal, malformed encoding, and control characters.
 */
export function validateAndCleanPath(pathname: string): { valid: boolean; path: string; error?: string } {
  // Reject control characters or null bytes
  if (/[\x00-\x1F\x7F]/.test(pathname)) {
    return { valid: false, path: '', error: 'Invalid characters in request path' };
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return { valid: false, path: '', error: 'Malformed URL encoding' };
  }

  // Prevent directory traversal: .. segment or backslashes
  const segments = decoded.split('/');
  for (const seg of segments) {
    if (seg === '..' || seg.includes('\\')) {
      return { valid: false, path: '', error: 'Path traversal disallowed' };
    }
  }

  // Normalize: remove leading and trailing slashes
  const clean = decoded.replace(/^\/+/, '').replace(/\/+$/, '');
  return { valid: true, path: clean };
}

/**
 * Determines whether the request is attempting to list bucket contents.
 */
export function isListBucketRequest(path: string, searchParams: URLSearchParams): boolean {
  if (path.length === 0) {
    return true;
  }
  // Standard S3 listing query parameters
  if (
    searchParams.has('list-type') ||
    searchParams.has('prefix') ||
    searchParams.has('delimiter') ||
    searchParams.has('max-keys')
  ) {
    return true;
  }
  return false;
}

/**
 * Handle upstream error responses cleanly without leaking raw XML or sensitive details.
 */
export function createSafeErrorResponse(status: number, method: string): Response {
  if (status === 404 || status === 403) {
    return new Response(method === 'HEAD' ? null : 'Not Found', {
      status: 404,
      statusText: 'Not Found',
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  return new Response(method === 'HEAD' ? null : 'Service Unavailable', {
    status: 502,
    statusText: 'Bad Gateway',
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

/**
 * Extract AWS region from B2 endpoint (e.g. s3.eu-central-003.backblazeb2.com -> eu-central-003)
 */
export function getRegion(endpoint: string, explicitRegion?: string): string {
  if (explicitRegion) return explicitRegion;
  const parts = endpoint.split('.');
  if (parts.length >= 2 && parts[0] === 's3') {
    return parts[1];
  }
  return 'eu-central-003';
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // 1. Only allow GET and HEAD methods
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, {
        status: 405,
        statusText: 'Method Not Allowed',
        headers: {
          Allow: 'GET, HEAD',
          'Cache-Control': 'no-store',
        },
      });
    }

    const requestUrl = new URL(request.url);

    // 2. Validate and sanitize requested path against directory traversal
    if (
      request.url.includes('/../') ||
      request.url.endsWith('/..') ||
      request.url.toLowerCase().includes('%2e%2e') ||
      request.url.includes('\\') ||
      request.url.toLowerCase().includes('%5c')
    ) {
      return new Response('Path traversal disallowed', {
        status: 400,
        statusText: 'Bad Request',
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }

    const pathValidation = validateAndCleanPath(requestUrl.pathname);
    if (!pathValidation.valid) {
      return new Response(pathValidation.error || 'Bad Request', {
        status: 400,
        statusText: 'Bad Request',
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }

    const cleanPath = pathValidation.path;

    // 3. Reject bucket listing requests when listing is disabled
    const allowListing = String(env.ALLOW_LIST_BUCKET).toLowerCase() === 'true';
    if (isListBucketRequest(cleanPath, requestUrl.searchParams) && !allowListing) {
      return new Response(request.method === 'HEAD' ? null : 'Not Found', {
        status: 404,
        statusText: 'Not Found',
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        },
      });
    }

    // 4. Enforce strict single-bucket destination (sawah-product-media)
    // Dynamic bucket selection ($path or $host) is forbidden to guarantee customer-artworks cannot be touched
    const targetBucket = 'sawah-product-media';
    const b2Endpoint = env.B2_ENDPOINT || 's3.eu-central-003.backblazeb2.com';

    // Construct upstream S3 virtual-hosted-style URL
    const upstreamUrl = new URL(`https://${targetBucket}.${b2Endpoint}/${cleanPath}`);
    upstreamUrl.protocol = HTTPS_PROTOCOL;
    upstreamUrl.port = HTTPS_PORT;

    // 5. Filter incoming headers for SigV4 signing
    const signedHeaders = filterUpstreamHeaders(request.headers, env);

    // 6. Initialize AWS Signature V4 client
    const region = getRegion(b2Endpoint, env.B2_REGION);
    const client = new AwsClient({
      accessKeyId: env.B2_APPLICATION_KEY_ID,
      secretAccessKey: env.B2_APPLICATION_KEY,
      service: 's3',
      region: region,
    });

    const requestMethod = request.method;

    // Cloudflare modifies outgoing HEAD requests to GET during fetch, which would break the
    // SigV4 signature if signed with HEAD. Per official Backblaze implementation, sign as GET.
    const signedRequest = await client.sign(upstreamUrl.toString(), {
      method: 'GET',
      headers: signedHeaders,
    });

    // 7. Handle Range Requests with retry for missing Content-Range
    if (signedRequest.headers.has('range')) {
      let attempts = RANGE_RETRY_ATTEMPTS;
      let rangeResponse: Response | null = null;

      do {
        const controller = new AbortController();
        try {
          rangeResponse = await fetch(signedRequest.url, {
            method: signedRequest.method,
            headers: signedRequest.headers,
            signal: controller.signal,
            cf: {
              cacheEverything: true,
            },
          });

          if (rangeResponse.headers.has('content-range')) {
            break;
          } else if (rangeResponse.ok) {
            attempts -= 1;
            if (attempts > 0) {
              controller.abort();
            }
          } else {
            break;
          }
        } catch {
          attempts -= 1;
        }
      } while (attempts > 0);

      if (!rangeResponse || !rangeResponse.ok) {
        return createSafeErrorResponse(rangeResponse?.status || 502, requestMethod);
      }

      const cleanHeaders = filterDownstreamHeaders(rangeResponse.headers, true);
      return new Response(requestMethod === 'HEAD' ? null : rangeResponse.body, {
        status: rangeResponse.status,
        statusText: rangeResponse.statusText,
        headers: cleanHeaders,
      });
    }

    // 8. Standard GET / HEAD Request to Backblaze B2
    const upstreamResponse = await fetch(signedRequest.url, {
      method: signedRequest.method,
      headers: signedRequest.headers,
      cf: {
        cacheEverything: true,
        cacheTtl: 86400,
      },
    });

    // 9. Handle upstream error cleanly (404/403/5xx)
    if (!upstreamResponse.ok) {
      return createSafeErrorResponse(upstreamResponse.status, requestMethod);
    }

    // 10. Filter headers and return cached response
    const cleanHeaders = filterDownstreamHeaders(upstreamResponse.headers, true);
    return new Response(requestMethod === 'HEAD' ? null : upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: cleanHeaders,
    });
  },
};
