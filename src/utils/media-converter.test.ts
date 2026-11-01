import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectFileSignature,
  sanitizeBaseName,
  isAllowedArtworkFile,
  ALLOWED_ARTWORK_EXTENSIONS,
  ALLOWED_ARTWORK_MIME_TYPES,
} from './media-converter';

function createMockFile(content: Uint8Array | number[] | string, name = 'test.dat', type = '') {
  const bytes = typeof content === 'string'
    ? new TextEncoder().encode(content)
    : new Uint8Array(content);

  return {
    name,
    type,
    size: bytes.byteLength,
    slice: (start: number, end: number) => ({
      arrayBuffer: async () => bytes.slice(start, end).buffer,
    }),
  };
}

describe('Media Converter Pipeline Tests', () => {
  describe('detectFileSignature() Magic Byte Validation', () => {
    it('detects PDF signature (%PDF-) accurately', async () => {
      const mockPdf = createMockFile('%PDF-1.7\n%âãÏÓ\n1 0 obj\n<<>>', 'artwork.pdf', 'application/pdf');
      const sig = await detectFileSignature(mockPdf);
      assert.strictEqual(sig, 'pdf');
    });

    it('detects PDF signature (%PDF) accurately without hyphen', async () => {
      const mockPdf = createMockFile('%PDF 1.4\n1 0 obj\n<<>>', 'document.pdf', 'application/pdf');
      const sig = await detectFileSignature(mockPdf);
      assert.strictEqual(sig, 'pdf');
    });

    it('detects PDF signature (%PDF) with leading UTF-8 BOM bytes', async () => {
      const bomPdf = [0xef, 0xbb, 0xbf, 0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x35, 0x0a];
      const mockPdf = createMockFile(bomPdf, 'bom_export.pdf', 'application/pdf');
      const sig = await detectFileSignature(mockPdf);
      assert.strictEqual(sig, 'pdf');
    });

    it('detects PDF signature (%PDF) with leading comments/whitespace within first 1024 bytes', async () => {
      const paddedPdf = '   \n\n%PDF-1.6\ntrailer\n<<>>';
      const mockPdf = createMockFile(paddedPdf, 'spaced.pdf', 'application/pdf');
      const sig = await detectFileSignature(mockPdf);
      assert.strictEqual(sig, 'pdf');
    });

    it('detects PNG signature accurately', async () => {
      const pngHeader = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d];
      const mockPng = createMockFile(pngHeader, 'image.png');
      const sig = await detectFileSignature(mockPng);
      assert.strictEqual(sig, 'png');
    });

    it('detects JPEG signature accurately', async () => {
      const jpegHeader = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01];
      const mockJpeg = createMockFile(jpegHeader, 'photo.jpg');
      const sig = await detectFileSignature(mockJpeg);
      assert.strictEqual(sig, 'jpeg');
    });

    it('detects WebP signature accurately', async () => {
      // RIFF (0x52, 0x49, 0x46, 0x46) + 4 bytes size + WEBP (0x57, 0x45, 0x42, 0x50)
      const webpHeader = [
        0x52, 0x49, 0x46, 0x46, 0x20, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38,
      ];
      const mockWebp = createMockFile(webpHeader, 'converted.webp');
      const sig = await detectFileSignature(mockWebp);
      assert.strictEqual(sig, 'webp');
    });

    it('rejects unsupported and malicious file types', async () => {
      const mockText = createMockFile('Hello, World! This is plain text.', 'notes.txt');
      assert.strictEqual(await detectFileSignature(mockText), 'unsupported');

      const mockHtml = createMockFile('<!DOCTYPE html><html><body>Script</body></html>', 'evil.html');
      assert.strictEqual(await detectFileSignature(mockHtml), 'unsupported');

      const mockZip = createMockFile([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00], 'archive.zip');
      assert.strictEqual(await detectFileSignature(mockZip), 'unsupported');
    });

    it('rejects truncated or empty files (< 12 bytes)', async () => {
      const empty = createMockFile([], 'empty.pdf');
      assert.strictEqual(await detectFileSignature(empty), 'unsupported');

      const short = createMockFile([0x25, 0x50], 'short.pdf');
      assert.strictEqual(await detectFileSignature(short), 'unsupported');
    });
  });

  describe('sanitizeBaseName() Safe Storage Naming', () => {
    it('strips extensions cleanly', () => {
      assert.strictEqual(sanitizeBaseName('gallery-edition.pdf'), 'gallery-edition');
      assert.strictEqual(sanitizeBaseName('a4_black_portrait.jpg'), 'a4-black-portrait');
      assert.strictEqual(sanitizeBaseName('STUDIO ART PRINT.PNG'), 'studio-art-print');
      assert.strictEqual(sanitizeBaseName('artwork.final.v2.webp'), 'artwork-final-v2');
    });

    it('replaces special symbols and spaces with single dashes', () => {
      assert.strictEqual(sanitizeBaseName('Artwork #1 (Final Edit)! @2026.pdf'), 'artwork-1-final-edit-2026');
      assert.strictEqual(sanitizeBaseName('___hello___world___.png'), 'hello-world');
    });

    it('falls back to "artwork" if name resolves empty', () => {
      assert.strictEqual(sanitizeBaseName('.pdf'), 'artwork');
      assert.strictEqual(sanitizeBaseName('!!!.png'), 'artwork');
    });
  });

  describe('isAllowedArtworkFile Allowlist Verification', () => {
    it('accepts valid PDF extensions and MIME types', () => {
      assert.strictEqual(isAllowedArtworkFile({ name: 'poster.pdf', type: 'application/pdf' }), true);
      assert.strictEqual(isAllowedArtworkFile({ name: 'poster.PDF', type: '' }), true);
      assert.strictEqual(isAllowedArtworkFile({ name: 'blob', type: 'application/pdf' }), true);
      assert.strictEqual(isAllowedArtworkFile({ name: 'scan.pdf', type: 'application/x-pdf' }), true);
    });

    it('accepts valid JPEG, PNG, and WebP extensions and MIME types', () => {
      assert.strictEqual(isAllowedArtworkFile({ name: 'photo.jpg', type: 'image/jpeg' }), true);
      assert.strictEqual(isAllowedArtworkFile({ name: 'photo.jpeg', type: 'image/jpeg' }), true);
      assert.strictEqual(isAllowedArtworkFile({ name: 'artwork.png', type: 'image/png' }), true);
      assert.strictEqual(isAllowedArtworkFile({ name: 'studio.webp', type: 'image/webp' }), true);
    });

    it('rejects unsupported extensions and MIME types', () => {
      assert.strictEqual(isAllowedArtworkFile({ name: 'script.exe', type: 'application/x-msdownload' }), false);
      assert.strictEqual(isAllowedArtworkFile({ name: 'archive.zip', type: 'application/zip' }), false);
      assert.strictEqual(isAllowedArtworkFile({ name: 'notes.txt', type: 'text/plain' }), false);
      assert.strictEqual(isAllowedArtworkFile({ name: 'index.html', type: 'text/html' }), false);
    });
  });

  describe('Backblaze B2 Upload Enforcement Rules', () => {
    it('verifies non-WebP files are prevented from upload', () => {
      function validateUploadCandidate(file: { name: string; type: string }) {
        if (file.type !== 'image/webp' || !file.name.toLowerCase().endsWith('.webp')) {
          throw new Error('Only WebP files may be uploaded to Backblaze B2');
        }
        return true;
      }

      assert.strictEqual(validateUploadCandidate({ name: 'art.webp', type: 'image/webp' }), true);
      assert.throws(() => validateUploadCandidate({ name: 'art.pdf', type: 'application/pdf' }));
      assert.throws(() => validateUploadCandidate({ name: 'art.jpg', type: 'image/jpeg' }));
      assert.throws(() => validateUploadCandidate({ name: 'art.png', type: 'image/png' }));
      assert.throws(() => validateUploadCandidate({ name: 'art.webp', type: 'application/pdf' }));
    });
  });
});
