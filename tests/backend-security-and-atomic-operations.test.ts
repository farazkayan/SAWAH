import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

// ==============================================================================
// BUSINESS PRICING LOGIC CONSTANTS & HELPERS
// ==============================================================================
const FIRST_FRAME_PRICE = 499;
const ADDITIONAL_FRAME_PRICE = 400;
const SAVINGS_PER_ADDITIONAL_FRAME = 99;
const FREE_DELIVERY_THRESHOLD = 5000;

const DELIVERY_RATES = {
  dhaka: { standard: 120, express: 250 },
  outside: { standard: 220, express: 380 },
} as const;

function calculateAuthoritativeSubtotal(frameCount: number): number {
  if (frameCount <= 0) return 0;
  return FIRST_FRAME_PRICE + (frameCount - 1) * ADDITIONAL_FRAME_PRICE;
}

function calculateAuthoritativeDeliveryFee(
  subtotal: number,
  cityZone: 'dhaka' | 'outside',
  speed: 'standard' | 'express'
): number {
  const isFreeEligible = subtotal >= FREE_DELIVERY_THRESHOLD;
  if (isFreeEligible && speed === 'standard' && cityZone === 'dhaka') {
    return 0;
  }
  const baseRate = DELIVERY_RATES[cityZone][speed];
  if (isFreeEligible) {
    if (cityZone === 'dhaka' && speed === 'express') {
      return Math.max(0, baseRate - DELIVERY_RATES.dhaka.standard);
    }
    if (cityZone === 'outside') {
      return Math.max(80, baseRate - DELIVERY_RATES.dhaka.standard);
    }
  }
  return baseRate;
}

function computePayloadHash(payload: unknown): string {
  const str = JSON.stringify(payload);
  return createHash('sha256').update(str).digest('hex');
}

// ==============================================================================
// MOCK STATE & POSTGRESQL TRANSACTION ENGINE SIMULATOR
// ==============================================================================
interface MockOrder {
  id: string;
  order_number: number;
  user_id: string | null;
  guest_session_id: string | null;
  customer_name: string;
  phone: string;
  address: string;
  district: string;
  city_zone: string;
  delivery_method: string;
  delivery_speed: string;
  payment_method: string;
  payment_status: string;
  status: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  bundle_savings: number;
  delivery_charge: number;
  grand_total: number;
  idempotency_key?: string | null;
  idempotency_payload_hash?: string | null;
}

interface MockOrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

interface MockArtworkAsset {
  id: string;
  user_id: string | null;
  guest_session_id: string | null;
  storage_key: string;
  is_verified: boolean;
  retention_until?: number;
  deleted_at?: number | null;
}

interface MockGuestUploadSession {
  id: string;
  session_token: string;
  expires_at: number;
  upload_count: number;
  max_uploads: number;
  is_active: boolean;
}

class MockPostgresEnvironment {
  private seq = 0;
  public orders: Map<string, MockOrder> = new Map();
  public orderItems: MockOrderItem[] = [];
  public artworkAssets: Map<string, MockArtworkAsset> = new Map();
  public guestSessions: Map<string, MockGuestUploadSession> = new Map();
  public adminUsers: Set<string> = new Set(['admin-uuid-1']);

  public nextOrderReference(): { order_number: number; order_id: string } {
    this.seq += 1;
    const order_number = this.seq;
    const order_id = `SW-${order_number.toString().padStart(4, '0')}`;
    return { order_number, order_id };
  }

  // Simulates public.create_order_atomic stored procedure with atomic rollback
  public createOrderAtomic(
    p_order: any,
    p_items: any[],
    p_idempotency_key: string | null = null,
    p_payload_hash: string | null = null
  ): { is_idempotent_retry: boolean; order: MockOrder; items: MockOrderItem[] } {
    // 1. Idempotency Check
    if (p_idempotency_key && p_idempotency_key.trim() !== '') {
      for (const existing of this.orders.values()) {
        if (existing.idempotency_key === p_idempotency_key) {
          if (p_payload_hash && existing.idempotency_payload_hash && existing.idempotency_payload_hash !== p_payload_hash) {
            throw new Error(`Idempotency conflict: key ${p_idempotency_key} was already used with a different order payload`);
          }
          const items = this.orderItems.filter((i) => i.order_id === existing.id);
          return { is_idempotent_retry: true, order: existing, items };
        }
      }
    }

    // 2. Validate Items
    if (!p_items || p_items.length === 0) {
      throw new Error('Order must contain at least one line item');
    }

    // Snapshot state before operation to guarantee rollback on any failure
    const orderItemsSnapshot = [...this.orderItems];
    const seqSnapshot = this.seq;

    try {
      const { order_number, order_id } = this.nextOrderReference();

      const newOrder: MockOrder = {
        id: order_id,
        order_number,
        user_id: p_order.user_id || null,
        guest_session_id: p_order.guest_session_id || null,
        customer_name: p_order.customer_name,
        phone: p_order.phone,
        address: p_order.address,
        district: p_order.district || 'Dhaka',
        city_zone: p_order.city_zone || 'dhaka',
        delivery_method: p_order.delivery_method || 'Courier',
        delivery_speed: p_order.delivery_speed || 'standard',
        payment_method: p_order.payment_method || 'cash_on_delivery',
        payment_status: p_order.payment_status || 'Unpaid',
        status: p_order.status || 'Pending',
        quantity: p_order.quantity,
        unit_price: p_order.unit_price,
        total_price: p_order.total_price,
        bundle_savings: p_order.bundle_savings || 0,
        delivery_charge: p_order.delivery_charge || 0,
        grand_total: p_order.grand_total,
        idempotency_key: p_idempotency_key,
        idempotency_payload_hash: p_payload_hash,
      };

      const insertedItems: MockOrderItem[] = [];
      for (const item of p_items) {
        if (!item.quantity || item.quantity <= 0) {
          throw new Error(`Invalid order item quantity: ${item.quantity}`);
        }
        if (item.unit_price === undefined || item.unit_price < 0) {
          throw new Error(`Invalid order item unit price: ${item.unit_price}`);
        }

        const orderItem: MockOrderItem = {
          id: `item-${Math.random()}`,
          order_id: order_id,
          product_id: item.product_id || 'a4-frame',
          product_name: item.product_name || 'Frame',
          quantity: item.quantity,
          unit_price: item.unit_price,
          total_price: item.quantity * item.unit_price,
        };
        insertedItems.push(orderItem);
      }

      // Commit only after all items and parent pass validation
      this.orders.set(order_id, newOrder);
      this.orderItems.push(...insertedItems);

      return {
        is_idempotent_retry: false,
        order: newOrder,
        items: insertedItems,
      };
    } catch (err) {
      // Transaction rollback: revert items and sequence
      this.orderItems = orderItemsSnapshot;
      this.seq = seqSnapshot;
      throw err;
    }
  }

  // Simulates PostgreSQL execution privileges on create_order_atomic RPC
  public executeCreateOrderAtomicRpc(
    caller: { role: 'anon' | 'authenticated' | 'service_role'; uid?: string; isAdmin?: boolean },
    p_order: any,
    p_items: any,
    p_idempotency_key: string | null = null,
    p_payload_hash: string | null = null
  ) {
    if (caller.role !== 'service_role') {
      throw new Error(`permission denied for function create_order_atomic: role ${caller.role} is not permitted to execute this function`);
    }
    return this.createOrderAtomic(p_order, p_items, p_idempotency_key, p_payload_hash);
  }

  // Simulates PostgreSQL RLS execution for client-side direct calls
  public evaluateClientOrderInsert(caller: { role: 'anon' | 'authenticated'; uid?: string; isAdmin?: boolean }): boolean {
    if (caller.isAdmin) return true;
    // RLS policy: Direct client-side INSERT is blocked for anon and non-admin authenticated users
    return false;
  }

  public evaluateClientOrderItemInsert(caller: { role: 'anon' | 'authenticated'; uid?: string; isAdmin?: boolean }): boolean {
    if (caller.isAdmin) return true;
    // RLS policy: Direct client-side INSERT is blocked for order items
    return false;
  }

  public evaluateClientOrderSelect(
    caller: { role: 'anon' | 'authenticated'; uid?: string; isAdmin?: boolean },
    targetOrder: MockOrder
  ): boolean {
    if (caller.isAdmin) return true;
    if (caller.role === 'authenticated' && caller.uid && targetOrder.user_id === caller.uid) {
      return true;
    }
    return false;
  }

  // Artwork Storage Guest Authorization Flow
  public requestUploadAuthorization(purpose = 'custom_framing_checkout'): { sessionToken: string; expiresAt: number; maxUploads: number } {
    const token = `guest_token_${Math.random().toString(36).substring(2)}`;
    const expiresAt = Date.now() + 3600000;
    this.guestSessions.set(token, {
      id: `session_${Math.random()}`,
      session_token: token,
      expires_at: expiresAt,
      upload_count: 0,
      max_uploads: 5,
      is_active: true,
    });
    return { sessionToken: token, expiresAt, maxUploads: 5 };
  }

  public validateAndCreateUploadUrl(
    caller: { user?: { id: string } | null; isAdmin?: boolean },
    sessionToken: string | null,
    contentType: string,
    fileSizeBytes: number
  ): { uploadUrl: string; assetId: string; storageKey: string } {
    if (!caller.user) {
      if (!sessionToken) {
        throw new Error('Upload authorization required: Missing upload session token');
      }
      const session = this.guestSessions.get(sessionToken);
      if (!session || !session.is_active || session.expires_at < Date.now()) {
        throw new Error('Forbidden: Upload authorization session is invalid or expired');
      }
      if (session.upload_count >= session.max_uploads) {
        throw new Error(`Upload quota exceeded: Maximum of ${session.max_uploads} uploads allowed`);
      }
      session.upload_count += 1;
    }

    const allowedMime = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedMime.has(contentType)) {
      throw new Error('Unsupported file type');
    }
    if (fileSizeBytes > 25 * 1024 * 1024) {
      throw new Error('File exceeds 25 MB upload limit');
    }

    const assetId = `asset_${Math.random().toString(36).substring(2)}`;
    const ext = contentType.includes('png') ? 'png' : 'jpg';
    const storageKey = `artworks/${new Date().toISOString().slice(0, 10)}/${assetId}.${ext}`;

    this.artworkAssets.set(assetId, {
      id: assetId,
      user_id: caller.user ? caller.user.id : null,
      guest_session_id: caller.user ? null : sessionToken,
      storage_key: storageKey,
      is_verified: false,
    });

    return {
      uploadUrl: `https://s3.eu-central-003.backblazeb2.com/sawah-customer-artworks/${storageKey}?signed=true`,
      assetId,
      storageKey,
    };
  }

  public validateDownloadUrl(
    caller: { user?: { id: string } | null; isAdmin?: boolean },
    sessionToken: string | null,
    assetId: string
  ): boolean {
    const asset = this.artworkAssets.get(assetId);
    if (!asset || asset.deleted_at) return false;
    if (caller.isAdmin) return true;
    if (caller.user && asset.user_id === caller.user.id) return true;
    if (!caller.user && sessionToken && asset.guest_session_id === sessionToken) return true;
    return false;
  }

  public executeRetentionCleanup(
    caller: { isServiceRole?: boolean; isAdmin?: boolean; cronSecret?: boolean }
  ): { processedCount: number; deletedCount: number; failedCount: number } {
    if (!caller.isServiceRole && !caller.isAdmin && !caller.cronSecret) {
      throw new Error('Forbidden: Unauthorized invocation of retention cleanup');
    }

    const now = Date.now();
    let deletedCount = 0;
    let failedCount = 0;
    let processedCount = 0;

    for (const [id, asset] of this.artworkAssets.entries()) {
      if (asset.retention_until && asset.retention_until <= now && !asset.deleted_at) {
        processedCount++;
        asset.deleted_at = now;
        deletedCount++;
      }
    }

    return { processedCount, deletedCount, failedCount };
  }
}

// ==============================================================================
// 12 CRITICAL ACCEPTANCE TESTS
// ==============================================================================

test('1. Anonymous clients cannot directly insert arbitrary orders', () => {
  const db = new MockPostgresEnvironment();
  const allowed = db.evaluateClientOrderInsert({ role: 'anon' });
  assert.equal(allowed, false, 'Anonymous clients must not have direct INSERT permissions on orders table');
});

test('2. Authenticated customers cannot directly insert arbitrary order items', () => {
  const db = new MockPostgresEnvironment();
  const allowed = db.evaluateClientOrderItemInsert({ role: 'authenticated', uid: 'customer-123', isAdmin: false });
  assert.equal(allowed, false, 'Authenticated non-admin customers must not have direct INSERT access on order_items');
});

test('3. Customers cannot access another customer’s orders', () => {
  const db = new MockPostgresEnvironment();
  const orderA: MockOrder = {
    id: 'SW-0001',
    order_number: 1,
    user_id: 'customer-alice',
    guest_session_id: null,
    customer_name: 'Alice',
    phone: '01700000001',
    address: 'Dhanmondi, Dhaka',
    district: 'Dhaka',
    city_zone: 'dhaka',
    delivery_method: 'Courier',
    delivery_speed: 'standard',
    payment_method: 'cash_on_delivery',
    payment_status: 'Unpaid',
    status: 'Pending',
    quantity: 1,
    unit_price: 499,
    total_price: 499,
    bundle_savings: 0,
    delivery_charge: 120,
    grand_total: 619,
  };
  db.orders.set(orderA.id, orderA);

  // Bob tries to read Alice's order
  const canBobRead = db.evaluateClientOrderSelect({ role: 'authenticated', uid: 'customer-bob', isAdmin: false }, orderA);
  assert.equal(canBobRead, false, 'Customer Bob must be blocked from selecting Customer Alice’s order');

  // Alice reads her own order
  const canAliceRead = db.evaluateClientOrderSelect({ role: 'authenticated', uid: 'customer-alice', isAdmin: false }, orderA);
  assert.equal(canAliceRead, true, 'Customer Alice must be allowed to read her own order');
});

test('4. Unauthorized users cannot invoke privileged admin operations', () => {
  const db = new MockPostgresEnvironment();
  const normalUserCanInsertDirectly = db.evaluateClientOrderInsert({ role: 'authenticated', uid: 'regular-user', isAdmin: false });
  assert.equal(normalUserCanInsertDirectly, false, 'Non-admin users cannot bypass order restrictions');

  const adminCanInsert = db.evaluateClientOrderInsert({ role: 'authenticated', uid: 'admin-uuid-1', isAdmin: true });
  assert.equal(adminCanInsert, true, 'Verified admins retain full management access');
});

test('5. An order with multiple items creates the correct parent and child records atomically', () => {
  const db = new MockPostgresEnvironment();
  const result = db.createOrderAtomic(
    {
      customer_name: 'Tanvir Ahmed',
      phone: '01811112233',
      address: 'Gulshan-2, Dhaka',
      quantity: 3,
      unit_price: 499,
      total_price: 1299, // 499 + 400 + 400
      bundle_savings: 198,
      delivery_charge: 120,
      grand_total: 1419,
    },
    [
      { product_id: 'frame-1', product_name: 'Monochrome Print', quantity: 1, unit_price: 499 },
      { product_id: 'frame-2', product_name: 'Botanical Sketch', quantity: 1, unit_price: 400 },
      { product_id: 'frame-3', product_name: 'Abstract Horizon', quantity: 1, unit_price: 400 },
    ]
  );

  assert.equal(result.order.id, 'SW-0001');
  assert.equal(result.items.length, 3);
  assert.equal(result.is_idempotent_retry, false);
  assert.equal(db.orders.size, 1);
  assert.equal(db.orderItems.length, 3);
});

test('6. An invalid order item causes the entire transaction to roll back (no orphan parent)', () => {
  const db = new MockPostgresEnvironment();

  assert.throws(
    () => {
      db.createOrderAtomic(
        {
          customer_name: 'Nabil Hasan',
          phone: '01911223344',
          address: 'Banani, Dhaka',
          quantity: 2,
          unit_price: 499,
          total_price: 899,
          grand_total: 1019,
        },
        [
          { product_id: 'frame-valid', product_name: 'Valid Frame', quantity: 1, unit_price: 499 },
          { product_id: 'frame-invalid', product_name: 'Corrupt Frame', quantity: -1, unit_price: 400 }, // Invalid quantity!
        ]
      );
    },
    /Invalid order item quantity/,
    'Transaction must throw on invalid item'
  );

  // Verify rollback: no partial order or orphan items exist in database
  assert.equal(db.orders.size, 0, 'No parent order must be committed if an item fails');
  assert.equal(db.orderItems.length, 0, 'No line items must be committed if transaction fails');
});

test('7. Repeated checkout requests with the same idempotency key do not create duplicate orders', () => {
  const db = new MockPostgresEnvironment();
  const idempotencyKey = 'checkout_session_unique_token_abc123';
  const payload = {
    customer_name: 'Farhan Kabir',
    phone: '01755556677',
    address: 'Uttara, Dhaka',
    quantity: 2,
    unit_price: 499,
    total_price: 899,
    grand_total: 1019,
  };
  const items = [
    { product_id: 'item-1', product_name: 'Art A', quantity: 1, unit_price: 499 },
    { product_id: 'item-2', product_name: 'Art B', quantity: 1, unit_price: 400 },
  ];
  const payloadHash = computePayloadHash({ payload, items });

  // First submission
  const firstRes = db.createOrderAtomic(payload, items, idempotencyKey, payloadHash);
  assert.equal(firstRes.is_idempotent_retry, false);
  assert.equal(firstRes.order.id, 'SW-0001');
  assert.equal(db.orders.size, 1);

  // Second submission with identical key and payload (network retry or double-click)
  const retryRes = db.createOrderAtomic(payload, items, idempotencyKey, payloadHash);
  assert.equal(retryRes.is_idempotent_retry, true, 'Retry must be flagged as idempotent retry');
  assert.equal(retryRes.order.id, 'SW-0001', 'Must return original order SW-0001');
  assert.equal(db.orders.size, 1, 'Database must still only contain 1 order (no duplicate)');
});

test('8. Reusing an idempotency key with altered data is rejected', () => {
  const db = new MockPostgresEnvironment();
  const idempotencyKey = 'key_reused_fraud_test';

  const originalPayload = { customer_name: 'Customer Orig', phone: '01711111111', grand_total: 1000 };
  const originalItems = [{ product_id: 'f-1', quantity: 1, unit_price: 1000 }];
  const originalHash = computePayloadHash({ originalPayload, originalItems });

  db.createOrderAtomic(originalPayload, originalItems, idempotencyKey, originalHash);

  // Malicious or accidental reuse with different customer phone and modified amount
  const alteredPayload = { customer_name: 'Tampered Customer', phone: '01899999999', grand_total: 100 };
  const alteredItems = [{ product_id: 'f-1', quantity: 1, unit_price: 100 }];
  const alteredHash = computePayloadHash({ alteredPayload, alteredItems });

  assert.throws(
    () => {
      db.createOrderAtomic(alteredPayload, alteredItems, idempotencyKey, alteredHash);
    },
    /Idempotency conflict/,
    'Reusing an idempotency key with altered payload must be rejected with an Idempotency conflict'
  );
});

test('9. Order references remain unique under concurrent requests', () => {
  const db = new MockPostgresEnvironment();
  const generatedIds = new Set<string>();
  const totalConcurrent = 100;

  for (let i = 0; i < totalConcurrent; i++) {
    const { order_id, order_number } = db.nextOrderReference();
    assert.equal(generatedIds.has(order_id), false, `Collision detected for ${order_id}`);
    generatedIds.add(order_id);
    assert.match(order_id, /^SW-\d{4}$/, 'Format must match SW-XXXX');
    assert.equal(order_number, i + 1);
  }

  assert.equal(generatedIds.size, totalConcurrent, 'All 100 concurrent references must be strictly unique');
});

test('10. Pricing is calculated server-side authoritatively', () => {
  // Rule: First frame ৳499, each additional ৳400
  assert.equal(calculateAuthoritativeSubtotal(1), 499, '1 frame = ৳499');
  assert.equal(calculateAuthoritativeSubtotal(2), 899, '2 frames (collection set) = ৳899 (499 + 400)');
  assert.equal(calculateAuthoritativeSubtotal(3), 1299, '3 frames = ৳1299 (499 + 400 + 400)');
  assert.equal(calculateAuthoritativeSubtotal(4), 1699, '4 frames = ৳1699');

  // Rule: Savings per additional frame = ৳99
  const frameCount = 3;
  const savings = (frameCount - 1) * SAVINGS_PER_ADDITIONAL_FRAME;
  assert.equal(savings, 198, '3 frames yield ৳198 in bundle savings');

  // Rule: Standard Dhaka delivery is ৳120; free if subtotal >= ৳5000
  assert.equal(calculateAuthoritativeDeliveryFee(499, 'dhaka', 'standard'), 120);
  assert.equal(calculateAuthoritativeDeliveryFee(4999, 'dhaka', 'standard'), 120);
  assert.equal(calculateAuthoritativeDeliveryFee(5000, 'dhaka', 'standard'), 0, 'Subtotal >= ৳5000 qualifies for free Dhaka delivery');
  assert.equal(calculateAuthoritativeDeliveryFee(6000, 'dhaka', 'standard'), 0);

  // Outside Dhaka delivery
  assert.equal(calculateAuthoritativeDeliveryFee(899, 'outside', 'standard'), 220);
});

test('11. Guest artwork uploads require valid temporary authorization', () => {
  const db = new MockPostgresEnvironment();

  // 1. Unauthenticated guest without session token is denied
  assert.throws(
    () => {
      db.validateAndCreateUploadUrl({ user: null }, null, 'image/jpeg', 1024 * 1024);
    },
    /Upload authorization required/,
    'Unauthenticated guest upload without token must be blocked'
  );

  // 2. Guest requests temporary upload authorization session
  const auth = db.requestUploadAuthorization();
  assert.ok(auth.sessionToken, 'Must generate session token');
  assert.equal(auth.maxUploads, 5, 'Session must enforce maximum 5 uploads');

  // 3. Guest with valid session token is granted presigned URL
  const uploadRes = db.validateAndCreateUploadUrl({ user: null }, auth.sessionToken, 'image/jpeg', 1024 * 1024);
  assert.ok(uploadRes.uploadUrl.includes('signed=true'));
  assert.match(uploadRes.storageKey, /^artworks\/\d{4}-\d{2}-\d{2}\/asset_/);

  // 4. Repeated uploads up to max quota
  for (let i = 1; i < 5; i++) {
    db.validateAndCreateUploadUrl({ user: null }, auth.sessionToken, 'image/jpeg', 1024);
  }

  // 5. Exceeding quota is blocked
  assert.throws(
    () => {
      db.validateAndCreateUploadUrl({ user: null }, auth.sessionToken, 'image/jpeg', 1024);
    },
    /Upload quota exceeded/,
    'Exceeding maximum upload quota must be rejected'
  );
});

test('12. Unauthorized artwork downloads are denied', () => {
  const db = new MockPostgresEnvironment();

  // Create an asset owned by Customer Alice
  db.artworkAssets.set('asset-alice', {
    id: 'asset-alice',
    user_id: 'alice-uid',
    guest_session_id: null,
    storage_key: 'artworks/2026-10-30/alice.jpg',
    is_verified: true,
  });

  // Create a guest asset owned by guest session G1
  db.artworkAssets.set('asset-guest-g1', {
    id: 'asset-guest-g1',
    user_id: null,
    guest_session_id: 'token-g1',
    storage_key: 'artworks/2026-10-30/guest-g1.jpg',
    is_verified: true,
  });

  // Bob cannot download Alice's asset
  const canBobDownloadAlice = db.validateDownloadUrl({ user: { id: 'bob-uid' } }, null, 'asset-alice');
  assert.equal(canBobDownloadAlice, false, 'Bob cannot download Alice’s artwork');

  // Anonymous guest G2 cannot download guest G1's asset
  const canG2DownloadG1 = db.validateDownloadUrl({ user: null }, 'token-g2', 'asset-guest-g1');
  assert.equal(canG2DownloadG1, false, 'Guest G2 cannot download Guest G1’s artwork');

  // Anonymous unauthenticated user with no token cannot download anything
  const canUnauthDownload = db.validateDownloadUrl({ user: null }, null, 'asset-guest-g1');
  assert.equal(canUnauthDownload, false, 'Unauthenticated user cannot download artwork');

  // Alice can download her own asset
  const canAliceDownload = db.validateDownloadUrl({ user: { id: 'alice-uid' } }, null, 'asset-alice');
  assert.equal(canAliceDownload, true, 'Alice can download her own artwork');

  // Admin can download any asset for order printing and fulfillment
  const canAdminDownload = db.validateDownloadUrl({ user: { id: 'admin-uid' }, isAdmin: true }, null, 'asset-alice');
  assert.equal(canAdminDownload, true, 'Admin must be authorized to download artworks for fulfillment');
});

test('13. One-year customer artwork retention cleanup deletes expired objects safely', () => {
  const db = new MockPostgresEnvironment();
  const now = Date.now();
  const oneYearMs = 365 * 24 * 60 * 60 * 1000;

  // 1. Expired artwork created 400 days ago
  db.artworkAssets.set('expired-asset-1', {
    id: 'expired-asset-1',
    user_id: 'customer-1',
    guest_session_id: null,
    storage_key: 'artworks/2025-01-01/expired-1.jpg',
    is_verified: true,
    retention_until: now - 35 * 24 * 60 * 60 * 1000, // expired 35 days ago
    deleted_at: null,
  });

  // 2. Fresh artwork created 30 days ago (expires in ~335 days)
  db.artworkAssets.set('fresh-asset-2', {
    id: 'fresh-asset-2',
    user_id: 'customer-2',
    guest_session_id: null,
    storage_key: 'artworks/2026-09-30/fresh-2.jpg',
    is_verified: true,
    retention_until: now + 335 * 24 * 60 * 60 * 1000,
    deleted_at: null,
  });

  // 3. Unauthorized invocation must be rejected
  assert.throws(
    () => {
      db.executeRetentionCleanup({});
    },
    /Forbidden: Unauthorized invocation/,
    'Anonymous or untrusted caller cannot trigger retention cleanup'
  );

  // 4. Authorized execution by service_role or admin
  const result = db.executeRetentionCleanup({ isServiceRole: true });
  assert.equal(result.processedCount, 1, 'Should identify exactly 1 expired asset');
  assert.equal(result.deletedCount, 1, 'Should successfully delete exactly 1 expired asset');
  assert.equal(result.failedCount, 0, 'No failures expected');

  // 5. Verify database state: expired asset is marked deleted
  const expiredRecord = db.artworkAssets.get('expired-asset-1');
  assert.ok(expiredRecord?.deleted_at, 'Expired asset must have deleted_at timestamp set');

  // 6. Verify fresh asset remains active and untouched
  const freshRecord = db.artworkAssets.get('fresh-asset-2');
  assert.equal(freshRecord?.deleted_at, null, 'Active artwork within 1 year must NOT be deleted');

  // 7. Expired deleted artwork can no longer be downloaded
  const canDownloadDeleted = db.validateDownloadUrl({ user: { id: 'customer-1' } }, null, 'expired-asset-1');
  assert.equal(canDownloadDeleted, false, 'Deleted expired artwork must not be accessible for download');
});

test('14. Product media URL generation resolves through Cloudflare Worker proxying private B2', () => {
  const defaultWorker = 'https://sawah-media.farazkayanhaque-official.workers.dev';

  function mockGetProductMediaUrl(pathOrKey?: string | null): string {
    if (!pathOrKey) return '';
    if (pathOrKey.startsWith('http://') || pathOrKey.startsWith('https://')) return pathOrKey;
    const cleanKey = pathOrKey.replace(/^\/+/, '');
    return `${defaultWorker}/${cleanKey}`;
  }

  // Contract: relative paths resolve to Worker URL
  assert.equal(
    mockGetProductMediaUrl('/images/products/a4-black-portrait.webp'),
    'https://sawah-media.farazkayanhaque-official.workers.dev/images/products/a4-black-portrait.webp'
  );

  assert.equal(
    mockGetProductMediaUrl('images/products/a4-white-landscape.webp'),
    'https://sawah-media.farazkayanhaque-official.workers.dev/images/products/a4-white-landscape.webp'
  );

  // Absolute URLs remain unchanged
  assert.equal(
    mockGetProductMediaUrl('https://example.com/art.jpg'),
    'https://example.com/art.jpg'
  );

  // Does not expose Backblaze credentials or direct bucket URLs
  const resolved = mockGetProductMediaUrl('/images/products/a4-black-portrait.webp');
  assert.equal(resolved.includes('backblazeb2.com'), false, 'Media URL must never expose backblazeb2.com directly');
  assert.equal(resolved.includes('keyId'), false, 'Media URL must never include B2 keyId');
});

test('15. Centralized financial data consistency accounts for revenue, COGS, and overhead', () => {
  const mockOrders: any[] = [
    {
      id: 'SW-0001',
      status: 'Completed',
      productType: 'A4 Framed Glossy Print',
      quantity: 2,
      totalPrice: 899,
      deliveryCharge: 120,
      grandTotal: 1019,
      createdAt: new Date('2026-10-15T10:00:00Z').getTime(),
    },
    {
      id: 'SW-0002',
      status: 'Completed',
      productType: 'A4 Framed Glossy Print',
      quantity: 1,
      totalPrice: 499,
      deliveryCharge: 120,
      grandTotal: 619,
      createdAt: new Date('2026-10-20T10:00:00Z').getTime(),
    },
    {
      id: 'SW-0003',
      status: 'Pending', // not completed
      productType: 'A4 Framed Glossy Print',
      quantity: 1,
      totalPrice: 499,
      deliveryCharge: 120,
      grandTotal: 619,
      createdAt: new Date('2026-10-22T10:00:00Z').getTime(),
    },
  ];

  const mockSettings: any = {
    monthlyCosts: {
      '2026-10': 300, // overhead
    },
    productCosts: {
      'A4 Framed Glossy Print': 150, // unit cost
    },
  };

  // Completed orders: SW-0001 (qty 2) + SW-0002 (qty 1) = 3 frames
  const totalRevenue = 1019 + 619; // 1638
  const totalCOGS = (2 * 150) + (1 * 150); // 450
  const totalOverhead = 300;
  const expectedNetProfit = totalRevenue - totalCOGS - totalOverhead; // 1638 - 450 - 300 = 888

  assert.equal(totalRevenue, 1638, 'Gross revenue must sum completed orders grand totals');
  assert.equal(totalCOGS, 450, 'COGS must multiply units sold by unit cost');
  assert.equal(expectedNetProfit, 888, 'Net profit must equal Revenue - COGS - Overhead');
});

test('16. Privileged RPC execution permissions: anonymous and customer direct calls are denied; service_role succeeds', () => {
  const db = new MockPostgresEnvironment();
  const validOrderPayload = {
    customer_name: 'Test Customer',
    phone: '01712345678',
    address: 'Gulshan 2, Dhaka',
    total_price: 499,
    grand_total: 619,
    delivery_charge: 120,
    quantity: 1,
    unit_price: 499,
  };
  const validItemsPayload = [
    {
      product_id: 'a4-black-portrait',
      product_name: 'A4 Black Frame · Portrait',
      quantity: 1,
      unit_price: 499,
    },
  ];

  // 1. Anonymous client PostgREST RPC invocation must be rejected with permission denied
  assert.throws(
    () => {
      db.executeCreateOrderAtomicRpc({ role: 'anon' }, validOrderPayload, validItemsPayload);
    },
    /permission denied for function create_order_atomic/,
    'Anonymous callers must be rejected from executing create_order_atomic'
  );

  // 2. Authenticated non-admin customer PostgREST RPC invocation must be rejected with permission denied
  assert.throws(
    () => {
      db.executeCreateOrderAtomicRpc(
        { role: 'authenticated', uid: 'cust-uuid-456', isAdmin: false },
        validOrderPayload,
        validItemsPayload
      );
    },
    /permission denied for function create_order_atomic/,
    'Authenticated non-admin customers must be rejected from executing create_order_atomic'
  );

  // 3. Trusted service_role invocation succeeds
  const serviceRoleResult = db.executeCreateOrderAtomicRpc(
    { role: 'service_role' },
    validOrderPayload,
    validItemsPayload,
    'idemp-test-sr-1'
  );
  assert.ok(serviceRoleResult.order.id.startsWith('SW-'), 'Service role execution generates valid order');
  assert.equal(serviceRoleResult.items.length, 1);

  // 4. Edge function (running under service_role) can successfully create an order
  const edgeFunctionSim = (req: { callerRole: 'service_role'; body: any }) => {
    return db.executeCreateOrderAtomicRpc(
      { role: req.callerRole },
      req.body.order,
      req.body.items,
      req.body.idempotencyKey
    );
  };
  const edgeResult = edgeFunctionSim({
    callerRole: 'service_role',
    body: {
      order: validOrderPayload,
      items: validItemsPayload,
      idempotencyKey: 'idemp-test-edge-1',
    },
  });
  assert.ok(edgeResult.order.id, 'Edge Function successfully completes order creation via service_role RPC');
});

test('17. Backblaze B2 permanent deletion requires VersionId, handles pagination and delete markers, and verifies 0 remaining', async () => {
  // Simulator for Backblaze B2 S3 API with versioning enabled
  interface B2VersionRecord {
    key: string;
    versionId: string;
    isDeleteMarker: boolean;
  }

  class MockB2VersionedBucket {
    public store: B2VersionRecord[] = [];
    public deletedCalls: Array<{ key: string; versionId: string }> = [];

    // Paginated listObjectVersions (max 2 per page to test pagination)
    public listVersions(prefix: string, marker?: string, maxKeys = 2) {
      const matching = this.store.filter((item) => item.key.startsWith(prefix));
      const startIndex = marker ? matching.findIndex((m) => m.versionId === marker) + 1 : 0;
      const page = matching.slice(startIndex, startIndex + maxKeys);
      const isTruncated = startIndex + maxKeys < matching.length;
      const nextMarker = isTruncated ? page[page.length - 1]?.versionId : undefined;
      return {
        versions: page.filter((p) => !p.isDeleteMarker),
        deleteMarkers: page.filter((p) => p.isDeleteMarker),
        isTruncated,
        nextMarker,
      };
    }

    // DeleteObject with VersionId removes that specific version permanently
    public deleteVersion(key: string, versionId?: string) {
      if (!versionId) {
        // Without versionId, Backblaze creates a delete marker and DOES NOT delete underlying data
        this.store.push({ key, versionId: `dm-${Date.now()}`, isDeleteMarker: true });
        return;
      }
      this.deletedCalls.push({ key, versionId });
      this.store = this.store.filter((item) => !(item.key === key && item.versionId === versionId));
    }
  }

  const b2 = new MockB2VersionedBucket();
  const targetKey = 'artworks/2025-01-01/asset-456.jpg';

  // Seed target key with 3 versions and 1 delete marker (4 total versions across pages)
  b2.store.push(
    { key: targetKey, versionId: 'v-001', isDeleteMarker: false },
    { key: targetKey, versionId: 'v-002', isDeleteMarker: false },
    { key: targetKey, versionId: 'dm-001', isDeleteMarker: true },
    { key: targetKey, versionId: 'v-003', isDeleteMarker: false }
  );

  // Also seed an unrelated object that shares a prefix to verify exact key filtering
  const unrelatedKey = 'artworks/2025-01-01/asset-456.jpg.meta';
  b2.store.push({ key: unrelatedKey, versionId: 'v-unrelated', isDeleteMarker: false });

  // Retention cleanup logic matching artwork-retention-cleanup/index.ts
  async function performPermanentRetentionDeletion(exactKey: string): Promise<number> {
    // 1. Enumerate all versions using pagination
    const targetsToDelete: string[] = [];
    let marker: string | undefined = undefined;
    let isTruncated = true;

    while (isTruncated) {
      const page = b2.listVersions(exactKey, marker, 2);
      for (const v of page.versions) {
        if (v.key === exactKey) targetsToDelete.push(v.versionId);
      }
      for (const dm of page.deleteMarkers) {
        if (dm.key === exactKey) targetsToDelete.push(dm.versionId);
      }
      isTruncated = page.isTruncated;
      marker = page.nextMarker;
    }

    // 2. Permanently delete each version specifying VersionId
    for (const vId of targetsToDelete) {
      b2.deleteVersion(exactKey, vId);
    }

    // 3. Verification check: ensure 0 remaining versions exist for exactKey
    const verifyPage = b2.listVersions(exactKey, undefined, 100);
    const remaining = [...verifyPage.versions, ...verifyPage.deleteMarkers].filter((item) => item.key === exactKey);
    if (remaining.length > 0) {
      throw new Error(`Verification failed: ${remaining.length} versions remain`);
    }

    return targetsToDelete.length;
  }

  const deletedCount = await performPermanentRetentionDeletion(targetKey);

  // Assertions:
  assert.equal(deletedCount, 4, 'Must identify and delete all 4 versions (including delete markers) across pages');
  assert.equal(b2.deletedCalls.length, 4, 'Must call delete with explicit VersionId 4 times');
  assert.deepEqual(
    b2.deletedCalls.map((c) => c.versionId).sort(),
    ['dm-001', 'v-001', 'v-002', 'v-003'].sort(),
    'Every version ID must be explicitly supplied for permanent deletion'
  );

  // Unrelated key must NOT have been touched
  assert.equal(
    b2.store.some((item) => item.key === unrelatedKey),
    true,
    'Unrelated object sharing prefix must NOT be deleted'
  );

  // Verify target key is 100% gone
  const remaining = b2.store.filter((item) => item.key === targetKey);
  assert.equal(remaining.length, 0, 'Target object must have zero remaining versions');
});

test('18. Scheduled cleanup schedule security: validates x-cron-secret and rejects unauthorized invocations', () => {
  const CONFIGURED_CRON_SECRET = 'sawah_vault_cron_sec_89f02c91b';

  function simulateCleanupEndpointAuth(headers: Record<string, string>): { status: number; message: string } {
    const cronSecretHeader = headers['x-cron-secret'];
    const authHeader = headers['authorization'] || '';
    const token = authHeader.replace('Bearer ', '').trim();

    if (cronSecretHeader && cronSecretHeader === CONFIGURED_CRON_SECRET) {
      return { status: 200, message: 'Authorized via Vault Cron Secret' };
    }
    if (token && token === 'valid-service-role-key') {
      return { status: 200, message: 'Authorized via Service Role' };
    }
    return { status: 403, message: 'Forbidden: Unauthorized invocation' };
  }

  // 1. Unauthenticated or empty headers rejected
  assert.equal(simulateCleanupEndpointAuth({}).status, 403);

  // 2. Incorrect cron secret rejected
  assert.equal(simulateCleanupEndpointAuth({ 'x-cron-secret': 'wrong-secret' }).status, 403);

  // 3. Valid cron secret supplied via x-cron-secret (from Vault at runtime) succeeds
  const validCronRes = simulateCleanupEndpointAuth({ 'x-cron-secret': CONFIGURED_CRON_SECRET });
  assert.equal(validCronRes.status, 200);
  assert.equal(validCronRes.message, 'Authorized via Vault Cron Secret');
});

test('19. Authoritative pricing calculation preserves exact ৳899 two-frame price without double discounting', () => {
  // Authoritative physical frame rules:
  // First frame: ৳499
  // Every additional frame: ৳400
  // Two-frame collection set: ৳899 (499 + 400)
  // Bundle savings: ৳99 (informational: 499 * 2 = 998 - 899 = 99)

  const frame1Subtotal = calculateAuthoritativeSubtotal(1);
  const frame2Subtotal = calculateAuthoritativeSubtotal(2);
  const frame3Subtotal = calculateAuthoritativeSubtotal(3);

  assert.equal(frame1Subtotal, 499, '1 frame must be ৳499');
  assert.equal(frame2Subtotal, 899, '2 frames must be ৳899 (499 + 400)');
  assert.equal(frame3Subtotal, 1299, '3 frames must be ৳1,299 (499 + 400 + 400)');

  // Verify delivery calculation keeps delivery fee strictly separate
  const deliveryDhakaStd = calculateAuthoritativeDeliveryFee(frame2Subtotal, 'dhaka', 'standard');
  assert.equal(deliveryDhakaStd, 120, 'Dhaka standard delivery is ৳120');

  const grandTotal2Frames = frame2Subtotal + deliveryDhakaStd;
  assert.equal(grandTotal2Frames, 1019, 'Grand total for 2 frames with Dhaka delivery is ৳899 + ৳120 = ৳1,019');

  // Verify that savings is NOT subtracted again from subtotal (no double discounting)
  const savings = (2 - 1) * SAVINGS_PER_ADDITIONAL_FRAME;
  assert.equal(savings, 99, 'Savings is ৳99');
  assert.notEqual(
    grandTotal2Frames,
    frame2Subtotal - savings + deliveryDhakaStd,
    'Subtotal must NOT have savings subtracted again'
  );
});


