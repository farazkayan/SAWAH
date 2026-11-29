import React, { useRef, useState, useEffect, useCallback } from 'react';
import { CUSTOM_FRAME_CONFIG } from '../../data/custom-frame-config';
import { Maximize2, RotateCcw, Upload, Move } from 'lucide-react';

interface CropState {
  x: number; // percentage -50 to 50
  y: number; // percentage -50 to 50
  zoom: number; // 1.0 to 2.5
  fitMode: 'fill' | 'fit';
}

interface FramingStudioCanvasProps {
  imageSrc: string | null;
  frameFinish: 'black' | 'white';
  orientation: 'portrait' | 'landscape';
  crop: CropState;
  onCropChange: (newCrop: CropState) => void;
  onSelectImageClick: () => void;
  onOpenInspectModal?: () => void;
  imgRef?: React.RefObject<HTMLImageElement | null>;
  renderingMode?: 'optimized-intermediate' | 'canvas-backing' | 'raw-html';
}

export const FramingStudioCanvas: React.FC<FramingStudioCanvasProps> = ({
  imageSrc,
  frameFinish,
  orientation,
  crop,
  onCropChange,
  onSelectImageClick,
  onOpenInspectModal,
  imgRef: externalImgRef,
  renderingMode = 'optimized-intermediate',
}) => {
  const localImgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const apertureRef = useRef<HTMLDivElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [initialCropAtDrag, setInitialCropAtDrag] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const activeFinish =
    CUSTOM_FRAME_CONFIG.finishes.find((f) => f.id === frameFinish) ||
    CUSTOM_FRAME_CONFIG.finishes[0];

  const isPortrait = orientation === 'portrait';

  // Handle Drag / Pan
  const handlePointerDown = (e: React.PointerEvent) => {
    if (!imageSrc || crop.fitMode === 'fit') return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
    setInitialCropAtDrag({ x: crop.x, y: crop.y });
  };

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging || !apertureRef.current) return;

      const rect = apertureRef.current.getBoundingClientRect();
      const deltaX = e.clientX - dragStart.x;
      const deltaY = e.clientY - dragStart.y;

      // Sensitivity factor mapped to percentage
      const percentDeltaX = (deltaX / rect.width) * 100;
      const percentDeltaY = (deltaY / rect.height) * 100;

      const newX = Math.max(-50, Math.min(50, initialCropAtDrag.x + percentDeltaX));
      const newY = Math.max(-50, Math.min(50, initialCropAtDrag.y + percentDeltaY));

      onCropChange({
        ...crop,
        x: newX,
        y: newY,
      });
    },
    [isDragging, dragStart, initialCropAtDrag, crop, onCropChange]
  );

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  // Keyboard accessibility for panning
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!imageSrc || crop.fitMode === 'fit') return;
    const step = 5;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onCropChange({ ...crop, x: Math.max(-50, crop.x - step) });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onCropChange({ ...crop, x: Math.min(50, crop.x + step) });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      onCropChange({ ...crop, y: Math.max(-50, crop.y - step) });
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onCropChange({ ...crop, y: Math.min(50, crop.y + step) });
    }
  };

  // Assign image ref to external or local
  const setImgRef = (el: HTMLImageElement | null) => {
    localImgRef.current = el;
    if (externalImgRef) {
      (externalImgRef as React.MutableRefObject<HTMLImageElement | null>).current = el;
    }
  };

  // Canvas-backing preview renderer (used when renderingMode === 'canvas-backing')
  useEffect(() => {
    if (renderingMode !== 'canvas-backing' || !canvasRef.current || !imageSrc || !apertureRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { colorSpace: 'srgb' }) || canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      const rect = apertureRef.current?.getBoundingClientRect();
      if (!rect) return;
      const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const imgAspect = img.naturalWidth / img.naturalHeight;
      const targetAspect = w / h;

      let drawW = w;
      let drawH = h;
      if (crop.fitMode === 'fit') {
        if (imgAspect > targetAspect) {
          drawW = w;
          drawH = w / imgAspect;
        } else {
          drawH = h;
          drawW = h * imgAspect;
        }
      } else {
        if (imgAspect > targetAspect) {
          drawH = h * crop.zoom;
          drawW = drawH * imgAspect;
        } else {
          drawW = w * crop.zoom;
          drawH = drawW / imgAspect;
        }
      }

      const maxPanX = Math.max(0, (drawW - w) / 2);
      const maxPanY = Math.max(0, (drawH - h) / 2);
      const offsetX = (crop.x / 50) * maxPanX;
      const offsetY = (crop.y / 50) * maxPanY;

      const drawX = (w - drawW) / 2 + offsetX;
      const drawY = (h - drawH) / 2 + offsetY;

      ctx.drawImage(img, drawX, drawY, drawW, drawH);
    };
    img.src = imageSrc;
  }, [renderingMode, imageSrc, crop, orientation]);

  return (
    <div
      ref={containerRef}
      className="relative w-full flex items-center justify-center p-2.5 sm:p-8 select-none"
    >
      {/* Physical A4 Frame Housing with true 210:297 proportion */}
      <div
        data-frame-container={frameFinish}
        className={`relative w-full transition-all duration-300 ease-out ${
          isPortrait
            ? 'max-w-[240px] sm:max-w-[400px] lg:max-w-[440px] aspect-[210/297]'
            : 'max-w-[300px] sm:max-w-[540px] lg:max-w-[600px] aspect-[297/210]'
        }`}
        style={{
          boxShadow:
            frameFinish === 'black'
              ? '0 32px 64px -16px rgba(23, 22, 21, 0.28), 0 12px 24px -8px rgba(23, 22, 21, 0.16)'
              : '0 30px 60px -16px rgba(28, 25, 23, 0.18), 0 10px 20px -8px rgba(28, 25, 23, 0.1), 0 0 0 1px rgba(31, 33, 29, 0.08)',
        }}
      >
        {/* Physical Frame Moulding (Outer Profile) */}
        <div
          data-frame-moulding={frameFinish}
          data-frame-finish={frameFinish}
          className={`absolute inset-0 rounded-[1px] p-[12px] sm:p-[22px] transition-colors duration-300 ${
            frameFinish === 'white' ? 'frame-moulding-white border-[#E2DCD2]' : activeFinish.mouldingClass
          }`}
          style={{
            backgroundColor: frameFinish === 'white' ? '#FAF8F5' : activeFinish.frameColor,
            outline:
              frameFinish === 'white'
                ? '1px solid var(--frame-white-outline, rgba(226, 220, 210, 0.9))'
                : '1px solid var(--frame-black-outline, rgba(0, 0, 0, 0.85))',
            boxShadow:
              frameFinish === 'black'
                ? 'inset 0 1px 0 rgba(255,255,255,0.08), inset 0 -1px 0 rgba(0,0,0,0.6)'
                : 'inset 0 1px 0 rgba(255,255,255,0.95), inset 0 -1px 0 rgba(0,0,0,0.06), inset 1px 0 0 rgba(255,255,255,0.6), inset -1px 0 0 rgba(0,0,0,0.04)',
          }}
        >
          {/* Corner Bevel & Highlight Accents */}
          <div
            className="absolute top-0 left-0 w-5 h-5 pointer-events-none"
            style={{
              background: `linear-gradient(135deg, ${activeFinish.cornerHighlight} 0%, transparent 60%)`,
            }}
          />
          <div
            className="absolute top-0 right-0 w-5 h-5 pointer-events-none"
            style={{
              background: `linear-gradient(225deg, ${activeFinish.cornerHighlight} 0%, transparent 60%)`,
            }}
          />
          <div
            className="absolute bottom-0 left-0 w-5 h-5 pointer-events-none"
            style={{
              background: `linear-gradient(45deg, ${activeFinish.cornerHighlight} 0%, transparent 60%)`,
            }}
          />
          <div
            className="absolute bottom-0 right-0 w-5 h-5 pointer-events-none"
            style={{
              background: `linear-gradient(315deg, ${activeFinish.cornerHighlight} 0%, transparent 60%)`,
            }}
          />

          {/* Inner Moulding Bevel & Rabbet Depth */}
          <div
            ref={apertureRef}
            tabIndex={imageSrc ? 0 : -1}
            onKeyDown={handleKeyDown}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`group relative w-full h-full overflow-hidden bg-[#FAF7F2] transition-all duration-200 outline-none ${
              imageSrc && crop.fitMode === 'fill'
                ? `touch-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`
                : ''
            }`}
            style={{
              boxShadow: activeFinish.innerRebateShadow,
            }}
            aria-label={
              imageSrc
                ? 'Framed artwork preview. Use arrow keys to reposition crop if zoomed.'
                : 'Blank frame opening. Choose a picture to display.'
            }
          >
            {/* 1. STATE: Artwork Loaded */}
            {imageSrc ? (
              <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
                {renderingMode === 'canvas-backing' ? (
                  <canvas
                    ref={canvasRef}
                    className="w-full h-full object-contain pointer-events-none select-none"
                    style={{ imageRendering: 'auto' }}
                  />
                ) : (
                  <img
                    ref={setImgRef}
                    src={imageSrc}
                    alt="Customer custom framed artwork"
                    decoding="async"
                    className={`pointer-events-none select-none ${
                      isDragging ? 'transition-none' : 'transition-transform duration-150 ease-out'
                    } ${
                      crop.fitMode === 'fill'
                        ? 'w-full h-full object-cover'
                        : 'max-w-full max-h-full object-contain p-4'
                    }`}
                    style={{
                      transform:
                        crop.fitMode === 'fill'
                          ? `scale3d(${crop.zoom}, ${crop.zoom}, 1) translate3d(${crop.x / crop.zoom}%, ${crop.y / crop.zoom}%, 0)`
                          : undefined,
                      transformOrigin: 'center center',
                      willChange: isDragging ? 'transform' : 'auto',
                      imageRendering: 'auto',
                      backfaceVisibility: 'hidden',
                    }}
                    draggable={false}
                  />
                )}

                {/* Subtle Glazing / Acrylic Reflection Sheen */}
                <div
                  className="absolute inset-0 pointer-events-none opacity-40 mix-blend-screen"
                  style={{
                    background:
                      'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 30%, transparent 60%)',
                  }}
                />

                {/* Drag Hint Overlay */}
                {crop.fitMode === 'fill' && !isDragging && (
                  <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-2.5 py-1 bg-[#1F211D]/80 backdrop-blur-xs text-[10px] font-mono tracking-wider uppercase text-[#FAF8F5] rounded-[2px] flex items-center gap-1.5 whitespace-nowrap opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity pointer-events-none">
                    <Move className="w-2.5 h-2.5" />
                    <span>Drag photo to align</span>
                  </div>
                )}
              </div>
            ) : (
              /* 2. STATE: Blank Frame Studio Invitation */
              <div
                onClick={onSelectImageClick}
                className="w-full h-full flex flex-col items-center justify-center p-6 text-center cursor-pointer hover:bg-[#F5F0E8] transition-colors group"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectImageClick();
                  }
                }}
                aria-label="Upload picture to place inside frame"
              >
                {/* Abstract subtle artwork field guide */}
                <div className="w-24 h-32 sm:w-28 sm:h-36 border border-dashed border-[#DED8CC] flex flex-col items-center justify-center p-3 relative group-hover:border-[#1F211D] transition-colors">
                  <Upload className="w-5 h-5 text-[#77766C] group-hover:text-[#1F211D] transition-colors stroke-[1.5] mb-2" />
                  <span className="text-[11px] font-medium text-[#1F211D] leading-tight">
                    Choose Picture
                  </span>
                  <span className="text-[9px] text-[#77766C] font-mono mt-1 whitespace-nowrap">
                    A4 · 21×29.7 cm
                  </span>
                </div>

                <p className="text-xs text-[#77766C] mt-4 max-w-[200px] leading-relaxed">
                  Drop an image here or click to browse from your device
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Small floating actions on the frame */}
        {imageSrc && (
          <div className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 flex items-center gap-1.5 z-20">
            {onOpenInspectModal && (
              <button
                type="button"
                onClick={onOpenInspectModal}
                aria-label="Inspect frame in high resolution"
                title="Inspect large view"
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 p-2 sm:p-1.5 bg-white/90 backdrop-blur-xs border border-stone-300 text-stone-700 hover:text-stone-950 hover:bg-white shadow-xs transition-colors cursor-pointer flex items-center justify-center rounded-[2px]"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Subtle Architectural Dimension Line */}
      <div className="sr-only sm:not-sr-only sm:absolute sm:bottom-1 sm:left-1/2 sm:-translate-x-1/2 text-[10px] font-mono tracking-[0.16em] uppercase text-[#77766C] tabular-nums whitespace-nowrap pointer-events-none">
        ISO A4 · {isPortrait ? '210 × 297 MM' : '297 × 210 MM'}
      </div>
    </div>
  );
};
