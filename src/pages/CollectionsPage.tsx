import React, { useState, useEffect } from 'react';
import { Link, useRouter } from '../context/RouterContext';
import { Collection, Product } from '../types';
import { getCollections, getProducts, getCollectionPricing, subscribeToCatalog } from '../services/product-service';
import { useCart } from '../context/CartContext';
import { CollectionCoverMedia } from '../components/ui/CollectionCoverMedia';
import { IncludedCoordinatedDesigns } from '../components/ui/IncludedCoordinatedDesigns';
import { formatPrice } from '../utils/pricing';
import { deriveCollectionFrameTone, matchCollectionProducts } from '../utils/catalog';
import { ArrowRight, ShoppingBag, Check, Sparkles, Layers } from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';
import { SITE_URL } from '../data/seo-config';

export interface CollectionsPageProps {
  collections?: Collection[];
  loading?: boolean;
}

export const CollectionsPage: React.FC<CollectionsPageProps> = ({
  collections: propCollections,
  loading: propLoading,
}) => {
  const { navigate } = useRouter();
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

  const handlePurchaseCollection = (e: React.MouseEvent, col: Collection) => {
    e.preventDefault();
    e.stopPropagation();

    const pricing = getCollectionPricing(col);
    if (!col.isPurchasable || pricing.frameCount === 0) return;

    const includedProds = matchCollectionProducts(allProducts, col.productIds);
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
    <div className="pb-28">
      <SEOHead
        title="Curated Frame Collections · Gallery Wall Sets | SAWAH"
        description="Discover coordinated A4 picture frame sets for gallery walls in Dhaka. Pair portrait & landscape frames with bundle pricing from ৳899."
        canonicalPath="/collections"
        ogType="website"
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Curated Collections', path: '/collections' },
        ]}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Curated Picture Frame Collections · SAWAH Dhaka',
          description:
            'Coordinated A4 frames designed to hang together in modern gallery walls with bundle savings.',
          url: `${SITE_URL}/collections`,
          mainEntity: {
            '@type': 'ItemList',
            itemListElement: collections.map((col, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: col.title,
              url: `${SITE_URL}/collections/${col.slug}`,
            })),
          },
        }}
      />

      {/* 1. Curatorial Header */}
      <section className="pt-12 sm:pt-16 pb-10 border-b border-[#DED8CC]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
          <div className="max-w-3xl space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono tracking-[0.16em] uppercase text-[#77766C]">
              <span className="w-1.5 h-1.5 bg-[#F15B3B] inline-block" />
              <span>CURATED SETS</span>
            </div>

            <h1 className="font-serif text-4xl sm:text-6xl font-normal text-[#1F211D] tracking-tight">
              Curated Collections
            </h1>

            <p className="text-base sm:text-lg text-[#1F211D]/80 font-normal leading-relaxed">
              Coordinated handcrafted A4 frames designed to hang together. Handcrafted and assembled with care in Dhaka. Save with bundle pricing when purchasing the complete set, or explore and order individual frames separately.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-mono text-[#77766C]">
              <span>
                {loading
                  ? 'Curated Suites'
                  : `${collections.length} Curated ${collections.length === 1 ? 'Suite' : 'Suites'}`}
              </span>
              <span>·</span>
              <span>Coordinated Multi-Frame Sets</span>
              <span>·</span>
              <span>From ৳899 (Save ৳99)</span>
              <span>·</span>
              <Link
                href="/shop"
                className="text-[#1F211D] underline underline-offset-4 hover:text-[#F15B3B] transition-colors"
              >
                Or browse All Products &rarr;
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Gallery Wall Collections Showcase */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pt-12 sm:pt-16 space-y-16 sm:space-y-24">
        {loading ? (
          <div className="space-y-16">
            {[1, 2].map((i) => (
              <div key={i} className="animate-pulse grid grid-cols-1 lg:grid-cols-12 gap-8 border border-[#DED8CC] p-8 bg-[#FAF8F5]">
                <div className="lg:col-span-7 aspect-[4/3] bg-[#EBE6DC]" />
                <div className="lg:col-span-5 space-y-4">
                  <div className="h-6 bg-[#EBE6DC] w-1/3" />
                  <div className="h-10 bg-[#EBE6DC] w-3/4" />
                  <div className="h-20 bg-[#EBE6DC] w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : collections.length > 0 ? (
          collections.map((col, index) => {
            const pricing = getCollectionPricing(col);
            const includedProds = matchCollectionProducts(allProducts, col.productIds);
            const canPurchaseSet = Boolean(col.isPurchasable) && pricing.frameCount > 0;
            const isAdded = addedColId === col.id;
            const isReversed = index % 2 === 1;

            return (
              <article
                key={col.id}
                className="border border-[#DED8CC] bg-[#FAF8F5] rounded-[2px] overflow-hidden transition-all duration-300 hover:border-[#1F211D]"
                data-testid={`collection-feature-${col.id}`}
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                  {/* Visual Gallery Showcase Column */}
                  <div
                    className={`lg:col-span-7 bg-[#EFE9DF] border-b lg:border-b-0 ${
                      isReversed ? 'lg:order-2 lg:border-l' : 'lg:order-1 lg:border-r'
                    } border-[#DED8CC] relative group min-h-[300px] sm:min-h-[360px] lg:min-h-[400px] flex items-center justify-center overflow-hidden`}
                  >
                    <Link
                      href={`/collections/${col.slug}`}
                      className="block w-full h-full cursor-pointer"
                      aria-label={`Explore ${col.title}`}
                    >
                      <CollectionCoverMedia
                        collectionId={col.id}
                        imagePath={col.imagePath}
                        title={col.title}
                        products={includedProds}
                        className="w-full h-full"
                      />
                    </Link>
                  </div>

                  {/* Editorial Curatorial Narrative Column */}
                  <div
                    className={`lg:col-span-5 p-6 sm:p-10 lg:p-12 flex flex-col justify-between space-y-8 ${
                      isReversed ? 'lg:order-1' : 'lg:order-2'
                    }`}
                  >
                    <div className="space-y-4">
                      {/* Curatorial Header */}
                      <div className="flex items-center justify-between gap-4 border-b border-[#DED8CC] pb-3">
                        <span className="text-xs font-mono tracking-[0.18em] uppercase text-[#77766C]">
                          COLLECTION {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="text-[11px] font-mono tracking-wider uppercase text-[#F15B3B] font-semibold bg-[#F15B3B]/10 px-2.5 py-0.5 rounded-[1px]">
                          Complete Set · {pricing.frameCount} Frames
                        </span>
                      </div>

                      {/* Collection Title */}
                      <div>
                        <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#1F211D] leading-tight">
                          <Link
                            href={`/collections/${col.slug}`}
                            className="hover:text-[#F15B3B] transition-colors"
                          >
                            {col.title}
                          </Link>
                        </h2>
                        <p className="text-xs font-mono text-[#77766C] mt-1 uppercase tracking-wider">
                          {col.tagline}
                        </p>
                      </div>


                      {/* Curated Display of Included Individual Designs */}
                      <IncludedCoordinatedDesigns products={includedProds} />
                    </div>

                    {/* Purchasing & Explore Actions */}
                    <div className="pt-6 border-t border-[#DED8CC] space-y-4">
                      <div className="flex items-baseline justify-between">
                        <div>
                          <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-serif font-normal text-[#1F211D] tabular-nums">
                              {formatPrice(pricing.basePrice)}
                            </span>
                            <span className="text-xs font-mono text-[#77766C] line-through">
                              {formatPrice(pricing.frameCount * 499)}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono text-[#F15B3B] font-semibold block">
                            Save {formatPrice(pricing.savings)} with bundle pricing
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-[#77766C]">
                          {pricing.frameCount} × A4 Frames
                        </span>
                      </div>

                      <div className={`grid grid-cols-1 ${canPurchaseSet ? 'sm:grid-cols-2' : ''} gap-3`}>
                        <Link
                          href={`/collections/${col.slug}`}
                          className="px-5 py-3.5 border border-[#1F211D] bg-white text-[#1F211D] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#FAF8F5] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer text-center"
                        >
                          <span>Explore Collection</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>

                        {canPurchaseSet && (
                          <button
                            onClick={(e) => handlePurchaseCollection(e, col)}
                            className={`px-5 py-3.5 text-xs font-semibold tracking-wider uppercase rounded-[2px] transition-all inline-flex items-center justify-center gap-2 cursor-pointer shadow-xs ${
                              isAdded
                                ? 'bg-emerald-800 text-white'
                                : 'bg-[#1F211D] text-[#F4F0E8] hover:bg-[#1F211D]/90'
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
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })
        ) : (
          <div
            className="border border-[#DED8CC] bg-[#FAF8F5] p-12 sm:p-20 text-center rounded-[2px] space-y-4 max-w-2xl mx-auto"
            data-testid="collections-page-empty-state"
          >
            <div className="flex items-center justify-center gap-2 text-xs font-mono tracking-[0.16em] uppercase text-[#77766C]">
              <span className="w-1.5 h-1.5 bg-[#77766C]" />
              <span>CURATED SUITES</span>
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#1F211D] font-normal tracking-tight">
              No Collections Available Yet
            </h2>
            <p className="text-xs sm:text-sm text-[#77766C] leading-relaxed max-w-md mx-auto">
              Our curated collections will appear here when they're ready.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/shop"
                className="px-6 py-3 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Browse All Products</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/custom-frame"
                className="px-6 py-3 border border-[#DED8CC] bg-white text-[#1F211D] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:border-[#1F211D] transition-colors inline-flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#F15B3B]" />
                <span>Custom Studio</span>
              </Link>
            </div>
          </div>
        )}

        {/* 3. Curatorial Interlude: Why We Curate in Coordinated Sets */}
        <div className="border border-[#DED8CC] bg-white p-8 sm:p-12 lg:p-16 rounded-[2px] relative overflow-hidden">
          <div className="max-w-2xl space-y-4">
            <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#F15B3B]">
              <Layers className="w-4 h-4" />
              <span>CURATED COLLECTIONS</span>
            </div>
            <h3 className="font-serif text-3xl sm:text-4xl font-normal text-[#1F211D]">
              Frames designed to hang together.
            </h3>
            <p className="text-xs sm:text-sm text-[#77766C] leading-relaxed">
              Each collection features complementary A4 frames that share the same clean profile and shatterproof acrylic front protection. Whether you mount them side by side or stacked, they arrive ready to hang with a pre-installed wall-hanging hook.
            </p>
            <div className="pt-4 flex flex-wrap items-center gap-4">
              <Link
                href="/shop"
                className="px-6 py-3.5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors inline-flex items-center gap-2"
              >
                <span>Browse All Products</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/custom-frame"
                className="px-6 py-3.5 border border-[#DED8CC] text-[#1F211D] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:border-[#1F211D] transition-colors inline-flex items-center gap-2"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#F15B3B]" />
                <span>Mount Your Own Photos</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
