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
 * Detects if the image path is one of the catalogue starter product mockups.
 * Starter product mockups are full photographs of physical frames on a wall
 * (420x594 px), meant for catalogue cards and detail pages, NOT to be stretched
 * inside the aperture of another code-generated frame.
 * Code-generated frame apertures display the vector SAWAH fine art suite.
 */
export function isStarterProductMockup(src?: string | null): boolean {
  if (!src) return false;
  const s = src.toLowerCase();
  return (
    s.includes('a4-black-portrait') ||
    s.includes('a4-black-landscape') ||
    s.includes('a4-white-portrait') ||
    s.includes('a4-white-landscape') ||
    s.includes('/images/products/a4-') ||
    s.includes('images/products/a4-')
  );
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
        <text x="76" y="194" fontFamily="monospace" fontSize="5.5" fill="#6B695E" letterSpacing="0.16em">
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
      <text x="122" y="258" fontFamily="monospace" fontSize="5.5" fill="#6B695E" letterSpacing="0.16em">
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

  React.useEffect(() => {
    const nextResolved = getProductMediaUrl(src);
    const nextLocal = src && src.startsWith('/') ? src : src ? `/${src}` : '';
    setDisplaySrc(nextResolved || nextLocal);
    setImageFailed(false);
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
      ? 'w-[265px] sm:w-[375px] h-auto max-w-[94%]'
      : 'h-[235px] sm:h-[348px] lg:h-[385px] w-auto max-h-[94%]'
    : isLandscape
    ? 'w-[88%] sm:w-[90%] h-auto max-h-[86%]'
    : 'h-[88%] sm:h-[90%] w-auto max-w-[88%]';

  const borderSizeClasses = isGalleryFill
    ? 'border-[6px] sm:border-[8px]'
    : 'border-[9px] sm:border-[11px] md:border-[12px]';

  // Starter catalogue mockups are photos of framed products on walls.
  // Their inner aperture displays the signature SAWAH vector artwork directly.
  const isStarter = isStarterProductMockup(displaySrc);
  const hasCustomUploadedArtwork = Boolean(displaySrc && !isStarter && !imageFailed);

  const cornerHighlight = isBlack
    ? 'rgba(255, 255, 255, 0.13)'
    : 'rgba(255, 255, 255, 0.92)';
  const cornerShade = isBlack
    ? 'rgba(0, 0, 0, 0.55)'
    : 'rgba(31, 33, 29, 0.1)';

  return (
    <div
      className={`relative w-full overflow-hidden select-none flex items-center justify-center transition-colors duration-300 ${
        isGalleryFill ? stageClasses : `bg-[#EFEAE1]/75 p-4 sm:p-5 md:p-6 ${stageClasses}`
      } ${className}`}
      data-testid="frame-preview-stage"
    >
      {/* Physical Frame Object */}
      <div
        data-frame-container={isBlack ? 'black' : 'white'}
        className={`relative transition-transform duration-300 ${frameAspectClass} ${frameSizeClasses}`}
        style={{
          boxShadow: isBlack
            ? '0 2px 4px rgba(18,18,16,0.18), 8px 14px 28px -6px rgba(18,18,16,0.3), 16px 26px 48px -10px rgba(18,18,16,0.18)'
            : '0 1px 3px rgba(31,33,29,0.14), 8px 14px 26px -6px rgba(31,33,29,0.2), 14px 22px 42px -10px rgba(31,33,29,0.13), 0 0 0 1px rgba(31,33,29,0.12)',
        }}
      >
        {/* Solid Moulding Structure with authentic contemporary physical profile */}
        <div
          data-frame-moulding={isBlack ? 'black' : 'white'}
          data-frame-finish={isBlack ? 'black' : 'white'}
          className={`absolute inset-0 rounded-[1px] transition-colors duration-200 ${
            isBlack
              ? `bg-[#181917] ${borderSizeClasses} border-[#181917]`
              : `bg-[#FAF8F5] ${borderSizeClasses} border-[#FAF8F5] frame-moulding-white`
          }`}
          style={{
            outline: isBlack
              ? '1px solid var(--frame-black-outline, rgba(0, 0, 0, 0.85))'
              : '1px solid var(--frame-white-outline, rgba(31, 33, 29, 0.2))',
            boxShadow: isBlack
              ? 'inset 0 1px 0 rgba(255,255,255,0.11), inset 1px 0 0 rgba(255,255,255,0.05), inset 0 -1px 0 rgba(0,0,0,0.48), inset -1px 0 0 rgba(0,0,0,0.34), var(--frame-black-glow, 0 0 0 transparent)'
              : 'inset 0 1px 0 rgba(255,255,255,0.98), inset 1px 0 0 rgba(255,255,255,0.75), inset 0 -1px 0 rgba(31,33,29,0.1), inset -1px 0 0 rgba(31,33,29,0.08)',
          }}
        >
          {/* Subtle 45° mitred corner join highlights (outer moulding craftsmanship) */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-[10px] -left-[10px] w-3.5 h-3.5 opacity-80"
            style={{ background: `linear-gradient(135deg, ${cornerHighlight} 0%, transparent 55%)` }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-[10px] -right-[10px] w-3.5 h-3.5 opacity-70"
            style={{ background: `linear-gradient(225deg, ${cornerShade} 0%, transparent 55%)` }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[10px] -left-[10px] w-3.5 h-3.5 opacity-60"
            style={{ background: `linear-gradient(45deg, ${cornerShade} 0%, transparent 55%)` }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[10px] -right-[10px] w-3.5 h-3.5 opacity-85"
            style={{ background: `linear-gradient(315deg, ${cornerShade} 0%, transparent 55%)` }}
          />

          {/* Inner Rabbet Opening: Crisp Physical Bevel & Glazed Aperture */}
          <div
            className="relative w-full h-full overflow-hidden bg-[#FAF8F5] flex items-center justify-center rounded-[0.5px]"
            style={{
              boxShadow: isBlack
                ? 'inset 0 1.5px 3px rgba(0,0,0,0.32), inset 1px 0 2px rgba(0,0,0,0.22), inset 0 0 0 1px rgba(0,0,0,0.28)'
                : 'inset 0 1.5px 3px rgba(31,33,29,0.1), inset 1px 0 2px rgba(31,33,29,0.06), inset 0 0 0 1px #E4DFD5',
            }}
          >
            {/* 1. Real Uploaded Custom Print Artwork (e.g. from Custom Studio or User Upload) */}
            {hasCustomUploadedArtwork ? (
              <img
                src={displaySrc}
                alt={alt}
                referrerPolicy="no-referrer"
                loading={priority ? 'eager' : 'lazy'}
                fetchPriority={priority ? 'high' : undefined}
                decoding="async"
                draggable={false}
                onError={handleImageError}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none z-10"
                style={{
                  imageRendering: 'auto',
                  backfaceVisibility: 'hidden',
                }}
              />
            ) : (
              /* 2. Signature SAWAH Fine Art Architectural Vector Artwork (Crisp, resolution-independent, zero blur) */
              <FallbackArtwork orientation={effectiveOrientation} />
            )}

            {/* 3. Acrylic Glazing: Restrained Directional Gallery Sheen */}
            {showGlassSheen && (
              <div
                className="absolute inset-0 pointer-events-none z-20"
                style={{
                  background:
                    'linear-gradient(132deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.025) 26%, transparent 52%)',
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
