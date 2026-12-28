import React, { useState } from 'react';
import { SITE_CONFIG } from '../../data/site-config';
import { Link } from '../../context/RouterContext';
import { X } from 'lucide-react';

export const AnnouncementBar: React.FC = () => {
  const [isDismissed, setIsDismissed] = useState(false);

  if (isDismissed || !SITE_CONFIG.announcement.enabled) return null;

  return (
    <div className="relative bg-[#1F211D] text-[#F4F0E8] text-xs py-2 px-10 sm:px-6 border-b border-[#2E312B] text-center">
      <div className="max-w-5xl mx-auto flex items-center justify-center gap-2.5">
        <span className="font-medium text-[#F4F0E8]/92 leading-snug tabular-nums">
          <span className="hidden sm:inline">Handcrafted A4 frames in Dhaka</span>
          <span className="sm:hidden">Made in Dhaka</span>
          <span className="mx-2 text-[#F15B3B]" aria-hidden="true">/</span>
          ৳70 delivery, free from ৳5,000
        </span>
        <span className="hidden sm:inline text-[#6B695E]" aria-hidden="true">·</span>
        <Link
          href="/delivery"
          className="hidden sm:inline text-[#DED8CC] hover:text-[#F15B3B] underline underline-offset-4 transition-colors"
        >
          Delivery details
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
