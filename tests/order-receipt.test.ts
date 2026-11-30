import { describe, it } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import { renderToString } from 'react-dom/server';
import {
  buildCustomerReceiptData,
  escapeReceiptHtml,
  formatReceiptDate,
  generateReceiptHtml,
} from '../src/utils/order-receipt';
import { OrderReceiptCard } from '../src/components/order/OrderReceiptCard';
import { CustomerOrder } from '../src/types';

const sampleOrder: CustomerOrder = {
  id: 'SW-1042',
  orderId: 'SW-1042',
  orderNumber: 1042,
  createdAt: '2026-11-29T10:30:00.000Z',
  items: [
    {
      id: 'item-1',
      productId: 'prod-1',
      variantId: 'v-black',
      name: 'Monolith Archway',
      sizeName: 'A4',
      dimensions: '210 × 297 mm',
      price: 499,
      quantity: 1,
      imagePath: '/images/products/a4-black-portrait.webp',
      frameTone: 'black',
      frameFinish: 'black',
      orientation: 'portrait',
    },
    {
      id: 'item-2',
      productId: 'prod-2',
      variantId: 'v-white',
      name: 'Quiet Horizon',
      sizeName: 'A4',
      dimensions: '297 × 210 mm',
      price: 499,
      quantity: 1,
      imagePath: '/images/products/a4-white-portrait.webp',
      frameTone: 'white',
      frameFinish: 'white',
      orientation: 'landscape',
    },
  ],
  subtotal: 899,
  savings: 99,
  deliveryFee: 70,
  total: 969,
  totalFrames: 2,
  shippingAddress: {
    fullName: 'Farhan Rahman',
    phoneNumber: '01712345678',
    addressLine: 'House 12, Road 4, Dhanmondi',
    cityZone: 'dhaka',
  },
  deliverySpeed: 'standard',
  paymentMethod: 'cash_on_delivery',
  paymentStatus: 'Unpaid',
  status: 'Confirmed',
};

describe('Customer Order Receipt (Admin Receipt Parity)', () => {
  it('escapes HTML special characters safely', () => {
    const escaped = escapeReceiptHtml(`<script>alert("xss" & 'test')</script>`);
    assert.strictEqual(
      escaped,
      '&lt;script&gt;alert(&quot;xss&quot; &amp; &#39;test&#39;)&lt;/script&gt;'
    );
  });

  it('formats dates as DD/MM/YYYY matching the admin receipt format', () => {
    assert.strictEqual(formatReceiptDate('2026-11-29T10:30:00.000Z'), '29/11/2026');
    assert.strictEqual(formatReceiptDate('invalid-date'), 'N/A');
  });

  it('reconciles multi-frame bundle subtotal, savings, delivery, and balance due cleanly', () => {
    const receipt = buildCustomerReceiptData(sampleOrder);
    assert.strictEqual(receipt.businessName, 'SAWAH');
    assert.strictEqual(receipt.tagline, 'Aesthetic Lifestyle & Décor');
    assert.strictEqual(receipt.instagramHandle, 'sawah.bd');
    assert.strictEqual(receipt.receiptId, 'SW-1042');
    assert.strictEqual(receipt.address, 'House 12, Road 4, Dhanmondi, Dhaka');
    assert.strictEqual(receipt.subtotal, 998);
    assert.strictEqual(receipt.showSavingsDeduction, true);
    assert.strictEqual(receipt.bundleSavings, 99);
    assert.strictEqual(receipt.deliveryFee, 70);
    assert.strictEqual(receipt.grandTotal, 969);
    assert.strictEqual(receipt.amountPaid, 0);
    assert.strictEqual(receipt.balanceDue, 969);
    assert.strictEqual(
      receipt.items[0].details,
      'Finish: Black | Orientation: Portrait | Qty: 1'
    );
    assert.strictEqual(
      receipt.items[1].details,
      'Finish: White | Orientation: Landscape | Qty: 1'
    );
  });

  it('computes zero balance due for Paid orders and supports explicit partial payments', () => {
    const paidOrder: CustomerOrder = {
      ...sampleOrder,
      paymentStatus: 'Paid',
    };
    const paidReceipt = buildCustomerReceiptData(paidOrder);
    assert.strictEqual(paidReceipt.amountPaid, 969);
    assert.strictEqual(paidReceipt.balanceDue, 0);

    const partialOrder: CustomerOrder = {
      ...sampleOrder,
      paymentStatus: 'Partially Paid',
      amountReceived: 300,
      balanceDue: 669,
    };
    const partialReceipt = buildCustomerReceiptData(partialOrder);
    assert.strictEqual(partialReceipt.amountPaid, 300);
    assert.strictEqual(partialReceipt.balanceDue, 669);
  });

  it('does not duplicate Dhaka when the address already includes it', () => {
    const receipt = buildCustomerReceiptData({
      ...sampleOrder,
      shippingAddress: {
        ...sampleOrder.shippingAddress,
        addressLine: 'Gulshan 2, Dhaka 1212',
      },
    });
    assert.strictEqual(receipt.address, 'Gulshan 2, Dhaka 1212');
  });

  it('generates standalone printable HTML matching the admin receipt structure and escapes untrusted fields', () => {
    const maliciousOrder: CustomerOrder = {
      ...sampleOrder,
      shippingAddress: {
        ...sampleOrder.shippingAddress,
        fullName: '<b>Nadia</b> <script>x()</script>',
      },
    };
    const html = generateReceiptHtml(maliciousOrder);
    assert.ok(html.includes('class="receipt-container"'));
    assert.ok(html.includes('<h1>SAWAH</h1>'));
    assert.ok(html.includes('Aesthetic Lifestyle &amp; Décor'));
    assert.ok(html.includes('Receipt #<b>SW-1042</b>'));
    assert.ok(html.includes('<th>Product Details</th>'));
    assert.ok(html.includes('<span>Balance Due</span>'));
    assert.ok(html.includes('Barak Allahu feekum for choosing Sawah.'));
    assert.ok(!html.includes('<script>x()</script>'));
    assert.ok(html.includes('&lt;script&gt;x()&lt;/script&gt;'));
  });

  it('renders OrderReceiptCard cleanly on the server', () => {
    const html = renderToString(React.createElement(OrderReceiptCard, { order: sampleOrder }));
    assert.ok(html.includes('SAWAH'));
    assert.ok(html.includes('SW-1042'));
    assert.ok(html.includes('Farhan Rahman'));
    assert.ok(html.includes('Monolith Archway'));
    assert.ok(html.includes('Balance Due'));
    assert.ok(html.includes('৳969'));
    assert.ok(html.includes('Barak Allahu feekum for choosing Sawah.'));
  });
});
