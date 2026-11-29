import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from '../context/RouterContext';
import { Product, Collection } from '../types';
import { getProducts, getCollections, subscribeToCatalog } from '../services/product-service';
import { FlowButton } from '../components/ui/flow-button';
import { HeroShowcase } from '../components/home/HeroShowcase';
import { EditorialMarquee } from '../components/home/EditorialMarquee';
import { OrbitalFrameExperience } from '../components/home/OrbitalFrameExperience';
import { ArrowRight } from 'lucide-react';
import { PictureRailGallery, adaptProductsToPictureRailItems } from '../components/ui/picture-rail-gallery';
import { CuratedCollectionsSection } from '../components/home/CuratedCollectionsSection';
import { CustomFramingSpotlight } from '../components/home/CustomFramingSpotlight';
import { FinalConversionSection } from '../components/home/FinalConversionSection';
import { SEOHead } from '../components/seo/SEOHead';
import { MountEntrance, ScrollProgressRule } from '../components/ui/ScrollMotion';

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
      <ScrollProgressRule />
      <SEOHead
        title="SAWAH — Contemporary Picture Framing in Dhaka"
        description="Handcrafted contemporary A4 picture frames in Dhaka. Velvet matte black & studio white finishes, shatterproof acrylic front protection, and glossy photo paper printing from ৳499."
        canonicalPath="/"
        ogType="website"
      />

      {/* A. HERO — Art-Directed Studio Opening & Dynamic Framed Artwork Showcase */}
      <section className="pt-4 sm:pt-14 lg:pt-16 pb-9 sm:pb-20 lg:pb-24" data-testid="hero-section">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-12 lg:gap-14 items-center">
            <div className="lg:col-span-6 space-y-3 sm:space-y-7">
              <MountEntrance delay={0} distance={10} duration={0.52}>
                <p className="text-[10px] sm:text-[11px] font-mono tracking-[0.2em] uppercase text-[#77766C]">
                  THE FRAME INDEX · DHAKA STUDIO
                </p>
              </MountEntrance>

              <MountEntrance delay={0.07} distance={16} duration={0.64}>
                <h1 className="font-serif text-[36px] sm:text-6xl lg:text-[74px] xl:text-[84px] text-[#1F211D] leading-[0.98] tracking-[-0.02em] font-normal text-balance">
                  Your photos. <br />
                  <span className="italic font-normal">Given a place.</span>
                </h1>
              </MountEntrance>

              <MountEntrance delay={0.14} distance={14} duration={0.6}>
                <p className="text-[13px] sm:text-[17px] text-[#1F211D]/80 font-normal leading-relaxed max-w-lg">
                  Handcrafted ISO A4 frames with 2mm shatterproof acrylic and complimentary glossy photo printing—made to live on your walls in Dhaka.
                </p>
              </MountEntrance>

              {/* Focused CTA Hierarchy: 1 Primary Action + 1 Calm Secondary Route */}
              <MountEntrance delay={0.2} distance={12} duration={0.58}>
                <div className="pt-1 sm:pt-2 flex flex-wrap items-center gap-2.5 sm:gap-4">
                  <FlowButton
                    href="/custom-frame"
                    text="Create Your Frame"
                    className="!px-5 sm:!px-8"
                  />

                  <Link
                    href="/shop"
                    className="min-h-[48px] px-4 sm:px-6 py-3.5 bg-[#FAF8F5] border border-[#1F211D] text-[#1F211D] text-[11px] sm:text-xs font-semibold tracking-[0.12em] sm:tracking-[0.14em] uppercase rounded-[2px] hover:bg-[#1F211D] hover:text-[#F4F0E8] active:translate-y-[1px] transition-all inline-flex items-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <span>Explore Frames</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </MountEntrance>

              {/* Architectural Studio Facts & Curated Sets Quiet Link */}
              <MountEntrance delay={0.27} distance={10} duration={0.55}>
                <div className="pt-3 sm:pt-4 border-t border-[#DED8CC] flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px] font-mono tracking-[0.06em] text-[#77766C] tabular-nums">
                  <span>First frame ৳499 · Extra ৳400 · ISO A4</span>
                  <Link
                    href="/collections"
                    className="text-[#1F211D] underline underline-offset-4 hover:text-[#F15B3B] transition-colors whitespace-nowrap"
                  >
                    Curated Gallery Sets &rarr;
                  </Link>
                </div>
              </MountEntrance>
            </div>

            <MountEntrance delay={0.12} distance={18} duration={0.7} className="lg:col-span-6 relative">
              <HeroShowcase products={featuredProducts} collections={collections} loading={loading} />
            </MountEntrance>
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
