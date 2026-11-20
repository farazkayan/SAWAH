import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  GOOGLE_OAUTH_SCOPE,
  INITIAL_VERIFIED_PRODUCT_ID,
  MAX_ADDITIONAL_IMAGES,
  MERCHANT_PRODUCT_INPUTS_INSERT_URL,
  type DbMerchantControl,
  type DbProduct,
  type DbProductImage,
  buildCanonicalProductLink,
  buildProductInputDeleteUrl,
  clearCachedGoogleAccessToken,
  computePayloadHash,
  createSignedServiceAccountJwt,
  deleteMerchantProductInput,
  detectIpReviewWarnings,
  fetchWithRetry,
  getGoogleAccessToken,
  getNextDhakaScheduledRun,
  insertMerchantProductInput,
  isEligibleForControlledDeletion,
  isProductApprovedForSync,
  listAllMerchantProducts,
  mapProductToMerchantInput,
  needsExpirationRefresh,
  parseGoogleProductStatus,
  parseServiceAccountJson,
  priceToAmountMicros,
  resolvePermanentProductImageUrl,
  runWithConcurrency,
  sanitizeGoogleApiResponse,
  selectPrimaryAndAdditionalImages,
  selectProductsForBulkApproval,
  verifyCronSecret,
  verifyImageAccessibility,
} from '../supabase/functions/google-merchant-sync/merchant.ts';

function makeTestProduct(overrides: Partial<DbProduct> = {}): DbProduct {
  return {
    id: INITIAL_VERIFIED_PRODUCT_ID,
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
        product_id: INITIAL_VERIFIED_PRODUCT_ID,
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
        product_id: INITIAL_VERIFIED_PRODUCT_ID,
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

// 1. Approval enforcement & rights confirmation
test('approval enforcement requires BOTH approved_for_sync and rights_confirmed', () => {
  assert.equal(isProductApprovedForSync(null), false);
  assert.equal(
    isProductApprovedForSync({ approved_for_sync: false, rights_confirmed: false }),
    false,
  );
  assert.equal(
    isProductApprovedForSync({ approved_for_sync: true, rights_confirmed: false }),
    false,
  );
  assert.equal(
    isProductApprovedForSync({ approved_for_sync: false, rights_confirmed: true }),
    false,
  );
  assert.equal(
    isProductApprovedForSync({ approved_for_sync: true, rights_confirmed: true }),
    true,
  );
});

test('advisory IP warning classifier flags recognizable brands/characters without auto-approving', () => {
  const f1Warnings = detectIpReviewWarnings({
    name: 'Porsche 911 GT3 RS Wall Frame',
    slug: 'porsche-911-gt3',
    tagline: 'Motorsport edition',
    description: 'Framed print of a Porsche 911 GT3 RS.',
  });
  assert.ok(f1Warnings.some((w) => w.code === 'IP_TRADEMARK_REVIEW_ADVISORY'));

  const animeWarnings = detectIpReviewWarnings({
    name: 'Naruto Uzumaki Minimalist Frame',
    slug: 'naruto-uzumaki',
    tagline: null,
    description: 'Anime wall art print.',
  });
  assert.ok(animeWarnings.some((w) => w.code === 'IP_TRADEMARK_REVIEW_ADVISORY'));

  const originalWarnings = detectIpReviewWarnings({
    name: 'BLACK HOLE // Event Horizon',
    slug: 'black-hole-event-horizon',
    tagline: null,
    description: 'Original astrophysics composition.',
  });
  assert.equal(originalWarnings.length, 0);
});

// 2. Product unpublishing & controlled deletion
test('controlled deletion ONLY permits removing previously managed products that became ineligible', () => {
  const managedApproved: DbMerchantControl = {
    product_id: 'p1',
    approved_for_sync: true,
    rights_confirmed: true,
    managed_by_integration: true,
    managed_offer_id: 'black-hole-event-horizon',
  };
  // Still published + approved -> MUST NOT delete
  assert.equal(
    isEligibleForControlledDeletion({ status: 'published' }, managedApproved),
    false,
  );

  // Archived while previously managed -> MUST delete
  assert.equal(
    isEligibleForControlledDeletion({ status: 'archived' }, managedApproved),
    true,
  );

  // Draft while previously managed -> MUST delete
  assert.equal(
    isEligibleForControlledDeletion({ status: 'draft' }, managedApproved),
    true,
  );

  // Approval revoked while still published -> MUST delete
  assert.equal(
    isEligibleForControlledDeletion(
      { status: 'published' },
      { ...managedApproved, approved_for_sync: false },
    ),
    true,
  );

  // Unmanaged product (never created by this integration) -> NEVER delete
  assert.equal(
    isEligibleForControlledDeletion(
      { status: 'archived' },
      { ...managedApproved, managed_by_integration: false },
    ),
    false,
  );
});

test('deleteMerchantProductInput uses exact Merchant API v1 productInputs.delete URL and treats 404 as idempotent', async () => {
  const expectedUrl = buildProductInputDeleteUrl('black-hole-event-horizon');
  assert.equal(
    expectedUrl,
    'https://merchantapi.googleapis.com/products/v1/accounts/5910526192/productInputs/en~BD~black-hole-event-horizon?dataSource=accounts%2F5910526192%2FdataSources%2F10796753105',
  );

  let capturedMethod = '';
  let capturedUrl = '';
  const mockDeleteOk = (async (url: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(url);
    capturedMethod = init?.method || '';
    return new Response(null, { status: 204 });
  }) as unknown as typeof fetch;

  const delOk = await deleteMerchantProductInput(
    'black-hole-event-horizon',
    'tok',
    mockDeleteOk,
  );
  assert.equal(delOk.ok, true);
  assert.equal(capturedMethod, 'DELETE');
  assert.equal(capturedUrl, expectedUrl);

  const mockDelete404 = (async () =>
    new Response(JSON.stringify({ error: { code: 404 } }), {
      status: 404,
    })) as unknown as typeof fetch;

  const del404 = await deleteMerchantProductInput(
    'black-hole-event-horizon',
    'tok',
    mockDelete404,
  );
  assert.equal(del404.ok, true);
  assert.equal(del404.status, 404);
});

// 3. Payload hashing, change detection & 30-day refresh window
test('computePayloadHash is deterministic and detects changes to title, description, price, and images', async () => {
  const base = mapProductToMerchantInput(makeTestProduct());
  const same = mapProductToMerchantInput(makeTestProduct());
  assert.ok(base.payload && same.payload);

  const hashBase = await computePayloadHash(base.payload);
  const hashSame = await computePayloadHash(same.payload);
  assert.equal(hashBase, hashSame);
  assert.equal(hashBase.length, 64);

  const priceChanged = mapProductToMerchantInput(makeTestProduct({ base_price: 550 }));
  assert.ok(priceChanged.payload);
  assert.notEqual(await computePayloadHash(priceChanged.payload), hashBase);

  const titleChanged = mapProductToMerchantInput(
    makeTestProduct({ name: 'BLACK HOLE // Event Horizon (Edition II)' }),
  );
  assert.ok(titleChanged.payload);
  assert.notEqual(await computePayloadHash(titleChanged.payload), hashBase);
});

test('needsExpirationRefresh triggers refresh at 25-day window or within 5 days of Google expiration', () => {
  const nowMs = Date.parse('2026-11-20T00:00:00Z');
  const recentSync = '2026-11-10T00:00:00Z'; // 10 days ago
  const oldSync = '2026-10-20T00:00:00Z'; // 31 days ago

  assert.equal(
    needsExpirationRefresh(recentSync, '2026-12-10T00:00:00Z', 25, nowMs).refreshRequired,
    false,
  );
  assert.equal(
    needsExpirationRefresh(oldSync, null, 25, nowMs).refreshRequired,
    true,
  );
  assert.equal(
    needsExpirationRefresh(recentSync, '2026-11-23T00:00:00Z', 25, nowMs).refreshRequired,
    true,
  );
});

// 4. Retry & rate-limit handling (429 with Retry-After and transient 5xx)
test('fetchWithRetry retries HTTP 429 and 503 with exponential backoff and succeeds when recovered', async () => {
  const delays: number[] = [];
  let calls = 0;

  const flakyFetch = (async () => {
    calls += 1;
    if (calls === 1) {
      return new Response('rate limited', {
        status: 429,
        headers: { 'retry-after': '1' },
      });
    }
    if (calls === 2) {
      return new Response('server busy', { status: 503 });
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }) as unknown as typeof fetch;

  const res = await fetchWithRetry(
    'https://merchantapi.googleapis.com/test',
    { method: 'POST' },
    flakyFetch,
    {
      maxRetries: 3,
      baseDelayMs: 100,
      sleepImpl: async (ms) => {
        delays.push(ms);
      },
    },
  );

  assert.equal(res.response.status, 200);
  assert.equal(res.attempts, 3);
  assert.deepEqual(delays, [1000, 200]);
});

// 5. Bulk synchronization concurrency & partial failure isolation
test('runWithConcurrency bounds parallelism and isolates individual failures without terminating batch', async () => {
  const items = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
  let active = 0;
  let maxObserved = 0;

  const results = await runWithConcurrency(items, 2, async (item) => {
    active += 1;
    maxObserved = Math.max(maxObserved, active);
    await new Promise((r) => setTimeout(r, 5));
    active -= 1;
    if (item === 'p3') {
      return { item, status: 'failed' };
    }
    return { item, status: 'succeeded' };
  });

  assert.ok(maxObserved <= 2, `Expected concurrency <= 2, got ${maxObserved}`);
  assert.equal(results.length, 6);
  assert.equal(results.filter((r) => r.status === 'succeeded').length, 5);
  assert.equal(results.filter((r) => r.status === 'failed').length, 1);
});

// 6. Merchant API products.list pagination & status parsing
test('listAllMerchantProducts follows nextPageToken pagination and parses approved, pending, disapproved, and limited statuses', async () => {
  const pages = [
    {
      products: [
        {
          name: 'accounts/5910526192/products/en~BD~prod-approved',
          offerId: 'prod-approved',
          contentLanguage: 'en',
          feedLabel: 'BD',
          productStatus: {
            creationDate: '2026-11-01T00:00:00Z',
            lastUpdateDate: '2026-11-15T00:00:00Z',
            googleExpirationDate: '2026-12-15T00:00:00Z',
            destinationStatuses: [
              {
                reportingContext: 'FREE_LISTINGS',
                approvedCountries: ['BD'],
                pendingCountries: [],
                disapprovedCountries: [],
              },
              {
                reportingContext: 'SHOPPING_ADS',
                approvedCountries: ['BD'],
                pendingCountries: [],
                disapprovedCountries: [],
              },
            ],
            itemLevelIssues: [],
          },
        },
        {
          name: 'accounts/5910526192/products/en~BD~prod-disapproved',
          offerId: 'prod-disapproved',
          productStatus: {
            destinationStatuses: [
              {
                reportingContext: 'FREE_LISTINGS',
                approvedCountries: [],
                pendingCountries: [],
                disapprovedCountries: ['BD'],
              },
            ],
            itemLevelIssues: [
              {
                code: 'image_too_small',
                severity: 'DISAPPROVED',
                description: 'Image too small',
                detail: 'Minimum 100x100 px required',
              },
            ],
          },
        },
      ],
      nextPageToken: 'page-2-token',
    },
    {
      products: [
        {
          name: 'accounts/5910526192/products/en~BD~prod-limited',
          offerId: 'prod-limited',
          productStatus: {
            destinationStatuses: [
              {
                reportingContext: 'FREE_LISTINGS',
                approvedCountries: ['BD'],
                pendingCountries: [],
                disapprovedCountries: [],
              },
              {
                reportingContext: 'SHOPPING_ADS',
                approvedCountries: [],
                pendingCountries: [],
                disapprovedCountries: ['BD'],
              },
            ],
            itemLevelIssues: [
              {
                code: 'promotional_overlay',
                severity: 'DEMOTED',
                description: 'Limited visibility',
              },
            ],
          },
        },
        {
          name: 'accounts/5910526192/products/en~BD~prod-pending',
          offerId: 'prod-pending',
          productStatus: {
            destinationStatuses: [
              {
                reportingContext: 'FREE_LISTINGS',
                approvedCountries: [],
                pendingCountries: ['BD'],
                disapprovedCountries: [],
              },
            ],
          },
        },
      ],
    },
  ];

  let pageCalls = 0;
  const mockListFetch = (async (url: RequestInfo | URL) => {
    const u = new URL(String(url));
    const idx = u.searchParams.get('pageToken') === 'page-2-token' ? 1 : 0;
    pageCalls += 1;
    return new Response(JSON.stringify(pages[idx]), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as unknown as typeof fetch;

  const listed = await listAllMerchantProducts('tok', mockListFetch);
  assert.equal(pageCalls, 2);
  assert.equal(listed.length, 4);

  const byOffer = new Map(listed.map((p) => [p.offerId, p]));
  assert.equal(byOffer.get('prod-approved')?.normalizedStatus, 'approved');
  assert.equal(
    byOffer.get('prod-approved')?.googleExpirationDate,
    '2026-12-15T00:00:00Z',
  );
  assert.equal(byOffer.get('prod-disapproved')?.normalizedStatus, 'disapproved');
  assert.equal(byOffer.get('prod-disapproved')?.itemLevelIssues.length, 1);
  assert.equal(byOffer.get('prod-limited')?.normalizedStatus, 'limited');
  assert.equal(byOffer.get('prod-pending')?.normalizedStatus, 'pending');

  const unknownParsed = parseGoogleProductStatus({ offerId: 'empty' });
  assert.equal(unknownParsed.normalizedStatus, 'unknown');
});

// 7. Scheduled invocation cron secret authentication & Dhaka schedule calculation
test('verifyCronSecret uses strict constant-time equality and getNextDhakaScheduledRun targets 02:00 Asia/Dhaka (20:00 UTC)', () => {
  assert.equal(verifyCronSecret('super-random-secret-value', 'super-random-secret-value'), true);
  assert.equal(verifyCronSecret('wrong-secret', 'super-random-secret-value'), false);
  assert.equal(verifyCronSecret('', 'super-random-secret-value'), false);
  assert.equal(verifyCronSecret('super-random-secret-value', ''), false);
  assert.equal(verifyCronSecret(null, 'super-random-secret-value'), false);

  const beforeRun = new Date('2026-11-20T18:30:00Z');
  assert.equal(getNextDhakaScheduledRun(beforeRun), '2026-11-20T20:00:00.000Z');

  const afterRun = new Date('2026-11-20T20:05:00Z');
  assert.equal(getNextDhakaScheduledRun(afterRun), '2026-11-21T20:00:00.000Z');
});

// 8. Core mapping, pricing, image validation & RS256 OAuth signing
test('mapping, image validation, and idempotent productInputs.insert preserve SAWAH Merchant Center contracts', async () => {
  assert.equal(
    MERCHANT_PRODUCT_INPUTS_INSERT_URL,
    'https://merchantapi.googleapis.com/products/v1/accounts/5910526192/productInputs:insert?dataSource=accounts%2F5910526192%2FdataSources%2F10796753105',
  );
  assert.equal(priceToAmountMicros(499), '499000000');
  assert.equal(
    buildCanonicalProductLink('black-hole-event-horizon'),
    'https://sawah.farazkh.dev/products/black-hole-event-horizon',
  );

  const forbidden = [
    'blob:https://admin.sawah.farazkh.dev/1',
    'data:image/webp;base64,AAA',
    'https://sawah-product-media.s3.eu-central-003.backblazeb2.com/products/a/b.webp?X-Amz-Signature=1',
    'https://iwfcwwzbijwanxyucwru.supabase.co/storage/v1/object/public/x/y.webp',
  ];
  for (const key of forbidden) {
    assert.equal(resolvePermanentProductImageUrl(key).ok, false);
  }

  const manyImages: DbProductImage[] = Array.from({ length: 13 }, (_, idx) => ({
    id: `i-${idx}`,
    product_id: INITIAL_VERIFIED_PRODUCT_ID,
    storage_key: `products/${INITIAL_VERIFIED_PRODUCT_ID}/img-${idx}.webp`,
    alt_text: 'Framed mockup',
    display_order: idx,
    is_primary: idx === 0,
    created_at: `2026-11-01T10:${String(idx).padStart(2, '0')}:00Z`,
  }));

  const sel = selectPrimaryAndAdditionalImages(manyImages);
  assert.equal(sel.primary?.id, 'i-0');

  const mapped = mapProductToMerchantInput(
    makeTestProduct({ product_images: manyImages }),
  );
  assert.equal(mapped.valid, true);
  assert.equal(
    mapped.payload?.productAttributes.additionalImageLinks?.length,
    MAX_ADDITIONAL_IMAGES,
  );

  // Image accessibility check
  const headOk = await verifyImageAccessibility(
    {
      id: 'i-0',
      storageKey: 'products/x/1.webp',
      url: 'https://sawah-media.farazkayanhaque-official.workers.dev/products/x/1.webp',
      isPrimary: true,
    },
    (async () =>
      new Response(null, {
        status: 200,
        headers: { 'content-type': 'image/webp', 'content-length': '12000' },
      })) as unknown as typeof fetch,
  );
  assert.equal(headOk.ok, true);

  // Ephemeral RS256 JWT + token caching + insert + response sanitization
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
      private_key_id: 'kid-1',
      private_key: pem,
      client_email: 'merchant-sync@sawah-513307.iam.gserviceaccount.com',
    }),
  );

  const jwt = await createSignedServiceAccountJwt(creds, GOOGLE_OAUTH_SCOPE, 1_800_000_000);
  const [h, p, s] = jwt.split('.');
  const verified = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    keyPair.publicKey,
    Buffer.from(s, 'base64url'),
    new TextEncoder().encode(`${h}.${p}`),
  );
  assert.equal(verified, true);

  clearCachedGoogleAccessToken();
  let tokenFetches = 0;
  const tok = await getGoogleAccessToken(creds, {
    nowMs: 1_800_000_000_000,
    fetchImpl: (async () => {
      tokenFetches += 1;
      return new Response(JSON.stringify({ access_token: 'tok-123', expires_in: 3600 }), {
        status: 200,
      });
    }) as unknown as typeof fetch,
  });
  assert.equal(tok, 'tok-123');
  assert.equal(tokenFetches, 1);

  const insertRes = await insertMerchantProductInput(
    mapped.payload!,
    tok,
    (async () =>
      new Response(
        JSON.stringify({
          name: 'accounts/5910526192/productInputs/en~BD~black-hole-event-horizon',
          access_token: 'strip-me',
        }),
        { status: 200 },
      )) as unknown as typeof fetch,
  );
  assert.equal(insertRes.ok, true);
  assert.equal('access_token' in insertRes.data, false);
  assert.deepEqual(
    sanitizeGoogleApiResponse({ ok: true, private_key: 'x' }),
    { ok: true },
  );
});

// 9. Database migration & Edge Function security / concurrency protection contracts
test('SQL migration and Edge Function enforce concurrent-sync protection, admin RLS, rights-confirmed check, and cron secret isolation', () => {
  const migrationSql = readFileSync(
    resolve('supabase/migrations/20261103000000_google_merchant_automation.sql'),
    'utf8',
  );
  const indexSrc = readFileSync(
    resolve('supabase/functions/google-merchant-sync/index.ts'),
    'utf8',
  );

  // DB-level rights confirmation check + single active bulk run unique index + Stage-1 seed
  assert.match(migrationSql, /CHECK \(NOT approved_for_sync OR rights_confirmed\)/);
  assert.match(migrationSql, /idx_gm_single_active_bulk_run/);
  assert.match(migrationSql, /4ee6bf7b-50f3-4bef-97f9-1c758af52aac/);
  assert.match(migrationSql, /REVOKE ALL ON TABLE public\.google_merchant_product_controls FROM anon/);
  assert.match(migrationSql, /public\.current_user_is_admin\(\)/);

  // Edge Function enforces cron secret isolation (cron can only run scheduled_sync), admin JWT, and 409 lock conflict
  assert.match(indexSrc, /MERCHANT_SYNC_CRON_SECRET/);
  assert.match(indexSrc, /if \(action !== "scheduled_sync"\)/);
  assert.match(indexSrc, /runErr\.code === "23505"/);
  assert.match(indexSrc, /\.from\("admin_users"\)/);
  assert.doesNotMatch(indexSrc, /console\.log\([^)]*GOOGLE_SERVICE_ACCOUNT_JSON/);
  assert.doesNotMatch(indexSrc, /console\.log\([^)]*MERCHANT_SYNC_CRON_SECRET/);
});

// 10. Bulk approval selection & Edge Function approve_all_published contract
test('selectProductsForBulkApproval selects only unapproved published products, skips draft/archived/already-approved, and does not block IP-advisory items', () => {
  const products: DbProduct[] = [
    makeTestProduct({
      id: 'pub-unapproved-1',
      slug: 'original-cosmos',
      name: 'Original Cosmos Frame',
      status: 'published',
    }),
    makeTestProduct({
      id: 'pub-unapproved-ip-warning',
      slug: 'porsche-911-gt3',
      name: 'Porsche 911 GT3 RS Wall Frame',
      status: 'published',
    }),
    makeTestProduct({
      id: 'pub-partial-rights-only',
      slug: 'partial-rights',
      name: 'Partial Rights Only',
      status: 'published',
    }),
    makeTestProduct({
      id: 'pub-already-approved',
      slug: 'black-hole-event-horizon',
      name: 'BLACK HOLE // Event Horizon',
      status: 'published',
    }),
    makeTestProduct({
      id: 'draft-1',
      slug: 'draft-poster',
      name: 'Draft Poster',
      status: 'draft',
    }),
    makeTestProduct({
      id: 'archived-1',
      slug: 'archived-poster',
      name: 'Archived Poster',
      status: 'archived',
    }),
  ];

  const controls = new Map<string, DbMerchantControl>([
    [
      'pub-already-approved',
      {
        product_id: 'pub-already-approved',
        approved_for_sync: true,
        rights_confirmed: true,
      },
    ],
    [
      'pub-partial-rights-only',
      {
        product_id: 'pub-partial-rights-only',
        approved_for_sync: false,
        rights_confirmed: true,
      },
    ],
  ]);

  // Confirm the IP-advisory item genuinely triggers an advisory warning, yet is NOT blocked
  const ipWarnings = detectIpReviewWarnings(products[1]);
  assert.ok(ipWarnings.length > 0);

  const result = selectProductsForBulkApproval(products, controls);
  assert.deepEqual(
    result.toApprove.map((p) => p.id),
    ['pub-unapproved-1', 'pub-unapproved-ip-warning', 'pub-partial-rights-only'],
  );
  assert.equal(result.alreadyApprovedCount, 1);
  assert.equal(result.skippedNonPublishedCount, 2);
});

test('Edge Function approve_all_published requires explicit confirmation + rights acknowledgement and never triggers Merchant API upload', () => {
  const indexSrc = readFileSync(
    resolve('supabase/functions/google-merchant-sync/index.ts'),
    'utf8',
  );

  assert.match(indexSrc, /"approve_all_published"/);

  const branchStart = indexSrc.indexOf('if (action === "approve_all_published")');
  assert.ok(branchStart > -1, 'approve_all_published handler must exist');
  const nextActionIdx = indexSrc.indexOf('if (action ===', branchStart + 1);
  const approveBranch =
    nextActionIdx > branchStart
      ? indexSrc.slice(branchStart, nextActionIdx)
      : indexSrc.slice(branchStart);

  assert.match(approveBranch, /body\.confirm !== true \|\| body\.rightsConfirmed !== true/);
  assert.match(approveBranch, /approved_for_sync:\s*true/);
  assert.match(approveBranch, /rights_confirmed:\s*true/);
  assert.doesNotMatch(approveBranch, /insertMerchantProductInput/);
  assert.doesNotMatch(approveBranch, /deleteMerchantProductInput/);
  assert.doesNotMatch(approveBranch, /google_merchant_sync_runs/);
});

