import React, { useState } from 'react';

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

  // Multiply sequence so each half is sufficiently wide even on 4K/ultrawide displays
  const repeatedPhrases = [...phrases, ...phrases];

  return (
    <div
      role="region"
      aria-label="Brand philosophy highlights"
      tabIndex={0}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className={`group/marquee relative w-full overflow-hidden bg-[#FAF7F2] border-y border-[#DED8CC] py-3.5 sm:py-4 select-none focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-[#F15B3B] ${className}`}
      data-testid="editorial-marquee"
    >
      {/* Screen-reader accessible announcement (announced once, clean and non-repeating) */}
      <span className="sr-only">
        {phrases.join('. ')}
      </span>

      {/* Subtle left ambient edge fade */}
      <div
        className="pointer-events-none absolute left-0 top-0 bottom-0 w-12 sm:w-24 bg-gradient-to-r from-[#FAF7F2] to-transparent z-10"
        aria-hidden="true"
      />

      {/* Subtle right ambient edge fade */}
      <div
        className="pointer-events-none absolute right-0 top-0 bottom-0 w-12 sm:w-24 bg-gradient-to-l from-[#FAF7F2] to-transparent z-10"
        aria-hidden="true"
      />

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
              <span className="px-5 sm:px-8 text-[11px] sm:text-xs font-mono font-medium tracking-[0.22em] text-[#1F211D] uppercase whitespace-nowrap">
                {phrase}
              </span>
              <span
                className="inline-block w-1.5 h-1.5 rotate-45 bg-[#F15B3B] shrink-0 opacity-80"
                aria-hidden="true"
              />
            </React.Fragment>
          ))}
        </div>

        {/* Track Half B (Exact Duplicate for Seamless -50% Loop) */}
        <div className="flex shrink-0 items-center">
          {repeatedPhrases.map((phrase, idx) => (
            <React.Fragment key={`b-${idx}`}>
              <span className="px-5 sm:px-8 text-[11px] sm:text-xs font-mono font-medium tracking-[0.22em] text-[#1F211D] uppercase whitespace-nowrap">
                {phrase}
              </span>
              <span
                className="inline-block w-1.5 h-1.5 rotate-45 bg-[#F15B3B] shrink-0 opacity-80"
                aria-hidden="true"
              />
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};
