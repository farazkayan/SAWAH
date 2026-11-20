import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  AUTHORIZED_TEST_PRODUCT_ID,
  GOOGLE_OAUTH_SCOPE,
  MAX_ADDITIONAL_IMAGES,
  MERCHANT_PRODUCT_INPUTS_INSERT_URL,
  type DbProduct,
  type DbProductImage,
  buildCanonicalProductLink,
  clearCachedGoogleAccessToken,
  createSignedServiceAccountJwt,
  getGoogleAccessToken,
  insertMerchantProductInput,
  isAuthorizedTestProductId,
  mapProductToMerchantInput,
  parseServiceAccountJson,
  priceToAmountMicros,
  resolvePermanentProductImageUrl,
  sanitizeGoogleApiResponse,
  selectPrimaryAndAdditionalImages,
  verifyImageAccessibility,
} from '../supabase/functions/google-merchant-sync/merchant.ts';

function makeTestProduct(overrides: Partial<DbProduct> = {}): DbProduct {
  return {
    id: AUTHORIZED_TEST_PRODUCT_ID,
    slug: 'black-hole-event-horizon',
    name: 'BLACK HOLE // Event Horizon',
    tagline: '210 × 297 mm · Matte Black A4 Frame',
    description:
      'Contemporary A4 framed astrophysics artwork printed on glossy photo paper with shatterproof acrylic front protection.',
    base_price: 499,
    status: 'published',
    dimensions: '210 × 297 mm',
    finish: 'black',
    orientation: 'portrait',
    product_images: [
      {
        id: 'img-2',
        product_id: AUTHORIZED_TEST_PRODUCT_ID,
        storage_key:
          'products/4ee6bf7b-50f3-4bef-97f9-1c758af52aac/1793553888914-extra.webp',
        alt_text: 'Framed lifestyle mockup on gallery wall',
        display_order: 1,
        is_primary: false,
        content_type: 'image/webp',
        file_size_bytes: 120000,
        width: 1200,
        height: 1600,
        created_at: '2026-11-01T10:05:00Z',
      },
      {
        id: 'img-1',
        product_id: AUTHORIZED_TEST_PRODUCT_ID,
        storage_key:
          'products/4ee6bf7b-50f3-4bef-97f9-1c758af52aac/1793553888913-primary.webp',
        alt_text: 'BLACK HOLE // Event Horizon cover',
        display_order: 0,
        is_primary: true,
        content_type: 'image/webp',
        file_size_bytes: 145000,
        width: 1200,
        height: 1700,
        created_at: '2026-11-01T10:00:00Z',
      },
    ],
    ...overrides,
  };
}

test('Stage-1 allowlist permits only the authorized test product UUID', () => {
  assert.equal(isAuthorizedTestProductId(AUTHORIZED_TEST_PRODUCT_ID), true);
  assert.equal(
    isAuthorizedTestProductId(AUTHORIZED_TEST_PRODUCT_ID.toUpperCase()),
    true,
  );
  assert.equal(
    isAuthorizedTestProductId('e1a10001-0000-0000-0000-000000000001'),
    false,
  );
  assert.equal(
    isAuthorizedTestProductId('00000000-0000-0000-0000-000000000000'),
    false,
  );
});

test('Merchant API v1 endpoint matches account 5910526192 and dataSource 10796753105', () => {
  assert.equal(
    MERCHANT_PRODUCT_INPUTS_INSERT_URL,
    'https://merchantapi.googleapis.com/products/v1/accounts/5910526192/productInputs:insert?dataSource=accounts%2F5910526192%2FdataSources%2F10796753105',
  );
});

test('priceToAmountMicros converts BDT to micros string accurately and rejects invalid values', () => {
  assert.equal(priceToAmountMicros(499), '499000000');
  assert.equal(priceToAmountMicros(1299), '1299000000');
  assert.equal(priceToAmountMicros(0), null);
  assert.equal(priceToAmountMicros(-100), null);
  assert.equal(priceToAmountMicros(Number.NaN), null);
});

test('buildCanonicalProductLink matches storefront /products/:slug canonical URL', () => {
  assert.equal(
    buildCanonicalProductLink('black-hole-event-horizon'),
    'https://sawah.farazkh.dev/products/black-hole-event-horizon',
  );
});

test('resolvePermanentProductImageUrl accepts valid B2 storage keys and rejects forbidden URLs', () => {
  const valid = resolvePermanentProductImageUrl(
    'products/8ae7155e-c8a3-4548-8b94-309690e666ac/1793553888913-3a145223-56b7-420a-98bb-199a67c6c208.webp',
  );
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(
      valid.url,
      'https://sawah-media.farazkayanhaque-official.workers.dev/products/8ae7155e-c8a3-4548-8b94-309690e666ac/1793553888913-3a145223-56b7-420a-98bb-199a67c6c208.webp',
    );
  }

  const forbiddenCases = [
    '',
    'blob:https://admin.sawah.farazkh.dev/1234',
    'data:image/webp;base64,UklGRh4AAABXRUJQ',
    'https://sawah-product-media.s3.eu-central-003.backblazeb2.com/products/x/y.webp?X-Amz-Signature=abc',
    'https://iwfcwwzbijwanxyucwru.supabase.co/storage/v1/object/public/products/a.webp',
    '/images/products/a4-black-portrait.webp',
    'products/../secret/file.webp',
    'https://sawah-media.farazkayanhaque-official.workers.dev/products/a.webp?token=123',
    'https://evil.example.com/products/a.webp',
  ];

  for (const key of forbiddenCases) {
    const res = resolvePermanentProductImageUrl(key);
    assert.equal(res.ok, false, `Expected rejection for: ${key}`);
  }
});

test('selectPrimaryAndAdditionalImages follows storefront is_primary -> display_order -> created_at order', () => {
  const images: DbProductImage[] = [
    {
      id: 'c',
      product_id: 'p1',
      storage_key: 'products/p1/c.webp',
      alt_text: '',
      display_order: 2,
      is_primary: false,
      created_at: '2026-11-01T00:00:00Z',
    },
    {
      id: 'b',
      product_id: 'p1',
      storage_key: 'products/p1/b.webp',
      alt_text: '',
      display_order: 1,
      is_primary: true,
      created_at: '2026-11-01T00:05:00Z',
    },
    {
      id: 'a',
      product_id: 'p1',
      storage_key: 'products/p1/a.webp',
      alt_text: '',
      display_order: 0,
      is_primary: false,
      created_at: '2026-11-01T00:01:00Z',
    },
  ];

  const selected = selectPrimaryAndAdditionalImages(images);
  assert.equal(selected.primary?.id, 'b');
  assert.deepEqual(
    selected.additional.map((i) => i.id),
    ['a', 'c'],
  );

  // Without is_primary, picks lowest display_order then earliest created_at
  const noPrimary = images.map((i) => ({ ...i, is_primary: false }));
  const fallbackSelected = selectPrimaryAndAdditionalImages(noPrimary);
  assert.equal(fallbackSelected.primary?.id, 'a');
  assert.deepEqual(
    fallbackSelected.additional.map((i) => i.id),
    ['b', 'c'],
  );
});

test('mapProductToMerchantInput builds exact Merchant API v1 ProductInput payload without invented fields', () => {
  const result = mapProductToMerchantInput(makeTestProduct());
  assert.equal(result.valid, true);
  assert.equal(result.errors.length, 0);
  assert.ok(result.payload);

  assert.deepEqual(result.payload, {
    offerId: 'black-hole-event-horizon',
    contentLanguage: 'en',
    feedLabel: 'BD',
    productAttributes: {
      title: 'BLACK HOLE // Event Horizon',
      description:
        'Contemporary A4 framed astrophysics artwork printed on glossy photo paper with shatterproof acrylic front protection. 210 × 297 mm · Matte Black A4 Frame',
      link: 'https://sawah.farazkh.dev/products/black-hole-event-horizon',
      imageLink:
        'https://sawah-media.farazkayanhaque-official.workers.dev/products/4ee6bf7b-50f3-4bef-97f9-1c758af52aac/1793553888913-primary.webp',
      additionalImageLinks: [
        'https://sawah-media.farazkayanhaque-official.workers.dev/products/4ee6bf7b-50f3-4bef-97f9-1c758af52aac/1793553888914-extra.webp',
      ],
      availability: 'IN_STOCK',
      condition: 'NEW',
      price: {
        amountMicros: '499000000',
        currencyCode: 'BDT',
      },
      brand: 'SAWAH',
      identifierExists: false,
    },
  });

  // Verify no shipping, GTIN, MPN, or invented stock fields exist
  const attrs = result.payload.productAttributes as unknown as Record<string, unknown>;
  assert.equal('shipping' in attrs, false);
  assert.equal('gtins' in attrs, false);
  assert.equal('mpn' in attrs, false);
  assert.equal('productCount' in attrs, false);

  // Verify storefront CSS frame overlay warning is raised when primary alt doesn't confirm framed mockup
  assert.ok(
    result.warnings.some((w) => w.code === 'PRIMARY_IMAGE_CSS_FRAME_MISMATCH_RISK'),
  );
});

test('mapProductToMerchantInput rejects unpublished, empty/placeholder description, and caps additionalImageLinks at 10', () => {
  const draftRes = mapProductToMerchantInput(makeTestProduct({ status: 'draft' }));
  assert.equal(draftRes.valid, false);
  assert.ok(draftRes.errors.some((e) => e.code === 'PRODUCT_NOT_PUBLISHED'));

  const emptyDescRes = mapProductToMerchantInput(makeTestProduct({ description: '   ' }));
  assert.equal(emptyDescRes.valid, false);
  assert.ok(emptyDescRes.errors.some((e) => e.code === 'DESCRIPTION_EMPTY'));

  const placeholderDescRes = mapProductToMerchantInput(
    makeTestProduct({ description: 'Lorem ipsum dolor sit amet consectetur adipiscing elit' }),
  );
  assert.equal(placeholderDescRes.valid, false);
  assert.ok(
    placeholderDescRes.errors.some((e) => e.code === 'DESCRIPTION_PLACEHOLDER_OR_MISLEADING'),
  );

  const manyImages: DbProductImage[] = Array.from({ length: 14 }, (_, idx) => ({
    id: `img-${idx}`,
    product_id: AUTHORIZED_TEST_PRODUCT_ID,
    storage_key: `products/${AUTHORIZED_TEST_PRODUCT_ID}/img-${idx}.webp`,
    alt_text: idx === 0 ? 'Framed mockup view' : `Detail ${idx}`,
    display_order: idx,
    is_primary: idx === 0,
    created_at: `2026-11-01T10:${String(idx).padStart(2, '0')}:00Z`,
  }));

  const cappedRes = mapProductToMerchantInput(
    makeTestProduct({ product_images: manyImages }),
  );
  assert.equal(cappedRes.valid, true);
  assert.equal(
    cappedRes.payload?.productAttributes.additionalImageLinks?.length,
    MAX_ADDITIONAL_IMAGES,
  );
  assert.ok(
    cappedRes.warnings.some((w) => w.code === 'ADDITIONAL_IMAGES_TRUNCATED'),
  );
});

test('verifyImageAccessibility validates HEAD 200, falls back to GET on 405, and rejects 404 or non-image MIME', async () => {
  const okFetch = (async () =>
    new Response(null, {
      status: 200,
      headers: { 'content-type': 'image/webp', 'content-length': '42000' },
    })) as unknown as typeof fetch;

  const okRes = await verifyImageAccessibility(
    {
      id: 'img-1',
      storageKey: 'products/x/1.webp',
      url: 'https://sawah-media.farazkayanhaque-official.workers.dev/products/x/1.webp',
      isPrimary: true,
    },
    okFetch,
  );
  assert.equal(okRes.ok, true);
  assert.equal(okRes.status, 200);
  assert.equal(okRes.contentType, 'image/webp');
  assert.equal(okRes.methodUsed, 'HEAD');

  const fallbackFetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === 'HEAD') {
      return new Response(null, { status: 405 });
    }
    return new Response(new Uint8Array([0]), {
      status: 206,
      headers: { 'content-type': 'image/jpeg', 'content-length': '1' },
    });
  }) as unknown as typeof fetch;

  const fallbackRes = await verifyImageAccessibility(
    {
      id: 'img-2',
      storageKey: 'products/x/2.jpg',
      url: 'https://sawah-media.farazkayanhaque-official.workers.dev/products/x/2.jpg',
      isPrimary: false,
    },
    fallbackFetch,
  );
  assert.equal(fallbackRes.ok, true);
  assert.equal(fallbackRes.methodUsed, 'GET');

  const htmlFetch = (async () =>
    new Response('<html>error</html>', {
      status: 200,
      headers: { 'content-type': 'text/html' },
    })) as unknown as typeof fetch;

  const badMimeRes = await verifyImageAccessibility(
    {
      id: 'img-3',
      storageKey: 'products/x/3.webp',
      url: 'https://sawah-media.farazkayanhaque-official.workers.dev/products/x/3.webp',
      isPrimary: true,
    },
    htmlFetch,
  );
  assert.equal(badMimeRes.ok, false);
  assert.match(badMimeRes.error || '', /Unsupported Content-Type/i);
});

test('Google Service Account RS256 JWT signing, token exchange caching, and Merchant API submission work with Web Crypto', async () => {
  // Generate an ephemeral RSA-2048 keypair at test time (no static secrets in repo)
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );

  const pkcs8 = new Uint8Array(
    await crypto.subtle.exportKey('pkcs8', keyPair.privateKey),
  );
  const b64 = Buffer.from(pkcs8).toString('base64');
  const pem = `-----BEGIN PRIVATE KEY-----\n${b64.match(/.{1,64}/g)?.join('\n')}\n-----END PRIVATE KEY-----`;

  const creds = parseServiceAccountJson(
    JSON.stringify({
      type: 'service_account',
      project_id: 'sawah-513307',
      private_key_id: 'test-key-id',
      private_key: pem,
      client_email: 'merchant-sync@sawah-513307.iam.gserviceaccount.com',
      token_uri: 'https://oauth2.googleapis.com/token',
    }),
  );

  const nowSec = 1_800_000_000;
  const jwt = await createSignedServiceAccountJwt(creds, GOOGLE_OAUTH_SCOPE, nowSec);
  const [headerB64, payloadB64, sigB64] = jwt.split('.');
  assert.ok(headerB64 && payloadB64 && sigB64);

  const decodedHeader = JSON.parse(
    Buffer.from(headerB64, 'base64url').toString('utf8'),
  );
  const decodedPayload = JSON.parse(
    Buffer.from(payloadB64, 'base64url').toString('utf8'),
  );
  assert.equal(decodedHeader.alg, 'RS256');
  assert.equal(decodedHeader.kid, 'test-key-id');
  assert.equal(decodedPayload.iss, creds.client_email);
  assert.equal(decodedPayload.scope, GOOGLE_OAUTH_SCOPE);
  assert.equal(decodedPayload.aud, 'https://oauth2.googleapis.com/token');
  assert.equal(decodedPayload.iat, nowSec);
  assert.equal(decodedPayload.exp, nowSec + 3600);

  // Verify cryptographic signature against the ephemeral public key
  const sigValid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    keyPair.publicKey,
    Buffer.from(sigB64, 'base64url'),
    new TextEncoder().encode(`${headerB64}.${payloadB64}`),
  );
  assert.equal(sigValid, true);

  // Verify token caching within isolate
  clearCachedGoogleAccessToken();
  let tokenCalls = 0;
  const mockTokenFetch = (async () => {
    tokenCalls += 1;
    return new Response(
      JSON.stringify({ access_token: 'mock-access-token', expires_in: 3600 }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }) as unknown as typeof fetch;

  const t1 = await getGoogleAccessToken(creds, {
    fetchImpl: mockTokenFetch,
    nowMs: nowSec * 1000,
  });
  const t2 = await getGoogleAccessToken(creds, {
    fetchImpl: mockTokenFetch,
    nowMs: (nowSec + 120) * 1000,
  });
  assert.equal(t1, 'mock-access-token');
  assert.equal(t2, 'mock-access-token');
  assert.equal(tokenCalls, 1);

  // Verify insertMerchantProductInput hits exact Merchant API v1 endpoint & strips sensitive keys
  const mapping = mapProductToMerchantInput(makeTestProduct());
  assert.ok(mapping.payload);

  let capturedUrl = '';
  let capturedAuth = '';
  const mockMerchantFetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(url);
    capturedAuth = (init?.headers as Record<string, string>)?.Authorization || '';
    return new Response(
      JSON.stringify({
        name: 'accounts/5910526192/productInputs/en~BD~black-hole-event-horizon',
        offerId: 'black-hole-event-horizon',
        access_token: 'should-be-stripped',
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }) as unknown as typeof fetch;

  const insertRes = await insertMerchantProductInput(
    mapping.payload,
    t1,
    mockMerchantFetch,
  );
  assert.equal(insertRes.ok, true);
  assert.equal(capturedUrl, MERCHANT_PRODUCT_INPUTS_INSERT_URL);
  assert.equal(capturedAuth, 'Bearer mock-access-token');
  assert.equal('access_token' in insertRes.data, false);
  assert.equal(
    insertRes.data.name,
    'accounts/5910526192/productInputs/en~BD~black-hole-event-horizon',
  );

  // Verify response sanitizer strips nested sensitive keys
  const sanitized = sanitizeGoogleApiResponse({
    ok: true,
    nested: { private_key: 'secret', keep: 'visible' },
  });
  assert.deepEqual(sanitized, { ok: true, nested: { keep: 'visible' } });
});

test('Edge Function index.ts and supabase/config.toml enforce admin auth, confirm flag, and zero secret exposure', () => {
  const indexSrc = readFileSync(
    resolve('supabase/functions/google-merchant-sync/index.ts'),
    'utf8',
  );
  const configToml = readFileSync(resolve('supabase/config.toml'), 'utf8');

  assert.match(configToml, /\[functions\.google-merchant-sync\]\s*verify_jwt\s*=\s*false/);
  assert.match(indexSrc, /\.from\("admin_users"\)/);
  assert.match(indexSrc, /supabaseAdmin\.auth\.getUser\(token\)/);
  assert.match(indexSrc, /body\.confirm !== true/);
  assert.match(indexSrc, /isAuthorizedTestProductId/);
  assert.match(indexSrc, /GOOGLE_SERVICE_ACCOUNT_JSON/);
  assert.doesNotMatch(indexSrc, /console\.log\([^)]*GOOGLE_SERVICE_ACCOUNT_JSON/);
  assert.doesNotMatch(indexSrc, /console\.log\([^)]*accessToken/);
});
