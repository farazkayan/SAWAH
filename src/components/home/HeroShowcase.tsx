import React, { useState, useEffect, useMemo } from 'react';
import { Link } from '../../context/RouterContext';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Product, Collection, FrameTone, Orientation } from '../../types';
import { getProducts, subscribeToCatalog } from '../../services/product-service';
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
    }, 6000); // 6-second exhibition pace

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
      {/* 1. Signature Background Devices: Preserved warm terracotta graphic field & fine architectural frame */}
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
          <div className="relative h-[320px] sm:h-[370px] w-full flex items-center justify-center animate-pulse">
            <div className="w-[210px] sm:w-[250px] aspect-[210/297] bg-[#EBE6DC] border border-[#DED8CC]" />
          </div>
        ) : items.length > 0 && activeItem ? (
          <div className="relative h-[320px] sm:h-[370px] w-full flex items-center justify-center overflow-hidden py-2">
            {items.map((item, index) => {
              const isActive = index === activeIndex;
              const isBlack = item.finish === 'black';
              const isLandscape = item.orientation === 'landscape';

              return (
                <div
                  key={item.id}
                  aria-hidden={!isActive}
                  className={`absolute transition-opacity duration-700 ease-in-out flex items-center justify-center ${
                    isActive ? 'opacity-100 pointer-events-auto z-10' : 'opacity-0 pointer-events-none z-0'
                  }`}
                >
                  {/* Physical Frame Container */}
                  <div
                    className={`relative ${
                      isLandscape
                        ? 'w-[290px] sm:w-[350px] aspect-[297/210]'
                        : 'w-[210px] sm:w-[250px] aspect-[210/297]'
                    }`}
                    style={{
                      boxShadow: isBlack
                        ? '0 26px 50px -12px rgba(31, 33, 29, 0.35), 0 10px 20px -6px rgba(31, 33, 29, 0.20)'
                        : '0 24px 46px -12px rgba(120, 115, 105, 0.25), 0 8px 16px -6px rgba(120, 115, 105, 0.15)',
                    }}
                  >
                    {/* Outer Wooden Moulding with Miter indicators */}
                    <div
                      className={`absolute inset-0 transition-colors duration-200 ${
                        isBlack
                          ? 'bg-[#151413] border-[10px] sm:border-[12px] border-[#181615]'
                          : 'bg-white border-[10px] sm:border-[12px] border-[#FAF8F5]'
                      }`}
                      style={{
                        outline: isBlack ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(0,0,0,0.08)',
                      }}
                    >
                      {/* Corner Miters */}
                      <div className="absolute top-0 left-0 w-2.5 h-2.5 border-t border-l border-black/25 pointer-events-none" />
                      <div className="absolute top-0 right-0 w-2.5 h-2.5 border-t border-r border-black/25 pointer-events-none" />
                      <div className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b border-l border-black/25 pointer-events-none" />
                      <div className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b border-r border-black/25 pointer-events-none" />

                      {/* Clean White Mat Board */}
                      <div
                        className="w-full h-full p-3.5 sm:p-5 flex items-center justify-center relative overflow-hidden"
                        style={{
                          backgroundColor: isBlack ? '#FDFCF9' : '#FFFFFF',
                          boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.06)',
                        }}
                      >
                        {/* Bevel-Cut Aperture with Artwork */}
                        <div
                          className="w-full h-full relative overflow-hidden flex flex-col items-center justify-center border border-[#DED8CC] bg-[#F4F0E8]"
                          style={{
                            boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.08)',
                          }}
                        >
                          {/* Signature Artwork 1: a4-black-portrait */}
                          {(item.slug === 'a4-black-portrait' || item.id === 'a4-black-portrait') && (
                            <svg
                              viewBox="0 0 210 297"
                              className="w-full h-full object-cover select-none"
                              aria-label="Contemporary minimal portrait composition in black frame"
                            >
                              <rect width="210" height="297" fill="#F4F0E8" />
                              <line x1="30" y1="30" x2="30" y2="267" stroke="#DED8CC" strokeWidth="0.75" />
                              <line x1="20" y1="235" x2="190" y2="235" stroke="#DED8CC" strokeWidth="0.75" />
                              <circle cx="105" cy="95" r="40" fill="#F15B3B" opacity="0.95" />
                              <path d="M 55 235 L 55 155 A 50 50 0 0 1 155 155 L 155 235 Z" fill="#1F211D" />
                              <line x1="55" y1="120" x2="155" y2="120" stroke="#1F211D" strokeWidth="1.2" />
                              <text x="40" y="262" fontFamily="serif" fontSize="9" fill="#1F211D" letterSpacing="0.1em">
                                SAWAH
                              </text>
                              <text x="125" y="262" fontFamily="monospace" fontSize="6" fill="#77766C" letterSpacing="0.16em">
                                210 × 297 MM
                              </text>
                            </svg>
                          )}

                          {/* Signature Artwork 2: a4-white-landscape */}
                          {(item.slug === 'a4-white-landscape' || item.id === 'a4-white-landscape') && (
                            <svg
                              viewBox="0 0 297 210"
                              className="w-full h-full object-cover select-none"
                              aria-label="Contemporary minimal landscape composition in white frame"
                            >
                              <rect width="297" height="210" fill="#F4F0E8" />
                              <line x1="25" y1="175" x2="272" y2="175" stroke="#DED8CC" strokeWidth="0.8" />
                              <line x1="60" y1="20" x2="60" y2="185" stroke="#DED8CC" strokeWidth="0.8" />
                              <circle cx="205" cy="70" r="32" fill="#F15B3B" opacity="0.95" />
                              <path d="M 45 175 Q 90 70 155 110 T 255 175 Z" fill="#1F211D" />
                              <ellipse cx="105" cy="135" rx="38" ry="22" fill="#DED8CC" />
                              <text x="35" y="42" fontFamily="serif" fontSize="10" fill="#1F211D" letterSpacing="0.1em">
                                SAWAH
                              </text>
                              <text x="35" y="54" fontFamily="monospace" fontSize="6" fill="#77766C" letterSpacing="0.16em">
                                A4 · 297 × 210 MM · WHITE MAT
                              </text>
                            </svg>
                          )}

                          {/* Signature Artwork 3: a4-white-portrait */}
                          {(item.slug === 'a4-white-portrait' || item.id === 'a4-white-portrait') && (
                            <svg
                              viewBox="0 0 210 297"
                              className="w-full h-full object-cover select-none"
                              aria-label="Botanical minimal portrait composition in white frame"
                            >
                              <rect width="210" height="297" fill="#F4F0E8" />
                              <circle cx="105" cy="120" r="50" fill="#E8E2D5" />
                              <line x1="105" y1="35" x2="105" y2="250" stroke="#1F211D" strokeWidth="1" />
                              <ellipse cx="105" cy="100" rx="28" ry="42" fill="#F15B3B" opacity="0.9" />
                              <path d="M 60 170 C 80 145 105 160 105 210" stroke="#1F211D" strokeWidth="1.5" fill="none" />
                              <path d="M 150 170 C 130 145 105 160 105 210" stroke="#1F211D" strokeWidth="1.5" fill="none" />
                              <circle cx="105" cy="225" r="4" fill="#1F211D" />
                              <text x="40" y="265" fontFamily="serif" fontSize="9" fill="#1F211D" letterSpacing="0.1em">
                                SAWAH
                              </text>
                              <text x="125" y="265" fontFamily="monospace" fontSize="6" fill="#77766C" letterSpacing="0.16em">
                                STUDIO WHITE
                              </text>
                            </svg>
                          )}

                          {/* Signature Artwork 4: a4-black-landscape */}
                          {(item.slug === 'a4-black-landscape' || item.id === 'a4-black-landscape') && (
                            <svg
                              viewBox="0 0 297 210"
                              className="w-full h-full object-cover select-none"
                              aria-label="Architectural minimal landscape composition in black frame"
                            >
                              <rect width="297" height="210" fill="#F4F0E8" />
                              <rect x="35" y="45" width="90" height="110" fill="#E8E2D5" />
                              <circle cx="195" cy="90" r="38" fill="#F15B3B" opacity="0.95" />
                              <line x1="35" y1="155" x2="260" y2="155" stroke="#1F211D" strokeWidth="1.5" />
                              <line x1="125" y1="45" x2="125" y2="155" stroke="#1F211D" strokeWidth="1" />
                              <rect x="155" y="115" width="80" height="40" fill="#1F211D" />
                              <text x="35" y="180" fontFamily="serif" fontSize="9" fill="#1F211D" letterSpacing="0.1em">
                                SAWAH
                              </text>
                              <text x="195" y="180" fontFamily="monospace" fontSize="6" fill="#77766C" letterSpacing="0.16em">
                                MATTE BLACK · 297 × 210 MM
                              </text>
                            </svg>
                          )}

                          {/* Fallback image or custom product image */}
                          {item.imagePath &&
                            !['a4-black-portrait', 'a4-white-landscape', 'a4-white-portrait', 'a4-black-landscape'].includes(item.slug) && (
                              <img
                                src={item.imagePath}
                                alt={item.name}
                                className="w-full h-full object-cover select-none"
                              />
                            )}

                          {/* Generic tasteful geometric composition if no specific SVG matched */}
                          {!item.imagePath &&
                            !['a4-black-portrait', 'a4-white-landscape', 'a4-white-portrait', 'a4-black-landscape'].includes(item.slug) && (
                              <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                                <div className="w-12 h-12 rounded-full bg-[#F15B3B]/10 border border-[#F15B3B] mb-2 flex items-center justify-center">
                                  <div className="w-4 h-4 bg-[#1F211D]" />
                                </div>
                                <span className="text-[10px] font-mono tracking-wider text-[#77766C] uppercase">
                                  {item.name}
                                </span>
                              </div>
                            )}

                          {/* Optical Acrylic Crystal Glazing Sheen */}
                          <div
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              background:
                                'linear-gradient(130deg, rgba(255,255,255,0.30) 0%, rgba(255,255,255,0.06) 26%, transparent 48%)',
                            }}
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    </div>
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
            className="relative h-[320px] sm:h-[370px] w-full flex flex-col items-center justify-center text-center p-4 sm:p-6"
            data-testid="showcase-frames-empty-state"
          >
            {/* Minimal Double-Frame Outline matching SAWAH design constitution */}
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
