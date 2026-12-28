import React from 'react';
import { Product, CatalogListing } from '../../types';
import { Link } from '../../context/RouterContext';
import { FramePreview } from '../ui/FramePreview';
import { CollectionCoverMedia } from '../ui/CollectionCoverMedia';
import { formatPrice } from '../../utils/pricing';
import { buildProductAltText } from '../../utils/seo-content';

interface ProductCardProps {
  product?: Product;
  listing?: CatalogListing;
  priority?: boolean;
}

function getDisplayTitle(rawTitle: string, finish?: string, isCollection?: boolean): string {
  if (isCollection) return rawTitle;
  const lower = rawTitle.toLowerCase().trim();
  if (lower.startsWith('a4 black frame') || lower === 'a4 black') {
    return 'Black Frame';
  }
  if (lower.startsWith('a4 white frame') || lower === 'a4 white') {
    return 'White Frame';
  }
  return rawTitle;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, listing, priority = false }) => {
  const isCollection = listing?.kind === 'collection';

  const id = listing?.id || product?.id || '';
  const rawTitle = listing?.title || product?.name || '';
  const slug = listing?.slug || product?.slug || '';
  const detailUrl = listing?.detailUrl || `/products/${product?.slug}`;
  const price = listing?.price ?? product?.basePrice ?? 499;
  const imagePath = listing?.imagePath || product?.imagePath || '';

  const finish = listing?.finish || product?.finish;
  const orientation = listing?.orientation || product?.orientation;
  const isLandscape = orientation === 'landscape';

  const displayTitle = getDisplayTitle(rawTitle, finish, isCollection);

  // 1. Curated Collection Card (Editorial Photography — NOT a code-generated frame)
  if (isCollection) {
    return (
      <article
        className="gallery-card group flex flex-col h-full bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] overflow-hidden hover:border-[#1F211D]"
        data-testid={`catalog-card-${id}`}
      >
        {/* Editorial Collection Image Stage */}
        <Link
          href={detailUrl}
          className="relative aspect-square bg-[#EFE9DF] border-b border-[#DED8CC] overflow-hidden cursor-pointer flex items-center justify-center p-3 sm:p-7"
          aria-label={`Explore collection: ${displayTitle}`}
        >
          <CollectionCoverMedia
            collectionId={slug}
            imagePath={imagePath}
            title={displayTitle}
            priority={priority}
            products={listing?.includedProducts}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
          />
        </Link>

        <div className="p-3 sm:p-5 flex-1 bg-[#FAF8F5]">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 className="font-serif text-lg sm:text-2xl font-normal text-[#1F211D] group-hover:text-[#F15B3B] transition-colors leading-tight break-words">
              <Link href={detailUrl}>{displayTitle}</Link>
            </h3>
            <span className="text-base font-semibold text-[#1F211D] tabular-nums">{formatPrice(price)}</span>
          </div>
          <p className="mt-1.5 text-xs sm:text-sm text-[#6B695E] tabular-nums">
            {listing?.frameCount ? `Set of ${listing.frameCount} A4 frames` : 'Set of A4 frames'}
            {listing?.savingsAmount && listing.savingsAmount > 0
              ? `, saves ${formatPrice(listing.savingsAmount)}`
              : ''}
          </p>
        </div>
      </article>
    );
  }

  // 2. Individual Frame Card (Image-First with Code-Generated Frame)
  const compactSpecs = `A4 ${isLandscape ? 'landscape' : 'portrait'}`;
  const isWhiteFinish = finish === 'white';

  return (
    <article
      className="gallery-card group flex flex-col h-full bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] overflow-hidden hover:border-[#1F211D]"
      data-testid={`catalog-card-${id}`}
    >
      {/* 1. Generous Image Presentation Stage */}
      <Link
        href={detailUrl}
        className="block relative overflow-hidden bg-[#F2EDE4]/70 border-b border-[#DED8CC] cursor-pointer"
        aria-label={`View ${displayTitle} (${compactSpecs})`}
      >
        <div className="transition-transform duration-500 ease-out group-hover:scale-[1.015]">
          <FramePreview
            src={imagePath}
            alt={buildProductAltText(
              {
                name: displayTitle,
                finish: isWhiteFinish ? 'white' : 'black',
                orientation: isLandscape ? 'landscape' : 'portrait',
                dimensions: isLandscape ? '297 × 210 mm' : '210 × 297 mm',
              },
              { view: 'card' }
            )}
            finish={isWhiteFinish ? 'white' : 'black'}
            orientation={isLandscape ? 'landscape' : 'portrait'}
            aspectRatio="stage-editorial"
            priority={priority}
          />
        </div>
      </Link>

      <div className="p-3 sm:p-5 flex-1 bg-[#FAF8F5]">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="font-serif text-lg sm:text-2xl font-normal text-[#1F211D] group-hover:text-[#F15B3B] transition-colors leading-tight break-words">
            <Link href={detailUrl}>{displayTitle}</Link>
          </h3>
          <span className="text-base font-semibold text-[#1F211D] tabular-nums">{formatPrice(price)}</span>
        </div>
        <p className="mt-1.5 flex items-center gap-2 text-xs sm:text-sm text-[#6B695E]">
          <span
            aria-hidden="true"
            className={`w-2.5 h-2.5 rounded-[1px] shrink-0 ${
              isWhiteFinish
                ? 'swatch-white border border-[#1F211D]/25'
                : 'bg-[#181615] border border-white/40'
            }`}
          />
          {compactSpecs}
        </p>
      </div>
    </article>
  );
};
