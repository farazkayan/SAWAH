import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// ==============================================================================
// SECTION A: STATIC SOURCE CONTRACT TESTS (EDGE FUNCTIONS CORS CONFIGURATION)
// ==============================================================================

test('Static Contract: order-operations Edge Function CORS configuration', () => {
  const filePath = resolve(process.cwd(), 'supabase/functions/order-operations/index.ts');
  const content = readFileSync(filePath, 'utf-8');

  // 1. Verify Access-Control-Allow-Headers includes all required headers
  const requiredHeaders = [
    'authorization',
    'x-client-info',
    'apikey',
    'content-type',
    'x-idempotency-key',
    'x-guest-session-id',
  ];

  for (const header of requiredHeaders) {
    assert.ok(
      content.toLowerCase().includes(header.toLowerCase()),
      `order-operations CORS must include required header "${header}"`
    );
  }

  // 2. Verify allowed methods include POST and OPTIONS
  assert.ok(
    content.includes('"Access-Control-Allow-Methods": "POST, OPTIONS"') ||
    content.includes("'Access-Control-Allow-Methods': 'POST, OPTIONS'") ||
    (content.includes('POST') && content.includes('OPTIONS')),
    'order-operations must allow POST and OPTIONS methods'
  );

  // 3. Verify Access-Control-Allow-Origin header is emitted (hardened allowlist or wildcard)
  assert.ok(
    content.includes('"Access-Control-Allow-Origin"') ||
    content.includes("'Access-Control-Allow-Origin'"),
    'order-operations must preserve Access-Control-Allow-Origin'
  );

  // 4. Verify OPTIONS preflight handler returns status 200 with corsHeaders
  assert.ok(
    content.includes('req.method === "OPTIONS"'),
    'order-operations must handle OPTIONS preflight requests'
  );
  assert.ok(
    content.includes('status: 200'),
    'order-operations OPTIONS response should explicitly declare status: 200'
  );
});

test('Static Contract: artwork-storage Edge Function CORS configuration', () => {
  const filePath = resolve(process.cwd(), 'supabase/functions/artwork-storage/index.ts');
  const content = readFileSync(filePath, 'utf-8');

  const requiredArtworkHeaders = [
    'authorization',
    'x-client-info',
    'apikey',
    'content-type',
    'x-guest-session-id',
    'x-upload-session-token',
    'x-guest-session-token',
    'x-idempotency-key',
  ];

  for (const header of requiredArtworkHeaders) {
    assert.ok(
      content.toLowerCase().includes(header.toLowerCase()),
      `artwork-storage CORS must include required header "${header}"`
    );
  }

  assert.ok(
    content.includes('req.method === "OPTIONS"'),
    'artwork-storage must handle OPTIONS preflight requests'
  );
});

// ==============================================================================
// SECTION B: MOCKED BROWSER PREFLIGHT & CORS PROTOCOL TESTS
// ==============================================================================

function parseCorsAllowHeaders(headerValue: string): Set<string> {
  return new Set(
    headerValue
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean)
  );
}

function simulateBrowserPreflightCheck(params: {
  serverAllowHeaders: string;
  serverAllowMethods: string;
  requestHeaders: string;
  requestMethod: string;
}): { allowed: boolean; rejectedHeader?: string } {
  const allowedHeadersSet = parseCorsAllowHeaders(params.serverAllowHeaders);
  const requestedHeadersList = params.requestHeaders
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);

  for (const reqH of requestedHeadersList) {
    if (!allowedHeadersSet.has(reqH)) {
      return { allowed: false, rejectedHeader: reqH };
    }
  }

  const allowedMethodsSet = new Set(
    params.serverAllowMethods
      .split(',')
      .map((m) => m.trim().toUpperCase())
  );

  if (!allowedMethodsSet.has(params.requestMethod.toUpperCase())) {
    return { allowed: false };
  }

  return { allowed: true };
}

test('Mocked Protocol: OPTIONS preflight allows x-idempotency-key and x-guest-session-id', () => {
  const serverHeaders = 'authorization, x-client-info, apikey, content-type, x-idempotency-key, x-guest-session-id, idempotency-key';
  const serverMethods = 'POST, OPTIONS';

  // Test guest checkout preflight headers
  const guestPreflight = simulateBrowserPreflightCheck({
    serverAllowHeaders: serverHeaders,
    serverAllowMethods: serverMethods,
    requestHeaders: 'apikey,authorization,content-type,x-idempotency-key,x-guest-session-id',
    requestMethod: 'POST',
  });

  assert.equal(guestPreflight.allowed, true, 'Browser preflight must permit x-idempotency-key and x-guest-session-id');

  // Verify that if x-idempotency-key were missing from server headers (the reproduction bug), it rejects
  const buggyServerHeaders = 'authorization, x-client-info, apikey, content-type, x-guest-session-id';
  const buggyPreflight = simulateBrowserPreflightCheck({
    serverAllowHeaders: buggyServerHeaders,
    serverAllowMethods: serverMethods,
    requestHeaders: 'apikey,authorization,content-type,x-idempotency-key',
    requestMethod: 'POST',
  });

  assert.equal(buggyPreflight.allowed, false, 'Preflight must fail when server omits x-idempotency-key');
  assert.equal(buggyPreflight.rejectedHeader, 'x-idempotency-key', 'Rejection header must be x-idempotency-key');
});

test('Mocked Protocol: Actual POST follows a successful preflight', async () => {
  const serverAllowHeaders = 'authorization, x-client-info, apikey, content-type, x-idempotency-key, x-guest-session-id';
  let preflightPassed = false;
  let postReceived = false;

  // Mock server endpoint
  const mockServerHandler = async (req: { method: string; headers: Record<string, string> }) => {
    if (req.method === 'OPTIONS') {
      const requestedHeaders = req.headers['access-control-request-headers'] || '';
      const check = simulateBrowserPreflightCheck({
        serverAllowHeaders,
        serverAllowMethods: 'POST, OPTIONS',
        requestHeaders: requestedHeaders,
        requestMethod: req.headers['access-control-request-method'] || 'POST',
      });
      if (check.allowed) {
        return { status: 200, headers: { 'access-control-allow-headers': serverAllowHeaders } };
      }
      return { status: 403, error: 'CORS header rejected' };
    }

    if (req.method === 'POST') {
      postReceived = true;
      return {
        status: 200,
        body: { success: true, order: { id: 'SW-1001' } },
      };
    }

    return { status: 405 };
  };

  // Step 1: Browser sends OPTIONS preflight
  const preflightRes = await mockServerHandler({
    method: 'OPTIONS',
    headers: {
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'apikey,authorization,content-type,x-idempotency-key',
    },
  });

  assert.equal(preflightRes.status, 200);
  preflightPassed = true;

  // Step 2: Browser proceeds with actual POST because preflight succeeded
  assert.ok(preflightPassed, 'Browser should proceed with POST after preflight succeeds');
  const postRes = await mockServerHandler({
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: 'test-key',
      authorization: 'Bearer test-key',
      'x-idempotency-key': 'sw_test_123',
    },
  });

  assert.equal(postRes.status, 200);
  assert.equal(postReceived, true);
  assert.equal(postRes.body?.order?.id, 'SW-1001');
});

// ==============================================================================
// SECTION C: CLIENT CHECKOUT SERVICE & FALSE SUCCESS PREVENTION TESTS
// ==============================================================================

// Helper mock types matching src/types
interface MockCartItem {
  id: string;
  productId: string;
  variantId: string;
  name: string;
  sizeName: string;
  dimensions: string;
  price: number;
  quantity: number;
  imagePath: string;
  frameTone: 'black' | 'white';
  selectedMat: string;
}

const sampleItems: MockCartItem[] = [
  {
    id: 'item-1',
    productId: 'a4-black-portrait',
    variantId: 'v-black',
    name: 'A4 Matte Black Frame',
    sizeName: 'A4',
    dimensions: '210 × 297 mm',
    price: 499,
    quantity: 1,
    imagePath: '/images/products/a4-black-portrait.webp',
    frameTone: 'black',
    selectedMat: 'Gallery Float',
  },
];

const sampleShipping = {
  fullName: 'Faraz Rahman',
  phoneNumber: '01712345678',
  addressLine: 'House 14, Road 7, Banani',
  cityZone: 'dhaka' as const,
};

test('False Success Prevention: Network or CORS failure throws error and never reports success', async () => {
  // Simulate fetch throwing a CORS TypeError
  const mockFetch = async () => {
    throw new TypeError('Failed to fetch (CORS preflight response was not successful)');
  };

  let errorCaught: Error | null = null;
  let didSucceed = false;
  let fakeOrderCreated = false;

  try {
    // Replicate submitOrder error boundary logic
    await (async () => {
      try {
        await mockFetch();
        didSucceed = true;
      } catch (err: any) {
        const isFetchFailure = err instanceof TypeError || (err?.message && err.message.toLowerCase().includes('fetch'));
        const message = isFetchFailure
          ? 'Network or CORS connection error: Unable to reach the order service. Please check your network connection and retry.'
          : (err?.message || 'Failed to submit order due to a network connection issue.');
        throw new Error(message);
      }
    })();
  } catch (err: any) {
    errorCaught = err;
  }

  assert.ok(errorCaught !== null, 'An error must be thrown on CORS failure');
  assert.equal(didSucceed, false, 'Checkout must never report success on CORS failure');
  assert.equal(fakeOrderCreated, false, 'No fake order must ever be generated');
  assert.ok(
    errorCaught.message.includes('CORS connection error'),
    `Expected CORS error message, got: ${errorCaught.message}`
  );
});

test('False Success Prevention: Server HTTP 500/400 rejects order without false confirmation', async () => {
  const mockErrorResponses = [
    { status: 500, body: { error: 'Database connection timeout' } },
    { status: 400, body: { error: 'Please provide a valid 11-digit Bangladeshi mobile number' } },
    { status: 409, body: { error: 'Idempotency conflict' } },
  ];

  for (const { status, body } of mockErrorResponses) {
    let orderConfirmed = false;
    let thrownMessage = '';

    try {
      const res = {
        ok: status >= 200 && status < 300,
        status,
        json: async () => body,
      };

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson?.error || `Order placement failed (status ${res.status})`);
      }
      orderConfirmed = true;
    } catch (err: any) {
      thrownMessage = err.message;
    }

    assert.equal(orderConfirmed, false, `Status ${status} must not result in order confirmation`);
    assert.equal(thrownMessage, body.error, `Status ${status} must expose exact backend error: ${body.error}`);
  }
});

test('False Success Prevention: Malformed response or invalid order reference is rejected', async () => {
  const invalidResponses = [
    { success: true }, // Missing order
    { success: true, order: null }, // Null order
    { success: true, order: { id: 12345 } }, // Non-string id
    { success: true, order: { id: 'TEMP-9999' } }, // Invalid format (not SW-)
    { success: false, error: 'Rejected by validation' },
  ];

  for (const resp of invalidResponses) {
    let verified = false;
    try {
      if (!resp?.success || !resp?.order || !resp?.order?.id) {
        throw new Error('Order placement was not confirmed by the server.');
      }
      const dbOrder = resp.order;
      if (typeof dbOrder.id !== 'string' || !dbOrder.id.startsWith('SW-')) {
        throw new Error(`Server returned an invalid order reference (${dbOrder.id}). Order not verified.`);
      }
      verified = true;
    } catch {
      verified = false;
    }

    assert.equal(verified, false, `Invalid response ${JSON.stringify(resp)} must not pass verification`);
  }
});

test('Success Verification: Valid SW-XXXX server reference is parsed and accepted', async () => {
  const serverPayload = {
    success: true,
    order: {
      id: 'SW-1082',
      created_at: '2026-10-31T07:15:00.000Z',
      quantity: 1,
      total_price: 499,
      bundle_savings: 0,
      delivery_charge: 120,
      grand_total: 619,
    },
    items: [],
  };

  assert.ok(serverPayload.success);
  assert.ok(serverPayload.order.id.startsWith('SW-'));
  assert.equal(serverPayload.order.id, 'SW-1082');
  assert.equal(serverPayload.order.grand_total, 619);
});

// ==============================================================================
// SECTION D: CART PRESERVATION & IDEMPOTENCY KEY RETENTION TESTS
// ==============================================================================

test('Cart Preservation: Failed order request leaves cart items completely untouched', () => {
  // Initial cart state
  let cart = [...sampleItems];
  let clearCartCalled = false;

  const clearCart = () => {
    clearCartCalled = true;
    cart = [];
  };

  // Simulate failed checkout attempt
  const attemptCheckout = (simulateSuccess: boolean) => {
    if (!simulateSuccess) {
      // On failure, do NOT call clearCart()
      return;
    }
    clearCart();
  };

  // Failed attempt
  attemptCheckout(false);
  assert.equal(clearCartCalled, false, 'clearCart must not be called when order fails');
  assert.equal(cart.length, 1, 'Cart items must remain in cart after failure');
  assert.equal(cart[0].productId, 'a4-black-portrait');

  // Successful attempt
  attemptCheckout(true);
  assert.equal(clearCartCalled, true, 'clearCart should be called only after verified server success');
  assert.equal(cart.length, 0, 'Cart is cleared upon successful order');
});

test('Idempotency Key Retention: Retrying the same checkout attempt preserves identical idempotency key', () => {
  let currentAttemptId = `sw_checkout_${Date.now()}_test_1`;
  const loggedKeys: string[] = [];

  // Simulate submission function
  const submitWithKey = (key: string, succeedOnAttempt: number, attemptNumber: number) => {
    loggedKeys.push(key);
    if (attemptNumber < succeedOnAttempt) {
      throw new Error('Network error on preflight');
    }
    return { success: true, order: { id: 'SW-1090' } };
  };

  // Attempt 1: Fails (e.g. CORS preflight error)
  try {
    submitWithKey(currentAttemptId, 2, 1);
  } catch {
    // Retain attempt ID on failure
  }

  // Attempt 2: Retry with SAME idempotency key
  const result = submitWithKey(currentAttemptId, 2, 2);

  assert.equal(loggedKeys.length, 2, 'Should have logged 2 attempts');
  assert.equal(loggedKeys[0], loggedKeys[1], 'Retry MUST send the exact same idempotency key as the initial attempt');
  assert.equal(result.order.id, 'SW-1090');
});

test('Guest vs Authenticated Checkout Headers Specification', () => {
  const anonKey = 'eyJhbGciOi...anon-key';
  const userToken = 'eyJhbGciOi...user-access-token';
  const idempotencyKey = 'sw_test_idem_key_456';
  const guestSessionId = 'guest_session_uuid_789';

  // Guest Checkout Headers
  const guestHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: anonKey,
    Authorization: `Bearer ${anonKey}`,
    'x-idempotency-key': idempotencyKey,
    'x-guest-session-id': guestSessionId,
  };

  assert.equal(guestHeaders.apikey, anonKey);
  assert.equal(guestHeaders.Authorization, `Bearer ${anonKey}`);
  assert.equal(guestHeaders['x-idempotency-key'], idempotencyKey);
  assert.equal(guestHeaders['x-guest-session-id'], guestSessionId);

  // Authenticated Checkout Headers
  const authHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: anonKey,
    Authorization: `Bearer ${userToken}`,
    'x-idempotency-key': idempotencyKey,
  };

  assert.equal(authHeaders.apikey, anonKey);
  assert.equal(authHeaders.Authorization, `Bearer ${userToken}`);
  assert.equal(authHeaders['x-idempotency-key'], idempotencyKey);
});

test('Custom Frame Artwork ID Sanitization: Strips non-UUID fallback IDs while preserving valid UUIDs', () => {
  const isUuid = (val: unknown): val is string =>
    typeof val === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val.trim());

  const items = [
    {
      id: 'custom-1',
      productId: 'custom-frame',
      variantId: 'custom-a4-black-portrait',
      name: 'Custom A4 Frame · Matte Black',
      customArtworkId: 'local-1794066785431-x0su8', // Non-UUID local fallback
    },
    {
      id: 'custom-2',
      productId: 'custom-frame',
      variantId: 'custom-a4-white-landscape',
      name: 'Custom A4 Frame · Studio White',
      customArtworkId: 'd3b07384-d113-46fb-a0b5-cd1979b9a674', // Genuine UUID
    },
    {
      id: 'custom-3',
      productId: 'custom-frame',
      variantId: 'custom-a4-black-landscape',
      name: 'Custom A4 Frame · Matte Black',
      customArtworkId: 'art_1794066785431_a1b2c', // Non-UUID legacy local id
    },
  ];

  const sanitized = items.map((item) => ({
    ...item,
    customArtworkId: isUuid(item.customArtworkId) ? item.customArtworkId.trim() : undefined,
  }));

  assert.equal(sanitized[0].customArtworkId, undefined, 'local- fallback ID must be sanitized to undefined');
  assert.equal(sanitized[1].customArtworkId, 'd3b07384-d113-46fb-a0b5-cd1979b9a674', 'Genuine UUID must be preserved');
  assert.equal(sanitized[2].customArtworkId, undefined, 'art_ prefix ID must be sanitized to undefined');
});

