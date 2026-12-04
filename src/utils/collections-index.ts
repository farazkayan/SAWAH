import { Collection, Product } from '../types';
import {
  calculateBundleSavings,
  calculateFrameSubtotal,
  FIRST_FRAME_PRICE,
} from './pricing';
import { matchCollectionProducts } from './catalog';

export type CollectionSpreadVariant =
  | 'sage-lead'
  | 'linen-reversed'
  | 'paper-asymmetric'
  | 'sage-reversed';

export interface CollectionBundlePricingSummary {
  frameCount: number;
  basePrice: number;
  regularTotal: number;
  savings: number;
  hasBundleSavings: boolean;
}

export interface CollectionIndexEntry {
  collection: Collection;
  index: number;
  indexCode: string;
  variant: CollectionSpreadVariant;
  isReversed: boolean;
  includedProducts: Product[];
  pricing: CollectionBundlePricingSummary;
  canPurchaseSet: boolean;
  specSummary: string;
  narrative: string;
  curatorialNote: string;
  classificationLabel: string;
  minPiecePrice: number;
}

export interface CollectionsIntroSummary {
  suiteCount: number;
  hasPurchasableSet: boolean;
  pricingHighlight: string;
}

const SPREAD_VARIANTS: readonly CollectionSpreadVariant[] = [
  'sage-lead',
  'linen-reversed',
  'paper-asymmetric',
  'sage-reversed',
];

/**
 * Cycles through varied editorial spread layouts so the Collections index
 * avoids identical stacked boxes while keeping left/right rhythm intentional.
 */
export function getCollectionSpreadVariant(index: number): CollectionSpreadVariant {
  const safeIndex = Math.max(0, Math.trunc(index));
  return SPREAD_VARIANTS[safeIndex % SPREAD_VARIANTS.length];
}

/**
 * Computes authoritative bundle pricing summary for a collection directly from
 * SAWAH's central pricing rules (৳499 first frame, ৳400 each additional).
 */
export function computeCollectionBundlePricing(col: Collection): CollectionBundlePricingSummary {
  const frameCount = Array.isArray(col.productIds) ? col.productIds.length : 0;
  const basePrice = calculateFrameSubtotal(frameCount) ?? 0;
  const regularTotal = frameCount * FIRST_FRAME_PRICE;
  const savings = calculateBundleSavings(frameCount);

  return {
    frameCount,
    basePrice,
    regularTotal,
    savings,
    hasBundleSavings: Boolean(col.isPurchasable) && frameCount > 0 && savings > 0,
  };
}

/**
 * Formats an archive-style specification line derived strictly from the
 * collection's real matched products and frame count (no invented specs).
 */
export function formatCollectionSpecs(
  frameCount: number,
  includedProducts: Product[]
): string {
  const parts: string[] = [];

  if (frameCount > 0) {
    parts.push(`${frameCount} × A4`);
  }

  if (includedProducts.length > 0) {
    const hasBlack = includedProducts.some((p) => p.finish === 'black');
    const hasWhite = includedProducts.some((p) => p.finish === 'white');
    if (hasBlack && hasWhite) {
      parts.push('Matte Black & Studio White');
    } else if (hasBlack) {
      parts.push('Matte Black');
    } else if (hasWhite) {
      parts.push('Studio White');
    }

    const hasPortrait = includedProducts.some((p) => p.orientation === 'portrait');
    const hasLandscape = includedProducts.some((p) => p.orientation === 'landscape');
    if (hasPortrait && hasLandscape) {
      parts.push('Portrait & Landscape');
    } else if (hasPortrait) {
      parts.push('Portrait');
    } else if (hasLandscape) {
      parts.push('Landscape');
    }
  }

  return parts.length > 0 ? parts.join(' · ') : 'Curated Suite';
}

/**
 * Selects up to `maxFrames` distinct published frames belonging to the active
 * collections for the compact intro gallery-wall pairing study. Prefers mixing
 * a portrait and a landscape frame when both exist in the published catalogue.
 */
export function selectIntroGalleryFrames(
  collections: Collection[],
  allProducts: Product[],
  maxFrames = 2
): Product[] {
  if (!collections || collections.length === 0 || !allProducts || allProducts.length === 0) {
    return [];
  }

  const orderedPool: Product[] = [];
  const seenIds = new Set<string>();

  for (const col of collections) {
    const matched = matchCollectionProducts(allProducts, col.productIds);
    for (const prod of matched) {
      if (!seenIds.has(prod.id)) {
        seenIds.add(prod.id);
        orderedPool.push(prod);
      }
    }
  }

  if (orderedPool.length === 0) {
    return [];
  }

  if (maxFrames <= 1 || orderedPool.length <= 1) {
    return orderedPool.slice(0, maxFrames);
  }

  const first = orderedPool[0];
  const oppositeOrientation = orderedPool.find(
    (p) => p.id !== first.id && p.orientation !== first.orientation
  );

  if (oppositeOrientation && maxFrames === 2) {
    return [first, oppositeOrientation];
  }

  return orderedPool.slice(0, maxFrames);
}

/**
 * Builds the complete presentation model for a single collection spread on
 * `/collections`, preserving published order and exact product match sequence.
 */
export function buildCollectionIndexEntry(
  collection: Collection,
  index: number,
  allProducts: Product[]
): CollectionIndexEntry {
  const includedProducts = matchCollectionProducts(allProducts, collection.productIds);
  const pricing = computeCollectionBundlePricing(collection);
  const canPurchaseSet = Boolean(collection.isPurchasable) && pricing.frameCount >= 2;
  const variant = getCollectionSpreadVariant(index);
  const isReversed = variant === 'linen-reversed' || variant === 'sage-reversed';

  const narrative = (collection.leadStory || collection.description || '').trim();
  const curatorialNote = (collection.curatorialNote || '').trim();

  const classificationLabel = canPurchaseSet
    ? `Complete Set · ${pricing.frameCount} ${pricing.frameCount === 1 ? 'Frame' : 'Frames'}`
    : pricing.frameCount > 0
    ? `Curated Pairing · ${pricing.frameCount} ${pricing.frameCount === 1 ? 'Frame' : 'Frames'}`
    : 'Curated Pairing';

  const piecePrices = includedProducts
    .map((p) => p.basePrice)
    .filter((price): price is number => typeof price === 'number' && price > 0);
  const minPiecePrice = piecePrices.length > 0 ? Math.min(...piecePrices) : FIRST_FRAME_PRICE;

  return {
    collection,
    index,
    indexCode: String(index + 1).padStart(2, '0'),
    variant,
    isReversed,
    includedProducts,
    pricing,
    canPurchaseSet,
    specSummary: formatCollectionSpecs(pricing.frameCount, includedProducts),
    narrative,
    curatorialNote,
    classificationLabel,
    minPiecePrice,
  };
}

export function buildCollectionIndexEntries(
  collections: Collection[],
  allProducts: Product[]
): CollectionIndexEntry[] {
  return (collections || []).map((col, index) =>
    buildCollectionIndexEntry(col, index, allProducts || [])
  );
}

/**
 * Computes honest, dynamic intro summary metadata reflecting whether any
 * published collection is directly purchasable as a set.
 */
export function buildCollectionsIntroSummary(
  entries: CollectionIndexEntry[]
): CollectionsIntroSummary {
  const purchasable = entries.filter((e) => e.canPurchaseSet && e.pricing.basePrice > 0);
  if (purchasable.length > 0) {
    const minSetPrice = Math.min(...purchasable.map((e) => e.pricing.basePrice));
    return {
      suiteCount: entries.length,
      hasPurchasableSet: true,
      pricingHighlight: `Sets from ৳${minSetPrice}`,
    };
  }

  const minPiecePrice =
    entries.length > 0
      ? Math.min(...entries.map((e) => e.minPiecePrice))
      : FIRST_FRAME_PRICE;

  return {
    suiteCount: entries.length,
    hasPurchasableSet: false,
    pricingHighlight: `Frames from ৳${minPiecePrice} · Save ৳99 per extra frame`,
  };
}
