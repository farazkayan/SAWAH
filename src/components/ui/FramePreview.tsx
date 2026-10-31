import React, { useState } from 'react';
import { getProductMediaUrl } from '../../utils/media';

export interface FramePreviewProps {
  src?: string | null;
  alt?: string;
  finish?: 'black' | 'white';
  orientation?: 'portrait' | 'landscape';
  dimensions?: string;
  aspectRatio?: 'stage-square' | 'stage-editorial' | 'stage-natural' | 'raw';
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
 * mitred corners, inner rebate depth, archival artwork aperture, and optical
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
  const [imageFailed, setImageFailed] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  // Determine orientation from prop or dimensions
  const isLandscape =
    orientation === 'landscape' || (dimensions ? dimensions.startsWith('297') : false);
  const effectiveOrientation = isLandscape ? 'landscape' : 'portrait';
  const isBlack = finish === 'black';

  // Physical Frame Proportions: True ISO 216 A4 ratio (1 : √2 ≈ 210 × 297 mm)
  const frameAspectClass = isLandscape ? 'aspect-[297/210]' : 'aspect-[210/297]';

  // Presentation Stage container styles
  const stageClasses = {
    'stage-square': 'aspect-square',
    'stage-editorial': 'aspect-square sm:aspect-[4/5]',
    'stage-natural': isLandscape ? 'aspect-[297/210]' : 'aspect-[210/297]',
    raw: 'w-full h-full',
  }[aspectRatio];

  const frameSizeClasses =
    aspectRatio === 'raw'
      ? isLandscape
        ? 'w-[300px] sm:w-[350px] h-auto max-w-[90%]'
        : 'h-[280px] sm:h-[320px] w-auto max-h-[90%]'
      : isLandscape
      ? 'w-[88%] max-h-[76%]'
      : 'h-[84%] max-w-[70%]';

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#F2EDE4]/70 select-none flex items-center justify-center p-6 sm:p-8 transition-colors duration-300 ${stageClasses} ${className}`}
      data-testid="frame-preview-stage"
    >
      {/* Physical Frame Object */}
      <div
        className={`relative transition-transform duration-300 ${frameAspectClass} ${frameSizeClasses}`}
        style={{
          boxShadow: isBlack
            ? '0 20px 42px -12px rgba(22, 23, 20, 0.38), 0 8px 18px -4px rgba(22, 23, 20, 0.22), 0 2px 4px rgba(22, 23, 20, 0.12)'
            : '0 20px 40px -12px rgba(110, 105, 95, 0.28), 0 7px 16px -4px rgba(110, 105, 95, 0.18), 0 1px 3px rgba(110, 105, 95, 0.12)',
        }}
      >
        {/* Solid Moulding Structure with layered bevels & finish styling */}
        <div
          className={`absolute inset-0 rounded-[1px] transition-colors duration-200 ${
            isBlack
              ? 'bg-[#151513] border-[10px] sm:border-[12px] md:border-[13px] border-[#181816]'
              : 'bg-[#FAF8F5] border-[10px] sm:border-[12px] md:border-[13px] border-[#FAF8F5]'
          }`}
          style={{
            // Edge definition outline so white frames never wash out into light surfaces
            outline: isBlack
              ? '1px solid rgba(255, 255, 255, 0.08)'
              : '1px solid #D6CFBF',
            boxShadow: isBlack
              ? 'inset 0 1px 0 rgba(255,255,255,0.08), inset 0 -1px 0 rgba(0,0,0,0.6)'
              : 'inset 0 1px 0 rgba(255,255,255,0.9), inset 0 -1px 0 rgba(0,0,0,0.06)',
          }}
        >
          {/* Subtle 45° Miter Corner Joinery Indicators */}
          <div
            className="absolute top-0 left-0 w-3 h-3 pointer-events-none"
            style={{
              background: isBlack
                ? 'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, transparent 60%)'
                : 'linear-gradient(135deg, rgba(0,0,0,0.08) 0%, transparent 60%)',
            }}
          />
          <div
            className="absolute top-0 right-0 w-3 h-3 pointer-events-none"
            style={{
              background: isBlack
                ? 'linear-gradient(225deg, rgba(255,255,255,0.12) 0%, transparent 60%)'
                : 'linear-gradient(225deg, rgba(0,0,0,0.08) 0%, transparent 60%)',
            }}
          />
          <div
            className="absolute bottom-0 left-0 w-3 h-3 pointer-events-none"
            style={{
              background: isBlack
                ? 'linear-gradient(45deg, rgba(255,255,255,0.12) 0%, transparent 60%)'
                : 'linear-gradient(45deg, rgba(0,0,0,0.08) 0%, transparent 60%)',
            }}
          />
          <div
            className="absolute bottom-0 right-0 w-3 h-3 pointer-events-none"
            style={{
              background: isBlack
                ? 'linear-gradient(315deg, rgba(255,255,255,0.12) 0%, transparent 60%)'
                : 'linear-gradient(315deg, rgba(0,0,0,0.08) 0%, transparent 60%)',
            }}
          />

          {/* Inner Rabbet Opening & Depth Shadow */}
          <div
            className="relative w-full h-full overflow-hidden bg-[#F7F5EE] flex items-center justify-center"
            style={{
              boxShadow: isBlack
                ? 'inset 0 2px 5px rgba(0,0,0,0.7), inset 0 0 0 1px rgba(0,0,0,0.9)'
                : 'inset 0 2px 4px rgba(0,0,0,0.12), inset 0 0 0 1px rgba(0,0,0,0.14)',
            }}
          >
            {/* 1. Real Uploaded Artwork (when resolved and loaded) */}
            {resolvedSrc && !imageFailed && (
              <img
                src={resolvedSrc}
                alt={alt}
                referrerPolicy="no-referrer"
                loading={priority ? 'eager' : 'lazy'}
                onLoad={() => setImageLoaded(true)}
                onError={() => setImageFailed(true)}
                className={`absolute inset-0 w-full h-full object-contain pointer-events-none select-none transition-opacity duration-300 z-10 ${
                  imageLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}

            {/* 2. Sawah Fine Art Composition Fallback (when no image, or while loading) */}
            {(!resolvedSrc || imageFailed || !imageLoaded) && (
              <FallbackArtwork orientation={effectiveOrientation} />
            )}

            {/* 3. Optical Acrylic Crystal Glazing Sheen */}
            {showGlassSheen && (
              <div
                className="absolute inset-0 pointer-events-none z-20"
                style={{
                  background:
                    'linear-gradient(130deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.05) 24%, transparent 46%)',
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
