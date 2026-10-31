import React from 'react';
import { Product, CatalogListing } from '../../types';
import { Link } from '../../context/RouterContext';
import { FramePreview } from '../ui/FramePreview';
import { CollectionCoverMedia } from '../ui/CollectionCoverMedia';
import { formatPrice } from '../../utils/pricing';
import { ArrowRight } from 'lucide-react';

interface ProductCardProps {
  product?: Product;
  listing?: CatalogListing;
  priority?: boolean;
}

function getDisplayTitle(rawTitle: string, finish?: string, isCollection?: boolean): string {
  if (isCollection) return rawTitle;
  const lower = rawTitle.toLowerCase();
  if (finish === 'black' && (lower.includes('black') || lower.includes('a4'))) {
    return 'Black Frame';
  }
  if (finish === 'white' && (lower.includes('white') || lower.includes('a4'))) {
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
        className="group flex flex-col h-full bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] overflow-hidden transition-all duration-300 hover:border-[#1F211D] hover:shadow-sm"
        data-testid={`catalog-card-${id}`}
      >
        {/* Editorial Collection Image Stage */}
        <Link
          href={detailUrl}
          className="block relative aspect-square sm:aspect-[4/5] bg-[#EFE9DF] border-b border-[#DED8CC] overflow-hidden cursor-pointer flex items-center justify-center p-6 sm:p-8"
          aria-label={`Explore collection: ${displayTitle}`}
        >
          <CollectionCoverMedia
            collectionId={slug}
            imagePath={imagePath}
            title={displayTitle}
            priority={priority}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          />
        </Link>

        {/* Clean Typographic Information */}
        <div className="p-5 sm:p-6 flex flex-col justify-between flex-1 bg-[#FAF8F5]">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[10px] font-mono tracking-[0.14em] uppercase text-[#F15B3B] font-semibold bg-[#F15B3B]/10 px-2 py-0.5 rounded-[1px]">
                {listing?.frameCount || 2} FRAMES · SET
              </span>
              {listing?.savingsAmount && listing.savingsAmount > 0 && (
                <span className="text-[10px] font-mono text-[#77766C]">
                  Save {formatPrice(listing.savingsAmount)}
                </span>
              )}
            </div>

            <h3 className="font-serif text-2xl font-normal text-[#1F211D] group-hover:text-[#F15B3B] transition-colors leading-tight">
              <Link href={detailUrl}>
                {displayTitle}
              </Link>
            </h3>

            <p className="text-xs text-[#77766C] mt-2 line-clamp-2 leading-relaxed">
              {listing?.description || 'Curated pair of coordinated A4 frames designed to hang together.'}
            </p>
          </div>

          {/* Pricing & Navigation Row */}
          <div className="mt-6 pt-4 border-t border-[#DED8CC] flex items-baseline justify-between">
            <div>
              <span className="text-lg font-mono font-semibold text-[#1F211D] tabular-nums">
                {formatPrice(price)}
              </span>
              <span className="text-[11px] text-[#77766C] font-mono ml-1.5">
                set price
              </span>
            </div>

            <Link
              href={detailUrl}
              className="text-xs font-semibold tracking-wider uppercase text-[#1F211D] group-hover:text-[#F15B3B] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Explore</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  // 2. Individual Frame Card (Image-First with Code-Generated Frame)
  const compactSpecs = `A4 · ${isLandscape ? 'Landscape' : 'Portrait'}`;

  return (
    <article
      className="group flex flex-col h-full bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] overflow-hidden transition-all duration-300 hover:border-[#1F211D] hover:shadow-sm"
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
            alt={displayTitle}
            finish={finish === 'white' ? 'white' : 'black'}
            orientation={isLandscape ? 'landscape' : 'portrait'}
            aspectRatio="stage-editorial"
            priority={priority}
          />
        </div>
      </Link>

      {/* 2. Editorial Information Hierarchy: Name, Specs, Price, Action */}
      <div className="p-5 sm:p-6 flex flex-col justify-between flex-1 bg-[#FAF8F5]">
        <div>
          {/* Product Name */}
          <h3 className="font-serif text-2xl font-normal text-[#1F211D] group-hover:text-[#F15B3B] transition-colors leading-tight">
            <Link href={detailUrl}>
              {displayTitle}
            </Link>
          </h3>

          {/* Compact Specifications */}
          <p className="text-xs font-mono text-[#77766C] mt-1.5 tracking-wider uppercase">
            {compactSpecs}
          </p>
        </div>

        {/* Pricing & Interaction Row */}
        <div className="mt-6 pt-4 border-t border-[#DED8CC] flex items-baseline justify-between">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-mono font-semibold text-[#1F211D] tabular-nums">
              {formatPrice(price)}
            </span>
            <span className="text-[10px] text-[#77766C] font-mono">
              (৳400 in sets)
            </span>
          </div>

          <Link
            href={detailUrl}
            className="text-xs font-semibold tracking-wider uppercase text-[#1F211D] group-hover:text-[#F15B3B] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>Details</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </article>
  );
};
