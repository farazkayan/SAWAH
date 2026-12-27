import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateBangladeshiPhone } from '../src/utils/pricing';

test('Stage 2 Edge Function: order-operations enforces auth, email verification, and actor identity', () => {
  const edgeFnPath = resolve(process.cwd(), 'supabase/functions/order-operations/index.ts');
  const code = readFileSync(edgeFnPath, 'utf-8');

  // 1. Mandatory authentication check
  assert.ok(
    code.includes('authHeader') && (code.includes('401') || code.includes('UNAUTHENTICATED')),
    'order-operations must reject requests missing Authorization header with 401'
  );
  assert.ok(
    code.includes('supabaseAdmin.auth.getUser(token)'),
    'order-operations must verify token with supabaseAdmin.auth.getUser'
  );

  // 2. Strict email verification check (applies equally to OAuth and email/password)
  assert.ok(
    code.includes('email_confirmed_at') && code.includes('EMAIL_NOT_VERIFIED'),
    'order-operations must check email_confirmed_at and return EMAIL_NOT_VERIFIED'
  );
  assert.ok(
    code.includes('status: 403'),
    'order-operations must return HTTP 403 for unverified email accounts'
  );

  // 3. Trusted customer identity assignment (never trusting client-supplied user_id)
  assert.ok(
    code.includes('user_id: requestingUser.id') || code.includes('orderPayload.user_id = requestingUser.id'),
    'order-operations must derive user_id solely from the verified requestingUser.id'
  );

  // 4. Actor attribution in order_status_history
  assert.ok(
    code.includes("actor: requestingUserIsAdmin ? 'admin' : 'customer'") ||
    code.includes("actor_id: requestingUser.id"),
    'order-operations must update status history with trusted actor and actor_id'
  );

  // 5. Update order status action requires admin authorization
  assert.ok(
    code.includes('update-order-status'),
    'order-operations must support update-order-status action'
  );
  assert.ok(
    code.includes('isAdmin') && code.includes('admin_users'),
    'update-order-status action must verify admin status'
  );
});

test('Stage 3 & 4 Frontend: Auth Context, Modal, and Account Page contracts', () => {
  const authContextPath = resolve(process.cwd(), 'src/context/AuthContext.tsx');
  const authContextCode = readFileSync(authContextPath, 'utf-8');

  // Verify AuthContext exports email verification state and Brevo resend helper
  assert.ok(
    authContextCode.includes('isEmailVerified'),
    'AuthContext must expose isEmailVerified boolean'
  );
  assert.ok(
    authContextCode.includes('resendVerificationEmail'),
    'AuthContext must expose resendVerificationEmail helper'
  );
  assert.ok(
    authContextCode.includes('openAuthModal') && authContextCode.includes('closeAuthModal'),
    'AuthContext must manage global AuthModal state'
  );

  const authModalPath = resolve(process.cwd(), 'src/components/auth/AuthModal.tsx');
  const authModalCode = readFileSync(authModalPath, 'utf-8');

  // Verify AuthModal adheres to SAWAH branding and Brevo custom sender
  assert.ok(
    authModalCode.includes('no-reply@auth.sawah.farazkh.dev') ||
    authModalCode.includes('SAWAH'),
    'AuthModal must reference SAWAH branding/sender'
  );
  assert.ok(
    authModalCode.includes('signInWithGoogle'),
    'AuthModal must support Google OAuth'
  );

  const accountPagePath = resolve(process.cwd(), 'src/pages/AccountPage.tsx');
  const accountPageCode = readFileSync(accountPagePath, 'utf-8');

  // Verify AccountPage 6-stage tracker and status normalization
  assert.ok(
    accountPageCode.includes('STAGES'),
    'AccountPage must define the 6-stage tracker steps'
  );
  assert.ok(
    accountPageCode.includes("selectedOrder.status === 'Completed' ? 'Delivered' : selectedOrder.status") ||
    accountPageCode.includes("'Completed' ? 'Delivered'"),
    'AccountPage must normalize legacy Completed to Delivered'
  );
  assert.ok(
    accountPageCode.includes('order_status_history'),
    'AccountPage must subscribe to or fetch order_status_history'
  );
});

test('Stage 4 Checkout Gating: CheckoutPage enforces auth and email confirmation', () => {
  const checkoutPath = resolve(process.cwd(), 'src/pages/CheckoutPage.tsx');
  const checkoutCode = readFileSync(checkoutPath, 'utf-8');

  // 1. Mandatory auth check before submission
  assert.ok(
    checkoutCode.includes('if (!user) {') && checkoutCode.includes("openAuthModal('sign-in', '/checkout')"),
    'Checkout submission must block unauthenticated users and open auth modal'
  );

  // 2. Mandatory email verification check before submission
  assert.ok(
    checkoutCode.includes('if (!isEmailVerified)'),
    'Checkout submission must block unverified email accounts'
  );

  // 3. UI banners and disabled button states
  assert.ok(
    checkoutCode.includes('Sign in to place your order'),
    'Checkout UI must render banner when user is not signed in'
  );
  assert.ok(
    checkoutCode.includes('Confirm your email to place your order'),
    'Checkout UI must render warning banner when email is not confirmed'
  );
  assert.ok(
    checkoutCode.includes('Confirm your email to order'),
    'Submit button must be disabled with verification message when email is unverified'
  );
});

test('Bangladesh Phone Number validation handles all approved formats', () => {
  // Standard 11 digit local
  assert.equal(validateBangladeshiPhone('01712345678').valid, true);
  assert.equal(validateBangladeshiPhone('01712345678').normalized, '01712345678');

  // With hyphens / spaces
  assert.equal(validateBangladeshiPhone('01812-345678').valid, true);
  assert.equal(validateBangladeshiPhone('01812-345678').normalized, '01812345678');

  // With +88 prefix
  assert.equal(validateBangladeshiPhone('+8801912345678').valid, true);
  assert.equal(validateBangladeshiPhone('+8801912345678').normalized, '01912345678');

  // Invalid numbers
  assert.equal(validateBangladeshiPhone('01212345678').valid, false); // invalid operator 2
  assert.equal(validateBangladeshiPhone('017123456').valid, false); // too short
  assert.equal(validateBangladeshiPhone('12345678901').valid, false); // missing 01 prefix
});

test('Stage 5 Admin Dashboard: supports all 9 statuses, courier, tracking, and status history', () => {
  const adminConstantsPath = resolve(process.cwd(), 'admin-dashboard/src/constants.ts');
  const adminConstants = readFileSync(adminConstantsPath, 'utf-8');

  // Check all 9 statuses in ORDER_STATUSES
  const requiredStatuses = [
    'Pending',
    'Confirmed',
    'Processing',
    'Shipped',
    'Out for Delivery',
    'Delivered',
    'Completed',
    'Cancelled',
    'Refunded',
  ];

  for (const st of requiredStatuses) {
    assert.ok(
      adminConstants.includes(`'${st}'`),
      `admin-dashboard constants must include '${st}' in ORDER_STATUSES`
    );
  }

  const adminOrdersPath = resolve(process.cwd(), 'admin-dashboard/src/lib/orders.ts');
  const adminOrders = readFileSync(adminOrdersPath, 'utf-8');

  // Courier & tracking support in lib/orders.ts
  assert.ok(
    adminOrders.includes('courier: row.courier') && adminOrders.includes('trackingNumber: row.tracking_number'),
    'admin mapDbRowToOrder must map courier and tracking_number'
  );
  assert.ok(
    adminOrders.includes('updateOrderStatus') && adminOrders.includes('options?.courier'),
    'updateOrderStatus must support updating courier'
  );

  const adminDetailPath = resolve(process.cwd(), 'admin-dashboard/src/components/OrderDetail.tsx');
  const adminDetail = readFileSync(adminDetailPath, 'utf-8');

  // OrderDetail fetches and displays status history
  assert.ok(
    adminDetail.includes("from('order_status_history')"),
    'OrderDetail must query order_status_history table'
  );
  assert.ok(
    adminDetail.includes('Courier & Tracking') || adminDetail.includes('Courier &amp; Tracking'),
    'OrderDetail must include Courier & Tracking controls'
  );
  assert.ok(
    adminDetail.includes('Status History'),
    'OrderDetail must display Status History section'
  );
});
