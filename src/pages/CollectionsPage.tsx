import React, { useState, useEffect, useMemo } from 'react';
import { Link } from '../context/RouterContext';
import { Collection, Product } from '../types';
import {
  getCollections,
  getProducts,
  getCollectionPricing,
  subscribeToCatalog,
} from '../services/product-service';
import { useCart } from '../context/CartContext';
import { CollectionCoverMedia } from '../components/ui/CollectionCoverMedia';
import { formatPrice } from '../utils/pricing';
import { deriveCollectionFrameTone, matchCollectionProducts } from '../utils/catalog';
import {
  buildCollectionIndexEntries,
  buildCollectionsIntroSummary,
  CollectionIndexEntry,
} from '../utils/collections-index';
import { ArrowRight, Check, ChevronDown, ChevronUp, ShoppingBag } from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';
import { getCatalogDirectorySchema } from '../data/seo-config';

export interface CollectionsPageProps {
  collections?: Collection[];
  loading?: boolean;
}

interface CollectionPieceLedgerProps {
  products: Product[];
}

const MAX_INITIAL_LEDGER_ITEMS = 4;

const CollectionPieceLedger: React.FC<CollectionPieceLedgerProps> = ({ products }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!products || products.length === 0) {
    return null;
  }

  const hasMore = products.length > MAX_INITIAL_LEDGER_ITEMS;
  const visibleProducts =
    isExpanded || !hasMore ? products : products.slice(0, MAX_INITIAL_LEDGER_ITEMS);

  return (
    <div className="space-y-2.5 pt-1" data-testid="included-coordinated-designs">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[11px] font-mono tracking-[0.14em] uppercase text-[#77766C]">
          Included Frames ({products.length})
        </span>
        {hasMore && (
          <span className="text-[10px] font-mono text-[#77766C] tabular-nums">
            {isExpanded
              ? `All ${products.length} pieces`
              : `${MAX_INITIAL_LEDGER_ITEMS} of ${products.length}`}
          </span>
        )}
      </div>

      <ul className="border-t border-b border-[#DED8CC] dark:border-[#2D302A] divide-y divide-[#DED8CC]/80 dark:divide-[#2D302A]">
        {visibleProducts.map((prod, idx) => {
          const finishText = prod.finish === 'white' ? 'Studio White' : 'Matte Black';
          const orientationText = prod.orientation === 'landscape' ? 'Landscape' : 'Portrait';

          return (
            <li key={prod.id}>
              <Link
                href={`/products/${prod.slug}`}
                className="group/item py-3 min-h-[44px] flex items-center justify-between gap-3 transition-colors"
              >
                <div className="flex items-baseline gap-3 min-w-0">
                  <span className="text-[10px] font-mono text-[#77766C] tabular-nums shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <span className="block text-sm font-medium text-[#1F211D] group-hover/item:text-[#F15B3B] transition-colors truncate">
                      {prod.name}
                    </span>
                    <span className="block text-[11px] font-mono text-[#77766C] truncate">
                      {finishText} · {orientationText} · {prod.dimensions}
                    </span>
                  </div>
                </div>

                <span className="text-xs font-mono text-[#1F211D]/80 group-hover/item:text-[#F15B3B] inline-flex items-center gap-1.5 tabular-nums shrink-0 transition-colors">
                  <span>{formatPrice(prod.basePrice || 499)}</span>
                  <ArrowRight className="w-3 h-3 transition-transform duration-200 group-hover/item:translate-x-0.5" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {hasMore && (
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="min-h-[40px] py-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#77766C] hover:text-[#1F211D] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          aria-expanded={isExpanded}
        >
          {isExpanded ? (
            <>
              <span>Show fewer pieces</span>
              <ChevronUp className="w-3.5 h-3.5" />
            </>
          ) : (
            <>
              <span>Show all {products.length} frames</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      )}
    </div>
  );
};

interface CollectionStageProps {
  entry: CollectionIndexEntry;
  priority: boolean;
}

const CollectionStage: React.FC<CollectionStageProps> = ({ entry, priority }) => {
  const { collection, includedProducts, variant } = entry;

  if (variant === 'sage-lead' || variant === 'sage-reversed') {
    const offsetSide =
      variant === 'sage-lead'
        ? 'pt-4 sm:pt-6 pl-4 sm:pl-6 pb-4 sm:pb-6 pr-0'
        : 'pt-4 sm:pt-6 pr-4 sm:pr-6 pb-4 sm:pb-6 pl-0';
    const planePosition =
      variant === 'sage-lead'
        ? 'top-0 left-0 bottom-0 right-6 sm:right-10'
        : 'top-0 right-0 bottom-0 left-6 sm:left-10';

    return (
      <div className={`relative ${offsetSide}`}>
        <div
          aria-hidden="true"
          className={`absolute ${planePosition} bg-sage/70 dark:bg-[#171916] rounded-[2px]`}
        />
        <Link
          href={`/collections/${collection.slug}`}
          className="group/stage relative z-10 block aspect-[4/3] sm:aspect-[16/11] bg-[#EFE9DF] border border-[#DED8CC] dark:border-[#2D302A] hover:border-[#1F211D] transition-colors overflow-hidden cursor-pointer shadow-xs"
          aria-label={`Explore ${collection.title}`}
        >
          <CollectionCoverMedia
            collectionId={collection.id}
            imagePath={collection.imagePath}
            title={collection.title}
            products={includedProducts}
            priority={priority}
            className="w-full h-full"
          />
        </Link>
      </div>
    );
  }

  if (variant === 'linen-reversed') {
    return (
      <div className="p-2 sm:p-3">
        <Link
          href={`/collections/${collection.slug}`}
          className="group/stage frame-double-border block aspect-[4/3] sm:aspect-[5/4] bg-[#EFE9DF] hover:border-[#1F211D] transition-colors overflow-hidden relative cursor-pointer"
          aria-label={`Explore ${collection.title}`}
        >
          <CollectionCoverMedia
            collectionId={collection.id}
            imagePath={collection.imagePath}
            title={collection.title}
            products={includedProducts}
            priority={priority}
            className="w-full h-full"
          />
        </Link>
      </div>
    );
  }

  // 'paper-asymmetric': open elevated editorial gallery wall stage
  return (
    <div className="pt-2 sm:pt-3">
      <Link
        href={`/collections/${collection.slug}`}
        className="group/stage block aspect-[4/3] sm:aspect-[16/10] bg-[#EFE9DF] border border-[#DED8CC] dark:border-[#2D302A] hover:border-[#1F211D] transition-colors overflow-hidden relative cursor-pointer"
        aria-label={`Explore ${collection.title}`}
      >
        <CollectionCoverMedia
          collectionId={collection.id}
          imagePath={collection.imagePath}
          title={collection.title}
          products={includedProducts}
          priority={priority}
          className="w-full h-full"
        />
      </Link>
    </div>
  );
};

export const CollectionsPage: React.FC<CollectionsPageProps> = ({
  collections: propCollections,
  loading: propLoading,
}) => {
  const { addItem } = useCart();
  const [internalCollections, setInternalCollections] = useState<Collection[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [internalLoading, setInternalLoading] = useState(propCollections === undefined);
  const [addedColId, setAddedColId] = useState<string | null>(null);

  const collections = propCollections !== undefined ? propCollections : internalCollections;
  const loading = propLoading !== undefined ? propLoading : internalLoading;

  useEffect(() => {
    if (propCollections !== undefined) return;

    let mounted = true;
    async function loadData() {
      try {
        const [cols, prods] = await Promise.all([getCollections(), getProducts()]);
        if (mounted) {
          setInternalCollections(cols);
          setAllProducts(prods);
        }
      } finally {
        if (mounted) setInternalLoading(false);
      }
    }
    loadData();

    const unsubscribe = subscribeToCatalog(() => {
      loadData();
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [propCollections]);

  const entries = useMemo(
    () => buildCollectionIndexEntries(collections, allProducts),
    [collections, allProducts]
  );

  const introSummary = useMemo(
    () => buildCollectionsIntroSummary(entries),
    [entries]
  );

  const handlePurchaseCollection = (e: React.MouseEvent, col: Collection) => {
    e.preventDefault();
    e.stopPropagation();

    const includedProds = matchCollectionProducts(allProducts, col.productIds);
    const pricing = getCollectionPricing({
      ...col,
      productIds: includedProds.map((p) => p.id),
      productCount: includedProds.length,
    });
    if (!col.isPurchasable || includedProds.length < 2) return;

    const includedNames = includedProds.map((p) => p.name);

    addItem({
      productId: `col-${col.id}`,
      variantId: `v-${col.id}`,
      name: col.title,
      sizeName: `Complete Set · ${pricing.frameCount} Frames`,
      dimensions: `${pricing.frameCount} × A4 (210 × 297 mm)`,
      price: pricing.basePrice,
      quantity: 1,
      imagePath: col.imagePath,
      frameTone: deriveCollectionFrameTone(col, includedProds),
      isCollection: true,
      collectionId: col.id,
      frameCount: pricing.frameCount,
      includedProductNames: includedNames,
    });

    setAddedColId(col.id);
    setTimeout(() => setAddedColId(null), 2400);
  };

  return (
    <div className="pb-0">
      <SEOHead
        title="Curated A4 Frame Collections · Gallery Wall Sets | SAWAH Dhaka"
        description="Explore coordinated handcrafted A4 picture frame collections for gallery walls in Dhaka. Order individual frames from ৳499 or curated sets with shatterproof acrylic."
        canonicalPath="/collections"
        ogType="website"
        ogImage="/images/editorial/gallery-interior-1200.webp"
        ogImageAlt="Curated handcrafted SAWAH A4 picture frame collections arranged on a gallery wall"
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Curated Collections', path: '/collections' },
        ]}
        jsonLd={getCatalogDirectorySchema({
          path: '/collections',
          name: 'Curated A4 Picture Frame Collections · SAWAH Dhaka',
          description:
            'Coordinated handcrafted A4 frames designed to hang together as cohesive gallery walls in Dhaka.',
          items: collections.map((col) => ({
            name: col.title,
            path: `/collections/${col.slug}`,
          })),
        })}
      />

      {/* 1. Compact Editorial Introduction — THE FRAME INDEX */}
      <section className="pt-8 sm:pt-14 pb-10 sm:pb-14 border-b border-[#DED8CC] dark:border-[#2D302A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
          <div className="max-w-3xl space-y-4 sm:space-y-5">
            <p className="text-[11px] font-mono tracking-[0.18em] uppercase text-[#77766C]">
              THE FRAME INDEX · DHAKA STUDIO
            </p>

            <h1 className="font-serif text-4xl sm:text-6xl lg:text-[64px] font-normal text-[#1F211D] leading-[1.02] tracking-[-0.02em] text-balance">
              Frames made to <span className="italic">belong together.</span>
            </h1>

            <p className="text-sm sm:text-base text-[#1F211D]/80 font-normal leading-relaxed max-w-xl">
              Coordinated handcrafted A4 frames designed to hang together as cohesive gallery walls. Matched in profile and finished in Dhaka — order as a bundle or choose individual pieces.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-mono tracking-[0.12em] uppercase text-[#77766C]">
              <span>
                {loading
                  ? 'Curated Suites'
                  : `${collections.length} Curated ${collections.length === 1 ? 'Suite' : 'Suites'}`}
              </span>
              <span aria-hidden="true">·</span>
              <span>210 × 297 mm ISO A4</span>
              <span aria-hidden="true">·</span>
              <span>{loading ? 'Bundle Pricing' : introSummary.pricingHighlight}</span>
              <span aria-hidden="true">·</span>
              <Link
                href="/shop"
                className="text-[#1F211D] underline underline-offset-4 hover:text-[#F15B3B] transition-colors"
              >
                Browse All Products &rarr;
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. The Collection Index — Asymmetric Editorial Spreads */}
      <section
        aria-label="Curated frame collections index"
        className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 pt-10 sm:pt-16 pb-10 sm:pb-16"
      >
        {loading ? (
          <div className="divide-y divide-[#DED8CC] dark:divide-[#2D302A]">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="py-10 sm:py-16 first:pt-0 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center animate-pulse"
              >
                <div className="lg:col-span-7 aspect-[16/11] bg-[#EBE6DC] border border-[#DED8CC]" />
                <div className="lg:col-span-5 space-y-4">
                  <div className="h-4 bg-[#EBE6DC] w-1/3" />
                  <div className="h-10 bg-[#EBE6DC] w-3/4" />
                  <div className="h-20 bg-[#EBE6DC] w-full" />
                  <div className="h-12 bg-[#EBE6DC] w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : entries.length > 0 ? (
          <div className="divide-y divide-[#DED8CC] dark:divide-[#2D302A]">
            {entries.map((entry) => {
              const {
                collection: col,
                indexCode,
                variant,
                isReversed,
                includedProducts,
                pricing,
                canPurchaseSet,
                specSummary,
                narrative,
                curatorialNote,
                classificationLabel,
                minPiecePrice,
              } = entry;

              const isAdded = addedColId === col.id;
              const isSymmetricPaper = variant === 'paper-asymmetric';
              const stageColSpan = isSymmetricPaper ? 'lg:col-span-6' : 'lg:col-span-7';
              const textColSpan = isSymmetricPaper ? 'lg:col-span-6' : 'lg:col-span-5';

              return (
                <article
                  key={col.id}
                  className="py-10 sm:py-16 first:pt-2 last:pb-8"
                  data-testid={`collection-feature-${col.id}`}
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-14 items-start">
                    {/* Visual Artwork Stage — Always first on mobile, top-aligned sticky on desktop */}
                    <div
                      className={`order-1 ${stageColSpan} ${
                        isReversed ? 'lg:order-2' : 'lg:order-1'
                      } lg:sticky lg:top-24`}
                    >
                      <CollectionStage entry={entry} priority={entry.index < 3} />
                    </div>

                    {/* Editorial Narrative, Piece Ledger & Actions */}
                    <div
                      className={`order-2 ${textColSpan} ${
                        isReversed ? 'lg:order-1' : 'lg:order-2'
                      } space-y-5 sm:space-y-6`}
                    >
                      {/* Index Header */}
                      <div className="flex items-baseline justify-between gap-4 border-b border-[#DED8CC] dark:border-[#2D302A] pb-3">
                        <span className="text-[11px] font-mono tracking-[0.18em] uppercase text-[#77766C] tabular-nums">
                          COLLECTION {indexCode}
                        </span>
                        <span
                          className={`text-[11px] font-mono tracking-[0.14em] uppercase ${
                            canPurchaseSet
                              ? 'text-[#F15B3B] font-semibold'
                              : 'text-[#77766C]'
                          }`}
                        >
                          {classificationLabel}
                        </span>
                      </div>

                      {/* Title, Tagline & Spec Summary */}
                      <div className="space-y-2.5">
                        <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-normal text-[#1F211D] leading-[1.08] tracking-[-0.005em]">
                          <Link
                            href={`/collections/${col.slug}`}
                            className="hover:text-[#F15B3B] transition-colors"
                          >
                            {col.title}
                          </Link>
                        </h2>

                        <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#77766C]">
                          {col.tagline}
                        </p>

                        {narrative && (
                          <p className="pt-1 text-sm sm:text-[15px] text-[#1F211D]/80 leading-relaxed">
                            {narrative}
                          </p>
                        )}

                        <p className="text-[11px] font-mono text-[#77766C] tracking-[0.06em]">
                          {specSummary}
                        </p>
                      </div>

                      {/* Included Individual Frames Ledger */}
                      <CollectionPieceLedger products={includedProducts} />

                      {/* Curatorial Hanging Note (when present) */}
                      {curatorialNote && (
                        <p className="text-xs text-[#77766C] leading-relaxed italic">
                          {curatorialNote}
                        </p>
                      )}

                      {/* Purchase Controls (Strictly for purchasable sets) OR Exploration Footer */}
                      <div className="pt-5 border-t border-[#DED8CC] dark:border-[#2D302A] space-y-4">
                        {canPurchaseSet ? (
                          <>
                            <div className="flex items-baseline justify-between gap-4">
                              <div className="space-y-0.5">
                                <div className="flex items-baseline gap-2.5">
                                  <span className="font-serif text-2xl sm:text-3xl font-normal text-[#1F211D] tabular-nums">
                                    {formatPrice(pricing.basePrice)}
                                  </span>
                                  {pricing.hasBundleSavings && (
                                    <span className="text-xs font-mono text-[#77766C] line-through tabular-nums">
                                      {formatPrice(pricing.regularTotal)}
                                    </span>
                                  )}
                                </div>
                                {pricing.hasBundleSavings && (
                                  <span className="text-[11px] font-mono text-[#F15B3B] font-semibold block">
                                    Save {formatPrice(pricing.savings)} with bundle pricing
                                  </span>
                                )}
                              </div>

                              <span className="text-[11px] font-mono text-[#77766C] tabular-nums">
                                {pricing.frameCount} × A4 {pricing.frameCount === 1 ? 'Frame' : 'Frames'}
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <button
                                type="button"
                                onClick={(e) => handlePurchaseCollection(e, col)}
                                className={`px-5 min-h-[46px] text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] transition-all inline-flex items-center justify-center gap-2 cursor-pointer ${
                                  isAdded
                                    ? 'bg-emerald-800 text-white'
                                    : 'bg-[#1F211D] text-[#F4F0E8] hover:bg-[#F15B3B] hover:text-white'
                                }`}
                              >
                                {isAdded ? (
                                  <>
                                    <Check className="w-4 h-4" />
                                    <span>Added to Bag</span>
                                  </>
                                ) : (
                                  <>
                                    <ShoppingBag className="w-4 h-4" />
                                    <span>Purchase Set</span>
                                  </>
                                )}
                              </button>

                              <Link
                                href={`/collections/${col.slug}`}
                                className="px-5 min-h-[46px] border border-[#1F211D] bg-[#FAF8F5] text-[#1F211D] text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] hover:bg-[#1F211D] hover:text-[#F4F0E8] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer text-center"
                              >
                                <span>Explore Collection</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </Link>
                            </div>
                          </>
                        ) : (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="space-y-0.5">
                              <span className="block font-serif text-xl sm:text-2xl text-[#1F211D] tabular-nums">
                                From {formatPrice(minPiecePrice)}
                              </span>
                              <span className="block text-[11px] font-mono uppercase tracking-[0.12em] text-[#77766C]">
                                {pricing.frameCount > 0
                                  ? `${pricing.frameCount} Individual ${pricing.frameCount === 1 ? 'Frame' : 'Frames'}`
                                  : 'Individual Frames'}
                              </span>
                            </div>

                            <Link
                              href={`/collections/${col.slug}`}
                              className="w-full sm:w-auto px-6 min-h-[46px] border border-[#1F211D] bg-[#FAF8F5] text-[#1F211D] text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] hover:bg-[#1F211D] hover:text-[#F4F0E8] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 whitespace-nowrap"
                            >
                              <span>Explore Collection</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div
            className="border border-[#DED8CC] dark:border-[#2D302A] bg-[#FAF8F5] p-8 sm:p-16 text-center rounded-[2px] space-y-4 max-w-2xl mx-auto my-6"
            data-testid="collections-page-empty-state"
          >
            <p className="text-[11px] font-mono tracking-[0.16em] uppercase text-[#77766C]">
              CURATED SUITES
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#1F211D] font-normal tracking-tight">
              No Collections Available Yet
            </h2>
            <p className="text-xs sm:text-sm text-[#77766C] leading-relaxed max-w-md mx-auto">
              Our curated collections will appear here when they're ready.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/shop"
                className="px-6 min-h-[44px] bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Browse All Products</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/custom-frame"
                className="px-6 min-h-[44px] border border-[#1F211D] bg-[#FAF8F5] text-[#1F211D] text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] hover:bg-[#1F211D] hover:text-[#F4F0E8] transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Custom Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* 3. Curatorial Ending — Shared Studio Standard */}
      <section className="bg-sage/70 dark:bg-[#171916] border-t border-[#DED8CC] dark:border-[#2D302A] py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-3 sm:space-y-4">
              <p className="text-[11px] font-mono tracking-[0.18em] uppercase text-[#77766C]">
                SHARED STUDIO STANDARD
              </p>
              <h2 className="font-serif text-3xl sm:text-5xl font-normal text-[#1F211D] leading-[1.05] tracking-[-0.015em] text-balance">
                Built to align across <span className="italic">every wall.</span>
              </h2>
              <p className="text-sm sm:text-base text-[#1F211D]/80 leading-relaxed max-w-2xl">
                Every collection shares the same 210 × 297 mm ISO A4 profile, 2 mm shatterproof acrylic glazing, and pre-installed hanging hardware — so sets purchased together or months apart always align cleanly.
              </p>
            </div>

            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row lg:justify-end gap-3">
              <Link
                href="/shop"
                className="w-full sm:w-auto px-7 min-h-[48px] bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <span>All Products</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/custom-frame"
                className="w-full sm:w-auto px-7 min-h-[48px] border border-[#1F211D] bg-[#FAF8F5] text-[#1F211D] text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] hover:bg-[#1F211D] hover:text-[#F4F0E8] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <span>Custom Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
