-- SAWAH Contemporary Framing — Authoritative Supabase PostgreSQL Schema
-- Migration: 20261030000000_initial_schema.sql

-- Enable pgcrypto for UUID generation if not already enabled
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 1. ADMIN AUTHORIZATION & ROLES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'superadmin', 'owner')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Admin verification security definer function (executes with database owner permissions)
CREATE OR REPLACE FUNCTION public.is_admin(lookup_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE user_id = lookup_uid
  );
$$;

-- Helper to check if current requesting user is admin
CREATE OR REPLACE FUNCTION public.current_user_is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT public.is_admin(auth.uid());
$$;

-- ==============================================================================
-- 2. CUSTOMER PROFILES & SAVED ADDRESSES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.customer_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  phone TEXT,
  default_city_zone TEXT DEFAULT 'dhaka' CHECK (default_city_zone IN ('dhaka', 'outside')),
  default_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Trigger to auto-create customer profile on auth signup
CREATE OR REPLACE FUNCTION public.handle_new_customer()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.customer_profiles (id, email, full_name, phone)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', '')
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_customer();

CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  address_line TEXT NOT NULL,
  city_zone TEXT NOT NULL DEFAULT 'dhaka' CHECK (city_zone IN ('dhaka', 'outside')),
  postal_code TEXT,
  special_notes TEXT,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_customer_addresses_user ON public.customer_addresses(user_id);

-- ==============================================================================
-- 3. SAVED CARTS FOR AUTHENTICATED CUSTOMERS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.saved_carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.saved_cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES public.saved_carts(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL, -- client item id
  product_id TEXT NOT NULL,
  variant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  size_name TEXT NOT NULL,
  dimensions TEXT NOT NULL,
  price NUMERIC NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  image_path TEXT NOT NULL,
  frame_tone TEXT NOT NULL,
  selected_mat TEXT NOT NULL,
  is_collection BOOLEAN DEFAULT false,
  collection_id TEXT,
  frame_count INTEGER DEFAULT 1,
  is_custom_frame BOOLEAN DEFAULT false,
  frame_finish TEXT CHECK (frame_finish IN ('black', 'white')),
  orientation TEXT CHECK (orientation IN ('portrait', 'landscape')),
  custom_artwork_id UUID,
  custom_thumbnail_url TEXT,
  custom_crop JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_saved_cart_items_cart ON public.saved_cart_items(cart_id);

-- ==============================================================================
-- 4. ARTWORK ASSETS (PRIVATE BACKBLAZE B2 METADATA)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.artwork_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_session_id TEXT,
  storage_key TEXT NOT NULL UNIQUE,
  bucket_name TEXT NOT NULL DEFAULT 'sawah-customer-artworks',
  original_filename TEXT,
  content_type TEXT NOT NULL,
  file_size_bytes BIGINT,
  width INTEGER,
  height INTEGER,
  retention_until TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc'::text, now()) + interval '1 year'),
  is_verified BOOLEAN NOT NULL DEFAULT false,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_artwork_assets_user ON public.artwork_assets(user_id);
CREATE INDEX IF NOT EXISTS idx_artwork_assets_guest ON public.artwork_assets(guest_session_id);
CREATE INDEX IF NOT EXISTS idx_artwork_assets_storage_key ON public.artwork_assets(storage_key);
CREATE INDEX IF NOT EXISTS idx_artwork_assets_retention ON public.artwork_assets(retention_until) WHERE deleted_at IS NULL;

-- 4.1 GUEST UPLOAD AUTHORIZATION SESSIONS
CREATE TABLE IF NOT EXISTS public.guest_upload_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_token TEXT NOT NULL UNIQUE,
  purpose TEXT NOT NULL DEFAULT 'custom_framing_checkout' CHECK (purpose IN ('custom_framing_checkout', 'cart_customization')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc'::text, now()) + interval '1 hour'),
  upload_count INTEGER NOT NULL DEFAULT 0,
  max_uploads INTEGER NOT NULL DEFAULT 5,
  is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE INDEX IF NOT EXISTS idx_guest_upload_sessions_token ON public.guest_upload_sessions(session_token);
CREATE INDEX IF NOT EXISTS idx_guest_upload_sessions_active ON public.guest_upload_sessions(is_active, expires_at);

-- ==============================================================================
-- 5. ORDER NUMBER SEQUENCE (SW-XXXX)
-- ==============================================================================
CREATE SEQUENCE IF NOT EXISTS public.order_number_seq
  START WITH 1
  INCREMENT BY 1
  MINVALUE 1
  NO MAXVALUE
  CACHE 1;

CREATE OR REPLACE FUNCTION public.next_order_reference()
RETURNS TABLE(order_number integer, order_id text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  next_num INTEGER;
  ref_text TEXT;
BEGIN
  next_num := nextval('public.order_number_seq');
  ref_text := 'SW-' || LPAD(next_num::TEXT, 4, '0');
  RETURN QUERY SELECT next_num, ref_text;
END;
$$;

-- ==============================================================================
-- 6. ORDERS & RELATIONAL ORDER ITEMS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY, -- e.g. 'SW-0001'
  order_number INTEGER NOT NULL UNIQUE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_session_id TEXT,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  district TEXT NOT NULL DEFAULT 'Dhaka',
  city_zone TEXT NOT NULL DEFAULT 'dhaka' CHECK (city_zone IN ('dhaka', 'outside')),
  delivery_method TEXT NOT NULL DEFAULT 'Courier (Pathao)',
  delivery_speed TEXT NOT NULL DEFAULT 'standard' CHECK (delivery_speed IN ('standard', 'express')),
  payment_method TEXT NOT NULL DEFAULT 'cash_on_delivery' CHECK (payment_method IN ('cash_on_delivery', 'bank_transfer')),
  payment_status TEXT NOT NULL DEFAULT 'Unpaid' CHECK (payment_status IN ('Unpaid', 'Partially Paid', 'Paid')),
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Processing', 'Shipped', 'Completed', 'Cancelled')),
  
  -- Sawah Framing Totals
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price NUMERIC NOT NULL DEFAULT 499,
  total_price NUMERIC NOT NULL,
  bundle_savings NUMERIC NOT NULL DEFAULT 0,
  delivery_charge NUMERIC NOT NULL DEFAULT 0,
  grand_total NUMERIC NOT NULL,
  amount_received NUMERIC NOT NULL DEFAULT 0,
  balance_due NUMERIC NOT NULL,
  
  -- Operations and Fulfillment
  packaging_checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  special_notes TEXT,
  estimated_delivery_date DATE,
  
  -- Legacy admin-dashboard compatibility fields
  product_type TEXT NOT NULL DEFAULT 'A4 Framed Glossy Print',
  frame_color TEXT NOT NULL DEFAULT 'Black',
  design_selected TEXT NOT NULL DEFAULT 'Standard Print',

  created_by TEXT NOT NULL DEFAULT 'online-store',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),

  -- Idempotency protection against duplicate checkout submissions
  idempotency_key TEXT UNIQUE,
  idempotency_payload_hash TEXT
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON public.orders(phone);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_idempotency ON public.orders(idempotency_key);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  frame_finish TEXT NOT NULL CHECK (frame_finish IN ('black', 'white')),
  orientation TEXT NOT NULL CHECK (orientation IN ('portrait', 'landscape')),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price NUMERIC NOT NULL,
  total_price NUMERIC NOT NULL,
  is_custom_frame BOOLEAN NOT NULL DEFAULT false,
  custom_artwork_id UUID REFERENCES public.artwork_assets(id) ON DELETE SET NULL,
  custom_thumbnail_url TEXT,
  custom_crop JSONB,
  design_selected TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);

-- Atomic PostgreSQL Order Creation with Idempotency Validation
CREATE OR REPLACE FUNCTION public.create_order_atomic(
  p_order jsonb,
  p_items jsonb,
  p_idempotency_key text DEFAULT NULL,
  p_payload_hash text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  existing_order_id TEXT;
  existing_hash TEXT;
  next_num INTEGER;
  ref_text TEXT;
  v_item jsonb;
  created_order jsonb;
  v_qty integer;
  v_unit_price numeric;
  v_total_price numeric;
BEGIN
  -- 1. Idempotency Check: prevent duplicate submissions with matching key
  IF p_idempotency_key IS NOT NULL AND btrim(p_idempotency_key) <> '' THEN
    SELECT id, idempotency_payload_hash INTO existing_order_id, existing_hash
    FROM public.orders
    WHERE idempotency_key = p_idempotency_key;

    IF FOUND THEN
      -- If payload hash was provided and conflicts with original payload, reject retry
      IF p_payload_hash IS NOT NULL AND existing_hash IS NOT NULL AND existing_hash <> p_payload_hash THEN
        RAISE EXCEPTION 'Idempotency conflict: key % was already used with a different order payload', p_idempotency_key
          USING ERRCODE = '23505';
      END IF;

      -- Safely return previously committed order
      SELECT to_jsonb(o.*) INTO created_order
      FROM public.orders o
      WHERE o.id = existing_order_id;

      RETURN jsonb_build_object(
        'is_idempotent_retry', true,
        'order', created_order,
        'items', (
          SELECT COALESCE(jsonb_agg(to_jsonb(i.*)), '[]'::jsonb)
          FROM public.order_items i
          WHERE i.order_id = existing_order_id
        )
      );
    END IF;
  END IF;

  -- 2. Line Items Validation
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one line item';
  END IF;

  -- 3. Atomic sequence acquisition for unified SW-XXXX reference
  next_num := nextval('public.order_number_seq');
  ref_text := 'SW-' || LPAD(next_num::TEXT, 4, '0');

  -- 4. Insert Parent Order
  INSERT INTO public.orders (
    id,
    order_number,
    user_id,
    guest_session_id,
    customer_name,
    phone,
    address,
    district,
    city_zone,
    delivery_method,
    delivery_speed,
    payment_method,
    payment_status,
    status,
    quantity,
    unit_price,
    total_price,
    bundle_savings,
    delivery_charge,
    grand_total,
    amount_received,
    balance_due,
    packaging_checklist,
    special_notes,
    estimated_delivery_date,
    product_type,
    frame_color,
    design_selected,
    created_by,
    idempotency_key,
    idempotency_payload_hash
  ) VALUES (
    ref_text,
    next_num,
    CASE WHEN (p_order->>'user_id') IS NOT NULL AND (p_order->>'user_id') <> ''
         THEN (p_order->>'user_id')::uuid ELSE NULL END,
    p_order->>'guest_session_id',
    COALESCE(p_order->>'customer_name', 'Guest'),
    COALESCE(p_order->>'phone', ''),
    COALESCE(p_order->>'address', ''),
    COALESCE(p_order->>'district', 'Dhaka'),
    COALESCE(p_order->>'city_zone', 'dhaka'),
    COALESCE(p_order->>'delivery_method', 'Courier (Pathao)'),
    COALESCE(p_order->>'delivery_speed', 'standard'),
    COALESCE(p_order->>'payment_method', 'cash_on_delivery'),
    COALESCE(p_order->>'payment_status', 'Unpaid'),
    COALESCE(p_order->>'status', 'Pending'),
    COALESCE((p_order->>'quantity')::integer, 1),
    COALESCE((p_order->>'unit_price')::numeric, 499),
    (p_order->>'total_price')::numeric,
    COALESCE((p_order->>'bundle_savings')::numeric, 0),
    COALESCE((p_order->>'delivery_charge')::numeric, 0),
    (p_order->>'grand_total')::numeric,
    COALESCE((p_order->>'amount_received')::numeric, 0),
    COALESCE((p_order->>'balance_due')::numeric, (p_order->>'grand_total')::numeric),
    COALESCE(p_order->'packaging_checklist', '[]'::jsonb),
    p_order->>'special_notes',
    CASE WHEN (p_order->>'estimated_delivery_date') IS NOT NULL AND (p_order->>'estimated_delivery_date') <> ''
         THEN (p_order->>'estimated_delivery_date')::date ELSE NULL END,
    COALESCE(p_order->>'product_type', 'A4 Framed Glossy Print'),
    COALESCE(p_order->>'frame_color', 'Black'),
    COALESCE(p_order->>'design_selected', 'Standard Print'),
    COALESCE(p_order->>'created_by', 'online-store'),
    p_idempotency_key,
    p_payload_hash
  );

  -- 5. Insert All Relational Order Items (within same transaction)
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::integer;
    v_unit_price := (v_item->>'unit_price')::numeric;
    v_total_price := (v_item->>'total_price')::numeric;

    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Invalid order item quantity: %', v_qty;
    END IF;

    IF v_unit_price IS NULL OR v_unit_price < 0 THEN
      RAISE EXCEPTION 'Invalid order item unit price: %', v_unit_price;
    END IF;

    INSERT INTO public.order_items (
      order_id,
      product_id,
      product_name,
      frame_finish,
      orientation,
      quantity,
      unit_price,
      total_price,
      is_custom_frame,
      custom_artwork_id,
      custom_thumbnail_url,
      custom_crop,
      design_selected
    ) VALUES (
      ref_text,
      COALESCE(v_item->>'product_id', 'a4-frame'),
      COALESCE(v_item->>'product_name', 'A4 Frame'),
      COALESCE(v_item->>'frame_finish', 'black'),
      COALESCE(v_item->>'orientation', 'portrait'),
      v_qty,
      v_unit_price,
      v_total_price,
      COALESCE((v_item->>'is_custom_frame')::boolean, false),
      CASE WHEN (v_item->>'custom_artwork_id') IS NOT NULL 
                AND (v_item->>'custom_artwork_id') <> ''
                AND (v_item->>'custom_artwork_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
           THEN (v_item->>'custom_artwork_id')::uuid ELSE NULL END,
      v_item->>'custom_thumbnail_url',
      v_item->'custom_crop',
      v_item->>'design_selected'
    );
  END LOOP;

  -- 6. Fetch complete created order with lines
  SELECT to_jsonb(o.*) INTO created_order
  FROM public.orders o
  WHERE o.id = ref_text;

  RETURN jsonb_build_object(
    'is_idempotent_retry', false,
    'order', created_order,
    'items', (
      SELECT COALESCE(jsonb_agg(to_jsonb(i.*)), '[]'::jsonb)
      FROM public.order_items i
      WHERE i.order_id = ref_text
    )
  );
END;
$$;

-- ==============================================================================
-- 7. ADMIN SETTINGS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.admin_settings (
  id TEXT PRIMARY KEY DEFAULT 'appSettings',
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_by TEXT
);

-- Seed default settings
INSERT INTO public.admin_settings (id, data, updated_by)
VALUES (
  'appSettings',
  '{
    "defaultUnitPrice": 480,
    "defaultDeliveryCharge": 60,
    "businessName": "Sawah",
    "instagramHandle": "sawah.official",
    "productTypes": ["A4 Framed Glossy Print", "Custom Print", "Other"],
    "frameColors": ["Black", "White", "Wooden", "Gold", "Custom"],
    "monthlyCosts": {},
    "ownerPercentages": {"faraz": 50, "arifeen": 50},
    "productCosts": {},
    "packagingItems": [
      "Kraft Wrapped",
      "Jute Rope",
      "Bubble Wrap",
      "Logo Sticker",
      "Thank You Card",
      "Chocolate"
    ]
  }'::jsonb,
  'system-init'
)
ON CONFLICT (id) DO NOTHING;

-- ==============================================================================
-- 8. FINANCE MANAGEMENT (INVESTMENTS, REINVESTMENTS, DISTRIBUTIONS)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.finance_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_type TEXT NOT NULL CHECK (entry_type IN ('reinvestments', 'withdrawals', 'investments')),
  amount NUMERIC NOT NULL CHECK (amount >= 0),
  description TEXT NOT NULL,
  investor TEXT,
  entry_date BIGINT NOT NULL, -- millisecond timestamp from dashboard
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_finance_entries_type ON public.finance_entries(entry_type, entry_date DESC);

CREATE TABLE IF NOT EXISTS public.finance_distributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_date BIGINT NOT NULL,
  period TEXT NOT NULL, -- YYYY-MM
  faraz_amount NUMERIC NOT NULL,
  arifeen_amount NUMERIC NOT NULL,
  net_profit NUMERIC NOT NULL,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_finance_distributions_period ON public.finance_distributions(period);

-- ==============================================================================
-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

-- Enable RLS across all tables
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.artwork_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_upload_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_distributions ENABLE ROW LEVEL SECURITY;

-- 9.1 admin_users
CREATE POLICY "Admin users can view admin table"
  ON public.admin_users FOR SELECT
  TO authenticated
  USING (public.current_user_is_admin());

-- 9.2 customer_profiles
CREATE POLICY "Users can read own profile"
  ON public.customer_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.current_user_is_admin());

CREATE POLICY "Users can update own profile"
  ON public.customer_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id OR public.current_user_is_admin())
  WITH CHECK (auth.uid() = id OR public.current_user_is_admin());

-- 9.3 customer_addresses
CREATE POLICY "Users manage own addresses"
  ON public.customer_addresses FOR ALL
  TO authenticated
  USING (auth.uid() = user_id OR public.current_user_is_admin())
  WITH CHECK (auth.uid() = user_id OR public.current_user_is_admin());

-- 9.4 saved_carts & items
CREATE POLICY "Users manage own carts"
  ON public.saved_carts FOR ALL
  TO authenticated
  USING (auth.uid() = user_id OR public.current_user_is_admin())
  WITH CHECK (auth.uid() = user_id OR public.current_user_is_admin());

CREATE POLICY "Users manage own cart items"
  ON public.saved_cart_items FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.saved_carts
      WHERE id = saved_cart_items.cart_id AND (user_id = auth.uid() OR public.current_user_is_admin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.saved_carts
      WHERE id = saved_cart_items.cart_id AND (user_id = auth.uid() OR public.current_user_is_admin())
    )
  );

-- 9.5 orders
CREATE POLICY "Admins have full access to orders"
  ON public.orders FOR ALL
  TO authenticated
  USING (public.current_user_is_admin())
  WITH CHECK (public.current_user_is_admin());

CREATE POLICY "Customers can read their own orders"
  ON public.orders FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Direct client-side INSERT is blocked for anon and non-admin customers to prevent
-- price tampering, payment status manipulation, and unauthorized order creation.
-- Order creation is authoritatively performed via create_order_atomic RPC / service_role.

-- 9.6 order_items
CREATE POLICY "Admins have full access to order items"
  ON public.order_items FOR ALL
  TO authenticated
  USING (public.current_user_is_admin())
  WITH CHECK (public.current_user_is_admin());

CREATE POLICY "Customers can view items of their orders"
  ON public.order_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE orders.id = order_items.order_id AND (orders.user_id = auth.uid() OR public.current_user_is_admin())
    )
  );

-- Direct client-side INSERT is blocked for order items. Order items must be inserted
-- atomically with parent orders through create_order_atomic RPC / service_role.

-- 9.7 artwork_assets
CREATE POLICY "Admins have full access to artwork assets"
  ON public.artwork_assets FOR ALL
  TO authenticated
  USING (public.current_user_is_admin())
  WITH CHECK (public.current_user_is_admin());

CREATE POLICY "Users can view their own artwork"
  ON public.artwork_assets FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id AND deleted_at IS NULL);

-- Direct client-side INSERT is blocked; metadata is recorded through secure Edge Function.

-- 9.8 guest_upload_sessions
CREATE POLICY "Admins have full access to guest upload sessions"
  ON public.guest_upload_sessions FOR ALL
  TO authenticated
  USING (public.current_user_is_admin())
  WITH CHECK (public.current_user_is_admin());

-- ==============================================================================
-- 9.8 FUNCTION PRIVILEGE HARDENING (SECURITY DEFINER EXECUTION RESTRICTIONS)
-- ==============================================================================
-- PostgreSQL grants EXECUTE to PUBLIC on new functions by default.
-- Privileged order creation and reference generation must be restricted strictly to service_role.

-- create_order_atomic: Only trusted backend services (service_role) may execute atomic order creation
REVOKE EXECUTE ON FUNCTION public.create_order_atomic(jsonb, jsonb, text, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.create_order_atomic(jsonb, jsonb, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.create_order_atomic(jsonb, jsonb, text, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.create_order_atomic(jsonb, jsonb, text, text) TO service_role;

-- next_order_reference: Only trusted backend services may advance the sequence
REVOKE EXECUTE ON FUNCTION public.next_order_reference() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.next_order_reference() FROM anon;
REVOKE EXECUTE ON FUNCTION public.next_order_reference() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.next_order_reference() TO service_role;

-- handle_new_customer: Internal trigger function only
REVOKE EXECUTE ON FUNCTION public.handle_new_customer() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.handle_new_customer() FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_customer() FROM authenticated;

-- is_admin & current_user_is_admin: Required by authenticated RLS policies, blocked for anon & PUBLIC
REVOKE EXECUTE ON FUNCTION public.is_admin(UUID) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_admin(UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.current_user_is_admin() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.current_user_is_admin() FROM anon;
GRANT EXECUTE ON FUNCTION public.current_user_is_admin() TO authenticated, service_role;

-- 9.8 admin_settings
CREATE POLICY "Only admins can view settings"
  ON public.admin_settings FOR SELECT
  TO authenticated
  USING (public.current_user_is_admin());

CREATE POLICY "Only admins can modify settings"
  ON public.admin_settings FOR ALL
  TO authenticated
  USING (public.current_user_is_admin())
  WITH CHECK (public.current_user_is_admin());

-- 9.9 finance_entries
CREATE POLICY "Only admins can view finance entries"
  ON public.finance_entries FOR SELECT
  TO authenticated
  USING (public.current_user_is_admin());

CREATE POLICY "Only admins can modify finance entries"
  ON public.finance_entries FOR ALL
  TO authenticated
  USING (public.current_user_is_admin())
  WITH CHECK (public.current_user_is_admin());

-- 9.10 finance_distributions
CREATE POLICY "Only admins can view distributions"
  ON public.finance_distributions FOR SELECT
  TO authenticated
  USING (public.current_user_is_admin());

CREATE POLICY "Only admins can modify distributions"
  ON public.finance_distributions FOR ALL
  TO authenticated
  USING (public.current_user_is_admin())
  WITH CHECK (public.current_user_is_admin());

-- ==============================================================================
-- 10. TABLE-LEVEL PERMISSIONS (AUTHENTICATED & SERVICE ROLE)
-- ==============================================================================
-- Row-level security enforces data boundary rules, but the authenticated role
-- requires table-level SELECT/UPDATE/INSERT privileges so PostgreSQL can evaluate
-- RLS policies without returning 42501 (insufficient privilege).

GRANT SELECT ON TABLE public.admin_users TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.orders TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.order_items TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.admin_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.finance_entries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.finance_distributions TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.artwork_assets TO authenticated;
GRANT SELECT ON TABLE public.guest_upload_sessions TO authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.customer_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.customer_addresses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.saved_carts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.saved_cart_items TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- 10.1 Realtime Publication Configuration
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_items;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_settings;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.finance_entries;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.finance_distributions;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END;
$$;

