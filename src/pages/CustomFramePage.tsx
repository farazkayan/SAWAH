import React, { useEffect, useRef, useState } from 'react';
import { useRouter, Link } from '../context/RouterContext';
import { useCart } from '../context/CartContext';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { CUSTOM_FRAME_CONFIG } from '../data/custom-frame-config';
import { storeArtworkBlob, uploadArtworkBlobToB2, generateFramedThumbnail } from '../services/artwork-storage';
import { isSupabaseConfigured } from '../services/supabase';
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

const ARTWORK_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type PhotoUploadStatus = 'idle' | 'uploading' | 'ready' | 'failed';

export const CustomFramePage: React.FC = () => {
  const { navigate } = useRouter();
  const { addItem } = useCart();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imgElementRef = useRef<HTMLImageElement | null>(null);
  const activeCleanupRef = useRef<(() => void) | null>(null);
  // Identifies the photo currently on screen, so a slow upload of a replaced photo is ignored
  const photoTokenRef = useRef(0);
  const uploadRef = useRef<{ file: File; promise: Promise<string | null> } | null>(null);

  // Studio states
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<PhotoUploadStatus>('idle');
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
  const inspectRef = useRef<HTMLDivElement>(null);
  useDialogFocus(inspectRef, inspectModalOpen);
  const [mobileStep, setMobileStep] = useState<CustomFrameStepId>('photo');
  const [isInputFocused, setIsInputFocused] = useState(false);

  useEffect(() => {
    setQuantityDraft(String(quantity));
  }, [quantity]);

  // Cleanup object URLs when component unmounts
  useEffect(() => {
    return () => {
      if (activeCleanupRef.current) {
        activeCleanupRef.current();
        activeCleanupRef.current = null;
      }
    };
  }, []);

  // Inspect modal Escape key and body scroll lock
  useEffect(() => {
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

  /** Sends the print-quality photo to private storage. Resolves to its ID, or null if it could not be saved. */
  const startPhotoUpload = (file: File, token: number): Promise<string | null> => {
    setUploadStatus('uploading');
    const promise = uploadArtworkBlobToB2(file, file.name)
      .then((res) => {
        const id = res?.assetId?.trim();
        return id && !res.isFallback && ARTWORK_UUID.test(id) ? id : null;
      })
      .catch((err) => {
        console.warn('Photo upload error:', err);
        return null;
      })
      .then((id) => {
        if (photoTokenRef.current === token) {
          setUploadStatus(id ? 'ready' : 'failed');
        }
        return id;
      });
    uploadRef.current = { file, promise };
    return promise;
  };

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
    const token = ++photoTokenRef.current;

    try {
      // 1. Generate display intermediate with stepped octave downsampling
      // Tune target to 2048px (optimal for Retina screens up to 2.5x zoom)
      const intermediate = await createDisplayIntermediate(file, {
        maxTargetDimension: 2048,
        colorSpace: 'srgb',
        quality: 0.94,
      });

      // The customer already picked another photo while this one was decoding
      if (photoTokenRef.current !== token) {
        intermediate.cleanup();
        return;
      }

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
      startPhotoUpload(file, token);
      await storeArtworkBlob(id, file).catch(() => {});
    } catch (err) {
      if (photoTokenRef.current !== token) return;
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
        label: 'Sharp at A4',
        description: `${imageMeta.width}×${imageMeta.height} px`,
        indicatorColor: 'bg-emerald-600',
      };
    }
    if (longEdge >= CUSTOM_FRAME_CONFIG.resolutionThresholds.acceptable) {
      return {
        level: 'acceptable' as const,
        label: 'Good at A4',
        description: `${imageMeta.width}×${imageMeta.height} px`,
        indicatorColor: 'bg-amber-500',
      };
    }
    return {
      level: 'low' as const,
      label: 'This photo may print blurry',
      description: `At ${imageMeta.width}×${imageMeta.height} px it is small for A4. Use a larger copy if you have one.`,
      indicatorColor: 'bg-red-600',
    };
  };

  const qualityInfo = getQualityFeedback();

  // Add custom frame to cart
  const handleAddToBag = async () => {
    if (!imageSrc || isAdding) return;
    setIsAdding(true);
    setUploadError(null);

    try {
      // Never put a frame in the bag without the print-quality photo behind it.
      const token = photoTokenRef.current;
      const upload = uploadRef.current;
      let savedArtworkId = upload ? await upload.promise : null;
      if (!savedArtworkId && upload && isSupabaseConfigured()) {
        savedArtworkId = await startPhotoUpload(upload.file, token);
      }
      if (photoTokenRef.current !== token) return; // photo was replaced while waiting
      if (!savedArtworkId && isSupabaseConfigured()) {
        setUploadError('We could not save your photo. Check your connection, then press Add to Bag again.');
        return;
      }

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
        customArtworkId: savedArtworkId ?? undefined,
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

          <p className="text-[15px] text-[#6B695E] leading-relaxed md:text-right md:max-w-xs shrink-0 tabular-nums">
            ৳499 with a glossy A4 print included. Extra frames are ৳400 each.
          </p>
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
              <div className="mt-3 w-full flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#FAF8F5] border border-[#DED8CC] text-xs text-[#6B695E] rounded-[2px]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2 h-2 rounded-[1px] shrink-0 ${qualityInfo.indicatorColor}`} />
                  <p className="text-sm">
                    <span className="font-semibold text-[#1F211D]">{qualityInfo.label}</span>{' '}
                    <span className={`tabular-nums ${qualityInfo.level === 'low' ? '' : 'hidden sm:inline'}`}>
                      {qualityInfo.description}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href="/framing-guide#resolution"
                    className="text-sm text-[#1F211D] underline underline-offset-4 hover:text-[#F15B3B] transition-colors"
                  >
                    Photo size guide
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
                    className={`min-h-[42px] px-2 text-xs font-mono font-medium rounded-[1px] transition-colors cursor-pointer ${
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

            {/* STEP 1 on Mobile: Photo Selection & Upload (Shown when mobileStep === 'photo', and on lg+ when !imageSrc) */}
            <div className={mobileStep === 'photo' ? (imageSrc ? 'lg:hidden space-y-3' : 'block space-y-3') : 'hidden'}>
              {imageSrc ? (
                <div className="p-4 border border-[#DED8CC] bg-[#FAF8F5] space-y-3 rounded-[2px]">
                  <span className="index-label text-[#1F211D] block">
                    Your photo is ready
                  </span>
                  {imageMeta && (
                    <p className="text-xs text-[#6B695E] leading-relaxed">
                      Loaded <strong className="text-[#1F211D]">{imageMeta.name}</strong> ({imageMeta.width}×{imageMeta.height} px).
                    </p>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 min-h-[44px] py-2.5 border border-[#DED8CC] bg-white text-[#1F211D] text-sm font-semibold rounded-[2px] hover:border-[#1F211D] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Change photo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileStep('frame')}
                      className="flex-1 min-h-[44px] py-2.5 bg-[#1F211D] text-[#F4F0E8] text-sm font-semibold rounded-[2px] hover:bg-[#1F211D]/90 transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Next: frame</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-5 border border-[#DED8CC] bg-[#FAF8F5] space-y-3 rounded-[2px]">
                  <span className="index-label text-[#1F211D] block">
                    Start with your photo
                  </span>
                  <p className="text-sm text-[#6B695E] leading-relaxed">
                    Use a JPG, PNG or WebP from your phone or computer. You can move and zoom it in the frame before you order.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="hidden lg:flex w-full min-h-[48px] py-3.5 bg-[#1F211D] text-[#F4F0E8] text-sm font-semibold rounded-[2px] hover:bg-[#F15B3B] hover:text-white transition-colors items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <Upload className="w-4 h-4 stroke-[1.75]" />
                    <span>Choose a photo</span>
                  </button>
                </div>
              )}
            </div>

            {/* STEP 2 on Mobile: Frame Finish & Orientation (Always visible on lg+) */}
            <div className={mobileStep === 'frame' ? 'block space-y-5' : 'hidden lg:block space-y-7'}>
              {/* 1. Frame Finish Selection */}
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <span className="index-label text-[#1F211D]">
                    Frame colour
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
                  Orientation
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
                    Portrait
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
                    Landscape
                  </button>
                </div>
              </div>
            </div>

            {/* STEP 3 on Mobile: Picture Alignment, Quantity & Order Summary (Always visible on lg+) */}
            <div className={mobileStep === 'adjust' ? 'block space-y-6' : 'hidden lg:block space-y-7'}>
              {/* 3. Image Adjustment Controls (if image loaded) */}
              {imageSrc && (
                <div className="space-y-4 pt-2 lg:pt-3 lg:border-t lg:border-[#DED8CC]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="index-label text-[#1F211D]">
                      Position your photo
                    </span>
                    <button
                      type="button"
                      onClick={resetCrop}
                      className="min-h-[36px] px-2 text-xs text-[#6B695E] hover:text-[#1F211D] flex items-center gap-1 cursor-pointer"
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
                      Fill the frame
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
                      Show whole photo
                    </button>
                  </div>

                  {/* Zoom Slider with +/- Touch Buttons */}
                  {crop.fitMode === 'fill' && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs text-[#6B695E]">
                        <span>Zoom</span>
                        <span className="font-mono text-xs text-[#1F211D] font-semibold">{crop.zoom.toFixed(1)}×</span>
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
                          className="w-full h-11 cursor-pointer accent-[#1F211D] dark:accent-[#F5F0DC]"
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
                      <p className="text-xs text-[#6B695E]">
                        Drag the photo in the frame to move it.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* 4. Frame Quantity & Bundle Selector */}
              <div className="space-y-3 pt-2 border-t border-[#DED8CC]">
                <div className="flex items-center justify-between text-xs">
                  <span className="index-label text-[#1F211D]">
                    How many frames?
                  </span>
                </div>

                {/* Quick Picks for Advertised Tiers */}
                <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                  {([1, 2, 3, 4] as const).map((qty) => {
                    const isSelected = quantity === qty;
                    const bundlePrice = ADVERTISED_BUNDLE_TIERS[qty];
                    return (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setQuantity(qty)}
                        className={`py-2.5 px-1 min-h-[52px] text-center border transition-all cursor-pointer rounded-[2px] ${
                          isSelected
                            ? 'border-[#1F211D] bg-[#1F211D] text-white font-semibold'
                            : 'border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] hover:border-[#1F211D]'
                        }`}
                      >
                        <span className={`block text-xs ${isSelected ? 'opacity-80' : 'text-[#6B695E]'}`}>
                          {qty} {qty === 1 ? 'frame' : 'frames'}
                        </span>
                        <span className="block text-sm font-semibold tabular-nums mt-0.5">
                          {formatPrice(bundlePrice)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Stepper with directly editable numeric input (no 4-frame cap) */}
                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm text-[#6B695E]">Or choose a number</span>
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

                {currentSavings > 0 && (
                  <p className="text-sm text-[#6B695E] tabular-nums">
                    You save {formatPrice(currentSavings)} on {quantity} frames.
                  </p>
                )}
              </div>

              {/* 5. Summary & Add to Bag */}
              <div className="pt-4 border-t border-[#DED8CC] space-y-4">
                <div className="flex items-baseline justify-between">
                  <div>
                    <h3 className="font-serif text-2xl font-normal text-[#1F211D]">
                      Your A4 frame
                    </h3>
                    <p className="text-sm text-[#6B695E] mt-0.5">
                      {frameFinish === 'black' ? 'Matte black' : 'Studio white'},{' '}
                      {orientation === 'portrait' ? 'portrait' : 'landscape'}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="font-serif text-3xl font-normal text-[#1F211D] tabular-nums">
                      {formatPrice(currentTotal)}
                    </span>
                    <span className="block text-sm text-[#6B695E]">
                      {quantity === 1 ? 'frame and print' : `for ${quantity} frames`}
                    </span>
                  </div>
                </div>

                {imageSrc ? (
                  <button
                    type="button"
                    onClick={handleAddToBag}
                    disabled={isAdding}
                    className="w-full min-h-[48px] py-4 bg-[#1F211D] text-[#F4F0E8] text-sm font-semibold rounded-[2px] hover:bg-[#F15B3B] hover:text-white transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shadow-xs"
                  >
                    <span>{isAdding ? (uploadStatus === 'uploading' ? 'Saving your photo…' : 'Preparing frame…') : 'Add to bag'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full min-h-[48px] py-4 border border-[#1F211D] bg-[#FAF8F5] text-[#1F211D] text-sm font-semibold rounded-[2px] hover:bg-[#1F211D] hover:text-white transition-colors cursor-pointer"
                  >
                    Choose a photo to continue
                  </button>
                )}

                <p className="text-sm text-[#6B695E] leading-relaxed">
                  Shatterproof acrylic front, handcrafted in Dhaka. Pay in cash on delivery.
                </p>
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
            <span className="block text-[11px] font-mono text-[#6B695E] truncate mt-0.5">
              {frameFinish === 'black' ? 'Black' : 'White'} · {orientation === 'portrait' ? 'Portrait' : 'Landscape'} · {quantity} {quantity === 1 ? 'pc' : 'pcs'}
            </span>
          </div>

          {!imageSrc ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 bg-[#1F211D] text-[#F4F0E8] text-sm font-semibold rounded-[2px] flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Choose a photo</span>
            </button>
          ) : mobileStep !== 'adjust' ? (
            <button
              type="button"
              onClick={() => setMobileStep(getNextStudioStep(mobileStep))}
              className="min-h-[44px] px-4 bg-[#1F211D] text-[#F4F0E8] text-sm font-semibold rounded-[2px] flex items-center justify-center gap-2 shrink-0 cursor-pointer"
            >
              <span>{mobileStep === 'photo' ? 'Next: frame' : 'Next: position'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleAddToBag}
              disabled={isAdding}
              className="min-h-[44px] px-5 bg-[#1F211D] text-[#F4F0E8] text-sm font-semibold rounded-[2px] flex items-center justify-center gap-2 disabled:opacity-50 shrink-0 cursor-pointer"
            >
              <span>{isAdding ? (uploadStatus === 'uploading' ? 'Saving photo…' : 'Preparing…') : 'Add to bag'}</span>
            </button>
          )}
        </div>
      )}

      {/* Inspect Large View Modal */}
      {inspectModalOpen && imageSrc && (
        <div
          ref={inspectRef}
          role="dialog"
          aria-modal="true"
          aria-label="Large preview"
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
              className="absolute top-3 right-3 w-11 h-11 flex items-center justify-center text-[#6B695E] hover:text-[#1F211D] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center mb-4 sm:mb-6 pt-2">
              <h3 className="font-serif text-xl sm:text-2xl font-normal text-[#1F211D] mt-1">
                {frameFinish === 'black' ? 'Matte black' : 'Studio white'} A4 frame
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
                className="min-h-[44px] px-6 py-3 bg-[#1F211D] text-white text-sm font-semibold rounded-[2px] hover:bg-[#1F211D]/90 transition-colors cursor-pointer"
              >
                Back to editing
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
