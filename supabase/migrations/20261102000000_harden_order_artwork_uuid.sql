-- SAWAH Contemporary Framing — Database Migration
-- Migration: 20261102000000_harden_order_artwork_uuid.sql
-- Purpose:
--   Update create_order_atomic to safeguard custom_artwork_id casting against non-UUID inputs
--   (such as ephemeral client/local fallback IDs 'local-...' or 'art_...').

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
