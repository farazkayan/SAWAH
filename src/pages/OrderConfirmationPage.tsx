import React, { useEffect, useState } from 'react';
import { Link } from '../context/RouterContext';
import { CustomerOrder } from '../types';
import { getOrderById } from '../services/order-service';
import { formatPrice } from '../utils/pricing';
import { ProductMedia } from '../components/ui/ProductMedia';
import { Printer, ArrowRight } from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';

export const OrderConfirmationPage: React.FC<{ orderId: string }> = ({ orderId }) => {
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    getOrderById(orderId).then((found) => {
      if (isMounted) {
        setOrder(found);
        setLoading(false);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [orderId]);

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-5 py-20 animate-pulse space-y-4">
        <div className="h-6 bg-[#EBE6DC] w-1/3" />
        <div className="h-28 bg-[#EBE6DC] w-full" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-md mx-auto px-5 py-24 text-center">
        <SEOHead
          title="Order Not Located | SAWAH"
          description="The requested order reference could not be found."
          canonicalPath={`/order-confirmation/${orderId}`}
          noindex={true}
        />
        <h2 className="font-serif text-3xl font-normal text-[#1F211D]">Order Not Located</h2>
        <p className="text-[#77766C] text-xs mt-2">
          Reference &ldquo;{orderId}&rdquo; was not found in active session history.
        </p>
        <Link
          href="/shop"
          className="mt-6 inline-block px-6 py-3 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors"
        >
          Return to Shop
        </Link>
      </div>
    );
  }

  const formattedDate = new Date(order.createdAt).toLocaleDateString('en-BD', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="pb-28 pt-8 max-w-3xl mx-auto px-5 sm:px-8">
      <SEOHead
        title={`Order Confirmed (${order.orderId}) | SAWAH`}
        description="Thank you for your picture framing order with SAWAH Dhaka."
        canonicalPath={`/order-confirmation/${order.orderId}`}
        noindex={true}
      />
      <div className="border border-[#DED8CC] bg-[#FAF8F5] p-6 sm:p-10 shadow-xs space-y-8 rounded-[2px]">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 pb-6 border-b border-[#DED8CC]">
          <div>
            <span className="index-label text-[#77766C] block mb-1">
              ORDER CONFIRMED
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#1F211D]">
              Thank you for your order.
            </h1>
            <p className="text-xs text-[#77766C] mt-1.5 font-mono">
              Reference: <strong className="text-[#1F211D]">{order.orderId}</strong> · {formattedDate}
            </p>
          </div>

          <button
            onClick={() => window.print()}
            className="self-start sm:self-auto px-3.5 py-2 border border-[#DED8CC] bg-white text-[#1F211D] hover:border-[#1F211D] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer rounded-[1px]"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Receipt</span>
          </button>
        </div>

        {/* Status notice */}
        <div className="text-xs text-[#1F211D] leading-relaxed bg-[#F4F0E8] p-4 border border-[#DED8CC] rounded-[1px]">
          <p>
            Your frame is being prepared with care in Dhaka. We will coordinate delivery to <strong>{order.shippingAddress.phoneNumber}</strong> upon dispatch.
          </p>
        </div>

        {/* Shipping & Payment summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs text-[#1F211D] pb-6 border-b border-[#DED8CC]">
          <div>
            <span className="index-label text-[#77766C] block mb-1">
              DESTINATION
            </span>
            <p className="font-semibold">{order.shippingAddress.fullName}</p>
            <p className="text-[#77766C]">{order.shippingAddress.addressLine}</p>
            <p className="text-[#77766C]">
              {order.shippingAddress.cityZone === 'dhaka' ? 'Dhaka Metro' : 'Outside Dhaka (Nationwide)'}
            </p>
          </div>

          <div>
            <span className="index-label text-[#77766C] block mb-1">
              PAYMENT &amp; SPEED
            </span>
            <p className="font-semibold">
              {order.paymentMethod === 'cash_on_delivery'
                ? 'Cash on Delivery (COD)'
                : 'Direct Transfer / bKash'}
            </p>
            <p className="text-[#77766C]">
              {order.deliverySpeed === 'standard' ? 'Standard Insured' : 'Express Courier'} (3–5 working days)
            </p>
          </div>
        </div>

        {/* Items List */}
        <div className="space-y-4">
          <div className="divide-y divide-[#DED8CC]">
            {order.items.map((item) => (
              <div key={item.id} className="py-3.5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-12 shrink-0 bg-[#EBE6DC] overflow-hidden border border-[#DED8CC] rounded-[1px] relative">
                    {item.isCustomFrame && item.customThumbnailUrl ? (
                      <img
                        src={item.customThumbnailUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ProductMedia
                        src={item.imagePath}
                        alt={item.name}
                        aspectRatio="4/5"
                        frameTone={item.frameTone}
                        dimensions={item.dimensions}
                        showMatting={false}
                      />
                    )}
                  </div>
                  <div>
                    <h3 className="font-medium text-[#1F211D]">{item.name}</h3>
                    <p className="text-[11px] text-[#77766C] font-mono">
                      {item.isCustomFrame
                        ? `${item.frameFinish === 'black' ? 'Matte Black' : 'Studio White'} · ${item.orientation === 'portrait' ? 'Portrait' : 'Landscape'}`
                        : item.isCollection
                        ? `Curated Collection · Set of ${item.frameCount || 2} Frames`
                        : `${item.sizeName?.split('·')[0].trim() || 'A4 Frame'} · ${item.frameFinish === 'white' ? 'Studio White' : 'Matte Black'}`}
                    </p>
                  </div>
                </div>

                <span className="font-mono text-[#1F211D] font-semibold tabular-nums">
                  Qty {item.quantity}
                </span>
              </div>
            ))}
          </div>

          {/* Totals Snapshot */}
          {(() => {
            const frameTotal = order.totalFrames || order.items.reduce((s, i) => s + i.quantity, 0);
            return (
              <div className="border-t border-[#DED8CC] pt-3 space-y-2 text-xs text-[#77766C]">
                <div className="flex justify-between">
                  <span>Total Physical Frames</span>
                  <span className="tabular-nums font-mono font-semibold text-[#1F211D]">
                    {frameTotal} {frameTotal === 1 ? 'piece' : 'pieces'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Frame Bundle — {order.bundleTierLabel || `${frameTotal} pieces`}</span>
                  <span className="tabular-nums font-semibold text-[#1F211D] font-mono">{formatPrice(order.subtotal)}</span>
                </div>
                {order.savings !== undefined && order.savings > 0 && (
                  <div className="flex justify-between text-[#F15B3B] font-semibold">
                    <span>Bundle Savings (৳99/extra frame)</span>
                    <span className="tabular-nums font-mono font-bold">−{formatPrice(order.savings)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span className="tabular-nums font-semibold text-[#1F211D] font-mono">
                    {order.deliveryFee === 0 ? 'Complimentary' : formatPrice(order.deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-semibold text-[#1F211D] pt-2 border-t border-[#DED8CC]">
                  <span>Total</span>
                  <span className="tabular-nums font-serif text-2xl">{formatPrice(order.total)}</span>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Bottom link */}
        <div className="pt-2 text-center">
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-[#1F211D] underline underline-offset-4 hover:text-[#F15B3B] transition-colors"
          >
            <span>Continue to Shop</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
