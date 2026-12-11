import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  COOKIE_CONSENT_SCHEMA_VERSION,
  COOKIE_CONSENT_STORAGE_KEY,
  buildConsentRecord,
  clearStoredConsent,
  hasAnalyticsConsent,
  isValidConsentRecord,
  readStoredConsent,
  writeStoredConsent,
  type StorageLike,
} from '../src/utils/cookie-consent';
import {
  __resetAnalyticsStateForTests,
  disableAnalytics,
  initAnalytics,
  isAnalyticsEnabled,
  syncAnalyticsConsent,
  trackPageView,
} from '../src/services/analytics';
import {
  buildOrderLegalConsent,
  cartHasCustomPhotoItems,
  validateCheckoutLegalConsent,
} from '../src/utils/legal-consent';
import { detectImageMimeFromMagicBytes } from '../src/utils/image-privacy';
import { LEGAL_CONTACT, LEGAL_VERSIONS } from '../src/data/legal-config';
import { PRIVACY_POLICY_DOC, TERMS_CONDITIONS_DOC } from '../src/data/legal-privacy-terms';
import { COOKIE_POLICY_DOC, SHIPPING_RETURNS_DOC } from '../src/data/legal-shipping-cookies';

const ROOT = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

// ============================================================================
// 1. Cookie Consent Storage, Versioning & Validation
// ============================================================================
test('cookie consent builds, persists, validates, and clears records cleanly', () => {
  const storage = createMemoryStorage();
  assert.equal(readStoredConsent(storage), null);

  const accepted = buildConsentRecord('accepted_all', false, new Date('2026-12-11T10:00:00.000Z'));
  assert.equal(accepted.version, COOKIE_CONSENT_SCHEMA_VERSION);
  assert.equal(accepted.policyVersion, LEGAL_VERSIONS.cookie);
  assert.equal(accepted.categories.necessary, true);
  assert.equal(accepted.categories.analytics, true);
  assert.equal(hasAnalyticsConsent(accepted), true);

  assert.equal(writeStoredConsent(accepted, storage), true);
  const reloaded = readStoredConsent(storage);
  assert.deepEqual(reloaded, accepted);

  const rejected = buildConsentRecord('rejected_optional', true, new Date('2026-12-11T10:05:00.000Z'));
  assert.equal(rejected.categories.necessary, true);
  assert.equal(rejected.categories.analytics, false);
  assert.equal(hasAnalyticsConsent(rejected), false);

  const customOn = buildConsentRecord('customized', true);
  assert.equal(customOn.categories.analytics, true);
  const customOff = buildConsentRecord('customized', false);
  assert.equal(customOff.categories.analytics, false);

  clearStoredConsent(storage);
  assert.equal(readStoredConsent(storage), null);
});

test('cookie consent rejects malformed, tampered, or outdated schema records', () => {
  const storage = createMemoryStorage();

  storage.setItem(COOKIE_CONSENT_STORAGE_KEY, '{not-json');
  assert.equal(readStoredConsent(storage), null);

  // Outdated schema version forces re-consent
  storage.setItem(
    COOKIE_CONSENT_STORAGE_KEY,
    JSON.stringify({
      version: COOKIE_CONSENT_SCHEMA_VERSION + 99,
      policyVersion: LEGAL_VERSIONS.cookie,
      status: 'accepted_all',
      categories: { necessary: true, analytics: true },
      updatedAt: '2026-12-11T10:00:00.000Z',
    })
  );
  assert.equal(readStoredConsent(storage), null);

  // Missing necessary: true is invalid
  assert.equal(
    isValidConsentRecord({
      version: COOKIE_CONSENT_SCHEMA_VERSION,
      policyVersion: LEGAL_VERSIONS.cookie,
      status: 'accepted_all',
      categories: { necessary: false, analytics: true },
      updatedAt: '2026-12-11T10:00:00.000Z',
    }),
    false
  );

  // Invalid decision status
  assert.equal(
    isValidConsentRecord({
      version: COOKIE_CONSENT_SCHEMA_VERSION,
      policyVersion: LEGAL_VERSIONS.cookie,
      status: 'implicit',
      categories: { necessary: true, analytics: true },
      updatedAt: '2026-12-11T10:00:00.000Z',
    }),
    false
  );
});

// ============================================================================
// 2. Strict GA4 Consent Gating
// ============================================================================
test('analytics service stays disabled until explicit consent and disables cleanly on withdrawal', () => {
  __resetAnalyticsStateForTests();
  assert.equal(isAnalyticsEnabled(), false);

  // Calling initAnalytics or trackPageView without consent must remain disabled
  initAnalytics();
  assert.equal(isAnalyticsEnabled(), false);
  trackPageView('/shop', 'Shop');
  assert.equal(isAnalyticsEnabled(), false);

  // Grant consent -> enabled
  syncAnalyticsConsent(true);
  assert.equal(isAnalyticsEnabled(), true);

  // Withdraw consent -> disabled
  syncAnalyticsConsent(false);
  assert.equal(isAnalyticsEnabled(), false);

  disableAnalytics();
  assert.equal(isAnalyticsEnabled(), false);
});

// ============================================================================
// 3. Checkout Legal Consent & Custom Photo-Rights Enforcement
// ============================================================================
test('cartHasCustomPhotoItems detects custom frames accurately', () => {
  assert.equal(cartHasCustomPhotoItems([{ isCustomFrame: false }]), false);
  assert.equal(cartHasCustomPhotoItems([{ isCustomFrame: true }]), true);
  assert.equal(cartHasCustomPhotoItems([{ customArtworkId: 'art-123' }]), true);
  assert.equal(cartHasCustomPhotoItems([{ customThumbnailUrl: 'data:image/jpeg;base64,abc' }]), true);
});

test('validateCheckoutLegalConsent blocks unchecked agreements and requires photo rights for custom orders', () => {
  // Standard order without terms -> blocked
  const standardBlocked = validateCheckoutLegalConsent({
    termsAccepted: false,
    photoRightsConfirmed: false,
    hasCustomPhotoItems: false,
  });
  assert.equal(standardBlocked.valid, false);
  assert.ok(standardBlocked.termsError);
  assert.equal(standardBlocked.photoRightsError, null);

  // Standard order with terms -> valid (photoRights not required)
  const standardValid = validateCheckoutLegalConsent({
    termsAccepted: true,
    photoRightsConfirmed: false,
    hasCustomPhotoItems: false,
  });
  assert.equal(standardValid.valid, true);
  assert.equal(standardValid.summaryError, null);

  // Custom photo order with terms checked but photo rights unchecked -> blocked
  const customBlocked = validateCheckoutLegalConsent({
    termsAccepted: true,
    photoRightsConfirmed: false,
    hasCustomPhotoItems: true,
  });
  assert.equal(customBlocked.valid, false);
  assert.equal(customBlocked.termsError, null);
  assert.ok(customBlocked.photoRightsError);

  // Custom photo order with both checked -> valid
  const customValid = validateCheckoutLegalConsent({
    termsAccepted: true,
    photoRightsConfirmed: true,
    hasCustomPhotoItems: true,
  });
  assert.equal(customValid.valid, true);
  assert.equal(customValid.summaryError, null);

  const payload = buildOrderLegalConsent({
    termsAccepted: true,
    photoRightsConfirmed: true,
    now: new Date('2026-12-11T12:00:00.000Z'),
  });
  assert.equal(payload.termsVersion, LEGAL_VERSIONS.terms);
  assert.equal(payload.privacyVersion, LEGAL_VERSIONS.privacy);
  assert.equal(payload.acceptedAt, '2026-12-11T12:00:00.000Z');
  assert.equal(payload.photoRightsConfirmed, true);
});

// ============================================================================
// 4. Image Binary Magic-Byte Validation
// ============================================================================
test('detectImageMimeFromMagicBytes accepts valid JPEG/PNG/WebP/HEIC/HEIF and rejects spoofed files', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(detectImageMimeFromMagicBytes(jpeg), 'image/jpeg');

  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.equal(detectImageMimeFromMagicBytes(png), 'image/png');

  const webp = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
  ]);
  assert.equal(detectImageMimeFromMagicBytes(webp), 'image/webp');

  const heic = new Uint8Array([
    0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63,
  ]);
  assert.equal(detectImageMimeFromMagicBytes(heic), 'image/heic');

  const heif = new Uint8Array([
    0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x69, 0x66, 0x31,
  ]);
  assert.equal(detectImageMimeFromMagicBytes(heif), 'image/heif');

  // Reject SVG / HTML / JS / PDF / short buffers
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  assert.equal(detectImageMimeFromMagicBytes(svg), null);

  const html = new TextEncoder().encode('<!DOCTYPE html><html><body>x</body></html>');
  assert.equal(detectImageMimeFromMagicBytes(html), null);

  const pdf = new TextEncoder().encode('%PDF-1.7\n1 0 obj');
  assert.equal(detectImageMimeFromMagicBytes(pdf), null);

  assert.equal(detectImageMimeFromMagicBytes(new Uint8Array([0xff, 0xd8])), null);
});

// ============================================================================
// 5. Bilingual Legal Policies Completeness & Truthfulness
// ============================================================================
test('all 4 legal documents have complete bilingual EN & BN content with matching section IDs and truthful Bangladesh disclosures', () => {
  const docs = [PRIVACY_POLICY_DOC, TERMS_CONDITIONS_DOC, SHIPPING_RETURNS_DOC, COOKIE_POLICY_DOC];

  for (const doc of docs) {
    assert.ok(doc.en.title.length > 5, `${doc.slug} EN title missing`);
    assert.ok(doc.bn.title.length > 5, `${doc.slug} BN title missing`);
    assert.ok(doc.en.summaryPoints.length >= 3, `${doc.slug} EN summaryPoints insufficient`);
    assert.ok(doc.bn.summaryPoints.length >= 3, `${doc.slug} BN summaryPoints insufficient`);
    assert.equal(
      doc.en.sections.length,
      doc.bn.sections.length,
      `${doc.slug} EN and BN section counts must match`
    );

    const enIds = doc.en.sections.map((s) => s.id);
    const bnIds = doc.bn.sections.map((s) => s.id);
    assert.deepEqual(enIds, bnIds, `${doc.slug} EN and BN section IDs must match`);

    const combinedText = JSON.stringify(doc);
    // Must never falsely claim GDPR / CCPA / EU applicability or fake DBID/TIN numbers
    assert.equal(/\bGDPR\b|\bCCPA\b/i.test(combinedText), false, `${doc.slug} must not blindly claim GDPR/CCPA`);
    assert.equal(/Meta Pixel|Facebook Pixel|Hotjar|Google Tag Manager/i.test(combinedText) && doc.slug !== 'cookie-policy', false);
    // Contact email must use sawah.life@gmail.com and never reference deprecated inquiries@ email
    assert.ok(combinedText.includes('sawah.life@gmail.com'), `${doc.slug} must reference sawah.life@gmail.com`);
    assert.equal(/inquiries@/i.test(combinedText), false, `${doc.slug} must not reference deprecated inquiries@ email`);
  }

  assert.equal(LEGAL_CONTACT.email, 'sawah.life@gmail.com');
  assert.equal(LEGAL_CONTACT.phone, '01643945890');

  // Privacy policy specifically guarantees photo ownership & zero AI/marketing use
  const privacyText = JSON.stringify(PRIVACY_POLICY_DOC.en);
  assert.match(privacyText, /full ownership/i);
  assert.match(privacyText, /never.*AI|artificial intelligence/i);
  assert.match(privacyText, /EXIF/i);

  // Shipping & Returns reflects live Dhaka pricing (৳70, ৳5,000, 3 days)
  const shippingText = JSON.stringify(SHIPPING_RETURNS_DOC.en);
  assert.match(shippingText, /৳70/);
  assert.match(shippingText, /৳5,000/);
  assert.match(shippingText, /3 calendar days|3 days/i);
  assert.match(shippingText, /Dhaka/i);
});

// ============================================================================
// 6. Routing, Edge SEO, Sitemap, Startup Gating & Backend Hardening Contracts
// ============================================================================
test('application startup, routing, Edge SEO, sitemap, and security headers are properly configured', () => {
  const mainTsx = readProjectFile('src/main.tsx');
  assert.equal(/initAnalytics\s*\(/.test(mainTsx), false, 'src/main.tsx must NOT unconditionally initialize GA4');

  const appTsx = readProjectFile('src/App.tsx');
  for (const route of ['/privacy-policy', '/terms-and-conditions', '/shipping-and-returns', '/cookie-policy']) {
    assert.ok(appTsx.includes(route), `src/App.tsx missing route ${route}`);
  }
  assert.ok(appTsx.includes('CookieConsentProvider'), 'src/App.tsx must mount CookieConsentProvider');
  assert.ok(appTsx.includes('CookieConsentManager'), 'src/App.tsx must mount CookieConsentManager');

  const edgeSeo = readProjectFile('functions/_seo-edge.ts');
  for (const route of ['/privacy-policy', '/terms-and-conditions', '/shipping-and-returns', '/cookie-policy']) {
    assert.ok(edgeSeo.includes(`'${route}'`), `functions/_seo-edge.ts missing ${route}`);
  }

  const sitemap = readProjectFile('public/sitemap.xml');
  for (const route of ['/privacy-policy', '/terms-and-conditions', '/shipping-and-returns', '/cookie-policy']) {
    assert.ok(sitemap.includes(route), `public/sitemap.xml missing ${route}`);
  }

  const headers = readProjectFile('public/_headers');
  assert.ok(headers.includes('X-Content-Type-Options: nosniff'));
  assert.ok(headers.includes('Referrer-Policy: strict-origin-when-cross-origin'));
});

test('backend edge functions and migration enforce legal consent, photo security, and safe retention cleanup', () => {
  const orderOps = readProjectFile('supabase/functions/order-operations/index.ts');
  assert.ok(orderOps.includes('LEGAL_CONSENT_REQUIRED'), 'order-operations must enforce legal consent');
  assert.ok(
    orderOps.includes('PHOTO_RIGHTS_CONFIRMATION_REQUIRED'),
    'order-operations must enforce photo-rights confirmation on custom orders'
  );
  assert.ok(orderOps.includes('terms_accepted_at'), 'order-operations must stamp server-side consent timestamp');
  assert.ok(orderOps.includes('getCorsHeaders'), 'order-operations must use restricted CORS helper');

  const artworkFn = readProjectFile('supabase/functions/artwork-storage/index.ts');
  assert.ok(artworkFn.includes('HeadObjectCommand'), 'artwork-storage must inspect real B2 object metadata');
  assert.ok(artworkFn.includes('GetObjectCommand'), 'artwork-storage must inspect binary magic bytes');
  assert.ok(artworkFn.includes('getActiveGuestSession'), 'artwork-storage must reject expired guest upload sessions');
  assert.ok(
    artworkFn.includes('action === "delete-artwork"') || artworkFn.includes("action === 'delete-artwork'"),
    'artwork-storage must support safe customer/admin deletion'
  );
  assert.ok(artworkFn.includes('ResponseContentDisposition'), 'artwork-storage download URLs must force safe attachment download');

  const cleanupFn = readProjectFile('supabase/functions/artwork-retention-cleanup/index.ts');
  assert.ok(cleanupFn.includes('ACTIVE_ORDER_STATUSES'), 'cleanup must protect artworks linked to active orders');
  assert.ok(cleanupFn.includes('custom_thumbnail_url'), 'cleanup must purge custom thumbnails in order_items alongside B2 deletion');
  assert.ok(cleanupFn.includes('guest_upload_sessions'), 'cleanup must prune expired guest upload sessions');

  const migration = readProjectFile('supabase/migrations/20261211000000_legal_consent_and_artwork_security.sql');
  assert.ok(migration.includes('terms_accepted'));
  assert.ok(migration.includes('photo_rights_confirmed'));
  assert.ok(migration.includes('current_user_is_admin()'));

  // Auth sign-out PII hygiene
  const customerAuth = readProjectFile('src/context/AuthContext.tsx');
  assert.ok(customerAuth.includes('clearStoredOrders'));
  assert.ok(customerAuth.includes('sawah_upload_session_token'));

  const adminAuth = readProjectFile('admin-dashboard/src/lib/AuthContext.tsx');
  assert.ok(adminAuth.includes('sawah_admin_orders'));
});
