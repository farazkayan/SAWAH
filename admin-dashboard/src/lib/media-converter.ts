/**
 * SAWAH Media Converter Pipeline
 * Converts conventional images (JPEG, PNG, WebP) and PDF artwork documents
 * into high-resolution, optimized WebP images purely within the client browser.
 *
 * Guarantees that only WebP binaries reach Backblaze B2 storage.
 */

import * as pdfjsLib from 'pdfjs-dist';

// Configure PDF.js worker safely for Vite/ESM browser environments
if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  try {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  } catch {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
  }
}

export type SupportedArtworkFormat = 'pdf' | 'jpeg' | 'png' | 'webp';

export interface ConvertedWebpItem {
  id: string;
  originalFile: File;
  originalFormat: SupportedArtworkFormat;
  sourceType: 'image' | 'pdf-page';
  pageNumber?: number;
  totalPages?: number;
  webpFile: File;
  previewUrl: string;
  width: number;
  height: number;
  fileSizeBytes: number;
  status: 'pending' | 'converting' | 'ready' | 'uploading' | 'success' | 'error';
  errorMessage?: string;
}

export interface PdfDocumentInfo {
  numPages: number;
  fingerprint: string;
}

/**
 * Sanitizes base filename for safe S3/B2 storage keys and URL slugs.
 */
export function sanitizeBaseName(filename: string): string {
  const withoutExt = filename.replace(/\.[^/.]+$/, '');
  const clean = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'artwork';
}

export const ALLOWED_ARTWORK_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'] as const;
export const ALLOWED_ARTWORK_MIME_TYPES = [
  'application/pdf',
  'application/x-pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
] as const;

export function isAllowedArtworkFile(file: { name?: string; type?: string }): boolean {
  if (!file) return false;
  const fileName = file.name || '';
  const ext = '.' + (fileName.split('.').pop() || '').toLowerCase();
  const hasAllowedExt = ALLOWED_ARTWORK_EXTENSIONS.includes(ext as any);
  const mime = (file.type || '').toLowerCase();
  const hasAllowedMime = ALLOWED_ARTWORK_MIME_TYPES.includes(mime as any);
  return hasAllowedExt || hasAllowedMime;
}

/**
 * Reads binary header bytes to reliably validate file format without trusting extensions.
 * Accurately detects PDF by its %PDF magic bytes (0x25, 0x50, 0x44, 0x46).
 */
export async function detectFileSignature(file: {
  slice: (start: number, end: number) => { arrayBuffer: () => Promise<ArrayBuffer> };
  size: number;
  name?: string;
  type?: string;
}): Promise<SupportedArtworkFormat | 'unsupported'> {
  if (!file || file.size < 4) {
    return 'unsupported';
  }

  const slice = file.slice(0, 1024);
  const buffer = await slice.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // PDF signature: starts with %PDF (0x25, 0x50, 0x44, 0x46)
  // Per PDF ISO 32000-1 spec, %PDF header may appear at offset 0 or within the first 1024 bytes
  const headerLimit = Math.min(bytes.length - 3, 1024);
  for (let i = 0; i < headerLimit; i++) {
    if (
      bytes[i] === 0x25 &&     // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46    // F
    ) {
      return 'pdf';
    }
  }

  // PNG signature: 0x89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'png';
  }

  // JPEG signature: 0xFF 0xD8 0xFF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }

  // WebP signature: RIFF (bytes 0-3) and WEBP (bytes 8-11)
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp';
  }

  return 'unsupported';
}

/**
 * Validates and inspects an artwork file before processing.
 */
export async function validateArtworkFile(file: File): Promise<SupportedArtworkFormat> {
  const format = await detectFileSignature(file);
  if (format === 'unsupported') {
    throw new Error(
      `Unsupported file format: "${file.name}". Please upload a PDF document or a JPEG/PNG/WebP image.`
    );
  }
  return format;
}

/**
 * Loads a local PDF document to inspect page count and structure.
 */
export async function inspectPdfDocument(file: File): Promise<PdfDocumentInfo> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: arrayBuffer,
    cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/cmaps/',
    cMapPacked: true,
  });

  const pdf = await loadingTask.promise;
  const numPages = pdf.numPages;
  const rawFingerprint = pdf.fingerprints ? pdf.fingerprints[0] : null;
  const fingerprint: string = rawFingerprint || file.name;

  return {
    numPages,
    fingerprint,
  };
}

/**
 * Renders a specific PDF page onto a canvas at high resolution and converts it to WebP.
 * Targets ~300 DPI quality while safely clamping max dimension to 2800px to respect browser memory limits.
 */
export async function renderPdfPageToWebp(
  file: File,
  pageNumber: number,
  options: { quality?: number; targetDpi?: number; maxDimension?: number } = {}
): Promise<{
  webpFile: File;
  previewUrl: string;
  width: number;
  height: number;
  fileSizeBytes: number;
}> {
  const { quality = 0.92, targetDpi = 300, maxDimension = 2800 } = options;

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: arrayBuffer,
  });

  const pdf = await loadingTask.promise;

  if (pageNumber < 1 || pageNumber > pdf.numPages) {
    throw new Error(`Page ${pageNumber} is out of bounds for PDF with ${pdf.numPages} page(s).`);
  }

  const page = await pdf.getPage(pageNumber);

  // Standard PDF viewport is 72 DPI. Target DPI ratio:
  const baseScale = targetDpi / 72; // ~4.16 for 300 DPI
  let viewport = page.getViewport({ scale: baseScale });

  // Clamp if unusually large to prevent browser canvas allocation failure
  const largestEdge = Math.max(viewport.width, viewport.height);
  if (largestEdge > maxDimension) {
    const scaleFactor = maxDimension / largestEdge;
    viewport = page.getViewport({ scale: baseScale * scaleFactor });
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);

  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    page.cleanup();
    if (typeof (loadingTask as any).destroy === 'function') (loadingTask as any).destroy();
    throw new Error('Could not create 2D canvas context for PDF rendering.');
  }

  // Draw solid white backing so transparent PDF backgrounds don't render black
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const renderContext: any = {
    canvasContext: ctx,
    viewport: viewport,
    canvas: canvas,
  };

  await page.render(renderContext).promise;

  // Convert canvas to WebP Blob
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to encode rendered PDF page to WebP format.'));
      },
      'image/webp',
      quality
    );
  });

  // Resource cleanup
  page.cleanup();
  if (typeof (loadingTask as any).destroy === 'function') {
    (loadingTask as any).destroy();
  }
  canvas.width = 0;
  canvas.height = 0;

  const cleanName = sanitizeBaseName(file.name);
  const webpFilename = `${cleanName}-page-${pageNumber}.webp`;
  const webpFile = new File([blob], webpFilename, {
    type: 'image/webp',
    lastModified: Date.now(),
  });

  const previewUrl = URL.createObjectURL(blob);

  return {
    webpFile,
    previewUrl,
    width: Math.round(viewport.width),
    height: Math.round(viewport.height),
    fileSizeBytes: blob.size,
  };
}

/**
 * Converts a conventional image (JPEG, PNG, WebP) to an optimized WebP file.
 * Preserves alpha channel transparency for PNGs and maintains exact aspect ratio.
 */
export async function convertImageToWebp(
  file: File,
  options: { quality?: number; maxDimension?: number } = {}
): Promise<{
  webpFile: File;
  previewUrl: string;
  width: number;
  height: number;
  fileSizeBytes: number;
}> {
  const { quality = 0.92, maxDimension = 3000 } = options;

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Failed to decode image file: "${file.name}"`));
      image.src = objectUrl;
    });

    let { width, height } = img;
    const largestEdge = Math.max(width, height);

    if (largestEdge > maxDimension) {
      const ratio = maxDimension / largestEdge;
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not create canvas context for image conversion.');
    }

    // If source is not PNG or has no alpha, draw white background for consistency
    const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
    if (!isPng) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('Failed to encode image to WebP format.'));
        },
        'image/webp',
        quality
      );
    });

    // Cleanup canvas
    canvas.width = 0;
    canvas.height = 0;

    const cleanName = sanitizeBaseName(file.name);
    const webpFilename = `${cleanName}.webp`;
    const webpFile = new File([blob], webpFilename, {
      type: 'image/webp',
      lastModified: Date.now(),
    });

    const previewUrl = URL.createObjectURL(blob);

    return {
      webpFile,
      previewUrl,
      width,
      height,
      fileSizeBytes: blob.size,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
