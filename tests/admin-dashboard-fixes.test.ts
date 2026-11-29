import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isActiveOrderStatus,
  isCompletedOrderStatus,
  isCancelledOrRefundedStatus,
  calculateTotalBalanceOwed,
  calculateTotalRevenue,
  calculateAverageOrderValue,
  normalizeOrderPayment,
} from '../admin-dashboard/src/lib/order-analytics';
import { calculateMonthlyFinancials } from '../admin-dashboard/src/lib/finance';
import { validateComposeYaml, EXAMPLE_YAML_SINGLE } from '../admin-dashboard/src/lib/yaml-importer/validator';
import type { Order, AdminSettings } from '../admin-dashboard/src/types';

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'SW-1001',
    orderNumber: 1001,
    customerName: 'Ayesha Rahman',
    phone: '01712345678',
    address: 'House 12, Road 4, Dhanmondi',
    district: 'Dhaka',
    productType: 'A4 Framed Glossy Print',
    frameColor: 'Black',
    designSelected: 'Minimalist Line Art',
    quantity: 1,
    unitPrice: 499,
    totalPrice: 499,
    deliveryCharge: 70,
    grandTotal: 569,
    amountReceived: 0,
    balanceDue: 569,
    deliveryMethod: 'Courier (Pathao)',
    estimatedDeliveryDate: '2026-12-05',
    paymentStatus: 'Unpaid',
    status: 'Pending',
    packagingChecklist: [false, false, false, false, false, false],
    createdAt: new Date(2026, 10, 15, 12, 0, 0).getTime(),
    updatedAt: new Date(2026, 10, 15, 12, 0, 0).getTime(),
    createdBy: 'admin@sawah.store',
    ...overrides,
  };
}

test('order status classification partitions active, completed, and cancelled/refunded cleanly', () => {
  for (const status of ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Out for Delivery'] as const) {
    assert.equal(isActiveOrderStatus(status), true, `${status} should be active`);
    assert.equal(isCompletedOrderStatus(status), false);
    assert.equal(isCancelledOrRefundedStatus(status), false);
  }

  for (const status of ['Delivered', 'Completed'] as const) {
    assert.equal(isActiveOrderStatus(status), false);
    assert.equal(isCompletedOrderStatus(status), true, `${status} should be completed`);
    assert.equal(isCancelledOrRefundedStatus(status), false);
  }

  for (const status of ['Cancelled', 'Refunded'] as const) {
    assert.equal(isActiveOrderStatus(status), false);
    assert.equal(isCompletedOrderStatus(status), false);
    assert.equal(isCancelledOrRefundedStatus(status), true, `${status} should be cancelled/refunded`);
  }
});

test('calculateTotalBalanceOwed excludes Cancelled and Refunded orders and clamps negative balances', () => {
  const orders: Order[] = [
    makeOrder({ id: 'SW-1', status: 'Pending', balanceDue: 569 }),
    makeOrder({ id: 'SW-2', status: 'Confirmed', balanceDue: 200 }),
    makeOrder({ id: 'SW-3', status: 'Shipped', balanceDue: 400 }),
    makeOrder({ id: 'SW-4', status: 'Cancelled', balanceDue: 999 }),
    makeOrder({ id: 'SW-5', status: 'Refunded', balanceDue: 888 }),
    makeOrder({ id: 'SW-6', status: 'Delivered', balanceDue: -50 }),
  ];

  assert.equal(calculateTotalBalanceOwed(orders), 1169);
});

test('calculateTotalRevenue and calculateAverageOrderValue count Delivered and Completed orders only', () => {
  const orders: Order[] = [
    makeOrder({ id: 'SW-1', status: 'Delivered', grandTotal: 1000 }),
    makeOrder({ id: 'SW-2', status: 'Completed', grandTotal: 500 }),
    makeOrder({ id: 'SW-3', status: 'Pending', grandTotal: 900 }),
    makeOrder({ id: 'SW-4', status: 'Cancelled', grandTotal: 800 }),
  ];

  assert.equal(calculateTotalRevenue(orders), 1500);
  assert.equal(calculateAverageOrderValue(orders), 750);
  assert.equal(calculateAverageOrderValue([]), 0);
});

test('normalizeOrderPayment keeps paymentStatus, amountReceived, and balanceDue consistent', () => {
  assert.deepEqual(normalizeOrderPayment(569, 'Paid', 0), {
    paymentStatus: 'Paid',
    amountReceived: 569,
    balanceDue: 0,
  });

  assert.deepEqual(normalizeOrderPayment(569, 'Unpaid', 300), {
    paymentStatus: 'Unpaid',
    amountReceived: 0,
    balanceDue: 569,
  });

  assert.deepEqual(normalizeOrderPayment(569, 'Partially Paid', 200), {
    paymentStatus: 'Partially Paid',
    amountReceived: 200,
    balanceDue: 369,
  });

  // Full coverage under Partially Paid promotes to Paid with zero balance
  assert.deepEqual(normalizeOrderPayment(569, 'Partially Paid', 700), {
    paymentStatus: 'Paid',
    amountReceived: 569,
    balanceDue: 0,
  });

  // Negative total or negative amountReceived is safely clamped to 0
  assert.deepEqual(normalizeOrderPayment(-100, 'Partially Paid', -50), {
    paymentStatus: 'Partially Paid',
    amountReceived: 0,
    balanceDue: 0,
  });
});

test('calculateMonthlyFinancials computes net profit using completed orders in local month', () => {
  const novTimestamp = new Date(2026, 10, 10, 14, 0, 0).getTime();
  const octTimestamp = new Date(2026, 9, 10, 14, 0, 0).getTime();

  const orders: Order[] = [
    makeOrder({
      id: 'SW-1',
      status: 'Delivered',
      productType: 'A4 Framed Glossy Print',
      quantity: 2,
      totalPrice: 899,
      deliveryCharge: 70,
      grandTotal: 969,
      createdAt: novTimestamp,
    }),
    makeOrder({
      id: 'SW-2',
      status: 'Cancelled',
      grandTotal: 569,
      createdAt: novTimestamp,
    }),
    makeOrder({
      id: 'SW-3',
      status: 'Completed',
      grandTotal: 569,
      createdAt: octTimestamp,
    }),
  ];

  const settings: AdminSettings = {
    businessName: 'SAWAH',
    instagramHandle: '@sawah.store',
    defaultDeliveryCharge: 70,
    packagingItems: ['Bubble Wrap'],
    productTypes: ['A4 Framed Glossy Print'],
    frameColors: ['Black', 'White'],
    productCosts: { 'A4 Framed Glossy Print': 220 },
    monthlyCosts: { '2026-11': 150 },
    ownerSplits: [{ name: 'Owner', percentage: 100 }],
  };

  const summary = calculateMonthlyFinancials(orders, settings, '2026-11');
  assert.equal(summary.monthlyOrders.length, 1);
  assert.equal(summary.monthlyRevenue, 969);
  assert.equal(summary.monthlyCOGS, 440);
  assert.equal(summary.monthlyOtherCosts, 150);
  assert.equal(summary.monthlyNetProfit, 379);
});

test('validateComposeYaml validates edited YAML synchronously and surfaces schema errors', () => {
  const editedYaml = EXAMPLE_YAML_SINGLE.replace(
    'Classic White Frame · Landscape',
    'Gallery White Frame · Landscape'
  );
  const validResult = validateComposeYaml(editedYaml, []);
  assert.equal(validResult.isValid, true);
  assert.equal(validResult.products.length, 1);
  assert.equal(validResult.products[0].name, 'Gallery White Frame · Landscape');

  const invalidResult = validateComposeYaml('format: wrong/v0\nproducts: []', []);
  assert.equal(invalidResult.isValid, false);
  assert.ok(invalidResult.errorCount > 0);
});
