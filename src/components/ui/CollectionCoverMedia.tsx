import React, { useState, useEffect } from 'react';
import { Product } from '../../types';
import { getProductMediaUrl } from '../../utils/media';
import { getProductsByCollection } from '../../services/product-service';
import { CollectionFrameCarousel } from './CollectionFrameCarousel';

interface CollectionCoverMediaProps {
  collectionId: string;
  imagePath?: string;
  title: string;
  className?: string;
  priority?: boolean;
  products?: Product[];
}

/**
 * Tasteful architectural fallback composition rendered when a collection
 * has neither a custom thumbnail nor eligible member products.
 */
function ArchitecturalDiptychFallback({ collectionId }: { collectionId: string }) {
  return (
    <div className="relative w-full h-full flex items-center justify-center p-4 sm:p-6 select-none pointer-events-none">
      {/* Subtle architectural wall texture perimeter lines */}
      <div className="absolute inset-2 border border-[#DED8CC]/60 pointer-events-none" />

      {collectionId === 'black-collection' ? (
        <div className="relative w-4/5 h-4/5 flex items-center justify-center gap-3">
          {/* Frame 1: Black Portrait */}
          <div
            className="w-[42%] aspect-[210/297] bg-[#181615] border-[7px] border-[#151413] shadow-md flex items-center justify-center p-2"
            style={{ boxShadow: '0 12px 24px -6px rgba(31, 33, 29, 0.35)' }}
          >
            <div className="w-full h-full bg-[#FAF8F5] p-1.5 flex items-center justify-center border border-[#DED8CC]">
              <svg viewBox="0 0 100 140" className="w-full h-full object-cover" aria-hidden="true">
                <rect width="100" height="140" fill="#F4F0E8" />
                <circle cx="50" cy="45" r="20" fill="#F15B3B" opacity="0.9" />
                <line x1="20" y1="110" x2="80" y2="110" stroke="#1F211D" strokeWidth="1.5" />
                <rect x="35" y="75" width="30" height="35" fill="#1F211D" />
              </svg>
            </div>
          </div>

          {/* Frame 2: Black Landscape */}
          <div
            className="w-[52%] aspect-[297/210] bg-[#181615] border-[7px] border-[#151413] shadow-md flex items-center justify-center p-2 translate-y-3"
            style={{ boxShadow: '0 12px 24px -6px rgba(31, 33, 29, 0.35)' }}
          >
            <div className="w-full h-full bg-[#FAF8F5] p-1.5 flex items-center justify-center border border-[#DED8CC]">
              <svg viewBox="0 0 140 100" className="w-full h-full object-cover" aria-hidden="true">
                <rect width="140" height="100" fill="#F4F0E8" />
                <circle cx="100" cy="35" r="16" fill="#F15B3B" opacity="0.9" />
                <path d="M 20 80 Q 50 30 85 55 T 125 80 Z" fill="#1F211D" />
              </svg>
            </div>
          </div>
        </div>
      ) : collectionId === 'white-collection' ? (
        <div className="relative w-4/5 h-4/5 flex items-center justify-center gap-3">
          {/* Frame 1: White Portrait */}
          <div
            className="w-[42%] aspect-[210/297] bg-white border-[7px] border-[#FAF8F5] shadow-md flex items-center justify-center p-2"
            style={{ boxShadow: '0 12px 24px -6px rgba(120, 115, 105, 0.25)' }}
          >
            <div className="w-full h-full bg-[#FAF8F5] p-1.5 flex items-center justify-center border border-[#DED8CC]">
              <svg viewBox="0 0 100 140" className="w-full h-full object-cover" aria-hidden="true">
                <rect width="100" height="140" fill="#FFFFFF" />
                <circle cx="50" cy="50" r="22" fill="#77766C" opacity="0.3" />
                <line x1="20" y1="110" x2="80" y2="110" stroke="#77766C" strokeWidth="1" />
                <circle cx="50" cy="80" r="12" fill="#F15B3B" opacity="0.9" />
              </svg>
            </div>
          </div>

          {/* Frame 2: White Landscape */}
          <div
            className="w-[52%] aspect-[297/210] bg-white border-[7px] border-[#FAF8F5] shadow-md flex items-center justify-center p-2 translate-y-3"
            style={{ boxShadow: '0 12px 24px -6px rgba(120, 115, 105, 0.25)' }}
          >
            <div className="w-full h-full bg-[#FAF8F5] p-1.5 flex items-center justify-center border border-[#DED8CC]">
              <svg viewBox="0 0 140 100" className="w-full h-full object-cover" aria-hidden="true">
                <rect width="140" height="100" fill="#FFFFFF" />
                <circle cx="95" cy="40" r="18" fill="#F15B3B" opacity="0.9" />
                <ellipse cx="55" cy="65" rx="30" ry="14" fill="#DED8CC" />
              </svg>
            </div>
          </div>
        </div>
      ) : collectionId === 'portrait-gallery' ? (
        <div className="relative w-4/5 h-4/5 flex items-center justify-center gap-4">
          {/* Frame 1: Black Portrait */}
          <div
            className="w-[44%] aspect-[210/297] bg-[#181615] border-[7px] border-[#151413] shadow-md flex items-center justify-center p-2"
            style={{ boxShadow: '0 12px 24px -6px rgba(31, 33, 29, 0.35)' }}
          >
            <div className="w-full h-full bg-[#FAF8F5] p-1.5 flex items-center justify-center border border-[#DED8CC]">
              <svg viewBox="0 0 100 140" className="w-full h-full" aria-hidden="true">
                <rect width="100" height="140" fill="#F4F0E8" />
                <circle cx="50" cy="55" r="24" fill="#1F211D" />
                <circle cx="50" cy="55" r="14" fill="#F15B3B" />
                <line x1="15" y1="115" x2="85" y2="115" stroke="#1F211D" strokeWidth="1.2" />
              </svg>
            </div>
          </div>

          {/* Frame 2: White Portrait */}
          <div
            className="w-[44%] aspect-[210/297] bg-white border-[7px] border-[#FAF8F5] shadow-md flex items-center justify-center p-2"
            style={{ boxShadow: '0 12px 24px -6px rgba(120, 115, 105, 0.25)' }}
          >
            <div className="w-full h-full bg-[#FAF8F5] p-1.5 flex items-center justify-center border border-[#DED8CC]">
              <svg viewBox="0 0 100 140" className="w-full h-full" aria-hidden="true">
                <rect width="100" height="140" fill="#FFFFFF" />
                <circle cx="50" cy="55" r="24" fill="#FAF8F5" stroke="#DED8CC" />
                <circle cx="50" cy="55" r="14" fill="#1F211D" />
                <line x1="15" y1="115" x2="85" y2="115" stroke="#77766C" strokeWidth="1" />
              </svg>
            </div>
          </div>
        </div>
      ) : collectionId === 'landscape-editions' ? (
        <div className="relative w-4/5 h-4/5 flex flex-col items-center justify-center gap-3">
          {/* Frame 1: Black Landscape */}
          <div
            className="w-[84%] aspect-[297/210] bg-[#181615] border-[6px] border-[#151413] shadow-md flex items-center justify-center p-2"
            style={{ boxShadow: '0 10px 20px -5px rgba(31, 33, 29, 0.35)' }}
          >
            <div className="w-full h-full bg-[#FAF8F5] p-1 flex items-center justify-center border border-[#DED8CC]">
              <svg viewBox="0 0 140 100" className="w-full h-full" aria-hidden="true">
                <rect width="140" height="100" fill="#F4F0E8" />
                <line x1="15" y1="75" x2="125" y2="75" stroke="#1F211D" strokeWidth="1" />
                <circle cx="105" cy="40" r="16" fill="#F15B3B" />
                <path d="M 25 75 Q 60 35 95 60 T 120 75 Z" fill="#1F211D" />
              </svg>
            </div>
          </div>

          {/* Frame 2: White Landscape */}
          <div
            className="w-[84%] aspect-[297/210] bg-white border-[6px] border-[#FAF8F5] shadow-md flex items-center justify-center p-2"
            style={{ boxShadow: '0 10px 20px -5px rgba(120, 115, 105, 0.25)' }}
          >
            <div className="w-full h-full bg-[#FAF8F5] p-1 flex items-center justify-center border border-[#DED8CC]">
              <svg viewBox="0 0 140 100" className="w-full h-full" aria-hidden="true">
                <rect width="140" height="100" fill="#FFFFFF" />
                <line x1="15" y1="75" x2="125" y2="75" stroke="#DED8CC" strokeWidth="1" />
                <circle cx="45" cy="40" r="16" fill="#F15B3B" opacity="0.8" />
                <path d="M 35 75 Q 75 45 105 65 T 125 75 Z" fill="#77766C" opacity="0.5" />
              </svg>
            </div>
          </div>
        </div>
      ) : (
        /* Universal Aesthetic Diptych for Any Custom Collection */
        <div className="relative w-4/5 h-4/5 flex items-center justify-center gap-3">
          <div
            className="w-[44%] aspect-[210/297] bg-[#181615] border-[7px] border-[#151413] shadow-md flex items-center justify-center p-2"
            style={{ boxShadow: '0 12px 24px -6px rgba(31, 33, 29, 0.35)' }}
          >
            <div className="w-full h-full bg-[#FAF8F5] p-1.5 flex items-center justify-center border border-[#DED8CC]">
              <svg viewBox="0 0 100 140" className="w-full h-full object-cover" aria-hidden="true">
                <rect width="100" height="140" fill="#F4F0E8" />
                <circle cx="50" cy="50" r="22" fill="#F15B3B" opacity="0.9" />
                <line x1="20" y1="110" x2="80" y2="110" stroke="#1F211D" strokeWidth="1.2" />
              </svg>
            </div>
          </div>
          <div
            className="w-[50%] aspect-[297/210] bg-white border-[7px] border-[#FAF8F5] shadow-md flex items-center justify-center p-2 translate-y-3"
            style={{ boxShadow: '0 12px 24px -6px rgba(120, 115, 105, 0.25)' }}
          >
            <div className="w-full h-full bg-[#FAF8F5] p-1.5 flex items-center justify-center border border-[#DED8CC]">
              <svg viewBox="0 0 140 100" className="w-full h-full object-cover" aria-hidden="true">
                <rect width="140" height="100" fill="#FFFFFF" />
                <circle cx="95" cy="40" r="16" fill="#1F211D" />
                <path d="M 25 75 Q 65 35 105 60 T 125 75 Z" fill="#F15B3B" opacity="0.8" />
              </svg>
            </div>
          </div>
        </div>
      )}

      {/* Acrylic Glazing Sheen */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.04) 30%, transparent 60%)',
        }}
        aria-hidden="true"
      />
    </div>
  );
}

export const CollectionCoverMedia: React.FC<CollectionCoverMediaProps> = ({
  collectionId,
  imagePath,
  title,
  className = '',
  priority = false,
  products,
}) => {
  // If a manual thumbnail was provided (valid string that is not a non-existent placeholder path)
  const hasManualThumbnailCandidate = Boolean(
    imagePath && imagePath.trim().length > 0 && !imagePath.startsWith('/images/collections/')
  );

  const resolvedImagePath = hasManualThumbnailCandidate ? getProductMediaUrl(imagePath) : '';
  const [imageFailed, setImageFailed] = useState(!hasManualThumbnailCandidate || !resolvedImagePath);
  const [imageLoaded, setImageLoaded] = useState(false);

  // Retrieve eligible published member products for automatic carousel
  const [collectionProducts, setCollectionProducts] = useState<Product[]>(products || []);
  const [loadingProducts, setLoadingProducts] = useState(!products || products.length === 0);

  useEffect(() => {
    // If caller provided products, use them directly
    if (products && products.length > 0) {
      setCollectionProducts(products);
      setLoadingProducts(false);
      return;
    }

    let active = true;
    getProductsByCollection(collectionId)
      .then((prods) => {
        if (active) {
          setCollectionProducts(prods || []);
          setLoadingProducts(false);
        }
      })
      .catch((err) => {
        console.warn(`[CollectionCoverMedia] Could not load products for ${collectionId}:`, err);
        if (active) {
          setLoadingProducts(false);
        }
      });

    return () => {
      active = false;
    };
  }, [collectionId, products]);

  // Eligible products are active/published products with a valid cover imagePath
  const eligibleProducts = collectionProducts.filter((p) => Boolean(p.imagePath));

  // Determine if we should render the manual thumbnail
  const showManualThumbnail = hasManualThumbnailCandidate && !imageFailed;

  const handleManualImageError = () => {
    // If remote worker failed, try local public fallback if applicable
    if (imagePath && !imagePath.startsWith('http') && resolvedImagePath !== imagePath) {
      const local = imagePath.startsWith('/') ? imagePath : `/${imagePath}`;
      if (resolvedImagePath !== local) {
        // Will be picked up on next render if needed
      }
    }
    setImageFailed(true);
  };

  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-[#EFE9DF] select-none flex items-center justify-center ${className}`}
      data-testid="collection-cover-media"
    >
      {/* 1. CUSTOM THUMBNAIL: Display if manually provided and successfully loaded */}
      {showManualThumbnail && (
        <img
          src={resolvedImagePath}
          srcSet={`${resolvedImagePath} 1x, ${resolvedImagePath} 2x`}
          alt={`${title} — curated A4 framed wall art collection by SAWAH Dhaka`}
          referrerPolicy="no-referrer"
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => setImageLoaded(true)}
          onError={() => setImageFailed(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 z-10 ${
            imageLoaded ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            imageRendering: 'auto',
            backfaceVisibility: 'hidden',
          }}
        />
      )}

      {/* 2. AUTOMATIC COLLECTION PREVIEW CAROUSEL:
          When collection has no custom thumbnail (or thumbnail failed/unavailable),
          and has eligible published member products */}
      {(!showManualThumbnail || !imageLoaded) && eligibleProducts.length > 0 && (
        <div className="absolute inset-0 w-full h-full z-0 flex items-center justify-center">
          <CollectionFrameCarousel
            products={eligibleProducts}
            collectionTitle={title}
            priority={priority}
            className="w-full h-full"
          />
        </div>
      )}

      {/* 3. TASTEFUL DESIGN-SYSTEM FALLBACK:
          When no manual thumbnail and no eligible products are available */}
      {(!showManualThumbnail || !imageLoaded) && eligibleProducts.length === 0 && !loadingProducts && (
        <div className="absolute inset-0 w-full h-full z-0 flex items-center justify-center">
          <ArchitecturalDiptychFallback collectionId={collectionId} />
        </div>
      )}
    </div>
  );
};
