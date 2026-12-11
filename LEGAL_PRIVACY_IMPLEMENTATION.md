# SAWAH — Legal, Privacy, Cookie Consent & Customer Data Protection Implementation

**Date:** December 11, 2026  
**Repository:** `SAWAH` (`https://sawah.farazkh.dev`)  
**Scope:** Complete legal disclosure layer (English + Bangla), opt-in cookie consent & GA4 gating, checkout agreement & photo-rights confirmation, and end-to-end customer data & photograph security hardening.

---

## 1. Executive Summary

SAWAH is an online custom picture-framing studio operating in Dhaka, Bangladesh. Because customers upload personal photographs and submit delivery addresses and phone numbers, the storefront, checkout flow, Supabase Edge Functions, database schema, and client storage layer were audited first (see `LEGAL_PRIVACY_AUDIT.md`) and then upgraded without altering the existing visual identity, pricing, catalog, or order architecture.

All changes preserve existing storefront and admin dashboard functionality, introduce **zero new npm dependencies**, and pass **288 / 288 automated unit and contract tests**, full TypeScript checks (storefront + `admin-dashboard`), production Vite builds, and live desktop + mobile Chromium verification.

---

## 2. Bangladesh Legal Framework Alignment

Policy disclosures were researched and drafted specifically for an e-commerce business operating in **Dhaka, Bangladesh**, without importing irrelevant GDPR/CCPA boilerplate or fabricating corporate registration numbers:

- **Consumers' Right Protection Act, 2009** (Act No. 26 of 2009) & **DNCRP**: Transparent pricing in BDT (`৳`), truthful product descriptions, and defective/incorrect order replacement guarantees.
- **Digital Commerce Operation Guidelines, 2021** (Ministry of Commerce): Intra-city Dhaka delivery timelines (3–5 calendar days), clear shipping fees (`৳70` standard, `৳0` on orders ≥ `৳5,000`), transparent custom-made cancellation/replacement rules, 7–10 working day refund fallback when replacement is unavailable, and bilingual English + Bangla policy presentation (aligned with DBID readiness).
- **Personal Data Protection Ordinance, 2025** & **Personal Data Protection Act, 2026**: Free, specific, informed, and revocable consent for optional analytics; clear purpose limitation; retention schedules; and practical customer rights (access, correction, deletion/erasure, and consent withdrawal).
- **Contract Act, 1872**, **Sale of Goods Act, 1930**, **ICT Act, 2006**, and **Cyber Security Ordinance, 2025**: Electronic contract formation at checkout, photo-rights warranty, and responsible handling of customer records.

---

## 3. Bilingual Legal Pages & Navigation Integration

Four complete, plain-language legal pages were created in **English and natural formal Bangla (`বাংলা`)** with a persistent `English | বাংলা` language switcher (`sawah_legal_lang`), sticky desktop table of contents, collapsible mobile TOC, effective/updated date and version metadata (`2026-12-11-v1`), and `Noto Sans Bengali` typography shaping (`src/index.css` + `index.html`):

| Route | Component | Highlights |
| --- | --- | --- |
| `/privacy-policy` | `src/pages/PrivacyPolicyPage.tsx` | Full data inventory, dedicated Customer Photograph Ownership & Print-Only License section, explicit zero-AI / zero-marketing / zero-portfolio commitment, EXIF stripping disclosure, retention schedule, Bangladesh rights & grievance contact. |
| `/terms-and-conditions` | `src/pages/TermsConditionsPage.tsx` | Custom-printed vs. curated frame terms, photo-rights warranty & prohibited content, responsibility matrix (SAWAH print/frame quality vs. customer upload resolution/crop), pricing & COD terms, Bangladesh governing law & DNCRP. |
| `/shipping-and-returns` | `src/pages/ShippingReturnsPage.tsx` | Dhaka-only delivery (`৳70` standard, free ≥ `৳5,000`), 3–5 calendar day timeline, COD, 3-day full replacement guarantee for damaged frames or printing errors, custom-made non-returnable policy, and 7–10 working day refund fallback. |
| `/cookie-policy` | `src/pages/CookiePolicyPage.tsx` | Exact discovered browser storage & cookie inventory only (Supabase Auth, cart, theme, consent, session upload token, IndexedDB preview, optional GA4). No fabricated marketing/ad trackers. Includes a direct **Manage Cookie Preferences** CTA. |

### Routing, Footer, Edge SEO & Sitemap
- **Lazy-loaded SPA routes**: Registered in `src/App.tsx`.
- **Footer legal strip**: Added to `src/components/layout/Footer.tsx` (`Privacy Policy`, `Terms & Conditions`, `Shipping & Returns`, `Cookie Policy`, `Contact`) plus a permanent **`Cookie Preferences`** button (`data-testid="footer-cookie-preferences"`). Primary header navigation remains uncluttered.
- **Cloudflare Pages Edge SEO**: Added all 4 routes to `STATIC_ROUTE_TABLE` in `functions/_seo-edge.ts` so direct loads and refreshes return HTTP `200` with accurate `<title>`, meta description, canonical URL, and sitemap inclusion.
- **Static sitemap**: Updated `public/sitemap.xml` (104 canonical URLs total).

---

## 4. Cookie Consent System & Strict GA4 Gating

Implemented a real, non-dark-pattern consent system:

- **Versioned consent store (`src/utils/cookie-consent.ts`)**: Persists structured consent (`version`, `policyVersion`, `status`, `categories: { necessary: true, analytics: boolean }`, `updatedAt`) in `localStorage` under `sawah_cookie_consent`. Rejects malformed, tampered, or outdated schema records and re-prompts cleanly.
- **Strict GA4 gating (`src/services/analytics.ts`, `src/main.tsx`, `src/App.tsx`)**:
  - Removed unconditional `initAnalytics()` from `src/main.tsx`.
  - `gtag.js` is **never injected** and `trackPageView` is a **strict no-op** until explicit `analytics: true` consent is granted.
  - On rejection or withdrawal, sets `window['ga-disable-' + measurementId] = true`, updates gtag consent mode to `denied`, and expires accessible `_ga`, `_ga_*`, `_gid`, and `_gat` cookies.
- **Accessible Consent UI (`src/components/privacy/CookieConsentManager.tsx`, `src/context/CookieConsentContext.tsx`)**:
  - Bottom banner presents **`Reject Optional`** and **`Accept All`** with identical visual prominence, alongside **`Manage Preferences`** and direct links to `/cookie-policy` and `/privacy-policy`.
  - Preferences modal displays `Strictly Necessary` (always on) and an interactive `Analytics (Google Analytics 4)` switch, supports `Escape` dismissal, keyboard accessibility, and Light + Dark theme parity.
  - Re-openable at any time via the permanent footer `Cookie Preferences` trigger or the `/cookie-policy` button.

---

## 5. Checkout Legal Consent & Server-Side Enforcement

- **Frontend (`src/pages/CheckoutPage.tsx`, `src/utils/legal-consent.ts`, `src/services/order-service.ts`, `src/types/index.ts`)**:
  - Added Section **05 — Order Agreement** directly above the submit button.
  - Checkbox 1 (always required, unchecked by default): Agreement to SAWAH's Terms & Conditions and acknowledgement of Privacy Policy and Shipping & Returns Policy.
  - Checkbox 2 (conditionally required whenever the cart contains custom photo items, unchecked by default): Confirmation that the customer owns or holds permission to print the uploaded photograph(s) and that they do not infringe third-party rights or violate Bangladesh law.
  - Blocks checkout client-side with clear accessible inline error messages if unchecked.
- **Backend (`supabase/functions/order-operations/index.ts`)**:
  - Independently enforces `LEGAL_CONSENT_REQUIRED` (HTTP 400) for all customer orders and `PHOTO_RIGHTS_CONFIRMATION_REQUIRED` (HTTP 400) whenever custom photo items are present.
  - Stamps authoritative server-side UTC `terms_accepted_at` alongside `terms_accepted`, `terms_version`, `privacy_version`, and `photo_rights_confirmed`.
- **Database Migration (`supabase/migrations/20261211000000_legal_consent_and_artwork_security.sql`)**:
  - Additive columns on `public.orders` and updated `public.create_order_atomic` RPC (`SECURITY DEFINER`, `service_role`-only EXECUTE).

---

## 6. Customer Data & Photograph Security Hardening

Directly remediated audit findings from `LEGAL_PRIVACY_AUDIT.md`:

1. **Client-side EXIF/GPS Metadata Stripping (`src/utils/image-privacy.ts`, `src/services/artwork-storage.ts`)**:
   - Re-encodes uploaded JPEG/PNG/WebP photographs through an HTML canvas at full print resolution (capped at 6000 px max edge, 0.95 JPEG quality) before uploading to Backblaze B2, removing embedded GPS coordinates, camera serials, and EXIF headers.
2. **Real Binary Magic-Byte & Size Verification (`supabase/functions/artwork-storage/index.ts`)**:
   - Requires `fileSizeBytes <= 25 MB` on presigned PUT creation and binds `ContentLength` in the S3/B2 signature.
   - On `confirm-upload`, performs a real Backblaze B2 `HeadObjectCommand` (size verification) and `GetObjectCommand` (`Range: bytes=0-511`) magic-byte inspection for JPEG, PNG, WebP, HEIC, and HEIF. Spoofed or oversized uploads (e.g., SVG/HTML/JS renamed to `.jpg`) are immediately deleted from B2 and marked failed.
3. **Authenticated Token & Guest Ownership Binding (`src/services/artwork-storage.ts`, `supabase/functions/order-operations/index.ts`)**:
   - Storefront uploads now attach the signed-in customer's Supabase access token so `artwork_assets.user_id` is populated immediately.
   - When a signed-in customer completes an order containing a pre-login guest upload, `order-operations` binds `artwork_assets.user_id` to `requestingUser.id` and updates retention to 45 days.
   - `artwork-storage` enforces `getActiveGuestSession` (rejecting expired guest upload sessions) on `confirm-upload` and `create-download-url`.
4. **Tiered Retention & Active-Order-Safe Automatic Deletion (`supabase/functions/artwork-retention-cleanup/index.ts`, `supabase/functions/artwork-storage/index.ts`)**:
   - Unverified/abandoned uploads expire in **24 hours**; confirmed order uploads default to **45 days** (`ARTWORK_RETENTION_POLICY`) and are protected while an order is active (`pending`, `confirmed`, `printing`, `packed`, `out_for_delivery`) or within **30 days** of delivery.
   - Permanent cleanup deletes all B2 object versions, **purges `order_items.custom_thumbnail_url`** in Postgres so no residual image copies remain, purges expired `guest_upload_sessions`, and records `deleted_by` + `deletion_reason` audit fields.
   - Added a dedicated owner/admin `delete-artwork` action in `artwork-storage` (blocks deletion during active fulfillment or the 3-day replacement window) and HTTP `410` handling for deleted assets.
   - Presigned download URLs enforce safe `ResponseContentDisposition: attachment` filenames.
5. **CORS Hardening & Baseline HTTP Security Headers**:
   - Replaced wildcard `Access-Control-Allow-Origin: *` across `order-operations`, `artwork-storage`, and `artwork-retention-cleanup` with an origin-allowlist helper (`getCorsHeaders` + `Vary: Origin` + `Cache-Control: no-store`), configurable via `ALLOWED_ORIGINS`.
   - Added baseline `/*` headers in `public/_headers` (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`).
6. **Sign-Out PII Hygiene & Migration Bugfix**:
   - Customer sign-out (`src/context/AuthContext.tsx`) clears cached local order history (`clearStoredOrders()`) and `sawah_upload_session_token` from `sessionStorage`.
   - Admin sign-out (`admin-dashboard/src/lib/AuthContext.tsx`) clears cached `sawah_admin_orders` from `localStorage`.
   - Fixed the `public.is_admin()` → `public.current_user_is_admin()` reference in `sync_collection_products` inside `supabase/migrations/20261211000000_legal_consent_and_artwork_security.sql`.

---

## 7. Verification Summary

- **Unit & Contract Tests (`npx --yes tsx --test tests/*.test.ts`)**: **288 / 288 passing** across 68 suites, including new suite `tests/legal-privacy-consent-and-security.test.ts` covering cookie consent validation, GA4 gating/withdrawal, checkout consent & photo-rights validation, binary magic-byte detection, bilingual completeness/truthfulness, routing/SEO/sitemap, and backend edge-function hardening.
- **TypeScript & Build**: Storefront (`npm run lint` + `vite build`) and Admin Dashboard (`npm --prefix admin-dashboard run lint`) pass with **0 errors**.
- **Live Headless Chromium QA (`1440×900` desktop & `390×844` mobile)**:
  - Verified cookie banner displays cleanly with equal-weight `Reject Optional` and `Accept All` buttons and zero `googletagmanager.com` scripts loaded before opt-in.
  - Verified consent persistence across reloads, footer `Cookie Preferences` modal open/save/withdrawal, and crisp Light + Dark mode toggle contrast.
  - Verified direct navigation to all 4 legal routes (`/privacy-policy`, `/terms-and-conditions`, `/shipping-and-returns`, `/cookie-policy`), `English | বাংলা` switching with properly shaped `Noto Sans Bengali` typography, zero horizontal overflow, and zero browser console errors.
  - Verified `/checkout` renders unchecked Terms & Photo-Rights checkboxes for custom photo orders.
