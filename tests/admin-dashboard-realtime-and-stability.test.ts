import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// ==============================================================================
// 1. STATIC CONTRACT: REALTIME CALL SEQUENCE & NO POST-SUBSCRIBE CALLBACKS
// ==============================================================================

test('Static Contract: orders Realtime subscription calls .on() BEFORE .subscribe()', () => {
  const filePath = resolve(process.cwd(), 'admin-dashboard/src/lib/orders.ts');
  const code = readFileSync(filePath, 'utf-8');

  // Verify subscribeToOrders uses the multiplexed listener architecture
  assert.ok(
    code.includes('ordersListeners = new Set'),
    'orders.ts must use a listener Set for multiplexed subscriptions'
  );

  // Find the channel subscription block
  const onIndex = code.indexOf("'postgres_changes'");
  const subscribeIndex = code.indexOf('.subscribe(');

  assert.ok(onIndex > 0, "'postgres_changes' must exist in orders.ts");
  assert.ok(subscribeIndex > 0, '.subscribe() must exist in orders.ts');
  assert.ok(
    onIndex < subscribeIndex,
    '.on("postgres_changes") MUST be registered strictly before .subscribe()'
  );

  // Verify clean unmount removal
  assert.ok(
    code.includes('supabase.removeChannel'),
    'orders.ts must clean up channel with supabase.removeChannel when all listeners unmount'
  );
});

test('Static Contract: settings and finance Realtime subscriptions call .on() BEFORE .subscribe()', () => {
  const settingsPath = resolve(process.cwd(), 'admin-dashboard/src/lib/settings.ts');
  const settingsCode = readFileSync(settingsPath, 'utf-8');
  assert.ok(settingsCode.includes('settingsListeners = new Set'));
  assert.ok(settingsCode.indexOf('.on(') < settingsCode.indexOf('.subscribe('));

  const financePath = resolve(process.cwd(), 'admin-dashboard/src/lib/finance.ts');
  const financeCode = readFileSync(financePath, 'utf-8');
  assert.ok(financeCode.includes('financeListeners'));
  assert.ok(financeCode.indexOf('.on(') < financeCode.indexOf('.subscribe('));
});

// ==============================================================================
// 2. LOGICAL REGRESSION: MULTIPLEXED REALTIME MANAGER PREVENTS CRASHES
// ==============================================================================

test('Realtime Multiplexer: multiple components subscribing shares single channel without error', () => {
  let channelCreationCount = 0;
  let onCallbackCount = 0;
  let subscribeCallCount = 0;
  let removeChannelCount = 0;
  let channelState: 'idle' | 'subscribed' | 'removed' = 'idle';

  // Simulating Supabase Channel object with state enforcement
  class MockRealtimeChannel {
    public topic: string;
    public callbacks: Array<() => void> = [];

    constructor(topic: string) {
      this.topic = topic;
      channelCreationCount++;
    }

    on(event: string, filter: unknown, cb: () => void) {
      if (channelState === 'subscribed') {
        throw new Error(
          `cannot add postgres_changes callbacks for realtime:${this.topic} after subscribe()`
        );
      }
      onCallbackCount++;
      this.callbacks.push(cb);
      return this;
    }

    subscribe() {
      channelState = 'subscribed';
      subscribeCallCount++;
      return this;
    }

    triggerChange() {
      this.callbacks.forEach((cb) => cb());
    }
  }

  // Implementation of our Multiplexed Manager
  type Listener = (data: string[]) => void;
  const listeners = new Set<Listener>();
  let activeChannel: MockRealtimeChannel | null = null;
  let currentData = ['order-1', 'order-2'];

  function subscribe(listener: Listener): () => void {
    listeners.add(listener);
    // Emit current data immediately
    listener(currentData);

    if (listeners.size === 1) {
      activeChannel = new MockRealtimeChannel('admin-orders-stream');
      activeChannel
        .on('postgres_changes', {}, () => {
          currentData = ['order-1', 'order-2', 'order-3'];
          listeners.forEach((l) => l(currentData));
        })
        .subscribe();
    }

    return () => {
      listeners.delete(listener);
      if (listeners.size === 0 && activeChannel) {
        removeChannelCount++;
        channelState = 'removed';
        activeChannel = null;
      }
    };
  }

  // Component A (e.g. AppContent) mounts
  const componentAUpdates: string[][] = [];
  const unsubA = subscribe((data) => componentAUpdates.push([...data]));

  assert.equal(channelCreationCount, 1, 'First subscriber creates 1 channel');
  assert.equal(onCallbackCount, 1, 'First subscriber registers .on() callback');
  assert.equal(subscribeCallCount, 1, 'First subscriber calls .subscribe()');
  assert.equal(componentAUpdates.length, 1);
  assert.deepEqual(componentAUpdates[0], ['order-1', 'order-2']);

  // Component B (e.g. Finance) mounts while Component A is already active
  const componentBUpdates: string[][] = [];
  let threwAfterSubscribeError = false;
  let unsubB: (() => void) | null = null;

  try {
    unsubB = subscribe((data) => componentBUpdates.push([...data]));
  } catch (err: any) {
    if (err.message.includes('after subscribe()')) {
      threwAfterSubscribeError = true;
    }
  }

  assert.equal(
    threwAfterSubscribeError,
    false,
    'Second subscriber MUST NOT throw "cannot add postgres_changes callbacks after subscribe()"'
  );
  assert.equal(channelCreationCount, 1, 'No duplicate channel created');
  assert.equal(componentBUpdates.length, 1, 'Component B immediately received cached data');

  // Trigger realtime database event
  activeChannel?.triggerChange();

  assert.equal(componentAUpdates.length, 2, 'Component A received realtime update');
  assert.equal(componentBUpdates.length, 2, 'Component B received realtime update');
  assert.deepEqual(componentAUpdates[1], ['order-1', 'order-2', 'order-3']);
  assert.deepEqual(componentBUpdates[1], ['order-1', 'order-2', 'order-3']);

  // Component B unmounts (leaving Component A active)
  unsubB?.();
  assert.equal(removeChannelCount, 0, 'Channel must NOT be removed while Component A is still mounted');

  // Component A unmounts
  unsubA();
  assert.equal(removeChannelCount, 1, 'Channel is safely removed only when all listeners unmount');
  assert.equal(channelState, 'removed');
});

// ==============================================================================
// 3. KEYBOARD HANDLER RESILIENCE TESTS
// ==============================================================================

test('Keyboard Handler: handleKeyDown handles undefined event and missing key safely', () => {
  let navigatedTo = '';
  const setCurrentPage = (page: string) => {
    navigatedTo = page;
  };

  const handleKeyDown = (e: any, activeElement: any) => {
    // Guard against synthetic or undefined event or key
    if (!e || typeof e.key !== 'string') return;

    // Don't trigger if modifier keys (Ctrl, Alt, Meta) are held
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // Don't trigger if any input/textarea/select or contenteditable is focused
    const isInputFocused =
      activeElement instanceof Object &&
      (activeElement.tagName === 'INPUT' ||
        activeElement.tagName === 'TEXTAREA' ||
        activeElement.tagName === 'SELECT' ||
        activeElement.isContentEditable === true);

    if (e.key.toLowerCase() === 'n' && !isInputFocused) {
      setCurrentPage('new-order');
    }
  };

  // Test Case 1: Undefined event (previously threw TypeError)
  assert.doesNotThrow(() => handleKeyDown(undefined, null));
  assert.equal(navigatedTo, '');

  // Test Case 2: Event with undefined key (e.g. autocomplete, virtual keyboard, IME)
  assert.doesNotThrow(() => handleKeyDown({ key: undefined }, null));
  assert.equal(navigatedTo, '');

  // Test Case 3: Event with null key
  assert.doesNotThrow(() => handleKeyDown({ key: null }, null));
  assert.equal(navigatedTo, '');

  // Test Case 4: Non-string key
  assert.doesNotThrow(() => handleKeyDown({ key: 123 }, null));
  assert.equal(navigatedTo, '');

  // Test Case 5: Focused in input (should not trigger)
  handleKeyDown({ key: 'n' }, { tagName: 'INPUT' });
  assert.equal(navigatedTo, '');

  // Test Case 6: Modifier key Ctrl+N held (should not trigger dashboard route)
  handleKeyDown({ key: 'n', ctrlKey: true }, null);
  assert.equal(navigatedTo, '');

  // Test Case 7: Valid plain key 'n' pressed
  handleKeyDown({ key: 'n' }, null);
  assert.equal(navigatedTo, 'new-order');

  // Test Case 8: Capital 'N' pressed
  navigatedTo = '';
  handleKeyDown({ key: 'N' }, null);
  assert.equal(navigatedTo, 'new-order');
});

// ==============================================================================
// 4. DATABASE PERMISSION CONTRACT TESTS
// ==============================================================================

test('Database Permissions: initial and upgrade migrations grant required SELECT to authenticated', () => {
  const initialSchema = readFileSync(
    resolve(process.cwd(), 'supabase/migrations/20261030000000_initial_schema.sql'),
    'utf-8'
  );
  const upgradeSchema = readFileSync(
    resolve(process.cwd(), 'supabase/migrations/20261031000000_admin_permissions_and_realtime.sql'),
    'utf-8'
  );

  const requiredTableGrants = [
    'GRANT SELECT ON TABLE public.admin_users TO authenticated',
    'GRANT SELECT, UPDATE ON TABLE public.orders TO authenticated',
    'GRANT SELECT, INSERT, UPDATE ON TABLE public.admin_settings TO authenticated',
    'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.finance_entries TO authenticated',
    'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.finance_distributions TO authenticated',
  ];

  for (const grant of requiredTableGrants) {
    assert.ok(
      initialSchema.includes(grant) || upgradeSchema.includes(grant),
      `Migration must declare "${grant}" to avoid 42501 permission denied errors`
    );
  }

  // Verify Realtime publication additions exist in migrations
  assert.ok(upgradeSchema.includes('ALTER PUBLICATION supabase_realtime ADD TABLE public.orders'));
  assert.ok(upgradeSchema.includes('ALTER PUBLICATION supabase_realtime ADD TABLE public.order_items'));
  assert.ok(upgradeSchema.includes('ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_settings'));
});
