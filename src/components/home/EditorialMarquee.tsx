import React, { useRef, useState } from 'react';
import { m, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { computeParallaxRange } from '../../utils/scroll-motion';
import { ScrollTargetProgressDriver, useScrollActivated } from '../ui/ScrollMotion';

const IS_SERVER = typeof window === 'undefined';

export interface EditorialMarqueeProps {
  phrases?: string[];
  speedSeconds?: number;
  className?: string;
}

const DEFAULT_PHRASES = [
  'ART THAT FEELS LIKE HOME',
  'MADE FOR YOUR WALLS',
  'FRAME YOUR MOMENTS',
  'YOUR SPACE, YOUR STORY',
  'HANDCRAFTED A4 FRAMING',
  'PRECISION ACRYLIC GLAZING',
];

/**
 * EditorialMarquee — Seamless continuous horizontal typography marquee
 *
 * Sits as an editorial transition band between the Hero and the Picture Rail Gallery.
 * Features:
 * - Pure continuous hardware-accelerated CSS transform loop (0% to -50%)
 * - Subtle scroll-linked horizontal momentum drift layered cleanly over the loop
 * - Immediate freeze on hover/focus-within without resetting or jumping
 * - Smooth resumption from exact paused frame on mouse leave
 * - Accessible sr-only announce with aria-hidden duplicate track
 * - Reduced motion support (prefers-reduced-motion)
 * - Zero horizontal page overflow with soft ambient vignette edge fades
 */
export const EditorialMarquee: React.FC<EditorialMarqueeProps> = ({
  phrases = DEFAULT_PHRASES,
  speedSeconds = 38,
  className = '',
}) => {
  const [isPaused, setIsPaused] = useState(false);
  const regionRef = useRef<HTMLDivElement>(null);
  const reducedMotion = Boolean(useReducedMotion());
  const scrollActivated = useScrollActivated(reducedMotion);
  const scrollYProgress = useMotionValue(0.5);
  const [driftStart, driftEnd] = computeParallaxRange(26, reducedMotion || IS_SERVER);
  const scrollDriftX = useTransform(scrollYProgress, [0, 1], [driftStart, driftEnd]);

  // Multiply sequence so each half is sufficiently wide even on 4K/ultrawide displays
  const repeatedPhrases = [...phrases, ...phrases];

  return (
    <div
      ref={regionRef}
      role="region"
      aria-label="Brand philosophy highlights"
      tabIndex={0}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className={`group/marquee relative w-full overflow-hidden bg-[#FAF7F2] dark:bg-[#171916] border-y border-[#DED8CC] dark:border-[#2D302A] py-3.5 sm:py-4 select-none focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-[#F15B3B] ${className}`}
      data-testid="editorial-marquee"
    >
      {!IS_SERVER && !reducedMotion && scrollActivated && (
        <ScrollTargetProgressDriver
          targetRef={regionRef}
          offset={['start end', 'end start']}
          progressValue={scrollYProgress}
        />
      )}
      {/* Screen-reader accessible announcement (announced once, clean and non-repeating) */}
      <span className="sr-only">
        {phrases.join('. ')}
      </span>

      {/* Subtle edge vignette masks */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-20 z-10 bg-gradient-to-r from-[#FAF7F2] dark:from-[#171916] to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-20 z-10 bg-gradient-to-l from-[#FAF7F2] dark:from-[#171916] to-transparent"
      />

      {/* Scroll-responsive horizontal drift wrapper */}
      <m.div
        style={IS_SERVER || reducedMotion ? undefined : { x: scrollDriftX }}
        className="will-change-transform"
      >
        {/* Continuously moving track: 2 identical halves for genuinely seamless infinite loop */}
        <div
          className="flex w-max will-change-transform motion-reduce:transform-none motion-reduce:animate-none group-hover/marquee:[animation-play-state:paused] group-focus-within/marquee:[animation-play-state:paused]"
          style={{
            animation: `sawahMarqueeScroll ${speedSeconds}s linear infinite`,
            animationPlayState: isPaused ? 'paused' : 'running',
          }}
          aria-hidden="true"
        >
          {/* Track Half A */}
          <div className="flex shrink-0 items-center">
            {repeatedPhrases.map((phrase, idx) => (
              <React.Fragment key={`a-${idx}`}>
                <span className="px-5 sm:px-8 text-[11px] font-mono font-medium tracking-[0.22em] text-[#1F211D] dark:text-[#F5F0DC] uppercase whitespace-nowrap">
                  {phrase}
                </span>
                <span
                  className="text-[11px] font-mono text-[#F15B3B]/85 shrink-0"
                  aria-hidden="true"
                >
                  /
                </span>
              </React.Fragment>
            ))}
          </div>

          {/* Track Half B (Exact Duplicate for Seamless -50% Loop) */}
          <div className="flex shrink-0 items-center">
            {repeatedPhrases.map((phrase, idx) => (
              <React.Fragment key={`b-${idx}`}>
                <span className="px-5 sm:px-8 text-[11px] font-mono font-medium tracking-[0.22em] text-[#1F211D] dark:text-[#F5F0DC] uppercase whitespace-nowrap">
                  {phrase}
                </span>
                <span
                  className="text-[11px] font-mono text-[#F15B3B]/85 shrink-0"
                  aria-hidden="true"
                >
                  /
                </span>
              </React.Fragment>
            ))}
          </div>
        </div>
      </m.div>
    </div>
  );
};
