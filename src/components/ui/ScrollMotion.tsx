import React, { useRef } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  GALLERY_EASE,
  SCROLL_REVEAL_DEFAULTS,
  computeParallaxRange,
  resolveRevealState,
} from '../../utils/scroll-motion';

const IS_SERVER = typeof window === 'undefined';

/**
 * ScrollProgressRule — Ultra-thin architectural reading progress line pinned at top of viewport.
 * Uses GPU-composited scaleX with smooth spring damping and automatically hides under reduced motion.
 */
export const ScrollProgressRule: React.FC<{ className?: string }> = ({ className = '' }) => {
  const reducedMotion = Boolean(useReducedMotion());
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 34,
    restDelta: 0.001,
  });

  if (IS_SERVER || reducedMotion) {
    return null;
  }

  return (
    <motion.div
      aria-hidden="true"
      data-testid="scroll-progress-rule"
      style={{ scaleX }}
      className={`fixed top-0 left-0 right-0 z-50 h-[2px] origin-left bg-[#F15B3B] pointer-events-none will-change-transform ${className}`}
    />
  );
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
    <motion.div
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
    </motion.div>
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
    <motion.div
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
    </motion.div>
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
    <motion.div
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
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });

  const [startPx, endPx] = computeParallaxRange(offset, reducedMotion || IS_SERVER);
  const travel = useTransform(scrollYProgress, [0, 1], [startPx, endPx]);

  if (IS_SERVER || reducedMotion) {
    return (
      <div ref={ref} aria-hidden={ariaHidden} className={className}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      ref={ref}
      aria-hidden={ariaHidden}
      style={axis === 'x' ? { x: travel } : { y: travel }}
      className={`will-change-transform ${className}`}
    >
      {children}
    </motion.div>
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
    <motion.div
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
    </motion.div>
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
    <motion.div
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
    </motion.div>
  );
};

