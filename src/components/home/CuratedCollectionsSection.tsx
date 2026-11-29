import React from 'react';
import { Link } from '../../context/RouterContext';
import { Collection, Product } from '../../types';
import { getCollectionPricing } from '../../services/product-service';
import { CollectionCoverMedia } from '../ui/CollectionCoverMedia';
import { partitionCollectionsShowcase } from '../../utils/homepage-gallery';
import { formatPrice } from '../../utils/pricing';
import { computeStaggerDelay } from '../../utils/scroll-motion';
import {
  ScrollReveal,
  ScrollRule,
  ScrollStaggerGroup,
  ScrollStaggerItem,
} from '../ui/ScrollMotion';
import { ArrowRight } from 'lucide-react';

export interface CuratedCollectionsSectionProps {
  collections: Collection[];
  allProducts: Product[];
  loading: boolean;
}

function getCollectionMemberProducts(col: Collection, allProducts: Product[]): Product[] {
  return allProducts.filter(
    (p) =>
      col.productIds?.includes(p.id) ||
      col.productIds?.includes(p.slug) ||
      p.collectionId === col.id
  );
}

export const CuratedCollectionsSection: React.FC<CuratedCollectionsSectionProps> = ({
  collections,
  allProducts,
  loading,
}) => {
  const { leadCollection, supportingCollections } = partitionCollectionsShowcase(collections);

  return (
    <section
      aria-labelledby="curated-collections-heading"
      className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12"
      data-testid="curated-collections-section"
    >
      <div className="space-y-8 sm:space-y-12">
        {/* Editorial Header */}
        <div>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6 pb-6 sm:pb-8">
            <div className="max-w-xl space-y-2 sm:space-y-2.5">
              <ScrollReveal distance={12} duration={0.55}>
                <p className="text-[11px] font-mono tracking-[0.18em] uppercase text-[#1F211D]/70">
                  THE FRAME INDEX · CURATED SUITES
                </p>
              </ScrollReveal>
              <ScrollReveal delay={0.07} distance={18} duration={0.68}>
                <h2
                  id="curated-collections-heading"
                  className="font-serif text-3xl sm:text-5xl font-normal text-[#1F211D] tracking-[-0.01em] leading-[1.05]"
                >
                  Curated Collections.
                </h2>
              </ScrollReveal>
            </div>

            {collections.length > 0 && (
              <ScrollReveal delay={0.14} distance={12} duration={0.55}>
                <Link
                  href="/collections"
                  className="group min-h-[36px] sm:min-h-0 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.14em] uppercase text-[#1F211D] hover:text-[#F15B3B] transition-colors shrink-0 whitespace-nowrap pb-1"
                >
                  <span>View All Collections</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </ScrollReveal>
            )}
          </div>
          <ScrollRule className="bg-[#1F211D]/15 dark:bg-[#2D302A]" />
        </div>

        {/* Loading, Artwork-Led Editorial Showcase, or Empty State */}
        {loading ? (
          <div className="space-y-6 sm:space-y-8 animate-pulse">
            <div className="h-[260px] sm:h-[380px] bg-[#FAF8F5] border border-[#DED8CC]" />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-52 sm:h-72 bg-[#FAF8F5] border border-[#DED8CC]" />
              ))}
            </div>
          </div>
        ) : leadCollection ? (
          <div className="space-y-10 sm:space-y-16">
            {/* Lead Editorial Collection Feature */}
            {(() => {
              const pricing = getCollectionPricing(leadCollection);
              const colProducts = getCollectionMemberProducts(leadCollection, allProducts);
              const frameCount =
                colProducts.length > 0
                  ? colProducts.length
                  : leadCollection.productIds?.length || pricing.frameCount || 1;

              return (
                <article className="group grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-14 items-center">
                  <ScrollReveal
                    distance={22}
                    scale={1.025}
                    duration={0.78}
                    className="lg:col-span-7"
                  >
                    <Link
                      href={`/collections/${leadCollection.slug}`}
                      className="block aspect-[4/3] sm:aspect-[16/11] bg-[#EFE9DF] border border-[#DED8CC] group-hover:border-[#1F211D] transition-colors overflow-hidden relative cursor-pointer rounded-[2px]"
                      aria-label={`View ${leadCollection.title}`}
                    >
                      <CollectionCoverMedia
                        collectionId={leadCollection.id}
                        imagePath={leadCollection.imagePath}
                        title={leadCollection.title}
                        products={colProducts}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.015]"
                      />
                    </Link>
                  </ScrollReveal>

                  <ScrollStaggerGroup className="lg:col-span-5 space-y-4 sm:space-y-5">
                    <ScrollStaggerItem distance={12}>
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono tracking-[0.18em] uppercase text-[#1F211D]/65">
                        <span>SUITE 01</span>
                        <span>{frameCount} × ISO A4</span>
                      </div>
                    </ScrollStaggerItem>

                    <ScrollStaggerItem distance={16}>
                      <h3 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-normal text-[#1F211D] group-hover:text-[#F15B3B] transition-colors leading-[1.08]">
                        <Link href={`/collections/${leadCollection.slug}`}>
                          {leadCollection.title}
                        </Link>
                      </h3>
                    </ScrollStaggerItem>

                    <ScrollStaggerItem distance={14}>
                      <p className="text-sm sm:text-base text-[#1F211D]/80 leading-relaxed">
                        {leadCollection.leadStory || leadCollection.description}
                      </p>
                    </ScrollStaggerItem>

                    <ScrollStaggerItem distance={12}>
                      <div className="pt-3 sm:pt-4 flex flex-wrap items-baseline justify-between gap-4 border-t border-[#1F211D]/15">
                        <div className="flex items-baseline gap-2.5">
                          <span className="font-serif text-2xl sm:text-3xl text-[#1F211D] tabular-nums">
                            {formatPrice(pricing.basePrice)}
                          </span>
                          <span className="text-xs font-mono text-[#1F211D]/70 tabular-nums">
                            Set of {frameCount} {frameCount === 1 ? 'frame' : 'frames'}
                          </span>
                        </div>

                        <Link
                          href={`/collections/${leadCollection.slug}`}
                          className="min-h-[36px] sm:min-h-0 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.14em] uppercase text-[#1F211D] hover:text-[#F15B3B] transition-colors"
                        >
                          <span>Explore Collection</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                        </Link>
                      </div>
                    </ScrollStaggerItem>
                  </ScrollStaggerGroup>
                </article>
              );
            })()}

            {/* Supporting Collections Clean Row */}
            {supportingCollections.length > 0 && (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-8 lg:gap-10 items-start pt-2 sm:pt-4">
                {supportingCollections.map((col, idx) => {
                  const pricing = getCollectionPricing(col);
                  const colProducts = getCollectionMemberProducts(col, allProducts);
                  const frameCount =
                    colProducts.length > 0
                      ? colProducts.length
                      : col.productIds?.length || pricing.frameCount || 1;

                  return (
                    <ScrollReveal
                      key={col.id}
                      delay={computeStaggerDelay(idx % 3, 0.07, 0.02)}
                      distance={18}
                      duration={0.6}
                      className="h-full"
                    >
                      <article className="group flex flex-col justify-between h-full">
                        <div>
                          <Link
                            href={`/collections/${col.slug}`}
                            className="block aspect-[4/5] bg-[#EFE9DF] border border-[#DED8CC] group-hover:border-[#1F211D] transition-colors overflow-hidden relative cursor-pointer rounded-[2px]"
                            aria-label={`View ${col.title}`}
                          >
                            <CollectionCoverMedia
                              collectionId={col.id}
                              imagePath={col.imagePath}
                              title={col.title}
                              products={colProducts}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                            />
                          </Link>

                          <div className="pt-2.5 sm:pt-4 space-y-1 sm:space-y-1.5">
                            <span className="block text-[10px] font-mono tracking-[0.16em] uppercase text-[#1F211D]/60 tabular-nums">
                              SUITE {String(idx + 2).padStart(2, '0')}
                            </span>
                            <h3 className="font-serif text-lg sm:text-2xl font-normal text-[#1F211D] group-hover:text-[#F15B3B] transition-colors leading-snug">
                              <Link href={`/collections/${col.slug}`}>{col.title}</Link>
                            </h3>

                            <p className="text-[11px] sm:text-sm text-[#1F211D]/75 leading-relaxed line-clamp-2 hidden sm:block">
                              {col.description}
                            </p>
                          </div>
                        </div>

                        <div className="mt-2.5 sm:mt-4 pt-2.5 sm:pt-3 border-t border-[#1F211D]/15 flex items-baseline justify-between gap-2">
                          <span className="text-base sm:text-xl font-serif font-normal text-[#1F211D] tabular-nums">
                            {formatPrice(pricing.basePrice)} · <span className="text-[10px] sm:text-xs font-mono text-[#1F211D]/70">{frameCount} pcs</span>
                          </span>

                          <Link
                            href={`/collections/${col.slug}`}
                            className="text-[11px] sm:text-xs font-semibold tracking-[0.14em] uppercase text-[#1F211D] group-hover:text-[#F15B3B] inline-flex items-center gap-1 sm:gap-1.5 transition-colors shrink-0 min-h-[32px] sm:min-h-0"
                          >
                            <span>View</span>
                            <ArrowRight className="w-3 h-3 sm:w-3.5 sm:h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                          </Link>
                        </div>
                      </article>
                    </ScrollReveal>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div
            className="border border-[#DED8CC] bg-[#FAF8F5] p-8 sm:p-14 text-center rounded-[2px] max-w-2xl mx-auto my-4 space-y-4"
            data-testid="curated-collections-empty-state"
          >
            <div className="flex items-center justify-center gap-2 text-[10px] sm:text-xs font-mono tracking-[0.16em] uppercase text-[#77766C]">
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
                <span>Custom Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
