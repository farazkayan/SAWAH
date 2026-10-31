/**
 * Authoritative media resolution for Sawah product photography.
 * Resolves images through the deployed Cloudflare Worker proxying the private Backblaze B2 bucket:
 * Worker: https://sawah-media.farazkayanhaque-official.workers.dev
 * Target bucket: sawah-product-media (s3.eu-central-003.backblazeb2.com)
 */

export const DEFAULT_MEDIA_WORKER_URL = 'https://sawah-media.farazkayanhaque-official.workers.dev';

export function getProductMediaUrl(pathOrKey?: string | null): string {
  if (!pathOrKey) {
    return '';
  }

  // If already absolute or data URL, return as-is
  if (
    pathOrKey.startsWith('http://') ||
    pathOrKey.startsWith('https://') ||
    pathOrKey.startsWith('data:') ||
    pathOrKey.startsWith('blob:')
  ) {
    return pathOrKey;
  }

  const envUrl =
    typeof import.meta !== 'undefined' && import.meta?.env
      ? import.meta.env.VITE_MEDIA_WORKER_URL
      : typeof process !== 'undefined' && process.env
      ? process.env.VITE_MEDIA_WORKER_URL
      : undefined;
  const workerBase = (envUrl || DEFAULT_MEDIA_WORKER_URL).replace(/\/+$/, '');
  
  // Normalize leading slash or legacy relative paths
  // e.g. "/images/products/a4-black-portrait.webp" -> "images/products/a4-black-portrait.webp"
  const cleanKey = pathOrKey.replace(/^\/+/, '');

  return `${workerBase}/${cleanKey}`;
}
