import React from 'react';
import { Link } from '../context/RouterContext';
import { SEOHead } from '../components/seo/SEOHead';
import { EDITORIAL_GUIDES } from '../data/editorial-guides';
import { getCatalogDirectorySchema } from '../data/seo-config';
import { ArrowRight, BookOpen, Upload } from 'lucide-react';

export const GuidesHubPage: React.FC = () => {
  const allGuideItems = [
    {
      name: 'How to Choose, Prepare & Hang A4 Photo Frames in Dhaka',
      path: '/framing-guide',
    },
    ...EDITORIAL_GUIDES.map((guide) => ({
      name: guide.title,
      path: guide.path,
    })),
  ];

  return (
    <div className="pb-24">
      <SEOHead
        title="Photo Framing & Wall Decor Guides for Dhaka | SAWAH"
        description="Practical guides from SAWAH Dhaka on personalized photo frame gifts, A4 gallery wall layouts, print resolution DPI, and shatterproof acrylic frame care."
        canonicalPath="/guides"
        ogType="website"
        ogImage="/images/editorial/gallery-interior-1200.webp"
        ogImageAlt="Minimalist gallery wall with handcrafted SAWAH A4 picture frames"
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Framing Guides', path: '/guides' },
        ]}
        jsonLd={getCatalogDirectorySchema({
          path: '/guides',
          name: 'SAWAH Framing & Wall Decor Guides',
          description:
            'Practical framing, photo printing, gifting, and gallery wall guides written by SAWAH Studio in Dhaka.',
          items: allGuideItems,
        })}
      />

      {/* Editorial Header */}
      <section className="pt-10 sm:pt-16 pb-10 sm:pb-14 border-b border-[#DED8CC]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase tracking-[0.12em] text-[#6B695E] mb-5"
          >
            <Link href="/" className="hover:text-[#1F211D] transition-colors">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#1F211D]">Framing Guides</span>
          </nav>

          <div className="max-w-3xl space-y-4">
            <p className="text-[11px] font-mono tracking-[0.18em] uppercase text-[#6B695E]">
              SAWAH STUDIO JOURNAL · DHAKA
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[58px] font-normal text-[#1F211D] leading-[1.04] tracking-tight">
              Practical guides to <span className="italic">framing well.</span>
            </h1>
            <p className="text-sm sm:text-base text-[#1F211D]/80 leading-relaxed max-w-2xl">
              Clear, honest references from our Dhaka framing studio—covering A4 dimensions, photo print resolution, personalized gift ideas, gallery wall spacing, and shatterproof acrylic care.
            </p>
          </div>
        </div>
      </section>

      {/* Flagship Reference Guide */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 pt-10 sm:pt-14">
        <div className="border border-[#DED8CC] bg-[#FAF8F5] rounded-[2px] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 bg-[#EFE9DF] border-b lg:border-b-0 lg:border-r border-[#DED8CC] overflow-hidden">
            <img
              src="/images/editorial/atelier-craft-1200.webp"
              alt="Handcrafted SAWAH A4 picture frame studio workbench and assembly tools in Dhaka"
              width={1200}
              height={900}
              loading="eager"
              decoding="async"
              className="w-full h-full object-cover aspect-[4/3] lg:aspect-auto"
            />
          </div>
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tracking-[0.14em] uppercase text-[#6B695E]">
                <span className="text-[#F15B3B] font-semibold">Core Reference</span>
                <span aria-hidden="true">·</span>
                <span>Dimensions, DPI &amp; Hanging</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-4xl font-normal text-[#1F211D] leading-tight">
                <Link href="/framing-guide" className="hover:text-[#F15B3B] transition-colors">
                  How to Choose, Prepare &amp; Hang A4 Photo Frames in Dhaka
                </Link>
              </h2>
              <p className="text-sm text-[#1F211D]/80 leading-relaxed">
                Our flagship technical reference covering ISO 216 A4 measurements (210 × 297 mm), recommended pixel dimensions for 300 DPI glossy photo printing, sensor aspect ratios, and eye-level hanging heights.
              </p>
            </div>
            <div>
              <Link
                href="/framing-guide"
                className="inline-flex items-center gap-2 px-5 min-h-[44px] bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Read Framing &amp; Print Guide</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Guides Grid */}
      <section
        aria-label="Additional framing and gifting guides"
        className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 pt-10 sm:pt-14"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {EDITORIAL_GUIDES.map((guide) => (
            <article
              key={guide.slug}
              className="border border-[#DED8CC] bg-[#FAF8F5] rounded-[2px] overflow-hidden flex flex-col justify-between"
            >
              <div>
                <Link
                  href={guide.path}
                  className="block aspect-[4/3] bg-[#EFE9DF] border-b border-[#DED8CC] overflow-hidden"
                >
                  <img
                    src={guide.heroImage}
                    alt={guide.heroImageAlt}
                    width={900}
                    height={675}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                  />
                </Link>
                <div className="p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[#6B695E]">
                    <span>{guide.category}</span>
                    <span>{guide.readingTime}</span>
                  </div>
                  <h2 className="font-serif text-2xl font-normal text-[#1F211D] leading-snug">
                    <Link href={guide.path} className="hover:text-[#F15B3B] transition-colors">
                      {guide.title}
                    </Link>
                  </h2>
                  <p className="text-xs sm:text-sm text-[#1F211D]/80 leading-relaxed">
                    {guide.excerpt}
                  </p>
                </div>
              </div>

              <div className="px-6 pb-6 pt-2">
                <Link
                  href={guide.path}
                  className="inline-flex items-center gap-2 min-h-[44px] text-xs font-semibold uppercase tracking-[0.12em] text-[#1F211D] hover:text-[#F15B3B] transition-colors"
                >
                  <span>Read Guide</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Studio Action Strip */}
      <section className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 pt-14">
        <div className="border border-[#1F211D] bg-[#1F211D] text-[#F4F0E8] p-8 sm:p-10 rounded-[2px] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-[11px] font-mono tracking-[0.16em] uppercase text-[#F15B3B]">
              READY TO FRAME
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-normal text-white">
              Try your own photo in the Custom Frame Studio.
            </h2>
            <p className="text-xs sm:text-sm text-[#DED8CC] leading-relaxed">
              Preview your crop live inside Matte Black or Studio White A4 frames—৳499 with glossy printing included and ৳70 flat delivery in Dhaka.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/custom-frame"
              className="px-6 min-h-[46px] bg-[#F15B3B] text-white text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] hover:bg-[#E04F30] transition-colors inline-flex items-center gap-2"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Create a Frame</span>
            </Link>
            <Link
              href="/shop"
              className="px-6 min-h-[46px] border border-[#DED8CC]/40 text-[#F4F0E8] hover:border-white text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] transition-colors inline-flex items-center gap-2"
            >
              <span>Shop All Frames</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
