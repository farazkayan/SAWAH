import { Collection, Product } from '../types';
import { getProductMediaUrl } from './media';

export const CANONICAL_SITE_URL = 'https://sawah.farazkh.dev';
export const DEFAULT_OG_IMAGE_URL = `${CANONICAL_SITE_URL}/images/products/a4-black-portrait.webp`;

/**
 * Normalizes a pathname into a clean canonical path (leading slash, no trailing slash except '/').
 */
export function normalizeCanonicalPath(rawPath: string): string {
  if (!rawPath) return '/';
  const withoutQuery = rawPath.split('?')[0].split('#')[0].trim();
  if (!withoutQuery || withoutQuery === '/') return '/';
  const collapsed = withoutQuery.replace(/\/{2,}/g, '/');
  const withLeading = collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
  return withLeading.length > 1 ? withLeading.replace(/\/+$/, '') : '/';
}

/**
 * Returns the canonical target path if `rawPath` is a known legacy/alias route,
 * or null if the route is already canonical or unrelated.
 */
export function getAliasRedirectTarget(rawPath: string): string | null {
  const clean = normalizeCanonicalPath(rawPath);

  if (clean === '/all-products' || clean === '/products' || clean === '/product') {
    return '/shop';
  }
  if (clean === '/collection') {
    return '/collections';
  }
  if (clean === '/guide') {
    return '/framing-guide';
  }
  if (clean.startsWith('/product/')) {
    const slug = clean.slice('/product/'.length).trim();
    return slug ? `/products/${slug}` : '/shop';
  }
  if (clean.startsWith('/collection/')) {
    const slug = clean.slice('/collection/'.length).trim();
    return slug ? `/collections/${slug}` : '/collections';
  }
  return null;
}

/**
 * Determines whether a `/shop` query string represents an internal search query
 * that should be marked `noindex, follow` to avoid crawl budget bloat.
 */
export function isShopSearchQuery(search: string): boolean {
  if (!search) return false;
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const q = params.get('q');
  return Boolean(q && q.trim().length > 0);
}

/**
 * Resolves any product/collection image path into an absolute HTTPS URL suitable for
 * Open Graph, Twitter Cards, and Schema.org `image` fields.
 */
export function resolveAbsoluteSeoImageUrl(
  imagePath?: string | null,
  fallbackUrl: string = DEFAULT_OG_IMAGE_URL
): string {
  if (!imagePath || typeof imagePath !== 'string') return fallbackUrl;
  const trimmed = imagePath.trim();
  if (!trimmed || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    return fallbackUrl;
  }

  const resolved = getProductMediaUrl(trimmed);
  if (!resolved) return fallbackUrl;

  if (/^https?:\/\//i.test(resolved)) {
    return resolved;
  }
  if (resolved.startsWith('/')) {
    return `${CANONICAL_SITE_URL}${resolved}`;
  }
  return `${CANONICAL_SITE_URL}/${resolved}`;
}

/**
 * Human-readable finish label derived from product finish/tone.
 */
export function getFinishDisplayLabel(finish?: string | null): string {
  if (finish === 'white') return 'studio white';
  if (finish === 'black') return 'matte black';
  return 'matte black or studio white';
}

/**
 * Human-readable orientation label derived from product orientation/dimensions.
 */
export function getOrientationDisplayLabel(
  orientation?: string | null,
  dimensions?: string | null
): 'portrait' | 'landscape' {
  if (orientation === 'landscape') return 'landscape';
  if (orientation === 'portrait') return 'portrait';
  if (dimensions && dimensions.trim().startsWith('297')) return 'landscape';
  return 'portrait';
}

export type ProductImageViewKind = 'primary' | 'card' | 'detail' | 'thumbnail';

/**
 * Builds truthful, descriptive, non-repetitive alt text describing the actual framed artwork,
 * finish, and orientation rather than generic boilerplate.
 */
export function buildProductAltText(
  product: Pick<Product, 'name' | 'finish' | 'orientation' | 'dimensions'>,
  options?: {
    view?: ProductImageViewKind;
    selectedFinish?: 'black' | 'white';
    detailIndex?: number;
    storedAlt?: string | null;
  }
): string {
  const cleanStored = options?.storedAlt?.trim();
  const baseName = (product.name || 'SAWAH A4 Framed Print').trim();
  const finishLabel = getFinishDisplayLabel(options?.selectedFinish ?? product.finish);
  const orientationLabel = getOrientationDisplayLabel(product.orientation, product.dimensions);
  const view = options?.view ?? 'primary';

  // If the catalog author stored a genuinely descriptive custom alt (not just the raw product name),
  // preserve it while ensuring frame context is present.
  if (
    cleanStored &&
    cleanStored.toLowerCase() !== baseName.toLowerCase() &&
    cleanStored.length >= 16
  ) {
    return cleanStored;
  }

  if (view === 'detail') {
    const idx = options?.detailIndex ?? 1;
    return `${baseName} alternate view — ${finishLabel} A4 ${orientationLabel} framed wall art (view ${idx + 1})`;
  }

  if (view === 'thumbnail') {
    return `${baseName} — ${finishLabel} A4 ${orientationLabel} frame preview`;
  }

  if (view === 'card') {
    return `${baseName} framed in ${finishLabel} A4 ${orientationLabel} picture frame`;
  }

  return `${baseName} — handcrafted A4 ${orientationLabel} framed art print in ${finishLabel} finish with shatterproof acrylic`;
}

/**
 * Truncates text cleanly on word boundaries without cutting mid-word.
 */
export function truncateMetaText(text: string, maxLength: number): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) return normalized;
  const sliced = normalized.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > maxLength * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[.,;:\-–—]+$/, '')}…`;
}

/**
 * Builds accurate, dynamic SEO metadata for a Product Detail Page.
 */
export function buildProductSeoMeta(
  product: Product,
  options?: {
    selectedFinish?: 'black' | 'white';
    collectionTitle?: string | null;
  }
): {
  title: string;
  description: string;
  ogImage: string;
  ogImageAlt: string;
} {
  const name = product.name.trim();
  const orientationLabel = getOrientationDisplayLabel(product.orientation, product.dimensions);
  const orientationTitle = orientationLabel === 'landscape' ? 'Landscape' : 'Portrait';
  const priceText = `৳${Math.round(product.basePrice)}`;

  // Keep title informative and readable without over-stuffing
  const titleCandidate = `${name} · A4 Framed Art Print | SAWAH Dhaka`;
  const title =
    titleCandidate.length <= 68
      ? titleCandidate
      : `${truncateMetaText(name, 42)} · A4 Frame | SAWAH`;

  const rawDesc = (product.description || '').replace(/\s+/g, ' ').trim();
  const baseSentence = rawDesc
    ? truncateMetaText(rawDesc, 108)
    : `Handcrafted A4 ${orientationTitle.toLowerCase()} picture frame with shatterproof 2mm acrylic front protection.`;

  const suffix = `Available in Matte Black & Studio White (${priceText}). Dhaka delivery.`;
  const combined = `${baseSentence} ${suffix}`;
  const description = truncateMetaText(combined, 158);

  const ogImage = resolveAbsoluteSeoImageUrl(product.imagePath);
  const ogImageAlt = buildProductAltText(product, {
    view: 'primary',
    selectedFinish: options?.selectedFinish,
  });

  return { title, description, ogImage, ogImageAlt };
}

/**
 * Builds accurate, dynamic SEO metadata for a Collection Detail Page,
 * reflecting the actual frame count and collection identity (never hardcoding "Diptych").
 */
export function buildCollectionSeoMeta(
  collection: Collection,
  products: Product[]
): {
  title: string;
  description: string;
  ogImage: string;
  ogImageAlt: string;
  frameCountLabel: string;
} {
  const titleText = collection.title.trim();
  const count = products.length;
  const frameCountLabel =
    count === 1
      ? '1 Framed A4 Edition'
      : count === 2
      ? '2-Frame A4 Pair'
      : count > 2
      ? `${count} Framed A4 Editions`
      : 'Curated A4 Frame Collection';

  const titleCandidate = `${titleText} · A4 Framed Wall Art Collection | SAWAH Dhaka`;
  const title =
    titleCandidate.length <= 68
      ? titleCandidate
      : `${truncateMetaText(titleText, 38)} · A4 Frames | SAWAH`;

  const storyText = (collection.leadStory || collection.description || '').replace(/\s+/g, ' ').trim();
  const lead = storyText
    ? truncateMetaText(storyText, 110)
    : `Explore ${titleText} handcrafted A4 picture frames in matte black and studio white.`;

  const countSuffix =
    count > 0
      ? `Browse ${count} framed A4 ${count === 1 ? 'edition' : 'editions'} from ৳499 with Dhaka delivery.`
      : 'Handcrafted with shatterproof acrylic from ৳499 with Dhaka delivery.';

  const description = truncateMetaText(`${lead} ${countSuffix}`, 158);

  const hasValidCollectionThumb = Boolean(
    collection.imagePath &&
      collection.imagePath.trim().length > 0 &&
      !collection.imagePath.startsWith('/images/collections/')
  );
  const coverSource = hasValidCollectionThumb
    ? collection.imagePath
    : products.find((p) => Boolean(p.imagePath))?.imagePath || DEFAULT_OG_IMAGE_URL;

  const ogImage = resolveAbsoluteSeoImageUrl(coverSource);
  const ogImageAlt = `${titleText} — curated A4 framed wall art collection by SAWAH Dhaka`;

  return { title, description, ogImage, ogImageAlt, frameCountLabel };
}
