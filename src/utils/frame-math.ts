/**
 * Pure math and layout utilities for the SAWAH flowing picture ribbon and A4 frame geometry.
 * Decoupled from React components for deterministic fast-feedback unit testing.
 */

/**
 * Standard ISO 216 A4 aspect ratios.
 * Width: 210mm, Height: 297mm.
 * Ratio: 210 / 297 ≈ 0.70707 (portrait) or 297 / 210 ≈ 1.41428 (landscape).
 */
export const A4_PORTRAIT_RATIO = 210 / 297;
export const A4_LANDSCAPE_RATIO = 297 / 210;

/**
 * Wraps a number between min and max.
 */
export function wrap(min: number, max: number, value: number): number {
  const range = max - min;
  if (range <= 0) return min;
  return ((((value - min) % range) + range) % range) + min;
}

/**
 * Calculates the required number of catalog repetitions to create a dense, continuous ribbon.
 * Ensures the ribbon has at least targetCount items (default: 40) without excessive duplication.
 */
export function calculateRibbonRepeatCount(catalogCount: number, targetCount = 40): number {
  if (catalogCount <= 0) return 1;
  return Math.max(1, Math.ceil(targetCount / catalogCount));
}

/**
 * Calculates rolling z-index for an item based on its normalized distance (0-100) along the path.
 * Items in the foreground loop visually overlap items in the background.
 */
export function calculateRollingZIndex(
  distancePercent: number,
  base = 1,
  range = 10
): number {
  const normalized = wrap(0, 100, distancePercent) / 100;
  return Math.floor(base + normalized * range);
}

/**
 * Calculates the inner artwork height from a given width to strictly preserve A4 proportions.
 */
export function calculateA4Dimensions(
  width: number,
  orientation: 'portrait' | 'landscape'
): { width: number; height: number; aspectRatio: number } {
  const ratio = orientation === 'landscape' ? A4_LANDSCAPE_RATIO : A4_PORTRAIT_RATIO;
  const height = width / ratio;
  return {
    width,
    height: Math.round(height * 100) / 100,
    aspectRatio: ratio,
  };
}
