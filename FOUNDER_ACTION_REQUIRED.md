# SAWAH — Founder Action Required Before Production Launch

This checklist lists the real-world business facts, infrastructure deployments, and legal reviews that only the SAWAH founders can complete. No business registrations, tax IDs, physical addresses, or legal approvals were fabricated in the codebase.

---

## 1. Supply Official Business & Regulatory Identifiers (When Registered)

Update `src/data/legal-config.ts`, `src/data/legal-privacy-terms.ts`, and `src/data/legal-shipping-cookies.ts` once your official registrations are issued:

- [ ] **Registered Legal Entity Name** (e.g., Proprietorship, Partnership, or Private Limited Company name matching your Trade License).
- [ ] **Trade License Number** (Dhaka North / South City Corporation) & Issuing Authority.
- [ ] **DBID / UBID Number** (Digital Business Identification from the Ministry of Commerce, required for Bangladeshi digital commerce operators).
- [ ] **e-TIN & VAT BIN** (if applicable under NBR thresholds).
- [ ] **Registered Dhaka Business Correspondence Address** (required for formal consumer and regulatory correspondence under the Digital Commerce Operation Guidelines, 2021).
- [ ] **Named Privacy / Grievance Officer** (currently listed as `SAWAH Privacy & Support Team` via `sawah.life@gmail.com` and `01643945890`; confirm whether one of the two founders should be named directly).

---

## 2. Reconcile Documentation vs. Live Shipping Rates

- [ ] **Confirm Dhaka delivery fee policy**: The live storefront (`src/utils/delivery.ts`), checkout (`src/pages/CheckoutPage.tsx`), `order-operations` Edge Function, and new legal policies all use **Dhaka-only flat ৳70 standard delivery** and **free delivery on orders ≥ ৳5,000**.
- [x] **Update `BRAND_GUIDE.md`**: Done. It now states Dhaka-only ৳70 delivery, free from ৳5,000.

---

## 3. Deploy Database Migration & Hardened Supabase Edge Functions

Run the following deployments against your live Supabase project (`iwfcwwzbijwanxyucwru`):

- [ ] **Apply SQL migration**:
  ```bash
  supabase db push
  ```
  Applies `supabase/migrations/20261211000000_legal_consent_and_artwork_security.sql` (adds legal consent columns to `orders`, updates `create_order_atomic`, adds `deleted_by` / `deletion_reason` to `artwork_assets`, and fixes `sync_collection_products`).
  Also applies `supabase/migrations/20261228000000_customer_profile_insert_policy.sql`, which lets customers save their own profile and address. Until it is applied, saving a profile fails for accounts without an existing profile row.
- [ ] **Check for old prices**: every frame sells for ৳499, and the dashboard now only saves that price. Google Shopping still reads `base_price`, so look for older rows: `select slug, base_price from products where base_price <> 499;`
- [ ] **Deploy updated Edge Functions**:
  ```bash
  supabase functions deploy order-operations
  supabase functions deploy artwork-storage
  supabase functions deploy artwork-retention-cleanup
  ```
- [ ] **Configure `ALLOWED_ORIGINS` secret (optional if adding custom preview/admin domains)**:
  All three functions allow `https://sawah.farazkh.dev`, `https://www.sawah.farazkh.dev`, and `localhost` by default. If your production Admin Dashboard is hosted on a separate domain (e.g., `https://admin.sawah.farazkh.dev`), add it via:
  ```bash
  supabase secrets set ALLOWED_ORIGINS="https://sawah.farazkh.dev,https://www.sawah.farazkh.dev,https://admin.sawah.farazkh.dev"
  ```

---

## 4. Schedule Automated Photograph Retention Cleanup

The hardened `artwork-retention-cleanup` Edge Function now safely deletes abandoned uploads (24h), expires old guest sessions, protects active orders, purges B2 object versions, and clears `order_items.custom_thumbnail_url` after the post-delivery window (30 days post-delivery / 45 days default).

- [ ] **Verify a daily cron job** is configured (via Supabase `pg_cron` + `pg_net` or Cloudflare Cron Trigger / GitHub Actions) invoking `POST /functions/v1/artwork-retention-cleanup` with your `ARTWORK_CLEANUP_SECRET` header (`x-cleanup-secret`) once every 24 hours.
- [ ] **Test a dry run** (`{ "dryRun": true }`) after deployment to confirm expected candidate counts before enabling live deletion.

---

## 5. Operational & Product Follow-Ups Identified During Audit

- [x] **`/contact` form**: Done. The form now opens WhatsApp or the customer’s email app with the message already written, and says so. The English and Bangla Privacy Policy sentence about the form was updated to match; include it in the legal review below.
- [ ] **Configure GA4 Measurement ID (only if analytics are desired)**: Set `VITE_GA4_MEASUREMENT_ID` in Cloudflare Pages environment variables. Because GA4 is strictly consent-gated, leaving it unset keeps analytics completely off; setting it will activate GA4 **only** for visitors who explicitly opt in via the cookie banner or preferences modal.
- [x] **Remove unused `@google/genai` dependency**: Done in both `package.json` files.
- [ ] **Verify Backblaze B2 Bucket Lifecycle & Private Access Settings**: Confirm the `sawah-customer-artworks` B2 bucket remains strictly **Private** (never public) and review B2 lifecycle rules so deleted versions are permanently purged without lingering hidden copies.

---

## 6. Qualified Bangladesh Legal Review

- [ ] **Have a qualified Bangladesh commercial/technology lawyer review** all four published English and Bangla policies (`/privacy-policy`, `/terms-and-conditions`, `/shipping-and-returns`, `/cookie-policy`) before scaling paid acquisition or applying for DBID registration, especially as subordinate rules under the **Personal Data Protection Act, 2026** are gazetted by the Government of Bangladesh.
