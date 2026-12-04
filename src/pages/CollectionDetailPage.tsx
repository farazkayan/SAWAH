import React, { useState, useEffect } from 'react';
import { useRouter, Link } from '../context/RouterContext';
import { Collection, Product } from '../types';
import {
  getCollectionBySlug,
  getProductsByCollection,
  getCollections,
  getCollectionPricing,
  subscribeToCatalog,
} from '../services/product-service';
import { useCart } from '../context/CartContext';
import { CollectionCoverMedia } from '../components/ui/CollectionCoverMedia';
import { ProductMedia } from '../components/ui/ProductMedia';
import { IncludedCoordinatedDesigns } from '../components/ui/IncludedCoordinatedDesigns';
import { formatPrice } from '../utils/pricing';
import { clampFrameQuantity, deriveCollectionFrameTone, getDisplayProductTitle } from '../utils/catalog';
import {
  ArrowLeft,
  ArrowRight,
  ShoppingBag,
  Check,
  ShieldCheck,
  Ruler,
  Layers,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
} from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';
import { getCollectionSchema } from '../data/seo-config';
import { buildCollectionSeoMeta, buildProductAltText } from '../utils/seo-content';

export const CollectionDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { navigate } = useRouter();
  const { addItem } = useCart();

  const [collection, setCollection] = useState<Collection | null>(null);
  const [includedProducts, setIncludedProducts] = useState<Product[]>([]);
  const [otherCollections, setOtherCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);

  const [setQuantity, setSetQuantity] = useState<number>(1);
  const [isPurchased, setIsPurchased] = useState(false);
  const [addedProductId, setAddedProductId] = useState<string | null>(null);
  const [isDetailedGridExpanded, setIsDetailedGridExpanded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadData(silent = false) {
      if (!silent) {
        setLoading(true);
        setSetQuantity(1);
        setIsPurchased(false);
        setAddedProductId(null);
        setIsDetailedGridExpanded(false);
      }

      try {
        const col = await getCollectionBySlug(slug);
        if (cancelled) return;

        if (col) {
          setCollection(col);
          const [products, allCols] = await Promise.all([
            getProductsByCollection(col.id),
            getCollections(),
          ]);
          if (cancelled) return;
          setIncludedProducts(products);
          setOtherCollections(allCols.filter((c) => c.id !== col.id));
        } else {
          setCollection(null);
          setIncludedProducts([]);
          setOtherCollections([]);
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

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-16 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 aspect-square bg-[#EBE6DC] border border-[#DED8CC]" />
          <div className="lg:col-span-5 space-y-6">
            <div className="h-6 bg-[#EBE6DC] w-1/3" />
            <div className="h-10 bg-[#EBE6DC] w-3/4" />
            <div className="h-24 bg-[#EBE6DC] w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!collection) {
    return (
      <div className="max-w-md mx-auto px-5 py-24 text-center">
        <SEOHead
          title="Collection Not Found | SAWAH"
          description="The requested collection could not be located in our catalogue."
          canonicalPath={`/collections/${slug}`}
          noindex={true}
        />
        <h2 className="font-serif text-3xl text-[#1F211D]">Collection Not Found</h2>
        <p className="text-[#77766C] text-xs sm:text-sm mt-2">
          This curated collection could not be located.
        </p>
        <Link
          href="/collections"
          className="mt-6 inline-block px-6 py-3 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors"
        >
          View Collections
        </Link>
      </div>
    );
  }

  const publishedCollectionView: Collection = {
    ...collection,
    productIds: includedProducts.map((p) => p.id),
    productCount: includedProducts.length,
  };
  const pricing = getCollectionPricing(publishedCollectionView);
  const canPurchaseCollection = Boolean(collection.isPurchasable) && includedProducts.length >= 2;
  const collectionFrameTone = deriveCollectionFrameTone(collection, includedProducts);

  const formattedPieceNames = (() => {
    const names = includedProducts.map((p) => getDisplayProductTitle(p.name, p.finish, p.slug));
    if (names.length === 0) return 'Coordinated A4 frames';
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} and ${names[1]}`;
    return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
  })();

  // Add the complete collection as a single unified bundle purchase
  const handlePurchaseCompleteCollection = () => {
    if (!canPurchaseCollection) return;
    addItem({
      productId: `col-${collection.id}`,
      variantId: `v-${collection.id}`,
      name: collection.title,
      sizeName: `Complete Set · ${pricing.frameCount} Frames`,
      dimensions: `${pricing.frameCount} × A4 (210 × 297 mm)`,
      price: pricing.basePrice,
      quantity: setQuantity,
      imagePath: collection.imagePath,
      frameTone: collectionFrameTone,
      isCollection: true,
      collectionId: collection.id,
      frameCount: pricing.frameCount,
      includedProductNames: includedProducts.map((p) => p.name),
    });

    setIsPurchased(true);
    setTimeout(() => setIsPurchased(false), 2400);
  };

  // Add individual design directly from this collection
  const handleAddIndividualProduct = (prod: Product) => {
    addItem({
      productId: prod.id,
      variantId: prod.availableVariants[0]?.id || `v-${prod.id}`,
      name: prod.name,
      sizeName: prod.dimensions,
      dimensions: prod.dimensions,
      price: prod.basePrice,
      quantity: 1,
      imagePath: prod.imagePath,
      frameTone: prod.frameTone,
    });

    setAddedProductId(prod.id);
    setTimeout(() => setAddedProductId(null), 2000);
  };

  const collectionSeo = buildCollectionSeoMeta(collection, includedProducts);

  return (
    <div className="pb-28">
      <SEOHead
        title={collectionSeo.title}
        description={collectionSeo.description}
        canonicalPath={`/collections/${collection.slug}`}
        ogType="website"
        ogImage={collectionSeo.ogImage}
        ogImageAlt={collectionSeo.ogImageAlt}
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Collections', path: '/collections' },
          { name: collection.title, path: `/collections/${collection.slug}` },
        ]}
        jsonLd={getCollectionSchema(collection, includedProducts)}
      />

      {/* 1. Breadcrumbs */}
      <section className="pt-4 sm:pt-8 pb-3 sm:pb-4 border-b border-[#DED8CC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
          <nav className="flex items-center gap-2 text-xs font-mono text-[#77766C] min-w-0" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-[#1F211D] transition-colors shrink-0">
              Home
            </Link>
            <span className="shrink-0">/</span>
            <Link href="/collections" className="hover:text-[#1F211D] transition-colors shrink-0">
              Collections
            </Link>
            <span className="shrink-0">/</span>
            <span className="text-[#1F211D] font-medium truncate">{collection.title}</span>
          </nav>
        </div>
      </section>

      {/* 2. Collection Hero Stage */}
      <section className="pt-6 sm:pt-14 pb-10 sm:pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-10 lg:gap-14 items-start">
            {/* Visual Diptych Gallery View */}
            <div className="lg:col-span-7 lg:sticky lg:top-24 bg-sage/70 border border-[#DED8CC] rounded-[2px] shadow-sm overflow-hidden flex flex-col">
              <div className="w-full aspect-[4/3] sm:aspect-[16/10] min-h-[240px] sm:min-h-[380px] flex items-center justify-center overflow-hidden">
                <CollectionCoverMedia
                  collectionId={collection.id}
                  imagePath={collection.imagePath}
                  title={collection.title}
                  products={includedProducts}
                  priority={true}
                  className="w-full h-full"
                />
              </div>

              {/* Gallery wall metadata strip */}
              <div className="px-4 sm:px-6 py-3 bg-[#FAF8F5] border-t border-[#DED8CC] flex flex-wrap items-center justify-between text-[11px] sm:text-xs font-mono text-[#77766C] gap-2">
                <span>COORDINATED CURATED SET</span>
                <span>ISO A4 STANDARD · 210 × 297 MM EACH</span>
              </div>
            </div>

            {/* Curatorial Story & Purchase Box */}
            <div className="lg:col-span-5 space-y-6">
              {/* Index Label */}
              <div className="flex items-center gap-2.5 text-[11px] font-mono tracking-[0.16em] uppercase">
                <span className="text-[#F15B3B] font-semibold">CURATED SUITE</span>
                <span className="text-[#DED8CC]">/</span>
                <span className="text-[#77766C] tabular-nums">
                  {pricing.frameCount} COORDINATED FRAMES
                </span>
              </div>

              {/* Title & Tagline */}
              <div>
                <h1 className="font-serif text-3xl sm:text-5xl font-normal text-[#1F211D] tracking-tight leading-tight">
                  {collection.title}
                </h1>
                <p className="text-xs sm:text-sm font-mono text-[#77766C] mt-1.5 uppercase tracking-wider">
                  {collection.tagline}
                </p>
              </div>

              {/* Curatorial Statement */}
              <p className="text-xs sm:text-sm text-[#1F211D]/80 leading-relaxed font-normal">
                {collection.leadStory || collection.description}
              </p>

              {/* Collection Specifications Highlights */}
              <div className="border-t border-b border-[#DED8CC] py-4 space-y-2 text-xs">
                <div className="flex items-start gap-2.5">
                  <Layers className="w-4 h-4 text-[#F15B3B] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-medium text-[#1F211D]">Included Pieces: </span>
                    <span className="text-[#77766C]">
                      {formattedPieceNames}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#F15B3B] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-medium text-[#1F211D]">Front Protection: </span>
                    <span className="text-[#77766C]">
                      Shatterproof acrylic front protection included on all frames
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Ruler className="w-4 h-4 text-[#F15B3B] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-medium text-[#1F211D]">Hanging Tip: </span>
                    <span className="text-[#77766C]">
                      {collection.curatorialNote || 'Hang 50–75mm apart at 145cm eye-level center.'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Curated Display of Included Coordinated Designs */}
              <IncludedCoordinatedDesigns products={includedProducts} />

              {/* Complete Collection Purchase Box */}
              {canPurchaseCollection ? (
                <div className="bg-[#FAF8F5] border border-[#1F211D] p-5 sm:p-6 rounded-[2px] space-y-4">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="text-[10px] font-mono tracking-[0.14em] uppercase text-[#77766C] block">
                        COMPLETE SET OFFERING
                      </span>
                      <div className="flex items-baseline gap-2 mt-0.5">
                        <span className="text-3xl font-serif font-normal text-[#1F211D] tabular-nums">
                          {formatPrice(pricing.basePrice * setQuantity)}
                        </span>
                        {pricing.savings > 0 && (
                          <span className="text-xs font-mono text-[#77766C] line-through">
                            {formatPrice(pricing.frameCount * 499 * setQuantity)}
                          </span>
                        )}
                      </div>
                    </div>

                    {pricing.savings > 0 && (
                      <span className="text-xs font-mono text-[#F15B3B] font-semibold bg-[#F15B3B]/10 px-2.5 py-1 rounded-[1px]">
                        Save {formatPrice(pricing.savings * setQuantity)}
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-[#77766C] leading-relaxed">
                    Automatic Sawah bundle rate applied: ৳499 first frame, ৳400 each additional frame. Includes pre-installed hanging hardware for all {pricing.frameCount} {pricing.frameCount === 1 ? 'frame' : 'frames'}.
                  </p>

                  {/* Quantity Controls and Purchase Button */}
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono uppercase text-[#77766C]">Set Quantity:</span>
                      <div className="flex items-center border border-[#DED8CC] bg-white rounded-[2px] h-10">
                        <button
                          type="button"
                          onClick={() => setSetQuantity((prev) => clampFrameQuantity(prev - 1, 1, 999))}
                          disabled={setQuantity <= 1}
                          aria-label="Decrease set quantity"
                          className="w-10 h-full flex items-center justify-center text-[#1F211D] hover:bg-[#FAF8F5] disabled:opacity-30 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-xs font-mono font-semibold text-[#1F211D] tabular-nums">
                          {setQuantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSetQuantity((prev) => clampFrameQuantity(prev + 1, 1, 999))}
                          disabled={setQuantity >= 999}
                          aria-label="Increase set quantity"
                          className="w-10 h-full flex items-center justify-center text-[#1F211D] hover:bg-[#FAF8F5] disabled:opacity-30 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handlePurchaseCompleteCollection}
                      className={`w-full min-h-[48px] py-3.5 text-xs font-semibold tracking-wider uppercase rounded-[2px] transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs ${
                        isPurchased
                          ? 'bg-emerald-800 text-white'
                          : 'bg-[#1F211D] text-[#F4F0E8] hover:bg-[#F15B3B] hover:text-white active:translate-y-[1px]'
                      }`}
                    >
                      {isPurchased ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Complete Collection Added to Bag</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="w-4 h-4" />
                          <span>
                            Purchase Complete Collection · {formatPrice(pricing.basePrice * setQuantity)}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-[#FAF8F5] border border-[#DED8CC] p-5 sm:p-6 rounded-[2px] space-y-2">
                  <span className="text-[10px] font-mono tracking-[0.14em] uppercase text-[#77766C] block">
                    CURATED EXHIBITION SUITE
                  </span>
                  <p className="text-xs text-[#77766C] leading-relaxed">
                    {pricing.frameCount === 0
                      ? 'This collection does not currently have individual frames assigned for set purchase.'
                      : 'Explore and order individual designs from this curated collection below.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Included Individual Designs Section */}
      <section className="bg-white border-t border-b border-[#DED8CC] py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-3 sm:gap-4 border-b border-[#DED8CC] pb-5 sm:pb-6 mb-7 sm:mb-10">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#77766C] mb-1">
                <span>INDIVIDUAL DESIGNS</span>
                <span>/</span>
                <span>EXPLORE OR ORDER SEPARATELY</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-4xl font-normal text-[#1F211D]">
                Individual Designs in This Collection
              </h2>
            </div>
            <p className="text-xs text-[#77766C] max-w-md">
              Every design from this collection is also available individually for ৳499, or pairs with any other frame in our catalogue at the ৳400 bundle rate.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-5 sm:gap-8 max-w-4xl">
            {(isDetailedGridExpanded || includedProducts.length <= 4
              ? includedProducts
              : includedProducts.slice(0, 4)
            ).map((product) => {
              const isAddedThis = addedProductId === product.id;

              return (
                <div
                  key={product.id}
                  className="border border-[#DED8CC] bg-[#FAF8F5] rounded-[2px] p-4 sm:p-6 flex flex-col justify-between space-y-5 sm:space-y-6 hover:border-[#1F211D] transition-all"
                >
                  <div className="space-y-4">
                    <Link
                      href={`/products/${product.slug}`}
                      className="block aspect-square bg-sage/50 border border-[#DED8CC] overflow-hidden rounded-[1px] relative cursor-pointer group"
                    >
                      <ProductMedia
                        src={product.imagePath}
                        alt={buildProductAltText(product, { view: 'card' })}
                        aspectRatio="1/1"
                        frameTone={product.frameTone}
                        dimensions={product.dimensions}
                        className="transition-opacity duration-300"
                      />
                    </Link>

                    <div>
                      <span className="text-[10px] font-mono tracking-[0.14em] uppercase text-[#77766C] block">
                        A4 · {product.finish === 'black' ? 'BLACK' : 'WHITE'} · {product.orientation.toUpperCase()}
                      </span>
                      <h3 className="font-serif text-2xl font-normal text-[#1F211D] mt-1">
                        <Link
                          href={`/products/${product.slug}`}
                          className="hover:text-[#F15B3B] transition-colors"
                        >
                          {getDisplayProductTitle(product.name, product.finish, product.slug)}
                        </Link>
                      </h3>
                      <p className="text-xs text-[#77766C] mt-1 font-mono">
                        {product.dimensions} · Shatterproof Acrylic
                      </p>
                    </div>

                    <p className="text-xs text-[#1F211D]/80 leading-relaxed line-clamp-3">
                      {product.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#DED8CC] space-y-3">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="text-xl font-serif font-normal text-[#1F211D] tabular-nums">
                          {formatPrice(product.basePrice)}
                        </span>
                        <span className="text-[11px] text-[#77766C] font-mono ml-2">
                          (৳400 in bundles)
                        </span>
                      </div>
                      <Link
                        href={`/products/${product.slug}`}
                        className="text-xs font-semibold tracking-wider uppercase text-[#1F211D] hover:text-[#F15B3B] inline-flex items-center gap-1 transition-colors"
                      >
                        <span>View Details</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    <button
                      onClick={() => handleAddIndividualProduct(product)}
                      className={`w-full min-h-[44px] py-3 text-xs font-semibold tracking-wider uppercase rounded-[2px] transition-all flex items-center justify-center gap-2 cursor-pointer ${
                        isAddedThis
                          ? 'bg-emerald-800 text-white'
                          : 'bg-[#FAF8F5] border border-[#1F211D] text-[#1F211D] hover:bg-[#1F211D] hover:text-white'
                      }`}
                    >
                      {isAddedThis ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Added to Bag</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>Add Individual Frame · ৳499</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {includedProducts.length > 4 && (
            <div className="pt-8 text-center max-w-4xl">
              <button
                type="button"
                onClick={() => setIsDetailedGridExpanded((prev) => !prev)}
                className="px-6 min-h-[44px] py-3 border border-[#1F211D] bg-[#FAF8F5] hover:bg-[#1F211D] text-[#1F211D] hover:text-white text-xs font-semibold tracking-wider uppercase rounded-[2px] transition-all inline-flex items-center gap-2 cursor-pointer shadow-xs"
                aria-expanded={isDetailedGridExpanded}
              >
                {isDetailedGridExpanded ? (
                  <>
                    <span>Show Fewer Designs (2 rows)</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                ) : (
                  <>
                    <span>View All {includedProducts.length} Designs (+{includedProducts.length - 4} more)</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 4. Explore Other Collections Strip */}
      {otherCollections.length > 0 && (
        <section className="pt-12 sm:pt-16 max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
          <div className="border-b border-[#DED8CC] pb-4 mb-6 sm:mb-8 flex items-baseline justify-between gap-2">
            <div>
              <span className="text-xs font-mono tracking-[0.14em] uppercase text-[#77766C] block">
                EXPLORE FURTHER
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#1F211D]">
                Other Curated Collections
              </h2>
            </div>
            <Link
              href="/collections"
              className="text-xs font-semibold tracking-wider uppercase text-[#1F211D] hover:text-[#F15B3B] inline-flex items-center gap-1 shrink-0"
            >
              <span>View All Collections</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-6">
            {otherCollections.slice(0, 3).map((col) => {
              const pricing = getCollectionPricing(col);
              return (
                <Link
                  key={col.id}
                  href={`/collections/${col.slug}`}
                  className="gallery-card group block border border-[#DED8CC] bg-[#FAF8F5] p-3 sm:p-5 rounded-[2px] hover:border-[#1F211D]"
                >
                  <div className="aspect-[4/3] bg-sage/50 border border-[#DED8CC] overflow-hidden rounded-[1px] mb-3 sm:mb-4">
                    <CollectionCoverMedia
                      collectionId={col.id}
                      imagePath={col.imagePath}
                      title={col.title}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                  </div>
                  <h3 className="font-serif text-base sm:text-xl font-normal text-[#1F211D] group-hover:text-[#F15B3B] transition-colors mt-0.5 leading-snug">
                    {col.title}
                  </h3>
                  <p className="text-xs font-mono text-[#1F211D] font-semibold mt-1.5 sm:mt-2 tabular-nums">
                    {formatPrice(pricing.basePrice)}
                    <span className="hidden sm:inline text-[10px] text-[#F15B3B] ml-2">
                      Save {formatPrice(pricing.savings)}
                    </span>
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
