import React from 'react';
import { Link } from '../context/RouterContext';
import { ArrowRight } from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';
import { getOrganizationSchema } from '../data/seo-config';

export const AboutPage: React.FC = () => {
  return (
    <div className="pb-28">
      <SEOHead
        title="Our Story · Contemporary Framing Handcrafted in Dhaka | SAWAH"
        description="Learn about SAWAH's mission to give everyday photographs an intentional place through contemporary, accessible A4 framing handcrafted in Dhaka."
        canonicalPath="/about"
        ogType="website"
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'About Sawah', path: '/about' },
        ]}
        jsonLd={getOrganizationSchema()}
      />

      {/* Editorial Header */}
      <section className="pt-10 sm:pt-24 pb-10 sm:pb-14 border-b border-[#DED8CC]">
        <div className="max-w-4xl mx-auto px-4 sm:px-8">
          <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C] mb-3">
            <span>ABOUT SAWAH</span>
            <span className="text-[#F15B3B]">/</span>
            <span>OUR STORY</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-6xl text-[#1F211D] leading-[1.05] tracking-tight font-normal max-w-3xl">
            Helping people give their favourite photos a place in everyday life.
          </h1>
          <p className="mt-4 sm:mt-6 text-sm sm:text-lg text-[#1F211D]/80 leading-relaxed max-w-2xl">
            Sawah began with two founders, a simple idea, and bigger ambitions: to help people give their favourite photos a place in everyday life.
          </p>
        </div>
      </section>

      {/* Narrative Section */}
      <section className="max-w-4xl mx-auto px-4 sm:px-8 py-10 sm:py-20 space-y-10 sm:space-y-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-14 text-sm sm:text-base text-[#1F211D]/80 leading-relaxed">
          <div>
            <span className="index-label text-[#77766C] block mb-2">
              WHERE WE ARE STARTING
            </span>
            <p>
              We’re starting with handcrafted A4 picture frames in black and white, with portrait and landscape options and shatterproof acrylic glazing. Handcrafted and assembled with care in Dhaka. Customers can upload their own photos to preview them in a frame.
            </p>
          </div>

          <div>
            <span className="index-label text-[#77766C] block mb-2">
              WHERE WE ARE HEADED
            </span>
            <p>
              We hope to grow Sawah into a bigger brand with more collections over time. This is the beginning. We believe a frame creates an intentional boundary, draws attention toward an image, and gives personal memories an enduring presence.
            </p>
          </div>
        </div>

        {/* 3 Core Principles */}
        <div className="border border-[#DED8CC] bg-[#FAF8F5] p-6 sm:p-12 space-y-6 sm:space-y-8 rounded-[2px]">
          <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C]">
            <span>THE FRAME INDEX</span>
            <span>/</span>
            <span>OUR PRODUCT TRUTH</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 text-xs">
            <div className="space-y-2">
              <span className="font-mono text-[#F15B3B] text-[11px] font-semibold">01</span>
              <h3 className="font-serif text-lg font-normal text-[#1F211D]">
                A4 Geometry
              </h3>
              <p className="text-[#77766C] leading-relaxed">
                Standard ISO A4 (210 × 297 mm) proportion. Handcrafted to complement personal photographs, art prints, and drawings.
              </p>
            </div>

            <div className="space-y-2">
              <span className="font-mono text-[#F15B3B] text-[11px] font-semibold">02</span>
              <h3 className="font-serif text-lg font-normal text-[#1F211D]">
                Shatterproof Acrylic
              </h3>
              <p className="text-[#77766C] leading-relaxed">
                Shatterproof acrylic front protection provides crystal-clear clarity without the fragile danger of standard glass, ensuring safe delivery across Dhaka and lightweight wall hanging.
              </p>
            </div>

            <div className="space-y-2">
              <span className="font-mono text-[#F15B3B] text-[11px] font-semibold">03</span>
              <h3 className="font-serif text-lg font-normal text-[#1F211D]">
                Glossy Photo Printing
              </h3>
              <p className="text-[#77766C] leading-relaxed">
                Upload your picture in our Studio. We print your photograph on glossy photo paper and carefully mount it inside your frame, complete with a pre-installed wall-hanging hook.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-[#DED8CC] flex flex-wrap items-center gap-3 sm:gap-5">
            <Link
              href="/shop"
              className="min-h-[44px] px-6 py-3.5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white transition-all inline-flex items-center gap-2"
            >
              <span>Explore The Frames</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            <Link
              href="/custom-frame"
              className="min-h-[44px] px-5 py-3.5 border border-[#1F211D] text-[#1F211D] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D] hover:text-[#F4F0E8] transition-all inline-flex items-center gap-2"
            >
              <span>Create a Frame</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Frame Care Guide */}
        <section
          aria-labelledby="frame-care-guide-heading"
          className="border border-[#DED8CC] bg-sage/50 p-4 sm:p-10 space-y-5 sm:space-y-6 rounded-[2px]"
        >
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-mono tracking-[0.14em] uppercase text-[#1F211D]/75">
              <span>FRAME CARE GUIDE</span>
              <span aria-hidden="true">/</span>
              <span>MAINTENANCE &amp; HANDLING</span>
            </div>
            <h2
              id="frame-care-guide-heading"
              className="font-serif text-2xl sm:text-3xl font-normal text-[#1F211D]"
            >
              Caring for Your Sawah Frame
            </h2>
            <p className="text-xs sm:text-sm text-[#1F211D]/75 leading-relaxed max-w-2xl">
              Each frame uses shatterproof acrylic glazing and a matte handcrafted border. Keep this care guide handy to preserve optical clarity and finish.
            </p>
          </div>

          <div className="border border-[#DED8CC] bg-[#FFFFFF] p-2.5 sm:p-6 rounded-[2px] shadow-sm overflow-hidden">
            <div className="relative w-full aspect-[2000/1414] overflow-hidden bg-[#FFFFFF]">
              <picture>
                <source
                  type="image/webp"
                  srcSet="/images/editorial/care-guide-480.webp 480w, /images/editorial/care-guide-960.webp 960w"
                  sizes="(max-width: 640px) 92vw, 820px"
                />
                <img
                  src="/assets/aistudio/Do_not_use_water__alcohol__oranycleaningagents_on_the_frame_or_acrylic_surface._Clean_only_with_a_soft__dry_microfiber_cloth._Keep_away_from_direct_sunlight__heat__and_moisture_to_prevent_damage_o_874347ff.png"
                  alt="SAWAH Frame Care Guide: Do not use water, alcohol, or any cleaning agents on the frame or acrylic surface. Clean only with a soft, dry microfiber cloth. Keep away from direct sunlight, heat, and moisture to prevent damage or fading. Avoid touching the acrylic surface directly; handle the frame by its edges. Store in a cool, dry place and avoid rough handling or pressure."
                  loading="lazy"
                  decoding="async"
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 w-[70.7%] h-auto max-w-none select-none"
                />
              </picture>
            </div>
          </div>
        </section>

        {/* Contact Strip */}
        <div className="border-t border-[#DED8CC] pt-12 flex flex-col sm:flex-row items-baseline justify-between gap-6">
          <div className="space-y-1">
            <h4 className="font-serif text-xl font-normal text-[#1F211D]">
              Have questions about our frames?
            </h4>
            <p className="text-xs text-[#77766C] max-w-md">
              We are two founders running this business directly. Reach out anytime for sizing queries or custom photo assistance.
            </p>
          </div>

          <Link
            href="/contact"
            className="text-xs font-semibold tracking-wider uppercase text-[#1F211D] underline underline-offset-4 hover:text-[#F15B3B] inline-flex items-center gap-1.5 shrink-0"
          >
            <span>Contact Us Directly</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
};
