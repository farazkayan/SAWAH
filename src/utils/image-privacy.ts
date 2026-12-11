/**
 * Client-side privacy & validation utilities for customer photograph uploads.
 * - Verifies binary magic bytes for supported image formats (JPEG, PNG, WebP, HEIC/HEIF).
 * - Strips embedded EXIF/GPS/camera metadata via browser canvas re-encoding before upload
 *   while preserving full print resolution.
 */

export type SupportedImageMime =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'image/heic'
  | 'image/heif';

export function detectImageMimeFromMagicBytes(bytes: Uint8Array): SupportedImageMime | null {
  if (!bytes || bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  // ISO BMFF (HEIC/HEIF): ....ftyp(heic|heix|hevc|hevx|mif1|msf1)
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
    if (brand === 'heic' || brand === 'heix' || brand === 'hevc' || brand === 'hevx') {
      return 'image/heic';
    }
    if (brand === 'mif1' || brand === 'msf1' || brand === 'heif') {
      return 'image/heif';
    }
  }

  return null;
}

/**
 * Strips EXIF / GPS / camera metadata from JPEG, PNG, and WebP images by re-encoding
 * pixel data cleanly through an offscreen/HTML canvas at full print resolution.
 * Falls back safely to the original blob if the runtime lacks Canvas/ImageBitmap or
 * cannot decode HEIC natively.
 */
export async function stripImageExifMetadata(blob: Blob): Promise<Blob> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return blob;
  }

  const mime = (blob.type || '').toLowerCase();
  if (mime !== 'image/jpeg' && mime !== 'image/png' && mime !== 'image/webp') {
    return blob;
  }

  try {
    let width = 0;
    let height = 0;
    let source: CanvasImageSource | null = null;
    let cleanup: (() => void) | null = null;

    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(blob);
      width = bitmap.width;
      height = bitmap.height;
      source = bitmap;
      cleanup = () => bitmap.close();
    } else {
      const objectUrl = URL.createObjectURL(blob);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image decode failed'));
        el.src = objectUrl;
      });
      width = img.naturalWidth || img.width;
      height = img.naturalHeight || img.height;
      source = img;
      cleanup = () => URL.revokeObjectURL(objectUrl);
    }

    if (!source || width <= 0 || height <= 0) {
      cleanup?.();
      return blob;
    }

    // Cap extreme dimensions safely to prevent browser canvas OOM while keeping >300 DPI for A4
    const maxEdge = 6000;
    const scale = Math.max(width, height) > maxEdge ? maxEdge / Math.max(width, height) : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      cleanup?.();
      return blob;
    }

    ctx.drawImage(source, 0, 0, targetW, targetH);
    cleanup?.();

    const outputMime = mime === 'image/png' ? 'image/png' : mime === 'image/webp' ? 'image/webp' : 'image/jpeg';
    const quality = outputMime === 'image/png' ? undefined : 0.95;

    const cleanBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), outputMime, quality);
    });

    if (!cleanBlob || cleanBlob.size === 0 || cleanBlob.size > 25 * 1024 * 1024) {
      return blob;
    }

    return cleanBlob;
  } catch {
    return blob;
  }
}
