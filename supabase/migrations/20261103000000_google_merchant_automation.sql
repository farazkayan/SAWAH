-- SAWAH Contemporary Framing — Database Migration
-- Migration: 20261103000000_google_merchant_automation.sql
-- Purpose:
--   1. Create dedicated Google Merchant Center governance, sync queue/history, and automation settings tables.
--   2. Enforce rights-confirmed approval invariants without modifying public.products or public.product_images.
--   3. Establish strict administrator-only RLS policies and service_role grants.
--   4. Seed tracking state for the already-submitted initial test product (black-hole-event-horizon) idempotently.
--   5. Register Merchant tables in Supabase Realtime publication for live admin dashboard updates.
--
-- SECURITY NOTE:
--   No secrets are stored in this migration. The cron secret must be provisioned
--   separately in Supabase Vault and Edge Function secrets as documented.

-- ==============================================================================
-- 1. GOOGLE MERCHANT PRODUCT CONTROLS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.google_merchant_product_controls (
  product_id UUID PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,

  -- Explicit licensing & approval governance (never auto-approved)
  approved_for_sync BOOLEAN NOT NULL DEFAULT false,
  rights_confirmed BOOLEAN NOT NULL DEFAULT false,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_notes TEXT,

  -- Synchronization state & change detection
  last_synced_at TIMESTAMPTZ,
  last_payload_hash TEXT,
  last_sync_status TEXT NOT NULL DEFAULT 'never'
    CHECK (last_sync_status IN ('never', 'synced', 'failed', 'deleted', 'skipped', 'invalid')),
  last_sync_error TEXT,

  -- Managed resource ownership tracking (required before any automatic delete)
  google_product_name TEXT,
  google_product_input_name TEXT,
  managed_offer_id TEXT,
  managed_by_integration BOOLEAN NOT NULL DEFAULT false,

  -- Latest Google Merchant Center processed status (from products.list)
  google_status TEXT NOT NULL DEFAULT 'unknown'
    CHECK (google_status IN ('unknown', 'pending', 'approved', 'disapproved', 'limited')),
  google_destination_statuses JSONB NOT NULL DEFAULT '[]'::jsonb,
  google_item_level_issues JSONB NOT NULL DEFAULT '[]'::jsonb,
  google_creation_date TIMESTAMPTZ,
  google_last_update_date TIMESTAMPTZ,
  google_expiration_date TIMESTAMPTZ,
  status_checked_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),

  -- Cannot be approved for sync unless rights are explicitly confirmed
  CONSTRAINT chk_merchant_approval_requires_rights
    CHECK (NOT approved_for_sync OR rights_confirmed)
);

CREATE INDEX IF NOT EXISTS idx_gm_controls_approved
  ON public.google_merchant_product_controls (approved_for_sync)
  WHERE approved_for_sync = true;

CREATE INDEX IF NOT EXISTS idx_gm_controls_managed
  ON public.google_merchant_product_controls (managed_by_integration)
  WHERE managed_by_integration = true;

CREATE INDEX IF NOT EXISTS idx_gm_controls_google_status
  ON public.google_merchant_product_controls (google_status);

CREATE INDEX IF NOT EXISTS idx_gm_controls_last_synced
  ON public.google_merchant_product_controls (last_synced_at);

CREATE INDEX IF NOT EXISTS idx_gm_controls_managed_offer_id
  ON public.google_merchant_product_controls (managed_offer_id)
  WHERE managed_offer_id IS NOT NULL;

-- ==============================================================================
-- 2. SYNCHRONIZATION RUNS (PERSISTENT JOB QUEUE & EXECUTION HISTORY)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.google_merchant_sync_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trigger_source TEXT NOT NULL
    CHECK (trigger_source IN ('manual_sync_one', 'manual_sync_all', 'scheduled_cron', 'status_refresh', 'manual_delete')),
  triggered_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'running'
    CHECK (status IN ('queued', 'running', 'completed', 'completed_with_errors', 'failed', 'cancelled')),

  total_items INTEGER NOT NULL DEFAULT 0 CHECK (total_items >= 0),
  processed_items INTEGER NOT NULL DEFAULT 0 CHECK (processed_items >= 0),
  succeeded_count INTEGER NOT NULL DEFAULT 0 CHECK (succeeded_count >= 0),
  skipped_count INTEGER NOT NULL DEFAULT 0 CHECK (skipped_count >= 0),
  invalid_count INTEGER NOT NULL DEFAULT 0 CHECK (invalid_count >= 0),
  failed_count INTEGER NOT NULL DEFAULT 0 CHECK (failed_count >= 0),
  deleted_count INTEGER NOT NULL DEFAULT 0 CHECK (deleted_count >= 0),

  batch_size INTEGER NOT NULL DEFAULT 15 CHECK (batch_size > 0),
  has_more BOOLEAN NOT NULL DEFAULT false,
  summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,

  started_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  finished_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_gm_sync_runs_started_at
  ON public.google_merchant_sync_runs (started_at DESC);

CREATE INDEX IF NOT EXISTS idx_gm_sync_runs_status
  ON public.google_merchant_sync_runs (status);

-- Enforce at most one active running bulk/scheduled synchronization at a time
CREATE UNIQUE INDEX IF NOT EXISTS idx_gm_single_active_bulk_run
  ON public.google_merchant_sync_runs ((1))
  WHERE status = 'running' AND trigger_source IN ('manual_sync_all', 'scheduled_cron');

-- ==============================================================================
-- 3. SYNCHRONIZATION RUN ITEMS (PERSISTENT PER-PRODUCT WORK QUEUE)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.google_merchant_sync_run_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES public.google_merchant_sync_runs(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  offer_id TEXT NOT NULL,
  operation TEXT NOT NULL
    CHECK (operation IN ('upsert', 'delete', 'skip', 'status_refresh')),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'succeeded', 'skipped', 'invalid', 'failed', 'deleted')),
  reason TEXT,
  http_status INTEGER,
  payload_hash TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_gm_run_items_run_status
  ON public.google_merchant_sync_run_items (run_id, status, created_at);

CREATE INDEX IF NOT EXISTS idx_gm_run_items_product
  ON public.google_merchant_sync_run_items (product_id);

-- ==============================================================================
-- 4. AUTOMATION SETTINGS (SINGLETON ROW)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.google_merchant_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  scheduled_sync_enabled BOOLEAN NOT NULL DEFAULT false,
  schedule_cron TEXT NOT NULL DEFAULT '0 20 * * *', -- 02:00 Asia/Dhaka (UTC+6)
  schedule_timezone TEXT NOT NULL DEFAULT 'Asia/Dhaka',
  refresh_window_days INTEGER NOT NULL DEFAULT 25 CHECK (refresh_window_days BETWEEN 1 AND 29),
  batch_size INTEGER NOT NULL DEFAULT 15 CHECK (batch_size BETWEEN 1 AND 50),
  max_concurrency INTEGER NOT NULL DEFAULT 3 CHECK (max_concurrency BETWEEN 1 AND 10),
  last_successful_run_at TIMESTAMPTZ,
  last_run_id UUID REFERENCES public.google_merchant_sync_runs(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

INSERT INTO public.google_merchant_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- ==============================================================================
-- 5. UPDATED_AT TRIGGERS
-- ==============================================================================
DROP TRIGGER IF EXISTS on_gm_controls_updated_at ON public.google_merchant_product_controls;
CREATE TRIGGER on_gm_controls_updated_at
  BEFORE UPDATE ON public.google_merchant_product_controls
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS on_gm_sync_runs_updated_at ON public.google_merchant_sync_runs;
CREATE TRIGGER on_gm_sync_runs_updated_at
  BEFORE UPDATE ON public.google_merchant_sync_runs
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS on_gm_settings_updated_at ON public.google_merchant_settings;
CREATE TRIGGER on_gm_settings_updated_at
  BEFORE UPDATE ON public.google_merchant_settings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ==============================================================================
-- 6. PERMISSIONS & RESTRICTIVE ROW LEVEL SECURITY (ADMIN-ONLY)
-- ==============================================================================
REVOKE ALL ON TABLE public.google_merchant_product_controls FROM anon;
REVOKE ALL ON TABLE public.google_merchant_sync_runs FROM anon;
REVOKE ALL ON TABLE public.google_merchant_sync_run_items FROM anon;
REVOKE ALL ON TABLE public.google_merchant_settings FROM anon;

GRANT SELECT, INSERT, UPDATE ON TABLE public.google_merchant_product_controls TO authenticated;
GRANT SELECT ON TABLE public.google_merchant_sync_runs TO authenticated;
GRANT SELECT ON TABLE public.google_merchant_sync_run_items TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.google_merchant_settings TO authenticated;

GRANT ALL ON TABLE public.google_merchant_product_controls TO service_role;
GRANT ALL ON TABLE public.google_merchant_sync_runs TO service_role;
GRANT ALL ON TABLE public.google_merchant_sync_run_items TO service_role;
GRANT ALL ON TABLE public.google_merchant_settings TO service_role;

ALTER TABLE public.google_merchant_product_controls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.google_merchant_sync_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.google_merchant_sync_run_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.google_merchant_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin full access gm controls" ON public.google_merchant_product_controls;
CREATE POLICY "Admin full access gm controls" ON public.google_merchant_product_controls
  FOR ALL TO authenticated
  USING (public.current_user_is_admin())
  WITH CHECK (public.current_user_is_admin());

DROP POLICY IF EXISTS "Admin read gm sync runs" ON public.google_merchant_sync_runs;
CREATE POLICY "Admin read gm sync runs" ON public.google_merchant_sync_runs
  FOR SELECT TO authenticated
  USING (public.current_user_is_admin());

DROP POLICY IF EXISTS "Admin read gm sync run items" ON public.google_merchant_sync_run_items;
CREATE POLICY "Admin read gm sync run items" ON public.google_merchant_sync_run_items
  FOR SELECT TO authenticated
  USING (public.current_user_is_admin());

DROP POLICY IF EXISTS "Admin manage gm settings" ON public.google_merchant_settings;
CREATE POLICY "Admin manage gm settings" ON public.google_merchant_settings
  FOR ALL TO authenticated
  USING (public.current_user_is_admin())
  WITH CHECK (public.current_user_is_admin());

-- ==============================================================================
-- 7. PRESERVE ALREADY-SUBMITTED INITIAL TEST PRODUCT (IDEMPOTENT)
-- ==============================================================================
-- Preserves tracking for `black-hole-event-horizon` (already submitted with HTTP 200)
-- so it is recognized as managed and never uploaded as a duplicate.
INSERT INTO public.google_merchant_product_controls (
  product_id,
  approved_for_sync,
  rights_confirmed,
  reviewed_at,
  review_notes,
  last_synced_at,
  last_sync_status,
  google_product_name,
  google_product_input_name,
  managed_offer_id,
  managed_by_integration,
  google_status
)
SELECT
  p.id,
  true,
  true,
  timezone('utc'::text, now()),
  'Initial verified test product submitted during Stage-1 integration.',
  timezone('utc'::text, now()),
  'synced',
  'accounts/5910526192/products/en~BD~' || p.slug,
  'accounts/5910526192/productInputs/en~BD~' || p.slug,
  p.slug,
  true,
  'pending'
FROM public.products p
WHERE p.id = '4ee6bf7b-50f3-4bef-97f9-1c758af52aac'
ON CONFLICT (product_id) DO NOTHING;

-- ==============================================================================
-- 8. REALTIME PUBLICATION REGISTRATION
-- ==============================================================================
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.google_merchant_product_controls;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.google_merchant_sync_runs;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;

  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.google_merchant_settings;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END;
$$;
