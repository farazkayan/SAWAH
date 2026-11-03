import React from 'react';
import { Link } from '../context/RouterContext';
import { ArrowRight, Sparkles } from 'lucide-react';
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
      <section className="pt-16 sm:pt-24 pb-14 border-b border-[#DED8CC]">
        <div className="max-w-4xl mx-auto px-5 sm:px-8">
          <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C] mb-3">
            <span>ABOUT SAWAH</span>
            <span>/</span>
            <span>OUR STORY</span>
          </div>
          <h1 className="font-serif text-4xl sm:text-6xl text-[#1F211D] leading-[1.05] tracking-tight font-normal max-w-3xl">
            Helping people give their favourite photos a place in everyday life.
          </h1>
          <p className="mt-6 text-base sm:text-lg text-[#1F211D]/80 leading-relaxed max-w-2xl">
            Sawah began with two founders, a simple idea, and bigger ambitions: to help people give their favourite photos a place in everyday life.
          </p>
        </div>
      </section>

      {/* Narrative Section */}
      <section className="max-w-4xl mx-auto px-5 sm:px-8 py-16 sm:py-20 space-y-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 lg:gap-14 text-sm sm:text-base text-[#1F211D]/80 leading-relaxed">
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
        <div className="border border-[#DED8CC] bg-[#FAF8F5] p-8 sm:p-12 space-y-8 rounded-[2px]">
          <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C]">
            <span>THE FRAME INDEX</span>
            <span>/</span>
            <span>OUR PRODUCT TRUTH</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-xs">
            <div className="space-y-2">
              <span className="font-mono text-[#F15B3B] text-[11px] font-semibold">01</span>
              <h3 className="font-serif text-lg font-normal text-[#1F211D]">
                A4 Geometry
              </h3>
              <p className="text-[#77766C] leading-relaxed">
                Standard ISO A4 (210 × 297 mm) proportion. Designed with a 20mm face and 24mm profile depth to complement drawings, prints, and personal photographs.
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

          <div className="pt-4 border-t border-[#DED8CC] flex flex-wrap items-center gap-5">
            <Link
              href="/shop"
              className="px-6 py-3.5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-all inline-flex items-center gap-2"
            >
              <span>Explore The Frames</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            <Link
              href="/custom-frame"
              className="px-5 py-3.5 border border-[#1F211D] text-[#1F211D] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-white hover:text-[#F15B3B] transition-all inline-flex items-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F15B3B]" />
              <span>Create a Frame</span>
            </Link>
          </div>
        </div>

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
