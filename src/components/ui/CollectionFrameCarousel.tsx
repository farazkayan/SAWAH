import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Product } from '../../types';
import { getProductMediaUrl } from '../../utils/media';

interface CollectionFrameCarouselProps {
  products: Product[];
  collectionTitle: string;
  className?: string;
  priority?: boolean;
  autoPlayInterval?: number;
}

/**
 * Fallback abstract geometric artwork for a frame item ONLY if photograph fails to load.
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
 * Individual Handcrafted Frame Card inside the collection preview slideshow.
 * Displays a single framed artwork in full view (A4 proportion, authentic moulding, deep shadow).
 * Renders photograph directly without artificial opacity hiding or false placeholder triggers.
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
  const initialSrc = resolvedUrl || localFallback;

  const [displaySrc, setDisplaySrc] = useState(initialSrc);
  const [failed, setFailed] = useState(false);

  // Synchronize displaySrc whenever product changes
  useEffect(() => {
    const src = resolvedUrl || localFallback;
    setDisplaySrc(src);
    setFailed(false);
  }, [product.id, product.imagePath, resolvedUrl, localFallback]);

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
      className="w-full h-full flex items-center justify-center select-none p-4 sm:p-5"
      data-testid={`carousel-frame-${product.id}`}
    >
      {/* Physical Frame Object with Authentic Handcrafted Proportion & Realistic Shadow */}
      <div
        className={`relative ${
          isLandscape
            ? 'w-[88%] sm:w-[90%] aspect-[297/210] max-h-[240px]'
            : 'h-[84%] sm:h-[88%] aspect-[210/297] max-h-[290px]'
        } rounded-[1px] transition-transform duration-300 hover:scale-[1.015]`}
        style={{
          boxShadow: isBlack
            ? '0 16px 32px -6px rgba(20,20,18,0.28), 0 6px 14px -2px rgba(20,20,18,0.16)'
            : '0 16px 32px -6px rgba(100,95,85,0.22), 0 6px 14px -2px rgba(100,95,85,0.12)',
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
            {/* Real Product Photograph - Rendered directly, never falsely replaced by placeholder */}
            {displaySrc && !failed ? (
              <img
                src={displaySrc}
                srcSet={`${displaySrc} 1x, ${displaySrc} 2x`}
                alt={`${product.name} — Contemporary A4 Picture Frame in Dhaka`}
                referrerPolicy="no-referrer"
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                onError={handleImageError}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none z-10"
                style={{
                  imageRendering: 'auto',
                }}
              />
            ) : (
              /* Fallback Artwork only if no src or image loading permanently failed */
              <FrameArtworkFallback orientation={product.orientation} />
            )}

            {/* Subtle Glazing Sheen */}
            <div
              className="absolute inset-0 pointer-events-none z-20"
              style={{
                background:
                  'linear-gradient(135deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.01) 25%, transparent 50%)',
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
 * Discrete auto-slideshow displaying EXACTLY ONE framed artwork at a time in full view,
 * holding for a few seconds and then changing to the next artwork with a slide animation.
 * Features:
 * - Desktop (PC): Left and right arrow buttons to browse through images.
 * - Mobile: Fluid touch swipe gesture (swipe left for next, swipe right for previous).
 * - Stably mounted DOM nodes to prevent image flashing or placeholder fallbacks.
 */
export const CollectionFrameCarousel: React.FC<CollectionFrameCarouselProps> = ({
  products,
  collectionTitle,
  className = '',
  priority = false,
  autoPlayInterval = 3500,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [transitioning, setTransitioning] = useState<{
    fromIndex: number;
    toIndex: number;
    direction: 1 | -1;
    phase: 'prepare' | 'animating';
  } | null>(null);

  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  // Filter to active published products with an image
  const eligibleProducts = useMemo(() => {
    return products.filter((p) => Boolean(p.imagePath));
  }, [products]);

  const count = eligibleProducts.length;

  // Preload collection images so transitions render immediately without delay
  useEffect(() => {
    if (typeof window === 'undefined' || eligibleProducts.length <= 1) return;
    eligibleProducts.forEach((p) => {
      const url = getProductMediaUrl(p.imagePath);
      if (url) {
        const img = new Image();
        img.src = url;
      }
    });
  }, [eligibleProducts]);

  // Gestures and timers refs
  const dragStartXRef = useRef(0);
  const dragDeltaXRef = useRef(0);
  const hasDraggedRef = useRef(false);
  const autoPlayTimerRef = useRef<number | null>(null);
  const animFrameIdRef = useRef<number | null>(null);
  const transitionTimerRef = useRef<number | null>(null);

  // Touch gesture tracking for mobile swipe
  const touchStartXRef = useRef(0);
  const touchStartYRef = useRef(0);
  const touchDeltaXRef = useRef(0);
  const isTouchSwipingRef = useRef(false);

  // Reduced motion media query listener
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);

    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // IntersectionObserver: Only run auto-play when card is in viewport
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
      { threshold: 0.1, rootMargin: '40px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Complete slide transition and lock in target index as active slide
  const completeTransition = useCallback((targetIndex: number) => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    setCurrentIndex(targetIndex);
    setTransitioning(null);
    setDragOffset(0);
  }, []);

  // Initiate slide transition to target index
  const goToSlide = useCallback(
    (targetIndex: number, dir: 1 | -1) => {
      if (count <= 1 || transitioning !== null) return;

      const boundedTarget = (targetIndex + count) % count;
      if (boundedTarget === currentIndex) return;

      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }

      // Step 1: Prepare target slide offscreen
      setTransitioning({
        fromIndex: currentIndex,
        toIndex: boundedTarget,
        direction: dir,
        phase: 'prepare',
      });

      // Step 2: On next frame, animate both slides
      if (animFrameIdRef.current !== null) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
      animFrameIdRef.current = requestAnimationFrame(() => {
        animFrameIdRef.current = requestAnimationFrame(() => {
          setTransitioning({
            fromIndex: currentIndex,
            toIndex: boundedTarget,
            direction: dir,
            phase: 'animating',
          });
        });
      });

      // Step 3: Complete transition after animation duration
      transitionTimerRef.current = window.setTimeout(() => {
        completeTransition(boundedTarget);
      }, 510);
    },
    [count, transitioning, currentIndex, completeTransition]
  );

  // Auto-advance slideshow timer
  useEffect(() => {
    if (autoPlayTimerRef.current !== null) {
      window.clearInterval(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }

    if (
      count <= 1 ||
      isHovered ||
      isDragging ||
      !isVisible ||
      prefersReducedMotion ||
      transitioning !== null
    ) {
      return;
    }

    autoPlayTimerRef.current = window.setInterval(() => {
      goToSlide((currentIndex + 1) % count, 1);
    }, autoPlayInterval);

    return () => {
      if (autoPlayTimerRef.current !== null) {
        window.clearInterval(autoPlayTimerRef.current);
        autoPlayTimerRef.current = null;
      }
    };
  }, [count, isHovered, isDragging, isVisible, prefersReducedMotion, transitioning, currentIndex, autoPlayInterval, goToSlide]);

  // Clean up animation frame and timeout on unmount
  useEffect(() => {
    return () => {
      if (animFrameIdRef.current !== null) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      if (autoPlayTimerRef.current !== null) {
        window.clearInterval(autoPlayTimerRef.current);
      }
    };
  }, []);

  // Pointer drag gestures (mouse + fallback touch)
  const handlePointerDown = (e: React.PointerEvent) => {
    if (count <= 1 || transitioning !== null) return;

    if (autoPlayTimerRef.current !== null) {
      window.clearInterval(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }

    setIsDragging(true);
    dragStartXRef.current = e.clientX;
    dragDeltaXRef.current = 0;
    hasDraggedRef.current = false;
    setDragOffset(0);

    if (containerRef.current) {
      try {
        containerRef.current.setPointerCapture(e.pointerId);
      } catch {
        // Fallback
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || count <= 1 || transitioning !== null) return;

    const dx = e.clientX - dragStartXRef.current;
    dragDeltaXRef.current = dx;

    if (Math.abs(dx) > 5) {
      hasDraggedRef.current = true;
    }

    if (animFrameIdRef.current !== null) {
      cancelAnimationFrame(animFrameIdRef.current);
    }
    animFrameIdRef.current = requestAnimationFrame(() => {
      setDragOffset(dx);
    });
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent) => {
    if (!isDragging) return;
    setIsDragging(false);

    if (animFrameIdRef.current !== null) {
      cancelAnimationFrame(animFrameIdRef.current);
      animFrameIdRef.current = null;
    }

    if (containerRef.current) {
      try {
        containerRef.current.releasePointerCapture(e.pointerId);
      } catch {
        // Fallback
      }
    }

    const dx = dragDeltaXRef.current;
    const threshold = 28; // Responsive threshold for triggering slide

    if (dx < -threshold) {
      // Swiped left -> advance forward to next
      setDragOffset(0);
      goToSlide((currentIndex + 1) % count, 1);
    } else if (dx > threshold) {
      // Swiped right -> go backward to prev
      setDragOffset(0);
      goToSlide((currentIndex - 1 + count) % count, -1);
    } else {
      // Snap back
      setDragOffset(0);
    }
  };

  // Dedicated Mobile Touch Gestures for silky smooth left/right swipe
  const handleTouchStart = (e: React.TouchEvent) => {
    if (count <= 1 || transitioning !== null) return;
    const touch = e.touches[0];
    touchStartXRef.current = touch.clientX;
    touchStartYRef.current = touch.clientY;
    touchDeltaXRef.current = 0;
    isTouchSwipingRef.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (count <= 1 || transitioning !== null) return;
    const touch = e.touches[0];
    const dx = touch.clientX - touchStartXRef.current;
    const dy = touch.clientY - touchStartYRef.current;
    touchDeltaXRef.current = dx;

    // Detect intentional horizontal swipe vs vertical page scroll
    if (!isTouchSwipingRef.current && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      isTouchSwipingRef.current = true;
      hasDraggedRef.current = true;
      setIsDragging(true);
    }

    if (isTouchSwipingRef.current) {
      if (animFrameIdRef.current !== null) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
      animFrameIdRef.current = requestAnimationFrame(() => {
        setDragOffset(dx);
      });
    }
  };

  const handleTouchEnd = () => {
    if (!isTouchSwipingRef.current) return;
    isTouchSwipingRef.current = false;
    setIsDragging(false);

    if (animFrameIdRef.current !== null) {
      cancelAnimationFrame(animFrameIdRef.current);
      animFrameIdRef.current = null;
    }

    const dx = touchDeltaXRef.current;
    const threshold = 28;

    if (dx < -threshold) {
      // Swiped left on mobile -> view next image
      setDragOffset(0);
      goToSlide((currentIndex + 1) % count, 1);
    } else if (dx > threshold) {
      // Swiped right on mobile -> view previous image
      setDragOffset(0);
      goToSlide((currentIndex - 1 + count) % count, -1);
    } else {
      // Snap back
      setDragOffset(0);
    }
  };

  // Prevent parent link navigation if the pointer or touch gesture was a swipe
  const handleClickCapture = (e: React.MouseEvent) => {
    if (hasDraggedRef.current) {
      e.preventDefault();
      e.stopPropagation();
      hasDraggedRef.current = false;
    }
  };

  // Desktop manual navigation handlers
  const handlePrevClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.blur();
    goToSlide((currentIndex - 1 + count) % count, -1);
  };

  const handleNextClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.blur();
    goToSlide((currentIndex + 1) % count, 1);
  };

  // If only 1 product, render a single centered, beautifully proportioned frame
  if (eligibleProducts.length === 1) {
    return (
      <div
        className={`relative w-full h-full bg-[#EFE9DF] overflow-hidden flex items-center justify-center p-3 select-none ${className}`}
        data-testid="collection-single-frame-preview"
      >
        <div className="absolute inset-1.5 border border-[#DED8CC]/50 pointer-events-none" />
        <CarouselFrameItem
          key={`single-${eligibleProducts[0].id}`}
          product={eligibleProducts[0]}
          priority={priority}
        />
      </div>
    );
  }

  // Active indicator dot calculation
  const activeDotIndex = transitioning !== null ? transitioning.toIndex : currentIndex;

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full bg-[#EFE9DF] overflow-hidden select-none flex items-center justify-center group ${className}`}
      style={{
        // Critical: touch-action pan-y ensures horizontal swipe belongs to slideshow,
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
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onClickCapture={handleClickCapture}
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      role="region"
      aria-label={`${collectionTitle} frame preview slideshow. Swipe on mobile or use arrow buttons to browse.`}
      data-testid="collection-preview-carousel"
    >
      {/* Architectural subtle perimeter line */}
      <div className="absolute inset-1.5 border border-[#DED8CC]/50 pointer-events-none z-10" />

      {/* ALL FRAMES PERSIST IN DOM STABLY - NO UNMOUNTING OR FLASHES */}
      {eligibleProducts.map((p, idx) => {
        const isCurrent = idx === currentIndex;
        const isFrom = transitioning !== null && idx === transitioning.fromIndex;
        const isTo = transitioning !== null && idx === transitioning.toIndex;
        const isNext = idx === (currentIndex + 1) % count;
        const isPrev = idx === (currentIndex - 1 + count) % count;

        let transform = 'translate3d(100%, 0, 0)';
        let transition = 'none';
        let visibility: 'visible' | 'hidden' = 'hidden';
        let zIndex = 0;

        if (transitioning !== null) {
          const isAnimating = transitioning.phase === 'animating';
          const dir = transitioning.direction;

          if (isFrom) {
            transform = isAnimating
              ? `translate3d(${dir === 1 ? '-100%' : '100%'}, 0, 0)`
              : 'translate3d(0%, 0, 0)';
            transition = isAnimating ? 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
            visibility = 'visible';
            zIndex = 10;
          } else if (isTo) {
            transform = isAnimating
              ? 'translate3d(0%, 0, 0)'
              : `translate3d(${dir === 1 ? '100%' : '-100%'}, 0, 0)`;
            transition = isAnimating ? 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none';
            visibility = 'visible';
            zIndex = 20;
          }
        } else if (isDragging && dragOffset !== 0) {
          if (isCurrent) {
            transform = `translate3d(${dragOffset}px, 0, 0)`;
            visibility = 'visible';
            zIndex = 10;
          } else if (dragOffset < 0 && isNext) {
            transform = `translate3d(calc(100% + ${dragOffset}px), 0, 0)`;
            visibility = 'visible';
            zIndex = 20;
          } else if (dragOffset > 0 && isPrev) {
            transform = `translate3d(calc(-100% + ${dragOffset}px), 0, 0)`;
            visibility = 'visible';
            zIndex = 20;
          }
        } else {
          // Resting state
          if (isCurrent) {
            transform = 'translate3d(0%, 0, 0)';
            visibility = 'visible';
            zIndex = 10;
          }
        }

        return (
          <div
            key={p.id}
            className="absolute inset-0 w-full h-full flex items-center justify-center"
            style={{
              transform,
              transition,
              visibility,
              zIndex,
              willChange: visibility === 'visible' ? 'transform' : 'auto',
              backfaceVisibility: 'hidden',
            }}
          >
            <CarouselFrameItem
              product={p}
              priority={priority && idx === 0}
            />
          </div>
        );
      })}

      {/* Desktop (PC): Left & Right Arrow Buttons */}
      {count > 1 && (
        <>
          <button
            type="button"
            onClick={handlePrevClick}
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden md:flex absolute left-2.5 top-1/2 -translate-y-1/2 z-30 w-8 h-8 rounded-full bg-[#FAF8F5]/90 hover:bg-white border border-[#DED8CC] hover:border-[#1F211D] text-[#1F211D] hover:text-[#F15B3B] shadow-xs items-center justify-center transition-all duration-200 cursor-pointer opacity-0 group-hover:opacity-100 focus:outline-none focus-visible:opacity-100 active:scale-95"
            aria-label={`Previous ${collectionTitle} artwork`}
            data-testid="carousel-prev-button"
          >
            <ChevronLeft className="w-4 h-4 -translate-x-[0.5px]" />
          </button>

          <button
            type="button"
            onClick={handleNextClick}
            onPointerDown={(e) => e.stopPropagation()}
            className="hidden md:flex absolute right-2.5 top-1/2 -translate-y-1/2 z-30 w-8 h-8 rounded-full bg-[#FAF8F5]/90 hover:bg-white border border-[#DED8CC] hover:border-[#1F211D] text-[#1F211D] hover:text-[#F15B3B] shadow-xs items-center justify-center transition-all duration-200 cursor-pointer opacity-0 group-hover:opacity-100 focus:outline-none focus-visible:opacity-100 active:scale-95"
            aria-label={`Next ${collectionTitle} artwork`}
            data-testid="carousel-next-button"
          >
            <ChevronRight className="w-4 h-4 translate-x-[0.5px]" />
          </button>
        </>
      )}

      {/* Architectural Minimalist Pagination Dashes */}
      {count > 1 && (
        <div
          className="absolute bottom-2.5 inset-x-0 flex items-center justify-center gap-1.5 z-20 pointer-events-none"
          aria-hidden="true"
        >
          {eligibleProducts.map((_, dotIdx) => (
            <span
              key={dotIdx}
              className={`h-1 rounded-full transition-all duration-300 ${
                dotIdx === activeDotIndex
                  ? 'w-4 bg-[#1F211D]/80'
                  : 'w-1 bg-[#1F211D]/25'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
};
