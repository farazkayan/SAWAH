import React from 'react';
import { CustomerOrder } from '../../types';
import { buildCustomerReceiptData, ReceiptBrandOptions } from '../../utils/order-receipt';

interface OrderReceiptCardProps {
  order: CustomerOrder;
  brandOptions?: ReceiptBrandOptions;
  className?: string;
}

export const OrderReceiptCard: React.FC<OrderReceiptCardProps> = ({
  order,
  brandOptions,
  className = '',
}) => {
  const receipt = buildCustomerReceiptData(order, brandOptions);

  return (
    <article
      aria-label={`Order receipt ${receipt.receiptId}`}
      className={`sawah-paper-receipt mx-auto w-full max-w-[460px] text-[#2E3328] border border-[#EAE6DD] p-7 sm:p-10 leading-relaxed shadow-[0_1px_2px_rgba(31,33,29,0.04),0_12px_32px_-16px_rgba(31,33,29,0.12)] ${className}`}
    >
      {/* Header */}
      <header className="text-center mb-7">
        <h2 className="font-[Georgia,serif] text-[32px] leading-none uppercase tracking-[4px] font-normal text-[#2E3328] m-0">
          {receipt.businessName}
        </h2>
        <p className="text-xs text-[#666666] mt-2 mb-0">{receipt.tagline}</p>
        <p className="text-xs text-[#666666] mt-1 mb-0">
          {receipt.instagramHandle} (Instagram)
        </p>
      </header>

      {/* Order Meta Strip */}
      <div className="flex items-center justify-between gap-3 py-2.5 mb-5 border-y border-[#EEEEEE] text-sm text-[#2E3328]">
        <span>
          Receipt #<strong className="font-semibold">{receipt.receiptId}</strong>
        </span>
        <span className="tabular-nums">{receipt.formattedDate}</span>
      </div>

      {/* Customer Details */}
      <section className="mb-5">
        <h3 className="text-[11px] uppercase tracking-[1px] text-[#888888] font-semibold mb-1.5">
          Customer
        </h3>
        <p className="text-sm font-semibold text-[#2E3328] m-0">{receipt.customerName}</p>
        {receipt.phone && (
          <p className="text-sm text-[#2E3328] m-0 tabular-nums">{receipt.phone}</p>
        )}
        <p className="text-sm text-[#2E3328] m-0">{receipt.address}</p>
      </section>

      {/* Product Details Table */}
      <table className="w-full border-collapse mt-5">
        <thead>
          <tr>
            <th className="text-left text-[11px] uppercase tracking-[0.5px] text-[#888888] font-semibold pb-2.5">
              Product Details
            </th>
            <th className="text-right text-[11px] uppercase tracking-[0.5px] text-[#888888] font-semibold pb-2.5">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {receipt.items.length > 0 ? (
            receipt.items.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5 pr-4 border-t border-[#EEEEEE] text-sm text-[#2E3328] align-top">
                  <div className="font-semibold leading-snug">{item.name}</div>
                  <div className="text-xs text-[#666666] mt-0.5 leading-snug">
                    {item.details}
                  </div>
                </td>
                <td className="py-2.5 border-t border-[#EEEEEE] text-sm text-[#2E3328] text-right align-top whitespace-nowrap tabular-nums">
                  {`৳${item.lineTotal}`}
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td className="py-2.5 pr-4 border-t border-[#EEEEEE] text-sm text-[#2E3328] align-top">
                <div className="font-semibold">A4 Framed Print</div>
                <div className="text-xs text-[#666666] mt-0.5">
                  {`Qty: ${order.totalFrames || 1}`}
                </div>
              </td>
              <td className="py-2.5 border-t border-[#EEEEEE] text-sm text-[#2E3328] text-right align-top whitespace-nowrap tabular-nums">
                {`৳${receipt.subtotal}`}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* Totals */}
      <div className="mt-5 pt-2.5 border-t-2 border-[#2E3328] text-[#2E3328]">
        <div className="flex items-center justify-between text-sm mb-1.5">
          <span>Subtotal</span>
          <span className="tabular-nums">{`৳${receipt.subtotal}`}</span>
        </div>

        {receipt.showSavingsDeduction && (
          <div className="flex items-center justify-between text-sm mb-1.5 text-[#555555]">
            <span>Bundle Savings</span>
            <span className="tabular-nums">{`-৳${receipt.bundleSavings}`}</span>
          </div>
        )}

        <div className="flex items-center justify-between text-sm mb-1.5">
          <span>{`Delivery (${receipt.deliveryLabel})`}</span>
          <span className="tabular-nums">{`৳${receipt.deliveryFee}`}</span>
        </div>

        <div className="flex items-center justify-between text-lg font-bold mt-2.5 pt-2.5 border-t border-[#EEEEEE]">
          <span>TOTAL</span>
          <span className="tabular-nums">{`৳${receipt.grandTotal}`}</span>
        </div>

        <div className="flex items-center justify-between text-xs mt-2.5 mb-1">
          <span>Paid</span>
          <span className="tabular-nums">{`৳${receipt.amountPaid}`}</span>
        </div>

        <div className="flex items-center justify-between text-xs font-bold">
          <span>Balance Due</span>
          <span className="tabular-nums">{`৳${receipt.balanceDue}`}</span>
        </div>
      </div>

      {/* Closing Note */}
      <div className="mt-10 pt-5 border-t border-[#EEEEEE] text-center text-xs text-[#888888]">
        <p className="m-0">{receipt.footerNote}</p>
      </div>
    </article>
  );
};
