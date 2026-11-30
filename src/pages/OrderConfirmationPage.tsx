import React, { useEffect, useState } from 'react';
import { Link } from '../context/RouterContext';
import { useCustomerAuth } from '../context/AuthContext';
import { CustomerOrder } from '../types';
import { getOrderById } from '../services/order-service';
import { printOrderReceipt } from '../utils/order-receipt';
import { OrderReceiptCard } from '../components/order/OrderReceiptCard';
import { Printer, ArrowRight, Package } from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';

export const OrderConfirmationPage: React.FC<{ orderId: string }> = ({ orderId }) => {
  const { user } = useCustomerAuth();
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
      <div className="max-w-[460px] mx-auto px-5 py-16 animate-pulse space-y-5">
        <div className="h-5 bg-[#EBE6DC] w-1/3" />
        <div className="h-[520px] bg-[#EBE6DC] w-full" />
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
        <h1 className="font-serif text-3xl font-normal text-[#1F211D]">Order Not Located</h1>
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

  return (
    <div className="pb-28 pt-10 sm:pt-14 px-5 sm:px-8">
      <SEOHead
        title={`Order Confirmed (${order.orderId}) | SAWAH`}
        description="Thank you for your picture framing order with SAWAH Dhaka."
        canonicalPath={`/order-confirmation/${order.orderId}`}
        noindex={true}
      />

      <div className="mx-auto max-w-[460px]">
        {/* Compact Confirmation Header + Print Action */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <span className="index-label text-[#F15B3B] block mb-1">
              ORDER CONFIRMED
            </span>
            <h1 className="font-serif text-3xl font-normal text-[#1F211D] leading-tight">
              Thank you for your order.
            </h1>
          </div>

          <button
            type="button"
            onClick={() => printOrderReceipt(order)}
            className="self-start sm:self-auto px-3.5 py-2 border border-[#DED8CC] bg-white text-[#1F211D] hover:border-[#1F211D] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer rounded-[2px] shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Receipt</span>
          </button>
        </div>

        {/* Clean Minimalist Paper Receipt (Matches Admin Dashboard Receipt) */}
        <OrderReceiptCard order={order} />

        {/* Subtle Delivery Reassurance & Navigation */}
        <div className="mt-6 text-center space-y-5">
          <p className="text-xs text-[#77766C] leading-relaxed">
            Your order is being prepared in Dhaka. We will coordinate delivery on{' '}
            <strong className="text-[#1F211D] font-medium tabular-nums">
              {order.shippingAddress.phoneNumber}
            </strong>{' '}
            upon dispatch (estimated 3–5 days).
          </p>

          <div className="flex flex-wrap items-center justify-center gap-6 pt-1">
            {user && (
              <Link
                href={`/account/orders/${order.orderId}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase text-[#1F211D] underline underline-offset-4 hover:text-[#F15B3B] transition-colors"
              >
                <Package className="w-3.5 h-3.5" />
                <span>Track Order</span>
              </Link>
            )}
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
    </div>
  );
};
