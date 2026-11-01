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

  if (envUrl && envUrl.trim().length > 0) {
    const workerBase = envUrl.replace(/\/+$/, '');
    const cleanKey = pathOrKey.replace(/^\/+/, '');
    return `${workerBase}/${cleanKey}`;
  }

  // When VITE_MEDIA_WORKER_URL is unset, serve high-res local WebP assets directly
  if (pathOrKey.startsWith('/images/') || pathOrKey.startsWith('images/')) {
    return pathOrKey.startsWith('/') ? pathOrKey : `/${pathOrKey}`;
  }

  const workerBase = DEFAULT_MEDIA_WORKER_URL.replace(/\/+$/, '');
  const cleanKey = pathOrKey.replace(/^\/+/, '');
  return `${workerBase}/${cleanKey}`;
}
