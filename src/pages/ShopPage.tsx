import React, { useState, useEffect, useMemo } from 'react';
import { useRouter, Link } from '../context/RouterContext';
import { CatalogListing } from '../types';
import { searchAndFilterCatalogListings } from '../services/product-service';
import { ProductCard } from '../components/product/ProductCard';
import { Search, SlidersHorizontal, X, ArrowRight, Sparkles } from 'lucide-react';

const FINISHES = [
  { id: 'all', label: 'All' },
  { id: 'black', label: 'Black' },
  { id: 'white', label: 'White' },
];

const ORIENTATIONS = [
  { id: 'all', label: 'All' },
  { id: 'portrait', label: 'Portrait' },
  { id: 'landscape', label: 'Landscape' },
];

export const ShopPage: React.FC = () => {
  const { queryString, navigate } = useRouter();
  const queryParams = useMemo(() => new URLSearchParams(queryString), [queryString]);

  const [listings, setListings] = useState<CatalogListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Filters state
  const [selectedKind, setSelectedKind] = useState<'all' | 'individual' | 'collection'>(
    (queryParams.get('type') as any) || 'all'
  );
  const [selectedFinish, setSelectedFinish] = useState<string>(
    queryParams.get('finish') || 'all'
  );
  const [selectedOrientation, setSelectedOrientation] = useState<string>(
    queryParams.get('orientation') || 'all'
  );
  const [searchQuery, setSearchQuery] = useState<string>(queryParams.get('q') || '');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'name'>(
    (queryParams.get('sort') as any) || 'featured'
  );

  // Synchronize state when URL changes
  useEffect(() => {
    setSelectedKind((queryParams.get('type') as any) || 'all');
    setSelectedFinish(queryParams.get('finish') || 'all');
    setSelectedOrientation(queryParams.get('orientation') || 'all');
    setSearchQuery(queryParams.get('q') || '');
    setSortBy((queryParams.get('sort') as any) || 'featured');
  }, [queryParams]);

  // Execute filtering & sorting
  useEffect(() => {
    async function filter() {
      setLoading(true);
      try {
        const results = await searchAndFilterCatalogListings({
          itemKind: selectedKind,
          finish: selectedFinish,
          orientation: selectedOrientation,
          searchQuery: searchQuery,
          sortBy: sortBy,
        });
        setListings(results);
      } finally {
        setLoading(false);
      }
    }
    filter();
  }, [selectedKind, selectedFinish, selectedOrientation, searchQuery, sortBy]);

  const updateUrl = (kind: string, finish: string, orientation: string, sort: string, q: string) => {
    const params = new URLSearchParams();
    if (kind !== 'all') params.set('type', kind);
    if (finish !== 'all') params.set('finish', finish);
    if (orientation !== 'all') params.set('orientation', orientation);
    if (sort !== 'featured') params.set('sort', sort);
    if (q.trim().length > 0) params.set('q', q.trim());
    const query = params.toString();
    navigate(`/shop${query ? `?${query}` : ''}`);
  };

  const handleKindSelect = (kind: 'all' | 'individual' | 'collection') => {
    setSelectedKind(kind);
    updateUrl(kind, selectedFinish, selectedOrientation, sortBy, searchQuery);
  };

  const handleFinishSelect = (finishId: string) => {
    setSelectedFinish(finishId);
    updateUrl(selectedKind, finishId, selectedOrientation, sortBy, searchQuery);
  };

  const handleOrientationSelect = (orientationId: string) => {
    setSelectedOrientation(orientationId);
    updateUrl(selectedKind, selectedFinish, orientationId, sortBy, searchQuery);
  };

  const handleSortChange = (newSort: 'featured' | 'price-asc' | 'price-desc' | 'name') => {
    setSortBy(newSort);
    updateUrl(selectedKind, selectedFinish, selectedOrientation, newSort, searchQuery);
  };

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    updateUrl(selectedKind, selectedFinish, selectedOrientation, sortBy, query);
  };

  const clearAllFilters = () => {
    setSelectedKind('all');
    setSelectedFinish('all');
    setSelectedOrientation('all');
    setSearchQuery('');
    setSortBy('featured');
    navigate('/shop');
  };

  const totalCollections = listings.filter((l) => l.kind === 'collection').length;
  const totalIndividuals = listings.filter((l) => l.kind === 'individual').length;
  const activeSecondaryCount =
    (selectedFinish !== 'all' ? 1 : 0) +
    (selectedOrientation !== 'all' ? 1 : 0) +
    (searchQuery.trim().length > 0 ? 1 : 0);

  return (
    <div className="pb-28">
      {/* 1. Header: Minimal, Clean, Uncluttered */}
      <section className="pt-12 sm:pt-16 pb-8 border-b border-[#DED8CC]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono tracking-[0.16em] uppercase text-[#77766C] mb-2">
                <span>CATALOGUE</span>
                <span>/</span>
                <span>FRAMES &amp; SETS</span>
              </div>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-normal text-[#1F211D] tracking-tight">
                All Products
              </h1>
            </div>

            <div className="text-xs text-[#77766C] md:text-right max-w-md font-mono space-y-1">
              <span className="block text-[#1F211D] font-medium">
                Automatic Bundle Discount
              </span>
              <p>
                First frame ৳499. Every additional frame ৳400 (saving ৳99 on each piece).
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Streamlined Controls Bar */}
      <section className="sticky top-18 z-30 bg-[#F4F0E8]/95 backdrop-blur-md border-b border-[#DED8CC]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
            {/* View Type Toggle (All / Frames / Collections) */}
            <div className="flex items-center gap-1 p-1 bg-[#EBE6DC]/80 rounded-[2px] border border-[#DED8CC]">
              <button
                onClick={() => handleKindSelect('all')}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-[1px] transition-all cursor-pointer ${
                  selectedKind === 'all'
                    ? 'bg-[#1F211D] text-white shadow-xs'
                    : 'text-[#1F211D] hover:bg-white/60'
                }`}
              >
                All
              </button>
              <button
                onClick={() => handleKindSelect('individual')}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-[1px] transition-all cursor-pointer flex items-center gap-1.5 ${
                  selectedKind === 'individual'
                    ? 'bg-[#1F211D] text-white shadow-xs'
                    : 'text-[#1F211D] hover:bg-white/60'
                }`}
              >
                <span>Frames</span>
                <span className="text-[10px] opacity-75">({totalIndividuals})</span>
              </button>
              <button
                onClick={() => handleKindSelect('collection')}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-[1px] transition-all cursor-pointer flex items-center gap-1.5 ${
                  selectedKind === 'collection'
                    ? 'bg-[#1F211D] text-white shadow-xs'
                    : 'text-[#1F211D] hover:bg-white/60'
                }`}
              >
                <span>Collections</span>
                <span className="text-[10px] opacity-75">({totalCollections})</span>
              </button>
            </div>

            {/* Quick Finish Filters */}
            <div className="hidden sm:flex items-center gap-2 text-xs font-mono">
              <span className="text-[#77766C] mr-1">Finish:</span>
              {FINISHES.map((f) => (
                <button
                  key={f.id}
                  onClick={() => handleFinishSelect(f.id)}
                  className={`px-2.5 py-1 rounded-[1px] transition-colors cursor-pointer border ${
                    selectedFinish === f.id
                      ? 'bg-[#1F211D] text-white border-[#1F211D]'
                      : 'bg-[#FAF8F5] text-[#1F211D] border-[#DED8CC] hover:border-[#1F211D]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Search, Filter Drawer Toggle, and Sort */}
            <div className="flex items-center gap-3 ml-auto">
              {/* Search input */}
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search..."
                  aria-label="Search all products"
                  className="bg-[#FAF8F5] border border-[#DED8CC] rounded-[1px] py-1.5 pl-7 pr-3 text-xs text-[#1F211D] focus:outline-hidden focus:border-[#1F211D] w-32 sm:w-44 placeholder:text-[#77766C]"
                />
                <Search className="w-3.5 h-3.5 text-[#77766C] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                {searchQuery && (
                  <button
                    onClick={() => handleSearchChange('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#77766C] hover:text-[#1F211D] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Mobile Filter Toggle */}
              <button
                onClick={() => setIsFilterOpen(!isFilterOpen)}
                className={`sm:hidden flex items-center gap-1.5 px-3 py-1.5 border text-xs font-mono transition-colors cursor-pointer rounded-[2px] ${
                  isFilterOpen || activeSecondaryCount > 0
                    ? 'border-[#1F211D] bg-[#1F211D] text-[#F4F0E8]'
                    : 'border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] hover:border-[#1F211D]'
                }`}
                aria-expanded={isFilterOpen}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {activeSecondaryCount > 0 && <span>({activeSecondaryCount})</span>}
              </button>

              {/* Sort selector */}
              <select
                value={sortBy}
                onChange={(e) => handleSortChange(e.target.value as any)}
                aria-label="Sort products by"
                className="bg-[#FAF8F5] border border-[#DED8CC] rounded-[1px] py-1.5 px-2.5 text-xs text-[#1F211D] focus:outline-hidden font-medium cursor-pointer"
              >
                <option value="featured">Featured</option>
                <option value="name">Name: A–Z</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          {/* Mobile Filter Options Drawer */}
          {isFilterOpen && (
            <div className="sm:hidden border-t border-[#DED8CC] bg-[#FAF8F5] p-4 text-xs space-y-4">
              <div>
                <span className="font-mono text-[10px] uppercase text-[#77766C] block mb-2">FINISH</span>
                <div className="flex gap-2">
                  {FINISHES.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => handleFinishSelect(f.id)}
                      className={`flex-1 py-1.5 border text-center font-mono rounded-[1px] ${
                        selectedFinish === f.id
                          ? 'bg-[#1F211D] text-white border-[#1F211D]'
                          : 'bg-white text-[#1F211D] border-[#DED8CC]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="font-mono text-[10px] uppercase text-[#77766C] block mb-2">FORMAT</span>
                <div className="flex gap-2">
                  {ORIENTATIONS.map((o) => (
                    <button
                      key={o.id}
                      onClick={() => handleOrientationSelect(o.id)}
                      className={`flex-1 py-1.5 border text-center font-mono rounded-[1px] ${
                        selectedOrientation === o.id
                          ? 'bg-[#1F211D] text-white border-[#1F211D]'
                          : 'bg-white text-[#1F211D] border-[#DED8CC]'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex justify-between items-center border-t border-[#DED8CC]">
                <button
                  onClick={clearAllFilters}
                  className="text-xs text-[#77766C] underline underline-offset-2"
                >
                  Reset filters
                </button>
                <button
                  onClick={() => setIsFilterOpen(false)}
                  className="px-4 py-1.5 bg-[#1F211D] text-white rounded-[2px]"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 3. Product Presentation Grid */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pt-10 sm:pt-14">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 sm:gap-10">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="animate-pulse space-y-4 border border-[#DED8CC] p-5 bg-[#FAF8F5]">
                <div className="aspect-[4/5] bg-[#EBE6DC]" />
                <div className="h-5 bg-[#EBE6DC] w-2/3" />
                <div className="h-4 bg-[#EBE6DC] w-1/3" />
              </div>
            ))}
          </div>
        ) : listings.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 sm:gap-10">
            {listings.map((item, idx) => (
              <ProductCard key={item.id} listing={item} priority={idx < 3} />
            ))}
          </div>
        ) : (
          <div className="py-24 text-center max-w-sm mx-auto">
            <h3 className="font-serif text-2xl text-[#1F211D]">
              No matching offerings
            </h3>
            <p className="text-xs text-[#77766C] mt-2 leading-relaxed">
              We couldn’t find any items matching your active filter or search query.
            </p>
            <button
              onClick={clearAllFilters}
              className="mt-6 px-6 py-3 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        )}

        {/* Feature Prompt Banner for Custom Frame Studio */}
        <div className="mt-20 border border-[#DED8CC] bg-[#FAF8F5] p-8 sm:p-12 flex flex-col sm:flex-row items-center justify-between gap-8 rounded-[2px]">
          <div className="space-y-2 text-center sm:text-left max-w-xl">
            <div className="flex items-center justify-center sm:justify-start gap-2 text-xs font-mono tracking-[0.14em] uppercase text-[#F15B3B]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>CUSTOM PHOTO MOUNTING</span>
            </div>
            <h3 className="font-serif text-3xl font-normal text-[#1F211D]">
              Have a personal photo to frame?
            </h3>
            <p className="text-xs sm:text-sm text-[#77766C] leading-relaxed">
              Upload your image, choose Black or White moulding, inspect the real-time crop preview, and we will print, mount, and deliver your framed art with optical acrylic glazing.
            </p>
          </div>
          <Link
            href="/custom-frame"
            className="px-7 py-4 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors shrink-0 inline-flex items-center gap-2"
          >
            <span>Create a Frame</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
};
