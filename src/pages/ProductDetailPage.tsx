import React, { useState, useEffect, useRef } from 'react';
import { useRouter, Link } from '../context/RouterContext';
import { Collection, Product } from '../types';
import { getProductBySlug, getRelatedProducts, getProducts, getCollections, subscribeToCatalog } from '../services/product-service';
import { useCart } from '../context/CartContext';
import { FramePreview } from '../components/ui/FramePreview';
import { ProductCard } from '../components/product/ProductCard';
import { formatPrice, calculateFramePricing, ADVERTISED_BUNDLE_TIERS } from '../utils/pricing';
import { getProductMediaUrl } from '../utils/media';
import { clampFrameQuantity, getDisplayProductTitle, isStarterFrameProduct, normalizeFrameQuantity } from '../utils/catalog';
import { buildProductAltText, buildProductSeoMeta } from '../utils/seo-content';
import { Plus, Minus, Check, ChevronDown, Maximize2, X, ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';
import { getProductSchema } from '../data/seo-config';

export const ProductDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { navigate } = useRouter();
  const { addItem } = useCart();
  const primaryCtaRef = useRef<HTMLDivElement | null>(null);

  const [product, setProduct] = useState<Product | null>(null);
  const [parentCollection, setParentCollection] = useState<Collection | null>(null);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState<string>('');
  const [selectedFinish, setSelectedFinish] = useState<'black' | 'white'>('black');

  const [quantity, setQuantity] = useState<number>(1);
  const [quantityDraft, setQuantityDraft] = useState<string>('1');
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [expandedRawView, setExpandedRawView] = useState(false);
  const [showMobileStickyCta, setShowMobileStickyCta] = useState(false);

  // Progressive disclosure accordions
  const [openSection, setOpenSection] = useState<'specs' | 'dimensions' | 'delivery' | 'care' | null>('specs');

  useEffect(() => {
    setQuantityDraft(String(quantity));
  }, [quantity]);

  useEffect(() => {
    let cancelled = false;
    async function loadData(silent = false) {
      if (!silent) {
        setLoading(true);
        setQuantity(1);
        setQuantityDraft('1');
        setAddedFeedback(false);
        setIsExpanded(false);
        setExpandedRawView(false);
        setActiveImage('');
      }

      try {
        const [prods, prod, cols] = await Promise.all([
          getProducts(),
          getProductBySlug(slug),
          getCollections(),
        ]);
        if (cancelled) return;
        setAllProducts(prods);

        if (prod) {
          setProduct(prod);
          const gallery = [prod.imagePath, ...(prod.detailImages || [])].filter(Boolean);
          setActiveImage((prev) => (silent && prev && gallery.includes(prev) ? prev : prod.imagePath));
          const matchedCollection =
            cols.find(
              (c) =>
                Array.isArray(c.productIds) &&
                (c.productIds.includes(prod.id) || c.productIds.includes(prod.slug))
            ) || null;
          setParentCollection(matchedCollection);
          const colors = prod.availableColors && prod.availableColors.length > 0
            ? prod.availableColors
            : [prod.finish || 'black'];
          setSelectedFinish((prev) =>
            silent && colors.includes(prev)
              ? prev
              : colors.includes(prod.finish)
              ? prod.finish
              : colors[0]
          );

          const rel = await getRelatedProducts(prod.id, 3);
          if (!cancelled) {
            setRelated(rel);
          }
        } else {
          setProduct(null);
          setParentCollection(null);
          setRelated([]);
          setActiveImage('');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    loadData(false);
    const unsubscribe = subscribeToCatalog(() => {
      loadData(true);
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [slug]);

  useEffect(() => {
    if (!isExpanded) return;
    const gallery = [product?.imagePath, ...(product?.detailImages || [])].filter(Boolean) as string[];
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsExpanded(false);
      } else if (e.key === 'ArrowRight' && gallery.length > 1) {
        const currentIdx = gallery.indexOf(activeImage || product?.imagePath || '');
        const nextIdx = (currentIdx + 1) % gallery.length;
        setActiveImage(gallery[nextIdx]);
      } else if (e.key === 'ArrowLeft' && gallery.length > 1) {
        const currentIdx = gallery.indexOf(activeImage || product?.imagePath || '');
        const prevIdx = (currentIdx - 1 + gallery.length) % gallery.length;
        setActiveImage(gallery[prevIdx]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isExpanded, product, activeImage]);

  // Show contextual mobile sticky Add to Bag bar when main CTA scrolls out of viewport
  useEffect(() => {
    const el = primaryCtaRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setShowMobileStickyCta(!entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [product, loading]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-16 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 aspect-[4/5] bg-[#EBE6DC] border border-[#DED8CC]" />
          <div className="lg:col-span-5 space-y-6">
            <div className="h-6 bg-[#EBE6DC] w-1/3" />
            <div className="h-10 bg-[#EBE6DC] w-3/4" />
            <div className="h-24 bg-[#EBE6DC] w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-md mx-auto px-5 py-24 text-center">
        <SEOHead
          title="Frame Not Found | SAWAH"
          description="This picture frame could not be located in our catalogue."
          canonicalPath={`/products/${slug}`}
          noindex={true}
        />
        <h2 className="font-serif text-3xl text-[#1F211D]">Frame Not Found</h2>
        <p className="text-[#77766C] text-xs sm:text-sm mt-2">
          This picture frame could not be located in our catalogue.
        </p>
        <Link
          href="/shop"
          className="mt-6 inline-block px-6 py-3 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors"
        >
          Return to Shop
        </Link>
      </div>
    );
  }

  const availableColors: ('black' | 'white')[] =
    product.availableColors && product.availableColors.length > 0
      ? product.availableColors
      : [product.finish || 'black'];

  const isGenericStarter = isStarterFrameProduct(product.name, product.slug);

  // Customer-facing title: preserve custom catalog titles, only simplify starter templates
  const displayTitle = getDisplayProductTitle(product.name, selectedFinish, product.slug);

  const handleFinishChange = (newFinish: 'black' | 'white') => {
    if (!product || !availableColors.includes(newFinish) || selectedFinish === newFinish) return;
    setSelectedFinish(newFinish);
    if (isGenericStarter) {
      const targetSlug = `a4-${newFinish}-${product.orientation}`;
      const matchingProd = allProducts.find((p) => p.slug === targetSlug);
      if (matchingProd) {
        setProduct(matchingProd);
        setActiveImage(matchingProd.imagePath);
        navigate(`/products/${targetSlug}`);
      }
    }
  };

  const isLandscape = product.orientation === 'landscape';
  const pricing = calculateFramePricing(quantity);
  const currentTotal = pricing.subtotal;
  const currentSavings = pricing.savings;

  const allGalleryImages = [product.imagePath, ...(product.detailImages || [])].filter(Boolean);

  const handleAddToCart = () => {
    const effectiveFinish = availableColors.includes(selectedFinish)
      ? selectedFinish
      : availableColors[0];

    addItem({
      productId: product.id,
      variantId: product.availableVariants[0]?.id || `v-${effectiveFinish}-${product.orientation}`,
      name: product.name,
      sizeName: `A4 · ${product.dimensions}`,
      dimensions: product.dimensions,
      price: product.basePrice,
      quantity,
      imagePath: product.imagePath,
      frameTone: effectiveFinish,
      frameFinish: effectiveFinish,
      orientation: product.orientation,
    });

    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2000);
  };

  const getDynamicPricingFeedback = (qty: number, total: number, savings: number) => {
    if (qty === 1) {
      return '৳499 for 1 frame · Add another frame for ৳400 (Save ৳99)';
    }
    if (qty === 2) {
      return '৳899 total · You save ৳99 (৳400 for second frame)';
    }
    if (qty === 3) {
      return '৳1,299 total · You save ৳198 (৳400 for each additional frame)';
    }
    if (qty === 4) {
      return '৳1,699 total · You save ৳297 (৳400 for each additional frame)';
    }
    return `${formatPrice(total)} total for ${qty} frames · You save ${formatPrice(savings)} (৳400 for each extra frame)`;
  };

  const productSeo = buildProductSeoMeta(product, {
    selectedFinish,
    collectionTitle: parentCollection?.title,
  });
  const productBreadcrumbs = parentCollection
    ? [
        { name: 'Home', path: '/' },
        { name: 'Collections', path: '/collections' },
        { name: parentCollection.title, path: `/collections/${parentCollection.slug}` },
        { name: product.name, path: `/products/${product.slug}` },
      ]
    : [
        { name: 'Home', path: '/' },
        { name: 'Frames', path: '/shop' },
        { name: product.name, path: `/products/${product.slug}` },
      ];

  return (
    <div className="pb-28 md:pb-24">
      <SEOHead
        title={productSeo.title}
        description={productSeo.description}
        canonicalPath={`/products/${product.slug}`}
        ogType="product"
        ogImage={productSeo.ogImage}
        ogImageAlt={productSeo.ogImageAlt}
        breadcrumbs={productBreadcrumbs}
        jsonLd={getProductSchema(product, { selectedFinish })}
      />

      {/* Editorial Breadcrumb */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 pt-4 sm:pt-6 pb-3 sm:pb-4">
        <nav className="flex items-center gap-2 text-xs font-mono text-[#77766C] min-w-0" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-[#1F211D] transition-colors shrink-0">
            Home
          </Link>
          <span className="shrink-0">/</span>
          {parentCollection ? (
            <>
              <Link href="/collections" className="hover:text-[#1F211D] transition-colors shrink-0 hidden sm:inline">
                Collections
              </Link>
              <span className="shrink-0 hidden sm:inline">/</span>
              <Link
                href={`/collections/${parentCollection.slug}`}
                className="hover:text-[#1F211D] transition-colors truncate max-w-[160px] sm:max-w-[220px]"
              >
                {parentCollection.title}
              </Link>
            </>
          ) : (
            <Link href="/shop" className="hover:text-[#1F211D] transition-colors shrink-0">
              Frames
            </Link>
          )}
          <span className="shrink-0">/</span>
          <span className="text-[#1F211D] font-medium truncate">{displayTitle}</span>
        </nav>
      </div>

      {/* Main Two-Column Balanced Layout */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 pt-1 sm:pt-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-10 lg:gap-16 items-start">
          
          {/* ======================================================== */}
          {/* LEFT: Product Presentation Column (7 cols)               */}
          {/* ======================================================== */}
          <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-3 sm:space-y-4">
            {/* The Framing Stage: Automatic physical frame for cover photograph ONLY; clean mockup for details */}
            <div className="relative border border-[#DED8CC] bg-[#FAF8F5] p-4 sm:p-10 rounded-[2px] flex items-center justify-center min-h-[290px] sm:min-h-[460px] group">
              {/* Expand Button */}
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                aria-label="Expand image view"
                className="stage-expand-btn absolute top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 z-20 flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 px-3 py-1.5 bg-white/95 dark:bg-[#252723]/95 hover:bg-white dark:hover:bg-[#343730] text-[#1F211D] dark:text-[#FAF8F5] border border-[#DED8CC] dark:border-[#3E423B] hover:border-[#1F211D] dark:hover:border-[#FAF8F5] rounded-[2px] shadow-xs text-xs font-mono tracking-wider transition-all duration-150 cursor-pointer backdrop-blur-xs opacity-90 hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-[#1F211D]/30 dark:focus:ring-white/20"
              >
                <Maximize2 className="w-3.5 h-3.5 text-current" />
                <span className="hidden sm:inline text-[11px] font-medium uppercase tracking-wider">Expand</span>
              </button>
              {(() => {
                const currentImageUrl = activeImage || product.imagePath;
                const isCoverActive = currentImageUrl === product.imagePath;

                if (isCoverActive) {
                  return (
                    <FramePreview
                      src={product.imagePath}
                      alt={buildProductAltText(product, { view: 'primary', selectedFinish })}
                      finish={selectedFinish || product.finish}
                      orientation={product.orientation}
                      dimensions={isLandscape ? '297 × 210 mm' : '210 × 297 mm'}
                      aspectRatio={isLandscape ? 'stage-editorial' : 'stage-editorial'}
                      priority={true}
                    />
                  );
                }

                // Remaining gallery photographs: Display untouched mockup images normally
                const activeDetailIndex = Math.max(1, allGalleryImages.indexOf(currentImageUrl));
                const detailAlt = buildProductAltText(product, {
                  view: 'detail',
                  selectedFinish,
                  detailIndex: activeDetailIndex,
                });
                return (
                  <div className="relative w-full aspect-square flex items-center justify-center p-2 sm:p-4 overflow-hidden">
                    {/* lifestyle mockup view */}
                    <img
                      src={getProductMediaUrl(currentImageUrl)}
                      alt={detailAlt}
                      className="max-h-full max-w-full object-contain rounded-[1px] shadow-sm select-none"
                      loading="eager"
                      decoding="async"
                      style={{
                        imageRendering: 'auto',
                        backfaceVisibility: 'hidden',
                      }}
                    />
                  </div>
                );
              })()}
            </div>

            {/* Gallery Thumbnails (if multiple photos available) */}
            {allGalleryImages.length > 1 && (
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1" role="tablist" aria-label="Gallery thumbnails">
                {allGalleryImages.map((rawUrl, idx) => {
                  const resolvedUrl = getProductMediaUrl(rawUrl);
                  const isCurrent = (activeImage || product.imagePath) === rawUrl;
                  const isCover = rawUrl === product.imagePath;

                  return (
                    <button
                      key={idx}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      onClick={() => setActiveImage(rawUrl)}
                      aria-label={`View photo ${idx + 1}${isCover ? ' (Primary Frame)' : ' (Alternate View)'}`}
                      className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-[2px] border overflow-hidden p-0.5 transition-all cursor-pointer bg-[#F2EDE4] ${
                        isCurrent
                          ? 'border-[#1F211D] ring-2 ring-[#1F211D]/30 shadow-xs'
                          : 'border-[#DED8CC] opacity-60 hover:opacity-100 hover:border-[#1F211D]'
                      }`}
                    >
                      {isCover ? (
                        <FramePreview
                          src={rawUrl}
                          alt={buildProductAltText(product, { view: 'thumbnail', selectedFinish })}
                          finish={selectedFinish || product.finish}
                          orientation={product.orientation}
                          aspectRatio="stage-square"
                          showGlassSheen={false}
                          className="!p-1 !bg-transparent w-full h-full pointer-events-none"
                        />
                      ) : (
                        <img
                          src={resolvedUrl}
                          alt={buildProductAltText(product, {
                            view: 'detail',
                            selectedFinish,
                            detailIndex: idx,
                          })}
                          className="w-full h-full object-cover rounded-[1px] pointer-events-none"
                          style={{
                            imageRendering: 'auto',
                          }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quiet Craft Bar Under Image */}
            <div className="py-2.5 px-3.5 bg-sage/50 border border-[#DED8CC] rounded-[2px] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#1F211D]/75">
              <span>A4 · {isLandscape ? '297 × 210 MM' : '210 × 297 MM'}</span>
              <span>CONTEMPORARY PROFILE</span>
              <span>SHATTERPROOF ACRYLIC FRONT</span>
            </div>
          </div>

          {/* ======================================================== */}
          {/* RIGHT: Product Information & Purchase Column (5 cols)    */}
          {/* ======================================================== */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* 1. Title, Orientation & Pricing */}
            <div>
              <div className="flex items-center gap-2 text-[11px] font-mono tracking-[0.14em] uppercase text-[#77766C] mb-1">
                <span>A4</span>
                <span>·</span>
                <span>{isLandscape ? 'LANDSCAPE' : 'PORTRAIT'}</span>
                <span>·</span>
                <span>{selectedFinish.toUpperCase()}</span>
              </div>

              <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[#1F211D] tracking-tight leading-[1.05]">
                {displayTitle}
              </h1>

              <div className="mt-3 flex items-baseline gap-3">
                <span className="text-3xl sm:text-4xl font-serif font-normal text-[#1F211D] tabular-nums">
                  {formatPrice(currentTotal)}
                </span>
                <span className="text-xs text-[#77766C] font-mono">
                  {quantity === 1 ? 'Single frame' : `Total for ${quantity} frames`}
                </span>
              </div>
            </div>

            {/* 2. Concise Product Description */}
            <p className="text-xs sm:text-sm text-[#1F211D]/80 leading-relaxed">
              {product.description || 'Handcrafted contemporary A4 picture frame with shatterproof acrylic front protection. Handcrafted and assembled with care in Dhaka. Ready to hang.'}
            </p>

            {/* 3. Finish Selection: Driven strictly by product.availableColors */}
            {availableColors.length === 1 ? (
              <div className="space-y-1.5" data-testid="single-color-info">
                <span className="font-mono text-[11px] tracking-wider uppercase text-[#1F211D] font-medium block">
                  FINISH
                </span>
                <div className="py-2.5 px-3.5 bg-sage/50 border border-[#DED8CC] rounded-[2px] flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-3.5 h-3.5 rounded-[1px] shrink-0 ${
                        availableColors[0] === 'white'
                          ? 'bg-white border border-[#DED8CC]'
                          : 'bg-[#181615] border border-white/40'
                      }`}
                    />
                    <span className="font-medium text-[#1F211D]">
                      {availableColors[0] === 'white' ? 'Studio Satin White' : 'Matte Charcoal Black'}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-[#1F211D]/75 tracking-wider uppercase">
                    Exclusively {availableColors[0] === 'white' ? 'White' : 'Black'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-2" data-testid="multi-color-selector">
                <span className="font-mono text-[11px] tracking-wider uppercase text-[#1F211D] font-medium block">
                  FINISH
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  {availableColors.map((color) => {
                    const isSelected = selectedFinish === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => handleFinishChange(color)}
                        className={`p-3 min-h-[46px] text-left border text-xs transition-all flex items-center gap-2.5 cursor-pointer rounded-[2px] ${
                          isSelected
                            ? 'border-[#1F211D] bg-[#1F211D] text-white font-medium shadow-xs'
                            : 'border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] hover:border-[#1F211D]'
                        }`}
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-[1px] shrink-0 ${
                            color === 'white'
                              ? 'bg-white border border-[#DED8CC]'
                              : 'bg-[#181615] border border-white/40'
                          }`}
                        />
                        <span className="font-medium capitalize">{color}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. Orientation & Counterpart Link */}
            <div className="space-y-1.5">
              <span className="font-mono text-[11px] tracking-wider uppercase text-[#1F211D] font-medium block">
                FORMAT
              </span>
              <div className="py-2.5 px-3.5 bg-sage/50 border border-[#DED8CC] rounded-[2px] flex items-center justify-between text-xs font-mono">
                <span>{isLandscape ? 'Landscape (Horizontal)' : 'Portrait (Vertical)'}</span>
                <span className="text-[#1F211D]/75">{product.dimensions}</span>
              </div>
              {(() => {
                const counterpartSlug = isGenericStarter
                  ? `a4-${selectedFinish}-${isLandscape ? 'portrait' : 'landscape'}`
                  : null;
                const counterpartProduct = counterpartSlug
                  ? allProducts.find((p) => p.slug === counterpartSlug)
                  : null;
                if (!counterpartProduct) return null;
                return (
                  <div className="pt-1">
                    <Link
                      href={`/products/${counterpartProduct.slug}`}
                      className="text-xs text-[#77766C] hover:text-[#1F211D] inline-flex items-center gap-1 transition-colors"
                    >
                      <span>Looking for the {isLandscape ? 'vertical' : 'horizontal'} version?</span>
                      <span className="text-[#1F211D] font-medium underline underline-offset-2 hover:text-[#F15B3B]">
                        View {counterpartProduct.name} &rarr;
                      </span>
                    </Link>
                  </div>
                );
              })()}
            </div>

            {/* 5. Quantity Stepper & Add to Bag */}
            <div ref={primaryCtaRef} className="space-y-3 pt-2">
              <div className="flex items-center gap-2.5 sm:gap-3">
                {/* Stepper */}
                <div className="flex items-center border border-[#DED8CC] bg-white h-12 shrink-0 rounded-[2px]">
                  <button
                    type="button"
                    onClick={() => setQuantity(clampFrameQuantity(quantity - 1, 1, 999))}
                    disabled={quantity <= 1}
                    aria-label="Decrease quantity"
                    className="w-11 h-full flex items-center justify-center text-[#1F211D] hover:bg-[#F4F0E8] disabled:opacity-25 cursor-pointer transition-colors"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="999"
                    value={quantityDraft}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setQuantityDraft(raw);
                      const normalized = normalizeFrameQuantity(raw, 999);
                      if (normalized !== null) {
                        setQuantity(normalized);
                      }
                    }}
                    onBlur={() => {
                      const normalized = normalizeFrameQuantity(quantityDraft, 999);
                      if (normalized !== null) {
                        setQuantity(normalized);
                        setQuantityDraft(String(normalized));
                      } else {
                        setQuantityDraft(String(quantity));
                      }
                    }}
                    aria-label="Quantity of frames"
                    className="w-12 text-center text-base sm:text-xs font-mono font-semibold text-[#1F211D] tabular-nums focus:outline-hidden py-1 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    onClick={() => setQuantity(clampFrameQuantity(quantity + 1, 1, 999))}
                    disabled={quantity >= 999}
                    aria-label="Increase quantity"
                    className="w-11 h-full flex items-center justify-center text-[#1F211D] hover:bg-[#F4F0E8] disabled:opacity-25 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Primary Add to Bag Button */}
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="flex-1 h-12 px-4 sm:px-6 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white active:translate-y-[1px] transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  {addedFeedback ? (
                    <>
                      <Check className="w-4 h-4 text-white" />
                      <span>Added to Bag</span>
                    </>
                  ) : (
                    <span className="tabular-nums">Add to Bag — {formatPrice(currentTotal)}</span>
                  )}
                </button>
              </div>

              {/* Quick Bundle Tier Strip (1–4 frames) */}
              <div className="grid grid-cols-4 gap-1.5 pt-1" aria-label="Bundle pricing quick selector">
                {([1, 2, 3, 4] as const).map((tierQty) => {
                  const isActiveTier = quantity === tierQty;
                  return (
                    <button
                      key={tierQty}
                      type="button"
                      onClick={() => setQuantity(tierQty)}
                      className={`py-2 px-1.5 border rounded-[2px] text-center transition-colors cursor-pointer ${
                        isActiveTier
                          ? 'border-[#1F211D] bg-[#1F211D] text-[#F4F0E8]'
                          : 'border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] hover:border-[#1F211D]'
                      }`}
                    >
                      <span className={`block text-[10px] font-mono ${isActiveTier ? 'text-[#DED8CC]' : 'text-[#77766C]'}`}>
                        {tierQty} {tierQty === 1 ? 'frame' : 'frames'}
                      </span>
                      <span className="block text-xs font-mono font-semibold tabular-nums mt-0.5">
                        {formatPrice(ADVERTISED_BUNDLE_TIERS[tierQty])}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Dynamic Pricing Note */}
              <p className="font-mono text-xs text-[#77766C] pt-0.5 tabular-nums">
                {getDynamicPricingFeedback(quantity, currentTotal, currentSavings)}
              </p>
            </div>

            {/* Custom Photo Mounting & Contextual Guides Links */}
            <div className="pt-3 border-t border-[#DED8CC] space-y-2">
              <Link
                href="/custom-frame"
                className="text-xs text-[#1F211D] hover:text-[#F15B3B] inline-flex items-center gap-1.5 transition-colors font-medium"
              >
                <span className="text-[#F15B3B] font-mono">/</span>
                <span>Upload your own photograph in Custom Frame Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#6B695E]">
                {parentCollection && (
                  <>
                    <Link
                      href={`/collections/${parentCollection.slug}`}
                      className="underline underline-offset-4 hover:text-[#1F211D] transition-colors"
                    >
                      Part of {parentCollection.title}
                    </Link>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <Link
                  href="/framing-guide"
                  className="underline underline-offset-4 hover:text-[#1F211D] transition-colors"
                >
                  A4 Sizing &amp; Hanging Guide
                </Link>
              </div>
            </div>

            {/* 6. Clean Specifications Accordion */}
            <div className="border-t border-[#DED8CC] divide-y divide-[#DED8CC] text-xs pt-2">
              <div>
                <button
                  type="button"
                  onClick={() => setOpenSection(openSection === 'specs' ? null : 'specs')}
                  className="w-full py-3 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-[#1F211D] text-left cursor-pointer"
                >
                  <span>Materials &amp; Craft</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#77766C] transition-transform ${
                      openSection === 'specs' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openSection === 'specs' && (
                  <div className="pb-4 space-y-2 text-[#77766C] text-xs leading-relaxed animate-in fade-in duration-100">
                    <p>• <strong>Moulding:</strong> Contemporary profile handcrafted and assembled with care in Dhaka.</p>
                    <p>• <strong>Protection:</strong> Shatterproof acrylic front protection included as standard—crystal-clear, lightweight, and impact-resistant.</p>
                    <p>• <strong>Backing:</strong> Protective backing board.</p>
                    <p>• <strong>Hanging:</strong> Pre-installed wall-hanging hook for immediate wall mounting.</p>
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setOpenSection(openSection === 'dimensions' ? null : 'dimensions')}
                  className="w-full py-3 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-[#1F211D] text-left cursor-pointer"
                >
                  <span>Dimensions &amp; Sizing</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#77766C] transition-transform ${
                      openSection === 'dimensions' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openSection === 'dimensions' && (
                  <div className="pb-4 space-y-2 text-[#77766C] text-xs leading-relaxed animate-in fade-in duration-100">
                    <p>• <strong>Print Size:</strong> Standard ISO A4 ({isLandscape ? '297 × 210 mm' : '210 × 297 mm'}).</p>
                    <p>• <strong>Outer Dimensions:</strong> {isLandscape ? '337 × 250 mm' : '250 × 337 mm'} outer frame footprint.</p>
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setOpenSection(openSection === 'delivery' ? null : 'delivery')}
                  className="w-full py-3 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-[#1F211D] text-left cursor-pointer"
                >
                  <span>Delivery &amp; Packaging</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#77766C] transition-transform ${
                      openSection === 'delivery' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openSection === 'delivery' && (
                  <div className="pb-4 space-y-2 text-[#77766C] text-xs leading-relaxed animate-in fade-in duration-100">
                    <p>• <strong>Dhaka Metropolitan Delivery:</strong> Flat ৳70 delivery fee throughout Dhaka.</p>
                    <p>• <strong>Estimated Timeline:</strong> 3–5 calendar days standard delivery estimate.</p>
                    <p>• <strong>Payment Method:</strong> Cash on Delivery (COD) only.</p>
                    <p>• <strong>3-Day Replacement:</strong> Full replacement if a frame arrives damaged or printing is incorrect (request within 3 days of receipt).</p>
                    <p>• <strong>Packaging:</strong> Individually cushioned in multi-layer protective wrap with corner guards.</p>
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setOpenSection(openSection === 'care' ? null : 'care')}
                  className="w-full py-3 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-[#1F211D] text-left cursor-pointer"
                >
                  <span>Care Instructions</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-[#77766C] transition-transform ${
                      openSection === 'care' ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openSection === 'care' && (
                  <div className="pb-4 space-y-2 text-[#77766C] text-xs leading-relaxed animate-in fade-in duration-100">
                    <p>• Clean acrylic front protection gently with a soft dry microfiber cloth.</p>
                    <p>• Avoid harsh ammonia glass sprays or abrasive scourers.</p>
                    <p>• Hang away from damp surfaces or continuous harsh direct sunlight.</p>
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* Other Configurations Rail */}
      {related.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 mt-14 sm:mt-20 pt-10 sm:pt-12 border-t border-[#DED8CC]">
          <div className="flex items-baseline justify-between mb-6 sm:mb-8">
            <div>
              <span className="text-[11px] font-mono tracking-[0.14em] uppercase text-[#77766C] block mb-1">
                EXPLORE MORE
              </span>
              <h3 className="font-serif text-2xl sm:text-3xl font-normal text-[#1F211D]">
                Other Frame Configurations
              </h3>
            </div>
            <Link
              href="/shop"
              className="text-xs font-semibold tracking-wider uppercase text-[#1F211D] hover:text-[#F15B3B] inline-flex items-center gap-1 transition-colors shrink-0"
            >
              <span>All Frames</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-8">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {/* Extended Image Lightbox Modal */}
      {isExpanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Expanded image view"
          className="fixed inset-0 z-50 bg-[#141513]/94 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 animate-in fade-in duration-200"
          onClick={() => setIsExpanded(false)}
        >
          {/* Top Bar */}
          <div
            className="w-full max-w-6xl mx-auto flex items-center justify-between py-2 text-[#FAF8F5] z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-0.5">
              <h3 className="font-serif text-lg sm:text-xl text-[#FAF8F5] tracking-tight">
                {displayTitle}
              </h3>
              <p className="text-[11px] font-mono uppercase tracking-widest text-[#B3AEA3]">
                {((activeImage || product.imagePath) === product.imagePath)
                  ? `Framed · ${selectedFinish.toUpperCase()} FINISH · ${product.dimensions}`
                  : 'Catalogue Detail Photograph'}
                {allGalleryImages.length > 1 &&
                  ` · ${allGalleryImages.indexOf(activeImage || product.imagePath) + 1} of ${allGalleryImages.length}`}
              </p>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              {/* Toggle Raw Artwork vs Framed when on cover */}
              {(activeImage || product.imagePath) === product.imagePath && (
                <button
                  type="button"
                  onClick={() => setExpandedRawView(!expandedRawView)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 bg-[#252723] hover:bg-[#343730] text-[#FAF8F5] border border-[#3E423B] rounded-[2px] text-[11px] sm:text-xs font-mono tracking-wider uppercase transition-colors cursor-pointer"
                >
                  <span className="sm:hidden">{expandedRawView ? 'Framed' : 'Raw Print'}</span>
                  <span className="hidden sm:inline">{expandedRawView ? 'Show Framed Presentation' : 'Show Raw Print Detail'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                aria-label="Close expanded view"
                className="flex items-center justify-center gap-1.5 min-w-[44px] min-h-[40px] px-3 py-1.5 bg-[#252723] hover:bg-[#343730] text-[#FAF8F5] border border-[#3E423B] rounded-[2px] text-xs font-mono tracking-wider uppercase transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span className="hidden sm:inline">Close</span>
              </button>
            </div>
          </div>

          {/* Middle Stage: Extended high-resolution view */}
          <div
            className="relative flex-1 w-full max-w-5xl mx-auto flex items-center justify-center py-4 px-2 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Prev Image Arrow */}
            {allGalleryImages.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  const currentImg = activeImage || product.imagePath;
                  const currentIdx = allGalleryImages.indexOf(currentImg);
                  const prevIdx = (currentIdx - 1 + allGalleryImages.length) % allGalleryImages.length;
                  setActiveImage(allGalleryImages[prevIdx]);
                }}
                aria-label="Previous image"
                className="absolute left-2 sm:left-4 z-20 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#252723]/90 hover:bg-[#343730] text-[#FAF8F5] border border-[#3E423B] rounded-[2px] shadow-lg transition-all cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            {/* Central Expanded Display */}
            <div className="relative max-h-[75vh] max-w-full flex items-center justify-center p-2">
              {(() => {
                const currentImg = activeImage || product.imagePath;
                const isCover = currentImg === product.imagePath;

                if (isCover && !expandedRawView) {
                  return (
                    <div className="w-[340px] sm:w-[440px] md:w-[500px] lg:w-[540px] max-w-full">
                      <FramePreview
                        src={product.imagePath}
                        alt={product.name}
                        finish={selectedFinish || product.finish}
                        orientation={product.orientation}
                        dimensions={isLandscape ? '297 × 210 mm' : '210 × 297 mm'}
                        aspectRatio={isLandscape ? 'stage-editorial' : 'stage-editorial'}
                        priority={true}
                        className="shadow-2xl"
                      />
                    </div>
                  );
                }

                return (
                  <img
                    src={getProductMediaUrl(currentImg)}
                    alt={`${product.name} extended high-resolution view`}
                    className="max-h-[72vh] max-w-full object-contain rounded-[2px] shadow-2xl select-none"
                    style={{
                      imageRendering: 'auto',
                      backfaceVisibility: 'hidden',
                    }}
                  />
                );
              })()}
            </div>

            {/* Next Image Arrow */}
            {allGalleryImages.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  const currentImg = activeImage || product.imagePath;
                  const currentIdx = allGalleryImages.indexOf(currentImg);
                  const nextIdx = (currentIdx + 1) % allGalleryImages.length;
                  setActiveImage(allGalleryImages[nextIdx]);
                }}
                aria-label="Next image"
                className="absolute right-2 sm:right-4 z-20 min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#252723]/90 hover:bg-[#343730] text-[#FAF8F5] border border-[#3E423B] rounded-[2px] shadow-lg transition-all cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Bottom Thumbnails Navigation */}
          {allGalleryImages.length > 1 && (
            <div
              className="w-full max-w-xl mx-auto flex items-center justify-center gap-2 pt-2 pb-1 overflow-x-auto z-10"
              onClick={(e) => e.stopPropagation()}
            >
              {allGalleryImages.map((rawUrl, idx) => {
                const resolvedUrl = getProductMediaUrl(rawUrl);
                const isCurrent = (activeImage || product.imagePath) === rawUrl;
                const isCover = rawUrl === product.imagePath;

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImage(rawUrl)}
                    aria-label={`View photo ${idx + 1}`}
                    className={`relative w-12 h-12 rounded-[2px] border overflow-hidden transition-all cursor-pointer bg-[#252723] ${
                      isCurrent
                        ? 'border-[#FAF8F5] ring-2 ring-[#FAF8F5]/60 scale-105'
                        : 'border-[#3E423B] opacity-50 hover:opacity-100 hover:border-[#FAF8F5]'
                    }`}
                  >
                    <img
                      src={resolvedUrl}
                      alt=""
                      className="w-full h-full object-cover"
                      style={{
                        imageRendering: 'auto',
                      }}
                    />
                    {isCover && (
                      <span className="absolute bottom-0 inset-x-0 bg-[#1F211D]/80 text-[7px] font-mono text-center text-[#FAF8F5] py-0.2 uppercase">
                        Frame
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Contextual Mobile Sticky Add-to-Bag Bar */}
      {showMobileStickyCta && !isExpanded && (
        <div
          className="md:hidden fixed bottom-0 inset-x-0 z-30 pb-safe bg-[#FAF8F5]/95 backdrop-blur-md border-t border-[#DED8CC] px-4 py-2.5 flex items-center justify-between gap-3 shadow-lg"
          data-testid="mobile-pdp-sticky-cta"
        >
          <div className="min-w-0">
            <span className="block font-serif text-xl leading-none text-[#1F211D] tabular-nums">
              {formatPrice(currentTotal)}
            </span>
            <span className="block text-[10px] font-mono text-[#77766C] uppercase tracking-wider truncate mt-0.5">
              {quantity} {quantity === 1 ? 'frame' : 'frames'} · {selectedFinish}
            </span>
          </div>
          <button
            type="button"
            onClick={handleAddToCart}
            className="min-h-[44px] px-5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white transition-colors flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            {addedFeedback ? (
              <>
                <Check className="w-4 h-4 text-[#F15B3B]" />
                <span>Added</span>
              </>
            ) : (
              <span>Add to Bag</span>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
