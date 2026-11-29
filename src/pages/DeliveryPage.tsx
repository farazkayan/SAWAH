import React from 'react';
import { SITE_CONFIG } from '../data/site-config';
import { formatPrice } from '../utils/pricing';
import { ShieldCheck, Package, RotateCcw, Phone, MessageCircle } from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';
import { SITE_URL } from '../data/seo-config';

export const DeliveryPage: React.FC = () => {
  return (
    <div className="pb-28">
      <SEOHead
        title="Delivery, Care & 3-Day Replacement Policy in Dhaka | SAWAH"
        description="Delivery throughout Dhaka for ৳70 in 3–5 days. Shatterproof acrylic front protection, care guide, and our 3-day full replacement policy for damaged frames."
        canonicalPath="/delivery"
        ogType="website"
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Delivery & Care', path: '/delivery' },
        ]}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          '@id': `${SITE_URL}/delivery#webpage`,
          name: 'Delivery, Care & Replacement Standards',
          description:
            'Courier delivery timelines, protective foam packaging, shatterproof acrylic front protection, and 3-day replacement policy across Dhaka.',
          url: `${SITE_URL}/delivery`,
        }}
      />

      {/* Editorial Header */}
      <section className="pt-10 sm:pt-20 pb-10 sm:pb-14 border-b border-[#DED8CC]">
        <div className="max-w-4xl mx-auto px-4 sm:px-8">
          <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C] mb-3">
            <span>DELIVERY &amp; CARE</span>
            <span className="text-[#F15B3B]">/</span>
            <span>STANDARDS</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-normal text-[#1F211D] tracking-tight leading-[1.06]">
            Delivery &amp; Policy Standards
          </h1>
          <p className="mt-4 text-sm sm:text-lg text-[#1F211D]/80 max-w-2xl leading-relaxed">
            Every frame is handcrafted in Dhaka, wrapped in shock-absorbing protective foam, and delivered securely across Dhaka with Cash on Delivery (COD). Handcrafted and assembled with care in Dhaka.
          </p>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-16 space-y-16">
        {/* Rates & Transit */}
        <section className="space-y-6">
          <span className="index-label text-[#77766C] block">
            RATES &amp; TIMELINES
          </span>
          <h2 className="font-serif text-3xl font-normal text-[#1F211D]">
            Dhaka Delivery Standards
          </h2>

          <div className="border border-[#DED8CC] bg-[#FAF8F5] p-6 sm:p-8 space-y-4 rounded-[2px] text-xs text-[#1F211D]">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-[#DED8CC] pb-4">
              <div>
                <h3 className="font-serif text-2xl font-normal text-[#1F211D]">Dhaka Metropolitan Area</h3>
                <p className="text-[#77766C] text-xs mt-0.5">Online delivery service exclusively throughout Dhaka</p>
              </div>
              <div className="text-left sm:text-right">
                <span className="font-mono text-xl font-semibold text-[#1F211D]">{formatPrice(SITE_CONFIG.delivery.charge)}</span>
                <span className="block text-[11px] text-[#77766C]">Flat delivery fee</span>
              </div>
            </div>

            <div className="space-y-3 pt-2 text-[#77766C] leading-relaxed">
              <p>
                • <strong>Service Area:</strong> SAWAH is an online-only contemporary framing business serving <strong>Dhaka, Bangladesh only</strong>. We do not operate a physical shop or showroom.
              </p>
              <p>
                • <strong>Delivery Fee:</strong> Flat <strong>৳70</strong> throughout Dhaka. Delivery is charged separately from the product price.
              </p>
              <p>
                • <strong>Estimated Time:</strong> Standard estimated delivery is <strong>3–5 days</strong> (calendar days). This is an estimate, not a guaranteed deadline. Larger orders or unavoidable transit circumstances may take longer.
              </p>
              <p>
                • <strong>Payment Method:</strong> <strong>Cash on Delivery (COD) only</strong>. Pay in cash to the courier upon receiving and inspecting your package.
              </p>
            </div>
          </div>
        </section>

        {/* 3-Day Replacement Policy */}
        <section id="replacement" className="border-t border-[#DED8CC] pt-12 space-y-6 scroll-mt-24">
          <span className="index-label text-[#77766C] block">
            REPLACEMENT POLICY
          </span>
          <h2 className="font-serif text-3xl font-normal text-[#1F211D]">
            Our 3-Day Replacement Policy
          </h2>

          <div className="border border-[#DED8CC] bg-[#FAF8F5] p-6 sm:p-8 space-y-4 rounded-[2px] text-xs">
            <div className="flex items-start gap-3">
              <RotateCcw className="w-5 h-5 text-[#F15B3B] shrink-0 mt-0.5" />
              <div className="space-y-2 text-[#1F211D]">
                <h3 className="font-semibold text-sm">Full Replacement Guarantee</h3>
                <p className="text-[#77766C] leading-relaxed">
                  SAWAH offers a <strong>full replacement</strong> if:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-[#1F211D]">
                  <li>A frame arrives damaged during transit.</li>
                  <li>The photo printing is incorrect.</li>
                </ul>
                <p className="text-[#77766C] leading-relaxed pt-1">
                  Customers must request the replacement within <strong>3 days of receiving the frame</strong>.
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-[#DED8CC] flex flex-wrap items-center gap-4 text-xs">
              <span className="text-[#77766C]">To request a replacement, contact us with your order reference:</span>
              <a
                href={SITE_CONFIG.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#1F211D] bg-white text-[#1F211D] hover:bg-[#1F211D] hover:text-white rounded-[1px] transition-colors font-medium"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#F15B3B]" />
                <span>WhatsApp: {SITE_CONFIG.phone}</span>
              </a>
              <a
                href={`tel:${SITE_CONFIG.phoneTel}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#DED8CC] bg-white text-[#1F211D] hover:border-[#1F211D] rounded-[1px] transition-colors font-medium"
              >
                <Phone className="w-3.5 h-3.5 text-[#77766C]" />
                <span>Call {SITE_CONFIG.phone}</span>
              </a>
            </div>
          </div>
        </section>

        {/* Protection & Front Glazing */}
        <section id="packaging" className="border-t border-[#DED8CC] pt-12 space-y-6 scroll-mt-24">
          <span className="index-label text-[#77766C] block">
            FRONT PROTECTION &amp; PACKAGING
          </span>
          <h2 className="font-serif text-3xl font-normal text-[#1F211D]">
            Shatterproof Acrylic Front Protection
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
            <div className="p-6 border border-[#DED8CC] bg-sage/50 space-y-2 rounded-[2px]">
              <ShieldCheck className="w-5 h-5 text-[#F15B3B]" />
              <h3 className="font-semibold text-[#1F211D] text-sm">Safe in Transit</h3>
              <p className="text-[#1F211D]/75 leading-relaxed">
                Unlike fragile sheet glass which can shatter in courier handling, shatterproof acrylic front protection is impact-resistant and travels safely.
              </p>
            </div>

            <div className="p-6 border border-[#DED8CC] bg-sage/50 space-y-2 rounded-[2px]">
              <Package className="w-5 h-5 text-[#F15B3B]" />
              <h3 className="font-semibold text-[#1F211D] text-sm">Protective Cushioning</h3>
              <p className="text-[#1F211D]/75 leading-relaxed">
                Individually wrapped in shock-absorbing foam with corner protection to ensure your frame arrives in pristine condition.
              </p>
            </div>

            <div className="p-6 border border-[#DED8CC] bg-sage/50 space-y-2 rounded-[2px]">
              <ShieldCheck className="w-5 h-5 text-[#F15B3B]" />
              <h3 className="font-semibold text-[#1F211D] text-sm">Standard Feature</h3>
              <p className="text-[#1F211D]/75 leading-relaxed">
                Every frame includes shatterproof acrylic front protection as a standard feature, at no extra charge.
              </p>
            </div>
          </div>
        </section>

        {/* Care Guidelines */}
        <section id="care" className="border-t border-[#DED8CC] pt-12 space-y-4 scroll-mt-24">
          <span className="index-label text-[#77766C] block">
            MAINTENANCE &amp; CARE
          </span>
          <h2 className="font-serif text-3xl font-normal text-[#1F211D]">
            Caring for Your Sawah Frame
          </h2>
          <div className="space-y-3 text-xs text-[#77766C] leading-relaxed max-w-2xl">
            <p>
              • <strong>Cleaning the acrylic:</strong> Wipe gently with a dry, clean microfiber cloth. Never use paper towels, coarse cloths, or ammonia-based household window cleaners, as these can haze acrylic surfaces.
            </p>
            <p>
              • <strong>Wall placement:</strong> For best longevity, hang away from areas with active humidity or continuous harsh direct sunlight.
            </p>
            <p>
              • <strong>Wall-hanging hook:</strong> Every frame comes with a pre-installed wall-hanging hook for immediate, balanced hanging.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
