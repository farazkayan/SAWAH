import React from 'react';
import { Product, CatalogListing } from '../../types';
import { Link } from '../../context/RouterContext';
import { FramePreview } from '../ui/FramePreview';
import { CollectionCoverMedia } from '../ui/CollectionCoverMedia';
import { formatPrice } from '../../utils/pricing';
import { buildProductAltText } from '../../utils/seo-content';
import { ArrowRight } from 'lucide-react';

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

        {/* Clean Typographic Information */}
        <div className="p-3 sm:p-5 lg:p-6 flex flex-col justify-between flex-1 bg-[#FAF8F5]">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1 sm:mb-2">
              <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.14em] text-[#77766C]">
                Gallery Set
              </span>
              {listing?.savingsAmount && listing.savingsAmount > 0 && (
                <span className="text-[10px] font-mono text-[#F15B3B] font-medium tabular-nums">
                  Save {formatPrice(listing.savingsAmount)}
                </span>
              )}
            </div>

            <h3 className="font-serif text-base sm:text-2xl font-normal text-[#1F211D] group-hover:text-[#F15B3B] transition-colors leading-snug sm:leading-tight break-words">
              <Link href={detailUrl}>
                {displayTitle}
              </Link>
            </h3>

            <p className="hidden sm:block text-xs text-[#77766C] mt-2 line-clamp-2 leading-relaxed">
              {listing?.description || 'Curated collection of coordinated A4 frames designed to hang together.'}
            </p>
          </div>

          {/* Pricing & Navigation Row */}
          <div className="mt-3 sm:mt-6 pt-2.5 sm:pt-4 border-t border-[#DED8CC] flex items-baseline justify-between gap-1.5">
            <div className="min-w-0">
              <span className="text-sm sm:text-lg font-mono font-semibold text-[#1F211D] tabular-nums">
                {formatPrice(price)}
              </span>
              <span className="hidden sm:inline text-[11px] text-[#77766C] font-mono ml-1.5">
                set price
              </span>
            </div>

            <Link
              href={detailUrl}
              className="text-[11px] sm:text-xs font-semibold tracking-wider uppercase text-[#1F211D] group-hover:text-[#F15B3B] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
            >
              <span>Explore</span>
              <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  // 2. Individual Frame Card (Image-First with Code-Generated Frame)
  const compactSpecs = `A4 · ${isLandscape ? 'Landscape' : 'Portrait'}`;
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

      {/* 2. Editorial Information Hierarchy: Name, Specs, Price, Action */}
      <div className="p-3 sm:p-5 lg:p-6 flex flex-col justify-between flex-1 bg-[#FAF8F5]">
        <div>
          {/* Product Name */}
          <h3 className="font-serif text-base sm:text-2xl font-normal text-[#1F211D] group-hover:text-[#F15B3B] transition-colors leading-snug sm:leading-tight break-words">
            <Link href={detailUrl}>
              {displayTitle}
            </Link>
          </h3>

          {/* Compact Specifications with Architectural Finish Swatch */}
          <div className="mt-1 sm:mt-1.5 flex items-center gap-1.5 min-w-0">
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-[1px] shrink-0 ${
                isWhiteFinish
                  ? 'bg-white border border-[#1F211D]/25'
                  : 'bg-[#181615] border border-white/20'
              }`}
            />
            <p className="text-[10px] sm:text-xs font-mono text-[#77766C] tracking-wider uppercase truncate">
              {compactSpecs}
            </p>
          </div>
        </div>

        {/* Pricing & Interaction Row */}
        <div className="mt-3 sm:mt-6 pt-2.5 sm:pt-4 border-t border-[#DED8CC] flex items-baseline justify-between gap-1.5">
          <div className="flex items-baseline gap-2 min-w-0">
            <span className="text-sm sm:text-lg font-mono font-semibold text-[#1F211D] tabular-nums">
              {formatPrice(price)}
            </span>
            <span className="hidden sm:inline text-[10px] text-[#77766C] font-mono tabular-nums">
              (৳400 in sets)
            </span>
          </div>

          <Link
            href={detailUrl}
            className="text-[11px] sm:text-xs font-semibold tracking-wider uppercase text-[#1F211D] group-hover:text-[#F15B3B] inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
          >
            <span>Details</span>
            <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </article>
  );
};
