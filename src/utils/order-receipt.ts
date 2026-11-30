import { SITE_CONFIG } from '../data/site-config';
import { CartItem, CustomerOrder } from '../types';

export interface ReceiptBrandOptions {
  businessName?: string;
  tagline?: string;
  instagramHandle?: string;
  footerNote?: string;
}

export interface ReceiptLineItem {
  id: string;
  name: string;
  details: string;
  quantity: number;
  lineTotal: number;
}

export interface CustomerReceiptData {
  businessName: string;
  tagline: string;
  instagramHandle: string;
  footerNote: string;
  receiptId: string;
  formattedDate: string;
  customerName: string;
  phone: string;
  address: string;
  items: ReceiptLineItem[];
  subtotal: number;
  bundleSavings: number;
  showSavingsDeduction: boolean;
  deliveryLabel: string;
  deliveryFee: number;
  grandTotal: number;
  amountPaid: number;
  balanceDue: number;
}

const DEFAULT_TAGLINE = 'Aesthetic Lifestyle & Décor';
const DEFAULT_FOOTER_NOTE =
  'Barak Allahu feekum for choosing Sawah. Packed with sincerity, delivered with care. 🌿';

function extractInstagramHandle(url?: string): string {
  if (!url) return 'sawah.bd';
  try {
    const parsed = new URL(url);
    const segment = parsed.pathname.replace(/^\/+|\/+$/g, '').split('/')[0];
    return segment || 'sawah.bd';
  } catch {
    return 'sawah.bd';
  }
}

export function escapeReceiptHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatReceiptDate(timestamp: number | string): string {
  if (!timestamp) return 'N/A';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'N/A';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function formatFinishLabel(item: CartItem): string {
  if (item.frameFinish === 'white' || item.frameTone === 'white') return 'White';
  if (item.frameFinish === 'black' || item.frameTone === 'black') return 'Black';
  if (item.frameTone) {
    return item.frameTone.charAt(0).toUpperCase() + item.frameTone.slice(1);
  }
  return 'Black';
}

function formatOrientationLabel(item: CartItem): string {
  if (item.orientation === 'landscape') return 'Landscape';
  if (item.orientation === 'portrait') return 'Portrait';
  if (item.dimensions && item.dimensions.startsWith('297')) return 'Landscape';
  return 'Portrait';
}

function buildItemDetailsLine(item: CartItem): string {
  const finish = formatFinishLabel(item);
  if (item.isCollection) {
    const framesCount = item.frameCount || 2;
    return `Finish: ${finish} | Set of ${framesCount} Frames | Qty: ${item.quantity}`;
  }
  const orientation = formatOrientationLabel(item);
  return `Finish: ${finish} | Orientation: ${orientation} | Qty: ${item.quantity}`;
}

function buildAddressDisplay(order: CustomerOrder): string {
  const line = (order.shippingAddress.addressLine || '').trim();
  const district =
    (order.district || '').trim() ||
    (order.shippingAddress.cityZone === 'dhaka' ? 'Dhaka' : '');

  if (!line) return district || 'Dhaka';
  if (!district) return line;

  const normalizedLine = line.toLowerCase();
  const normalizedDistrict = district.toLowerCase();
  if (normalizedLine.includes(normalizedDistrict)) {
    return line;
  }
  return `${line}, ${district}`;
}

function buildDeliveryMethodLabel(order: CustomerOrder): string {
  if (order.deliveryMethod && order.deliveryMethod.trim()) {
    return order.deliveryMethod.trim();
  }
  if (order.deliverySpeed === 'express') return 'Express Delivery';
  return 'Standard Delivery';
}

export function buildCustomerReceiptData(
  order: CustomerOrder,
  options?: ReceiptBrandOptions
): CustomerReceiptData {
  const businessName = options?.businessName || SITE_CONFIG.brandName || 'SAWAH';
  const tagline = options?.tagline || DEFAULT_TAGLINE;
  const instagramHandle =
    options?.instagramHandle || extractInstagramHandle(SITE_CONFIG.instagramUrl);
  const footerNote = options?.footerNote || DEFAULT_FOOTER_NOTE;

  const items: ReceiptLineItem[] = (order.items || []).map((item, idx) => {
    const qty = Math.max(1, Number(item.quantity) || 1);
    const unitPrice = Number(item.price) || 0;
    const lineTotal = unitPrice * qty;
    return {
      id: item.id || `item-${idx}`,
      name: item.name || 'A4 Framed Print',
      details: buildItemDetailsLine(item),
      quantity: qty,
      lineTotal,
    };
  });

  const itemsSum = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const netSubtotal = Number(order.subtotal) || 0;
  const bundleSavings = Math.max(0, Number(order.savings) || 0);
  const deliveryFee = Math.max(0, Number(order.deliveryFee) || 0);
  const grandTotal = Number(order.total) || netSubtotal + deliveryFee;

  // If line item totals reflect pre-discount frame prices (e.g. 2 × ৳499 = ৳998 while
  // bundle net subtotal is ৳899 with ৳99 savings), show the pre-discount subtotal and
  // an explicit −৳99 bundle savings deduction so the arithmetic reconciles cleanly.
  const showSavingsDeduction =
    bundleSavings > 0 && Math.abs(itemsSum - (netSubtotal + bundleSavings)) < 1;
  const subtotal = showSavingsDeduction ? itemsSum : netSubtotal;

  const amountPaid =
    typeof order.amountReceived === 'number' && !Number.isNaN(order.amountReceived)
      ? Math.max(0, order.amountReceived)
      : order.paymentStatus === 'Paid'
      ? grandTotal
      : 0;

  const balanceDue =
    typeof order.balanceDue === 'number' && !Number.isNaN(order.balanceDue)
      ? Math.max(0, order.balanceDue)
      : Math.max(0, grandTotal - amountPaid);

  return {
    businessName,
    tagline,
    instagramHandle,
    footerNote,
    receiptId: order.orderId || order.id,
    formattedDate: formatReceiptDate(order.createdAt),
    customerName: order.shippingAddress.fullName || 'Customer',
    phone: order.shippingAddress.phoneNumber || '',
    address: buildAddressDisplay(order),
    items,
    subtotal,
    bundleSavings,
    showSavingsDeduction,
    deliveryLabel: buildDeliveryMethodLabel(order),
    deliveryFee,
    grandTotal,
    amountPaid,
    balanceDue,
  };
}

export function generateReceiptHtml(
  order: CustomerOrder,
  options?: ReceiptBrandOptions
): string {
  const receipt = buildCustomerReceiptData(order, options);

  const itemRowsHtml =
    receipt.items.length > 0
      ? receipt.items
          .map(
            (item) => `
        <tr>
          <td>
            <b>${escapeReceiptHtml(item.name)}</b><br>
            <span style="font-size: 12px; color: #666;">${escapeReceiptHtml(item.details)}</span>
          </td>
          <td style="text-align: right; white-space: nowrap; vertical-align: top;">৳${escapeReceiptHtml(item.lineTotal)}</td>
        </tr>`
          )
          .join('')
      : `
        <tr>
          <td>
            <b>A4 Framed Print</b><br>
            <span style="font-size: 12px; color: #666;">Qty: ${escapeReceiptHtml(order.totalFrames || 1)}</span>
          </td>
          <td style="text-align: right; white-space: nowrap; vertical-align: top;">৳${escapeReceiptHtml(receipt.subtotal)}</td>
        </tr>`;

  const savingsRowHtml = receipt.showSavingsDeduction
    ? `
      <div class="total-row">
        <span>Bundle Savings</span>
        <span>-৳${escapeReceiptHtml(receipt.bundleSavings)}</span>
      </div>`
    : '';

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Receipt - ${escapeReceiptHtml(receipt.receiptId)}</title>
    <style>
      body {
        font-family: system-ui, -apple-system, sans-serif;
        padding: 40px;
        color: #2E3328;
        line-height: 1.5;
        background: #ffffff;
        margin: 0;
      }
      .receipt-container {
        max-width: 450px;
        margin: 0 auto;
        border: 1px solid #eee;
        padding: 40px;
      }
      .header { text-align: center; margin-bottom: 30px; }
      .header h1 {
        font-family: Georgia, serif;
        font-size: 32px;
        margin: 0;
        letter-spacing: 4px;
        text-transform: uppercase;
        font-weight: 400;
      }
      .header p { margin: 5px 0; font-size: 12px; color: #666; }
      .order-meta { display: flex; justify-content: space-between; margin-bottom: 20px; font-size: 14px; border-top: 1px solid #eee; border-bottom: 1px solid #eee; padding: 10px 0; }
      .section { margin-bottom: 20px; }
      .section h3 { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #888; margin: 0 0 5px 0; }
      .section p { margin: 0; font-size: 14px; }
      .table { width: 100%; border-collapse: collapse; margin-top: 20px; }
      .table th { text-align: left; font-size: 11px; text-transform: uppercase; color: #888; padding-bottom: 10px; }
      .table td { padding: 10px 0; border-top: 1px solid #eee; font-size: 14px; }
      .totals { margin-top: 20px; border-top: 2px solid #2E3328; padding-top: 10px; }
      .total-row { display: flex; justify-content: space-between; font-size: 14px; margin-bottom: 5px; }
      .total-row.grand { font-size: 18px; font-weight: bold; margin-top: 10px; border-top: 1px solid #eee; padding-top: 10px; }
      .footer { text-align: center; margin-top: 40px; font-size: 12px; color: #888; border-top: 1px solid #eee; padding-top: 20px; }
      @media print {
        body { padding: 0; }
        .receipt-container { border: none; padding: 20px; }
      }
    </style>
  </head>
  <body>
    <div class="receipt-container">
      <div class="header">
        <h1>${escapeReceiptHtml(receipt.businessName)}</h1>
        <p>${escapeReceiptHtml(receipt.tagline)}</p>
        <p>${escapeReceiptHtml(receipt.instagramHandle)} (Instagram)</p>
      </div>

      <div class="order-meta">
        <span>Receipt #<b>${escapeReceiptHtml(receipt.receiptId)}</b></span>
        <span>${escapeReceiptHtml(receipt.formattedDate)}</span>
      </div>

      <div class="section">
        <h3>Customer</h3>
        <p><b>${escapeReceiptHtml(receipt.customerName)}</b></p>
        ${receipt.phone ? `<p>${escapeReceiptHtml(receipt.phone)}</p>` : ''}
        <p>${escapeReceiptHtml(receipt.address)}</p>
      </div>

      <table class="table">
        <thead>
          <tr>
            <th>Product Details</th>
            <th style="text-align: right;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemRowsHtml}
        </tbody>
      </table>

      <div class="totals">
        <div class="total-row">
          <span>Subtotal</span>
          <span>৳${escapeReceiptHtml(receipt.subtotal)}</span>
        </div>
        ${savingsRowHtml}
        <div class="total-row">
          <span>Delivery (${escapeReceiptHtml(receipt.deliveryLabel)})</span>
          <span>৳${escapeReceiptHtml(receipt.deliveryFee)}</span>
        </div>
        <div class="total-row grand">
          <span>TOTAL</span>
          <span>৳${escapeReceiptHtml(receipt.grandTotal)}</span>
        </div>
        <div class="total-row" style="margin-top: 10px; font-size: 12px;">
          <span>Paid</span>
          <span>৳${escapeReceiptHtml(receipt.amountPaid)}</span>
        </div>
        <div class="total-row" style="font-size: 12px; font-weight: bold;">
          <span>Balance Due</span>
          <span>৳${escapeReceiptHtml(receipt.balanceDue)}</span>
        </div>
      </div>

      <div class="footer">
        <p>${escapeReceiptHtml(receipt.footerNote)}</p>
      </div>
    </div>
  </body>
</html>`;
}

export function printOrderReceipt(
  order: CustomerOrder,
  options?: ReceiptBrandOptions
): boolean {
  if (typeof document === 'undefined') return false;

  const htmlContent = generateReceiptHtml(order, options);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('data-sawah-receipt-frame', order.orderId || order.id);
  iframe.srcdoc = htmlContent;

  const cleanup = () => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      // Ignore print invocation failure in headless or restricted contexts
    } finally {
      setTimeout(cleanup, 1000);
    }
  };

  document.body.appendChild(iframe);
  return true;
}
