import { Product } from '../types';

export function isStarterFrameProduct(name: string, slug?: string): boolean {
  const normalizedName = (name || '').toLowerCase();
  const normalizedSlug = (slug || '').toLowerCase();
  return (
    normalizedSlug.startsWith('a4-black-') ||
    normalizedSlug.startsWith('a4-white-') ||
    normalizedName.startsWith('a4 black frame') ||
    normalizedName.startsWith('a4 white frame')
  );
}

/**
 * Preserves custom product names while simplifying legacy starter template names.
 */
export function getDisplayProductTitle(
  name: string,
  finish?: 'black' | 'white',
  slug?: string
): string {
  if (!isStarterFrameProduct(name, slug)) {
    return name;
  }

  if (finish === 'white') return 'White Frame';
  if (finish === 'black') return 'Black Frame';

  return name.toLowerCase().includes('white') ? 'White Frame' : 'Black Frame';
}

/**
 * Matches products belonging to a collection by ID or slug while preserving the
 * exact `productIds` display sequence configured in the admin dashboard.
 */
export function matchCollectionProducts(products: Product[], productIds?: string[]): Product[] {
  if (!productIds || productIds.length === 0) {
    return [];
  }

  const matched: Product[] = [];
  const seen = new Set<string>();

  for (const targetKey of productIds) {
    const product = products.find((p) => p.id === targetKey || p.slug === targetKey);
    if (product && !seen.has(product.id)) {
      seen.add(product.id);
      matched.push(product);
    }
  }

  return matched;
}

/**
 * Derives a collection's dominant frame finish (`black` or `white`) from its
 * member products when available, falling back to slug/id hints.
 */
export function deriveCollectionFrameTone(
  collection: { id: string; slug?: string },
  includedProducts?: Array<Pick<Product, 'finish'>>
): 'black' | 'white' {
  if (includedProducts && includedProducts.length > 0) {
    const finishes = new Set(includedProducts.map((p) => p.finish));
    if (finishes.size === 1) {
      return includedProducts[0].finish === 'white' ? 'white' : 'black';
    }
    return includedProducts[0].finish === 'white' ? 'white' : 'black';
  }

  const hint = `${collection.slug || ''} ${collection.id || ''}`.toLowerCase();
  return hint.includes('black') ? 'black' : 'white';
}

/**
 * Parses and clamps a positive integer frame quantity to `1..max`.
 * Returns `null` when draft input is empty or invalid.
 */
export function normalizeFrameQuantity(raw: string | number, max = 999): number | null {
  if (typeof raw === 'number') {
    if (!Number.isSafeInteger(raw) || raw < 1) return null;
    return Math.min(max, raw);
  }

  const trimmed = raw.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) {
    return null;
  }

  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return null;
  }

  return Math.min(max, parsed);
}

export function clampFrameQuantity(value: number, min = 1, max = 999): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}
