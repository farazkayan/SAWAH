import React from 'react';
import { FramePricingResult, formatPrice } from '../../utils/pricing';

interface PriceBreakdownProps {
  pricing: FramePricingResult;
  totalFrames: number;
  /** Omit where delivery has not been worked out yet, such as the bag. */
  deliveryFee?: number;
  totalLabel: string;
}

/** Frames, saving, delivery, total: each line adds up to the one below it. */
export const PriceBreakdown: React.FC<PriceBreakdownProps> = ({
  pricing,
  totalFrames,
  deliveryFee,
  totalLabel,
}) => (
  <dl className="space-y-2 text-sm text-[#6B695E]">
    <div className="flex items-baseline justify-between gap-4">
      <dt>
        {totalFrames} {totalFrames === 1 ? 'frame' : 'frames'}
      </dt>
      <dd className="tabular-nums text-[#1F211D]">{formatPrice(pricing.referencePrice)}</dd>
    </div>

    {pricing.savings > 0 && (
      <div className="flex items-baseline justify-between gap-4">
        <dt>Multi-frame saving</dt>
        <dd className="tabular-nums font-medium text-[#B23A1E] dark:text-[#FF8A6B]">−{formatPrice(pricing.savings)}</dd>
      </div>
    )}

    {deliveryFee !== undefined && (
      <div className="flex items-baseline justify-between gap-4">
        <dt>Delivery in Dhaka</dt>
        <dd className="tabular-nums text-[#1F211D]">
          {deliveryFee === 0 ? 'Free' : formatPrice(deliveryFee)}
        </dd>
      </div>
    )}

    <div className="flex items-baseline justify-between gap-4 border-t border-[#DED8CC] pt-3 text-[#1F211D]">
      <dt className="text-base font-semibold">{totalLabel}</dt>
      <dd className="font-serif text-3xl leading-none tabular-nums">
        {formatPrice(pricing.subtotal + (deliveryFee ?? 0))}
      </dd>
    </div>
  </dl>
);
