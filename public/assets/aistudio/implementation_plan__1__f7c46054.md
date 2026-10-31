# SAWAH — Phase 3 Revised Implementation Plan
## Customer Accounts, Authentication, Order History & Live Tracking

---

## 1. Architectural & Database Audit Findings

A thorough audit of the live schema migrations (`20261030000000_initial_schema.sql` and `20261031000000_admin_permissions_and_realtime.sql`) and backend Edge Functions reveals the current system state:

### 1.1 Existing Tables & Data Types
| Table | Column | Type | Nullable | Current Constraints / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `public.orders` | `id` | `TEXT` | `NO` | Primary Key, format `'SW-XXXX'` generated via `order_number_seq`. |
| `public.orders` | `user_id` | `UUID` | **YES** | Foreign Key to `auth.users(id) ON DELETE SET NULL`. Historical guest orders have `user_id = NULL`. |
| `public.orders` | `status` | `TEXT` | `NO` | `DEFAULT 'Pending' CHECK (status IN ('Pending', 'Processing', 'Shipped', 'Completed', 'Cancelled'))`. |
| `public.orders` | `delivery_method` | `TEXT` | `NO` | `'standard'` or `'express'`. |
| `public.orders` | `shipping_fee` | `NUMERIC(10,2)`| `NO` | `CHECK (shipping_fee >= 0)`. |
| `public.orders` | `total_amount` | `NUMERIC(10,2)`| `NO` | `CHECK (total_amount >= 0)`. |
| `public.orders` | `tracking_number` | — | — | **Does not exist yet** on `public.orders`. Admin dashboard uses `special_notes` or custom JSON. |
| `public.orders` | `courier` | — | — | **Does not exist yet** on `public.orders`. |
| `public.order_items`| `order_id` | `TEXT` | `NO` | Foreign Key to `public.orders(id) ON DELETE CASCADE`. |
| `public.customer_profiles` | `id` | `UUID` | `NO` | Primary Key = `auth.users(id) ON DELETE CASCADE`. Contains `full_name`, `phone`, `avatar_url`. |
| `public.customer_addresses`| `user_id` | `UUID` | `NO` | Foreign Key to `auth.users(id) ON DELETE CASCADE`. Supports multiple addresses per user. |
| `public.admin_users` | `user_id` | `UUID` | `NO` | Primary Key = `auth.users(id) ON DELETE CASCADE`. Role defined via `role` column (`owner`, `admin`). |

### 1.2 RLS Policies & Database Functions
- **Admin Access**: Handled via `current_user_is_admin()` / `is_admin()` Security Definer functions querying `public.admin_users`. Admins hold full read/write access to `orders` and `order_items`.
- **Existing Customer RLS**:
  - `orders`: Policy `"Customers can read their own orders"` uses `USING (auth.uid() = user_id)`.
  - `order_items`: Policy `"Customers can read their order items"` uses `USING (EXISTS (SELECT 1 FROM orders WHERE orders.id = order_items.order_id AND orders.user_id = auth.uid()))`.
  - Because `user_id = NULL` for historical guest orders, `auth.uid() = NULL` evaluates to `NULL` (false), meaning **authenticated customers cannot read historical guest orders**.
- **Atomic Creation**:
  - `create_order_atomic(p_order JSONB, p_items JSONB, p_idempotency_key TEXT, p_payload_hash TEXT)` creates orders transactionally with inventory adjustment and idempotency tracking. It already reads `(p_order->>'user_id')::UUID`.
- **Realtime**:
  - `public.orders` is published under `supabase_realtime` publication from migration `20261031000000_admin_permissions_and_realtime.sql`.

### 1.3 What Can Be Reused vs. What Needs Changing
- **Reuse**:
  - `create_order_atomic()` function without breaking signature changes.
  - Existing `orders.user_id` foreign key column.
  - Existing RLS policies on `customer_profiles`, `customer_addresses`, `orders`, and `order_items`.
  - Bangladeshi phone validation regex `^(?:\+?88)?01[3-9]\d{8}$` and shipping rate calculations (Inside Dhaka ৳60, Outside Dhaka ৳120).
  - Artwork upload handling and B2 storage signed URLs via Edge Function `artwork-storage`.
- **Change / Add**:
  - **Orders status constraint expansion**: Modernize `orders.status` check constraint to support the 6-stage lifecycle and terminal states (`'Pending'`, `'Confirmed'`, `'Processing'`, `'Shipped'`, `'Out for Delivery'`, `'Delivered'`, `'Completed'`, `'Cancelled'`, `'Refunded'`).
  - **Add columns to `orders`**: Add `tracking_number TEXT` and `courier TEXT` (nullable) to record carrier metadata.
  - **New table `order_status_history`**: Immutable log capturing all status transitions with actor, timestamp, notes, tracking numbers, and courier.
  - **New database trigger**: `trg_orders_status_history` firing on `orders` `INSERT OR UPDATE OF status, tracking_number, courier` to record every change automatically and authoritatively.
  - **Edge Function `order-operations`**: Reject unauthenticated checkout attempts (require valid Supabase JWT) and reject unverified email accounts. Strictly assign `user_id` from the verified JWT payload.

---

## 2. Security & Historical Data Preservation Strategy

### 2.1 Preserving Historical Guest Orders
- **No data alteration**: Historical guest orders (`user_id IS NULL`) will NOT be deleted, altered, or automatically linked to accounts.
- **Zero leak guarantee**: Because RLS on `orders` requires `orders.user_id = auth.uid()`, and `order_items` checks matching `orders.user_id`, no customer can ever query or view an unassigned historical order.
- **Admin preservation**: The admin dashboard continues to view and manage all historical orders seamlessly via `current_user_is_admin()`.

### 2.2 Strict Server-Side Identity (Zero Trust for Client User ID)
- In `supabase/functions/order-operations/index.ts`:
  1. Inspect `Authorization` header (`Bearer <JWT>`). If missing or invalid, return `401 Unauthorized`.
  2. Call `supabaseAdmin.auth.getUser(token)` to validate the token against Supabase Auth.
  3. If user is null or error returned, reject with `401 Unauthorized`.
  4. **Email verification check**: Check `user.email_confirmed_at != null` or verify that the user's identity provider is an OAuth provider (e.g. Google, where Supabase verifies emails upon authorization). If unverified, reject with `403 Forbidden` (`{"error": "EMAIL_NOT_VERIFIED", "message": "Please verify your email address before placing an order."}`).
  5. Override any client-provided `user_id`:
     ```typescript
     orderPayload.user_id = requestingUser.id; // strictly from validated token
     ```
  6. Pass sanitized payload to `create_order_atomic`.

### 2.3 Customer RLS Isolation
- `customer_profiles`: `auth.uid() = id` for `SELECT`, `UPDATE`, `INSERT`.
- `customer_addresses`: `auth.uid() = user_id` for `SELECT`, `INSERT`, `UPDATE`, `DELETE`.
- `orders`: `auth.uid() = user_id` for `SELECT`.
- `order_items`: `orders.user_id = auth.uid()` for `SELECT`.
- `order_status_history`: `EXISTS (SELECT 1 FROM orders WHERE orders.id = order_status_history.order_id AND orders.user_id = auth.uid())` for `SELECT`.
- Admins maintain full access via `current_user_is_admin()`.

---

## 3. Order Status History Architecture & 6-Stage Tracking

### 3.1 New Schema: `public.order_status_history`
```sql
CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  notes TEXT,
  tracking_number TEXT,
  courier TEXT,
  actor TEXT NOT NULL DEFAULT 'system', -- 'system', 'admin', 'customer'
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_order_status_history_order_id ON public.order_status_history(order_id);
CREATE INDEX IF NOT EXISTS idx_order_status_history_created_at ON public.order_status_history(created_at);
```

### 3.2 Authoritative Database Trigger
To guarantee that neither the admin dashboard, Edge Functions, nor manual updates can bypass history tracking:
```sql
CREATE OR REPLACE FUNCTION public.fn_record_order_status_change()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql AS $$
DECLARE
  v_actor TEXT := 'system';
  v_actor_id UUID := auth.uid();
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF v_actor_id IS NOT NULL THEN
      IF EXISTS (SELECT 1 FROM admin_users WHERE user_id = v_actor_id) THEN
        v_actor := 'admin';
      ELSE
        v_actor := 'customer';
      END IF;
    END IF;

    INSERT INTO public.order_status_history (
      order_id, status, notes, tracking_number, courier, actor, actor_id, created_at
    ) VALUES (
      NEW.id, NEW.status, 'Order created', NEW.tracking_number, NEW.courier, v_actor, v_actor_id, NEW.created_at
    );
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status IS DISTINCT FROM NEW.status OR
       OLD.tracking_number IS DISTINCT FROM NEW.tracking_number OR
       OLD.courier IS DISTINCT FROM NEW.courier THEN
      
      IF v_actor_id IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM admin_users WHERE user_id = v_actor_id) THEN
          v_actor := 'admin';
        ELSE
          v_actor := 'system';
        END IF;
      END IF;

      INSERT INTO public.order_status_history (
        order_id, status, notes, tracking_number, courier, actor, actor_id, created_at
      ) VALUES (
        NEW.id,
        NEW.status,
        CASE
          WHEN OLD.status IS DISTINCT FROM NEW.status THEN 'Status updated from ' || OLD.status || ' to ' || NEW.status
          ELSE 'Tracking information updated'
        END,
        NEW.tracking_number,
        NEW.courier,
        v_actor,
        v_actor_id,
        timezone('utc'::text, now())
      );
    END IF;
    RETURN NEW;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_status_history ON public.orders;
CREATE TRIGGER trg_orders_status_history
  AFTER INSERT OR UPDATE OF status, tracking_number, courier
  ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_record_order_status_change();
```

### 3.3 Status Progression Mapping
The customer-facing timeline represents 6 sequential stages:
1. **Order Placed**: Initial state when customer completes checkout (`Pending`).
2. **Confirmed**: Order payment/verification acknowledged (`Confirmed`).
3. **Processing**: Framing, handcrafted assembly, and packaging underway (`Processing`).
4. **Shipped**: Dispatched with courier partner (`Shipped`). Displays carrier name & tracking link.
5. **Out for Delivery**: Local delivery agent assigned, expected today (`Out for Delivery`).
6. **Delivered**: Successfully handed to customer (`Delivered` or `Completed`).

**Terminal / Exception States**:
- **Cancelled**: Explicit banner with reason and cancellation timestamp.
- **Refunded**: Explicit banner indicating payment reversal.

### 3.4 Realtime Synchronization with Polling Fallback
- `ALTER PUBLICATION supabase_realtime ADD TABLE public.order_status_history;`
- Customer order detail page subscribes to Postgres changes on `order_status_history` and `orders` filtered by `order_id = eq.<id>`.
- Secondary fallback: A 15-second background interval refetches order status if WebSocket connection drops or browser tab regains focus.

---

## 4. Required External Configuration Guide

To enable complete Google OAuth and verified Email authentication, the following settings must be verified or configured in external consoles:

### 4.1 Google Cloud Console
1. **API & Services** → **Credentials** → **Create Credentials** → **OAuth client ID**:
   - Application Type: *Web application*
   - Name: `SAWAH Storefront & Customer Portal`
   - Authorized JavaScript Origins:
     - `https://iwfcwwzbijwanxyucwru.supabase.co`
     - `http://localhost:5173`
     - `https://sawah.farazkh.dev`
     - `https://sawah.pages.dev`
   - Authorized Redirect URIs:
     - `https://iwfcwwzbijwanxyucwru.supabase.co/auth/v1/callback`
2. Obtain `Client ID` and `Client Secret`.

### 4.2 Supabase Project Dashboard (`iwfcwwzbijwanxyucwru`)
1. **Authentication** → **Providers** → **Google**:
   - Toggle: *Enabled*
   - Client ID: `<Google Client ID>`
   - Client Secret: `<Google Client Secret>`
   - Save changes.
2. **Authentication** → **URL Configuration**:
   - **Site URL**: `https://sawah.farazkh.dev` (fallback: `https://sawah.pages.dev` or `http://localhost:5173`)
   - **Redirect URLs (Allow list)**:
     - `http://localhost:5173/**`
     - `http://localhost:3000/**`
     - `https://sawah.farazkh.dev/**`
     - `https://sawah.pages.dev/**`
3. **Authentication** → **Email Templates**:
   - **Confirm Signup**: Subject: `Confirm your SAWAH Account`
   - **Reset Password**: Subject: `Reset your SAWAH Password`
   - **Confirm Email**: Enabled (enforces email verification before checkout).

---

## 5. Customer Data & Address Validation Reuse

### 5.1 Address Validation Standards
- **Full Name**: Minimum 2 characters, trimmed.
- **Phone Number**: Validated via `^(?:\+?88)?01[3-9]\d{8}$` matching all Bangladeshi mobile operators (Grameenphone, Banglalink, Robi, Airtel, Teletalk).
- **Delivery Zone**:
  - `Inside Dhaka`: Standard delivery fee ৳60 (2–3 business days).
  - `Outside Dhaka`: Standard delivery fee ৳120 (3–5 business days).
- **Full Address**: Street, house/road, apartment/suite, area.
- Customers can store multiple addresses in `customer_addresses`, flag one as `is_default`, and toggle between them during checkout.

### 5.2 Pricing Calculation Safeguard
- Storefront and Edge Function compute prices deterministically:
  - First framed artwork: ৳499.
  - Additional framed items in same order: ৳400 each.
  - Duo frameset: ৳899.
- Edge Function validates item counts against incoming payload before calling `create_order_atomic`.

---

## 6. Staged Implementation Order & Rollout Safeguards

### Stage 1: Database Migration (`supabase/migrations/20261031010000_customer_order_tracking.sql`)
1. Alter `orders.status` check constraint to support all 6 stages + terminal states.
2. Add `tracking_number TEXT` and `courier TEXT` columns to `public.orders`.
3. Create `public.order_status_history` table with indexes and foreign keys.
4. Define RLS policies for `public.order_status_history` (customer access via order ownership; admin full access).
5. Create trigger function `fn_record_order_status_change` and attach `trg_orders_status_history` to `orders`.
6. Add `order_status_history` to `supabase_realtime` publication.
7. Backfill initial history record for existing orders so timeline displays accurately.

### Stage 2: Edge Function Hardening (`order-operations`)
1. Update `supabase/functions/order-operations/index.ts`:
   - Enforce authentication via JWT check against `supabaseAdmin.auth.getUser(token)`.
   - Reject guest orders with `401 Unauthorized`.
   - Reject unconfirmed emails with `403 Forbidden` (`EMAIL_NOT_VERIFIED`).
   - Extract `user_id` strictly from verified server-side user object.
   - Accept optional `tracking_number` and `courier` for admin updates.

### Stage 3: Storefront Authentication System (`src/contexts/AuthContext.tsx`, UI components)
1. Enhance `AuthContext`:
   - `signUpWithEmail(email, password, fullName, phone)`
   - `signInWithEmail(email, password)`
   - `signInWithGoogle()`
   - `signOut()`
   - `resetPasswordForEmail(email)`
   - `updatePassword(newPassword)`
   - Expose `isEmailVerified` helper and user metadata.
2. Build dedicated Auth Modals/Pages matching SAWAH aesthetic:
   - Modern, editorial serif + sans typography, warm cream background (`#F5F0DC`), deep olive accents (`#2E3328`), zero-pill discipline.
   - Sign In tab / Sign Up tab.
   - "Continue with Google" button with official branding.
   - "Forgot Password?" flow with reset email confirmation.
   - Unverified email banner with resend verification link.

### Stage 4: "My SAWAH" Customer Account Area (`src/pages/AccountPage.tsx` & subcomponents)
1. Route `/account` protected by authentication guard (redirects unauthenticated users to login with `returnTo=/account`).
2. Tabbed navigation:
   - **Overview**: Recent order snippet, default shipping address, quick profile summary.
   - **My Orders**: Filterable list of customer orders with live status badge, item count, date, and price in BDT (৳).
   - **Order Tracking Detail View (`/account/orders/:orderId`)**:
     - Visual 6-stage vertical/horizontal timeline with completion icons and timestamps.
     - Courier name and clickable tracking number.
     - Item summary with artwork previews (secure Backblaze B2 URLs).
     - Delivery address, shipping method, and price breakdown.
     - Realtime updates via Supabase Realtime channel + 15s polling fallback.
   - **Saved Addresses**: Manage shipping addresses (create, edit, delete, set default) with Bangladesh phone validation.
   - **Account Settings**: Update profile name, phone number, change password.

### Stage 5: Storefront Checkout Gating & Return Flow
1. Update `src/pages/CheckoutPage.tsx`:
   - If user is not authenticated: Show account requirement notice ("Sign in or create an account to complete your handcrafted order").
   - Offer inline Sign In / Register / Google OAuth with return state preservation (cart items and uploaded artwork stay intact in storage).
   - If user is authenticated but email is unverified: Display clear verification prompt with "Resend Verification Email" button; block "Place Order" button.
   - Pre-fill shipping form from customer's default saved address.
   - Remove deprecated guest checkout session handling.

### Stage 6: Testing & Quality Verification
1. Run `npm run test` or Vitest suite to ensure no regressions in existing pricing and validation tests.
2. Verify build compilation via `npm run build`.
3. Test edge cases:
   - Unauthenticated checkout redirection.
   - Email verification check.
   - RLS isolation (attempt to query another user's order).
   - Realtime status update reflection.
