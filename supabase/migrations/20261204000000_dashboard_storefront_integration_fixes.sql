-- ==============================================================================
-- SAWAH: Dashboard <-> Storefront Integration Remediation Migration
-- ==============================================================================
-- Non-destructive, additive migration:
-- 1. Aligns validate_purchasable_collection_on_publish() with SAWAH's >= 2 frames
--    multi-frame bundle pricing model used by CollectionEditor, Storefront, and
--    order-operations (previously restricted to strictly 2 frames).
-- 2. Adds an atomic admin RPC public.sync_collection_products(UUID, UUID[]) so
--    collection membership updates can be executed in a single transaction.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.validate_purchasable_collection_on_publish()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_published_count INTEGER;
BEGIN
  IF NEW.is_purchasable AND NEW.status = 'published' THEN
    SELECT COUNT(*) INTO v_published_count
    FROM public.collection_products cp
    JOIN public.products p ON p.id = cp.product_id
    WHERE cp.collection_id = NEW.id AND p.status = 'published';

    IF v_published_count < 2 THEN
      RAISE EXCEPTION 'A purchasable collection must contain at least 2 published frames before it can be published. Found: %', v_published_count;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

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
  IF NOT public.is_admin() THEN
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
