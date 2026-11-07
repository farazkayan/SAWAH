/**
 * SAWAH High-Fidelity Display Pipeline
 *
 * Implements multi-stage progressive downsampling for high-resolution customer artwork
 * without modifying or degrading the authoritative original master.
 *
 * Why Multi-Stage Stepped Downscaling is required:
 * Single-pass GPU downsampling from multi-megapixel files (e.g. 12MP-24MP phone photos)
 * directly to a CSS aperture (~396x578 CSS px) causes severe subsampling aliasing, moiré patterns,
 * and high-frequency shimmer during panning.
 *
 * This pipeline generates a display-only anti-aliased intermediate using iterative octave box-filtering
 * (halving steps) with high-quality smoothing, tuned to the aperture dimensions, device pixel ratio,
 * and maximum studio zoom (2.5x).
 *
 * The authoritative original master is NEVER altered.
 */

export interface DisplayIntermediate {
  displayUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  displayWidth: number;
  displayHeight: number;
  stepsCount: number;
  cleanup: () => void;
}

export interface DownsampleOptions {
  maxTargetDimension?: number; // Defaults to 2048px (optimal for 2x/3x DPR at 2.5x zoom)
  colorSpace?: 'srgb' | 'display-p3';
  quality?: number; // 0.92-0.95
}

/**
 * Calculates progressive octave downsample steps.
 * Each intermediate step reduces dimensions by at most 50% (factor of 0.5),
 * ensuring the bilinear interpolation filter's 2x2 sampling kernel touches
 * every source pixel rather than skipping information.
 */
export function calculateOctaveSteps(
  sourceWidth: number,
  sourceHeight: number,
  targetMaxDimension: number = 2048
): Array<{ width: number; height: number }> {
  const steps: Array<{ width: number; height: number }> = [];
  const maxDim = Math.max(sourceWidth, sourceHeight);

  if (maxDim <= targetMaxDimension || sourceWidth <= 0 || sourceHeight <= 0) {
    return steps;
  }

  const finalScale = targetMaxDimension / maxDim;
  const targetWidth = Math.round(sourceWidth * finalScale);
  const targetHeight = Math.round(sourceHeight * finalScale);

  let currentWidth = sourceWidth;
  let currentHeight = sourceHeight;

  // Progressive halving until within 2x of target
  while (currentWidth / 2 > targetWidth && currentHeight / 2 > targetHeight) {
    currentWidth = Math.ceil(currentWidth / 2);
    currentHeight = Math.ceil(currentHeight / 2);
    steps.push({ width: currentWidth, height: currentHeight });
  }

  // Final target step
  steps.push({ width: targetWidth, height: targetHeight });
  return steps;
}

/**
 * Draws an image/canvas onto a target canvas using stepped downsampling
 * to eliminate downscale aliasing and moiré.
 */
export function createSteppedDownsampledCanvas(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
  colorSpace: 'srgb' | 'display-p3' = 'srgb'
): HTMLCanvasElement {
  if (typeof document === 'undefined') {
    throw new Error('Canvas requires browser environment');
  }

  const steps: Array<{ width: number; height: number }> = [];
  let curW = sourceWidth;
  let curH = sourceHeight;

  while (curW / 2 > targetWidth && curH / 2 > targetHeight) {
    curW = Math.ceil(curW / 2);
    curH = Math.ceil(curH / 2);
    steps.push({ width: curW, height: curH });
  }
  steps.push({ width: targetWidth, height: targetHeight });

  let currentSource: CanvasImageSource = source;

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const canvas = document.createElement('canvas');
    canvas.width = step.width;
    canvas.height = step.height;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d', {
        colorSpace,
        willReadFrequently: false,
      }) as CanvasRenderingContext2D | null;
    } catch {
      ctx = canvas.getContext('2d');
    }

    if (!ctx) {
      continue;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(currentSource, 0, 0, step.width, step.height);
    currentSource = canvas;
  }

  return currentSource as HTMLCanvasElement;
}

/**
 * Creates a display-only anti-aliased intermediate from a user-uploaded image Blob/File.
 * Preserves the original file untouched and returns an optimized Object URL.
 */
export async function createDisplayIntermediate(
  blob: Blob,
  options: DownsampleOptions = {}
): Promise<DisplayIntermediate> {
  const maxTarget = options.maxTargetDimension || 2048;
  const colorSpace = options.colorSpace || 'srgb';
  const quality = options.quality ?? 0.94;

  const rawUrl = URL.createObjectURL(blob);

  // Load natural dimensions
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = (err) => reject(new Error('Failed to load artwork image for display processing'));
    el.src = rawUrl;
  });

  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  const maxDim = Math.max(naturalWidth, naturalHeight);

  // If the image is already within target display bounds, no downsampling needed
  if (maxDim <= maxTarget) {
    return {
      displayUrl: rawUrl,
      naturalWidth,
      naturalHeight,
      displayWidth: naturalWidth,
      displayHeight: naturalHeight,
      stepsCount: 0,
      cleanup: () => {
        URL.revokeObjectURL(rawUrl);
      },
    };
  }

  // Calculate target display dimensions (preserving exact aspect ratio)
  const scale = maxTarget / maxDim;
  const targetWidth = Math.round(naturalWidth * scale);
  const targetHeight = Math.round(naturalHeight * scale);

  const steps = calculateOctaveSteps(naturalWidth, naturalHeight, maxTarget);

  let finalCanvas: HTMLCanvasElement;
  try {
    finalCanvas = createSteppedDownsampledCanvas(
      img,
      naturalWidth,
      naturalHeight,
      targetWidth,
      targetHeight,
      colorSpace
    );
  } finally {
    // Revoke the temporary raw image URL as we now have the canvas
    URL.revokeObjectURL(rawUrl);
  }

  // Convert processed anti-aliased intermediate to high-quality WebP or JPEG blob
  const intermediateBlob = await new Promise<Blob>((resolve, reject) => {
    // Prefer modern WebP for smaller memory footprint and clean gradients
    finalCanvas.toBlob(
      (b) => {
        if (b) {
          resolve(b);
        } else {
          // Fallback to JPEG
          finalCanvas.toBlob(
            (jb) => {
              if (jb) resolve(jb);
              else reject(new Error('Canvas blob generation failed'));
            },
            'image/jpeg',
            quality
          );
        }
      },
      'image/webp',
      quality
    );
  });

  const displayUrl = URL.createObjectURL(intermediateBlob);

  return {
    displayUrl,
    naturalWidth,
    naturalHeight,
    displayWidth: targetWidth,
    displayHeight: targetHeight,
    stepsCount: steps.length,
    cleanup: () => {
      URL.revokeObjectURL(displayUrl);
    },
  };
}
