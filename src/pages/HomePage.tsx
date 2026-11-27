import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from '../context/RouterContext';
import { Product, Collection } from '../types';
import { getProducts, getCollections, subscribeToCatalog } from '../services/product-service';
import { FlowButton } from '../components/ui/flow-button';
import { HeroShowcase } from '../components/home/HeroShowcase';
import { EditorialMarquee } from '../components/home/EditorialMarquee';
import { OrbitalFrameExperience } from '../components/home/OrbitalFrameExperience';
import { ArrowRight, Sparkles } from 'lucide-react';
import { PictureRailGallery, adaptProductsToPictureRailItems } from '../components/ui/picture-rail-gallery';
import { CuratedCollectionsSection } from '../components/home/CuratedCollectionsSection';
import { CustomFramingSpotlight } from '../components/home/CustomFramingSpotlight';
import { FinalConversionSection } from '../components/home/FinalConversionSection';
import { SEOHead } from '../components/seo/SEOHead';

const FOUNDER_STORY_QUOTE =
  'Sawah began with two founders, a simple idea, and bigger ambitions: to help people give their favourite photos a place in everyday life.';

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
      setFeaturedProducts(prodsToShow.slice(0, 15));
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

  const railItems = useMemo(() => {
    const prods = featuredProducts.length > 0 ? featuredProducts : allProducts;
    return adaptProductsToPictureRailItems(prods);
  }, [featuredProducts, allProducts]);

  return (
    <div className="pb-20 sm:pb-24">
      <SEOHead
        title="SAWAH — Contemporary Picture Framing in Dhaka"
        description="Handcrafted contemporary A4 picture frames in Dhaka. Velvet matte black & studio white finishes, shatterproof acrylic front protection, and glossy photo paper printing from ৳499."
        canonicalPath="/"
        ogType="website"
      />

      {/* A. HERO — Restrained Studio Opening & Dynamic Framed Artwork Showcase */}
      <section className="pt-5 sm:pt-16 pb-10 sm:pb-24" data-testid="hero-section">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-6 space-y-4 sm:space-y-8">
              <p className="text-[10px] sm:text-[11px] font-mono tracking-[0.18em] uppercase text-[#77766C]">
                SAWAH STUDIO · DHAKA
              </p>

              <h1 className="font-serif text-[40px] sm:text-6xl lg:text-[78px] xl:text-[86px] text-[#1F211D] leading-[0.98] tracking-[-0.015em] font-normal text-balance">
                Your photos. <br />
                <span className="italic font-normal">Given a place.</span>
              </h1>

              <p className="text-sm sm:text-lg text-[#1F211D]/80 font-normal leading-relaxed max-w-lg">
                Turn the moments worth keeping into something you can live with. Handcrafted ISO A4 frames with 2mm shatterproof acrylic and complimentary glossy photo printing in Dhaka.
              </p>

              <div className="pt-1 sm:pt-2 flex flex-wrap items-center gap-2.5 sm:gap-5">
                <FlowButton
                  href="/collections"
                  text="Curated Collections"
                />

                <Link
                  href="/shop"
                  className="min-h-[44px] px-4 sm:px-6 py-3 sm:py-4 bg-[#FAF8F5] border border-[#1F211D] text-[#1F211D] text-[11px] sm:text-xs font-semibold tracking-[0.12em] uppercase rounded-[2px] hover:bg-white hover:text-[#F15B3B] active:translate-y-[1px] transition-all inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>All Products</span>
                </Link>

                <Link
                  href="/custom-frame"
                  className="min-h-[44px] px-4 sm:px-6 py-3 sm:py-4 bg-[#FAF8F5] border border-[#DED8CC] hover:border-[#1F211D] text-[#1F211D] text-[11px] sm:text-xs font-semibold tracking-[0.12em] uppercase rounded-[2px] hover:bg-white active:translate-y-[1px] transition-all inline-flex items-center gap-2 cursor-pointer shadow-2xs"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F15B3B]" />
                  <span>Custom Studio</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 relative">
              <HeroShowcase products={featuredProducts} collections={collections} loading={loading} />
            </div>
          </div>
        </div>
      </section>

      {/* B. EDITORIAL TRANSITION MARQUEE (Recovered from original GitHub homepage) */}
      <EditorialMarquee />

      {/* C. SIGNATURE CENTERPIECE — Desktop-Exclusive 3D Frame Assembly / Mobile Static Interior Wall */}
      <OrbitalFrameExperience />

      {/* D. THE HANGING PICTURE RAIL GALLERY (Recovered from original GitHub homepage) */}
      {loading ? (
        <section
          className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 py-10 sm:py-12 animate-pulse border-t border-[#DED8CC] dark:border-[#2D302A]"
          data-testid="picture-rail-loading"
        >
          <div className="flex flex-col items-center gap-3 mb-8 text-center">
            <div className="h-3 bg-[#EBE6DC] w-48 rounded-[1px]" />
            <div className="h-10 bg-[#EBE6DC] w-72 sm:w-96 rounded-[1px]" />
          </div>
          <div className="h-[320px] sm:h-[360px] bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] flex items-center justify-center">
            <div className="h-1 bg-[#EBE6DC] w-full max-w-xl" />
          </div>
        </section>
      ) : railItems.length > 0 ? (
        <div
          className="border-t border-[#DED8CC] dark:border-[#2D302A]"
          data-testid="picture-rail-section"
        >
          <PictureRailGallery
            items={railItems}
            eyebrow="SAWAH · CONTEMPORARY FRAMING"
            heading="Your walls, in a new light."
            caption="Find the frame that feels like yours."
            action={
              <Link
                href="/shop"
                className="min-h-[44px] inline-flex items-center gap-2 rounded-[2px] bg-[#1F211D] px-6 py-3.5 text-xs font-semibold tracking-[0.14em] uppercase text-[#F4F0E8] hover:bg-[#F15B3B] hover:text-white active:translate-y-[1px] transition-all cursor-pointer shadow-xs"
              >
                <span>Explore frames</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            }
          />
        </div>
      ) : null}

      {/* E. CURATED COLLECTIONS (Alternating Muted Sage Editorial Band) */}
      <div className="py-12 sm:py-24 bg-sage/70 border-y border-[#DED8CC] dark:border-[#2D302A]">
        <CuratedCollectionsSection
          collections={collections}
          allProducts={allProducts}
          loading={loading}
        />
      </div>

      {/* F. CUSTOM FRAMING */}
      <div className="pb-12 sm:pb-24">
        <CustomFramingSpotlight />
      </div>

      {/* G. FINAL CONVERSION & FOUNDER ETHOS */}
      <div className="overflow-hidden">
        <FinalConversionSection founderQuote={FOUNDER_STORY_QUOTE} />
      </div>
    </div>
  );
};
