/**
 * Pure configuration and calculation helpers for SAWAH's architectural scroll choreography.
 * Kept framework-agnostic so motion timing, bounds, and reduced-motion fallbacks
 * are deterministic and directly unit-testable.
 */

export const GALLERY_EASE = [0.16, 1, 0.3, 1] as const;

export const SCROLL_REVEAL_DEFAULTS = {
  distance: 18,
  duration: 0.62,
  amount: 0.05,
  staggerStep: 0.065,
  maxStagger: 0.24,
  maxParallaxPx: 44,
} as const;

/**
 * Computes a bounded stagger delay in seconds for sequenced editorial items.
 * Prevents long grids or lists from feeling sluggish while keeping rhythm crisp.
 */
export function computeStaggerDelay(
  index: number,
  step: number = SCROLL_REVEAL_DEFAULTS.staggerStep,
  baseDelay: number = 0,
  maxDelay: number = SCROLL_REVEAL_DEFAULTS.maxStagger
): number {
  const safeIndex = Number.isFinite(index) && index > 0 ? Math.floor(index) : 0;
  const safeStep = Number.isFinite(step) && step > 0 ? step : 0;
  const safeBase = Number.isFinite(baseDelay) && baseDelay > 0 ? baseDelay : 0;
  const safeMax = Number.isFinite(maxDelay) && maxDelay >= safeBase ? maxDelay : safeBase;

  const raw = safeBase + safeIndex * safeStep;
  return Math.round(Math.min(raw, safeMax) * 1000) / 1000;
}

/**
 * Computes symmetric scroll-linked parallax travel [startPx, endPx], clamped to a
 * subtle architectural range and zeroed cleanly when reduced motion is active.
 */
export function computeParallaxRange(
  offsetPx: number,
  reducedMotion: boolean
): [number, number] {
  if (reducedMotion || !Number.isFinite(offsetPx) || offsetPx === 0) {
    return [0, 0];
  }
  const clamped = Math.max(
    -SCROLL_REVEAL_DEFAULTS.maxParallaxPx,
    Math.min(SCROLL_REVEAL_DEFAULTS.maxParallaxPx, offsetPx)
  );
  return [clamped, -clamped];
}

export interface RevealBehavior {
  shouldAnimate: boolean;
  initialOpacity: number;
  initialY: number;
  initialScale: number;
}

/**
 * Determines whether a reveal block should start offset or render immediately visible.
 * Guarantees SSR / static HTML renders and reduced-motion preferences never hide content.
 */
export function resolveRevealState(options: {
  reducedMotion: boolean;
  isServer: boolean;
  distance?: number;
  direction?: 'up' | 'down' | 'none';
  scale?: number;
}): RevealBehavior {
  if (options.reducedMotion || options.isServer) {
    return {
      shouldAnimate: false,
      initialOpacity: 1,
      initialY: 0,
      initialScale: 1,
    };
  }

  const dist =
    typeof options.distance === 'number' && Number.isFinite(options.distance)
      ? Math.abs(options.distance)
      : SCROLL_REVEAL_DEFAULTS.distance;

  const initialY =
    options.direction === 'down'
      ? -dist
      : options.direction === 'none'
      ? 0
      : dist;

  const initialScale =
    typeof options.scale === 'number' && Number.isFinite(options.scale) && options.scale > 0
      ? options.scale
      : 1;

  return {
    shouldAnimate: true,
    initialOpacity: 0,
    initialY,
    initialScale,
  };
}
