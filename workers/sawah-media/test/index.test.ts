import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import worker, {
  filterUpstreamHeaders,
  filterDownstreamHeaders,
  validateAndCleanPath,
  isListBucketRequest,
  createSafeErrorResponse,
  getRegion,
} from '../src/index';
import { Env } from '../src/types';

describe('Sawah Media Worker Unit & Integration Tests', () => {
  const mockEnv: Env = {
    B2_APPLICATION_KEY_ID: 'test-key-id-sawah-read',
    B2_APPLICATION_KEY: 'test-secret-key-do-not-leak',
    B2_ENDPOINT: 's3.eu-central-003.backblazeb2.com',
    BUCKET_NAME: 'sawah-product-media',
    ALLOW_LIST_BUCKET: 'false',
    RCLONE_DOWNLOAD: 'false',
  };

  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe('1. HTTP Method Restriction', () => {
    it('rejects POST, PUT, DELETE, and PATCH with 405 Method Not Allowed', async () => {
      const methods = ['POST', 'PUT', 'DELETE', 'PATCH'];

      for (const method of methods) {
        const req = new Request('https://sawah-media.workers.dev/products/frame-a4-black.jpg', {
          method,
        });

        const res = await worker.fetch(req, mockEnv);
        expect(res.status).toBe(405);
        expect(res.headers.get('Allow')).toBe('GET, HEAD');
        expect(res.headers.get('Cache-Control')).toBe('no-store');
      }
    });

    it('permits GET and HEAD methods', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response('image-data-mock', {
          status: 200,
          headers: {
            'content-type': 'image/jpeg',
            'content-length': '15',
          },
        })
      );

      const getReq = new Request('https://sawah-media.workers.dev/products/frame-a4-black.jpg', {
        method: 'GET',
      });
      const getRes = await worker.fetch(getReq, mockEnv);
      expect(getRes.status).toBe(200);
      expect(await getRes.text()).toBe('image-data-mock');

      const headReq = new Request('https://sawah-media.workers.dev/products/frame-a4-black.jpg', {
        method: 'HEAD',
      });
      const headRes = await worker.fetch(headReq, mockEnv);
      expect(headRes.status).toBe(200);
      expect(await headRes.text()).toBe(''); // Body must be null for HEAD
    });
  });

  describe('2. Path Validation and Traversal Prevention', () => {
    it('validates safe paths correctly', () => {
      const valid1 = validateAndCleanPath('/products/classic-black.jpg');
      expect(valid1.valid).toBe(true);
      expect(valid1.path).toBe('products/classic-black.jpg');

      const valid2 = validateAndCleanPath('//products/collections/summer//');
      expect(valid2.valid).toBe(true);
      expect(valid2.path).toBe('products/collections/summer');
    });

    it('rejects path traversal attacks with 400 Bad Request', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue(new Response('should-not-reach-here'));

      const attackUrls = [
        'https://sawah-media.workers.dev/products/..%2fprivate.jpg',
        'https://sawah-media.workers.dev/products/..%5cprivate.jpg',
        'https://sawah-media.workers.dev/products/%2e%2e%2fprivate.jpg',
      ];

      for (const url of attackUrls) {
        const req = new Request(url, { method: 'GET' });
        const res = await worker.fetch(req, mockEnv);
        expect(res.status).toBe(400);
        expect(res.headers.get('Cache-Control')).toBe('no-store');
      }
    });

    it('rejects null bytes and control characters', () => {
      expect(validateAndCleanPath('/products/image\x00.jpg').valid).toBe(false);
      expect(validateAndCleanPath('/products/\x1Ftest.jpg').valid).toBe(false);
    });
  });

  describe('3. Bucket Listing Disablement', () => {
    it('detects bucket listing requests accurately', () => {
      expect(isListBucketRequest('', new URLSearchParams())).toBe(true);
      expect(isListBucketRequest('products/frame.jpg', new URLSearchParams('list-type=2'))).toBe(true);
      expect(isListBucketRequest('products/frame.jpg', new URLSearchParams('prefix=products'))).toBe(true);
      expect(isListBucketRequest('products/frame.jpg', new URLSearchParams())).toBe(false);
    });

    it('returns 404 when bucket listing is attempted on root', async () => {
      const req = new Request('https://sawah-media.workers.dev/', { method: 'GET' });
      const res = await worker.fetch(req, mockEnv);
      expect(res.status).toBe(404);
      expect(await res.text()).toBe('Not Found');
    });

    it('returns 404 when S3 list-type query parameter is passed', async () => {
      const req = new Request('https://sawah-media.workers.dev/products/?list-type=2', { method: 'GET' });
      const res = await worker.fetch(req, mockEnv);
      expect(res.status).toBe(404);
    });
  });

  describe('4. Header Sanitization & Information Leak Prevention', () => {
    it('filters out unsignable and cf-* headers before signing upstream', () => {
      const incoming = new Headers({
        'cf-connecting-ip': '1.2.3.4',
        'cf-ray': 'abcd1234',
        'x-real-ip': '1.2.3.4',
        'x-forwarded-proto': 'https',
        'accept-encoding': 'gzip, br',
        'range': 'bytes=0-1024',
        'user-agent': 'SawahTestClient/1.0',
      });

      const filtered = filterUpstreamHeaders(incoming, mockEnv);
      expect(filtered.has('cf-connecting-ip')).toBe(false);
      expect(filtered.has('cf-ray')).toBe(false);
      expect(filtered.has('x-real-ip')).toBe(false);
      expect(filtered.has('x-forwarded-proto')).toBe(false);
      expect(filtered.has('accept-encoding')).toBe(false);
      expect(filtered.get('range')).toBe('bytes=0-1024');
      expect(filtered.get('user-agent')).toBe('SawahTestClient/1.0');
    });

    it('strips B2 internal headers, server tokens, and sensitive metadata from downstream responses', () => {
      const upstreamHeaders = new Headers({
        'content-type': 'image/webp',
        'content-length': '40960',
        'etag': '"abc123etag"',
        'last-modified': 'Wed, 21 Oct 2026 07:28:00 GMT',
        'server': 'BackblazeB2/MinIO',
        'x-amz-request-id': 'b2-req-12345',
        'x-amz-id-2': 'b2-id2-67890',
        'x-amz-version-id': 'v1',
        'x-bz-file-id': '4_z74592b2c5eb181ecac120711_f100',
        'x-bz-content-sha1': 'da39a3ee5e6b4b0d3255bfef95601890afd80709',
      });

      const clean = filterDownstreamHeaders(upstreamHeaders, true);
      expect(clean.get('content-type')).toBe('image/webp');
      expect(clean.get('content-length')).toBe('40960');
      expect(clean.get('etag')).toBe('"abc123etag"');
      expect(clean.get('last-modified')).toBe('Wed, 21 Oct 2026 07:28:00 GMT');
      expect(clean.has('server')).toBe(false);
      expect(clean.has('x-amz-request-id')).toBe(false);
      expect(clean.has('x-amz-id-2')).toBe(false);
      expect(clean.has('x-bz-file-id')).toBe(false);
      expect(clean.has('x-bz-content-sha1')).toBe(false);
      expect(clean.get('x-content-type-options')).toBe('nosniff');
    });
  });

  describe('5. Caching Strategy Enforcement', () => {
    it('applies public 24-hour cache headers on successful image responses', () => {
      const headers = new Headers({ 'content-type': 'image/jpeg' });
      const clean = filterDownstreamHeaders(headers, true);
      expect(clean.get('cache-control')).toBe(
        'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400'
      );
    });

    it('preserves existing public Cache-Control if returned from B2 bucket info', () => {
      const headers = new Headers({
        'content-type': 'image/jpeg',
        'cache-control': 'public, max-age=86400',
      });
      const clean = filterDownstreamHeaders(headers, true);
      expect(clean.get('cache-control')).toBe('public, max-age=86400');
    });

    it('never caches errors (sets no-store, no-cache, must-revalidate)', () => {
      const errorRes = createSafeErrorResponse(404, 'GET');
      expect(errorRes.status).toBe(404);
      expect(errorRes.headers.get('cache-control')).toBe('no-store, no-cache, must-revalidate');

      const headers = new Headers();
      const clean = filterDownstreamHeaders(headers, false);
      expect(clean.get('cache-control')).toBe('no-store, no-cache, must-revalidate');
    });
  });

  describe('6. Missing Object & Error Sanitization', () => {
    it('handles B2 404/403 NoSuchKey without leaking internal XML or credentials', async () => {
      const rawB2Xml = `<?xml version="1.0" encoding="UTF-8"?>
<Error>
  <Code>NoSuchKey</Code>
  <Message>The specified key does not exist.</Message>
  <Key>products/non-existent.jpg</Key>
  <RequestId>b2-req-999</RequestId>
  <HostId>b2-host-999</HostId>
</Error>`;

      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response(rawB2Xml, {
          status: 404,
          headers: {
            'content-type': 'application/xml',
            'x-amz-request-id': 'b2-req-999',
          },
        })
      );

      const req = new Request('https://sawah-media.workers.dev/products/non-existent.jpg', {
        method: 'GET',
      });
      const res = await worker.fetch(req, mockEnv);

      expect(res.status).toBe(404);
      const body = await res.text();
      expect(body).toBe('Not Found');
      expect(body).not.toContain('NoSuchKey');
      expect(body).not.toContain('RequestId');
      expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8');
      expect(res.headers.get('cache-control')).toBe('no-store, no-cache, must-revalidate');
    });

    it('masks upstream 500 errors as clean 502 Bad Gateway', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response('Internal B2 Storage Failure Dump', {
          status: 500,
        })
      );

      const req = new Request('https://sawah-media.workers.dev/products/broken.jpg', {
        method: 'GET',
      });
      const res = await worker.fetch(req, mockEnv);

      expect(res.status).toBe(502);
      expect(await res.text()).toBe('Service Unavailable');
    });
  });

  describe('7. Upstream Destination & Region Locking', () => {
    it('extracts region correctly from s3.eu-central-003.backblazeb2.com', () => {
      expect(getRegion('s3.eu-central-003.backblazeb2.com')).toBe('eu-central-003');
      expect(getRegion('custom.endpoint.com', 'eu-central-003')).toBe('eu-central-003');
    });

    it('strictly locks upstream requests to sawah-product-media and signs with SigV4', async () => {
      let capturedUrl = '';
      let capturedHeaders: Headers | null = null;

      globalThis.fetch = vi.fn().mockImplementation((url, init) => {
        capturedUrl = url.toString();
        capturedHeaders = new Headers(init.headers);
        return Promise.resolve(
          new Response('ok', {
            status: 200,
            headers: { 'content-type': 'image/jpeg' },
          })
        );
      });

      const req = new Request('https://sawah-media.workers.dev/products/hero-frame.webp', {
        method: 'GET',
      });

      await worker.fetch(req, mockEnv);

      // Verify that the upstream request is directed ONLY to the sawah-product-media bucket on the EU endpoint
      expect(capturedUrl).toBe(
        'https://sawah-product-media.s3.eu-central-003.backblazeb2.com/products/hero-frame.webp'
      );

      // Verify SigV4 Authorization header was generated
      expect(capturedHeaders).toBeDefined();
      const authHeader = capturedHeaders!.get('authorization');
      expect(authHeader).toBeDefined();
      expect(authHeader).toContain('AWS4-HMAC-SHA256');
      expect(authHeader).toContain('Credential=test-key-id-sawah-read');
      expect(authHeader).toContain('eu-central-003/s3/aws4_request');
    });
  });

  describe('8. Range Request Handling', () => {
    it('successfully processes byte range requests with Content-Range', async () => {
      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response('chunk-of-bytes', {
          status: 206,
          headers: {
            'content-type': 'image/jpeg',
            'content-range': 'bytes 0-14/1000',
            'content-length': '15',
          },
        })
      );

      const req = new Request('https://sawah-media.workers.dev/products/hero-frame.webp', {
        method: 'GET',
        headers: {
          range: 'bytes=0-14',
        },
      });

      const res = await worker.fetch(req, mockEnv);
      expect(res.status).toBe(206);
      expect(res.headers.get('content-range')).toBe('bytes 0-14/1000');
      expect(res.headers.get('content-type')).toBe('image/jpeg');
      expect(res.headers.get('cache-control')).toContain('public');
      expect(await res.text()).toBe('chunk-of-bytes');
    });
  });
});

