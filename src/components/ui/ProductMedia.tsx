import React, { useState } from 'react';
import { FrameTone } from '../../types';
import { getProductMediaUrl } from '../../utils/media';

interface ProductMediaProps {
  src?: string;
  alt: string;
  aspectRatio?: '4/5' | '5/4' | '3/4' | '4/3' | '1/1' | '16/9' | 'auto';
  frameTone?: FrameTone;
  dimensions?: string;
  label?: string;
  className?: string;
  priority?: boolean;
  showMatting?: boolean;
}

const ASPECT_CLASSES = {
  '4/5': 'aspect-[4/5]',
  '5/4': 'aspect-[5/4]',
  '3/4': 'aspect-[3/4]',
  '4/3': 'aspect-[4/3]',
  '1/1': 'aspect-square',
  '16/9': 'aspect-[16/9]',
  auto: '',
};

export const ProductMedia: React.FC<ProductMediaProps> = ({
  src,
  alt,
  aspectRatio = '1/1',
  frameTone = 'black',
  dimensions,
  className = '',
  priority = false,
  showMatting = true,
}) => {
  const resolvedSrc = getProductMediaUrl(src);
  const [imageFailed, setImageFailed] = useState(!resolvedSrc);
  const [imageLoaded, setImageLoaded] = useState(false);

  const isBlack = frameTone === 'black' || frameTone === 'ebonized';
  const isLandscape = (dimensions && dimensions.startsWith('297')) || aspectRatio === '5/4' || aspectRatio === '4/3';
  const aspectClass = ASPECT_CLASSES[aspectRatio] || '';

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#FAF8F5] select-none flex items-center justify-center p-4 sm:p-6 ${aspectClass} ${className}`}
      data-testid="product-media-container"
    >
      {/* 1. Real Image Layer (if resolvedSrc exists and loads successfully) */}
      {resolvedSrc && !imageFailed && (
        <img
          src={resolvedSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          loading={priority ? 'eager' : 'lazy'}
          onLoad={() => setImageLoaded(true)}
          onError={() => setImageFailed(true)}
          className={`absolute inset-0 h-full w-full object-contain p-4 transition-opacity duration-300 z-10 ${
            imageLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* 2. Tactile Architectural Frame Object */}
      {(!resolvedSrc || imageFailed || !imageLoaded) && (
        <div
          className={`relative transition-transform duration-300 ${
            isLandscape
              ? 'w-full max-w-[88%] aspect-[297/210]'
              : 'w-full max-w-[66%] sm:max-w-[70%] aspect-[210/297]'
          }`}
          style={{
            boxShadow: isBlack
              ? '0 18px 36px -8px rgba(31, 33, 29, 0.28), 0 6px 14px -3px rgba(31, 33, 29, 0.16)'
              : '0 16px 32px -8px rgba(120, 115, 105, 0.24), 0 5px 12px -3px rgba(120, 115, 105, 0.14)',
          }}
          aria-hidden="true"
        >
          {/* Solid Wooden Moulding */}
          <div
            className={`absolute inset-0 ${
              isBlack
                ? 'bg-[#151413] border-[10px] sm:border-[12px] border-[#181615]'
                : 'bg-white border-[10px] sm:border-[12px] border-[#FAF8F5]'
            }`}
            style={{
              outline: isBlack ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)',
            }}
          >
            {/* 45° Miter indicators */}
            <div className="absolute top-0 left-0 w-2 h-2 border-t border-l border-black/25 pointer-events-none" />
            <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-black/25 pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-black/25 pointer-events-none" />
            <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-black/25 pointer-events-none" />

            {/* Archival Mat Board or Full Bleed */}
            <div
              className={`w-full h-full relative overflow-hidden flex flex-col items-center justify-center ${
                showMatting ? 'p-3 sm:p-4 bg-[#FDFCF9]' : 'p-0 bg-[#F4F0E8]'
              }`}
              style={{
                boxShadow: showMatting ? 'inset 0 1px 3px rgba(0,0,0,0.06)' : 'none',
              }}
            >
              {/* Bevel-Cut Aperture Window */}
              <div
                className="w-full h-full relative overflow-hidden flex items-center justify-center border border-[#DED8CC]"
                style={{
                  boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.07)',
                }}
              >
                {/* Minimal Fine Art Composition */}
                {isLandscape ? (
                  <svg viewBox="0 0 297 210" className="w-full h-full object-cover" aria-hidden="true">
                    <rect width="297" height="210" fill="#F4F0E8" />
                    <line x1="25" y1="175" x2="272" y2="175" stroke="#DED8CC" strokeWidth="0.8" />
                    <line x1="60" y1="20" x2="60" y2="185" stroke="#DED8CC" strokeWidth="0.8" />
                    <circle cx="205" cy="70" r="32" fill="#F15B3B" opacity="0.95" />
                    <path d="M 45 175 Q 90 70 155 110 T 255 175 Z" fill="#1F211D" />
                    <ellipse cx="105" cy="135" rx="38" ry="22" fill="#DED8CC" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 210 297" className="w-full h-full object-cover" aria-hidden="true">
                    <rect width="210" height="297" fill="#F4F0E8" />
                    <line x1="30" y1="30" x2="30" y2="267" stroke="#DED8CC" strokeWidth="0.75" />
                    <line x1="20" y1="235" x2="190" y2="235" stroke="#DED8CC" strokeWidth="0.75" />
                    <circle cx="105" cy="95" r="40" fill="#F15B3B" opacity="0.95" />
                    <path d="M 55 235 L 55 155 A 50 50 0 0 1 155 155 L 155 235 Z" fill="#1F211D" />
                    <line x1="55" y1="120" x2="155" y2="120" stroke="#1F211D" strokeWidth="1.2" />
                  </svg>
                )}

                {/* Optical Acrylic Glass Sheen */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(130deg, rgba(255,255,255,0.30) 0%, rgba(255,255,255,0.06) 26%, transparent 48%)',
                  }}
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
