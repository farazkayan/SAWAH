import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from '../context/RouterContext';
import { Product, Collection } from '../types';
import { getProducts, getCollections, getCollectionPricing, subscribeToCatalog } from '../services/product-service';
import { CollectionCoverMedia } from '../components/ui/CollectionCoverMedia';
import { FlowButton } from '../components/ui/flow-button';
import { HeroShowcase } from '../components/home/HeroShowcase';
import { PictureRailGallery, adaptProductsToPictureRailItems } from '../components/ui/picture-rail-gallery';
import { EditorialMarquee } from '../components/home/EditorialMarquee';
import { MarqueeAlongSvgPath } from '../components/ui/marquee-along-svg-path';
import { getProductMediaUrl } from '../utils/media';
import { formatPrice } from '../utils/pricing';
import { ArrowRight, Sparkles, Upload } from 'lucide-react';

const FLOWING_FRAME_PATH =
  'M1.12756 531.57C28.0893 516.8 74.8013 483.241 115.862 435.167M115.862 435.167C142.71 403.734 167.142 366.095 182.056 323.447C229.212 188.604 -65.6747 303.582 53.6794 397.09C73.8056 412.858 94.5052 425.626 115.862 435.167ZM115.862 435.167C221.157 482.211 342.426 450.85 489.709 314.125C517.752 288.093 540.139 265.319 557.876 245.305M557.876 245.305C652.19 138.884 615.024 110.493 597.546 85.1004C576.782 54.9327 401.867 14.2899 417.559 188.351C424.308 263.214 481.985 261.608 557.876 245.305ZM557.876 245.305C646.667 226.232 760.389 187.041 846.65 226.667M846.65 226.667C858.081 231.918 869.031 238.554 879.376 246.804C1034.5 370.518 957.576 540.884 843.253 562.658C768.137 576.964 767.606 395.943 846.65 226.667ZM846.65 226.667C887.908 138.309 950.848 53.1511 1036.18 0.642822';

interface FlowingCatalogueItemProps {
  product: Product;
}

const FlowingCatalogueItem: React.FC<FlowingCatalogueItemProps> = ({ product }) => {
  const [imgError, setImgError] = useState(false);
  const isLandscape = product.orientation === 'landscape';
  const mediaUrl = getProductMediaUrl(product.imagePath);

  return (
    <Link
      href={`/products/${product.slug}`}
      className="block cursor-pointer select-none group focus-visible:outline-hidden"
      draggable={false}
      aria-label={`View ${product.name}`}
    >
      <div
        className={`overflow-hidden rounded-[1.5px] bg-[#FAF8F5] border border-[#1F211D]/15 shadow-2xs transition-transform duration-200 ease-out group-hover:scale-130 flex items-center justify-center ${
          isLandscape
            ? 'w-13 sm:w-15 md:w-16 lg:w-17 aspect-[297/210]'
            : 'w-9 sm:w-11 md:w-12 lg:w-13 aspect-[210/297]'
        }`}
      >
        {!imgError && mediaUrl ? (
          <img
            src={mediaUrl}
            alt={product.name}
            className="w-full h-full object-cover select-none pointer-events-none"
            draggable={false}
            onError={() => setImgError(true)}
          />
        ) : (
          <svg
            viewBox={isLandscape ? '0 0 297 210' : '0 0 210 297'}
            className="w-full h-full object-cover select-none pointer-events-none"
            aria-hidden="true"
          >
            <rect
              width={isLandscape ? 297 : 210}
              height={isLandscape ? 210 : 297}
              fill={product.finish === 'white' ? '#FAF8F5' : '#191A18'}
            />
            <rect
              x={isLandscape ? 10 : 8}
              y={isLandscape ? 10 : 8}
              width={isLandscape ? 277 : 194}
              height={isLandscape ? 190 : 281}
              fill="#F5F2EB"
              stroke={product.finish === 'white' ? '#E2DDD4' : '#2D2E2B'}
              strokeWidth="1.2"
            />
            <circle
              cx={isLandscape ? 148 : 105}
              cy={isLandscape ? 82 : 112}
              r={isLandscape ? 28 : 34}
              fill="#F15B3B"
              opacity="0.95"
            />
            <path
              d={
                isLandscape
                  ? 'M 58 160 Q 110 90 170 120 T 240 160 Z'
                  : 'M 50 215 L 50 148 A 45 45 0 0 1 148 148 L 148 215 Z'
              }
              fill={product.finish === 'white' ? '#1F211D' : '#2D2E2B'}
            />
            <text
              x={isLandscape ? 148 : 105}
              y={isLandscape ? 182 : 248}
              fontFamily="Georgia, serif"
              fontSize={isLandscape ? '9' : '10'}
              fill={product.finish === 'white' ? '#1F211D' : '#88857C'}
              textAnchor="middle"
              letterSpacing="0.14em"
            >
              SAWAH
            </text>
          </svg>
        )}
      </div>
    </Link>
  );
};

export const HomePage: React.FC = () => {
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [prods, cols] = await Promise.all([getProducts(), getCollections()]);
      const featured = prods.filter((p) => p.featured);
      const prodsToShow = featured.length > 0 ? featured : prods;
      setFeaturedProducts(prodsToShow.slice(0, 4));
      setAllProducts(prods);
      setCollections(cols);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const unsubscribe = subscribeToCatalog(() => {
      loadData();
    });
    return unsubscribe;
  }, [loadData]);

  // Dense continuous ribbon repetition logic: guarantees path is populated with ~40 items
  const repeatCount = useMemo(() => {
    const count = allProducts.length;
    if (count <= 0) return 1;
    const TARGET_RIBBON_ITEMS = 40;
    return Math.max(1, Math.ceil(TARGET_RIBBON_ITEMS / count));
  }, [allProducts.length]);

  return (
    <div className="space-y-20 sm:space-y-28 pb-24">
      {/* ============================================================ */}
      {/* 1. HERO — FOCUSED, CLUTTER-FREE FIRST SCREEN                  */}
      {/* ============================================================ */}
      <section className="pt-8 sm:pt-14 pb-4">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            {/* Editorial Copy Column */}
            <div className="lg:col-span-6 space-y-6 sm:space-y-8">
              {/* Canonical Headline */}
              <h1 className="font-serif text-5xl sm:text-6xl lg:text-[76px] xl:text-[84px] text-[#1F211D] leading-[0.98] tracking-[-0.01em] font-normal text-balance">
                Your photos. <br />
                <span className="italic font-normal">Given a place.</span>
              </h1>

              {/* Approved Supporting Copy */}
              <p className="text-base sm:text-lg text-[#1F211D]/80 font-normal leading-relaxed max-w-lg">
                Handmade A4 frames with shatterproof acrylic glazing. Bring your own photo into the picture.
              </p>

              {/* Dual Shopping Destinations CTAs */}
              <div className="pt-2 flex flex-wrap items-center gap-4 sm:gap-5">
                <FlowButton
                  href="/collections"
                  text="Curated Collections"
                />

                <Link
                  href="/shop"
                  className="px-6 py-4 bg-[#FAF8F5] border border-[#1F211D] text-[#1F211D] text-xs font-semibold tracking-[0.12em] uppercase rounded-[2px] hover:bg-white hover:text-[#F15B3B] active:translate-y-[1px] transition-all inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>All Products</span>
                </Link>

                <Link
                  href="/custom-frame"
                  className="px-6 py-4 bg-[#FAF8F5] border border-[#DED8CC] hover:border-[#1F211D] text-[#1F211D] text-xs font-semibold tracking-[0.12em] uppercase rounded-[2px] hover:bg-white active:translate-y-[1px] transition-all inline-flex items-center gap-2 cursor-pointer shadow-2xs"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F15B3B]" />
                  <span>Custom Studio</span>
                </Link>
              </div>
            </div>

            {/* Asymmetrical Frame Showcase Column */}
            <div className="lg:col-span-6 relative pt-4 lg:pt-0">
              <HeroShowcase products={featuredProducts} collections={collections} loading={loading} />
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* TRANSITION: EDITORIAL CONTINUOUS TEXT MARQUEE                */}
      {/* ============================================================ */}
      <EditorialMarquee />

      {/* ============================================================ */}
      {/* 2. SECTION: PICTURE RAIL GALLERY (Your walls, in a new light)*/}
      {/* ============================================================ */}
      {loading ? (
        <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-12 animate-pulse border-t border-[#DED8CC]">
          <div className="flex flex-col items-center gap-3 mb-8 text-center">
            <div className="h-3 bg-[#EBE6DC] w-48 rounded-[1px]" />
            <div className="h-10 bg-[#EBE6DC] w-80 sm:w-96 rounded-[1px]" />
          </div>
          <div className="h-[360px] bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] flex items-center justify-center">
            <div className="h-1 bg-[#EBE6DC] w-full max-w-xl" />
          </div>
        </section>
      ) : featuredProducts.length > 0 ? (
        <div className="border-t border-[#DED8CC]">
          <PictureRailGallery
            items={adaptProductsToPictureRailItems(featuredProducts)}
            eyebrow="SAWAH · CONTEMPORARY FRAMING"
            heading="Your walls, in a new light."
            caption="Find the frame that feels like yours."
            action={
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 rounded-[2px] bg-[#1F211D] px-6 py-3.5 text-xs font-semibold tracking-[0.14em] uppercase text-[#F4F0E8] hover:bg-[#1F211D]/90 active:translate-y-[1px] transition-all cursor-pointer shadow-xs"
              >
                <span>Explore frames</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            }
          />
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* 3. SECTION: CURATED EDITORIAL COLLECTIONS SHOWCASE            */}
      {/* ============================================================ */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        <div className="border-t border-[#DED8CC] pt-14 sm:pt-18 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-b border-[#DED8CC] pb-6">
            <div className="max-w-2xl space-y-2">
              <div className="flex items-center gap-2 text-xs font-mono tracking-[0.16em] uppercase text-[#77766C]">
                <span className="w-1.5 h-1.5 bg-[#F15B3B]" />
                <span>CURATED SETS</span>
              </div>
              <h2 className="font-serif text-3xl sm:text-5xl font-normal text-[#1F211D] tracking-tight">
                Curated Collections.
              </h2>
            </div>

            {collections.length > 0 && (
              <div className="flex items-center gap-3 shrink-0">
                <Link
                  href="/collections"
                  className="px-5 py-3 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors inline-flex items-center gap-2"
                >
                  <span>View All Collections</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>

          {/* Collections Grid or Empty State */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="animate-pulse border border-[#DED8CC] bg-[#FAF8F5] p-4 h-64" />
              ))}
            </div>
          ) : collections.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {collections.map((col) => {
                const pricing = getCollectionPricing(col);
                return (
                  <article
                    key={col.id}
                    className="group border border-[#DED8CC] bg-[#FAF8F5] rounded-[2px] p-4 flex flex-col justify-between hover:border-[#1F211D] transition-all hover:shadow-xs"
                  >
                    <div className="space-y-4">
                      <Link
                        href={`/collections/${col.slug}`}
                        className="block aspect-[4/3] bg-[#EFE9DF] border border-[#DED8CC] overflow-hidden rounded-[1px] relative cursor-pointer"
                        aria-label={`View ${col.title}`}
                      >
                        <CollectionCoverMedia
                          collectionId={col.id}
                          imagePath={col.imagePath}
                          title={col.title}
                          className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
                        />
                      </Link>

                      <div>
                        {pricing.savings > 0 && (
                          <div className="flex items-center justify-end gap-2">
                            <span className="text-[10px] font-mono text-[#77766C]">
                              Save {formatPrice(pricing.savings)}
                            </span>
                          </div>
                        )}

                        <h3 className="font-serif text-xl sm:text-2xl font-normal text-[#1F211D] mt-2 group-hover:text-[#F15B3B] transition-colors leading-snug">
                          <Link href={`/collections/${col.slug}`}>
                            {col.title}
                          </Link>
                        </h3>

                        <p className="text-xs text-[#77766C] mt-1 line-clamp-2 leading-relaxed">
                          {col.description}
                        </p>
                      </div>
                    </div>

                    <div className="pt-4 mt-4 border-t border-[#DED8CC] flex items-baseline justify-between">
                      <div>
                        <span className="text-lg font-serif font-normal text-[#1F211D] tabular-nums">
                          {formatPrice(pricing.basePrice)}
                        </span>
                        <span className="text-[10px] font-mono text-[#77766C] line-through ml-1.5">
                          {formatPrice(pricing.frameCount * 499)}
                        </span>
                      </div>

                      <Link
                        href={`/collections/${col.slug}`}
                        className="text-xs font-semibold tracking-wider uppercase text-[#1F211D] group-hover:text-[#F15B3B] inline-flex items-center gap-1 transition-colors"
                      >
                        <span>Explore</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div
              className="border border-[#DED8CC] bg-[#FAF8F5] p-8 sm:p-14 text-center rounded-[2px] max-w-2xl mx-auto my-4 space-y-4"
              data-testid="curated-collections-empty-state"
            >
              <div className="flex items-center justify-center gap-2 text-[10px] sm:text-xs font-mono tracking-[0.16em] uppercase text-[#77766C]">
                <span className="w-1.5 h-1.5 bg-[#77766C]" />
                <span>CURATED SUITES</span>
              </div>
              <h3 className="font-serif text-2xl sm:text-3xl text-[#1F211D] font-normal tracking-tight">
                No Collections Available Yet
              </h3>
              <p className="text-xs sm:text-sm text-[#77766C] leading-relaxed max-w-md mx-auto">
                Our curated collections will appear here when they're ready.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/shop"
                  className="px-5 py-2.5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Browse All Products</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href="/custom-frame"
                  className="px-5 py-2.5 border border-[#DED8CC] bg-white text-[#1F211D] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:border-[#1F211D] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F15B3B]" />
                  <span>Custom Studio</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ============================================================ */}
      {/* 4. SECTION: PUT YOUR PHOTO IN THE PICTURE (Custom Studio)     */}
      {/* ============================================================ */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        <div className="bg-[#1F211D] text-[#F4F0E8] border border-[#2E312B] rounded-[2px] overflow-hidden shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            {/* Visual Preview Window */}
            <div className="lg:col-span-5 p-8 sm:p-12 lg:p-14 bg-[#181A16] flex justify-center items-center border-b lg:border-b-0 lg:border-r border-[#2E312B] relative">
              <div className="absolute top-4 left-4 text-[10px] font-mono tracking-[0.16em] uppercase text-[#F15B3B]">
                STUDIO PREVIEW
              </div>

              {/* Physical Mockup of an uploaded photograph mounted in a frame */}
              <div className="relative w-full max-w-[270px] aspect-[210/297] bg-white border-[10px] border-[#FAF8F5] shadow-xl flex flex-col justify-between p-4">
                <div className="w-full h-full border border-[#DED8CC] relative overflow-hidden flex flex-col justify-between bg-[#F8F5F0]">
                  <div className="relative w-full h-full overflow-hidden flex items-center justify-center bg-[#EBE6DC]">
                    <svg viewBox="0 0 200 250" className="w-full h-full object-cover" aria-hidden="true">
                      <rect width="200" height="250" fill="#E8E2D5" />
                      <circle cx="140" cy="80" r="32" fill="#F15B3B" opacity="0.9" />
                      <path d="M 0 160 Q 60 120 120 140 T 200 130 L 200 250 L 0 250 Z" fill="#1F211D" />
                      <path d="M 0 190 Q 70 160 130 180 T 200 170 L 200 250 L 0 250 Z" fill="#77766C" opacity="0.6" />
                      <text x="20" y="230" fontFamily="sans-serif" fontSize="7" fill="#FFFFFF" letterSpacing="0.12em">
                        PERSONAL PHOTOGRAPH
                      </text>
                    </svg>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between text-[9px] text-[#77766C] font-mono uppercase tracking-wider">
                  <span>Custom Mounted</span>
                  <span>Ready to Hang</span>
                </div>
              </div>
            </div>

            {/* Editorial Content */}
            <div className="lg:col-span-7 p-8 sm:p-12 lg:p-16 space-y-6">
              <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#F15B3B]">
                <span>CUSTOM STUDIO</span>
                <span className="text-[#3A3F33]">/</span>
                <span>A4 FRAMING</span>
              </div>

              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-white font-normal leading-tight">
                Put your photo in the picture.
              </h2>

              <div className="space-y-4 text-sm sm:text-base text-[#DED8CC] leading-relaxed max-w-xl">
                <p>
                  You do not need to hunt down a photo printer and then search for a framer. Upload your photograph directly in our Studio, adjust the crop, and preview it live inside an A4 frame.
                </p>
                <p>
                  We print your photo on photo paper, cut the mat to size, and hand-mount it behind shatterproof optical acrylic glazing. It arrives fully assembled and ready to hang.
                </p>
              </div>

              <p className="text-xs font-mono text-[#DED8CC] pt-1">
                Complimentary photo printing and hand-mounting are included at no extra cost. Standard bundle pricing applies.
              </p>

              <div className="pt-2">
                <Link
                  href="/custom-frame"
                  className="px-7 py-4 bg-[#F15B3B] text-white text-xs font-semibold tracking-[0.12em] uppercase rounded-[2px] hover:bg-[#E04F30] active:translate-y-[1px] transition-all inline-flex items-center gap-2.5 cursor-pointer shadow-xs"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Open Custom Frame Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 4. SECTION: THE FOUNDERS, STORY & FLOWING FRAME GALLERY      */}
      {/* ============================================================ */}
      <section className="w-full overflow-hidden">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
          <div className="border-t border-[#DED8CC] pt-16 sm:pt-20 space-y-8 sm:space-y-10">
            {/* Editorial Story Narrative */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
              <div className="max-w-3xl space-y-5">
                <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C]">
                  <span className="w-1.5 h-1.5 bg-[#F15B3B]" />
                  <span>OUR STORY</span>
                  <span className="text-[#DED8CC]">/</span>
                  <span>LIVING GALLERY</span>
                </div>

                <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[#1F211D] leading-tight text-balance">
                  “Sawah began with two founders, a simple idea, and bigger ambitions: to help people give their favourite photos a place in everyday life.”
                </h2>

                <div className="space-y-3 text-sm sm:text-base text-[#1F211D]/80 leading-relaxed max-w-2xl">
                  <p>
                    We’re starting with handmade A4 picture frames in black and white, with portrait and landscape options and shatterproof acrylic glazing. Customers can upload their own photos to preview them in a frame.
                  </p>
                  <p>
                    We hope to grow Sawah into a bigger brand with more collections over time. This is the beginning.
                  </p>
                </div>

                <div className="pt-1 flex flex-wrap items-center gap-6">
                  <Link
                    href="/about"
                    className="text-xs font-semibold tracking-wider uppercase text-[#1F211D] underline underline-offset-4 hover:text-[#F15B3B] transition-colors inline-flex items-center gap-1.5"
                  >
                    <span>Read our story</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>

                  <Link
                    href="/shop"
                    className="text-xs font-semibold tracking-wider uppercase text-[#77766C] hover:text-[#1F211D] transition-colors inline-flex items-center gap-1"
                  >
                    <span>Browse catalogue</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>

              {/* Path metadata and interaction hint */}
              <div className="hidden lg:flex flex-col items-end gap-1.5 text-right font-mono text-[11px] text-[#77766C]">
                <span className="uppercase tracking-[0.16em] text-[#1F211D] font-medium">Flowing Frame Ribbon</span>
                <span>{allProducts.length} published pieces · drag or hover to steer</span>
              </div>
            </div>
          </div>
        </div>

        {/* Dense Animated Curved Path Gallery Canvas — Full Width, Seamless Integration */}
        <div className="w-full mt-4 sm:mt-6">
          <div
            className="relative w-full h-[360px] sm:h-[420px] md:h-[480px] lg:h-[540px] xl:h-[580px] overflow-hidden flex items-center justify-center select-none"
            aria-label="Flowing gallery of handcrafted Sawah frames"
          >
            {/* Marquee Along SVG Path */}
            {allProducts.length > 0 ? (
              <MarqueeAlongSvgPath
                path={FLOWING_FRAME_PATH}
                viewBox="0 0 1040 570"
                baseVelocity={6}
                showPath={false}
                slowdownOnHover={true}
                draggable={true}
                dragAwareDirection={true}
                dragVelocityDecay={0.98}
                dragSensitivity={0.06}
                scrollAwareDirection={true}
                useScrollVelocity={true}
                repeat={repeatCount}
                enableRollingZIndex={true}
                responsive={true}
                grabCursor={true}
                className="w-full h-full scale-105"
              >
                {allProducts.map((prod) => (
                  <FlowingCatalogueItem key={prod.id} product={prod} />
                ))}
              </MarqueeAlongSvgPath>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs font-mono text-[#77766C]">
                Loading frame collection...
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
