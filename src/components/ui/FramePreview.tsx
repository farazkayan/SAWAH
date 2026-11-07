import React, { useState } from 'react';
import { getProductMediaUrl } from '../../utils/media';

export interface FramePreviewProps {
  src?: string | null;
  alt?: string;
  finish?: 'black' | 'white';
  orientation?: 'portrait' | 'landscape';
  dimensions?: string;
  aspectRatio?: 'stage-square' | 'stage-editorial' | 'stage-natural' | 'raw' | 'gallery-fill';
  priority?: boolean;
  className?: string;
  showGlassSheen?: boolean;
}

/**
 * Sawah Signature Fine Art Abstract Composition
 * Rendered when no artwork image is provided, or as a graceful fallback while loading/on error.
 */
function FallbackArtwork({ orientation }: { orientation: 'portrait' | 'landscape' }) {
  const isLandscape = orientation === 'landscape';

  if (isLandscape) {
    return (
      <svg
        viewBox="0 0 297 210"
        className="w-full h-full object-cover select-none pointer-events-none"
        aria-hidden="true"
      >
        <rect width="297" height="210" fill="#F7F5EE" />
        {/* Soft architectural balance lines */}
        <line x1="28" y1="168" x2="270" y2="168" stroke="#DED8CC" strokeWidth="0.8" />
        <line x1="68" y1="24" x2="68" y2="176" stroke="#DED8CC" strokeWidth="0.8" />
        {/* Terracotta signature disc */}
        <circle cx="206" cy="72" r="34" fill="#F15B3B" opacity="0.95" />
        {/* Archival ink shape */}
        <path d="M 46 168 Q 92 68 158 108 T 256 168 Z" fill="#1F211D" />
        {/* Warm dust oval */}
        <ellipse cx="110" cy="132" rx="36" ry="20" fill="#DED8CC" />
        {/* Subtle typography imprint */}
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
      <rect width="210" height="297" fill="#F7F5EE" />
      {/* Soft architectural balance lines */}
      <line x1="32" y1="32" x2="32" y2="265" stroke="#DED8CC" strokeWidth="0.75" />
      <line x1="22" y1="232" x2="188" y2="232" stroke="#DED8CC" strokeWidth="0.75" />
      {/* Terracotta signature disc */}
      <circle cx="105" cy="96" r="38" fill="#F15B3B" opacity="0.95" />
      {/* Archival ink geometric arch */}
      <path d="M 56 232 L 56 154 A 49 49 0 0 1 154 154 L 154 232 Z" fill="#1F211D" />
      <line x1="56" y1="120" x2="154" y2="120" stroke="#1F211D" strokeWidth="1.2" />
      {/* Subtle typography imprint */}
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
 * Reusable Code-Generated Frame Presentation
 *
 * Constructs a realistic physical picture frame with visible moulding profile,
 * mitred corners, inner rebate depth, artwork aperture, and shatterproof
 * acrylic glazing sheen around the uploaded raw artwork.
 */
export const FramePreview: React.FC<FramePreviewProps> = ({
  src,
  alt = 'Framed artwork',
  finish = 'black',
  orientation = 'portrait',
  dimensions,
  aspectRatio = 'stage-square',
  priority = false,
  className = '',
  showGlassSheen = true,
}) => {
  const resolvedSrc = getProductMediaUrl(src);
  const localFallback = src && src.startsWith('/') ? src : src ? `/${src}` : '';
  const [displaySrc, setDisplaySrc] = useState(resolvedSrc || localFallback);
  const [imageFailed, setImageFailed] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  React.useEffect(() => {
    const nextResolved = getProductMediaUrl(src);
    const nextLocal = src && src.startsWith('/') ? src : src ? `/${src}` : '';
    setDisplaySrc(nextResolved || nextLocal);
    setImageFailed(false);
    setImageLoaded(false);
  }, [src]);

  const handleImageError = () => {
    if (localFallback && displaySrc !== localFallback) {
      setDisplaySrc(localFallback);
    } else {
      setImageFailed(true);
    }
  };

  // Determine orientation from prop or dimensions
  const isLandscape =
    orientation === 'landscape' || (dimensions ? dimensions.startsWith('297') : false);
  const effectiveOrientation = isLandscape ? 'landscape' : 'portrait';
  const isBlack = finish === 'black';

  // Physical Frame Proportions: True ISO 216 A4 ratio (1 : √2 ≈ 210 × 297 mm)
  const frameAspectClass = isLandscape ? 'aspect-[297/210]' : 'aspect-[210/297]';

  const isGalleryFill = aspectRatio === 'gallery-fill';

  // Presentation Stage container styles
  const stageClasses = isGalleryFill
    ? 'w-full h-full p-0 bg-transparent'
    : {
        'stage-square': 'aspect-square',
        'stage-editorial': 'aspect-square',
        'stage-natural': isLandscape ? 'aspect-[297/210]' : 'aspect-[210/297]',
        raw: 'w-full h-full',
      }[aspectRatio];

  const frameSizeClasses = isGalleryFill
    ? 'w-full h-full'
    : aspectRatio === 'raw'
    ? isLandscape
      ? 'w-[320px] sm:w-[380px] h-auto max-w-[92%]'
      : 'h-[300px] sm:h-[360px] w-auto max-h-[92%]'
    : isLandscape
    ? 'w-[88%] sm:w-[90%] h-auto max-h-[86%]'
    : 'h-[88%] sm:h-[90%] w-auto max-w-[88%]';

  const borderSizeClasses = isGalleryFill
    ? 'border-[6px] sm:border-[8px]'
    : 'border-[8px] sm:border-[10px] md:border-[11px]';

  return (
    <div
      className={`relative w-full overflow-hidden select-none flex items-center justify-center transition-colors duration-300 ${
        isGalleryFill ? stageClasses : `bg-[#F2EDE4]/70 p-3.5 sm:p-4 md:p-5 ${stageClasses}`
      } ${className}`}
      data-testid="frame-preview-stage"
    >
      {/* Physical Frame Object */}
      <div
        className={`relative transition-transform duration-300 ${frameAspectClass} ${frameSizeClasses}`}
        style={{
          boxShadow: isBlack
            ? '0 2px 5px rgba(20,20,18,0.14), 0 8px 24px -4px rgba(20,20,18,0.28), 0 16px 42px -8px rgba(20,20,18,0.18)'
            : '0 1px 3px rgba(31,33,29,0.16), 0 6px 20px -2px rgba(31,33,29,0.22), 0 16px 36px -6px rgba(31,33,29,0.16), 0 0 0 1px rgba(31,33,29,0.12)',
        }}
      >
        {/* Solid Moulding Structure with authentic contemporary physical profile */}
        <div
          className={`absolute inset-0 rounded-[1px] transition-colors duration-200 ${
            isBlack
              ? `bg-[#191A18] ${borderSizeClasses} border-[#191A18]`
              : `bg-[#FAF8F5] ${borderSizeClasses} border-[#FAF8F5]`
          }`}
          style={{
            // Clean edge definition without dirty borders or artificial halos
            outline: isBlack
              ? '1px solid rgba(0, 0, 0, 0.85)'
              : '1px solid rgba(31, 33, 29, 0.22)',
            boxShadow: isBlack
              ? 'inset 0 1px 0 rgba(255,255,255,0.09), inset 0 -1px 0 rgba(0,0,0,0.35), inset 1px 0 0 rgba(255,255,255,0.02), inset -1px 0 0 rgba(0,0,0,0.25)'
              : 'inset 0 1px 0 rgba(255,255,255,0.95), inset 0 -1px 0 rgba(31,33,29,0.08), inset 1px 0 0 rgba(255,255,255,0.6), inset -1px 0 0 rgba(31,33,29,0.06)',
          }}
        >
          {/* Inner Rabbet Opening: Narrow, Controlled Physical Bevel (No thick black hole or dirty line) */}
          <div
            className="relative w-full h-full overflow-hidden bg-[#FAF8F5] flex items-center justify-center rounded-[0.5px]"
            style={{
              boxShadow: isBlack
                ? 'inset 0 1px 2px rgba(0,0,0,0.22), inset 0 0 0 1px rgba(0,0,0,0.24)'
                : 'inset 0 1px 1.5px rgba(0,0,0,0.04), inset 0 0 0 1px #E8E3DA',
            }}
          >
            {/* 1. Real Uploaded Artwork (when resolved and loaded) */}
            {displaySrc && !imageFailed && (
              <img
                src={displaySrc}
                srcSet={`${displaySrc} 1x, ${displaySrc} 2x`}
                sizes="(max-width: 640px) 280px, (max-width: 1024px) 380px, 480px"
                alt={alt}
                referrerPolicy="no-referrer"
                loading={priority ? 'eager' : 'lazy'}
                decoding="async"
                draggable={false}
                onLoad={() => setImageLoaded(true)}
                onError={handleImageError}
                className={`absolute inset-0 w-full h-full object-cover pointer-events-none select-none transition-opacity duration-300 z-10 ${
                  imageLoaded ? 'opacity-100' : 'opacity-0'
                }`}
                style={{ imageRendering: 'auto' }}
              />
            )}

            {/* 2. Sawah Fine Art Composition Fallback (when no image, or while loading) */}
            {(!displaySrc || imageFailed || !imageLoaded) && (
              <FallbackArtwork orientation={effectiveOrientation} />
            )}

            {/* 3. Acrylic Glazing: Subtle Ambient Glint (Artwork remains crisp and unobstructed) */}
            {showGlassSheen && (
              <div
                className="absolute inset-0 pointer-events-none z-20"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.01) 20%, transparent 45%)',
                }}
                aria-hidden="true"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
