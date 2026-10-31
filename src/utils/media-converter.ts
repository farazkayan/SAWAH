/**
 * SAWAH Media Converter Pipeline
 * Converts conventional images (JPEG, PNG, WebP) and PDF artwork documents
 * into high-resolution, optimized WebP images purely within the client browser.
 */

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

/**
 * Reads binary header bytes to reliably validate file format without trusting extensions.
 */
export async function detectFileSignature(file: { slice: (start: number, end: number) => { arrayBuffer: () => Promise<ArrayBuffer> }; size: number }): Promise<SupportedArtworkFormat | 'unsupported'> {
  if (!file || file.size < 12) {
    return 'unsupported';
  }

  const slice = file.slice(0, 64);
  const buffer = await slice.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // PDF signature: starts with %PDF- (0x25, 0x50, 0x44, 0x46, 0x2D)
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return 'pdf';
  }

  // PNG signature: 0x89 50 4E 47 0D 0A 1A 0A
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
    return 'png';
  }

  // JPEG signature: 0xFF 0xD8 0xFF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }

  // WebP signature: RIFF (bytes 0-3) and WEBP (bytes 8-11)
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
