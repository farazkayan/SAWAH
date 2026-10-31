import React, { useEffect, useState, useCallback } from 'react';
import { Link } from '../context/RouterContext';
import { Product, Collection } from '../types';
import { getProducts, getCollections, getCollectionPricing, subscribeToCatalog } from '../services/product-service';
import { CollectionCoverMedia } from '../components/ui/CollectionCoverMedia';
import { HeroShowcase } from '../components/home/HeroShowcase';
import { ProductCarousel } from '../components/home/ProductCarousel';
import { formatPrice } from '../utils/pricing';
import { ArrowRight, Sparkles, Upload } from 'lucide-react';

export const HomePage: React.FC = () => {
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [prods, cols] = await Promise.all([getProducts(), getCollections()]);
      const featured = prods.filter((p) => p.featured);
      const prodsToShow = featured.length > 0 ? featured : prods;
      setFeaturedProducts(prodsToShow.slice(0, 4));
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
              {/* Clean Unboxed Eyebrow */}
              <div className="flex items-center gap-2 text-[10px] sm:text-xs font-mono tracking-[0.14em] uppercase text-[#77766C]">
                <span className="w-1.5 h-1.5 bg-[#F15B3B] shrink-0" aria-hidden="true" />
                <span>SAWAH</span>
                <span className="text-[#DED8CC]">/</span>
                <span>HANDMADE A4 FRAMES · DHAKA</span>
              </div>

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
                <Link
                  href="/collections"
                  className="px-7 py-4 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-[0.12em] uppercase rounded-[2px] hover:bg-[#1F211D]/90 active:translate-y-[1px] transition-all inline-flex items-center gap-2.5 cursor-pointer shadow-xs"
                >
                  <span>Curated Collections</span>
                  <ArrowRight className="w-4 h-4 stroke-[1.75]" />
                </Link>

                <Link
                  href="/shop"
                  className="px-6 py-4 bg-[#FAF8F5] border border-[#1F211D] text-[#1F211D] text-xs font-semibold tracking-[0.12em] uppercase rounded-[2px] hover:bg-white hover:text-[#F15B3B] active:translate-y-[1px] transition-all inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>All Products</span>
                </Link>

                <Link
                  href="/custom-frame"
                  className="px-4 py-4 text-xs font-mono tracking-wider uppercase text-[#77766C] hover:text-[#1F211D] inline-flex items-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F15B3B]" />
                  <span>Custom Studio</span>
                </Link>
              </div>

              {/* Quiet Craft Highlights Strip */}
              <div className="pt-4 border-t border-[#DED8CC] flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs font-mono text-[#77766C]">
                <span>A4 Standard (210×297mm)</span>
                <span className="text-[#DED8CC]">·</span>
                <span>Optical Acrylic Glazing</span>
                <span className="text-[#DED8CC]">·</span>
                <span>From ৳499</span>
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
      {/* 2. SECTION: CURATED EDITORIAL COLLECTIONS SHOWCASE            */}
      {/* ============================================================ */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        <div className="border-t border-[#DED8CC] pt-14 sm:pt-18 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-b border-[#DED8CC] pb-6">
            <div className="max-w-2xl space-y-2">
              <div className="flex items-center gap-2 text-xs font-mono tracking-[0.16em] uppercase text-[#77766C]">
                <span className="w-1.5 h-1.5 bg-[#F15B3B]" />
                <span>CURATED SETS</span>
                <span>/</span>
                <span>2-FRAME PAIRS</span>
              </div>
              <h2 className="font-serif text-3xl sm:text-5xl font-normal text-[#1F211D] tracking-tight">
                Curated Collections.
              </h2>
              <p className="text-sm text-[#1F211D]/80 leading-relaxed font-normal">
                Coordinated sets of two A4 frames designed to hang together. Save ৳99 when purchasing the complete set (৳899 total), or explore individual designs.
              </p>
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
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono tracking-wider uppercase text-[#F15B3B] font-semibold bg-[#F15B3B]/10 px-2 py-0.5 rounded-[1px]">
                            {pricing.frameCount} FRAMES · SET
                          </span>
                          <span className="text-[10px] font-mono text-[#77766C]">
                            Save {formatPrice(pricing.savings)}
                          </span>
                        </div>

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
      {/* 3. SECTION: REAL HOMEPAGE PRODUCT CAROUSEL                    */}
      {/* ============================================================ */}
      {loading ? (
        <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-12 animate-pulse">
          <div className="h-8 bg-[#EBE6DC] w-48 mb-8" />
          <div className="flex gap-6 overflow-hidden">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="w-[300px] h-[400px] bg-[#FAF8F5] border border-[#DED8CC] shrink-0 p-4" />
            ))}
          </div>
        </section>
      ) : featuredProducts.length > 0 ? (
        <ProductCarousel
          products={featuredProducts}
          title="Find your frame."
          subtitle="Essential configurations in matte black and studio satin white. Handcrafted with shatterproof optical acrylic glazing."
        />
      ) : null}

      {/* ============================================================ */}
      {/* 3. SECTION: PUT YOUR PHOTO IN THE PICTURE (Custom Studio)     */}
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
      {/* 4. SECTION: THE FOUNDERS AND THE STORY (Approved Canonical)   */}
      {/* ============================================================ */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        <div className="border-t border-[#DED8CC] pt-16 sm:pt-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Story Column */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C]">
                <span>OUR STORY</span>
                <span className="text-[#DED8CC]">/</span>
                <span>TWO FOUNDERS</span>
              </div>

              <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-normal text-[#1F211D] leading-tight text-balance">
                “Sawah began with two founders, a simple idea, and bigger ambitions: to help people give their favourite photos a place in everyday life.”
              </h2>

              <div className="space-y-4 text-sm sm:text-base text-[#1F211D]/80 leading-relaxed max-w-2xl">
                <p>
                  We’re starting with handmade A4 picture frames in black and white, with portrait and landscape options and shatterproof acrylic glazing. Customers can upload their own photos to preview them in a frame.
                </p>
                <p>
                  We hope to grow Sawah into a bigger brand with more collections over time. This is the beginning.
                </p>
              </div>

              <div className="pt-2">
                <Link
                  href="/about"
                  className="text-xs font-semibold tracking-wider uppercase text-[#1F211D] underline underline-offset-4 hover:text-[#F15B3B] transition-colors inline-flex items-center gap-1.5"
                >
                  <span>Read our story</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Frame Index Craft Specifications */}
            <div className="lg:col-span-5 bg-[#FAF8F5] border border-[#DED8CC] p-7 space-y-5 rounded-[2px]">
              <span className="text-[11px] font-mono tracking-[0.14em] uppercase text-[#77766C] block">
                CRAFT SPECIFICATIONS
              </span>

              <div className="space-y-4 text-xs divide-y divide-[#DED8CC]">
                <div className="pt-2 first:pt-0">
                  <h3 className="font-semibold text-[#1F211D] uppercase tracking-wider text-[11px] mb-1">
                    Contemporary Mouldings
                  </h3>
                  <p className="text-[#77766C] leading-relaxed">
                    20mm face width, 24mm profile depth. Mitered 45° joinery in velvety matte charcoal black and studio satin white.
                  </p>
                </div>

                <div className="pt-3">
                  <h3 className="font-semibold text-[#1F211D] uppercase tracking-wider text-[11px] mb-1">
                    Shatterproof Optical Acrylic
                  </h3>
                  <p className="text-[#77766C] leading-relaxed">
                    2mm crystal-clear optical acrylic glazing. Light, resilient, safe for home walls, and protected during courier transit.
                  </p>
                </div>

                <div className="pt-3">
                  <h3 className="font-semibold text-[#1F211D] uppercase tracking-wider text-[11px] mb-1">
                    Ready to Hang
                  </h3>
                  <p className="text-[#77766C] leading-relaxed">
                    Pre-installed dual brass D-ring hanging hardware and protective dust backing included with every frame.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
