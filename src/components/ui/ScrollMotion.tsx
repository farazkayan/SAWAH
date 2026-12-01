import React, { useEffect, useRef, useState } from 'react';
import {
  m,
  MotionValue,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'motion/react';
import {
  GALLERY_EASE,
  SCROLL_REVEAL_DEFAULTS,
  computeParallaxRange,
  resolveRevealState,
} from '../../utils/scroll-motion';

const IS_SERVER = typeof window === 'undefined';

/**
 * Activates scroll-linked Motion observers only after the user begins scrolling
 * (or immediately if the document loaded already scrolled). Prevents Motion's
 * useScroll({ target }) from forcing synchronous layout measurements during initial paint.
 */
export function useScrollActivated(disabled = false): boolean {
  const [activated, setActivated] = useState(false);

  useEffect(() => {
    if (IS_SERVER || disabled) {
      setActivated(false);
      return;
    }

    if (window.scrollY > 0) {
      setActivated(true);
      return;
    }

    const onFirstScroll = () => setActivated(true);
    window.addEventListener('scroll', onFirstScroll, { passive: true, once: true });
    return () => window.removeEventListener('scroll', onFirstScroll);
  }, [disabled]);

  return activated;
}

export interface ScrollTargetProgressDriverProps {
  targetRef: React.RefObject<HTMLElement | null>;
  offset?: NonNullable<Parameters<typeof useScroll>[0]>['offset'];
  progressValue: MotionValue<number>;
}

/**
 * Null-rendering bridge that attaches Motion's useScroll({ target }) only when mounted,
 * piping progress into a parent MotionValue without ever remounting animated children.
 */
export const ScrollTargetProgressDriver: React.FC<ScrollTargetProgressDriverProps> = ({
  targetRef,
  offset = ['start end', 'end start'],
  progressValue,
}) => {
  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset,
  });

  useEffect(() => {
    progressValue.set(scrollYProgress.get());
  }, [scrollYProgress, progressValue]);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    progressValue.set(latest);
  });

  return null;
};

const ActiveScrollProgressRule: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 34,
    restDelta: 0.001,
  });

  return (
    <m.div
      aria-hidden="true"
      data-testid="scroll-progress-rule"
      style={{ scaleX }}
      className={`fixed top-0 left-0 right-0 z-50 h-[2px] origin-left bg-[#F15B3B] pointer-events-none will-change-transform ${className}`}
    />
  );
};

/**
 * ScrollProgressRule — Ultra-thin architectural reading progress line pinned at top of viewport.
 * Uses GPU-composited scaleX with smooth spring damping and automatically hides under reduced motion.
 */
export const ScrollProgressRule: React.FC<{ className?: string }> = ({ className = '' }) => {
  const reducedMotion = Boolean(useReducedMotion());
  const scrollActivated = useScrollActivated(reducedMotion);

  if (IS_SERVER || reducedMotion || !scrollActivated) {
    return null;
  }

  return <ActiveScrollProgressRule className={className} />;
};

export interface MountEntranceProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  distance?: number;
  className?: string;
}

/**
 * MountEntrance — Calm, zero-scroll-gate entrance for above-the-fold Hero elements.
 * Settles immediately on mount with architectural deceleration; renders statically on SSR and reduced motion.
 */
export const MountEntrance: React.FC<MountEntranceProps> = ({
  children,
  delay = 0,
  duration = 0.62,
  distance = 14,
  className = '',
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const behavior = resolveRevealState({
    reducedMotion,
    isServer: IS_SERVER,
    distance,
    direction: 'up',
  });

  if (!behavior.shouldAnimate) {
    return <div className={className}>{children}</div>;
  }

  return (
    <m.div
      initial={{ opacity: behavior.initialOpacity, y: behavior.initialY }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration,
        delay,
        ease: GALLERY_EASE,
      }}
      className={className}
    >
      {children}
    </m.div>
  );
};

export interface ScrollRevealProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  distance?: number;
  direction?: 'up' | 'down' | 'none';
  scale?: number;
  amount?: number;
  className?: string;
}

/**
 * ScrollReveal — Gallery-grade scroll entrance wrapper.
 * Animates only GPU-composited transform and opacity, fires once per element,
 * and falls back cleanly on SSR or prefers-reduced-motion.
 */
export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  delay = 0,
  duration = SCROLL_REVEAL_DEFAULTS.duration,
  distance = SCROLL_REVEAL_DEFAULTS.distance,
  direction = 'up',
  scale = 1,
  amount = SCROLL_REVEAL_DEFAULTS.amount,
  className = '',
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const behavior = resolveRevealState({
    reducedMotion,
    isServer: IS_SERVER,
    distance,
    direction,
    scale,
  });

  if (!behavior.shouldAnimate) {
    return <div className={className}>{children}</div>;
  }

  return (
    <m.div
      initial={{
        opacity: behavior.initialOpacity,
        y: behavior.initialY,
        scale: behavior.initialScale,
      }}
      whileInView={{
        opacity: 1,
        y: 0,
        scale: 1,
      }}
      viewport={{
        once: true,
        amount,
      }}
      transition={{
        duration,
        delay,
        ease: GALLERY_EASE,
      }}
      className={className}
    >
      {children}
    </m.div>
  );
};

export interface ScrollRuleProps {
  delay?: number;
  duration?: number;
  className?: string;
}

/**
 * ScrollRule — Architectural hairline border that draws smoothly from left to right on scroll.
 */
export const ScrollRule: React.FC<ScrollRuleProps> = ({
  delay = 0,
  duration = 0.85,
  className = 'bg-[#DED8CC] dark:bg-[#2D302A]',
}) => {
  const reducedMotion = Boolean(useReducedMotion());

  if (IS_SERVER || reducedMotion) {
    return <div aria-hidden="true" className={`h-px w-full ${className}`} />;
  }

  return (
    <m.div
      aria-hidden="true"
      initial={{ scaleX: 0, opacity: 0.4 }}
      whileInView={{ scaleX: 1, opacity: 1 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{
        duration,
        delay,
        ease: GALLERY_EASE,
      }}
      className={`h-px w-full origin-left will-change-transform ${className}`}
    />
  );
};

export interface ScrollParallaxProps {
  children?: React.ReactNode;
  offset?: number;
  axis?: 'y' | 'x';
  className?: string;
  ariaHidden?: boolean;
}

const ScrollParallaxDriver: React.FC<{
  targetRef: React.RefObject<HTMLDivElement | null>;
  startPx: number;
  endPx: number;
  travel: MotionValue<number>;
}> = ({ targetRef, startPx, endPx, travel }) => {
  const { scrollYProgress } = useScroll({
    target: targetRef,
    offset: ['start end', 'end start'],
  });

  useEffect(() => {
    const latest = scrollYProgress.get();
    travel.set(startPx + (endPx - startPx) * latest);
  }, [scrollYProgress, startPx, endPx, travel]);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    travel.set(startPx + (endPx - startPx) * latest);
  });

  return null;
};

/**
 * ScrollParallax — Restrained continuous scroll-linked depth offset for framed artwork
 * and architectural wall planes. Strictly GPU transform-only and disabled under reduced motion.
 */
export const ScrollParallax: React.FC<ScrollParallaxProps> = ({
  children,
  offset = 18,
  axis = 'y',
  className = '',
  ariaHidden,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = Boolean(useReducedMotion());
  const scrollActivated = useScrollActivated(reducedMotion);
  const [startPx, endPx] = computeParallaxRange(offset, reducedMotion || IS_SERVER);
  const travel = useMotionValue(0);

  if (IS_SERVER || reducedMotion) {
    return (
      <div ref={ref} aria-hidden={ariaHidden} className={className}>
        {children}
      </div>
    );
  }

  return (
    <m.div
      ref={ref}
      aria-hidden={ariaHidden}
      style={axis === 'x' ? { x: travel } : { y: travel }}
      className={`will-change-transform ${className}`}
    >
      {scrollActivated && (
        <ScrollParallaxDriver
          targetRef={ref}
          startPx={startPx}
          endPx={endPx}
          travel={travel}
        />
      )}
      {children}
    </m.div>
  );
};

export interface ScrollStaggerGroupProps {
  children: React.ReactNode;
  stagger?: number;
  delayChildren?: number;
  amount?: number;
  className?: string;
}

/**
 * ScrollStaggerGroup — Triggers a single viewport intersection for an entire editorial column,
 * cascading child ScrollStaggerItem blocks in tight architectural sequence so no lower element lags behind.
 */
export const ScrollStaggerGroup: React.FC<ScrollStaggerGroupProps> = ({
  children,
  stagger = SCROLL_REVEAL_DEFAULTS.staggerStep,
  delayChildren = 0.02,
  amount = SCROLL_REVEAL_DEFAULTS.amount,
  className = '',
}) => {
  const reducedMotion = Boolean(useReducedMotion());

  if (IS_SERVER || reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <m.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: stagger,
            delayChildren,
          },
        },
      }}
      className={className}
    >
      {children}
    </m.div>
  );
};

export interface ScrollStaggerItemProps {
  children: React.ReactNode;
  distance?: number;
  duration?: number;
  className?: string;
}

export const ScrollStaggerItem: React.FC<ScrollStaggerItemProps> = ({
  children,
  distance = 16,
  duration = SCROLL_REVEAL_DEFAULTS.duration,
  className = '',
}) => {
  const reducedMotion = Boolean(useReducedMotion());

  if (IS_SERVER || reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <m.div
      variants={{
        hidden: { opacity: 0, y: distance },
        visible: {
          opacity: 1,
          y: 0,
          transition: {
            duration,
            ease: GALLERY_EASE,
          },
        },
      }}
      className={className}
    >
      {children}
    </m.div>
  );
};

