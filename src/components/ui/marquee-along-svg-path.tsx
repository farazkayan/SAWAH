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
  motion,
  MotionValue,
  SpringOptions,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react';
import { cn } from '../../lib/utils';

// Custom wrap function
const wrap = (min: number, max: number, value: number): number => {
  const range = max - min;
  return ((((value - min) % range) + range) % range) + min;
};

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
  itemIndex: number;
  totalItems: number;
  baseOffset: MotionValue<number>;
  path: string;
  easing?: (value: number) => number;
  enableRollingZIndex: boolean;
  calculateZIndex: (offsetDistance: number) => number | undefined;
  cssVariableInterpolation?: CSSVariableInterpolation[];
  draggable: boolean;
  grabCursor: boolean;
  isHoveredRef: React.MutableRefObject<boolean>;
  itemRefs: React.MutableRefObject<Map<string, HTMLDivElement>>;
  itemKey: string;
}

/**
 * Dedicated item component to ensure all React Hooks (useTransform, useMotionValue, useEffect)
 * are called strictly at the top level of their own component, never inside map loops.
 */
const MarqueeItem = React.memo(function MarqueeItem({
  child,
  repeatIndex,
  itemIndex,
  totalItems,
  baseOffset,
  path,
  easing,
  enableRollingZIndex,
  calculateZIndex,
  cssVariableInterpolation,
  draggable,
  grabCursor,
  isHoveredRef,
  itemRefs,
  itemKey,
}: MarqueeItemProps) {
  // Create a unique offset transform for each item along the 0-100% path
  const itemOffset = useTransform(baseOffset, (v) => {
    const position = totalItems > 0 ? (itemIndex * 100) / totalItems : 0;
    const wrappedValue = wrap(0, 100, v + position);
    return `${easing ? easing(wrappedValue / 100) * 100 : wrappedValue}%`;
  });

  // Create a motion value for the current numerical offset distance
  const currentOffsetDistance = useMotionValue(0);

  // Update z-index when offset distance changes
  const zIndex = useTransform(currentOffsetDistance, (value) =>
    calculateZIndex(value)
  );

  // Update current offset distance value when animation updates
  useEffect(() => {
    const unsubscribe = itemOffset.on('change', (value: string) => {
      const match = value.match(/^([\d.]+)%$/);
      if (match && match[1]) {
        currentOffsetDistance.set(parseFloat(match[1]));
      }
    });
    return () => {
      unsubscribe();
    };
  }, [itemOffset, currentOffsetDistance]);

  const cssVariables = useMemo(() => {
    if (!cssVariableInterpolation || cssVariableInterpolation.length === 0) {
      return {};
    }
    return Object.fromEntries(
      cssVariableInterpolation.map(({ property, from, to }) => [
        property,
        useTransform(currentOffsetDistance, [0, 100], [from, to]),
      ])
    );
  }, [cssVariableInterpolation, currentOffsetDistance]);

  return (
    <motion.div
      ref={(el) => {
        if (el) itemRefs.current.set(itemKey, el);
        else itemRefs.current.delete(itemKey);
      }}
      className={cn(
        'absolute top-0 left-0 touch-pan-y',
        draggable && grabCursor && 'cursor-grab'
      )}
      style={{
        offsetPath: `path('${path}')`,
        offsetDistance: itemOffset,
        zIndex: enableRollingZIndex ? zIndex : undefined,
        willChange: 'offset-distance',
        backfaceVisibility: 'hidden',
        ...cssVariables,
      }}
      aria-hidden={repeatIndex > 0}
      onMouseEnter={() => {
        isHoveredRef.current = true;
      }}
      onMouseLeave={() => {
        isHoveredRef.current = false;
      }}
    >
      {child}
    </motion.div>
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
  slowDownSpringConfig = { damping: 50, stiffness: 400 },
  // Scroll defaults
  useScrollVelocity = false,
  scrollAwareDirection = false,
  scrollSpringConfig = { damping: 50, stiffness: 400 },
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
  cssVariableInterpolation = [],
  // Responsive defaults
  responsive = false,
}) => {
  const container = useRef<HTMLDivElement>(null);
  const marqueeContainerRef = useRef<HTMLDivElement>(null);
  const baseOffset = useMotionValue(0);
  const pathRef = useRef<SVGPathElement>(null);
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const shouldReduceMotion = useReducedMotion();

  // Stable SVG path identifier
  const generatedId = useId();
  const id = pathId || `marquee-path-${generatedId.replace(/[:]/g, '')}`;

  // Responsive scaling using direct DOM manipulation (no state re-renders)
  useEffect(() => {
    if (!responsive) return;
    const [, , vbWidth, vbHeight] = viewBox.split(' ').map(Number);
    const originalWidth = vbWidth || 1040;
    const originalHeight = vbHeight || 570;

    const updateScale = () => {
      const wrapper = container.current;
      const marqueeContainer = marqueeContainerRef.current;
      if (!wrapper || !marqueeContainer) return;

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
      marqueeContainer.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${scale})`;
      marqueeContainer.style.transformOrigin = 'top left';
    };

    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, [responsive, viewBox]);

  // Create an array of items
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

  // Function to calculate z-index based on offset distance
  const calculateZIndex = useCallback(
    (offsetDistance: number) => {
      if (!enableRollingZIndex) {
        return undefined;
      }
      const normalizedDistance = offsetDistance / 100;
      return Math.floor(zIndexBase + normalizedDistance * zIndexRange);
    },
    [enableRollingZIndex, zIndexBase, zIndexRange]
  );

  // Scroll tracking
  const { scrollY } = useScroll(
    scrollContainer && typeof scrollContainer === 'object' && 'current' in scrollContainer
      ? { container: scrollContainer as RefObject<HTMLDivElement | null> }
      : {}
  );

  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, scrollSpringConfig);

  // Hover and drag state tracking
  const isHovered = useRef(false);
  const isDragging = useRef(false);
  const dragVelocity = useRef(0);

  // Direction factor
  const directionFactor = useRef(direction === 'normal' ? 1 : -1);

  // Motion values for animation
  const hoverFactorValue = useMotionValue(1);
  const defaultVelocity = useMotionValue(1);
  const smoothHoverFactor = useSpring(hoverFactorValue, slowDownSpringConfig);

  const velocityFactor = useTransform(
    useScrollVelocity ? smoothVelocity : defaultVelocity,
    [0, 1000],
    [0, 5],
    { clamp: false }
  );

  // Animation frame handler
  useAnimationFrame((_, delta) => {
    if (shouldReduceMotion) {
      return;
    }

    if (isDragging.current && draggable) {
      baseOffset.set(baseOffset.get() + dragVelocity.current);
      dragVelocity.current *= 0.9;
      if (Math.abs(dragVelocity.current) < 0.01) {
        dragVelocity.current = 0;
      }
      return;
    }

    // Update hover factor
    if (isHovered.current) {
      hoverFactorValue.set(slowdownOnHover ? slowDownFactor : 1);
    } else {
      hoverFactorValue.set(1);
    }

    let moveBy =
      directionFactor.current *
      baseVelocity *
      (delta / 1000) *
      smoothHoverFactor.get();

    if (scrollAwareDirection && !isDragging.current) {
      if (velocityFactor.get() < 0) {
        directionFactor.current = -1;
      } else if (velocityFactor.get() > 0) {
        directionFactor.current = 1;
      }
    }

    moveBy += directionFactor.current * moveBy * velocityFactor.get();

    if (draggable) {
      moveBy += dragVelocity.current;

      if (dragAwareDirection && Math.abs(dragVelocity.current) > 0.1) {
        directionFactor.current = Math.sign(dragVelocity.current);
      }

      if (!isDragging.current && Math.abs(dragVelocity.current) > 0.01) {
        dragVelocity.current *= dragVelocityDecay;
      } else if (!isDragging.current) {
        dragVelocity.current = 0;
      }
    }

    baseOffset.set(baseOffset.get() + moveBy);
  });

  // Pointer event handlers for dragging
  const lastPointerPosition = useRef({ x: 0, y: 0 });

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!draggable) return;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // Ignore if setPointerCapture fails on certain touch devices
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
    lastPointerPosition.current = currentPosition;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!draggable) return;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture release fails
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
        className="relative"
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

        {items.map(({ child, repeatIndex, itemIndex, key }) => (
          <MarqueeItem
            key={key}
            child={child}
            repeatIndex={repeatIndex}
            itemIndex={itemIndex}
            totalItems={items.length}
            baseOffset={baseOffset}
            path={path}
            easing={easing}
            enableRollingZIndex={enableRollingZIndex}
            calculateZIndex={calculateZIndex}
            cssVariableInterpolation={cssVariableInterpolation}
            draggable={draggable}
            grabCursor={grabCursor}
            isHoveredRef={isHovered}
            itemRefs={itemRefs}
            itemKey={key}
          />
        ))}
      </div>
    </div>
  );
};

export default MarqueeAlongSvgPath;
