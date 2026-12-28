import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Product } from '../../types';
import { getProductMediaUrl } from '../../utils/media';
import { isStarterProductMockup } from './FramePreview';

interface CollectionFrameCarouselProps {
  products: Product[];
  collectionTitle: string;
  className?: string;
  priority?: boolean;
  autoPlayInterval?: number;
}

/**
 * Signature architectural artwork for collection frame item.
 * Ultra-crisp vector rendering with genuine SAWAH typography and geometric composition.
 */
function FrameArtworkFallback({ orientation }: { orientation: 'portrait' | 'landscape' }) {
  const isLandscape = orientation === 'landscape';

  if (isLandscape) {
    return (
      <svg
        viewBox="0 0 297 210"
        className="w-full h-full object-cover select-none pointer-events-none"
        aria-hidden="true"
      >
        <rect width="297" height="210" fill="#FAF8F5" />
        <line x1="28" y1="168" x2="270" y2="168" stroke="#DED8CC" strokeWidth="0.8" />
        <line x1="68" y1="24" x2="68" y2="176" stroke="#DED8CC" strokeWidth="0.8" />
        <circle cx="206" cy="72" r="34" fill="#F15B3B" opacity="0.95" />
        <path d="M 46 168 Q 92 68 158 108 T 256 168 Z" fill="#1F211D" />
        <ellipse cx="110" cy="132" rx="36" ry="20" fill="#DED8CC" />
        <text x="32" y="194" fontFamily="Georgia, serif" fontSize="8" fill="#1F211D" letterSpacing="0.12em">
          SAWAH
        </text>
        <text x="76" y="194" fontFamily="monospace" fontSize="5.5" fill="#77766C" letterSpacing="0.16em">
          A4 · 297 × 210 MM
        </text>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 210 297"
      className="w-full h-full object-cover select-none pointer-events-none"
      aria-hidden="true"
    >
      <rect width="210" height="297" fill="#FAF8F5" />
      <line x1="32" y1="32" x2="32" y2="265" stroke="#DED8CC" strokeWidth="0.75" />
      <line x1="22" y1="232" x2="188" y2="232" stroke="#DED8CC" strokeWidth="0.75" />
      <circle cx="105" cy="96" r="38" fill="#F15B3B" opacity="0.95" />
      <path d="M 56 232 L 56 154 A 49 49 0 0 1 154 154 L 154 232 Z" fill="#1F211D" />
      <line x1="56" y1="120" x2="154" y2="120" stroke="#1F211D" strokeWidth="1.2" />
      <text x="38" y="258" fontFamily="Georgia, serif" fontSize="8.5" fill="#1F211D" letterSpacing="0.12em">
        SAWAH
      </text>
      <text x="122" y="258" fontFamily="monospace" fontSize="5.5" fill="#77766C" letterSpacing="0.16em">
        210 × 297 MM
      </text>
    </svg>
  );
}

/**
 * Individual Handcrafted Frame Card inside the collection preview slideshow.
 * Displays a single framed artwork in full view (A4 proportion, authentic moulding, deep shadow).
 * Preserves ultra-sharp vector artwork without hover blur, stretching, or subpixel raster distortion.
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

  const isStarter = isStarterProductMockup(product.imagePath) || isStarterProductMockup(displaySrc);
  const hasCustomArtwork = Boolean(displaySrc && !isStarter && !failed);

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
      {/* Physical Frame Object with Authentic Handcrafted Proportion & Stable Shadow */}
      <div
        className={`relative ${
          isLandscape
            ? 'w-[88%] sm:w-[90%] aspect-[297/210] max-h-[240px]'
            : 'h-[84%] sm:h-[88%] aspect-[210/297] max-h-[290px]'
        } rounded-[1px] transition-shadow duration-300`}
        style={{
          boxShadow: isBlack
            ? '0 16px 32px -6px rgba(20,20,18,0.28), 0 6px 14px -2px rgba(20,20,18,0.16)'
            : '0 16px 32px -6px rgba(100,95,85,0.22), 0 6px 14px -2px rgba(100,95,85,0.12)',
        }}
      >
        {/* Solid Moulding Structure */}
        <div
          className={`absolute inset-0 rounded-[1px] border-[5px] sm:border-[6px] md:border-[7px] ${
            isBlack ? 'bg-[#191A18] border-[#191A18]' : 'bg-[#FAF8F5] border-[#FAF8F5] frame-moulding-white'
          }`}
          style={{
            outline: isBlack ? '1px solid rgba(0,0,0,0.85)' : '1px solid #E2DCD2',
          }}
        >
          {/* Inner Rabbet Opening */}
          <div
            className="relative w-full h-full overflow-hidden frame-paper flex items-center justify-center rounded-[0.5px]"
            style={{
              boxShadow: isBlack
                ? 'inset 0 1px 2px rgba(0,0,0,0.25), inset 0 0 0 1px rgba(0,0,0,0.25)'
                : 'inset 0 1px 1.5px rgba(0,0,0,0.05), inset 0 0 0 1px #E8E3DA',
            }}
          >
            {/* Custom Uploaded Print Artwork (if provided) */}
            {hasCustomArtwork ? (
              <img
                src={displaySrc}
                alt={`${product.name} — Contemporary A4 Picture Frame in Dhaka`}
                referrerPolicy="no-referrer"
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                onError={handleImageError}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none z-10"
                style={{
                  imageRendering: 'auto',
                  backfaceVisibility: 'hidden',
                }}
              />
            ) : (
              /* Signature SAWAH Fine Art Architectural Vector Artwork (Crisp, resolution-independent, zero blur) */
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
    type: 'slide' | 'prepare-backward' | 'swipe-advance' | 'swipe-snapback';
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

  const preloadedUrlsRef = useRef<Set<string>>(new Set());

  // Preload active and immediately adjacent slide images only once the carousel nears viewport
  useEffect(() => {
    if (typeof window === 'undefined' || !isVisible || count <= 1) return;
    const indicesToPreload = [
      currentIndex,
      (currentIndex + 1) % count,
      (currentIndex - 1 + count) % count,
    ];
    indicesToPreload.forEach((idx) => {
      const p = eligibleProducts[idx];
      if (!p) return;
      const url = getProductMediaUrl(p.imagePath);
      if (url && !preloadedUrlsRef.current.has(url)) {
        preloadedUrlsRef.current.add(url);
        const img = new Image();
        img.src = url;
      }
    });
  }, [isVisible, currentIndex, count, eligibleProducts]);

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
  const touchStartTimeRef = useRef(0);
  const isTouchSwipingRef = useRef(false);
  const isScrollingRef = useRef(false);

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
    setIsDragging(false);
    setDragOffset(0);
  }, []);

  // Complete swipe gesture cleanly from the active dragged position without sudden jump or snap
  const completeSwipe = useCallback(
    (targetIndex: number, dir: 1 | -1, isAdvance: boolean) => {
      if (count <= 1) return;

      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }

      setIsDragging(false);

      if (isAdvance) {
        setTransitioning({
          fromIndex: currentIndex,
          toIndex: targetIndex,
          direction: dir,
          type: 'swipe-advance',
        });
        transitionTimerRef.current = window.setTimeout(() => {
          completeTransition(targetIndex);
        }, 380);
      } else {
        // Snap back to current image smoothly
        setTransitioning({
          fromIndex: currentIndex,
          toIndex: currentIndex,
          direction: dir,
          type: 'swipe-snapback',
        });
        transitionTimerRef.current = window.setTimeout(() => {
          completeTransition(currentIndex);
        }, 260);
      }
    },
    [count, currentIndex, completeTransition]
  );

  // Programmatic slide transition (desktop arrow buttons or auto-slideshow)
  const goToSlide = useCallback(
    (targetIndex: number, dir: 1 | -1) => {
      if (count <= 1 || transitioning !== null) return;

      const boundedTarget = (targetIndex + count) % count;
      if (boundedTarget === currentIndex) return;

      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
        transitionTimerRef.current = null;
      }

      if (dir === -1) {
        // Prepare backward transition so incoming slide starts from -100%
        setTransitioning({
          fromIndex: currentIndex,
          toIndex: boundedTarget,
          direction: dir,
          type: 'prepare-backward',
        });

        if (animFrameIdRef.current !== null) {
          cancelAnimationFrame(animFrameIdRef.current);
        }
        animFrameIdRef.current = requestAnimationFrame(() => {
          animFrameIdRef.current = requestAnimationFrame(() => {
            setTransitioning({
              fromIndex: currentIndex,
              toIndex: boundedTarget,
              direction: dir,
              type: 'slide',
            });
          });
        });

        transitionTimerRef.current = window.setTimeout(() => {
          completeTransition(boundedTarget);
        }, 460);
      } else {
        // Forward slide (next slide is already parked at +100%)
        setTransitioning({
          fromIndex: currentIndex,
          toIndex: boundedTarget,
          direction: dir,
          type: 'slide',
        });

        transitionTimerRef.current = window.setTimeout(() => {
          completeTransition(boundedTarget);
        }, 440);
      }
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

  // Desktop Pointer drag gestures (mouse only - ignore touch to prevent double-firing)
  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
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
    if (e.pointerType === 'touch') return;
    if (!isDragging || count <= 1 || transitioning !== null) return;

    const dx = e.clientX - dragStartXRef.current;
    dragDeltaXRef.current = dx;

    if (Math.abs(dx) > 6) {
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
    if (e.pointerType === 'touch') return;
    if (!isDragging) return;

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
    const threshold = 32;

    if (dx < -threshold) {
      completeSwipe((currentIndex + 1) % count, 1, true);
    } else if (dx > threshold) {
      completeSwipe((currentIndex - 1 + count) % count, -1, true);
    } else {
      completeSwipe(currentIndex, dx < 0 ? 1 : -1, false);
    }
  };

  // Dedicated Mobile Touch Gestures for silky smooth left/right swipe
  const handleTouchStart = (e: React.TouchEvent) => {
    if (count <= 1 || transitioning !== null) return;
    const touch = e.touches[0];
    touchStartXRef.current = touch.clientX;
    touchStartYRef.current = touch.clientY;
    touchDeltaXRef.current = 0;
    touchStartTimeRef.current = Date.now();
    isTouchSwipingRef.current = false;
    isScrollingRef.current = false;

    if (autoPlayTimerRef.current !== null) {
      window.clearInterval(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (count <= 1 || transitioning !== null) return;
    const touch = e.touches[0];
    const dx = touch.clientX - touchStartXRef.current;
    const dy = touch.clientY - touchStartYRef.current;

    // Detect intentional horizontal swipe vs vertical page scroll
    if (!isTouchSwipingRef.current && !isScrollingRef.current) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 7) {
        // Vertical scroll gesture detected - leave page scroll 100% natural and unhindered
        isScrollingRef.current = true;
        return;
      }
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 7) {
        // Horizontal swipe gesture locked
        isTouchSwipingRef.current = true;
        hasDraggedRef.current = true;
        setIsDragging(true);
      }
    }

    if (isTouchSwipingRef.current) {
      touchDeltaXRef.current = dx;
      if (animFrameIdRef.current !== null) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
      animFrameIdRef.current = requestAnimationFrame(() => {
        setDragOffset(dx);
      });
    }
  };

  const handleTouchEnd = () => {
    if (!isTouchSwipingRef.current) {
      isScrollingRef.current = false;
      return;
    }
    isTouchSwipingRef.current = false;
    isScrollingRef.current = false;

    if (animFrameIdRef.current !== null) {
      cancelAnimationFrame(animFrameIdRef.current);
      animFrameIdRef.current = null;
    }

    // Keep hasDragged true briefly so synthetic click on anchor link is reliably swallowed
    hasDraggedRef.current = true;
    setTimeout(() => {
      hasDraggedRef.current = false;
    }, 300);

    const dx = touchDeltaXRef.current;
    const duration = Date.now() - touchStartTimeRef.current;
    const velocity = Math.abs(dx) / Math.max(duration, 1);
    const isFlick = velocity > 0.32 && Math.abs(dx) > 18;
    const isPastThreshold = Math.abs(dx) > 36;
    const shouldAdvance = isPastThreshold || isFlick;

    if (shouldAdvance && dx < 0) {
      // Swiped left on mobile -> view next image
      completeSwipe((currentIndex + 1) % count, 1, true);
    } else if (shouldAdvance && dx > 0) {
      // Swiped right on mobile -> view previous image
      completeSwipe((currentIndex - 1 + count) % count, -1, true);
    } else {
      // Snap back smoothly from current offset without jumping
      completeSwipe(currentIndex, dx < 0 ? 1 : -1, false);
    }
  };

  // Prevent parent link navigation if the pointer or touch gesture was a swipe
  const handleClickCapture = (e: React.MouseEvent) => {
    if (hasDraggedRef.current || isDragging) {
      e.preventDefault();
      e.stopPropagation();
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
  const activeDotIndex =
    transitioning !== null && transitioning.type !== 'swipe-snapback'
      ? transitioning.toIndex
      : currentIndex;

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full bg-[#EFE9DF] overflow-hidden select-none flex items-center justify-center group ${className}`}
      style={{
        // Critical: touch-action pan-y ensures horizontal swipe belongs to slideshow,
        // while vertical page scrolling remains completely unaffected and butter-smooth on mobile!
        touchAction: 'pan-y',
        cursor: isDragging ? 'grabbing' : 'grab',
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
          const { type, direction: dir } = transitioning;
          const curve = prefersReducedMotion ? 'none' : 'transform 440ms cubic-bezier(0.22, 1, 0.36, 1)';
          const swipeCurve = prefersReducedMotion ? 'none' : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)';
          const snapCurve = prefersReducedMotion ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';

          if (type === 'swipe-advance') {
            if (isFrom) {
              transform = `translate3d(${dir === 1 ? '-100%' : '100%'}, 0, 0)`;
              transition = swipeCurve;
              visibility = 'visible';
              zIndex = 10;
            } else if (isTo) {
              transform = 'translate3d(0%, 0, 0)';
              transition = swipeCurve;
              visibility = 'visible';
              zIndex = 20;
            }
          } else if (type === 'swipe-snapback') {
            if (isCurrent) {
              transform = 'translate3d(0%, 0, 0)';
              transition = snapCurve;
              visibility = 'visible';
              zIndex = 10;
            } else if (dir === 1 && isNext) {
              transform = 'translate3d(100%, 0, 0)';
              transition = snapCurve;
              visibility = 'visible';
              zIndex = 20;
            } else if (dir === -1 && isPrev) {
              transform = 'translate3d(-100%, 0, 0)';
              transition = snapCurve;
              visibility = 'visible';
              zIndex = 20;
            }
          } else if (type === 'prepare-backward') {
            if (isFrom) {
              transform = 'translate3d(0%, 0, 0)';
              transition = 'none';
              visibility = 'visible';
              zIndex = 10;
            } else if (isTo) {
              transform = 'translate3d(-100%, 0, 0)';
              transition = 'none';
              visibility = 'visible';
              zIndex = 20;
            }
          } else if (type === 'slide') {
            if (isFrom) {
              transform = `translate3d(${dir === 1 ? '-100%' : '100%'}, 0, 0)`;
              transition = curve;
              visibility = 'visible';
              zIndex = 10;
            } else if (isTo) {
              transform = 'translate3d(0%, 0, 0)';
              transition = curve;
              visibility = 'visible';
              zIndex = 20;
            }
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
          } else if (isPrev) {
            transform = 'translate3d(-100%, 0, 0)';
            visibility = 'hidden';
            zIndex = 0;
          } else {
            transform = 'translate3d(100%, 0, 0)';
            visibility = 'hidden';
            zIndex = 0;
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
          className="absolute bottom-2.5 inset-x-0 flex items-center justify-center gap-1 z-20 pointer-events-none"
          aria-hidden="true"
        >
          {eligibleProducts.map((_, dotIdx) => (
            <span
              key={dotIdx}
              className={`h-1 w-4 origin-center rounded-full transition-[transform,background-color] duration-300 motion-reduce:transition-none ${
                dotIdx === activeDotIndex
                  ? 'scale-x-100 bg-[#1F211D]/80'
                  : 'scale-x-[0.25] bg-[#1F211D]/25'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
};
