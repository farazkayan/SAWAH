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
        className="absolute -bottom-3 left-0 sm:-bottom-8 sm:-left-8 w-4/5 h-4/5 border border-[#1F211D]/30 pointer-events-none"
        aria-hidden="true"
      />

      {/* 2. Main Wall Stage Panel */}
      <div className="relative bg-[#FAF8F5] border border-[#DED8CC] p-5 sm:p-8 shadow-sm">
        {/* Exhibition Header / Micro Label */}
        <div className="flex items-center justify-between gap-2 pb-3 mb-2 border-b border-[#DED8CC] text-[9px] sm:text-[10px] font-mono tracking-[0.10em] sm:tracking-[0.14em] uppercase text-[#77766C]">
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                items.length > 0 ? 'bg-[#F15B3B] animate-pulse' : 'bg-[#77766C]'
              }`}
            />
            <span>SAWAH / SHOWCASE EXHIBITION</span>
          </div>
          <span className="shrink-0 truncate font-mono">
            {isLoading
              ? 'LOADING ARCHIVE...'
              : activeItem
              ? `${activeItem.dimensions} · ${activeItem.orientation.toUpperCase()}`
              : bothEmpty
              ? 'STATUS · ARCHIVE CURATION'
              : 'A4 CONTEMPORARY FRAMES'}
          </span>
        </div>

        {/* 3. The Physical Frame Silhouette Stage / Empty State Stage */}
        {isLoading ? (
          <div className="relative h-[340px] sm:h-[400px] w-full flex items-center justify-center animate-pulse">
            <div className="w-[210px] sm:w-[250px] aspect-[210/297] bg-[#EBE6DC] border border-[#DED8CC]" />
          </div>
        ) : items.length > 0 && activeItem ? (
          <div className="relative h-[340px] sm:h-[400px] w-full flex items-center justify-center overflow-hidden py-2">
            {items.map((item, index) => {
              const isActive = index === activeIndex;

              return (
                <div
                  key={item.id}
                  aria-hidden={!isActive}
                  className={`absolute inset-0 flex items-center justify-center p-4 transition-opacity duration-700 ease-in-out ${
                    isActive ? 'opacity-100 pointer-events-auto z-10' : 'opacity-0 pointer-events-none z-0'
                  }`}
                >
                  <div className="w-full h-full max-w-[320px] sm:max-w-[380px] max-h-[330px] sm:max-h-[370px] flex items-center justify-center">
                    <FramePreview
                      src={item.imagePath}
                      alt={item.name}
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
            className="relative h-[340px] sm:h-[400px] w-full flex flex-col items-center justify-center text-center p-4 sm:p-6"
            data-testid="showcase-frames-empty-state"
          >
            <div className="w-[180px] sm:w-[220px] aspect-[210/297] border border-dashed border-[#DED8CC] p-3 flex flex-col items-center justify-center bg-white/70 shadow-xs rounded-[2px] transition-all">
              <div className="w-full h-full border border-[#DED8CC] p-4 flex flex-col items-center justify-center bg-[#FAF8F5]">
                <div className="w-8 h-8 rounded-full border border-[#DED8CC] flex items-center justify-center mb-2.5">
                  <span className="w-2 h-2 bg-[#F15B3B] rounded-full" />
                </div>
                <span className="text-[9px] font-mono tracking-[0.18em] uppercase text-[#77766C] mb-1">
                  A4 CONTEMPORARY
                </span>
                <h3 className="font-serif text-base sm:text-lg text-[#1F211D] font-normal leading-tight">
                  No Frames Available Yet
                </h3>
                <p className="text-[11px] text-[#77766C] mt-2 leading-relaxed max-w-[160px]">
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
        <div className="mt-4 pt-4 border-t border-[#DED8CC] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {items.length > 0 && activeItem ? (
            <>
              {/* Active Work Identity & Indicator Dots */}
              <div className="flex items-center gap-4">
                {items.length > 1 && (
                  <div className="flex items-center gap-1.5" role="tablist" aria-label="Showcase slides">
                    {items.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={activeIndex === idx}
                        aria-label={`View ${item.name}`}
                        onClick={() => setCurrentIndex(idx)}
                        className={`h-1.5 transition-all duration-300 rounded-full cursor-pointer ${
                          activeIndex === idx
                            ? 'w-6 bg-[#1F211D]'
                            : 'w-1.5 bg-[#DED8CC] hover:bg-[#77766C]'
                        }`}
                      />
                    ))}
                  </div>
                )}

                <div className="min-w-0">
                  <span className="block text-xs font-medium text-[#1F211D] truncate">
                    {activeItem.name}
                  </span>
                  <span className="block text-[10px] font-mono text-[#77766C] truncate">
                    {activeItem.finishLabel} · {activeItem.orientationLabel}
                  </span>
                </div>
              </div>

              {/* Pricing & Link */}
              <div className="flex items-center justify-between sm:justify-end gap-3 text-xs shrink-0">
                <div className="text-left sm:text-right font-mono">
                  <span className="font-semibold text-[#1F211D] text-sm">{formatPrice(activeItem.price)}</span>
                  <span className="text-[11px] text-[#77766C] ml-1.5">
                    (৳400 in sets)
                  </span>
                </div>
                <Link
                  href={`/products/${activeItem.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold tracking-wider uppercase text-[#1F211D] hover:text-[#F15B3B] transition-colors cursor-pointer"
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
                  className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase text-[#1F211D] hover:text-[#F15B3B] transition-colors cursor-pointer"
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
