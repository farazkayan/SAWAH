import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { Product } from '../../types';
import { getProductMediaUrl } from '../../utils/media';

interface CollectionFrameCarouselProps {
  products: Product[];
  collectionTitle: string;
  className?: string;
  priority?: boolean;
}

/**
 * Fallback abstract geometric artwork for a frame item while its photograph is loading.
 */
function FrameArtworkFallback({ orientation }: { orientation: 'portrait' | 'landscape' }) {
  const isLandscape = orientation === 'landscape';

  if (isLandscape) {
    return (
      <svg viewBox="0 0 297 210" className="w-full h-full object-cover select-none pointer-events-none" aria-hidden="true">
        <rect width="297" height="210" fill="#FAF8F5" />
        <circle cx="210" cy="75" r="32" fill="#F15B3B" opacity="0.9" />
        <line x1="28" y1="168" x2="270" y2="168" stroke="#DED8CC" strokeWidth="1" />
        <rect x="48" y="98" width="54" height="42" fill="#1F211D" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 210 297" className="w-full h-full object-cover select-none pointer-events-none" aria-hidden="true">
      <rect width="210" height="297" fill="#FAF8F5" />
      <circle cx="105" cy="98" r="36" fill="#F15B3B" opacity="0.9" />
      <path d="M 52 230 L 52 152 A 53 53 0 0 1 158 152 L 158 230 Z" fill="#1F211D" />
      <line x1="24" y1="230" x2="186" y2="230" stroke="#DED8CC" strokeWidth="1" />
    </svg>
  );
}

/**
 * Individual Frame Card inside the collection preview carousel.
 * Renders the authentic handcrafted Sawah A4 frame profile (Matte Black or Studio White)
 * around the product's primary cover photograph with true-to-life proportions.
 */
function CarouselFrameItem({
  product,
  priority = false,
}: {
  product: Product;
  priority?: boolean;
}) {
  const resolvedUrl = getProductMediaUrl(product.imagePath);
  const localFallback = product.imagePath?.startsWith('/') ? product.imagePath : `/${product.imagePath}`;
  const [displaySrc, setDisplaySrc] = useState(resolvedUrl || localFallback);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const isLandscape = product.orientation === 'landscape';
  const isBlack = product.finish !== 'white';

  const handleImageError = () => {
    if (localFallback && displaySrc !== localFallback) {
      setDisplaySrc(localFallback);
    } else {
      setFailed(true);
    }
  };

  return (
    <div
      className="shrink-0 h-full flex items-center justify-center select-none py-1.5"
      data-testid={`carousel-frame-${product.id}`}
    >
      {/* Physical Frame Object with Authentic Handcrafted Proportion */}
      <div
        className={`relative ${
          isLandscape
            ? 'h-[74%] sm:h-[78%] max-h-[220px] aspect-[297/210]'
            : 'h-[82%] sm:h-[86%] max-h-[250px] aspect-[210/297]'
        } rounded-[1px] transition-transform duration-200 hover:scale-[1.02]`}
        style={{
          boxShadow: isBlack
            ? '0 4px 12px -2px rgba(20,20,18,0.28), 0 2px 4px -1px rgba(20,20,18,0.14)'
            : '0 4px 12px -2px rgba(100,95,85,0.2), 0 2px 4px -1px rgba(100,95,85,0.1)',
          transform: 'translateZ(0)',
          backfaceVisibility: 'hidden',
          contain: 'paint',
        }}
      >
        {/* Solid Moulding Structure */}
        <div
          className={`absolute inset-0 rounded-[1px] border-[5px] sm:border-[6px] md:border-[7px] ${
            isBlack ? 'bg-[#191A18] border-[#191A18]' : 'bg-[#FAF8F5] border-[#FAF8F5]'
          }`}
          style={{
            outline: isBlack ? '1px solid rgba(0,0,0,0.85)' : '1px solid #E2DCD2',
          }}
        >
          {/* Inner Rabbet Opening */}
          <div
            className="relative w-full h-full overflow-hidden bg-[#FAF8F5] flex items-center justify-center rounded-[0.5px]"
            style={{
              boxShadow: isBlack
                ? 'inset 0 1px 2px rgba(0,0,0,0.25), inset 0 0 0 1px rgba(0,0,0,0.25)'
                : 'inset 0 1px 1.5px rgba(0,0,0,0.05), inset 0 0 0 1px #E8E3DA',
            }}
          >
            {/* Real Product Photograph */}
            {displaySrc && !failed && (
              <img
                src={displaySrc}
                srcSet={`${displaySrc} 1x, ${displaySrc} 2x`}
                alt={`${product.name} — Contemporary A4 Picture Frame in Dhaka`}
                referrerPolicy="no-referrer"
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                onLoad={() => setLoaded(true)}
                onError={handleImageError}
                className={`absolute inset-0 w-full h-full object-cover pointer-events-none transition-opacity duration-300 z-10 ${
                  loaded ? 'opacity-100' : 'opacity-0'
                }`}
                style={{
                  imageRendering: 'auto',
                }}
              />
            )}

            {/* Fallback Artwork if loading or failed */}
            {(!displaySrc || failed || !loaded) && (
              <FrameArtworkFallback orientation={product.orientation} />
            )}

            {/* Subtle Glazing Sheen */}
            <div
              className="absolute inset-0 pointer-events-none z-20"
              style={{
                background:
                  'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.01) 25%, transparent 50%)',
              }}
              aria-hidden="true"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Continuously moving, touch-draggable horizontal carousel for collection previews.
 */
export const CollectionFrameCarousel: React.FC<CollectionFrameCarouselProps> = ({
  products,
  collectionTitle,
  className = '',
  priority = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const singleSetRef = useRef<HTMLDivElement>(null);

  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isWindowScrolling, setIsWindowScrolling] = useState(false);
  const scrollTimeoutRef = useRef<number | null>(null);

  // Position state (tracked via ref for 60fps rAF animation without React rerenders)
  const offsetRef = useRef(0);
  const singleSetWidthRef = useRef(0);
  const lastTimeRef = useRef<number | null>(null);
  const dragStartXRef = useRef(0);
  const dragStartOffsetRef = useRef(0);
  const resumeTimeoutRef = useRef<number | null>(null);

  // Reduced motion media query listener
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);

    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // IntersectionObserver: Only run rAF animation loop when card is actually visible
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.05, rootMargin: '60px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Window scroll listener: Pause auto-scroll during touch/scroll gestures to guarantee smooth 60fps page scrolling
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleScroll = () => {
      setIsWindowScrolling(true);
      if (scrollTimeoutRef.current !== null) {
        window.clearTimeout(scrollTimeoutRef.current);
      }
      scrollTimeoutRef.current = window.setTimeout(() => {
        setIsWindowScrolling(false);
        scrollTimeoutRef.current = null;
      }, 150);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (scrollTimeoutRef.current !== null) {
        window.clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  // Filter to active published products with an image
  const eligibleProducts = useMemo(() => {
    return products.filter((p) => Boolean(p.imagePath));
  }, [products]);

  // Multiple items create seamless looping sets
  const duplicateCount = eligibleProducts.length >= 2 ? 3 : 1;
  const duplicatedList = useMemo(() => {
    if (eligibleProducts.length === 0) return [];
    if (eligibleProducts.length === 1) return eligibleProducts;
    const list: { product: Product; key: string }[] = [];
    for (let set = 0; set < duplicateCount; set++) {
      eligibleProducts.forEach((p, idx) => {
        list.push({ product: p, key: `${p.id}-set${set}-${idx}` });
      });
    }
    return list;
  }, [eligibleProducts, duplicateCount]);

  // Measure single set width
  const updateMetrics = useCallback(() => {
    if (singleSetRef.current) {
      const width = singleSetRef.current.offsetWidth;
      if (width > 0) {
        singleSetWidthRef.current = width;
      }
    }
  }, []);

  useEffect(() => {
    updateMetrics();
    window.addEventListener('resize', updateMetrics);
    return () => window.removeEventListener('resize', updateMetrics);
  }, [updateMetrics, duplicatedList]);

  // Continuous moderate auto-scroll loop (~34px / second)
  useEffect(() => {
    if (eligibleProducts.length < 2 || prefersReducedMotion || !isVisible) {
      return;
    }

    let animationFrameId: number;
    const speed = 34; // pixels per second (moderate, noticeable, elegant)

    const tick = (time: number) => {
      if (lastTimeRef.current !== null) {
        const delta = (time - lastTimeRef.current) / 1000;

        if (!isHovered && !isDragging && !isWindowScrolling && singleSetWidthRef.current > 0) {
          offsetRef.current += speed * delta;
          if (offsetRef.current >= singleSetWidthRef.current) {
            offsetRef.current = offsetRef.current % singleSetWidthRef.current;
          }

          if (trackRef.current) {
            trackRef.current.style.transform = `translate3d(-${offsetRef.current}px, 0, 0)`;
          }
        }
      }

      lastTimeRef.current = time;
      animationFrameId = requestAnimationFrame(tick);
    };

    animationFrameId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animationFrameId);
      lastTimeRef.current = null;
    };
  }, [eligibleProducts.length, isHovered, isDragging, prefersReducedMotion, isVisible, isWindowScrolling]);

  // Pointer drag gestures (supports touchscreen swipe and mouse drag)
  const handlePointerDown = (e: React.PointerEvent) => {
    if (eligibleProducts.length < 2) return;

    if (resumeTimeoutRef.current) {
      window.clearTimeout(resumeTimeoutRef.current);
      resumeTimeoutRef.current = null;
    }

    setIsDragging(true);
    dragStartXRef.current = e.clientX;
    dragStartOffsetRef.current = offsetRef.current;

    if (containerRef.current) {
      try {
        containerRef.current.setPointerCapture(e.pointerId);
      } catch {
        // Pointer capture fallback
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || eligibleProducts.length < 2) return;

    const dx = e.clientX - dragStartXRef.current;
    let newOffset = dragStartOffsetRef.current - dx;

    const setWidth = singleSetWidthRef.current;
    if (setWidth > 0) {
      while (newOffset < 0) newOffset += setWidth;
      newOffset = newOffset % setWidth;
    }

    offsetRef.current = newOffset;
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(-${newOffset}px, 0, 0)`;
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent) => {
    if (!isDragging) return;
    setIsDragging(false);

    if (containerRef.current) {
      try {
        containerRef.current.releasePointerCapture(e.pointerId);
      } catch {
        // Pointer capture fallback
      }
    }

    // Give a brief 1.2s pause after user drag before resuming auto-scroll
    resumeTimeoutRef.current = window.setTimeout(() => {
      resumeTimeoutRef.current = null;
    }, 1200);
  };

  // If only 1 product, render a single centered, beautifully proportioned frame
  if (eligibleProducts.length === 1) {
    return (
      <div
        className={`relative w-full h-full bg-[#EFE9DF] overflow-hidden flex items-center justify-center p-3 select-none ${className}`}
        data-testid="collection-single-frame-preview"
      >
        <div className="absolute inset-1.5 border border-[#DED8CC]/50 pointer-events-none" />
        <CarouselFrameItem product={eligibleProducts[0]} priority={priority} />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full bg-[#EFE9DF] overflow-hidden select-none flex items-center ${className}`}
      style={{
        // Critical: touch-action pan-y ensures horizontal gestures belong to carousel,
        // while vertical page scrolling remains completely unaffected and butter-smooth on mobile!
        touchAction: 'pan-y',
        cursor: isDragging ? 'grabbing' : 'grab',
        contain: 'paint layout',
        transform: 'translateZ(0)',
        backfaceVisibility: 'hidden',
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      role="region"
      aria-label={`${collectionTitle} frame preview carousel. Swipe or drag to browse frames.`}
      data-testid="collection-preview-carousel"
    >
      {/* Architectural subtle perimeter line */}
      <div className="absolute inset-1.5 border border-[#DED8CC]/50 pointer-events-none z-10" />

      {/* Gentle left/right edge fade for curated gallery vignette */}
      <div className="absolute left-0 inset-y-0 w-6 sm:w-10 bg-gradient-to-r from-[#EFE9DF] to-transparent pointer-events-none z-20" />
      <div className="absolute right-0 inset-y-0 w-6 sm:w-10 bg-gradient-to-l from-[#EFE9DF] to-transparent pointer-events-none z-20" />

      {/* Continuous Translation Track */}
      <div
        ref={trackRef}
        className="flex items-center h-full gap-3.5 sm:gap-4.5 px-3"
        style={{
          transform: 'translate3d(0, 0, 0)',
          willChange: 'transform',
          backfaceVisibility: 'hidden',
        }}
      >
        {/* Set 1 (measured to calculate seamless modulo wrap-around) */}
        <div ref={singleSetRef} className="flex items-center h-full gap-3.5 sm:gap-4.5 shrink-0">
          {eligibleProducts.map((p, idx) => (
            <CarouselFrameItem key={`set0-${p.id}`} product={p} priority={priority && idx === 0} />
          ))}
        </div>

        {/* Set 2 & Set 3 for seamless loop */}
        {duplicateCount > 1 && (
          <>
            <div className="flex items-center h-full gap-3.5 sm:gap-4.5 shrink-0" aria-hidden="true">
              {eligibleProducts.map((p) => (
                <CarouselFrameItem key={`set1-${p.id}`} product={p} />
              ))}
            </div>
            <div className="flex items-center h-full gap-3.5 sm:gap-4.5 shrink-0" aria-hidden="true">
              {eligibleProducts.map((p) => (
                <CarouselFrameItem key={`set2-${p.id}`} product={p} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
