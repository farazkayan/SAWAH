-- SAWAH Contemporary Framing — Database Migration
-- Migration: 20261031010000_customer_order_tracking.sql
-- Purpose:
--   1. Replace orders_status_check with expanded 6-stage lifecycle and terminal states.
--   2. Add tracking_number and courier columns to public.orders.
--   3. Create immutable public.order_status_history table with ON DELETE RESTRICT (audit retention).
--   4. Revoke all permissions on history table from PUBLIC, anon, authenticated; grant SELECT to authenticated, ALL to service_role.
--   5. Harden existing admin authorization functions with SET search_path = ''.
--   6. Implement secure trigger function (SET search_path = '') utilizing public.current_user_is_admin().
--   7. Revoke direct EXECUTE on trigger function from PUBLIC, anon, authenticated; grant to service_role.
--   8. Register order_status_history with Supabase Realtime publication.
--   9. Idempotently backfill single historical snapshot per existing order using original timestamps.

-- ==============================================================================
-- 1. EXPAND ORDER STATUS CHECK CONSTRAINT & METADATA COLUMNS
-- ==============================================================================
ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_status_check;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_status_check CHECK (
    status IN (
      'Pending',
      'Confirmed',
      'Processing',
      'Shipped',
      'Out for Delivery',
      'Delivered',
      'Completed',
      'Cancelled',
      'Refunded'
    )
  );

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS tracking_number TEXT,
  ADD COLUMN IF NOT EXISTS courier TEXT;

-- ==============================================================================
-- 2. HARDEN EXISTING ADMIN HELPER FUNCTIONS (SET search_path = '')
-- ==============================================================================
ALTER FUNCTION public.current_user_is_admin()
  SET search_path = '';

ALTER FUNCTION public.is_admin(uuid)
  SET search_path = '';

-- ==============================================================================
-- 3. CREATE IMMUTABLE ORDER STATUS HISTORY TABLE (ON DELETE RESTRICT)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  status TEXT NOT NULL,
  notes TEXT,
  tracking_number TEXT,
  courier TEXT,
  actor TEXT NOT NULL DEFAULT 'system', -- 'system', 'admin', 'customer', 'migration_backfill'
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX IF NOT EXISTS idx_order_status_history_order_id ON public.order_status_history(order_id);
CREATE INDEX IF NOT EXISTS idx_order_status_history_created_at ON public.order_status_history(created_at);

-- ==============================================================================
-- 4. PERMISSIONS & ROW LEVEL SECURITY (RLS)
-- ==============================================================================
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;

-- Revoke all table-level modification rights from PUBLIC, anon, and authenticated roles
REVOKE ALL ON TABLE public.order_status_history FROM PUBLIC, anon, authenticated;

-- Explicitly allow authenticated users to SELECT (filtered via RLS policies below)
GRANT SELECT ON TABLE public.order_status_history TO authenticated;

-- Service role retains full administrative access
GRANT ALL ON TABLE public.order_status_history TO service_role;

-- 4.1 Admin Policy (SELECT ONLY)
DROP POLICY IF EXISTS "Admins have full access to order status history" ON public.order_status_history;
CREATE POLICY "Admins have full access to order status history"
  ON public.order_status_history
  FOR SELECT
  TO authenticated
  USING (public.current_user_is_admin());

-- 4.2 Customer Policy (SELECT ONLY - Own Orders)
DROP POLICY IF EXISTS "Customers can view history of their own orders" ON public.order_status_history;
CREATE POLICY "Customers can view history of their own orders"
  ON public.order_status_history FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE orders.id = order_status_history.order_id
        AND orders.user_id = auth.uid()
    )
  );

-- ==============================================================================
-- 5. SECURE STATUS CHANGE TRIGGER (SECURITY DEFINER with empty search_path)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.fn_record_order_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor TEXT := 'system';
  v_actor_id UUID;
BEGIN
  -- Authoritatively derive actor identity strictly from trusted database session context
  v_actor_id := auth.uid();

  IF v_actor_id IS NOT NULL THEN
    IF public.current_user_is_admin() THEN
      v_actor := 'admin';
    ELSE
      v_actor := 'customer';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.order_status_history (
      order_id,
      status,
      notes,
      tracking_number,
      courier,
      actor,
      actor_id,
      created_at
    ) VALUES (
      NEW.id,
      NEW.status,
      'Order created',
      NEW.tracking_number,
      NEW.courier,
      v_actor,
      v_actor_id,
      pg_catalog.now()
    );
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.status IS DISTINCT FROM NEW.status OR
       OLD.tracking_number IS DISTINCT FROM NEW.tracking_number OR
       OLD.courier IS DISTINCT FROM NEW.courier THEN

      INSERT INTO public.order_status_history (
        order_id,
        status,
        notes,
        tracking_number,
        courier,
        actor,
        actor_id,
        created_at
      ) VALUES (
        NEW.id,
        NEW.status,
        CASE
          WHEN OLD.status IS DISTINCT FROM NEW.status THEN 'Status updated from ' || OLD.status || ' to ' || NEW.status
          ELSE 'Tracking details updated'
        END,
        NEW.tracking_number,
        NEW.courier,
        v_actor,
        v_actor_id,
        pg_catalog.now()
      );
    END IF;
    RETURN NEW;
  END IF;
  RETURN NEW;
END;
$$;

-- Explicitly revoke direct EXECUTE from PUBLIC, anon, and authenticated
REVOKE EXECUTE ON FUNCTION public.fn_record_order_status_change() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_record_order_status_change() TO service_role;

DROP TRIGGER IF EXISTS trg_orders_status_history ON public.orders;
CREATE TRIGGER trg_orders_status_history
  AFTER INSERT OR UPDATE OF status, tracking_number, courier
  ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_record_order_status_change();

-- ==============================================================================
-- 6. REALTIME PUBLICATION REGISTRATION
-- ==============================================================================
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_status_history;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END;
$$;

-- ==============================================================================
-- 7. HISTORICAL SNAPSHOT BACKFILL (NON-DESTRUCTIVE & UNAMBIGUOUS)
-- ==============================================================================
-- Create exactly one snapshot per existing order using its original timestamp.
-- Marked clearly with actor 'migration_backfill' to distinguish from live transitions.
INSERT INTO public.order_status_history (
  order_id,
  status,
  notes,
  tracking_number,
  courier,
  actor,
  actor_id,
  created_at
)
SELECT
  o.id,
  o.status,
  'Initial historical snapshot backfilled from existing order record',
  o.tracking_number,
  o.courier,
  'migration_backfill',
  NULL,
  o.created_at
FROM public.orders o
WHERE NOT EXISTS (
  SELECT 1 FROM public.order_status_history h WHERE h.order_id = o.id
);
