import React, { useEffect, useState } from 'react';
import { Link } from '../../context/RouterContext';
import { SEOHead } from '../seo/SEOHead';
import {
  LEGAL_CONTACT,
  LEGAL_DATES,
  LEGAL_NAV_ITEMS,
  type LegalDocumentDefinition,
  type LegalLanguage,
} from '../../data/legal-config';
import { ArrowRight, ChevronDown, Mail, Phone, ShieldCheck, SlidersHorizontal } from 'lucide-react';

const LEGAL_LANG_STORAGE_KEY = 'sawah_legal_lang';

function readInitialLanguage(): LegalLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const stored = window.localStorage.getItem(LEGAL_LANG_STORAGE_KEY);
    return stored === 'bn' ? 'bn' : 'en';
  } catch {
    return 'en';
  }
}

interface LegalDocumentLayoutProps {
  document: LegalDocumentDefinition;
  extraAction?: {
    labelEn: string;
    labelBn: string;
    descriptionEn: string;
    descriptionBn: string;
    onClick: () => void;
  };
}

export const LegalDocumentLayout: React.FC<LegalDocumentLayoutProps> = ({
  document: legalDoc,
  extraAction,
}) => {
  const [lang, setLang] = useState<LegalLanguage>(readInitialLanguage);
  const [tocOpenMobile, setTocOpenMobile] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(LEGAL_LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage failure
    }
  }, [lang]);

  const localized = lang === 'bn' ? legalDoc.bn : legalDoc.en;
  const effectiveLabel = lang === 'bn' ? 'কার্যকর তারিখ' : 'Effective Date';
  const updatedLabel = lang === 'bn' ? 'সর্বশেষ হালনাগাদ' : 'Last Updated';
  const versionLabel = lang === 'bn' ? 'ভার্সন' : 'Version';
  const effectiveDate = lang === 'bn' ? LEGAL_DATES.effectiveBn : LEGAL_DATES.effectiveEn;
  const lastUpdatedDate = lang === 'bn' ? LEGAL_DATES.lastUpdatedBn : LEGAL_DATES.lastUpdatedEn;

  const breadcrumbs = [
    { name: 'Home', path: '/' },
    { name: legalDoc.navLabelEn, path: legalDoc.path },
  ];

  return (
    <div
      lang={lang === 'bn' ? 'bn-BD' : 'en-BD'}
      className="pb-28 pt-10 sm:pt-14 px-5 sm:px-8 max-w-6xl mx-auto"
    >
      <SEOHead
        title={legalDoc.seoTitle}
        description={legalDoc.seoDescription}
        canonicalPath={legalDoc.path}
        breadcrumbs={breadcrumbs}
      />

      {/* Top Breadcrumb + Language Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DED8CC] pb-5 mb-8">
        <nav aria-label="Breadcrumb" className="text-xs text-[#77766C] flex items-center gap-2">
          <Link href="/" className="hover:text-[#1F211D] transition-colors">
            {lang === 'bn' ? 'হোম' : 'Home'}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#1F211D] font-medium">
            {lang === 'bn' ? legalDoc.navLabelBn : legalDoc.navLabelEn}
          </span>
        </nav>

        <div
          role="group"
          aria-label="Policy language switcher"
          className="inline-flex border border-[#DED8CC] bg-[#FAF8F5] rounded-[2px] p-0.5"
        >
          <button
            type="button"
            onClick={() => setLang('en')}
            aria-pressed={lang === 'en'}
            data-testid="legal-lang-en"
            className={`px-3.5 py-1.5 text-xs font-medium rounded-[2px] transition-colors cursor-pointer ${
              lang === 'en'
                ? 'bg-[#1F211D] text-[#F4F0E8]'
                : 'text-[#77766C] hover:text-[#1F211D]'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLang('bn')}
            aria-pressed={lang === 'bn'}
            data-testid="legal-lang-bn"
            className={`px-3.5 py-1.5 text-xs font-medium rounded-[2px] transition-colors cursor-pointer ${
              lang === 'bn'
                ? 'bg-[#1F211D] text-[#F4F0E8]'
                : 'text-[#77766C] hover:text-[#1F211D]'
            }`}
          >
            বাংলা
          </button>
        </div>
      </div>

      {/* Document Header */}
      <header className="max-w-3xl mb-10">
        <p className="index-label text-[#F15B3B] mb-2">{localized.eyebrow}</p>
        <h1 className="font-serif text-3xl sm:text-5xl font-normal text-[#1F211D] leading-[1.12] tracking-tight">
          {localized.title}
        </h1>
        <p className="mt-4 text-sm sm:text-base text-[#77766C] leading-relaxed">
          {localized.subtitle}
        </p>

        {/* Metadata Strip */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-b border-[#DED8CC] py-3.5 text-xs">
          <div>
            <span className="block text-[10px] font-mono uppercase tracking-widest text-[#77766C]">
              {effectiveLabel}
            </span>
            <span className="text-[#1F211D] font-medium mt-0.5 block">{effectiveDate}</span>
          </div>
          <div>
            <span className="block text-[10px] font-mono uppercase tracking-widest text-[#77766C]">
              {updatedLabel}
            </span>
            <span className="text-[#1F211D] font-medium mt-0.5 block">{lastUpdatedDate}</span>
          </div>
          <div>
            <span className="block text-[10px] font-mono uppercase tracking-widest text-[#77766C]">
              {versionLabel}
            </span>
            <span className="text-[#1F211D] font-mono font-medium mt-0.5 block">
              {legalDoc.version}
            </span>
          </div>
        </div>
      </header>

      {/* Mobile Table of Contents */}
      <div className="lg:hidden mb-8 border border-[#DED8CC] bg-[#FAF8F5] rounded-[2px]">
        <button
          type="button"
          onClick={() => setTocOpenMobile((prev) => !prev)}
          aria-expanded={tocOpenMobile}
          className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#1F211D] cursor-pointer"
        >
          <span>{lang === 'bn' ? 'বিষয়সূচি' : 'On This Page'}</span>
          <ChevronDown
            className={`w-4 h-4 transition-transform ${tocOpenMobile ? 'rotate-180' : ''}`}
          />
        </button>
        {tocOpenMobile && (
          <nav aria-label="Document sections" className="px-4 pb-4 border-t border-[#DED8CC] pt-3">
            <ul className="space-y-2 text-xs">
              {localized.sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    onClick={() => setTocOpenMobile(false)}
                    className="text-[#77766C] hover:text-[#1F211D] transition-colors block py-0.5"
                  >
                    {section.heading}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>

      {/* Main Editorial Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Sticky Desktop TOC & Related Policies */}
        <aside className="hidden lg:block lg:col-span-4 sticky top-24 space-y-6">
          <div className="border border-[#DED8CC] bg-[#FAF8F5] p-5 rounded-[2px]">
            <p className="text-[10px] font-mono uppercase tracking-widest text-[#77766C] mb-3">
              {lang === 'bn' ? 'বিষয়সূচি' : 'On This Page'}
            </p>
            <nav aria-label="Document sections">
              <ul className="space-y-2 text-xs leading-snug">
                {localized.sections.map((section) => (
                  <li key={section.id}>
                    <a
                      href={`#${section.id}`}
                      className="text-[#77766C] hover:text-[#1F211D] transition-colors block py-0.5"
                    >
                      {section.heading}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="border border-[#DED8CC] bg-[#FAF8F5] p-5 rounded-[2px]">
            <p className="text-[10px] font-mono uppercase tracking-widest text-[#77766C] mb-3">
              {lang === 'bn' ? 'অন্যান্য আইনি নীতিমালা' : 'All Legal Policies'}
            </p>
            <ul className="space-y-2 text-xs">
              {LEGAL_NAV_ITEMS.map((item) => {
                const active = item.slug === legalDoc.slug;
                return (
                  <li key={item.slug}>
                    <Link
                      href={item.path}
                      className={`flex items-center justify-between py-1 transition-colors ${
                        active
                          ? 'text-[#1F211D] font-semibold'
                          : 'text-[#77766C] hover:text-[#1F211D]'
                      }`}
                    >
                      <span>{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                      <ArrowRight className="w-3 h-3 shrink-0" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>

        {/* Primary Legal Content */}
        <article className="lg:col-span-8 space-y-10 min-w-0">
          {/* Plain-Language Highlights Box */}
          <section
            aria-label={lang === 'bn' ? 'মূল সারসংক্ষেপ' : 'Key Takeaways'}
            className="border border-[#DED8CC] bg-[#FAF8F5] p-5 sm:p-6 rounded-[2px]"
          >
            <div className="flex items-center gap-2 text-[#1F211D] mb-3">
              <ShieldCheck className="w-4 h-4 text-[#F15B3B] shrink-0" />
              <h2 className="text-xs font-semibold uppercase tracking-wider">
                {lang === 'bn' ? 'এক নজরে মূল বিষয়সমূহ' : 'At a Glance'}
              </h2>
            </div>
            <ul className="space-y-2.5 text-sm text-[#1F211D] leading-relaxed list-disc pl-5">
              {localized.summaryPoints.map((point, idx) => (
                <li key={idx}>{point}</li>
              ))}
            </ul>
          </section>

          {/* Optional Interactive Action (e.g., Manage Cookie Preferences on Cookie Policy) */}
          {extraAction && (
            <div className="border border-[#1F211D] bg-[#FAF8F5] p-5 rounded-[2px] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1F211D]">
                  {lang === 'bn' ? extraAction.labelBn : extraAction.labelEn}
                </p>
                <p className="text-xs text-[#77766C] mt-1 leading-relaxed">
                  {lang === 'bn' ? extraAction.descriptionBn : extraAction.descriptionEn}
                </p>
              </div>
              <button
                type="button"
                onClick={extraAction.onClick}
                data-testid="cookie-policy-open-preferences"
                className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold uppercase tracking-wider rounded-[2px] hover:bg-[#1F211D]/90 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? extraAction.labelBn : extraAction.labelEn}</span>
              </button>
            </div>
          )}

          {/* Policy Sections */}
          {localized.sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-24 border-b border-[#DED8CC] pb-8 last:border-b-0"
            >
              <h2 className="font-serif text-2xl sm:text-[28px] font-normal text-[#1F211D] leading-snug mb-4">
                {section.heading}
              </h2>

              {section.callout && (
                <div className="mb-5 border-l-2 border-[#F15B3B] bg-[#FAF8F5] px-4 py-3.5 rounded-r-[2px]">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#F15B3B] font-semibold mb-1">
                    {section.callout.label}
                  </p>
                  <p className="text-sm text-[#1F211D] leading-relaxed">{section.callout.text}</p>
                </div>
              )}

              {section.paragraphs && (
                <div className="space-y-3.5 text-sm sm:text-[15px] text-[#1F211D]/90 leading-[1.75]">
                  {section.paragraphs.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>
              )}

              {section.bullets && (
                <ul className="mt-4 space-y-2.5 text-sm sm:text-[15px] text-[#1F211D]/90 leading-[1.7] list-disc pl-5">
                  {section.bullets.map((bullet, idx) => (
                    <li key={idx}>{bullet}</li>
                  ))}
                </ul>
              )}

              {section.table && (
                <div className="mt-5 overflow-x-auto border border-[#DED8CC] rounded-[2px]">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-[#FAF8F5] border-b border-[#DED8CC]">
                        {section.table.headers.map((header, idx) => (
                          <th
                            key={idx}
                            className="py-3 px-3.5 font-semibold text-[#1F211D] whitespace-nowrap"
                          >
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DED8CC]">
                      {section.table.rows.map((row, rowIdx) => (
                        <tr key={rowIdx} className="align-top">
                          {row.map((cell, cellIdx) => (
                            <td
                              key={cellIdx}
                              className={`py-3 px-3.5 leading-relaxed ${
                                cellIdx === 0
                                  ? 'font-medium text-[#1F211D] whitespace-normal sm:w-[28%]'
                                  : 'text-[#77766C]'
                              }`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}

          {/* Honest Founder Registry Note (when present) */}
          {localized.founderNote && (
            <div className="border border-[#DED8CC] bg-[#FAF8F5] p-4 sm:p-5 rounded-[2px] text-xs text-[#77766C] leading-relaxed">
              {localized.founderNote}
            </div>
          )}

          {/* Direct Support Card */}
          <div className="border border-[#DED8CC] bg-[#FAF8F5] p-5 sm:p-6 rounded-[2px]">
            <p className="text-[10px] font-mono uppercase tracking-widest text-[#77766C] mb-1">
              {lang === 'bn' ? 'সরাসরি যোগাযোগ' : 'Direct Privacy & Order Support'}
            </p>
            <h3 className="font-serif text-xl text-[#1F211D]">
              {lang === 'bn'
                ? 'কোনো প্রশ্ন বা অনুরোধ থাকলে যোগাযোগ করুন'
                : 'Questions or Data Requests?'}
            </h3>
            <p className="text-xs text-[#77766C] mt-1.5 leading-relaxed">
              {lang === 'bn' ? LEGAL_CONTACT.supportHoursBn : LEGAL_CONTACT.supportHoursEn}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href={`mailto:${LEGAL_CONTACT.email}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] border border-[#DED8CC] bg-white text-[#1F211D] text-xs font-medium rounded-[2px] hover:border-[#1F211D] transition-colors"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{LEGAL_CONTACT.email}</span>
              </a>
              <a
                href={LEGAL_CONTACT.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] border border-[#DED8CC] bg-white text-[#1F211D] text-xs font-medium rounded-[2px] hover:border-[#1F211D] transition-colors"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{LEGAL_CONTACT.phone}</span>
              </a>
            </div>
          </div>

          {/* Mobile Related Legal Policies */}
          <div className="lg:hidden border-t border-[#DED8CC] pt-6">
            <p className="text-[10px] font-mono uppercase tracking-widest text-[#77766C] mb-3">
              {lang === 'bn' ? 'অন্যান্য আইনি নীতিমালা' : 'Other Legal Policies'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {LEGAL_NAV_ITEMS.filter((item) => item.slug !== legalDoc.slug).map((item) => (
                <Link
                  key={item.slug}
                  href={item.path}
                  className="flex items-center justify-between px-4 py-3 border border-[#DED8CC] bg-[#FAF8F5] text-xs font-medium text-[#1F211D] rounded-[2px] hover:border-[#1F211D] transition-colors"
                >
                  <span>{lang === 'bn' ? item.labelBn : item.labelEn}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              ))}
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};
