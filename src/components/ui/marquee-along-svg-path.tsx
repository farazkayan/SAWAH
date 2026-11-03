'use client';

import React, {
  RefObject,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
} from 'react';
import {
  useAnimationFrame,
  useReducedMotion,
  SpringOptions,
} from 'motion/react';
import { cn } from '../../lib/utils';
import { wrap } from '../../utils/frame-math';

type PreserveAspectRatioAlign =
  | 'none'
  | 'xMinYMin'
  | 'xMidYMin'
  | 'xMaxYMin'
  | 'xMinYMid'
  | 'xMidYMid'
  | 'xMaxYMid'
  | 'xMinYMax'
  | 'xMidYMax'
  | 'xMaxYMax';

interface CSSVariableInterpolation {
  property: string;
  from: number | string;
  to: number | string;
}

type PreserveAspectRatioMeetOrSlice = 'meet' | 'slice';
type PreserveAspectRatio =
  | PreserveAspectRatioAlign
  | `${Exclude<PreserveAspectRatioAlign, 'none'>} ${PreserveAspectRatioMeetOrSlice}`;

export interface MarqueeAlongSvgPathProps {
  children: React.ReactNode;
  className?: string;
  // Path properties
  path: string;
  pathId?: string;
  preserveAspectRatio?: PreserveAspectRatio;
  showPath?: boolean;
  // SVG properties
  width?: string | number;
  height?: string | number;
  viewBox?: string;
  // Marquee properties
  baseVelocity?: number;
  direction?: 'normal' | 'reverse';
  easing?: (value: number) => number;
  slowdownOnHover?: boolean;
  slowDownFactor?: number;
  slowDownSpringConfig?: SpringOptions;
  // Scroll properties
  useScrollVelocity?: boolean;
  scrollAwareDirection?: boolean;
  scrollSpringConfig?: SpringOptions;
  scrollContainer?: RefObject<HTMLElement | null> | HTMLElement | null;
  // Item repetition
  repeat?: number;
  // Drag properties
  draggable?: boolean;
  dragSensitivity?: number;
  dragVelocityDecay?: number;
  dragAwareDirection?: boolean;
  grabCursor?: boolean;
  // Z-index properties
  enableRollingZIndex?: boolean;
  zIndexBase?: number;
  zIndexRange?: number;
  cssVariableInterpolation?: CSSVariableInterpolation[];
  // Responsive properties
  responsive?: boolean;
}

interface MarqueeItemProps {
  child: React.ReactNode;
  repeatIndex: number;
  itemKey: string;
  path: string;
  draggable: boolean;
  grabCursor: boolean;
  isHoveredRef: React.MutableRefObject<boolean>;
  itemRefs: React.MutableRefObject<Map<string, HTMLDivElement>>;
}

/**
 * High-performance memoized item component.
 * Holds its native DOM node in itemRefs so visual motion properties (offsetDistance, zIndex)
 * are mutated directly during requestAnimationFrame without triggering React reconciliation
 * or allocating MotionValue subscriptions.
 */
const MarqueeItem = React.memo(function MarqueeItem({
  child,
  repeatIndex,
  itemKey,
  path,
  draggable,
  grabCursor,
  isHoveredRef,
  itemRefs,
}: MarqueeItemProps) {
  const handleMouseEnter = useCallback(() => {
    isHoveredRef.current = true;
  }, [isHoveredRef]);

  const handleMouseLeave = useCallback(() => {
    isHoveredRef.current = false;
  }, [isHoveredRef]);

  return (
    <div
      ref={(el) => {
        if (el) itemRefs.current.set(itemKey, el);
        else itemRefs.current.delete(itemKey);
      }}
      className={cn(
        'absolute top-0 left-0 touch-pan-y pointer-events-auto',
        draggable && grabCursor && 'cursor-grab'
      )}
      style={{
        offsetPath: `path('${path}')`,
        willChange: 'offset-distance',
        transformOrigin: 'center center',
      }}
      aria-hidden={repeatIndex > 0}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {child}
    </div>
  );
});

export const MarqueeAlongSvgPath: React.FC<MarqueeAlongSvgPathProps> = ({
  children,
  className,
  // Path defaults
  path,
  pathId,
  preserveAspectRatio = 'xMidYMid meet',
  showPath = false,
  // SVG defaults
  width = '100%',
  height = '100%',
  viewBox = '0 0 100 100',
  // Marquee defaults
  baseVelocity = 5,
  direction = 'normal',
  easing,
  slowdownOnHover = false,
  slowDownFactor = 0.3,
  // Scroll defaults
  useScrollVelocity = false,
  scrollAwareDirection = false,
  scrollContainer,
  // Items repetition
  repeat = 3,
  // Drag defaults
  draggable = false,
  dragSensitivity = 0.2,
  dragVelocityDecay = 0.96,
  dragAwareDirection = false,
  grabCursor = false,
  // Z-index defaults
  enableRollingZIndex = true,
  zIndexBase = 1,
  zIndexRange = 10,
  // Responsive defaults
  responsive = false,
}) => {
  const container = useRef<HTMLDivElement>(null);
  const marqueeContainerRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const lastZIndexRef = useRef<number[]>([]);

  // Animation values stored in refs for zero React re-render overhead
  const offsetRef = useRef(0);
  const directionFactor = useRef(direction === 'normal' ? 1 : -1);
  const isHovered = useRef(false);
  const hoverFactor = useRef(1);

  // Dragging state
  const isDragging = useRef(false);
  const dragVelocity = useRef(0);
  const lastPointerPosition = useRef({ x: 0, y: 0 });

  // Scroll tracking state
  const lastScrollPos = useRef(0);
  const smoothScrollVelocity = useRef(0);

  const shouldReduceMotion = useReducedMotion();

  // Stable SVG path identifier
  const generatedId = useId();
  const id = pathId || `marquee-path-${generatedId.replace(/[:]/g, '')}`;

  // Stable flattened items array
  const items = useMemo(() => {
    const childrenArray = React.Children.toArray(children);
    if (childrenArray.length === 0) return [];
    const validRepeat = Math.max(1, repeat);

    return childrenArray.flatMap((child, childIndex) =>
      Array.from({ length: validRepeat }, (_, repeatIndex) => {
        const itemIndex = repeatIndex * childrenArray.length + childIndex;
        const key = `marquee-item-${childIndex}-${repeatIndex}`;
        return {
          child,
          childIndex,
          repeatIndex,
          itemIndex,
          key,
        };
      })
    );
  }, [children, repeat]);

  // Efficient responsive scaling with ResizeObserver (no window resize event spam)
  useEffect(() => {
    if (!responsive) return;
    const [, , vbWidth, vbHeight] = viewBox.split(' ').map(Number);
    const originalWidth = vbWidth || 1040;
    const originalHeight = vbHeight || 570;

    const wrapper = container.current;
    const marqueeContainer = marqueeContainerRef.current;
    if (!wrapper || !marqueeContainer) return;

    const updateScale = () => {
      const wrapperWidth = wrapper.clientWidth;
      const wrapperHeight = wrapper.clientHeight;
      if (wrapperWidth === 0) return;

      const scaleX = wrapperWidth / originalWidth;
      const scaleY = wrapperHeight > 0 ? wrapperHeight / originalHeight : scaleX;
      const scale = wrapperHeight > 0 ? Math.min(scaleX, scaleY) : scaleX;

      const scaledWidth = originalWidth * scale;
      const scaledHeight = originalHeight * scale;

      const offsetX = (wrapperWidth - scaledWidth) / 2;
      const offsetY = wrapperHeight > 0 ? (wrapperHeight - scaledHeight) / 2 : 0;

      marqueeContainer.style.width = `${originalWidth}px`;
      marqueeContainer.style.height = `${originalHeight}px`;
      marqueeContainer.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0) scale(${scale})`;
      marqueeContainer.style.transformOrigin = 'top left';
    };

    updateScale();

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        updateScale();
      });
      resizeObserver.observe(wrapper);
    } else {
      window.addEventListener('resize', updateScale);
    }

    return () => {
      if (resizeObserver) {
        resizeObserver.disconnect();
      } else {
        window.removeEventListener('resize', updateScale);
      }
    };
  }, [responsive, viewBox]);

  // Viewport visibility observer: pause animation when scrolled away
  const isComponentInViewRef = useRef(true);
  useEffect(() => {
    const el = container.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        isComponentInViewRef.current = entry.isIntersecting;
      },
      { threshold: 0.02, rootMargin: '100px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Lightweight passive scroll tracker
  useEffect(() => {
    if (!useScrollVelocity && !scrollAwareDirection) return;

    const getScrollY = (): number => {
      if (scrollContainer && typeof scrollContainer === 'object' && 'current' in scrollContainer) {
        return (scrollContainer as RefObject<HTMLElement | null>).current?.scrollTop || 0;
      }
      return window.scrollY || 0;
    };

    lastScrollPos.current = getScrollY();

    const handleScroll = () => {
      const currentScroll = getScrollY();
      const delta = currentScroll - lastScrollPos.current;
      lastScrollPos.current = currentScroll;

      smoothScrollVelocity.current = delta;

      if (scrollAwareDirection && !isDragging.current) {
        if (delta > 1) {
          directionFactor.current = 1;
        } else if (delta < -1) {
          directionFactor.current = -1;
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [useScrollVelocity, scrollAwareDirection, scrollContainer]);

  // Distribute items evenly along the path on initial mount or during reduced motion
  useEffect(() => {
    const total = items.length;
    if (total === 0) return;
    const step = 100 / total;
    for (let i = 0; i < total; i++) {
      const item = items[i];
      const el = itemRefs.current.get(item.key);
      if (!el) continue;
      const rawPct = wrap(0, 100, offsetRef.current + i * step);
      const finalPct = easing ? easing(rawPct / 100) * 100 : rawPct;
      el.style.offsetDistance = `${finalPct.toFixed(2)}%`;
      if (enableRollingZIndex) {
        const z = Math.floor(zIndexBase + (finalPct / 100) * zIndexRange);
        el.style.zIndex = String(z);
      }
    }
  }, [items, easing, enableRollingZIndex, zIndexBase, zIndexRange, shouldReduceMotion]);

  // Ultra-lean per-frame update loop: 0 React re-renders, 0 MotionValue subscriptions
  useAnimationFrame((_, delta) => {
    if (shouldReduceMotion || !isComponentInViewRef.current) return;

    // Smooth hover factor lerp
    const targetHover = isHovered.current && slowdownOnHover ? slowDownFactor : 1;
    hoverFactor.current += (targetHover - hoverFactor.current) * 0.12;

    // Decay scroll velocity impulse smoothly
    smoothScrollVelocity.current *= 0.92;

    let moveBy = 0;

    if (isDragging.current && draggable) {
      moveBy = dragVelocity.current;
      dragVelocity.current *= 0.9;
      if (Math.abs(dragVelocity.current) < 0.005) {
        dragVelocity.current = 0;
      }
    } else {
      const timeStep = Math.min(delta / 1000, 0.05); // Clamp frame delta to prevent jumps
      let speed = baseVelocity * timeStep * hoverFactor.current;

      if (useScrollVelocity) {
        const scrollBoost = Math.min(Math.abs(smoothScrollVelocity.current) * 0.05, 3);
        speed += speed * scrollBoost;
      }

      moveBy = directionFactor.current * speed;

      if (draggable && Math.abs(dragVelocity.current) > 0.01) {
        moveBy += dragVelocity.current;
        dragVelocity.current *= dragVelocityDecay;
      } else if (draggable) {
        dragVelocity.current = 0;
      }
    }

    offsetRef.current = wrap(0, 100, offsetRef.current + moveBy);

    // Apply offset-distance directly to cached element refs in a single pass
    const total = items.length;
    if (total === 0) return;

    const base = offsetRef.current;
    const step = 100 / total;

    for (let i = 0; i < total; i++) {
      const item = items[i];
      const el = itemRefs.current.get(item.key);
      if (!el) continue;

      const rawPct = wrap(0, 100, base + i * step);
      const finalPct = easing ? easing(rawPct / 100) * 100 : rawPct;

      // Update offsetDistance directly
      el.style.offsetDistance = `${finalPct.toFixed(2)}%`;

      // Update z-index only when the integer value changes
      if (enableRollingZIndex) {
        const z = Math.floor(zIndexBase + (finalPct / 100) * zIndexRange);
        if (lastZIndexRef.current[i] !== z) {
          el.style.zIndex = String(z);
          lastZIndexRef.current[i] = z;
        }
      }
    }
  });

  // Pointer drag interactions
  const handlePointerDown = (e: React.PointerEvent) => {
    if (!draggable) return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Ignored
    }

    if (grabCursor) {
      (e.currentTarget as HTMLElement).style.cursor = 'grabbing';
    }

    isDragging.current = true;
    lastPointerPosition.current = { x: e.clientX, y: e.clientY };
    dragVelocity.current = 0;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggable || !isDragging.current) return;

    const currentPosition = { x: e.clientX, y: e.clientY };
    const deltaX = currentPosition.x - lastPointerPosition.current.x;
    const deltaY = currentPosition.y - lastPointerPosition.current.y;

    const deltaDist = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    const projectedDelta = deltaX > 0 ? deltaDist : -deltaDist;

    dragVelocity.current = projectedDelta * dragSensitivity;
    if (dragAwareDirection && Math.abs(dragVelocity.current) > 0.05) {
      directionFactor.current = Math.sign(dragVelocity.current);
    }

    lastPointerPosition.current = currentPosition;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!draggable) return;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignored
    }
    isDragging.current = false;

    if (grabCursor) {
      (e.currentTarget as HTMLElement).style.cursor = 'grab';
    }
  };

  return (
    <div
      ref={container}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={cn('relative overflow-hidden select-none', className)}
    >
      <div
        ref={marqueeContainerRef}
        className="relative pointer-events-none"
        style={{ contain: 'layout style' }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width={width}
          height={height}
          viewBox={viewBox}
          preserveAspectRatio={preserveAspectRatio}
          className="w-full h-full pointer-events-none"
        >
          <path
            id={id}
            d={path}
            stroke={showPath ? '#DED8CC' : 'none'}
            strokeWidth={showPath ? 1.5 : 0}
            strokeDasharray={showPath ? '4 6' : undefined}
            fill="none"
            ref={pathRef}
          />
        </svg>

        {items.map(({ repeatIndex, key, child }) => (
          <MarqueeItem
            key={key}
            itemKey={key}
            child={child}
            repeatIndex={repeatIndex}
            path={path}
            draggable={draggable}
            grabCursor={grabCursor}
            isHoveredRef={isHovered}
            itemRefs={itemRefs}
          />
        ))}
      </div>
    </div>
  );
};

export default MarqueeAlongSvgPath;
