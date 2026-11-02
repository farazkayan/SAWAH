import React, { useState } from 'react';
import { SITE_CONFIG } from '../../data/site-config';
import { Link } from '../../context/RouterContext';
import { X } from 'lucide-react';

export const AnnouncementBar: React.FC = () => {
  const [isDismissed, setIsDismissed] = useState(false);

  if (isDismissed || !SITE_CONFIG.announcement.enabled) return null;

  return (
    <div className="relative bg-[#1F211D] text-[#F4F0E8] text-[10px] sm:text-[11px] py-2 pl-4 pr-9 sm:px-6 border-b border-[#2E312B] tracking-wide text-center">
      <div className="max-w-5xl mx-auto flex items-center justify-center gap-1.5 sm:gap-2">
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#F15B3B] shrink-0" aria-hidden="true" />
        <span className="font-medium text-[#F4F0E8]/90">
          <span className="sm:hidden">Dhaka Delivery ৳70 · Frames from ৳499</span>
          <span className="hidden sm:inline">Handcrafted Contemporary Frames in Dhaka · Flat ৳70 Delivery · From ৳499</span>
        </span>
        <span className="hidden sm:inline text-[#77766C]" aria-hidden="true">/</span>
        <span className="hidden sm:inline text-[#DED8CC]">
          ৳499 first frame · +৳400 each additional frame
        </span>
        <span className="hidden md:inline text-[#77766C]" aria-hidden="true">/</span>
        <Link
          href="/delivery"
          className="hidden md:inline text-[#DED8CC] hover:text-[#F15B3B] underline underline-offset-2 transition-colors"
        >
          Delivery Details
        </Link>
      </div>

      <button
        onClick={() => setIsDismissed(true)}
        aria-label="Dismiss announcement"
        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#77766C] hover:text-[#F4F0E8] p-1 text-xs cursor-pointer transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
