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
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_artwork_assets_user ON public.artwork_assets(user_id);
CREATE INDEX IF NOT EXISTS idx_artwork_assets_guest ON public.artwork_assets(guest_session_id);
CREATE INDEX IF NOT EXISTS idx_artwork_assets_storage_key ON public.artwork_assets(storage_key);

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
RETURNS RECORD
LANGUAGE plpgsql
AS $$
DECLARE
  next_num INTEGER;
  ref_text TEXT;
  result RECORD;
BEGIN
  next_num := nextval('public.order_number_seq');
  ref_text := 'SW-' || LPAD(next_num::TEXT, 4, '0');
  SELECT next_num AS order_number, ref_text AS order_id INTO result;
  RETURN result;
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
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_phone ON public.orders(phone);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);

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

-- Public / Edge Function order creation
CREATE POLICY "Service or customer can insert orders"
  ON public.orders FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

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

CREATE POLICY "Order items can be inserted with orders"
  ON public.order_items FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- 9.7 artwork_assets
CREATE POLICY "Admins have full access to artwork assets"
  ON public.artwork_assets FOR ALL
  TO authenticated
  USING (public.current_user_is_admin())
  WITH CHECK (public.current_user_is_admin());

CREATE POLICY "Users can view their own artwork"
  ON public.artwork_assets FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Upload authorization can insert artwork assets"
  ON public.artwork_assets FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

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
