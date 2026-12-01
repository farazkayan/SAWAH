import React, { useRef } from 'react';
import { m, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { Link } from '../../context/RouterContext';
import { ArrowRight } from 'lucide-react';
import {
  ScrollReveal,
  ScrollRule,
  ScrollStaggerGroup,
  ScrollStaggerItem,
  ScrollTargetProgressDriver,
  useScrollActivated,
} from '../ui/ScrollMotion';
import { computeParallaxRange } from '../../utils/scroll-motion';

const IS_SERVER = typeof window === 'undefined';

const COURTYARD_PRINT_SRC = new URL(
  '../../assets/images/editorial_print_dhaka_1795449952701.jpg',
  import.meta.url
).href;

export interface FinalConversionSectionProps {
  founderQuote?: string;
}

const DEFAULT_FOUNDER_QUOTE =
  'Sawah began with two founders, a simple idea, and bigger ambitions: to help people give their favourite photos a place in everyday life.';

/**
 * Quiet, confident closing section uniting SAWAH's founder origin story
 * with one composed A4 frame and a single primary CTA to /custom-frame.
 */
export const FinalConversionSection: React.FC<FinalConversionSectionProps> = ({
  founderQuote = DEFAULT_FOUNDER_QUOTE,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const reducedMotion = Boolean(useReducedMotion());
  const scrollActivated = useScrollActivated(reducedMotion);
  const scrollYProgress = useMotionValue(0.5);

  const [planeStart, planeEnd] = computeParallaxRange(14, reducedMotion || IS_SERVER);
  const [frameStart, frameEnd] = computeParallaxRange(-16, reducedMotion || IS_SERVER);
  const wallPlaneY = useTransform(scrollYProgress, [0, 1], [planeStart, planeEnd]);
  const frameY = useTransform(scrollYProgress, [0, 1], [frameStart, frameEnd]);

  return (
    <section
      aria-labelledby="final-conversion-heading"
      className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 overflow-hidden"
      data-testid="final-conversion-section"
    >
      <ScrollRule />
      <div className="pt-10 sm:pt-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          {/* Open Editorial Statement, Founder Pull-Quote & Single Primary CTA */}
          <ScrollStaggerGroup className="lg:col-span-7 space-y-6 sm:space-y-8 order-2 lg:order-1">
            <div className="space-y-4 sm:space-y-5">
              <ScrollStaggerItem distance={12}>
                <p className="text-[11px] font-mono tracking-[0.18em] uppercase text-[#6B695E]">
                  The SAWAH Studio · Dhaka
                </p>
              </ScrollStaggerItem>

              <ScrollStaggerItem distance={16}>
                <h2
                  id="final-conversion-heading"
                  className="font-serif text-3xl sm:text-5xl lg:text-[56px] font-normal text-[#1F211D] leading-[1.03] tracking-[-0.015em] text-balance"
                >
                  Give your memories <span className="italic">somewhere to live.</span>
                </h2>
              </ScrollStaggerItem>

              <ScrollStaggerItem distance={14}>
                <figure className="pt-1 sm:pt-2 max-w-xl space-y-2.5">
                  <blockquote className="font-serif italic text-lg sm:text-[22px] text-[#1F211D]/85 leading-[1.5]">
                    “{founderQuote}”
                  </blockquote>
                  <figcaption className="text-[11px] font-mono tracking-[0.14em] uppercase text-[#6B695E]">
                    — Founders’ Note · Dhaka Studio
                  </figcaption>
                </figure>
              </ScrollStaggerItem>
            </div>

            <ScrollStaggerItem distance={12}>
              <div className="pt-2 sm:pt-3 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-4 sm:gap-6">
                <Link
                  href="/custom-frame"
                  className="min-h-[48px] justify-center px-8 py-4 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white active:translate-y-[1px] transition-all inline-flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
                >
                  <span>Create Your Frame</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>

                <p className="text-[11px] font-mono text-[#6B695E] tabular-nums text-center sm:text-left">
                  From ৳499 · 210 × 297 mm ISO A4 · Ready to hang
                </p>
              </div>
            </ScrollStaggerItem>
          </ScrollStaggerGroup>

          {/* Sculptural Floating A4 Frame Over an Offset Muted Sage Architectural Plane */}
          <ScrollReveal
            delay={0.1}
            distance={22}
            duration={0.78}
            className="lg:col-span-5 order-1 lg:order-2 flex flex-col items-center lg:items-end"
          >
            <div
              ref={stageRef}
              className="relative w-full max-w-[320px] sm:max-w-[370px] pt-6 sm:pt-8 pr-4 sm:pr-6 pb-8 sm:pb-10 pl-0"
            >
              {!IS_SERVER && !reducedMotion && scrollActivated && (
                <ScrollTargetProgressDriver
                  targetRef={stageRef}
                  offset={['start end', 'end start']}
                  progressValue={scrollYProgress}
                />
              )}
              {/* Offset architectural muted-sage wall plane */}
              <m.div
                aria-hidden="true"
                style={IS_SERVER || reducedMotion ? undefined : { y: wallPlaneY }}
                className="absolute top-0 right-0 bottom-0 left-10 sm:left-14 bg-sage/65 dark:bg-[#191B17] rounded-[2px] will-change-transform"
              >
                <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,250,238,0.48)_0%,rgba(255,248,232,0.12)_48%,transparent_76%)] dark:bg-[linear-gradient(135deg,rgba(245,240,220,0.06)_0%,transparent_66%)]" />
              </m.div>

              {/* Composed Matte Charcoal Black A4 Frame stepping cleanly forward */}
              <m.div
                style={IS_SERVER || reducedMotion ? undefined : { y: frameY }}
                className="relative z-10 flex justify-center sm:justify-start pl-1 sm:pl-2 will-change-transform"
              >
                <div
                  className="w-[184px] sm:w-[236px] aspect-[210/297] bg-[#191A18] dark:ring-1 dark:ring-[#F5F0DC]/20 p-[10px] sm:p-[13px] rounded-[1px]"
                  style={{
                    boxShadow:
                      '20px 28px 50px -12px rgba(22,20,17,0.34), 0 8px 18px -4px rgba(22,20,17,0.18)',
                  }}
                >
                  <div className="relative w-full h-full overflow-hidden bg-[#F7F5EE] shadow-[inset_0_1px_5px_rgba(0,0,0,0.25)]">
                    <picture className="w-full h-full block">
                      <source
                        type="image/avif"
                        srcSet="/images/editorial/editorial-print-480.avif 480w, /images/editorial/editorial-print-900.avif 900w"
                        sizes="240px"
                      />
                      <source
                        type="image/webp"
                        srcSet="/images/editorial/editorial-print-480.webp 480w, /images/editorial/editorial-print-900.webp 900w"
                        sizes="240px"
                      />
                      <img
                        src={COURTYARD_PRINT_SRC}
                        alt="Completed SAWAH Matte Charcoal Black A4 frame hanging against warm plaster"
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover block"
                      />
                    </picture>
                    <div
                      className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.14)_0%,transparent_55%)]"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </m.div>
            </div>

            <span className="mt-3 w-full max-w-[320px] sm:max-w-[370px] text-right text-[10px] font-mono tracking-[0.16em] uppercase text-[#6B695E] tabular-nums block">
              Matte Charcoal · 210 × 297 mm
            </span>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
};
