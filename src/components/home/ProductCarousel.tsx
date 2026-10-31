import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Product } from '../../types';
import { ProductCard } from '../product/ProductCard';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import { Link } from '../../context/RouterContext';

interface ProductCarouselProps {
  products: Product[];
  title?: string;
  subtitle?: string;
}

export const ProductCarousel: React.FC<ProductCarouselProps> = ({
  products,
  title = 'Find your frame.',
  subtitle = 'Handmade A4 frames in black and white. Portrait and landscape orientations with shatterproof optical acrylic glazing.',
}) => {
  if (!products || products.length === 0) {
    return null;
  }

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);

  const checkScrollState = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollPrev(scrollLeft > 8);
    setCanScrollNext(scrollLeft < scrollWidth - clientWidth - 8);

    // Compute approximate active card index
    const cardWidth = el.firstElementChild?.clientWidth || 320;
    const gap = 24; // gap-6
    const index = Math.round(scrollLeft / (cardWidth + gap));
    setActiveIndex(Math.min(Math.max(0, index), products.length - 1));
  }, [products.length]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    checkScrollState();
    el.addEventListener('scroll', checkScrollState, { passive: true });
    window.addEventListener('resize', checkScrollState);

    return () => {
      el.removeEventListener('scroll', checkScrollState);
      window.removeEventListener('resize', checkScrollState);
    };
  }, [checkScrollState]);

  const scrollByCard = (direction: 'prev' | 'next') => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const cardWidth = el.firstElementChild?.clientWidth || 320;
    const scrollAmount = (cardWidth + 24) * (direction === 'next' ? 1 : -1);

    el.scrollBy({
      left: scrollAmount,
      behavior: 'smooth',
    });
  };

  const scrollToIndex = (index: number) => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const cardWidth = el.firstElementChild?.clientWidth || 320;
    el.scrollTo({
      left: index * (cardWidth + 24),
      behavior: 'smooth',
    });
  };

  return (
    <section className="w-full overflow-hidden" aria-label="Product Carousel">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        {/* Carousel Header with Navigation Controls */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 pb-4 border-b border-[#DED8CC] gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C] mb-1">
              <span className="w-1.5 h-1.5 bg-[#F15B3B]" />
              <span>THE A4 COLLECTION</span>
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[#1F211D] tracking-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-[#77766C] mt-1.5 max-w-xl">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 self-start sm:self-end">
            <Link
              href="/shop"
              className="text-xs font-semibold tracking-wider uppercase text-[#1F211D] hover:text-[#F15B3B] inline-flex items-center gap-1 transition-colors mr-2 hidden md:inline-flex"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            {/* Prev / Next Desktop & Touch Controls */}
            <div className="flex items-center gap-1.5 bg-[#FAF8F5] border border-[#DED8CC] p-1 rounded-[2px]">
              <button
                type="button"
                onClick={() => scrollByCard('prev')}
                disabled={!canScrollPrev}
                aria-label="Previous product"
                className="w-8 h-8 flex items-center justify-center text-[#1F211D] hover:bg-[#F4F0E8] disabled:opacity-25 disabled:cursor-not-allowed transition-colors rounded-[1px] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4 stroke-[1.75]" />
              </button>
              <div className="w-[1px] h-4 bg-[#DED8CC]" />
              <button
                type="button"
                onClick={() => scrollByCard('next')}
                disabled={!canScrollNext}
                aria-label="Next product"
                className="w-8 h-8 flex items-center justify-center text-[#1F211D] hover:bg-[#F4F0E8] disabled:opacity-25 disabled:cursor-not-allowed transition-colors rounded-[1px] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4 stroke-[1.75]" />
              </button>
            </div>
          </div>
        </div>

        {/* Carousel Track: Horizontal Rail with Natural Swiping and Snapping */}
        <div
          ref={scrollContainerRef}
          className="flex gap-6 overflow-x-auto scroll-smooth snap-x snap-mandatory scrollbar-none pb-4 -mx-5 px-5 sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12 focus:outline-hidden"
          tabIndex={0}
          aria-label="Frame products rail"
        >
          {products.map((product, idx) => (
            <div
              key={product.id}
              className="shrink-0 w-[270px] sm:w-[320px] lg:w-[340px] snap-start"
            >
              <ProductCard product={product} priority={idx < 2} />
            </div>
          ))}

          {/* Quick Custom Studio Card at the end of the rail */}
          <div className="shrink-0 w-[270px] sm:w-[320px] lg:w-[340px] snap-start">
            <div className="flex flex-col h-full bg-[#1F211D] text-[#F4F0E8] border border-[#1F211D] rounded-[2px] overflow-hidden p-6 sm:p-7 justify-between">
              <div>
                <span className="text-[10px] font-mono tracking-[0.16em] uppercase text-[#F15B3B] block">
                  CUSTOM STUDIO
                </span>
                <h3 className="font-serif text-2xl font-normal text-white mt-2 leading-snug">
                  Frame your own photograph.
                </h3>
                <p className="text-xs text-[#DED8CC] mt-3 leading-relaxed">
                  Upload any photo from your phone or camera. We print your photo, hand-mount with shatterproof acrylic, and deliver ready to hang.
                </p>
              </div>

              <div className="pt-6 border-t border-[#3A3F33] flex items-center justify-between">
                <span className="text-xs font-mono text-[#DED8CC]">
                  From ৳499
                </span>
                <Link
                  href="/custom-frame"
                  className="px-4 py-2 bg-[#F15B3B] text-white text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#E04F30] transition-colors inline-flex items-center gap-1.5"
                >
                  <span>Build</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Position Indicator Dots */}
        <div className="mt-4 flex items-center justify-center gap-2">
          {products.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => scrollToIndex(idx)}
              aria-label={`Go to product ${idx + 1}`}
              className={`h-1.5 transition-all duration-200 rounded-full cursor-pointer ${
                activeIndex === idx
                  ? 'w-6 bg-[#1F211D]'
                  : 'w-2 bg-[#DED8CC] hover:bg-[#77766C]'
              }`}
            />
          ))}
          <button
            type="button"
            onClick={() => scrollToIndex(products.length)}
            aria-label="Go to Custom Frame card"
            className={`h-1.5 transition-all duration-200 rounded-full cursor-pointer ${
              activeIndex === products.length
                ? 'w-6 bg-[#F15B3B]'
                : 'w-2 bg-[#DED8CC] hover:bg-[#77766C]'
            }`}
          />
        </div>
      </div>
    </section>
  );
};
