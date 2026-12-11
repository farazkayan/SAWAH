-- ==============================================================================
-- SAWAH: Legal Consent Tracking & Customer Photograph Security Migration
-- Migration: 20261211000000_legal_consent_and_artwork_security.sql
-- ==============================================================================
-- Non-destructive, additive migration:
-- 1. Adds auditable legal consent columns to public.orders (terms_accepted,
--    terms_version, privacy_version, terms_accepted_at, photo_rights_confirmed).
-- 2. Updates public.create_order_atomic to persist legal consent metadata
--    while maintaining SECURITY DEFINER + service_role-only execution.
-- 3. Adds artwork deletion audit columns (deleted_by, deletion_reason) and
--    tightens default artwork_assets.retention_until from 1 year to 45 days.
-- 4. Adds an index on order_items(custom_artwork_id) for safe active-order
--    protection during automated artwork retention cleanup.
-- 5. Fixes zero-argument public.is_admin() reference in sync_collection_products
--    to call public.current_user_is_admin().
-- ==============================================================================

-- 1. Legal Consent Columns on Orders (backwards-compatible defaults for existing rows)
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS terms_accepted BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS terms_version TEXT,
  ADD COLUMN IF NOT EXISTS privacy_version TEXT,
  ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS photo_rights_confirmed BOOLEAN NOT NULL DEFAULT false;

-- 2. Artwork Deletion Audit Columns & Minimized Default Retention Window (45 days)
ALTER TABLE public.artwork_assets
  ADD COLUMN IF NOT EXISTS deleted_by TEXT,
  ADD COLUMN IF NOT EXISTS deletion_reason TEXT;

ALTER TABLE public.artwork_assets
  ALTER COLUMN retention_until SET DEFAULT (now() + interval '45 days');

-- 3. Fast lookup of linked order items during active-order retention protection
CREATE INDEX IF NOT EXISTS idx_order_items_custom_artwork_id
  ON public.order_items (custom_artwork_id)
  WHERE custom_artwork_id IS NOT NULL;

-- 4. Update create_order_atomic to persist legal consent metadata atomically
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
      IF p_payload_hash IS NOT NULL AND existing_hash IS NOT NULL AND existing_hash <> p_payload_hash THEN
        RAISE EXCEPTION 'Idempotency conflict: key % was already used with a different order payload', p_idempotency_key
          USING ERRCODE = '23505';
      END IF;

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

  -- 4. Insert Parent Order (including legal consent evidence)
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
    idempotency_payload_hash,
    terms_accepted,
    terms_version,
    privacy_version,
    terms_accepted_at,
    photo_rights_confirmed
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
    p_payload_hash,
    COALESCE((p_order->>'terms_accepted')::boolean, false),
    p_order->>'terms_version',
    p_order->>'privacy_version',
    CASE WHEN (p_order->>'terms_accepted_at') IS NOT NULL AND (p_order->>'terms_accepted_at') <> ''
         THEN (p_order->>'terms_accepted_at')::timestamptz ELSE NULL END,
    COALESCE((p_order->>'photo_rights_confirmed')::boolean, false)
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

REVOKE ALL ON FUNCTION public.create_order_atomic(jsonb, jsonb, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_order_atomic(jsonb, jsonb, text, text) TO service_role;

-- 5. Fix zero-argument public.is_admin() bug in sync_collection_products
CREATE OR REPLACE FUNCTION public.sync_collection_products(
  p_collection_id UUID,
  p_product_ids UUID[]
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_is_purchasable BOOLEAN;
  v_status TEXT;
  v_published_count INTEGER;
  v_idx INTEGER := 0;
  v_pid UUID;
BEGIN
  IF NOT public.current_user_is_admin() THEN
    RAISE EXCEPTION 'Administrative authorization required.';
  END IF;

  SELECT is_purchasable, status INTO v_is_purchasable, v_status
  FROM public.collections
  WHERE id = p_collection_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Collection % not found.', p_collection_id;
  END IF;

  IF v_is_purchasable AND v_status = 'published' THEN
    SELECT COUNT(*) INTO v_published_count
    FROM public.products
    WHERE id = ANY(COALESCE(p_product_ids, ARRAY[]::UUID[]))
      AND status = 'published';

    IF v_published_count < 2 THEN
      RAISE EXCEPTION 'Published purchasable collection must contain at least 2 published frames. Found: %', v_published_count;
    END IF;
  END IF;

  DELETE FROM public.collection_products
  WHERE collection_id = p_collection_id;

  IF p_product_ids IS NOT NULL THEN
    FOREACH v_pid IN ARRAY p_product_ids LOOP
      INSERT INTO public.collection_products (collection_id, product_id, sort_order)
      VALUES (p_collection_id, v_pid, v_idx)
      ON CONFLICT (collection_id, product_id) DO UPDATE SET sort_order = EXCLUDED.sort_order;
      v_idx := v_idx + 1;
    END LOOP;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_collection_products(UUID, UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sync_collection_products(UUID, UUID[]) TO authenticated;
