-- SAWAH Contemporary Framing — Database Migration
-- Migration: 20261031000000_admin_permissions_and_realtime.sql
-- Purpose: Grant necessary table-level privileges to authenticated role so PostgreSQL RLS policies
-- can evaluate without throwing 42501 (permission denied), and register operational tables in Realtime.

-- ==============================================================================
-- 1. TABLE PRIVILEGES FOR AUTHENTICATED USERS
-- ==============================================================================
-- Note: Row Level Security (RLS) is enabled on all these tables. Table-level GRANTs
-- permit the authenticated role to query the table, while RLS strictly limits rows:
-- - Non-admin customers can ONLY access their own records (auth.uid() = user_id).
-- - Non-admin customers cannot view administrative records, other customers' orders, or financial data.
-- - Only users verified by public.current_user_is_admin() have administrative access.
-- - Direct INSERT on orders/order_items remains restricted to service_role RPC.

-- 1.1 Administrative & Core Order Tables
GRANT SELECT ON TABLE public.admin_users TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.orders TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.order_items TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.admin_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.finance_entries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.finance_distributions TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.artwork_assets TO authenticated;
GRANT SELECT ON TABLE public.guest_upload_sessions TO authenticated;

-- 1.2 Customer Profile & Cart Tables
GRANT SELECT, INSERT, UPDATE ON TABLE public.customer_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.customer_addresses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.saved_carts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.saved_cart_items TO authenticated;

-- 1.3 Service Role Full Access
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- ==============================================================================
-- 2. REALTIME PUBLICATION REGISTRATION
-- ==============================================================================
-- Ensures postgres_changes events for orders, settings, and finance are broadcast
-- through Supabase Realtime to the admin dashboard.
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
