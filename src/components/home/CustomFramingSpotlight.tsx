import React, { useState } from 'react';
import { Link } from '../../context/RouterContext';
import { ArrowRight } from 'lucide-react';
import {
  ScrollParallax,
  ScrollReveal,
  ScrollRule,
  ScrollStaggerGroup,
  ScrollStaggerItem,
} from '../ui/ScrollMotion';

const STUDIO_PORTRAIT_SRC = new URL(
  '../../assets/images/custom_studio_portrait_1794567541133.jpg',
  import.meta.url
).href;

/**
 * Custom Framing Spotlight — Calmly introduces the /custom-frame configurator
 * (upload, live crop, complimentary glossy photo print, shatterproof 2mm acrylic, mounting in Dhaka).
 */
export const CustomFramingSpotlight: React.FC = () => {
  const [previewFinish, setPreviewFinish] = useState<'black' | 'white'>('black');

  return (
    <section
      aria-labelledby="custom-framing-heading"
      className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12"
      data-testid="custom-framing-section"
    >
      <div className="pt-12 sm:pt-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-16 items-center">
          {/* Calm Framed Print Preview with Black / White Moulding Switch */}
          <ScrollReveal distance={24} duration={0.76} className="lg:col-span-6">
            <div className="bg-sage/70 dark:bg-[#171916] border border-[#DED8CC] dark:border-[#2D302A] p-5 sm:p-12 relative overflow-hidden">
              <div
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.55),transparent_72%)] dark:bg-[radial-gradient(circle_at_50%_40%,rgba(245,240,220,0.06),transparent_72%)]"
                aria-hidden="true"
              />

              <div className="relative z-10 flex items-center justify-center py-3 sm:py-6">
                <ScrollParallax offset={14}>
                  <div
                    data-frame-container={previewFinish}
                    className="relative w-[195px] sm:w-[258px] aspect-[210/297] transition-all duration-300"
                    style={{
                      boxShadow:
                        previewFinish === 'black'
                          ? '0 24px 48px -12px rgba(25,26,23,0.34), 0 8px 18px -4px rgba(25,26,23,0.2)'
                          : '0 24px 48px -12px rgba(31,33,29,0.22), 0 8px 18px -4px rgba(31,33,29,0.14), 0 0 0 1px rgba(31,33,29,0.1)',
                    }}
                  >
                    <div
                      data-frame-moulding={previewFinish}
                      data-frame-finish={previewFinish}
                      className={`w-full h-full p-[11px] sm:p-[14px] rounded-[1px] transition-colors duration-300 ${
                        previewFinish === 'black'
                          ? 'bg-[#191A18]'
                          : 'bg-[#FAF8F5] frame-moulding-white'
                      }`}
                    >
                      <div className="relative w-full h-full overflow-hidden bg-[#F7F5EE] shadow-[inset_0_1px_5px_rgba(0,0,0,0.25)]">
                        <picture className="w-full h-full block">
                          <source
                            type="image/avif"
                            srcSet="/images/editorial/custom-studio-480.avif 480w, /images/editorial/custom-studio-900.avif 900w"
                            sizes="260px"
                          />
                          <source
                            type="image/webp"
                            srcSet="/images/editorial/custom-studio-480.webp 480w, /images/editorial/custom-studio-900.webp 900w"
                            sizes="260px"
                          />
                          <img
                            src={STUDIO_PORTRAIT_SRC}
                            alt={`Custom photograph previewed in a SAWAH ${
                              previewFinish === 'black' ? 'Matte Charcoal Black' : 'Studio Satin White'
                            } A4 frame`}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover block"
                          />
                        </picture>
                        <div
                          className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.14)_0%,rgba(255,255,255,0.03)_35%,transparent_60%)]"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>
                </ScrollParallax>
              </div>

              <div className="relative z-10 mt-5 sm:mt-6 pt-3.5 sm:pt-4 border-t border-[#1F211D]/15 dark:border-[#2D302A] flex items-center justify-between gap-2.5 sm:gap-3">
                <span className="text-[10px] sm:text-[11px] font-mono tracking-[0.12em] uppercase text-[#1F211D]/70">
                  ISO A4 · 210 × 297 MM
                </span>
                <div className="inline-flex items-center gap-2" role="group" aria-label="Preview frame finish">
                  <button
                    type="button"
                    onClick={() => setPreviewFinish('black')}
                    aria-pressed={previewFinish === 'black'}
                    className={`min-h-[40px] sm:min-h-0 inline-flex items-center gap-2 px-3.5 py-2 sm:px-3 sm:py-1.5 text-[11px] font-medium rounded-[2px] border transition-colors cursor-pointer ${
                      previewFinish === 'black'
                        ? 'bg-[#1F211D] text-[#F4F0E8] border-[#1F211D]'
                        : 'bg-transparent text-[#1F211D] border-[#DED8CC] hover:border-[#1F211D]'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 bg-[#191A18] border border-white/20 rounded-[1px]" aria-hidden="true" />
                    <span>Black</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewFinish('white')}
                    aria-pressed={previewFinish === 'white'}
                    className={`min-h-[40px] sm:min-h-0 inline-flex items-center gap-2 px-3.5 py-2 sm:px-3 sm:py-1.5 text-[11px] font-medium rounded-[2px] border transition-colors cursor-pointer ${
                      previewFinish === 'white'
                        ? 'bg-[#1F211D] text-[#F4F0E8] border-[#1F211D]'
                        : 'bg-transparent text-[#1F211D] border-[#DED8CC] hover:border-[#1F211D]'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 swatch-white border border-[#1F211D]/45 rounded-[1px]" aria-hidden="true" />
                    <span>White</span>
                  </button>
                </div>
              </div>
            </div>
          </ScrollReveal>

          {/* Focused Copy & Direct Action */}
          <ScrollStaggerGroup className="lg:col-span-6 space-y-5 sm:space-y-6">
            <ScrollStaggerItem distance={12}>
              <p className="text-[11px] font-mono tracking-[0.18em] uppercase text-[#77766C]">
                CUSTOM STUDIO · DHAKA
              </p>
            </ScrollStaggerItem>

            <ScrollStaggerItem distance={16}>
              <h2
                id="custom-framing-heading"
                className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#1F211D] font-normal leading-[1.06] tracking-[-0.015em] text-balance"
              >
                Make something <span className="italic">personal.</span>
              </h2>
            </ScrollStaggerItem>

            <ScrollStaggerItem distance={14}>
              <p className="text-sm sm:text-base text-[#1F211D]/80 leading-relaxed max-w-xl">
                Upload any photograph directly in our Studio, set your portrait or landscape crop, and preview it inside your frame in real time. Every custom order includes complimentary glossy photo paper printing, 2mm shatterproof acrylic glazing, and hand-mounted finishing in Dhaka.
              </p>
            </ScrollStaggerItem>

            {/* Studio Craft Ledger */}
            <ScrollStaggerItem distance={12}>
              <ScrollRule delay={0.08} />
              <div className="grid grid-cols-3 gap-3 py-3.5 text-[11px] font-mono">
                <div>
                  <span className="block text-[#77766C] uppercase text-[9px] tracking-[0.14em]">Print</span>
                  <span className="text-[#1F211D] font-medium mt-0.5 block">Glossy Included</span>
                </div>
                <div className="border-l border-[#DED8CC] dark:border-[#2D302A] pl-3">
                  <span className="block text-[#77766C] uppercase text-[9px] tracking-[0.14em]">Glazing</span>
                  <span className="text-[#1F211D] font-medium mt-0.5 block">2mm Acrylic</span>
                </div>
                <div className="border-l border-[#DED8CC] dark:border-[#2D302A] pl-3">
                  <span className="block text-[#77766C] uppercase text-[9px] tracking-[0.14em]">Starting</span>
                  <span className="text-[#1F211D] font-medium mt-0.5 block tabular-nums">৳499 / ৳400+</span>
                </div>
              </div>
              <ScrollRule delay={0.14} />
            </ScrollStaggerItem>

            <ScrollStaggerItem distance={12}>
              <div className="pt-1 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-6">
                <Link
                  href="/custom-frame"
                  className="min-h-[48px] justify-center px-7 py-4 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white active:translate-y-[1px] transition-all inline-flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
                >
                  <span>Open Custom Frame Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>

                <Link
                  href="/framing-guide"
                  className="text-xs font-mono text-[#77766C] hover:text-[#1F211D] underline underline-offset-4 text-center sm:text-left transition-colors"
                >
                  Print &amp; DPI Guide &rarr;
                </Link>
              </div>
            </ScrollStaggerItem>
          </ScrollStaggerGroup>
        </div>
      </div>
    </section>
  );
};
