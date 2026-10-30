import React from 'react';
import { Product, CatalogListing } from '../../types';
import { Link } from '../../context/RouterContext';
import { ProductMedia } from '../ui/ProductMedia';
import { CollectionCoverMedia } from '../ui/CollectionCoverMedia';
import { formatPrice } from '../../utils/pricing';
import { ArrowRight } from 'lucide-react';

interface ProductCardProps {
  product?: Product;
  listing?: CatalogListing;
  priority?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, listing, priority = false }) => {
  // Normalize either input into a uniform display model
  const isListing = Boolean(listing);
  const isCollection = listing?.kind === 'collection';

  const id = listing?.id || product?.id || '';
  const title = listing?.title || product?.name || '';
  const slug = listing?.slug || product?.slug || '';
  const detailUrl = listing?.detailUrl || `/products/${product?.slug}`;
  const price = listing?.price ?? product?.basePrice ?? 499;
  const imagePath = listing?.imagePath || product?.imagePath || '';

  const finish = listing?.finish || product?.finish;
  const orientation = listing?.orientation || product?.orientation;
  const dimensions = listing?.dimensions || product?.dimensions;

  const isLandscape = orientation === 'landscape';
  const finishLabel = finish === 'black' ? 'Matte Black' : finish === 'white' ? 'Studio White' : 'Mixed Finishes';
  const orientationLabel = isLandscape ? 'Landscape' : orientation === 'portrait' ? 'Portrait' : 'Coordinated Suite';

  if (isCollection) {
    return (
      <article
        className="group flex flex-col h-full bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] overflow-hidden transition-all duration-200 hover:border-[#1F211D] hover:shadow-xs"
        data-testid={`catalog-card-${id}`}
      >
        {/* Collection Cover Image Stage */}
        <Link
          href={detailUrl}
          className="block relative overflow-hidden bg-[#EFE9DF] border-b border-[#DED8CC] cursor-pointer"
          aria-label={`Explore collection: ${title}`}
        >
          <CollectionCoverMedia
            collectionId={slug}
            imagePath={imagePath}
            title={title}
            priority={priority}
            className="transition-transform duration-300 group-hover:scale-[1.015]"
          />
        </Link>

        {/* Collection Information */}
        <div className="p-4 sm:p-5 flex flex-col justify-between flex-1 bg-[#FAF8F5]">
          <div>
            {/* Tasteful Understated Differentiating Label */}
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-[10px] font-mono tracking-[0.16em] uppercase text-[#1F211D] font-bold bg-[#1F211D]/10 px-2 py-0.5 rounded-[1px] border border-[#1F211D]/15">
                COLLECTION
              </span>
              <span className="text-[10px] font-mono tracking-[0.12em] uppercase text-[#77766C]">
                {listing?.frameCount || 2} FRAMES
              </span>
            </div>

            {/* Collection Title */}
            <h3 className="font-serif text-xl font-normal text-[#1F211D] group-hover:text-[#F15B3B] transition-colors leading-snug">
              <Link href={detailUrl}>
                {title}
              </Link>
            </h3>

            {/* Collection Subtitle */}
            <p className="text-[11px] font-mono text-[#77766C] mt-1 line-clamp-2">
              {listing?.subtitle || 'Complete curated collection of coordinated frames'}
            </p>
          </div>

          {/* Pricing & Navigation Row */}
          <div className="mt-5 pt-3.5 border-t border-[#DED8CC] flex items-baseline justify-between">
            <div className="space-y-0.5">
              <div className="flex items-baseline gap-2">
                <span className="text-base font-semibold text-[#1F211D] font-mono tabular-nums">
                  {formatPrice(price)}
                </span>
                {listing?.savingsAmount && listing.savingsAmount > 0 && (
                  <span className="text-[10px] font-mono font-semibold text-[#F15B3B] uppercase">
                    Save {formatPrice(listing.savingsAmount)}
                  </span>
                )}
              </div>
              <span className="text-[10px] text-[#77766C] font-mono block">
                Complete set offering
              </span>
            </div>

            <Link
              href={detailUrl}
              className="text-xs font-semibold tracking-wider uppercase text-[#1F211D] group-hover:text-[#F15B3B] inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Explore</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </article>
    );
  }

  // Individual Product Card
  return (
    <article
      className="group flex flex-col h-full bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] overflow-hidden transition-all duration-200 hover:border-[#1F211D]"
      data-testid={`catalog-card-${id}`}
    >
      {/* 1. Product Image Stage: Unified Square Stage */}
      <Link
        href={detailUrl}
        className="block relative overflow-hidden bg-[#F2EDE4] border-b border-[#DED8CC] cursor-pointer"
        aria-label={`View ${title}`}
      >
        <ProductMedia
          src={imagePath}
          alt={title}
          aspectRatio="1/1"
          frameTone={(product?.frameTone || (finish === 'white' ? 'white' : 'black')) as any}
          dimensions={dimensions}
          priority={priority}
          className="transition-transform duration-300 group-hover:scale-[1.015]"
        />
      </Link>

      {/* 2. Product Information: Clean Typographic Hierarchy */}
      <div className="p-4 sm:p-5 flex flex-col justify-between flex-1 bg-[#FAF8F5]">
        <div>
          {/* Tasteful Understated Differentiating Label */}
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[10px] font-mono tracking-[0.16em] uppercase text-[#77766C] font-medium border border-[#DED8CC] px-1.5 py-0.5 rounded-[1px] bg-white">
              INDIVIDUAL
            </span>
            <span className="text-[10px] font-mono tracking-[0.12em] uppercase text-[#77766C]">
              {finishLabel} · {orientationLabel}
            </span>
          </div>

          {/* Product Name */}
          <h3 className="font-serif text-xl font-normal text-[#1F211D] group-hover:text-[#F15B3B] transition-colors leading-snug">
            <Link href={detailUrl}>
              {title}
            </Link>
          </h3>

          <p className="text-[11px] font-mono text-[#77766C] mt-1">
            {dimensions} · Shatterproof Acrylic
          </p>
        </div>

        {/* 3. Pricing & Navigation Row */}
        <div className="mt-5 pt-3.5 border-t border-[#DED8CC] flex items-baseline justify-between">
          <div>
            <span className="text-base font-semibold text-[#1F211D] font-mono tabular-nums">
              {formatPrice(price)}
            </span>
            <span className="text-[11px] text-[#77766C] font-mono ml-2">
              (৳400 in bundles)
            </span>
          </div>

          <Link
            href={detailUrl}
            className="text-xs font-semibold tracking-wider uppercase text-[#1F211D] group-hover:text-[#F15B3B] inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Details</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
};
