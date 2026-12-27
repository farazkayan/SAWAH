-- ==============================================================================
-- SAWAH: Let customers save their own profile
-- Migration: 20261228000000_customer_profile_insert_policy.sql
-- ==============================================================================
-- The account page saves with INSERT ... ON CONFLICT DO UPDATE. PostgreSQL checks
-- the INSERT policy even when the row already exists. customer_profiles only had
-- SELECT and UPDATE policies, so row level security rejected every profile save.
-- ==============================================================================

DROP POLICY IF EXISTS "Users can create own profile" ON public.customer_profiles;
CREATE POLICY "Users can create own profile"
  ON public.customer_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);
