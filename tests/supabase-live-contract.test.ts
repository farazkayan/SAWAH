import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

test('Database migration: verifies RLS policies and atomic procedures in schema SQL', () => {
  const schemaPath = resolve(process.cwd(), 'supabase/migrations/20261030000000_initial_schema.sql');
  const sql = readFileSync(schemaPath, 'utf-8');

  // 1. Check unrestricted INSERT policies are completely removed
  assert.equal(
    sql.includes('CREATE POLICY "Service or customer can insert orders"'),
    false,
    'Vulnerable policy "Service or customer can insert orders" must be absent'
  );
  assert.equal(
    sql.includes('CREATE POLICY "Order items can be inserted with orders"'),
    false,
    'Vulnerable policy "Order items can be inserted with orders" must be absent'
  );
  assert.equal(
    sql.includes('CREATE POLICY "Upload authorization can insert artwork assets"'),
    false,
    'Vulnerable policy "Upload authorization can insert artwork assets" must be absent'
  );

  // 2. Check next_order_reference returns TABLE(order_number integer, order_id text)
  assert.ok(
    sql.includes('RETURNS TABLE(order_number integer, order_id text)'),
    'next_order_reference must declare RETURNS TABLE(order_number integer, order_id text)'
  );

  // 3. Check create_order_atomic stored procedure exists
  assert.ok(
    sql.includes('CREATE OR REPLACE FUNCTION public.create_order_atomic'),
    'create_order_atomic function must be defined'
  );

  // 4. Check idempotency columns on orders table
  assert.ok(
    sql.includes('idempotency_key TEXT UNIQUE'),
    'orders table must have idempotency_key TEXT UNIQUE'
  );
  assert.ok(
    sql.includes('idempotency_payload_hash TEXT'),
    'orders table must have idempotency_payload_hash TEXT'
  );

  // 5. Check guest_upload_sessions table exists and has RLS enabled
  assert.ok(
    sql.includes('CREATE TABLE IF NOT EXISTS public.guest_upload_sessions'),
    'guest_upload_sessions table must be defined'
  );
  assert.ok(
    sql.includes('ALTER TABLE public.guest_upload_sessions ENABLE ROW LEVEL SECURITY;'),
    'RLS must be enabled on guest_upload_sessions'
  );

  // 6. Check function execution grants & privilege hardening
  assert.ok(
    sql.includes('REVOKE EXECUTE ON FUNCTION public.create_order_atomic(jsonb, jsonb, text, text) FROM PUBLIC;'),
    'create_order_atomic must revoke execute from PUBLIC'
  );
  assert.ok(
    sql.includes('REVOKE EXECUTE ON FUNCTION public.create_order_atomic(jsonb, jsonb, text, text) FROM anon;'),
    'create_order_atomic must revoke execute from anon'
  );
  assert.ok(
    sql.includes('REVOKE EXECUTE ON FUNCTION public.create_order_atomic(jsonb, jsonb, text, text) FROM authenticated;'),
    'create_order_atomic must revoke execute from authenticated'
  );
  assert.ok(
    sql.includes('GRANT EXECUTE ON FUNCTION public.create_order_atomic(jsonb, jsonb, text, text) TO service_role;'),
    'create_order_atomic must be granted strictly to service_role'
  );
  assert.ok(
    sql.includes('GRANT EXECUTE ON FUNCTION public.next_order_reference() TO service_role;'),
    'next_order_reference must be granted to service_role'
  );
});

test('Stage 1 Migration: verifies customer order tracking, security hardening, and status history schema', () => {
  const schemaPath = resolve(process.cwd(), 'supabase/migrations/20261031010000_customer_order_tracking.sql');
  // Windows checkouts use CRLF; the assertions below span lines
  const sql = readFileSync(schemaPath, 'utf-8').replace(/\r\n/g, '\n');

  // 1. Constraint update
  assert.ok(
    sql.includes('ALTER TABLE public.orders\n  DROP CONSTRAINT IF EXISTS orders_status_check;'),
    'Must drop existing orders_status_check statically'
  );
  assert.ok(
    sql.includes("'Pending'") &&
    sql.includes("'Confirmed'") &&
    sql.includes("'Processing'") &&
    sql.includes("'Shipped'") &&
    sql.includes("'Out for Delivery'") &&
    sql.includes("'Delivered'") &&
    sql.includes("'Completed'") &&
    sql.includes("'Cancelled'") &&
    sql.includes("'Refunded'"),
    'Constraint must include all 9 approved statuses'
  );

  // 2. Search path hardening on admin functions
  assert.ok(
    sql.includes("ALTER FUNCTION public.current_user_is_admin()\n  SET search_path = '';"),
    'current_user_is_admin must have SET search_path = \'\''
  );
  assert.ok(
    sql.includes("ALTER FUNCTION public.is_admin(uuid)\n  SET search_path = '';"),
    'is_admin(uuid) must have SET search_path = \'\''
  );

  // 3. ON DELETE RESTRICT on order_status_history
  assert.ok(
    sql.includes('REFERENCES public.orders(id) ON DELETE RESTRICT'),
    'order_status_history must use ON DELETE RESTRICT on order_id'
  );

  // 4. Permissions lockdown
  assert.ok(
    sql.includes('REVOKE ALL ON TABLE public.order_status_history FROM PUBLIC, anon, authenticated;'),
    'Must revoke ALL privileges on order_status_history from PUBLIC, anon, authenticated'
  );
  assert.ok(
    sql.includes('GRANT SELECT ON TABLE public.order_status_history TO authenticated;'),
    'Must grant SELECT on order_status_history to authenticated'
  );
  assert.ok(
    sql.includes('GRANT ALL ON TABLE public.order_status_history TO service_role;'),
    'Must grant ALL on order_status_history to service_role'
  );

  // 5. Admin and Customer RLS Policies: SELECT only
  assert.ok(
    sql.includes('CREATE POLICY "Admins have full access to order status history"\n  ON public.order_status_history\n  FOR SELECT\n  TO authenticated\n  USING (public.current_user_is_admin());'),
    'Admin policy must be FOR SELECT using public.current_user_is_admin()'
  );
  assert.ok(
    sql.includes('CREATE POLICY "Customers can view history of their own orders"') &&
    sql.includes('ON public.order_status_history FOR SELECT') &&
    (sql.includes('auth.uid() = orders.user_id') || sql.includes('orders.user_id = auth.uid()')),
    'Customer policy must be FOR SELECT and scoped to order ownership'
  );

  // 6. Trigger function security and privileges
  assert.ok(
    sql.includes("CREATE OR REPLACE FUNCTION public.fn_record_order_status_change()\nRETURNS TRIGGER\nLANGUAGE plpgsql\nSECURITY DEFINER\nSET search_path = ''"),
    'Trigger function must be SECURITY DEFINER with search_path = \'\''
  );
  assert.ok(
    sql.includes('REVOKE EXECUTE ON FUNCTION public.fn_record_order_status_change() FROM PUBLIC, anon, authenticated;'),
    'Must revoke direct EXECUTE on trigger function from PUBLIC, anon, authenticated'
  );
  assert.ok(
    sql.includes('GRANT EXECUTE ON FUNCTION public.fn_record_order_status_change() TO service_role;'),
    'Must grant EXECUTE on trigger function to service_role'
  );

  // 7. Realtime publication
  assert.ok(
    sql.includes('ALTER PUBLICATION supabase_realtime ADD TABLE public.order_status_history;'),
    'Must register order_status_history in supabase_realtime publication'
  );

  // 8. Historical backfill with original timestamps
  assert.ok(
    sql.includes("'migration_backfill'"),
    'Must mark backfilled records with actor = migration_backfill'
  );
  assert.ok(
    sql.includes('o.created_at'),
    'Must preserve original order created_at timestamp in backfill'
  );
});

