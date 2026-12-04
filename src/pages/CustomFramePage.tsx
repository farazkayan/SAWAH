import React, { useState, useRef } from 'react';
import { useRouter, Link } from '../context/RouterContext';
import { useCart } from '../context/CartContext';
import { CUSTOM_FRAME_CONFIG } from '../data/custom-frame-config';
import { storeArtworkBlob, uploadArtworkBlobToB2, generateFramedThumbnail } from '../services/artwork-storage';
import { createDisplayIntermediate } from '../utils/display-pipeline';
import { FramingStudioCanvas } from '../components/custom-frame/FramingStudioCanvas';
import { formatPrice, calculateFramePricing, ADVERTISED_BUNDLE_TIERS } from '../utils/pricing';
import { clampFrameQuantity, normalizeFrameQuantity } from '../utils/catalog';
import { CUSTOM_FRAME_STEPS, CustomFrameStepId, getNextStudioStep } from '../utils/mobile-studio';
import {
  Upload,
  RotateCcw,
  Check,
  X,
  Maximize2,
  ShieldCheck,
  AlertCircle,
  Plus,
  Minus,
  ArrowRight,
} from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';
import { getCustomFrameProductSchema, getCustomFrameStudioSchema } from '../data/seo-config';

interface CropState {
  x: number;
  y: number;
  zoom: number;
  fitMode: 'fill' | 'fit';
}

export const CustomFramePage: React.FC = () => {
  const { navigate } = useRouter();
  const { addItem } = useCart();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imgElementRef = useRef<HTMLImageElement | null>(null);
  const activeCleanupRef = useRef<(() => void) | null>(null);

  // Studio states
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [artworkId, setArtworkId] = useState<string | null>(null);
  const [imageMeta, setImageMeta] = useState<{
    name: string;
    width: number;
    height: number;
    sizeBytes: number;
  } | null>(null);

  const [frameFinish, setFrameFinish] = useState<'black' | 'white'>('black');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [crop, setCrop] = useState<CropState>({
    x: 0,
    y: 0,
    zoom: 1.0,
    fitMode: 'fill',
  });

  const [quantity, setQuantity] = useState<number>(1);
  const [quantityDraft, setQuantityDraft] = useState<string>('1');
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [inspectModalOpen, setInspectModalOpen] = useState(false);
  const [mobileStep, setMobileStep] = useState<CustomFrameStepId>('photo');
  const [isInputFocused, setIsInputFocused] = useState(false);

  React.useEffect(() => {
    setQuantityDraft(String(quantity));
  }, [quantity]);

  // Cleanup object URLs when component unmounts
  React.useEffect(() => {
    return () => {
      if (activeCleanupRef.current) {
        activeCleanupRef.current();
        activeCleanupRef.current = null;
      }
    };
  }, []);

  // Inspect modal Escape key and body scroll lock
  React.useEffect(() => {
    if (!inspectModalOpen) {
      document.body.style.overflow = '';
      return;
    }
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [inspectModalOpen]);

  const pricing = calculateFramePricing(quantity);
  const currentTotal = pricing.subtotal;
  const currentSavings = pricing.savings;

  // Handle incoming image file
  const processImageFile = async (file: File) => {
    setUploadError(null);

    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const hasValidMime = validTypes.includes(file.type.toLowerCase());
    const hasValidExtension = /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!hasValidMime && !(file.type === '' && hasValidExtension)) {
      setUploadError('Please select a JPG, PNG, or WebP image file.');
      return;
    }

    if (file.size > CUSTOM_FRAME_CONFIG.maxUploadSizeBytes) {
      setUploadError('Image size exceeds 25MB. Please choose a smaller image file.');
      return;
    }

    const id = `art_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    try {
      // 1. Generate display intermediate with stepped octave downsampling
      // Tune target to 2048px (optimal for Retina screens up to 2.5x zoom)
      const intermediate = await createDisplayIntermediate(file, {
        maxTargetDimension: 2048,
        colorSpace: 'srgb',
        quality: 0.94,
      });

      // 2. Safely revoke previous preview Object URL to prevent memory accumulation
      if (activeCleanupRef.current) {
        activeCleanupRef.current();
      }
      activeCleanupRef.current = intermediate.cleanup;

      const width = intermediate.naturalWidth;
      const height = intermediate.naturalHeight;
      const suggestedOrientation = width > height ? 'landscape' : 'portrait';

      setImageMeta({
        name: file.name,
        width,
        height,
        sizeBytes: file.size,
      });
      setArtworkId(id);
      setImageSrc(intermediate.displayUrl);
      setOrientation(suggestedOrientation);
      setCrop({
        x: 0,
        y: 0,
        zoom: 1.0,
        fitMode: 'fill',
      });
      setMobileStep((prev) => (prev === 'photo' ? 'frame' : prev));

      // 3. Store AUTHORITATIVE, UNTOUCHED original raw file in IndexedDB & Backblaze B2
      await storeArtworkBlob(id, file);

      uploadArtworkBlobToB2(file, file.name)
        .then((res) => {
          const isUuid = typeof res?.assetId === 'string' &&
            /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(res.assetId.trim());
          if (res?.assetId && !res.isFallback && isUuid) {
            setArtworkId(res.assetId.trim());
          }
        })
        .catch((err) => {
          console.warn('Background B2 artwork upload error:', err);
        });
    } catch (err) {
      console.error('Image processing failed:', err);
      setUploadError('The selected image could not be loaded. Please try another file.');
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      processImageFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processImageFile(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const resetCrop = () => {
    setCrop({
      x: 0,
      y: 0,
      zoom: 1.0,
      fitMode: 'fill',
    });
  };

  // Image resolution quality evaluation
  const getQualityFeedback = () => {
    if (!imageMeta) return null;
    const longEdge = Math.max(imageMeta.width, imageMeta.height);

    if (longEdge >= CUSTOM_FRAME_CONFIG.resolutionThresholds.good) {
      return {
        level: 'good' as const,
        label: 'Optimal Resolution',
        description: `${imageMeta.width}×${imageMeta.height} px · Optimal for A4 print clarity`,
        indicatorColor: 'bg-[#F15B3B]',
      };
    }
    if (longEdge >= CUSTOM_FRAME_CONFIG.resolutionThresholds.acceptable) {
      return {
        level: 'acceptable' as const,
        label: 'Standard Resolution',
        description: `${imageMeta.width}×${imageMeta.height} px · Suitable for gallery display`,
        indicatorColor: 'bg-amber-600',
      };
    }
    return {
      level: 'low' as const,
      label: 'Low Resolution',
      description: `${imageMeta.width}×${imageMeta.height} px · Image may appear soft when printed at A4`,
      indicatorColor: 'bg-stone-500',
    };
  };

  const qualityInfo = getQualityFeedback();

  // Add custom frame to cart
  const handleAddToBag = async () => {
    if (!imageSrc || isAdding) return;
    setIsAdding(true);

    try {
      let thumbnailDataUrl = '';
      if (imgElementRef.current) {
        thumbnailDataUrl = await generateFramedThumbnail(
          imgElementRef.current,
          frameFinish,
          orientation,
          crop
        );
      }

      const orientationLabel = orientation === 'portrait' ? 'Portrait' : 'Landscape';
      const finishLabel = frameFinish === 'black' ? 'Matte Black' : 'Studio White';

      addItem({
        productId: CUSTOM_FRAME_CONFIG.productId,
        variantId: `custom-a4-${frameFinish}-${orientation}`,
        name: `Custom A4 Frame · ${finishLabel}`,
        sizeName: `A4 (${orientationLabel})`,
        dimensions: CUSTOM_FRAME_CONFIG.dimensions,
        price: CUSTOM_FRAME_CONFIG.price,
        quantity,
        imagePath: thumbnailDataUrl || imageSrc,
        frameTone: frameFinish === 'black' ? 'ebonized' : 'neutral',
        isCustomFrame: true,
        frameFinish,
        orientation,
        customArtworkId: (artworkId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(artworkId.trim()))
          ? artworkId.trim()
          : undefined,
        customThumbnailUrl: thumbnailDataUrl || imageSrc,
        customCrop: crop,
        originalImageDimensions: imageMeta
          ? { width: imageMeta.width, height: imageMeta.height }
          : undefined,
      });
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      className={`min-h-[calc(100vh-5rem)] pb-32 lg:pb-28 pt-6 sm:pt-14 transition-colors ${
        isDragOver ? 'bg-[#EBE6DC]' : 'bg-[#F4F0E8]'
      }`}
    >
      <SEOHead
        title="Custom Photo Frames in Dhaka · Upload & Frame Your Photo | SAWAH"
        description="Upload your photograph, preview it live in handcrafted A4 Matte Black or Studio White frames with shatterproof 2mm acrylic, and order in Dhaka with free glossy printing from ৳499."
        canonicalPath="/custom-frame"
        ogType="product"
        ogImage="/images/products/a4-white-portrait.webp"
        ogImageAlt="SAWAH custom A4 photo frame studio preview in Dhaka, Bangladesh"
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Custom Frame Studio', path: '/custom-frame' },
        ]}
        jsonLd={[getCustomFrameStudioSchema(), getCustomFrameProductSchema()]}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/jpg"
        onChange={handleFileInputChange}
        className="hidden"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
        {/* Editorial Introduction */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 mb-5 sm:mb-10 pb-5 sm:pb-6 border-b border-[#DED8CC]">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C] mb-1.5 sm:mb-2">
              <span>CUSTOM STUDIO</span>
              <span className="text-[#F15B3B]">/</span>
              <span>A4 PHOTO FRAMING</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-normal text-[#1F211D] tracking-tight leading-[1.06]">
              Put your photo in the picture.
            </h1>

            {/* Upload Error Banner */}
            {uploadError && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2 rounded-[2px]">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{uploadError}</span>
              </div>
            )}
          </div>

          <div className="text-xs font-mono text-[#77766C] md:text-right space-y-1 shrink-0">
            <span className="block text-[#1F211D] font-medium">
              Glossy A4 Print Included Free
            </span>
            <p className="tabular-nums">
              ৳499 first · ৳400 extra · 2mm Acrylic
            </p>
          </div>
        </div>

        {/* Studio Layout: 2 Columns on Desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10 lg:gap-16 items-start">
          {/* LEFT: Live Interactive Frame Canvas */}
          <div className="lg:col-span-7 lg:sticky lg:top-24 flex flex-col items-center">
            <div className="w-full bg-[#FAF8F5] border border-[#DED8CC] p-3 sm:p-8 flex flex-col items-center justify-center relative min-h-[300px] sm:min-h-[560px] rounded-[2px] shadow-xs">
              <FramingStudioCanvas
                imageSrc={imageSrc}
                frameFinish={frameFinish}
                orientation={orientation}
                crop={crop}
                onCropChange={setCrop}
                onSelectImageClick={() => fileInputRef.current?.click()}
                onOpenInspectModal={() => setInspectModalOpen(true)}
                imgRef={imgElementRef}
              />

              {imageSrc && (
                <div className="mt-3 sm:mt-4 flex items-center gap-4 text-xs">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[40px] px-2 text-[#1F211D] hover:text-[#F15B3B] underline underline-offset-4 cursor-pointer font-medium inline-flex items-center"
                  >
                    Replace photo
                  </button>
                  <span className="text-[#DED8CC]">·</span>
                  <button
                    type="button"
                    onClick={() => setInspectModalOpen(true)}
                    className="min-h-[40px] px-2 text-[#1F211D] hover:text-[#F15B3B] underline underline-offset-4 inline-flex items-center gap-1 cursor-pointer font-medium"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Inspect large</span>
                  </button>
                </div>
              )}
            </div>

            {/* Quality Indicator under Preview */}
            {qualityInfo && (
              <div className="mt-3 w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#FAF8F5] border border-[#DED8CC] text-xs text-[#77766C] rounded-[2px]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2 h-2 rounded-[1px] shrink-0 ${qualityInfo.indicatorColor}`} />
                  <span className="font-semibold text-[#1F211D] truncate">{qualityInfo.label}</span>
                  <span className="hidden sm:inline text-[#DED8CC]">·</span>
                  <span className="hidden sm:inline tabular-nums">{qualityInfo.description}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[10px] text-[#77766C] uppercase">
                    A4 Print Ready
                  </span>
                  <Link
                    href="/framing-guide#resolution"
                    className="font-mono text-[10px] text-[#F15B3B] underline hover:text-[#1F211D] transition-colors"
                  >
                    DPI Guide ↗
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: Controls & Purchase Actions */}
          <div className="lg:col-span-5 space-y-5 sm:space-y-7">
            {/* Mobile Step Switcher (<lg only) */}
            <nav
              className="lg:hidden grid grid-cols-3 gap-1.5 bg-[#EBE6DC] p-1 border border-[#DED8CC] rounded-[2px]"
              aria-label="Custom studio steps"
            >
              {CUSTOM_FRAME_STEPS.map((step) => {
                const isActive = mobileStep === step.id;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setMobileStep(step.id)}
                    className={`min-h-[42px] px-2 text-[11px] font-mono font-medium rounded-[1px] transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#1F211D] text-[#F4F0E8] shadow-xs'
                        : 'text-[#1F211D]/75 hover:text-[#1F211D]'
                    }`}
                  >
                    {step.shortLabel}
                  </button>
                );
              })}
            </nav>

            {/* STEP 2 on Mobile: Frame Finish & Orientation (Always visible on lg+) */}
            <div className={mobileStep === 'frame' ? 'block space-y-5' : 'hidden lg:block space-y-7'}>
              {/* 1. Frame Finish Selection */}
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <span className="index-label text-[#1F211D]">
                    FRAME FINISH
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {CUSTOM_FRAME_CONFIG.finishes.map((f) => {
                    const isSelected = frameFinish === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFrameFinish(f.id)}
                        className={`p-3.5 min-h-[48px] border text-left flex items-center gap-3 transition-all cursor-pointer rounded-[2px] ${
                          isSelected
                            ? 'border-[#1F211D] bg-[#1F211D] text-white ring-1 ring-[#1F211D]'
                            : 'border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] hover:border-[#1F211D]'
                        }`}
                      >
                        <span
                          data-swatch={f.id}
                          className={`w-5 h-5 rounded-[1px] shrink-0 border shadow-xs flex items-center justify-center ${
                            f.id === 'black'
                              ? 'bg-[#181615] border-black'
                              : 'bg-white border-[#DED8CC] swatch-white'
                          }`}
                        >
                          {isSelected && (
                            <Check
                              className={`w-3.5 h-3.5 ${
                                f.id === 'black' ? 'text-white' : 'text-[#1F211D]'
                              }`}
                            />
                          )}
                        </span>

                        <div className="min-w-0">
                          <span className="block text-xs font-semibold">
                            {f.label}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Orientation Selection */}
              <div className="space-y-2.5">
                <span className="index-label text-[#1F211D] block">
                  ORIENTATION
                </span>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setOrientation('portrait')}
                    className={`min-h-[48px] py-3 px-3 border text-xs font-medium text-center transition-all cursor-pointer rounded-[2px] ${
                      orientation === 'portrait'
                        ? 'border-[#1F211D] bg-[#1F211D] text-white'
                        : 'border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] hover:border-[#1F211D]'
                    }`}
                  >
                    Portrait (210 × 297 mm)
                  </button>

                  <button
                    type="button"
                    onClick={() => setOrientation('landscape')}
                    className={`min-h-[48px] py-3 px-3 border text-xs font-medium text-center transition-all cursor-pointer rounded-[2px] ${
                      orientation === 'landscape'
                        ? 'border-[#1F211D] bg-[#1F211D] text-white'
                        : 'border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] hover:border-[#1F211D]'
                    }`}
                  >
                    Landscape (297 × 210 mm)
                  </button>
                </div>
              </div>
            </div>

            {/* STEP 1 on Mobile: Photo Selection & Upload (Shown when mobileStep === 'photo', and on lg+ when !imageSrc) */}
            <div className={mobileStep === 'photo' ? (imageSrc ? 'lg:hidden space-y-3' : 'block space-y-3') : 'hidden'}>
              {imageSrc ? (
                <div className="p-4 border border-[#DED8CC] bg-[#FAF8F5] space-y-3 rounded-[2px]">
                  <span className="index-label text-[#1F211D] block">
                    STEP 1: PHOTO READY
                  </span>
                  {imageMeta && (
                    <p className="text-xs text-[#77766C] leading-relaxed">
                      Loaded <strong className="text-[#1F211D]">{imageMeta.name}</strong> ({imageMeta.width}×{imageMeta.height} px).
                    </p>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 min-h-[44px] py-2.5 border border-[#DED8CC] bg-white text-[#1F211D] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:border-[#1F211D] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Choose Different Photo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileStep('frame')}
                      className="flex-1 min-h-[44px] py-2.5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Next: Frame Style</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-5 border border-[#DED8CC] bg-[#FAF8F5] space-y-3 rounded-[2px]">
                  <span className="index-label text-[#1F211D] block">
                    STEP 1: SELECT YOUR PHOTO
                  </span>
                  <p className="text-xs text-[#77766C] leading-relaxed">
                    Upload any digital photograph from your phone or computer. We will size, print, and hand-mount it to true A4 proportions.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full min-h-[48px] py-3.5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <Upload className="w-4 h-4 stroke-[1.75]" />
                    <span>Choose Your Picture</span>
                  </button>
                </div>
              )}
            </div>

            {/* STEP 3 on Mobile: Picture Alignment, Quantity & Order Summary (Always visible on lg+) */}
            <div className={mobileStep === 'adjust' ? 'block space-y-6' : 'hidden lg:block space-y-7'}>
              {/* 3. Image Adjustment Controls (if image loaded) */}
              {imageSrc && (
                <div className="space-y-4 pt-2 lg:pt-3 lg:border-t lg:border-[#DED8CC]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="index-label text-[#1F211D]">
                      PICTURE ALIGNMENT
                    </span>
                    <button
                      type="button"
                      onClick={resetCrop}
                      className="min-h-[36px] px-2 text-xs text-[#77766C] hover:text-[#1F211D] flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  </div>

                  {/* Fit Mode Toggle */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setCrop({ ...crop, fitMode: 'fill' })}
                      className={`min-h-[44px] py-2 px-3 border text-center transition-colors cursor-pointer rounded-[2px] ${
                        crop.fitMode === 'fill'
                          ? 'border-[#1F211D] bg-[#1F211D] font-medium text-white'
                          : 'border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] hover:border-[#1F211D]'
                      }`}
                    >
                      Fill Aperture
                    </button>
                    <button
                      type="button"
                      onClick={() => setCrop({ ...crop, fitMode: 'fit' })}
                      className={`min-h-[44px] py-2 px-3 border text-center transition-colors cursor-pointer rounded-[2px] ${
                        crop.fitMode === 'fit'
                          ? 'border-[#1F211D] bg-[#1F211D] font-medium text-white'
                          : 'border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] hover:border-[#1F211D]'
                      }`}
                    >
                      Fit Entire Photo
                    </button>
                  </div>

                  {/* Zoom Slider with +/- Touch Buttons */}
                  {crop.fitMode === 'fill' && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs text-[#77766C]">
                        <span>Zoom Crop</span>
                        <span className="font-mono text-[11px] text-[#1F211D] font-semibold">{crop.zoom.toFixed(1)}×</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setCrop({ ...crop, zoom: Math.max(1.0, Number((crop.zoom - 0.1).toFixed(2))) })}
                          disabled={crop.zoom <= 1.0}
                          aria-label="Zoom out"
                          className="w-11 h-11 border border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] flex items-center justify-center rounded-[2px] disabled:opacity-30 cursor-pointer shrink-0"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="range"
                          min="1.0"
                          max="2.5"
                          step="0.05"
                          value={crop.zoom}
                          onChange={(e) =>
                            setCrop({ ...crop, zoom: parseFloat(e.target.value) })
                          }
                          aria-label="Zoom level"
                          className="w-full h-11 bg-transparent appearance-none cursor-pointer accent-[#1F211D]"
                        />
                        <button
                          type="button"
                          onClick={() => setCrop({ ...crop, zoom: Math.min(2.5, Number((crop.zoom + 0.1).toFixed(2))) })}
                          disabled={crop.zoom >= 2.5}
                          aria-label="Zoom in"
                          className="w-11 h-11 border border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] flex items-center justify-center rounded-[2px] disabled:opacity-30 cursor-pointer shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-[#77766C]">
                        Drag the photo inside the frame window to re-center.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* 4. Frame Quantity & Bundle Selector */}
              <div className="space-y-3 pt-2 border-t border-[#DED8CC]">
                <div className="flex items-center justify-between text-xs">
                  <span className="index-label text-[#1F211D]">
                    QUANTITY &amp; BUNDLE
                  </span>
                  <span className="text-[#77766C] font-mono text-[11px]">
                    {quantity} {quantity === 1 ? 'frame' : 'frames'} · Total {formatPrice(currentTotal)}
                  </span>
                </div>

                {/* Quick Picks for Advertised Tiers */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {([1, 2, 3, 4] as const).map((qty) => {
                    const isSelected = quantity === qty;
                    const bundlePrice = ADVERTISED_BUNDLE_TIERS[qty];
                    return (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setQuantity(qty)}
                        className={`p-2.5 min-h-[48px] text-center border transition-all cursor-pointer rounded-[2px] ${
                          isSelected
                            ? 'border-[#1F211D] bg-[#1F211D] text-white font-semibold'
                            : 'border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] hover:border-[#1F211D]'
                        }`}
                      >
                        <span className={`block text-[11px] font-mono ${isSelected ? 'text-[#DED8CC]' : 'text-[#77766C]'}`}>
                          {qty} {qty === 1 ? 'piece' : 'pieces'}
                        </span>
                        <span className="block text-xs font-serif font-normal mt-0.5">
                          {formatPrice(bundlePrice)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Stepper with directly editable numeric input (no 4-frame cap) */}
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-[#77766C]">Adjust quantity:</span>
                  <div className="flex items-center border border-[#DED8CC] bg-white h-11 rounded-[2px]">
                    <button
                      type="button"
                      onClick={() => setQuantity(clampFrameQuantity(quantity - 1, 1, 999))}
                      disabled={quantity <= 1}
                      aria-label="Decrease quantity"
                      className="w-11 h-full flex items-center justify-center text-[#1F211D] hover:bg-[#F4F0E8] disabled:opacity-30 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="999"
                      value={quantityDraft}
                      onFocus={() => setIsInputFocused(true)}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setQuantityDraft(raw);
                        const normalized = normalizeFrameQuantity(raw, 999);
                        if (normalized !== null) {
                          setQuantity(normalized);
                        }
                      }}
                      onBlur={() => {
                        setIsInputFocused(false);
                        const normalized = normalizeFrameQuantity(quantityDraft, 999);
                        if (normalized !== null) {
                          setQuantity(normalized);
                          setQuantityDraft(String(normalized));
                        } else {
                          setQuantityDraft(String(quantity));
                        }
                      }}
                      aria-label="Frame quantity"
                      className="w-12 text-center text-base sm:text-xs font-mono font-semibold text-[#1F211D] tabular-nums focus:outline-hidden py-1 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <button
                      type="button"
                      onClick={() => setQuantity(clampFrameQuantity(quantity + 1, 1, 999))}
                      disabled={quantity >= 999}
                      aria-label="Increase quantity"
                      className="w-11 h-full flex items-center justify-center text-[#1F211D] hover:bg-[#F4F0E8] disabled:opacity-30 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Bundle Deal Explanatory Card */}
                <div className="p-3.5 bg-[#FAF8F5] border border-[#DED8CC] text-xs text-[#1F211D] space-y-1 rounded-[2px]">
                  <div className="flex items-baseline justify-between font-medium text-[11px]">
                    <span>More frames. Better value.</span>
                    {currentSavings > 0 && (
                      <span className="text-[#F15B3B] font-semibold font-mono">
                        You save {formatPrice(currentSavings)}
                      </span>
                    )}
                  </div>
                  <p className="text-[#77766C] leading-relaxed text-[11px]">
                    ৳499 for your first frame. Each additional frame is ৳400 (Save ৳99 on each extra frame). Custom photo mounting is included free.
                  </p>
                </div>
              </div>

              {/* 5. Summary & Add to Bag */}
              <div className="pt-4 border-t border-[#DED8CC] space-y-4">
                <div className="flex items-baseline justify-between">
                  <div>
                    <h3 className="font-serif text-2xl font-normal text-[#1F211D]">
                      Custom A4 Frame
                    </h3>
                    <p className="text-xs text-[#77766C] mt-0.5 font-mono">
                      {frameFinish === 'black' ? 'Matte Black' : 'Studio White'} ·{' '}
                      {orientation === 'portrait' ? 'Portrait' : 'Landscape'} · Qty {quantity}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="font-serif text-3xl font-normal text-[#1F211D] tabular-nums">
                      {formatPrice(currentTotal)}
                    </span>
                    <span className="block text-[10px] text-[#77766C] font-mono">
                      {quantity === 1 ? 'Frame + Photo Print' : `Total for ${quantity} pieces`}
                    </span>
                  </div>
                </div>

                {imageSrc ? (
                  <button
                    type="button"
                    onClick={handleAddToBag}
                    disabled={isAdding}
                    className="w-full min-h-[48px] py-4 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shadow-xs"
                  >
                    <span>{isAdding ? 'Preparing Frame...' : 'Add to Bag'}</span>
                    <span className="font-mono ml-1 tabular-nums">· {formatPrice(currentTotal)} ({quantity} {quantity === 1 ? 'frame' : 'frames'})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full min-h-[48px] py-4 border border-[#1F211D] bg-[#FAF8F5] text-[#1F211D] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D] hover:text-white transition-colors cursor-pointer"
                  >
                    Upload Picture to Continue
                  </button>
                )}

                <div className="pt-1 flex items-center gap-2 text-xs text-[#77766C]">
                  <ShieldCheck className="w-4 h-4 text-[#F15B3B] shrink-0" />
                  <span>Handcrafted with care by Sawah · Shatterproof acrylic front protection · Handcrafted and assembled with care in Dhaka</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Contextual Mobile Sticky Action Bar (<lg only) */}
      {!inspectModalOpen && !isInputFocused && (
        <div
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 pb-safe bg-[#FAF8F5]/95 backdrop-blur-md border-t border-[#DED8CC] px-4 py-2.5 flex items-center justify-between gap-3 shadow-lg"
          data-testid="mobile-studio-sticky-bar"
        >
          <div className="min-w-0">
            <span className="block font-serif text-xl leading-none text-[#1F211D] tabular-nums">
              {formatPrice(currentTotal)}
            </span>
            <span className="block text-[10px] font-mono text-[#77766C] uppercase tracking-wider truncate mt-0.5">
              {frameFinish === 'black' ? 'Black' : 'White'} · {orientation === 'portrait' ? 'Portrait' : 'Landscape'} · {quantity} {quantity === 1 ? 'pc' : 'pcs'}
            </span>
          </div>

          {!imageSrc ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Photo</span>
            </button>
          ) : mobileStep !== 'adjust' ? (
            <button
              type="button"
              onClick={() => setMobileStep(getNextStudioStep(mobileStep))}
              className="min-h-[44px] px-4 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <span>{mobileStep === 'photo' ? 'Next: Frame' : 'Next: Align & Order'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleAddToBag}
              disabled={isAdding}
              className="min-h-[44px] px-5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] flex items-center justify-center gap-2 disabled:opacity-50 shrink-0 cursor-pointer"
            >
              <span>{isAdding ? 'Preparing...' : 'Add to Bag'}</span>
            </button>
          )}
        </div>
      )}

      {/* Inspect Large View Modal */}
      {inspectModalOpen && imageSrc && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-black/60 backdrop-blur-sm"
          onClick={() => setInspectModalOpen(false)}
        >
          <div
            className="relative w-full max-w-4xl max-h-[90dvh] overflow-y-auto bg-[#F4F0E8] p-5 sm:p-10 shadow-2xl flex flex-col items-center border border-[#DED8CC] rounded-[2px]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setInspectModalOpen(false)}
              aria-label="Close inspection preview"
              className="absolute top-3 right-3 w-11 h-11 flex items-center justify-center text-[#77766C] hover:text-[#1F211D] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center mb-4 sm:mb-6 pt-2">
              <span className="index-label text-[#77766C] block">
                STUDIO INSPECTION PREVIEW
              </span>
              <h3 className="font-serif text-xl sm:text-2xl font-normal text-[#1F211D] mt-1">
                Custom A4 Frame · {frameFinish === 'black' ? 'Matte Black' : 'Studio White'}
              </h3>
            </div>

            <div className="max-w-md sm:max-w-lg w-full">
              <FramingStudioCanvas
                imageSrc={imageSrc}
                frameFinish={frameFinish}
                orientation={orientation}
                crop={crop}
                onCropChange={setCrop}
                onSelectImageClick={() => {
                  setInspectModalOpen(false);
                  fileInputRef.current?.click();
                }}
              />
            </div>

            <div className="mt-5 sm:mt-6 flex items-center gap-4">
              <button
                type="button"
                onClick={() => setInspectModalOpen(false)}
                className="min-h-[44px] px-6 py-3 bg-[#1F211D] text-white text-xs font-semibold uppercase tracking-wider rounded-[2px] hover:bg-[#1F211D]/90 transition-colors cursor-pointer"
              >
                Continue Customizing
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
