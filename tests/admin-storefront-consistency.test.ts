import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import * as store from '../src/utils/pricing';
import * as admin from '../admin-dashboard/src/lib/pricing';

const read = (file: string) =>
  fs.readFileSync(path.resolve(process.cwd(), file), 'utf8').replace(/\r\n/g, '\n');

const quoted = (source: string) => [...source.matchAll(/'([A-Z][A-Za-z ]+)'/g)].map((m) => m[1]).sort();

describe('Admin dashboard and storefront agree', () => {
  it('uses the same prices on the storefront, in the dashboard and on the server', () => {
    const server = read('supabase/functions/order-operations/index.ts');
    const serverValue = (name: string) => Number(server.match(new RegExp(`const ${name} = (\\d+);`))?.[1]);

    for (const name of ['FIRST_FRAME_PRICE', 'ADDITIONAL_FRAME_PRICE', 'FREE_DELIVERY_THRESHOLD'] as const) {
      assert.equal(admin[name], store[name], `${name}: dashboard and storefront`);
      assert.equal(serverValue(name), store[name], `${name}: server and storefront`);
    }
  });

  it('charges the same for every quantity whichever side the order is entered on', () => {
    for (let frames = 1; frames <= 60; frames++) {
      const online = store.calculateFramePricing(frames);
      const manual = admin.computeOrderSubtotal(frames, admin.FIRST_FRAME_PRICE);
      assert.equal(manual.totalPrice, online.subtotal, `${frames} frames: total`);
      assert.equal(manual.bundleSavings, online.savings, `${frames} frames: saving`);
      assert.equal(
        admin.suggestDeliveryCharge(manual.totalPrice, 'Dhaka', 70),
        store.calculateDeliveryFee(online.subtotal, 'dhaka', 'standard'),
        `${frames} frames: delivery`
      );
    }
  });

  it('keeps a hand-typed unit price as a custom quote, without a bundle discount', () => {
    assert.deepEqual(admin.computeOrderSubtotal(3, 650), {
      gross: 1950,
      bundleSavings: 0,
      totalPrice: 1950,
    });
  });

  it('stores phone numbers in the format checkout uses', () => {
    for (const typed of ['01712-345678', '+880 1712 345678', '8801712345678', '01712345678']) {
      const online = store.validateBangladeshiPhone(typed);
      assert.equal(online.valid, true, typed);
      assert.equal(admin.normalizePhone(typed), online.normalized, typed);
    }
  });

  it('knows the same order statuses in the dashboard, the customer account and the database', () => {
    const statuses = (file: string) => {
      const block = read(file).match(/export type OrderStatus =([\s\S]*?);/);
      assert.ok(block, `${file} must define OrderStatus`);
      return quoted(block[1]);
    };
    const check = read('supabase/migrations/20261031010000_customer_order_tracking.sql').match(
      /CONSTRAINT orders_status_check CHECK \(([\s\S]*?)\);/
    );
    assert.ok(check);

    assert.deepEqual(statuses('admin-dashboard/src/types.ts'), statuses('src/types/index.ts'));
    assert.deepEqual(statuses('src/types/index.ts'), quoted(check[1]));
  });
});
