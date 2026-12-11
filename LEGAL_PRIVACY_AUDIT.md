# SAWAH — Legal, Privacy, Cookie Consent & Customer Data Protection Audit

**Audit Date:** December 11, 2026  
**Repository:** `https://github.com/farazkayan/SAWAH`  
**Live Storefront Domain:** `https://sawah.farazkh.dev`  
**Admin Dashboard Origin:** `https://admin.sawah.farazkh.dev` (and `https://adminsawah.pages.dev`)  
**Media CDN Worker:** `https://media.sawah.farazkh.dev`  
**Scope:** Complete recursive code, database schema, Supabase Edge Function, Cloudflare Pages/Worker, Admin Dashboard, cookie/storage, and data-flow audit performed prior to any file modifications.

---

## 1. Application Architecture

SAWAH is an online ecommerce storefront and internal administration suite serving Dhaka, Bangladesh. Customers purchase curated A4 framed art prints or upload personal photographs to order custom A4 picture frames (Matte Black or Studio White, Portrait or Landscape, 2mm shatterproof acrylic front protection, complimentary glossy photo print).

### 1.1 Public Website Routes (`src/App.tsx` & `functions/_seo-edge.ts`)
- `/` — Home page
- `/shop` — Filterable product catalog
- `/collections`, `/collections/:slug` — Curated collection index and detail pages
- `/products/:slug` — Individual framed print detail pages
- `/custom-frame` — Interactive Custom Frame Studio (photo upload, live crop/pan/zoom/orientation/finish preview)
- `/framing-guide`, `/guides`, `/guides/:slug` — Editorial guides
- `/delivery`, `/faq`, `/about`, `/contact` — Informational and customer support pages
- `/checkout`, `/order-confirmation/:id`, `/account`, `/account/orders/:id` — Transactional and private customer account routes (marked `noindex`)
- **Missing Public Legal Routes:** `/privacy-policy`, `/terms-and-conditions`, `/shipping-and-returns`, and `/cookie-policy` do not exist yet in `src/App.tsx`, `functions/_seo-edge.ts`, `public/sitemap.xml`, or `Footer.tsx`.

### 1.2 Core Ordering, Upload & Fulfillment Architecture
- **Frontend SPA:** React 19 + Vite + TypeScript + Tailwind CSS v4 deployed to Cloudflare Pages with an edge SEO middleware (`functions/_middleware.ts` & `functions/_seo-edge.ts`).
- **Authentication:** Supabase Auth (Email/Password with mandatory email verification via Brevo SMTP `no-reply@auth.sawah.farazkh.dev`, plus Google OAuth). Checkout requires an authenticated, email-verified customer account (`CheckoutPage.tsx` & `order-operations`).
- **Product Catalogue:** Read from Supabase PostgreSQL (`products`, `collections`, `product_images`), falling back to bundled static data (`src/data/products.ts`). Public product media is served read-only from Backblaze B2 bucket `sawah-product-media` via the Cloudflare Worker `workers/sawah-media` (`https://media.sawah.farazkh.dev`).
- **Custom Photo Upload Flow (`CustomFramePage.tsx` → `src/services/artwork-storage.ts` → `supabase/functions/artwork-storage`):**
  1. Customer selects a local image (`JPG`, `PNG`, `WebP`, `HEIC`, `HEIF`; up to 25 MB).
  2. Browser renders a preview and saves the original/preview blob locally in IndexedDB (`sawah_custom_studio` / `artworks`).
  3. Frontend requests a 1-hour guest upload session token (`request-upload-authorization`) stored in `sessionStorage` (`sawah_upload_session_token`), requests a presigned Backblaze B2 PUT URL (`create-upload-url`), uploads directly to the private Backblaze B2 bucket `sawah-customer-artworks`, and calls `confirm-upload`.
  4. A compressed JPEG thumbnail data URL is also attached to the cart item (`customThumbnailUrl`) and persisted in PostgreSQL (`order_items.custom_thumbnail_url`).
- **Pricing, Delivery & Payment (Verified Actual Implementation):**
  - First frame: **৳499**; each additional frame in the same order: **৳400** (৳99 savings per additional frame). Custom photo printing & mounting included at no extra cost (`src/utils/pricing.ts`, `supabase/functions/order-operations/index.ts`).
  - **Delivery Zone & Rates Discrepancy:** `BRAND_GUIDE.md` mentions Dhaka standard ৳120 / express ৳250 and outside-Dhaka options. However, the **actual live checkout and pricing code** locks checkout to **Dhaka only**, **Standard delivery (৳70)**, **Cash on Delivery**, with **complimentary (৳0) Dhaka standard delivery on orders of ৳5,000 or more** (`FREE_DELIVERY_THRESHOLD = 5000`), and **3–5 calendar day** estimated delivery.
  - **Payment:** Cash on Delivery (COD) only. No online card/bKash/Nagad/SSLCommerz payment gateway is integrated.
- **Order Submission:** Authenticated user submits checkout form → `src/services/order-service.ts` calls Edge Function `order-operations` (`action: 'create-order'`) → Edge Function validates pricing server-side, verifies artwork ownership/UUIDs, and calls PostgreSQL RPC `create_order_atomic` (service-role only) to write `orders`, `order_items`, `order_events`, and `customer_addresses`.
- **Contact Form (`/src/pages/ContactPage.tsx`):** Currently client-side only (`setSubmitted(true)`); it does **not** transmit data to any backend endpoint, email service, or database.
- **Admin Dashboard (`admin-dashboard/`):** Separate React SPA authenticated via Supabase Auth + server-enforced `admin_users` RLS check. Admins view orders, update statuses via `order-operations`, download customer artwork via short-lived (15-minute) presigned B2 GET URLs from `artwork-storage`, manage catalog products/images (`product-media-storage`), and optionally sync approved public catalog items to Google Merchant Center (`google-merchant-sync` — zero customer data involved).

---

## 2. Customer Data Inventory

| Data Category | Where Collected | Where Transmitted | Receiving Service(s) | Where Stored | Who Can Access | Current Retention | Shared With Third Parties? |
|---|---|---|---|---|---|---|---|
| **Customer Full Name** | Sign-up modal (`AuthModal.tsx`), Checkout (`CheckoutPage.tsx`), Account profile (`AccountPage.tsx`) | HTTPS to Supabase Auth, PostgREST, `order-operations` | Supabase (PostgreSQL + Auth) | `auth.users`, `customer_profiles`, `customer_addresses`, `orders`, client `localStorage` (`sawah_confirmed_orders`), admin `localStorage` (`sawah_admin_orders`) | Customer (own records via RLS), authorized SAWAH admins (`admin_users`), courier/rider for delivery | Indefinite in DB; browser `localStorage` until cleared | Delivery coordination personnel (Dhaka courier/rider) |
| **Email Address** | Sign-up/Sign-in (`AuthModal.tsx`), Google OAuth | HTTPS to Supabase Auth; transactional verification emails via Brevo SMTP | Supabase Auth, Brevo SMTP (`no-reply@auth.sawah.farazkh.dev`), Google (if Google OAuth used) | `auth.users`, `customer_profiles`, `orders.customer_email` | Customer (own records), authorized SAWAH admins | Indefinite while account/order record exists | Brevo (email delivery processor); Google (only if customer chooses Google Sign-In) |
| **Telephone Number (BD Mobile)** | Sign-up, Checkout, Account saved addresses | HTTPS to Supabase Auth, PostgREST, `order-operations` | Supabase PostgreSQL | `customer_profiles`, `customer_addresses`, `orders.shipping_phone`, client/admin `localStorage` caches | Customer (own records), authorized SAWAH admins, delivery courier | Indefinite in DB; browser `localStorage` until cleared | Delivery courier/rider for Dhaka coordination |
| **Delivery Address & Area (Dhaka)** | Checkout (`CheckoutPage.tsx`), Account addresses (`AccountPage.tsx`) | HTTPS to Supabase PostgREST & `order-operations` | Supabase PostgreSQL | `customer_addresses`, `orders` (`shipping_address_line`, `shipping_area`, `shipping_city`, `shipping_city_zone`), client/admin `localStorage` | Customer (own records), authorized SAWAH admins, delivery courier | Indefinite in DB; browser `localStorage` until cleared | Delivery courier/rider in Dhaka |
| **Order Details & Special Notes** | Cart (`CartContext.tsx`), Checkout (`CheckoutPage.tsx`) | HTTPS to `order-operations` | Supabase PostgreSQL | `orders`, `order_items`, `order_events`, client `localStorage` (`sawah_cart_items`, `sawah_confirmed_orders`) | Customer (own orders), authorized SAWAH admins | Indefinite (business & tax/accounting records) | None (except delivery label details to courier) |
| **Personal Photographs (Originals & Previews)** | Custom Frame Studio (`CustomFramePage.tsx`) | Direct HTTPS PUT to Backblaze B2 (`sawah-customer-artworks`); metadata & base64 thumbnail to Supabase | Backblaze B2 (private bucket), Supabase PostgreSQL (`artwork_assets`, `order_items.custom_thumbnail_url`) | Browser IndexedDB (`sawah_custom_studio`), Backblaze B2 private bucket, PostgreSQL (`artwork_assets` metadata + `order_items.custom_thumbnail_url` data URL) | Authorized SAWAH admins (via 15-min signed URLs); uploader (via owner/session check) | Currently **1 year** default in `artwork_assets.retention_until`; base64 thumbnail in `order_items` is **never purged** | **NO AI transmission.** `@google/genai` is in `package.json` but has **zero imports or calls** anywhere in the codebase. Photos are NOT sent to AI providers or marketing services. |
| **Uploaded Image Metadata (EXIF/GPS/Device)** | Embedded inside customer photo files on upload | Uploaded unmodified to Backblaze B2 | Backblaze B2 | Inside stored file in B2 (`sawah-customer-artworks`) | Anyone with signed download URL (SAWAH admins / print fulfillment) | Same as photograph (currently 1 year) | None, but unnecessary sensitive GPS/camera EXIF is currently retained instead of stripped |
| **Browser & Technical Information / IP** | Automatically on HTTP/Edge/Analytics requests | Cloudflare Pages/Workers, Supabase, Google Analytics 4 (when configured) | Cloudflare, Supabase, Google Analytics 4 (`gtag.js`) | Cloudflare edge logs, Supabase logs, Google Analytics 4 | Infrastructure providers & SAWAH analytics operators | Provider-defined retention | Cloudflare (hosting/CDN), Supabase (backend), Google Analytics 4 (analytics — currently loaded without consent!) |
| **Analytics Identifiers (`_ga`, `_ga_*`)** | Automatically if `VITE_GA4_MEASUREMENT_ID` is set | HTTPS to `www.googletagmanager.com` / Google Analytics | Google Analytics 4 | First-party cookies (`_ga`, `_ga_<container-id>`) | Google LLC / SAWAH GA4 property | Up to 2 years (GA4 default) | Google Analytics 4 |
| **Cookies & Browser Storage** | Storefront & Admin Dashboard | Local browser storage only (except Supabase auth JWT sent in Authorization header) | Browser + Supabase Auth | `localStorage`, `sessionStorage`, `IndexedDB`, GA4 cookies (if enabled) | Same-origin browser scripts | Session or persistent until cleared | None directly (except GA4 cookies) |
| **Contact Form Messages** | `/contact` (`ContactPage.tsx`) | **Not transmitted anywhere** (client-side state only) | None | Not persisted | None | Ephemeral (lost on reload) | None (customers contacting via WhatsApp/email communicate directly with SAWAH via those services) |

---

## 3. Data-Flow Diagram

```text
[Customer Browser (sawah.farazkh.dev)]
  │
  ├── (1) Static Assets & Edge SEO ──────────► [Cloudflare Pages (_middleware.ts)]
  ├── (2) Public Catalog Photos ─────────────► [Cloudflare Worker (media.sawah.farazkh.dev)] ──► [Backblaze B2: sawah-product-media (read-only)]
  ├── (3) Analytics (CURRENTLY UNGATED!) ────► [Google Analytics 4 (gtag.js)] (if VITE_GA4_MEASUREMENT_ID set)
  ├── (4) Auth (Email/Pass or Google OAuth) ─► [Supabase Auth] ──► [Brevo SMTP (verification emails)] / [Google OAuth]
  ├── (5) Custom Photo Upload:
  │     ├─ Local preview blob ───────────────► [Browser IndexedDB: sawah_custom_studio]
  │     ├─ Upload session + presigned URL ───► [Supabase Edge: artwork-storage] ──► [Supabase DB: artwork_assets, guest_upload_sessions]
  │     └─ Direct binary upload ─────────────► [Backblaze B2: sawah-customer-artworks (private)]
  └── (6) Checkout & Order Submission ───────► [Supabase Edge: order-operations] ──► [Supabase DB: create_order_atomic -> orders, order_items, customer_addresses]
                                                                                              │
[Admin Browser (admin.sawah.farazkh.dev)]                                                     │
  ├── Admin Auth (RLS: admin_users) ─────────► [Supabase Auth + PostgreSQL] ◄─────────────────┘
  ├── Print File Download (15-min signed URL)► [Supabase Edge: artwork-storage] ──► [Backblaze B2: sawah-customer-artworks]
  └── Public Catalog Sync (NO customer data) ► [Supabase Edge: google-merchant-sync] ──► [Google Merchant Center API]

[Scheduled Cleanup]
  └── Retention Job (x-cleanup-secret) ──────► [Supabase Edge: artwork-retention-cleanup] ──► [Backblaze B2 + Supabase DB: artwork_assets]
```

---

## 4. Third-Party Service Inventory

| Service | Purpose | Customer Data Processed | Notes |
|---|---|---|---|
| **Supabase** | Primary PostgreSQL database, Authentication, Row Level Security, Edge Functions | Account credentials, customer profiles, addresses, orders, order items, artwork metadata & thumbnails | Core backend data processor |
| **Backblaze B2** | Cloud object storage (`sawah-customer-artworks` private bucket; `sawah-product-media` catalog bucket) | Personal customer photographs (private bucket only) | Accessed via presigned S3-compatible URLs generated server-side |
| **Cloudflare Pages & Workers** | Storefront & admin hosting, edge SEO middleware, read-only public product image proxy (`media.sawah.farazkh.dev`) | Standard HTTP request metadata (IP address, user-agent, requested path) | Product media worker is strictly read-only and hard-locked to `sawah-product-media` (cannot access customer photos) |
| **Brevo (SMTP)** | Transactional email delivery for Supabase Auth (verification & password reset links via `no-reply@auth.sawah.farazkh.dev`) | Customer email address | Referenced in `CheckoutPage.tsx` |
| **Google OAuth** | Optional customer sign-in via Google account | Customer email, Google display name & OAuth identifier | Triggered only when customer clicks "Continue with Google" |
| **Google Analytics 4** | Optional website traffic & page-view measurement (`VITE_GA4_MEASUREMENT_ID`) | Page views, anonymized/pseudonymous client ID, device/browser info, IP (truncated/not stored by GA4) | **Currently loads unconditionally without consent** — must be strictly gated |
| **Google Fonts** | Webfont delivery (`Instrument Serif`, `Manrope`) loaded from `fonts.googleapis.com` / `fonts.gstatic.com` in `index.html` | Standard HTTP request metadata (IP address, browser headers) | Loaded via `<link rel="stylesheet">` in `index.html` |
| **Google Merchant Center API** | Admin-controlled public product catalog feed (`google-merchant-sync`) | **None** — only published public catalog frames & product photos | Explicitly excludes customer data |
| **WhatsApp / Instagram / Facebook** | External links in footer and contact page (`wa.me`, `instagram.com`, `facebook.com`) | Only if customer voluntarily clicks through and messages SAWAH on those platforms | No embedded Meta Pixel or tracking SDKs on SAWAH website |
| **AI Providers (`@google/genai`)** | **NOT USED** | **None** | Listed in `package.json` (likely starter leftover) with zero imports/calls across the entire codebase |

---

## 5. Cookie & Browser Storage Inventory (Verified Evidence Only)

No Google Tag Manager, Meta Pixel, Hotjar, Microsoft Clarity, or advertising/retargeting scripts exist in the repository.

### 5.1 Cookies
| Name | Category | Provider | Purpose | Duration | Current Behavior |
|---|---|---|---|---|---|
| `_ga`, `_ga_<MEASUREMENT_ID>` | Analytics (Optional) | Google Analytics 4 (`gtag.js`) | Distinguishes unique visitors and measures aggregated site/page usage | Up to 2 years | **RISK:** Loaded unconditionally in `src/main.tsx` before user consent whenever `VITE_GA4_MEASUREMENT_ID` is configured |

*(Note: Supabase JS client uses `localStorage` rather than cookies for auth sessions in this SPA. No marketing/advertising cookies exist.)*

### 5.2 Strictly Necessary / Functional Browser Storage
| Mechanism | Key / Store | Purpose | Persistence |
|---|---|---|---|
| `localStorage` | `sb-<project-ref>-auth-token` | Supabase customer authentication session token | Persistent until sign-out or expiry |
| `localStorage` | `sawah_cart_items` | Preserves customer's shopping cart items between page reloads | Persistent until cart cleared |
| `localStorage` | `sawah_theme_preference` | Stores chosen Light/Dark display theme | Persistent |
| `localStorage` | `sawah_confirmed_orders` (and legacy `sawah_demo_orders`) | Client-side cache of recently placed orders for confirmation receipt display | **PRIVACY FINDING:** Stores PII (name, phone, address, thumbnails) and is not cleared on sign-out |
| `localStorage` | `sawah_guest_session_id` | Legacy guest identifier generated in `AuthContext.tsx` | Persistent |
| `sessionStorage` | `sawah_upload_session_token` | Short-lived (1-hour) token authorizing guest photo uploads in Custom Frame Studio | Cleared when browser tab closes |
| `IndexedDB` | `sawah_custom_studio` → `artworks` | Stores local image blobs/previews in-browser while configuring custom frames | Persistent in browser until cleared/removed |
| `localStorage` (New to implement) | `sawah_cookie_consent` | Stores user's versioned cookie consent choice (`necessary`, `analytics`, timestamp, version) | Persistent (strictly necessary to remember consent) |

---

## 6. Storage, Retention & Privacy Findings

1. **Excessive Customer Photo Retention (`artwork_assets.retention_until`):** Defaults to **1 year** (`now() + interval '1 year'`) even for abandoned unverified uploads or long-completed orders. Personal photographs should follow data minimization: short expiry (e.g., 24 hours) for abandoned/unverified uploads, and a defined post-fulfillment deletion window (e.g., 30 days after delivery or 45 days from upload, extended automatically while an order is still active/in replacement window).
2. **Unsafe Retention Cleanup (`artwork-retention-cleanup/index.ts`):** Deletes any asset with `retention_until <= now()` **without checking whether it belongs to an active/unfulfilled order** (`Pending`, `Confirmed`, `Processing`, `Shipped`, `Out for Delivery`) or an open 3-day replacement window.
3. **Orphaned Thumbnail Copies in PostgreSQL:** `order_items.custom_thumbnail_url` persists a base64 JPEG data URL of the customer's personal photo in PostgreSQL, and `artwork-retention-cleanup` never purges it when the corresponding B2 object is deleted.
4. **Unstripped Photo EXIF/GPS Metadata:** Customer photos uploaded via `CustomFramePage.tsx` are uploaded raw to Backblaze B2 without stripping embedded EXIF metadata (such as home GPS coordinates, device serial/model, and timestamps).
5. **Unauthenticated Upload Ownership Mismatch:** `src/services/artwork-storage.ts` sends `Authorization: Bearer ${supabaseKey}` (the anon key) instead of the signed-in user's JWT (`session.access_token`) when requesting upload URLs. Consequently, even logged-in customers have `artwork_assets.user_id = null`, breaking owner RLS linkage.

---

## 7. Security Findings (Classified by Severity)

| ID | Severity | Area | Finding | Risk & Recommended Fix |
|---|---|---|---|---|
| **SEC-01** | **CRITICAL** | Cookie Consent / Tracking (`src/main.tsx`, `src/services/analytics.ts`) | `initAnalytics()` runs unconditionally on app startup, loading `gtag.js` and setting GA4 cookies without user consent; `trackPageView` is also not synchronized with consent state. | Violates consent/transparency standards. Remove startup call; load GA4 strictly after explicit `analytics` consent; support immediate rejection and withdrawal (disabling GA4 via `ga-disable-*`, consent update `denied`, and cookie cleanup). |
| **SEC-02** | **HIGH** | Upload Security (`supabase/functions/artwork-storage/index.ts`) | `confirm-upload` marks `is_verified = true` without verifying the B2 object actually exists, checking actual byte size, or inspecting binary magic bytes. `fileSizeBytes` is optional on `create-upload-url`, allowing callers to bypass the 25 MB limit. | Allows spoofed MIME types, non-image payloads, or oversized files in `sawah-customer-artworks`. Enforce positive `fileSizeBytes <= 25 MB`, verify object via B2 `HeadObject` + `GetObject(Range: bytes=0-511)` magic bytes on `confirm-upload`, and auto-delete invalid objects. |
| **SEC-03** | **HIGH** | Data Lifecycle Safety (`supabase/functions/artwork-retention-cleanup/index.ts`) | Cleanup job deletes expired `artwork_assets` without verifying whether linked orders are still active/unfulfilled, and never clears `order_items.custom_thumbnail_url`. | Could break active customer print fulfillment OR leave personal photo thumbnails indefinitely in PostgreSQL. Protect active/unfulfilled orders & 3-day replacement windows; purge `custom_thumbnail_url` on final deletion; clean up abandoned unverified uploads (>24h) and expired guest sessions. |
| **SEC-04** | **HIGH** | Wildcard CORS on Sensitive Endpoints (`artwork-storage`, `order-operations`) | Both Edge Functions return `Access-Control-Allow-Origin: *`, unlike `product-media-storage` and `google-merchant-sync` which restrict allowed origins with `Vary: Origin`. | Broadens cross-origin exposure for authenticated endpoints. Restrict CORS to verified SAWAH production/preview/local origins and set `Vary: Origin` + `Cache-Control: no-store`. |
| **SEC-05** | **HIGH** | Legal Consent Enforcement (`CheckoutPage.tsx`, `order-operations`, `orders` table) | No terms acceptance, privacy acknowledgment, or photo-rights confirmation is collected at checkout or validated server-side. | Leaves SAWAH without verifiable proof of contract formation or customer print-rights warranty for uploaded personal photos. Add unchecked checkout consent checkboxes, persist versioned consent fields + timestamp in `orders`, and enforce server-side in `order-operations`. |
| **SEC-06** | **HIGH** | Expired Guest Session Reuse (`artwork-storage/index.ts`) | `confirm-upload` and `create-download-url` compare `asset.guest_session_id === rawSessionToken` without verifying that the guest session in `guest_upload_sessions` is still unexpired. | Allows expired guest tokens to keep generating signed URLs indefinitely. Enforce `getActiveGuestSession(rawSessionToken)` before authorizing guest confirmation or downloads. |
| **SEC-07** | **HIGH** | SQL Function Arity Bug (`20261204000000_dashboard_storefront_integration_fixes.sql`) | `sync_collection_products` calls `public.is_admin()` with 0 arguments, whereas `public.is_admin(lookup_uid UUID)` requires 1 UUID parameter (should be `public.current_user_is_admin()`). | Runtime SQL error when admins invoke `sync_collection_products`. Fix in next additive migration. |
| **SEC-08** | **MEDIUM** | Client PII Persistence After Sign-Out (`src/services/order-service.ts`, `AuthContext.tsx`, `admin-dashboard/src/lib/orders.ts`) | `sawah_confirmed_orders` (storefront) and `sawah_admin_orders` (admin) cache customer names, phone numbers, addresses, and photo thumbnails in `localStorage` and are never cleared on logout. | Exposes customer PII on shared devices after logout. Clear PII caches on customer `signOut()` and admin `logout()`. |
| **SEC-09** | **MEDIUM** | Logged-In User Photo Ownership Not Linked (`src/services/artwork-storage.ts`) | Frontend sends the Supabase anon key instead of the customer's access token to `artwork-storage`, leaving `artwork_assets.user_id` null even for authenticated customers. | Prevents owner-based RLS and customer-initiated deletion. Pass `session.access_token` when a user is signed in. |
| **SEC-10** | **MEDIUM** | Unstripped EXIF/GPS Metadata (`src/pages/CustomFramePage.tsx`, `src/services/artwork-storage.ts`) | Raw phone photographs retain GPS location and device EXIF metadata when uploaded. | Unnecessary collection of sensitive location metadata. Strip EXIF metadata client-side before upload while preserving high print resolution and orientation. |
| **SEC-11** | **MEDIUM** | Missing Customer-Initiated Artwork Deletion Endpoint | Customers have no documented/technical deletion path to request early removal of their uploaded photos (once not required for active fulfillment). | Add an authenticated `delete-artwork` action in `artwork-storage` (owner or admin only, blocked if order is active/unfulfilled) with audit metadata (`deleted_at`, `deletion_reason`). |
| **SEC-12** | **MEDIUM** | Pricing & Policy Copy Mismatch (`BRAND_GUIDE.md` vs live app) | `BRAND_GUIDE.md` lists ৳120 Dhaka / ৳220 outside-Dhaka shipping, whereas live checkout is Dhaka-only at ৳70 (free ≥ ৳5,000). `ContactPage.tsx` also displays a form that never submits to a backend. | Misaligned legal disclosures create consumer-rights risk under Bangladesh law. Reconcile all legal policies strictly with live implementation and flag discrepancies in `FOUNDER_ACTION_REQUIRED.md`. |
| **SEC-13** | **LOW** | Baseline HTTP Security Headers (`public/_headers`) | `_headers` only sets `Content-Type` for favicons and `sitemap.xml`; lacks `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`. | Add baseline security headers for `/*` in `public/_headers` without breaking existing iframe/preview or Google Fonts/Analytics behavior. |
| **SEC-14** | **LOW** | Unused `@google/genai` Dependency (`package.json`, `admin-dashboard/package.json`) | Present in `package.json` though unused anywhere in code. | Document clearly in audit and founder report; do not remove blindly if tooling expects it, and confirm zero customer data ever touches AI APIs. |

### Verified Strong Controls Already Present
- **Service-Role Key Hygiene:** `SUPABASE_SERVICE_ROLE_KEY` is never referenced in frontend bundles (`src/` or `admin-dashboard/src/`); it exists only in Edge Functions.
- **Database RLS:** Enabled across `orders`, `order_items`, `order_events`, `customer_profiles`, `customer_addresses`, `artwork_assets`, `guest_upload_sessions`, `admin_users`, and catalog tables. `create_order_atomic` is `SECURITY DEFINER` with `REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role`.
- **Product Media Isolation:** Cloudflare Worker `workers/sawah-media` hard-locks bucket access to `sawah-product-media` read-only, blocks bucket listing and path traversal, and cannot touch `sawah-customer-artworks`.
- **Admin Authorization:** Verified against `public.admin_users` server-side in RLS policies and Edge Functions (not merely hidden in UI).
- **Short-Lived Download URLs:** `artwork-storage` signs Backblaze B2 GET URLs for 15 minutes (`900s`) with `ResponseContentDisposition: attachment`.

---

## 8. Existing Policies & Disclosures Found

- `/delivery` (`DeliveryPage.tsx`): Brief overview of Dhaka flat ৳70 shipping, 3–5 day timeline, COD, and 3-day replacement guarantee.
- `/faq` (`FaqPage.tsx`): Q&A covering sizing, acrylic, delivery, COD, and replacement policy.
- `seo-config.ts`: `MerchantReturnPolicy` JSON-LD accurately lists 3-day replacement window for damaged/incorrect items.
- **No Privacy Policy, Terms & Conditions, Shipping & Returns legal policy, Cookie Policy, Cookie Consent banner/modal, or Checkout legal agreement exists.**

---

## 9. Business Information Required From Founders (Never Fabricate)

The following business facts are not present in the repository and **must be supplied by the founders** before final legal publication (marked clearly in policies and itemized in `FOUNDER_ACTION_REQUIRED.md`):
1. Registered legal business name / entity structure (e.g., sole proprietorship, partnership, or private limited company).
2. Trade License number and issuing City Corporation (DNCC / DSCC), if registered.
3. Digital Business Identification (DBID / UBID) number from the Ministry of Commerce, Bangladesh, if registered.
4. TIN / BIN (VAT registration) status, if applicable.
5. Official registered business / correspondence address in Dhaka (for legal notices and return/replacement pickup coordination).
6. Designated Grievance Officer / Privacy Contact name (currently using `sawah.life@gmail.com` and `+880 1643-945890`).
7. Confirmation of `BRAND_GUIDE.md` vs live delivery rates (৳70 Dhaka standard vs ৳120, and whether free delivery ≥ ৳5,000 is intended to remain active).
8. Backend hookup for `/contact` form (currently client-side only).
