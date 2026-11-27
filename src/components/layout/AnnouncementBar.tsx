import React, { useState } from 'react';
import { SITE_CONFIG } from '../../data/site-config';
import { Link } from '../../context/RouterContext';
import { X } from 'lucide-react';

export const AnnouncementBar: React.FC = () => {
  const [isDismissed, setIsDismissed] = useState(false);

  if (isDismissed || !SITE_CONFIG.announcement.enabled) return null;

  return (
    <div className="relative bg-[#1F211D] text-[#F4F0E8] text-[11px] py-2 px-11 sm:px-6 border-b border-[#2E312B] tracking-[0.03em] text-center">
      <div className="max-w-5xl mx-auto flex items-center justify-center gap-2">
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#F15B3B] shrink-0" aria-hidden="true" />
        <span className="font-medium text-[#F4F0E8]/90 leading-snug">
          Handcrafted Frames in Dhaka · Flat ৳70 Delivery
        </span>
        <span className="hidden sm:inline text-[#77766C]" aria-hidden="true">·</span>
        <Link
          href="/delivery"
          className="hidden sm:inline text-[#DED8CC] hover:text-[#F15B3B] underline underline-offset-4 transition-colors"
        >
          Delivery &amp; Care
        </Link>
      </div>

      <button
        type="button"
        onClick={() => setIsDismissed(true)}
        aria-label="Dismiss announcement"
        className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[#9C988C] hover:text-[#F4F0E8] cursor-pointer transition-colors"
      >
        <X className="w-3.5 h-3.5 stroke-[1.5]" />
      </button>
    </div>
  );
};
