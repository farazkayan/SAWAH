-- SAWAH Contemporary Framing — Database Migration
-- Migration: 20261101000000_catalog_management.sql
-- Purpose:
--   1. Make saved_cart_items.selected_mat nullable (backwards compatibility for mat removal).
--   2. Create catalog types, products, product_images, collections, and collection_products.
--   3. Implement concurrency-safe primary image integrity triggers and reorder_product_images RPC.
--   4. Establish strict RLS policies and table-level grants.
--   5. Seed initial products, collections, and associations idempotently with deterministic UUIDs.
--   6. Register catalog tables with Supabase Realtime publication.

-- ============================================================================== 
-- 1. SAVED CART ITEMS BACKWARDS COMPATIBILITY
-- ============================================================================== 
ALTER TABLE public.saved_cart_items
  ALTER COLUMN selected_mat DROP NOT NULL;

-- ============================================================================== 
-- 2. CATALOG ENUMS & DOMAIN TYPES
-- ============================================================================== 
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'catalog_item_status') THEN
    CREATE TYPE public.catalog_item_status AS ENUM ('draft', 'published', 'archived');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'frame_finish_type') THEN
    CREATE TYPE public.frame_finish_type AS ENUM ('black', 'white');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'frame_orientation_type') THEN
    CREATE TYPE public.frame_orientation_type AS ENUM ('portrait', 'landscape');
  END IF;
END;
$$;

-- ============================================================================== 
-- 3. CATALOG TABLES
-- ============================================================================== 

-- 3.1 Products Table
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT,
  description TEXT NOT NULL DEFAULT '',
  base_price INTEGER NOT NULL DEFAULT 499 CHECK (base_price >= 0),
  status public.catalog_item_status NOT NULL DEFAULT 'draft',
  
  -- Structured specifications
  dimensions TEXT,
  finish public.frame_finish_type,
  orientation public.frame_orientation_type,
  profile_depth TEXT,
  profile_width TEXT,
  glazing TEXT,
  weight_estimate TEXT,
  featured BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,

  attributes JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_products_slug ON public.products(slug);
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_products_sort ON public.products(sort_order);

-- 3.2 Product Images Table
CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  content_type TEXT NOT NULL DEFAULT 'image/webp',
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  width INTEGER,
  height INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_product_images_product ON public.product_images(product_id, display_order);
CREATE UNIQUE INDEX IF NOT EXISTS idx_single_primary_image_per_product 
  ON public.product_images (product_id) 
  WHERE (is_primary = true);

-- 3.3 Collections Table
CREATE TABLE IF NOT EXISTS public.collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  tagline TEXT,
  description TEXT NOT NULL DEFAULT '',
  lead_story TEXT,
  curatorial_note TEXT,
  cover_image_key TEXT,
  status public.catalog_item_status NOT NULL DEFAULT 'draft',
  featured BOOLEAN NOT NULL DEFAULT false,
  is_purchasable BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_collections_slug ON public.collections(slug);
CREATE INDEX IF NOT EXISTS idx_collections_status ON public.collections(status);
CREATE INDEX IF NOT EXISTS idx_collections_sort ON public.collections(sort_order);

-- 3.4 Collection Products Junction Table
CREATE TABLE IF NOT EXISTS public.collection_products (
  collection_id UUID NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (collection_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_col_prods_collection ON public.collection_products(collection_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_col_prods_product ON public.collection_products(product_id);

-- ============================================================================== 
-- 4. TIMESTAMPS & INTEGRITY TRIGGERS
-- ============================================================================== 

-- 4.1 Automated updated_at trigger
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_products_updated_at ON public.products;
CREATE TRIGGER on_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS on_collections_updated_at ON public.collections;
CREATE TRIGGER on_collections_updated_at
  BEFORE UPDATE ON public.collections
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 4.2 Product Image Before Upsert (Lock parent row & demote previous primary)
CREATE OR REPLACE FUNCTION public.handle_product_image_before_upsert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_has_other_primary BOOLEAN;
  v_image_count INTEGER;
BEGIN
  -- Disallow transferring images between products
  IF TG_OP = 'UPDATE' AND NEW.product_id <> OLD.product_id THEN
    RAISE EXCEPTION 'Transferring an image to another product is prohibited';
  END IF;

  -- Row lock parent product to prevent concurrent race conditions
  PERFORM id FROM public.products WHERE id = NEW.product_id FOR UPDATE;

  IF TG_OP = 'INSERT' THEN
    SELECT COUNT(*), EXISTS(SELECT 1 FROM public.product_images WHERE product_id = NEW.product_id AND is_primary = true)
    INTO v_image_count, v_has_other_primary
    FROM public.product_images
    WHERE product_id = NEW.product_id;

    -- If this is the first image for the product, force it to be primary
    IF v_image_count = 0 THEN
      NEW.is_primary := true;
    ELSIF NEW.is_primary AND v_has_other_primary THEN
      -- Demote existing primary before inserting new primary
      UPDATE public.product_images
      SET is_primary = false
      WHERE product_id = NEW.product_id AND is_primary = true;
    END IF;

  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.is_primary AND NOT OLD.is_primary THEN
      -- Demote previous primary image
      UPDATE public.product_images
      SET is_primary = false
      WHERE product_id = NEW.product_id AND id <> NEW.id AND is_primary = true;
    ELSIF NOT NEW.is_primary AND OLD.is_primary THEN
      -- Prevent unsetting primary without designating another image as primary
      RAISE EXCEPTION 'Cannot demote the primary image directly. Set another image as primary instead.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_product_images_before_upsert ON public.product_images;
CREATE TRIGGER on_product_images_before_upsert
  BEFORE INSERT OR UPDATE ON public.product_images
  FOR EACH ROW EXECUTE FUNCTION public.handle_product_image_before_upsert();

-- 4.3 Product Image After Delete (Promote next image)
CREATE OR REPLACE FUNCTION public.handle_product_image_after_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_next_id UUID;
BEGIN
  -- If deleted image was primary, promote image with lowest display_order
  IF OLD.is_primary THEN
    PERFORM id FROM public.products WHERE id = OLD.product_id FOR UPDATE;

    SELECT id INTO v_next_id
    FROM public.product_images
    WHERE product_id = OLD.product_id
    ORDER BY display_order ASC, created_at ASC
    LIMIT 1;

    IF v_next_id IS NOT NULL THEN
      UPDATE public.product_images
      SET is_primary = true
      WHERE id = v_next_id;
    END IF;
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS on_product_images_after_delete ON public.product_images;
CREATE TRIGGER on_product_images_after_delete
  AFTER DELETE ON public.product_images
  FOR EACH ROW EXECUTE FUNCTION public.handle_product_image_after_delete();

-- 4.4 Purchasable Collection Publishing Validation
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

    IF v_published_count <> 2 THEN
      RAISE EXCEPTION 'A purchasable collection must contain exactly 2 published frames before it can be published. Found: %', v_published_count;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_collections_validate_purchasable ON public.collections;
CREATE TRIGGER on_collections_validate_purchasable
  BEFORE INSERT OR UPDATE ON public.collections
  FOR EACH ROW EXECUTE FUNCTION public.validate_purchasable_collection_on_publish();

-- 4.5 Prevent Unpublishing or Deleting a Product in an Active Published Bundle
CREATE OR REPLACE FUNCTION public.prevent_unpublishing_bundle_product()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_bundle_title TEXT;
BEGIN
  IF (TG_OP = 'DELETE' OR (TG_OP = 'UPDATE' AND NEW.status <> 'published' AND OLD.status = 'published')) THEN
    SELECT c.title INTO v_bundle_title
    FROM public.collections c
    JOIN public.collection_products cp ON cp.collection_id = c.id
    WHERE cp.product_id = OLD.id
      AND c.is_purchasable = true
      AND c.status = 'published'
    LIMIT 1;

    IF v_bundle_title IS NOT NULL THEN
      RAISE EXCEPTION 'Cannot archive, unpublish, or delete product "%" because it is a member of the active published bundle "%". Unpublish or modify the bundle first.', OLD.name, v_bundle_title;
    END IF;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS on_products_prevent_unpublish_bundle_member ON public.products;
CREATE TRIGGER on_products_prevent_unpublish_bundle_member
  BEFORE UPDATE OR DELETE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.prevent_unpublishing_bundle_product();

-- ============================================================================== 
-- 5. REORDER RPC (HARDENED SECURITY DEFINER)
-- ============================================================================== 
CREATE OR REPLACE FUNCTION public.reorder_product_images(
  p_product_id UUID,
  p_image_ids UUID[]
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_total_images INTEGER;
  v_array_length INTEGER;
  v_distinct_count INTEGER;
  v_invalid_count INTEGER;
  v_idx INTEGER;
BEGIN
  -- 1. Authorization check
  IF NOT public.current_user_is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Administrator privileges required';
  END IF;

  -- 2. Lock parent product
  PERFORM id FROM public.products WHERE id = p_product_id FOR UPDATE;

  -- 3. Query existing image count
  SELECT COUNT(*) INTO v_total_images
  FROM public.product_images
  WHERE product_id = p_product_id;

  -- If product has zero images and array is empty or null, return safely
  IF v_total_images = 0 THEN
    RETURN;
  END IF;

  IF p_image_ids IS NULL THEN
    RAISE EXCEPTION 'Image ID array cannot be null';
  END IF;

  v_array_length := array_length(p_image_ids, 1);

  -- 4. Verify array length matches current image count
  IF v_array_length <> v_total_images THEN
    RAISE EXCEPTION 'Reorder array contains % IDs but product has % images', v_array_length, v_total_images;
  END IF;

  -- 5. Verify no duplicates in submitted array
  SELECT COUNT(DISTINCT id_val) INTO v_distinct_count
  FROM unnest(p_image_ids) AS id_val;

  IF v_distinct_count <> v_array_length THEN
    RAISE EXCEPTION 'Reorder array contains duplicate image IDs';
  END IF;

  -- 6. Verify all submitted IDs belong to this product
  SELECT COUNT(*) INTO v_invalid_count
  FROM unnest(p_image_ids) AS id_val
  WHERE NOT EXISTS (
    SELECT 1 FROM public.product_images
    WHERE id = id_val AND product_id = p_product_id
  );

  IF v_invalid_count > 0 THEN
    RAISE EXCEPTION 'One or more image IDs do not belong to the specified product';
  END IF;

  -- 7. Update sequence atomically (0-indexed contiguous)
  FOR v_idx IN 1..v_array_length LOOP
    UPDATE public.product_images
    SET display_order = v_idx - 1
    WHERE id = p_image_ids[v_idx];
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.reorder_product_images(UUID, UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reorder_product_images(UUID, UUID[]) TO authenticated;

-- ============================================================================== 
-- 6. PERMISSIONS & ROW LEVEL SECURITY (RLS)
-- ============================================================================== 

-- Explicit table-level grants
GRANT SELECT ON TABLE public.products TO anon, authenticated;
GRANT SELECT ON TABLE public.product_images TO anon, authenticated;
GRANT SELECT ON TABLE public.collections TO anon, authenticated;
GRANT SELECT ON TABLE public.collection_products TO anon, authenticated;

GRANT INSERT, UPDATE, DELETE ON TABLE public.products TO authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.product_images TO authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.collections TO authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.collection_products TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- Enable RLS
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_products ENABLE ROW LEVEL SECURITY;

-- 6.1 Public Read Policies
DROP POLICY IF EXISTS "Public read published products" ON public.products;
CREATE POLICY "Public read published products" ON public.products
  FOR SELECT TO anon, authenticated
  USING (status = 'published');

DROP POLICY IF EXISTS "Public read published product images" ON public.product_images;
CREATE POLICY "Public read published product images" ON public.product_images
  FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.products p
    WHERE p.id = product_images.product_id AND p.status = 'published'
  ));

DROP POLICY IF EXISTS "Public read published collections" ON public.collections;
CREATE POLICY "Public read published collections" ON public.collections
  FOR SELECT TO anon, authenticated
  USING (status = 'published');

-- Public relationship visible ONLY when BOTH collection AND product are published
DROP POLICY IF EXISTS "Public read published collection products" ON public.collection_products;
CREATE POLICY "Public read published collection products" ON public.collection_products
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.collections c
      WHERE c.id = collection_products.collection_id AND c.status = 'published'
    )
    AND
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = collection_products.product_id AND p.status = 'published'
    )
  );

-- 6.2 Administrator Full Access Policies (USING and WITH CHECK enforce admin identity via JWT)
DROP POLICY IF EXISTS "Admin full access products" ON public.products;
CREATE POLICY "Admin full access products" ON public.products
  FOR ALL TO authenticated
  USING (public.current_user_is_admin())
  WITH CHECK (public.current_user_is_admin());

DROP POLICY IF EXISTS "Admin full access product images" ON public.product_images;
CREATE POLICY "Admin full access product images" ON public.product_images
  FOR ALL TO authenticated
  USING (public.current_user_is_admin())
  WITH CHECK (public.current_user_is_admin());

DROP POLICY IF EXISTS "Admin full access collections" ON public.collections;
CREATE POLICY "Admin full access collections" ON public.collections
  FOR ALL TO authenticated
  USING (public.current_user_is_admin())
  WITH CHECK (public.current_user_is_admin());

DROP POLICY IF EXISTS "Admin full access collection products" ON public.collection_products;
CREATE POLICY "Admin full access collection products" ON public.collection_products
  FOR ALL TO authenticated
  USING (public.current_user_is_admin())
  WITH CHECK (public.current_user_is_admin());

-- ============================================================================== 
-- 7. IDEMPOTENT CATALOG SEEDING (DETERMINISTIC UUIDS)
-- ============================================================================== 

-- 7.1 Seed Products
INSERT INTO public.products (
  id, slug, name, tagline, description, base_price, status, dimensions, finish, orientation, profile_depth, profile_width, glazing, weight_estimate, featured, sort_order, attributes
) VALUES
(
  'e1a10001-0000-0000-0000-000000000001',
  'a4-black-portrait',
  'A4 Black Frame · Portrait',
  'Matte charcoal architectural profile · 210 × 297 mm',
  'Handcrafted with care by Sawah. Contemporary A4 portrait frame in velvety matte charcoal black. Designed with clean architectural sightlines, clear optical acrylic glazing, and balanced margins to complement photography, drawings, and prints.',
  499,
  'published',
  '210 × 297 mm',
  'black',
  'portrait',
  '24mm',
  '20mm',
  'Clear Optical Acrylic Glazing',
  '1.1 kg',
  true,
  1,
  '{"materials": ["Contemporary Architectural Profile", "Matte Charcoal Finish", "Clear Optical Acrylic Glazing", "Dual Brass D-Ring Hardware"], "timberOrigin": "Contemporary architectural profile handcrafted with care", "hangingSystem": "Heavy-gauge braided wire with dual brass D-rings installed for portrait hanging"}'::jsonb
),
(
  'e1a10001-0000-0000-0000-000000000002',
  'a4-black-landscape',
  'A4 Black Frame · Landscape',
  'Matte charcoal architectural profile · 297 × 210 mm',
  'Handcrafted with care by Sawah. Contemporary A4 landscape frame in velvety matte charcoal black. Proportioned specifically for horizontal prints, architectural drawings, and photography with clean mitered corners.',
  499,
  'published',
  '297 × 210 mm',
  'black',
  'landscape',
  '24mm',
  '20mm',
  'Clear Optical Acrylic Glazing',
  '1.1 kg',
  true,
  2,
  '{"materials": ["Contemporary Architectural Profile", "Matte Charcoal Finish", "Clear Optical Acrylic Glazing", "Dual Brass D-Ring Hardware"], "timberOrigin": "Contemporary architectural profile handcrafted with care", "hangingSystem": "Heavy-gauge braided wire with dual brass D-rings installed for landscape hanging"}'::jsonb
),
(
  'e1a10001-0000-0000-0000-000000000003',
  'a4-white-portrait',
  'A4 White Frame · Portrait',
  'Studio satin white profile · 210 × 297 mm',
  'Handcrafted with care by Sawah. Airy A4 portrait frame in quiet studio white. Softens visual boundaries and reflects ambient light, creating an open, understated presentation for artwork, sketches, and botanical prints.',
  499,
  'published',
  '210 × 297 mm',
  'white',
  'portrait',
  '24mm',
  '20mm',
  'Clear Optical Acrylic Glazing',
  '1.1 kg',
  true,
  3,
  '{"materials": ["Contemporary Architectural Profile", "Studio Satin White Finish", "Clear Optical Acrylic Glazing", "Dual Brass D-Ring Hardware"], "timberOrigin": "Contemporary architectural profile handcrafted with care", "hangingSystem": "Heavy-gauge braided wire with dual brass D-rings installed for portrait hanging"}'::jsonb
),
(
  'e1a10001-0000-0000-0000-000000000004',
  'a4-white-landscape',
  'A4 White Frame · Landscape',
  'Studio satin white profile · 297 × 210 mm',
  'Handcrafted with care by Sawah. Airy A4 landscape frame in quiet studio white. Designed for horizontal artwork, photographs, and sketches where a luminous, uncluttered border complements the scene.',
  499,
  'published',
  '297 × 210 mm',
  'white',
  'landscape',
  '24mm',
  '20mm',
  'Clear Optical Acrylic Glazing',
  '1.1 kg',
  true,
  4,
  '{"materials": ["Contemporary Architectural Profile", "Studio Satin White Finish", "Clear Optical Acrylic Glazing", "Dual Brass D-Ring Hardware"], "timberOrigin": "Contemporary architectural profile handcrafted with care", "hangingSystem": "Heavy-gauge braided wire with dual brass D-rings installed for landscape hanging"}'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  tagline = EXCLUDED.tagline,
  description = EXCLUDED.description,
  base_price = EXCLUDED.base_price,
  status = EXCLUDED.status,
  dimensions = EXCLUDED.dimensions,
  finish = EXCLUDED.finish,
  orientation = EXCLUDED.orientation,
  featured = EXCLUDED.featured,
  attributes = EXCLUDED.attributes;

-- 7.2 Seed Collections
-- Purchasable bundles are inserted/upserted as drafts first. Their publishing
-- validation requires two published member products, but those memberships
-- cannot exist until section 7.3 has inserted the junction rows.
INSERT INTO public.collections (
  id, slug, title, tagline, description, lead_story, curatorial_note, status, featured, is_purchasable, sort_order
) VALUES
(
  'c1a10001-0000-0000-0000-000000000001',
  'black-collection',
  'The Black Collection',
  'Matte charcoal black frames',
  'Two A4 frames in matte black — one portrait, one landscape. Designed to hang together as a pair.',
  'The Black Collection pairs one portrait and one landscape A4 frame in matte charcoal black. Together, they create a balanced diptych for photographs, sketches, and prints.',
  'Recommended hanging: hang portrait and landscape frames 50mm apart at eye level (around 145cm from the floor).',
  'draft',
  true,
  true, -- Diptych bundle purchasable; publish after its two products are linked
  1
),
(
  'c1a10001-0000-0000-0000-000000000002',
  'white-collection',
  'The White Collection',
  'Studio satin white frames',
  'Two A4 frames in studio white — one portrait, one landscape. Bright and subtle on any wall.',
  'The White Collection pairs one portrait and one landscape A4 frame in studio satin white. The subtle finish lets your photos stand out with a soft, clean border.',
  'Recommended hanging: hang portrait and landscape frames 50mm apart at eye level (around 145cm from the floor).',
  'draft',
  true,
  true, -- Diptych bundle purchasable; publish after its two products are linked
  2
),
(
  'c1a10001-0000-0000-0000-000000000003',
  'portrait-gallery',
  'Portrait Gallery',
  'Vertical 210 × 297 mm frames',
  'Two vertical A4 frames — one in matte black and one in studio white.',
  'The Portrait Gallery pairs two vertical A4 frames: one in matte black and one in studio white. Hang them side by side or across adjoining walls.',
  'Recommended hanging: hang side by side with 50mm spacing to balance the black and white finishes.',
  'published',
  true,
  false, -- Thematic curation only (not a single bundle)
  3
),
(
  'c1a10001-0000-0000-0000-000000000004',
  'landscape-editions',
  'Landscape Editions',
  'Horizontal 297 × 210 mm frames',
  'Two horizontal A4 frames — one in matte black and one in studio white.',
  'The Landscape Editions pairs two horizontal A4 frames in matte black and studio white, ideal for wide prints, architectural drawings, and panorama photos.',
  'Recommended hanging: hang side by side or stacked vertically with 50mm spacing above a desk or console.',
  'published',
  true,
  false, -- Thematic curation only (not a single bundle)
  4
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  tagline = EXCLUDED.tagline,
  description = EXCLUDED.description,
  lead_story = EXCLUDED.lead_story,
  curatorial_note = EXCLUDED.curatorial_note,
  -- Keep purchasable bundles in draft until their memberships are seeded.
  -- Non-purchasable editorial collections retain their configured status.
  status = CASE
    WHEN EXCLUDED.is_purchasable THEN 'draft'::public.catalog_item_status
    ELSE EXCLUDED.status
  END,
  is_purchasable = EXCLUDED.is_purchasable;

-- 7.3 Seed Collection Products Junction
INSERT INTO public.collection_products (collection_id, product_id, sort_order) VALUES
-- The Black Collection (1 Portrait + 1 Landscape Black)
('c1a10001-0000-0000-0000-000000000001', 'e1a10001-0000-0000-0000-000000000001', 0),
('c1a10001-0000-0000-0000-000000000001', 'e1a10001-0000-0000-0000-000000000002', 1),
-- The White Collection (1 Portrait + 1 Landscape White)
('c1a10001-0000-0000-0000-000000000002', 'e1a10001-0000-0000-0000-000000000003', 0),
('c1a10001-0000-0000-0000-000000000002', 'e1a10001-0000-0000-0000-000000000004', 1),
-- Portrait Gallery (1 Black + 1 White Portrait)
('c1a10001-0000-0000-0000-000000000003', 'e1a10001-0000-0000-0000-000000000001', 0),
('c1a10001-0000-0000-0000-000000000003', 'e1a10001-0000-0000-0000-000000000003', 1),
-- Landscape Editions (1 Black + 1 White Landscape)
('c1a10001-0000-0000-0000-000000000004', 'e1a10001-0000-0000-0000-000000000002', 0),
('c1a10001-0000-0000-0000-000000000004', 'e1a10001-0000-0000-0000-000000000004', 1)
ON CONFLICT (collection_id, product_id) DO NOTHING;

-- 7.4 Publish purchasable bundles only after their two published products
-- have been inserted into collection_products. The validation trigger now
-- sees exactly two published frames for each bundle.
UPDATE public.collections
SET status = 'published'
WHERE id IN (
  'c1a10001-0000-0000-0000-000000000001',
  'c1a10001-0000-0000-0000-000000000002'
)
AND is_purchasable = true;

-- ============================================================================== 
-- 8. REALTIME REGISTRATION
-- ============================================================================== 
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.product_images;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.collections;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.collection_products;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END;
$$;
