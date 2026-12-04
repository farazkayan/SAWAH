import React from 'react';
import { Link } from '../context/RouterContext';
import { SEOHead } from '../components/seo/SEOHead';
import {
  EDITORIAL_GUIDES,
  getEditorialGuideBySlug,
} from '../data/editorial-guides';
import { getEditorialArticleSchema } from '../data/seo-config';
import { NotFoundPage } from './NotFoundPage';
import { ArrowLeft, ArrowRight, Upload } from 'lucide-react';

interface EditorialGuidePageProps {
  slug: string;
}

export const EditorialGuidePage: React.FC<EditorialGuidePageProps> = ({ slug }) => {
  const guide = getEditorialGuideBySlug(slug);

  if (!guide) {
    return <NotFoundPage />;
  }

  const siblingGuides = EDITORIAL_GUIDES.filter((g) => g.slug !== guide.slug);

  return (
    <div className="pb-24">
      <SEOHead
        title={guide.seoTitle}
        description={guide.description}
        canonicalPath={guide.path}
        ogType="article"
        ogImage={guide.heroImage}
        ogImageAlt={guide.heroImageAlt}
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Framing Guides', path: '/guides' },
          { name: guide.title, path: guide.path },
        ]}
        jsonLd={getEditorialArticleSchema({
          slug: guide.slug,
          path: guide.path,
          headline: guide.title,
          description: guide.description,
          imagePath: guide.heroImage,
          datePublished: guide.datePublished,
          dateModified: guide.dateModified,
          keywords: guide.keywords,
        })}
      />

      {/* Editorial Article Header */}
      <header className="pt-8 sm:pt-16 pb-10 sm:pb-12 border-b border-[#DED8CC]">
        <div className="max-w-4xl mx-auto px-4 sm:px-8">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase tracking-[0.12em] text-[#6B695E] mb-5"
          >
            <Link href="/" className="hover:text-[#1F211D] transition-colors">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <Link href="/guides" className="hover:text-[#1F211D] transition-colors">
              Framing Guides
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#1F211D] truncate max-w-[240px] sm:max-w-none">
              {guide.category}
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tracking-[0.14em] uppercase text-[#6B695E] mb-3">
            <span className="text-[#F15B3B] font-semibold">{guide.category}</span>
            <span aria-hidden="true">·</span>
            <span>{guide.readingTime}</span>
            <span aria-hidden="true">·</span>
            <span>Updated {guide.dateModified}</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-normal text-[#1F211D] leading-[1.08] tracking-tight">
            {guide.title}
          </h1>

          <p className="mt-4 text-base sm:text-lg text-[#1F211D]/80 leading-relaxed max-w-2xl">
            {guide.excerpt}
          </p>

          <div className="mt-6 flex flex-wrap gap-2.5 text-xs font-mono text-[#1F211D]">
            {guide.keySpecs.map((spec) => (
              <span
                key={spec}
                className="px-2.5 py-1 bg-[#FAF8F5] border border-[#DED8CC] rounded-[1px]"
              >
                {spec}
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* Main Article Body */}
      <article className="max-w-4xl mx-auto px-4 sm:px-8 pt-10 sm:pt-12 space-y-12">
        {/* Hero Studio Figure */}
        <figure className="space-y-2.5">
          <div className="border border-[#DED8CC] bg-[#EFE9DF] rounded-[2px] overflow-hidden">
            <img
              src={guide.heroImage}
              alt={guide.heroImageAlt}
              width={1200}
              height={800}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="w-full h-auto max-h-[460px] object-cover"
            />
          </div>
          <figcaption className="text-xs text-[#6B695E] leading-relaxed">
            {guide.heroCaption}
          </figcaption>
        </figure>

        {/* Jump Links */}
        <nav
          aria-label="In this guide"
          className="border border-[#DED8CC] bg-[#FAF8F5] p-5 sm:p-6 rounded-[2px] space-y-3"
        >
          <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#6B695E] block">
            In This Guide
          </span>
          <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm">
            {guide.sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="text-[#1F211D] hover:text-[#F15B3B] transition-colors inline-flex items-baseline gap-2"
                >
                  <span className="font-mono text-[11px] text-[#6B695E]">
                    {section.eyebrow.split('/')[0].trim()}.
                  </span>
                  <span>{section.heading}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {/* Structured Sections */}
        <div className="space-y-12">
          {guide.sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="border-t border-[#DED8CC] pt-10 space-y-4 scroll-mt-24"
            >
              <p className="text-[11px] font-mono tracking-[0.14em] uppercase text-[#6B695E]">
                {section.eyebrow}
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#1F211D] leading-snug">
                {section.heading}
              </h2>

              <div className="space-y-3.5 text-sm sm:text-base text-[#1F211D]/85 leading-relaxed">
                {section.paragraphs.map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
              </div>

              {section.bullets && section.bullets.length > 0 && (
                <ul className="grid grid-cols-1 gap-3 pt-2">
                  {section.bullets.map((item) => (
                    <li
                      key={item.label}
                      className="border border-[#DED8CC] bg-[#FAF8F5] p-4 sm:p-5 rounded-[2px] space-y-1"
                    >
                      <strong className="block text-xs sm:text-sm font-semibold text-[#1F211D]">
                        {item.label}
                      </strong>
                      <p className="text-xs sm:text-sm text-[#1F211D]/80 leading-relaxed">
                        {item.detail}
                      </p>
                    </li>
                  ))}
                </ul>
              )}

              {section.callout && (
                <div className="border-l-2 border-[#F15B3B] bg-[#FAF8F5] px-5 py-4 space-y-1.5">
                  <p className="text-xs font-mono uppercase tracking-[0.12em] text-[#1F211D] font-semibold">
                    {section.callout.title}
                  </p>
                  <p className="text-xs sm:text-sm text-[#1F211D]/80 leading-relaxed">
                    {section.callout.body}
                  </p>
                </div>
              )}
            </section>
          ))}
        </div>

        {/* Recommended Next Steps */}
        <section className="border-t border-[#DED8CC] pt-10 space-y-5">
          <div className="space-y-1">
            <p className="text-[11px] font-mono tracking-[0.16em] uppercase text-[#6B695E]">
              NEXT STEPS
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#1F211D]">
              Put this guide into practice
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {guide.recommendedLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group border border-[#DED8CC] bg-[#FAF8F5] hover:border-[#1F211D] p-5 rounded-[2px] flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="space-y-1.5">
                  <span className="block text-sm font-semibold text-[#1F211D] group-hover:text-[#F15B3B] transition-colors">
                    {item.label}
                  </span>
                  <p className="text-xs text-[#6B695E] leading-relaxed">{item.note}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.12em] text-[#1F211D]">
                  <span>Explore</span>
                  <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Companion Guides */}
        <section className="border-t border-[#DED8CC] pt-10 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-serif text-2xl font-normal text-[#1F211D]">
              More from the SAWAH Framing Journal
            </h2>
            <Link
              href="/guides"
              className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-mono uppercase tracking-[0.12em] text-[#1F211D] hover:text-[#F15B3B] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Guides</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Link
              href="/framing-guide"
              className="border border-[#DED8CC] bg-white hover:border-[#1F211D] p-4 rounded-[2px] space-y-1.5 transition-colors"
            >
              <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#6B695E] block">
                Technical Reference
              </span>
              <span className="block font-serif text-lg text-[#1F211D]">
                A4 Dimensions, DPI &amp; Hanging Guide
              </span>
            </Link>

            {siblingGuides.map((sibling) => (
              <Link
                key={sibling.slug}
                href={sibling.path}
                className="border border-[#DED8CC] bg-white hover:border-[#1F211D] p-4 rounded-[2px] space-y-1.5 transition-colors"
              >
                <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#6B695E] block">
                  {sibling.category}
                </span>
                <span className="block font-serif text-lg text-[#1F211D]">
                  {sibling.title}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Quiet Custom Frame CTA */}
        <section className="border border-[#1F211D] bg-[#1F211D] text-[#F4F0E8] p-7 sm:p-9 rounded-[2px] flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <h2 className="font-serif text-2xl font-normal text-white">
              Frame your own photograph in Dhaka
            </h2>
            <p className="text-xs sm:text-sm text-[#DED8CC]">
              Upload any photo, adjust crop live, and order for ৳499 with glossy printing included.
            </p>
          </div>
          <Link
            href="/custom-frame"
            className="px-6 min-h-[46px] bg-[#F15B3B] text-white text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] hover:bg-[#E04F30] transition-colors inline-flex items-center justify-center gap-2 shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Open Custom Studio</span>
          </Link>
        </section>
      </article>
    </div>
  );
};
