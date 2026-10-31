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
