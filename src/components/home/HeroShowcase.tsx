import React, { useState, useEffect, useMemo } from 'react';
import { Link } from '../../context/RouterContext';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Product, Collection, FrameTone, Orientation } from '../../types';
import { getProducts, subscribeToCatalog } from '../../services/product-service';
import { FramePreview } from '../ui/FramePreview';
import { formatPrice } from '../../utils/pricing';

export interface HeroShowcaseProps {
  products?: Product[];
  collections?: Collection[];
  loading?: boolean;
}

interface ShowcaseItem {
  id: string;
  slug: string;
  name: string;
  finish: FrameTone;
  orientation: Orientation;
  dimensions: string;
  finishLabel: string;
  orientationLabel: string;
  artworkLabel: string;
  imagePath?: string;
  price: number;
}

export const HeroShowcase: React.FC<HeroShowcaseProps> = ({
  products: propProducts,
  collections: propCollections,
  loading: propLoading = false,
}) => {
  const [internalProducts, setInternalProducts] = useState<Product[]>([]);
  const [internalCollections, setInternalCollections] = useState<Collection[]>([]);
  const [internalLoading, setInternalLoading] = useState(propProducts === undefined);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // If products prop was not provided, fetch published products dynamically
  useEffect(() => {
    if (propProducts !== undefined) return;

    let mounted = true;
    async function fetchCatalog() {
      try {
        const prods = await getProducts();
        if (mounted) {
          const featured = prods.filter((p) => p.featured);
          setInternalProducts(featured.length > 0 ? featured : prods);
        }
      } finally {
        if (mounted) setInternalLoading(false);
      }
    }

    fetchCatalog();

    const unsubscribe = subscribeToCatalog(() => {
      fetchCatalog();
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [propProducts]);

  const rawProducts = propProducts !== undefined ? propProducts : internalProducts;
  const rawCollections = propCollections !== undefined ? propCollections : internalCollections;
  const isLoading = propLoading || (propProducts === undefined && internalLoading);

  // Transform published products into showcase presentation items
  const items: ShowcaseItem[] = useMemo(() => {
    return (rawProducts || []).map((p) => {
      const finishLabel = p.finish === 'black' ? 'Matte Charcoal Black' : 'Studio Satin White';
      const orientationLabel = p.orientation === 'landscape' ? 'Landscape' : 'Portrait';
      const artworkLabel = p.tagline || `${p.name} · Contemporary Handcrafted Frame`;
      const dimensions = p.dimensions || (p.orientation === 'landscape' ? '297 × 210 mm' : '210 × 297 mm');

      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        finish: p.finish || 'black',
        orientation: p.orientation || 'portrait',
        dimensions,
        finishLabel,
        orientationLabel,
        artworkLabel,
        imagePath: p.imagePath,
        price: p.basePrice || 499,
      };
    });
  }, [rawProducts]);

  // Adjust active index when items count changes
  useEffect(() => {
    if (currentIndex >= items.length && items.length > 0) {
      setCurrentIndex(0);
    }
  }, [items.length, currentIndex]);

  // Exhibition rotation timer
  useEffect(() => {
    if (items.length <= 1 || isPaused) {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mediaQuery.matches) {
      return;
    }

    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % items.length);
    }, 6000);

    return () => clearInterval(timer);
  }, [items.length, isPaused]);

  const activeIndex = items.length > 0 ? Math.min(currentIndex, items.length - 1) : 0;
  const activeItem = items[activeIndex];
  const bothEmpty = items.length === 0 && (!rawCollections || rawCollections.length === 0);

  return (
    <div
      className="relative w-full select-none"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      data-testid="hero-showcase"
    >
      {/* 1. Preserved terracotta color block and fine architectural frame */}
      <div
        className="absolute -top-2 right-0 sm:-top-6 sm:-right-6 w-3/4 h-3/4 bg-[#F15B3B] pointer-events-none opacity-95 rounded-[1px]"
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-3 left-0 sm:-bottom-8 sm:-left-8 w-4/5 h-4/5 bg-sage/70 border border-[#1F211D]/20 pointer-events-none"
        aria-hidden="true"
      />

      {/* 2. Main Wall Stage Panel */}
      <div className="relative bg-[#FAF8F5] border border-[#DED8CC] p-4 sm:p-8 shadow-sm">
        {/* 3. The Physical Frame Silhouette Stage / Empty State Stage */}
        {isLoading ? (
          <div className="relative h-[220px] sm:h-[360px] lg:h-[400px] w-full flex items-center justify-center animate-pulse">
            <div className="w-[140px] sm:w-[230px] aspect-[210/297] bg-[#EBE6DC] border border-[#DED8CC]" />
          </div>
        ) : items.length > 0 && activeItem ? (
          <div className="relative h-[220px] sm:h-[360px] lg:h-[400px] w-full flex items-center justify-center overflow-hidden py-1 sm:py-2">
            {items.map((item, index) => {
              const isActive = index === activeIndex;

              return (
                <div
                  key={item.id}
                  aria-hidden={!isActive}
                  className={`absolute inset-0 flex items-center justify-center p-2 sm:p-4 transition-opacity duration-700 ease-in-out ${
                    isActive ? 'opacity-100 pointer-events-auto z-10' : 'opacity-0 pointer-events-none z-0'
                  }`}
                >
                  <div className="w-full h-full max-w-[270px] sm:max-w-[380px] max-h-[205px] sm:max-h-[370px] flex items-center justify-center">
                    <FramePreview
                      src={item.imagePath}
                      alt={`${item.name} in ${item.finishLabel} finish — Contemporary A4 picture frame in Dhaka`}
                      finish={item.finish === 'white' ? 'white' : 'black'}
                      orientation={item.orientation}
                      dimensions={item.dimensions}
                      aspectRatio="raw"
                      priority={isActive}
                      className="!bg-transparent !p-0 w-full h-full"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* ============================================================ */
          /* EMPTY STATE: WHEN NO FRAMES ARE AVAILABLE                   */
          /* ============================================================ */
          <div
            className="relative h-[240px] sm:h-[380px] lg:h-[400px] w-full flex flex-col items-center justify-center text-center p-3 sm:p-6"
            data-testid="showcase-frames-empty-state"
          >
            <div className="w-[150px] sm:w-[220px] aspect-[210/297] border border-dashed border-[#DED8CC] p-2.5 sm:p-3 flex flex-col items-center justify-center bg-white/70 shadow-xs rounded-[2px] transition-all">
              <div className="w-full h-full border border-[#DED8CC] p-3 sm:p-4 flex flex-col items-center justify-center bg-[#FAF8F5]">
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-[#DED8CC] flex items-center justify-center mb-2">
                  <span className="w-2 h-2 bg-[#F15B3B] rounded-full" />
                </div>
                <span className="text-[9px] font-mono tracking-[0.18em] uppercase text-[#77766C] mb-1">
                  A4 CONTEMPORARY
                </span>
                <h3 className="font-serif text-sm sm:text-lg text-[#1F211D] font-normal leading-tight">
                  No Frames Available Yet
                </h3>
                <p className="text-[10px] sm:text-[11px] text-[#77766C] mt-1.5 sm:mt-2 leading-relaxed max-w-[160px]">
                  There aren't any frames to showcase right now. Check back soon for new designs.
                </p>
                {bothEmpty && (
                  <span className="text-[10px] font-mono text-[#F15B3B] mt-2 pt-2 border-t border-[#DED8CC]/70 block">
                    Our curated collections will appear here when they're ready.
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 4. Exhibition Bar: Active Item Details or Empty Actions */}
        <div className="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-[#DED8CC] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
          {items.length > 0 && activeItem ? (
            <>
              {/* Active Item Details & Indicator Dots */}
              <div className="flex items-center justify-between sm:justify-start gap-2.5 sm:gap-4 min-w-0">
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-serif font-normal text-[#1F211D] truncate">
                    {activeItem.name}
                  </span>
                  <span className="text-[10px] font-mono text-[#77766C] truncate">
                    {activeItem.finishLabel}
                  </span>
                </div>
                {items.length > 1 && (
                  <div className="flex items-center gap-0 flex-wrap sm:flex-nowrap shrink-0" role="tablist" aria-label="Showcase slides">
                    {items.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={activeIndex === idx}
                        aria-label={`View ${item.name}`}
                        onClick={() => setCurrentIndex(idx)}
                        className="min-h-[28px] px-[2.5px] sm:px-[3px] flex items-center justify-center cursor-pointer"
                      >
                        <span
                          className={`h-1.5 transition-all duration-300 rounded-full block ${
                            activeIndex === idx
                              ? 'w-4 sm:w-5 bg-[#1F211D]'
                              : 'w-1.5 bg-[#DED8CC] hover:bg-[#77766C]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* View Frame Link */}
              <div className="flex items-center justify-between sm:justify-end gap-3 text-xs shrink-0">
                <Link
                  href={`/products/${activeItem.slug}`}
                  className="min-h-[36px] sm:min-h-0 inline-flex items-center gap-1 text-xs font-semibold tracking-wider uppercase text-[#1F211D] hover:text-[#F15B3B] transition-colors cursor-pointer"
                >
                  <span>View Frame</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </>
          ) : (
            <>
              {/* Empty state bottom actions */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-[#77766C]">
                  Complimentary photo mounting is always available
                </span>
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-3 text-xs shrink-0">
                <Link
                  href="/custom-frame"
                  className="min-h-[36px] sm:min-h-0 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase text-[#1F211D] hover:text-[#F15B3B] transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F15B3B]" />
                  <span>Custom Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
