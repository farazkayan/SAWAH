import React, { useState } from 'react';
import { cn } from '../../lib/utils';
import { getProductMediaUrl } from '../../utils/media';

export interface A4PictureFrameProps {
  src?: string | null;
  alt?: string;
  name?: string;
  finish?: 'black' | 'white';
  orientation?: 'portrait' | 'landscape';
  className?: string;
  priority?: boolean;
  showMat?: boolean;
  showGlassSheen?: boolean;
  size?: 'ribbon' | 'compact' | 'standard' | 'fill';
}

/**
 * Authentic SAWAH Fine Art Fallback Composition.
 * Rendered when no image is loaded, preserving exact A4 proportions (210 × 297 mm)
 * and SAWAH's contemporary architectural aesthetic.
 */
function A4ArtworkArt({
  orientation,
  finish,
  name,
}: {
  orientation: 'portrait' | 'landscape';
  finish: 'black' | 'white';
  name?: string;
}) {
  const isLandscape = orientation === 'landscape';
  const isWhite = finish === 'white';

  if (isLandscape) {
    return (
      <svg
        viewBox="0 0 297 210"
        className="w-full h-full object-cover select-none pointer-events-none"
        aria-hidden="true"
      >
        <rect width="297" height="210" fill="#F8F6F0" />
        {/* Architectural balance lines */}
        <line x1="24" y1="168" x2="273" y2="168" stroke="#DED8CC" strokeWidth="0.8" />
        <line x1="72" y1="28" x2="72" y2="176" stroke="#DED8CC" strokeWidth="0.8" />
        {/* Terracotta signature disc */}
        <circle cx="212" cy="76" r="32" fill="#F15B3B" opacity="0.95" />
        {/* Contemporary archival silhouette */}
        <path d="M 48 168 Q 96 76 160 114 T 252 168 Z" fill={isWhite ? '#1F211D' : '#2D2E2B'} />
        {/* Neutral tone balance */}
        <ellipse cx="116" cy="132" rx="34" ry="18" fill="#E2DDD4" />
        {/* Subtle typography imprint */}
        <text
          x="32"
          y="192"
          fontFamily="Georgia, serif"
          fontSize="8"
          fill="#1F211D"
          letterSpacing="0.14em"
        >
          {name ? name.toUpperCase().slice(0, 16) : 'SAWAH'}
        </text>
        <text
          x="82"
          y="192"
          fontFamily="monospace"
          fontSize="5.5"
          fill="#77766C"
          letterSpacing="0.16em"
        >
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
      <rect width="210" height="297" fill="#F8F6F0" />
      {/* Architectural balance lines */}
      <line x1="32" y1="36" x2="32" y2="265" stroke="#DED8CC" strokeWidth="0.75" />
      <line x1="24" y1="230" x2="186" y2="230" stroke="#DED8CC" strokeWidth="0.75" />
      {/* Terracotta signature disc */}
      <circle cx="105" cy="98" r="36" fill="#F15B3B" opacity="0.95" />
      {/* Contemporary arch */}
      <path
        d="M 58 230 L 58 152 A 47 47 0 0 1 152 152 L 152 230 Z"
        fill={isWhite ? '#1F211D' : '#2D2E2B'}
      />
      <line x1="58" y1="120" x2="152" y2="120" stroke={isWhite ? '#1F211D' : '#2D2E2B'} strokeWidth="1.2" />
      {/* Subtle typography imprint */}
      <text
        x="38"
        y="256"
        fontFamily="Georgia, serif"
        fontSize="8.5"
        fill="#1F211D"
        letterSpacing="0.14em"
      >
        {name ? name.toUpperCase().slice(0, 16) : 'SAWAH'}
      </text>
      <text
        x="118"
        y="256"
        fontFamily="monospace"
        fontSize="5.5"
        fill="#77766C"
        letterSpacing="0.16em"
      >
        210 × 297 MM
      </text>
    </svg>
  );
}

/**
 * Programmatically Constructed Realistic A4 Picture Frame.
 *
 * Implements real physical framing architecture:
 * A. Outer Moulding: Solid timber profile with mitered depth, highlights, and shadow.
 * B. Inner Bevel / Rebate: Recessed shadow line separating moulding from mat.
 * C. Archival Mat Board: Clean archival mount board providing balanced margin.
 * D. Artwork Aperture: Pure ISO 216 A4 ratio (210 : 297 mm or 297 : 210 mm).
 * E. Optical Glazing: Subtle shatterproof acrylic reflection sheen.
 */
export const A4PictureFrame = React.memo(function A4PictureFrame({
  src,
  alt = 'Handcrafted A4 picture frame',
  name,
  finish = 'black',
  orientation = 'portrait',
  className = '',
  priority = false,
  showMat = true,
  showGlassSheen = true,
  size = 'ribbon',
}: A4PictureFrameProps) {
  const resolvedSrc = getProductMediaUrl(src);
  const localFallback = src && src.startsWith('/') ? src : src ? `/${src}` : '';
  const [displaySrc, setDisplaySrc] = useState(resolvedSrc || localFallback);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  React.useEffect(() => {
    const nextResolved = getProductMediaUrl(src);
    const nextLocal = src && src.startsWith('/') ? src : src ? `/${src}` : '';
    setDisplaySrc(nextResolved || nextLocal);
    setImageError(false);
  }, [src]);

  const handleImageError = () => {
    if (localFallback && displaySrc !== localFallback) {
      setDisplaySrc(localFallback);
    } else {
      setImageError(true);
    }
  };

  const isLandscape = orientation === 'landscape';
  const isBlack = finish === 'black';

  const effectiveAlt =
    alt && alt !== 'Handcrafted A4 picture frame'
      ? alt
      : name
      ? `${name} — Contemporary Picture Frame in Dhaka`
      : `Handcrafted A4 ${orientation} picture frame in Dhaka`;

  // Proportional sizing based on usage context — calibrated for razor-sharp physical rendering
  const sizeClasses = {
    ribbon: isLandscape
      ? 'w-[96px] sm:w-[112px] md:w-[124px] lg:w-[136px] aspect-[297/210]'
      : 'w-[72px] sm:w-[82px] md:w-[92px] lg:w-[100px] aspect-[210/297]',
    compact: isLandscape
      ? 'w-28 sm:w-32 aspect-[297/210]'
      : 'w-20 sm:w-24 aspect-[210/297]',
    standard: isLandscape
      ? 'w-64 sm:w-72 aspect-[297/210]'
      : 'w-48 sm:w-56 aspect-[210/297]',
    fill: 'w-full h-full aspect-[210/297]',
  }[size];

  // Scaled moulding padding (proportional border width)
  const mouldingPadding = size === 'ribbon'
    ? 'p-[3.5px] sm:p-[4px]'
    : size === 'compact'
    ? 'p-[5px] sm:p-[6px]'
    : 'p-[8px] sm:p-[10px]';

  // Scaled mat margin
  const matPadding = showMat
    ? size === 'ribbon'
      ? 'p-[3px] sm:p-[3.5px]'
      : size === 'compact'
      ? 'p-[4px] sm:p-[6px]'
      : 'p-[8px] sm:p-[12px]'
    : 'p-0';

  return (
    <div
      className={cn(
        'relative select-none flex items-center justify-center transition-transform duration-200 ease-out group-hover:scale-110',
        sizeClasses,
        className
      )}
      style={{
        // Hardware-accelerated static drop shadow for physical presence along the ribbon
        filter: isBlack
          ? 'drop-shadow(0 2px 5px rgba(20,20,18,0.22)) drop-shadow(0 4px 12px rgba(20,20,18,0.12))'
          : 'drop-shadow(0 2px 5px rgba(50,45,35,0.14)) drop-shadow(0 4px 10px rgba(50,45,35,0.08))',
      }}
    >
      {/* LAYER A: Outer Moulding (Physical Frame Perimeter) */}
      <div
        className={cn(
          'w-full h-full rounded-[1px] relative flex flex-col justify-between overflow-hidden',
          mouldingPadding,
          isBlack ? 'bg-[#191A18]' : 'bg-[#FAF8F5]'
        )}
        style={{
          // Crisp outer frame edge definition
          outline: isBlack
            ? '1px solid rgba(15,16,14,0.85)'
            : '1px solid #D8D2C4',
          // Realistic bevel moulding lighting (top-left highlight, bottom-right shadow)
          boxShadow: isBlack
            ? 'inset 0 1px 0 rgba(255,255,255,0.14), inset 1px 0 0 rgba(255,255,255,0.06), inset 0 -1px 0 rgba(0,0,0,0.5), inset -1px 0 0 rgba(0,0,0,0.35)'
            : 'inset 0 1px 0 rgba(255,255,255,0.95), inset 1px 0 0 rgba(255,255,255,0.6), inset 0 -1px 0 rgba(0,0,0,0.06), inset -1px 0 0 rgba(0,0,0,0.04)',
        }}
      >
        {/* LAYER B: Inner Bevel / Recessed Rebate */}
        <div
          className={cn(
            'w-full h-full rounded-[0.5px] overflow-hidden flex flex-col relative',
            matPadding,
            showMat ? 'bg-[#FBF9F5]' : 'bg-transparent'
          )}
          style={{
            // Inner rebate shadow where the moulding drops into the mat/artwork
            boxShadow: isBlack
              ? 'inset 0 1px 2px rgba(0,0,0,0.4), inset 0 0 0 1px rgba(0,0,0,0.25)'
              : 'inset 0 1px 1.5px rgba(0,0,0,0.08), inset 0 0 0 1px #E2DDD4',
          }}
        >
          {/* LAYER C & D: Archival Aperture & Artwork (Preserving True A4 Proportion 210:297) */}
          <div
            className={cn(
              'relative w-full h-full overflow-hidden flex items-center justify-center bg-[#FAF8F5]',
              showMat && 'border border-[#1F211D]/10 rounded-[0.5px]',
              isLandscape ? 'aspect-[297/210]' : 'aspect-[210/297]'
            )}
            style={{
              boxShadow: showMat
                ? 'inset 0 1px 1.5px rgba(0,0,0,0.08)'
                : undefined,
            }}
          >
            {/* 1. Real Catalogue Artwork Image (when available) */}
            {displaySrc && !imageError && (
              <img
                src={displaySrc}
                srcSet={`${displaySrc} 1x, ${displaySrc} 2x`}
                sizes={
                  size === 'ribbon'
                    ? '(max-width: 640px) 120px, 160px'
                    : size === 'compact'
                    ? '(max-width: 640px) 160px, 200px'
                    : '(max-width: 640px) 300px, 500px'
                }
                alt={effectiveAlt}
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                draggable={false}
                onLoad={() => setImageLoaded(true)}
                onError={handleImageError}
                className={cn(
                  'absolute inset-0 w-full h-full object-cover select-none pointer-events-none transition-opacity duration-200 z-10',
                  imageLoaded ? 'opacity-100' : 'opacity-0'
                )}
                style={{
                  imageRendering: 'auto',
                }}
              />
            )}

            {/* 2. Fallback Fine Art Vector Print (while loading or on error/missing image) */}
            {(!displaySrc || imageError || !imageLoaded) && (
              <A4ArtworkArt
                orientation={orientation}
                finish={finish}
                name={name}
              />
            )}

            {/* LAYER E: Optical Acrylic Glazing Sheen */}
            {showGlassSheen && (
              <div
                className="absolute inset-0 pointer-events-none z-20"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(255,255,255,0.01) 30%, transparent 60%)',
                }}
                aria-hidden="true"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

export default A4PictureFrame;
