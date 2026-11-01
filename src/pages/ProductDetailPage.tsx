import React, { useState, useEffect } from 'react';
import { useRouter, Link } from '../context/RouterContext';
import { Product } from '../types';
import { getProductBySlug, getRelatedProducts, getProducts } from '../services/product-service';
import { useCart } from '../context/CartContext';
import { FramePreview } from '../components/ui/FramePreview';
import { ProductCard } from '../components/product/ProductCard';
import { formatPrice, calculateFramePricing } from '../utils/pricing';
import { getProductMediaUrl } from '../utils/media';
import { Plus, Minus, Check, ChevronDown, Sparkles } from 'lucide-react';

export const ProductDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { navigate } = useRouter();
  const { addItem } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState<string>('');

  const [quantity, setQuantity] = useState<number>(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  // Progressive disclosure accordions
  const [openSection, setOpenSection] = useState<'specs' | 'dimensions' | 'delivery' | 'care' | null>('specs');

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      try {
        const [prods, prod] = await Promise.all([getProducts(), getProductBySlug(slug)]);
        setAllProducts(prods);

        if (prod) {
          setProduct(prod);
          setActiveImage(prod.imagePath);

          const rel = await getRelatedProducts(prod.id, 3);
          setRelated(rel);
        } else if (prods.length > 0) {
          setProduct(prods[0]);
          setActiveImage(prods[0].imagePath);
        }
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [slug]);

  const handleFinishChange = (newFinish: 'black' | 'white') => {
    if (!product || product.finish === newFinish) return;
    const targetSlug = `a4-${newFinish}-${product.orientation}`;
    const matchingProd = allProducts.find((p) => p.slug === targetSlug);
    if (matchingProd) {
      setProduct(matchingProd);
      setActiveImage(matchingProd.imagePath);
      navigate(`/products/${targetSlug}`);
    }
  };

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

  const isLandscape = product.orientation === 'landscape';
  const pricing = calculateFramePricing(quantity);
  const currentTotal = pricing.subtotal;
  const currentSavings = pricing.savings;

  // Clean customer-facing title
  const displayTitle =
    product.finish === 'black' ? 'Black Frame' : product.finish === 'white' ? 'White Frame' : product.name;

  const allGalleryImages = [product.imagePath, ...(product.detailImages || [])].filter(Boolean);

  const handleAddToCart = () => {
    addItem({
      productId: product.id,
      variantId: product.availableVariants[0]?.id || `v-${product.finish}-${product.orientation}`,
      name: product.name,
      sizeName: `A4 · ${product.dimensions}`,
      dimensions: product.dimensions,
      price: product.basePrice,
      quantity,
      imagePath: product.imagePath,
      frameTone: product.finish,
      frameFinish: product.finish,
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

  return (
    <div className="pb-24">
      {/* Editorial Breadcrumb */}
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pt-6 pb-4">
        <nav className="flex items-center gap-2 text-xs font-mono text-[#77766C]">
          <Link href="/" className="hover:text-[#1F211D] transition-colors">
            Home
          </Link>
          <span>/</span>
          <Link href="/shop" className="hover:text-[#1F211D] transition-colors">
            Frames
          </Link>
          <span>/</span>
          <span className="text-[#1F211D] font-medium">{displayTitle}</span>
        </nav>
      </div>

      {/* Main Two-Column Balanced Layout */}
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pt-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
          
          {/* ======================================================== */}
          {/* LEFT: Product Presentation Column (7 cols)               */}
          {/* ======================================================== */}
          <div className="lg:col-span-7 space-y-4">
            {/* The Framing Stage: Automatic physical frame for cover photograph ONLY; clean mockup for details */}
            <div className="border border-[#DED8CC] bg-[#FAF8F5] p-6 sm:p-10 rounded-[2px] flex items-center justify-center min-h-[380px] sm:min-h-[460px]">
              {(() => {
                const currentImageUrl = activeImage || product.imagePath;
                const isCoverActive = currentImageUrl === product.imagePath;

                if (isCoverActive) {
                  return (
                    <FramePreview
                      src={product.imagePath}
                      alt={product.name}
                      finish={product.finish}
                      orientation={product.orientation}
                      dimensions={isLandscape ? '297 × 210 mm' : '210 × 297 mm'}
                      aspectRatio={isLandscape ? 'stage-editorial' : 'stage-editorial'}
                      priority={true}
                    />
                  );
                }

                // Remaining gallery photographs: Display untouched mockup images normally
                return (
                  <div className="relative w-full aspect-square flex items-center justify-center p-2 sm:p-4 overflow-hidden">
                    <img
                      src={getProductMediaUrl(currentImageUrl)}
                      alt={`${product.name} lifestyle mockup view`}
                      className="max-h-full max-w-full object-contain rounded-[1px] shadow-sm select-none"
                      loading="eager"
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
                      aria-label={`View photo ${idx + 1}${isCover ? ' (Primary Frame)' : ' (Mockup View)'}`}
                      className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-[2px] border overflow-hidden p-0.5 transition-all cursor-pointer bg-[#F2EDE4] ${
                        isCurrent
                          ? 'border-[#1F211D] ring-2 ring-[#1F211D]/30 shadow-xs'
                          : 'border-[#DED8CC] opacity-60 hover:opacity-100 hover:border-[#1F211D]'
                      }`}
                    >
                      {isCover ? (
                        <FramePreview
                          src={rawUrl}
                          alt={`Photo view ${idx + 1}`}
                          finish={product.finish}
                          orientation={product.orientation}
                          aspectRatio="stage-square"
                          showGlassSheen={false}
                          className="!p-1 !bg-transparent w-full h-full pointer-events-none"
                        />
                      ) : (
                        <img
                          src={resolvedUrl}
                          alt={`Mockup view ${idx + 1}`}
                          className="w-full h-full object-cover rounded-[1px] pointer-events-none"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quiet Craft Bar Under Image */}
            <div className="py-2.5 px-3.5 bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#77766C]">
              <span>A4 · {isLandscape ? '297 × 210 MM' : '210 × 297 MM'}</span>
              <span>20MM FACE × 24MM DEPTH</span>
              <span>OPTICAL ACRYLIC GLAZING</span>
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
                <span>{product.finish.toUpperCase()}</span>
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
              {product.description || 'Handcrafted contemporary A4 picture frame with clear optical acrylic glazing. Arrives ready to hang.'}
            </p>

            {/* 3. Finish Selection */}
            <div className="space-y-2">
              <span className="font-mono text-[11px] tracking-wider uppercase text-[#1F211D] font-medium block">
                FINISH
              </span>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleFinishChange('black')}
                  className={`p-3 text-left border text-xs transition-all flex items-center gap-2.5 cursor-pointer rounded-[2px] ${
                    product.finish === 'black'
                      ? 'border-[#1F211D] bg-[#1F211D] text-white font-medium shadow-xs'
                      : 'border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] hover:border-[#1F211D]'
                  }`}
                >
                  <span className="w-3.5 h-3.5 rounded-full bg-[#181615] border border-white/40 shrink-0" />
                  <span className="font-medium">Black</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleFinishChange('white')}
                  className={`p-3 text-left border text-xs transition-all flex items-center gap-2.5 cursor-pointer rounded-[2px] ${
                    product.finish === 'white'
                      ? 'border-[#1F211D] bg-[#1F211D] text-white font-medium shadow-xs'
                      : 'border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] hover:border-[#1F211D]'
                  }`}
                >
                  <span className="w-3.5 h-3.5 rounded-full bg-white border border-[#DED8CC] shrink-0" />
                  <span className="font-medium">White</span>
                </button>
              </div>
            </div>

            {/* 4. Orientation & Counterpart Link */}
            <div className="space-y-1.5">
              <span className="font-mono text-[11px] tracking-wider uppercase text-[#1F211D] font-medium block">
                FORMAT
              </span>
              <div className="py-2.5 px-3.5 bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] flex items-center justify-between text-xs font-mono">
                <span>{isLandscape ? 'Landscape (Horizontal)' : 'Portrait (Vertical)'}</span>
                <span className="text-[#77766C]">{product.dimensions}</span>
              </div>
              <div className="pt-1">
                <Link
                  href={`/products/a4-${product.finish}-${isLandscape ? 'portrait' : 'landscape'}`}
                  className="text-xs text-[#77766C] hover:text-[#1F211D] inline-flex items-center gap-1 transition-colors"
                >
                  <span>Looking for the {isLandscape ? 'vertical' : 'horizontal'} version?</span>
                  <span className="text-[#1F211D] font-medium underline underline-offset-2 hover:text-[#F15B3B]">
                    View A4 {product.finish === 'black' ? 'Black' : 'White'} {isLandscape ? 'Portrait' : 'Landscape'} &rarr;
                  </span>
                </Link>
              </div>
            </div>

            {/* 5. Quantity Stepper & Add to Bag */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3">
                {/* Stepper */}
                <div className="flex items-center border border-[#DED8CC] bg-white h-12 shrink-0 rounded-[2px]">
                  <button
                    type="button"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    disabled={quantity <= 1}
                    aria-label="Decrease quantity"
                    className="px-3.5 h-full text-[#1F211D] hover:bg-[#F4F0E8] disabled:opacity-25 cursor-pointer transition-colors"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="999"
                    value={quantity}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (Number.isSafeInteger(val) && val >= 1) {
                        setQuantity(val);
                      }
                    }}
                    aria-label="Quantity of frames"
                    className="w-14 text-center text-xs font-mono font-semibold text-[#1F211D] tabular-nums focus:outline-hidden py-1 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    onClick={() => setQuantity(quantity + 1)}
                    aria-label="Increase quantity"
                    className="px-3.5 h-full text-[#1F211D] hover:bg-[#F4F0E8] cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Primary Add to Bag Button */}
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className="flex-1 h-12 px-6 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 active:translate-y-[1px] transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  {addedFeedback ? (
                    <>
                      <Check className="w-4 h-4 text-[#F15B3B]" />
                      <span>Added to Bag</span>
                    </>
                  ) : (
                    <span>Add to Bag — {formatPrice(currentTotal)}</span>
                  )}
                </button>
              </div>

              {/* Dynamic Pricing Note */}
              <p className="font-mono text-xs text-[#77766C] pt-1">
                {getDynamicPricingFeedback(quantity, currentTotal, currentSavings)}
              </p>
            </div>

            {/* Custom Photo Mounting Banner Link */}
            <div className="pt-2 border-t border-[#DED8CC]">
              <Link
                href="/custom-frame"
                className="text-xs text-[#1F211D] hover:text-[#F15B3B] inline-flex items-center gap-1.5 transition-colors font-medium"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#F15B3B]" />
                <span>Upload your photograph to preview in Custom Frame Studio &rarr;</span>
              </Link>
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
                    <p>• <strong>Moulding:</strong> Contemporary architectural profile (20mm face width, 24mm profile depth).</p>
                    <p>• <strong>Glazing:</strong> 2mm optical acrylic—crystal-clear, lightweight, and shatterproof.</p>
                    <p>• <strong>Backing:</strong> Protective backing board with secure flexi-point tabs.</p>
                    <p>• <strong>Hanging:</strong> Pre-installed dual brass D-rings for immediate wall hanging.</p>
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
                    <p>• <strong>Inside Dhaka:</strong> ৳120 standard (3–5 days) · ৳250 express courier.</p>
                    <p>• <strong>Outside Dhaka:</strong> ৳220 standard (5–7 days) · ৳380 express courier nationwide.</p>
                    <p>• <strong>Free Delivery:</strong> Orders over ৳5,000 receive complimentary standard delivery in Dhaka.</p>
                    <p>• <strong>Packaging:</strong> Individually cushioned in multi-layer impact foam with rigid corner guards.</p>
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
                    <p>• Clean optical acrylic gently with a soft dry microfiber cloth.</p>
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
        <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 mt-20 pt-12 border-t border-[#DED8CC]">
          <div className="flex items-baseline justify-between mb-8">
            <div>
              <span className="text-[11px] font-mono tracking-[0.14em] uppercase text-[#77766C] block mb-1">
                EXPLORE MORE
              </span>
              <h3 className="font-serif text-3xl font-normal text-[#1F211D]">
                Other Frame Configurations
              </h3>
            </div>
            <Link
              href="/shop"
              className="text-xs font-semibold tracking-wider uppercase text-[#1F211D] hover:text-[#F15B3B] inline-flex items-center gap-1 transition-colors"
            >
              <span>All Frames</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
