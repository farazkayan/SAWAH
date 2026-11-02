import React from 'react';
import { SITE_CONFIG } from '../data/site-config';
import { formatPrice } from '../utils/pricing';
import { ShieldCheck, Package, Sparkles } from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';
import { SITE_URL } from '../data/seo-config';

export const DeliveryPage: React.FC = () => {
  return (
    <div className="pb-28">
      <SEOHead
        title="Packaging, Delivery & Care in Dhaka | SAWAH Frames"
        description="Reliable home delivery across Dhaka in 3–5 working days. Secure shock-absorbing packaging, delivery rates, and acrylic cleaning instructions."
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
          name: 'Safe Packaging & Delivery Standards',
          description:
            'Courier delivery timelines, protective foam packaging, and acrylic glazing care instructions for picture frames across Dhaka.',
          url: `${SITE_URL}/delivery`,
        }}
      />

      {/* Editorial Header */}
      <section className="pt-16 sm:pt-24 pb-14 border-b border-[#DED8CC]">
        <div className="max-w-4xl mx-auto px-5 sm:px-8">
          <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C] mb-3">
            <span>DELIVERY &amp; CARE</span>
            <span>/</span>
            <span>STANDARDS</span>
          </div>
          <h1 className="font-serif text-4xl sm:text-6xl font-normal text-[#1F211D] tracking-tight">
            Safe Packaging &amp; Delivery
          </h1>
          <p className="mt-4 text-base sm:text-lg text-[#1F211D]/80 max-w-2xl leading-relaxed">
            Every frame is handcrafted in Dhaka, wrapped in shock-absorbing foam with rigid corner protection, and delivered securely across Bangladesh.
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
            Courier Delivery Standards
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 text-xs text-[#1F211D]">
            <div className="border border-[#DED8CC] bg-[#FAF8F5] p-6 space-y-3 rounded-[2px]">
              <div className="flex justify-between items-baseline">
                <h3 className="font-serif text-xl font-normal text-[#1F211D]">Dhaka Metropolitan</h3>
                <span className="text-[#77766C] font-mono text-[11px]">3–5 working days</span>
              </div>
              <ul className="space-y-2 pt-2 border-t border-[#DED8CC] text-[#77766C]">
                <li className="flex justify-between">
                  <span>Standard Delivery:</span>
                  <strong className="text-[#1F211D] font-mono">{formatPrice(SITE_CONFIG.delivery.dhakaMetroStandard)}</strong>
                </li>
                <li className="flex justify-between">
                  <span>Express Courier:</span>
                  <strong className="text-[#1F211D] font-mono">{formatPrice(SITE_CONFIG.delivery.dhakaMetroExpress)}</strong>
                </li>
                <li className="flex justify-between font-semibold text-[#1F211D] pt-1 border-t border-[#DED8CC]">
                  <span>Orders over {formatPrice(SITE_CONFIG.delivery.freeThreshold)}:</span>
                  <span className="text-[#F15B3B]">Complimentary</span>
                </li>
              </ul>
            </div>

            <div className="border border-[#DED8CC] bg-[#FAF8F5] p-6 space-y-3 rounded-[2px]">
              <div className="flex justify-between items-baseline">
                <h3 className="font-serif text-xl font-normal text-[#1F211D]">Nationwide Bangladesh</h3>
                <span className="text-[#77766C] font-mono text-[11px]">5–7 working days</span>
              </div>
              <ul className="space-y-2 pt-2 border-t border-[#DED8CC] text-[#77766C]">
                <li className="flex justify-between">
                  <span>Standard Regional:</span>
                  <strong className="text-[#1F211D] font-mono">{formatPrice(SITE_CONFIG.delivery.nationwideStandard)}</strong>
                </li>
                <li className="flex justify-between">
                  <span>Express Regional:</span>
                  <strong className="text-[#1F211D] font-mono">{formatPrice(SITE_CONFIG.delivery.nationwideExpress)}</strong>
                </li>
                <li className="flex justify-between text-[#77766C] pt-1 border-t border-[#DED8CC]">
                  <span>Courier Partner:</span>
                  <span className="text-[#1F211D] font-medium">Insured Tracked Courier</span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Protection & Glazing */}
        <section className="border-t border-[#DED8CC] pt-12 space-y-6">
          <span className="index-label text-[#77766C] block">
            SHATTERPROOF GLAZING
          </span>
          <h2 className="font-serif text-3xl font-normal text-[#1F211D]">
            Why We Use Optical Acrylic
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
            <div className="p-6 border border-[#DED8CC] bg-[#FAF8F5] space-y-2 rounded-[2px]">
              <ShieldCheck className="w-5 h-5 text-[#F15B3B]" />
              <h3 className="font-semibold text-[#1F211D] text-sm">Safe in Transit</h3>
              <p className="text-[#77766C] leading-relaxed">
                Unlike fragile sheet glass which can shatter in courier handling, 2mm optical acrylic is impact-resistant and travels safely across the country.
              </p>
            </div>

            <div className="p-6 border border-[#DED8CC] bg-[#FAF8F5] space-y-2 rounded-[2px]">
              <Sparkles className="w-5 h-5 text-[#F15B3B]" />
              <h3 className="font-semibold text-[#1F211D] text-sm">Crystal Optical Clarity</h3>
              <p className="text-[#77766C] leading-relaxed">
                Optical-grade acrylic delivers superior light transmission without the green tint often visible on standard floating glass edges.
              </p>
            </div>

            <div className="p-6 border border-[#DED8CC] bg-[#FAF8F5] space-y-2 rounded-[2px]">
              <Package className="w-5 h-5 text-[#F15B3B]" />
              <h3 className="font-semibold text-[#1F211D] text-sm">Lightweight Wall Hanging</h3>
              <p className="text-[#77766C] leading-relaxed">
                Less than half the weight of traditional glass frames, making hanging easier, safer, and suitable for domestic drywall and masonry.
              </p>
            </div>
          </div>
        </section>

        {/* Care Guidelines */}
        <section className="border-t border-[#DED8CC] pt-12 space-y-4">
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
              • <strong>Wall placement:</strong> For best longevity, hang away from areas with active humidity or continuous harsh, direct tropical sunlight.
            </p>
            <p>
              • <strong>Hanging hardware:</strong> Dual brass D-rings are pre-installed on the back of every frame for balance and stability.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
