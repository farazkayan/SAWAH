import React, { useState, useEffect, useMemo } from 'react';
import { useRouter, Link } from '../context/RouterContext';
import { CatalogListing, CatalogFilterState } from '../types';
import { searchAndFilterCatalogListings, getAllCatalogListings } from '../services/product-service';
import { ProductCard } from '../components/product/ProductCard';
import { Search, SlidersHorizontal, X, ArrowRight, Sparkles, Check } from 'lucide-react';

const FINISHES = [
  { id: 'all', label: 'All Finishes' },
  { id: 'black', label: 'Matte Black' },
  { id: 'white', label: 'Studio White' },
];

const ORIENTATIONS = [
  { id: 'all', label: 'All Formats' },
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

  // Counts calculation
  const totalCollections = listings.filter((l) => l.kind === 'collection').length;
  const totalIndividuals = listings.filter((l) => l.kind === 'individual').length;
  const activeSecondaryCount =
    (selectedFinish !== 'all' ? 1 : 0) +
    (selectedOrientation !== 'all' ? 1 : 0) +
    (searchQuery.trim().length > 0 ? 1 : 0);

  return (
    <div className="pb-28">
      {/* 1. Header & Context */}
      <section className="pt-12 sm:pt-16 pb-6">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-6 border-b border-[#DED8CC] pb-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono tracking-[0.16em] uppercase text-[#77766C] mb-1.5">
                <span>CATALOGUE</span>
                <span>/</span>
                <span>EVERYTHING WE SELL</span>
              </div>
              <h1 className="font-serif text-4xl sm:text-5xl font-normal text-[#1F211D] tracking-tight">
                All Products
              </h1>
              <p className="text-xs text-[#77766C] mt-1.5 font-mono">
                {listings.length} total offerings · {totalIndividuals} individual designs, {totalCollections} complete collections
              </p>
            </div>

            <div className="text-xs text-[#77766C] sm:text-right max-w-sm space-y-1">
              <span className="block font-semibold text-[#1F211D] font-mono">
                Automatic Bundle Discount
              </span>
              <p>
                First frame ৳499. Every additional frame costs ৳400 (saving ৳99 on each piece). Collections include built-in bundle savings.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Streamlined Controls & Offering Type Tabs */}
      <section className="sticky top-18 z-30 bg-[#F4F0E8]/95 backdrop-blur-md border-b border-[#DED8CC]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            {/* Offering Type Toggle (All / Individual / Collections) */}
            <div className="flex items-center gap-1.5 p-1 bg-[#EBE6DC]/80 rounded-[2px] border border-[#DED8CC]">
              <button
                onClick={() => handleKindSelect('all')}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-[1px] transition-all cursor-pointer ${
                  selectedKind === 'all'
                    ? 'bg-[#1F211D] text-white shadow-xs'
                    : 'text-[#1F211D] hover:bg-white/60'
                }`}
              >
                All Offerings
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
              <button
                onClick={() => handleKindSelect('individual')}
                className={`px-3 py-1.5 text-xs font-mono font-medium rounded-[1px] transition-all cursor-pointer flex items-center gap-1.5 ${
                  selectedKind === 'individual'
                    ? 'bg-[#1F211D] text-white shadow-xs'
                    : 'text-[#1F211D] hover:bg-white/60'
                }`}
              >
                <span>Individual Frames</span>
                <span className="text-[10px] opacity-75">({totalIndividuals})</span>
              </button>
            </div>

            {/* Right: Search, Filter Toggle, and Sort */}
            <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
              {/* Search input */}
              <div className="relative">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search catalogue..."
                  aria-label="Search all products"
                  className="bg-[#FAF8F5] border border-[#DED8CC] rounded-[1px] py-1.5 pl-8 pr-3 text-xs text-[#1F211D] focus:outline-hidden focus:border-[#1F211D] w-36 sm:w-48 placeholder:text-[#77766C]"
                />
                <Search className="w-3.5 h-3.5 text-[#77766C] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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

              {/* Filter Button */}
              <button
                onClick={() => setIsFilterOpen(!isFilterOpen)}
                className={`flex items-center gap-1.5 px-3 py-1.5 border text-xs font-semibold tracking-wider uppercase transition-colors cursor-pointer rounded-[2px] ${
                  isFilterOpen || activeSecondaryCount > 0
                    ? 'border-[#1F211D] bg-[#1F211D] text-[#F4F0E8]'
                    : 'border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] hover:border-[#1F211D]'
                }`}
                aria-expanded={isFilterOpen}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filter</span>
                {activeSecondaryCount > 0 && (
                  <span className="font-mono text-[11px] text-[#F15B3B]">
                    ({activeSecondaryCount})
                  </span>
                )}
              </button>

              {/* Sort selector */}
              <div className="flex items-center gap-1">
                <select
                  value={sortBy}
                  onChange={(e) => handleSortChange(e.target.value as any)}
                  aria-label="Sort products by"
                  className="bg-transparent border border-[#DED8CC] rounded-[1px] py-1.5 px-2 text-xs text-[#1F211D] focus:outline-hidden font-medium cursor-pointer"
                >
                  <option value="featured">Featured First</option>
                  <option value="name">Name: A–Z</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </select>
              </div>
            </div>
          </div>

          {/* Collapsible Secondary Filter Drawer */}
          {isFilterOpen && (
            <div className="border-t border-[#DED8CC] bg-[#FAF8F5] py-5 shadow-xs animate-in fade-in duration-150">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 text-xs">
                {/* Finish filter */}
                <div>
                  <span className="index-label text-[#77766C] block mb-2.5">FRAME FINISH</span>
                  <div className="space-y-1.5">
                    {FINISHES.map((f) => (
                      <button
                        key={f.id}
                        onClick={() => handleFinishSelect(f.id)}
                        className={`w-full flex items-center justify-between p-2 text-left border rounded-[1px] transition-colors cursor-pointer ${
                          selectedFinish === f.id
                            ? 'border-[#1F211D] bg-[#1F211D] text-white font-medium'
                            : 'border-[#DED8CC] bg-white text-[#1F211D] hover:border-[#1F211D]'
                        }`}
                      >
                        <span>{f.label}</span>
                        {selectedFinish === f.id && <Check className="w-3.5 h-3.5 text-[#F15B3B]" />}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Format / Orientation filter */}
                <div>
                  <span className="index-label text-[#77766C] block mb-2.5">ORIENTATION / FORMAT</span>
                  <div className="space-y-1.5">
                    {ORIENTATIONS.map((o) => (
                      <button
                        key={o.id}
                        onClick={() => handleOrientationSelect(o.id)}
                        className={`w-full flex items-center justify-between p-2 text-left border rounded-[1px] transition-colors cursor-pointer ${
                          selectedOrientation === o.id
                            ? 'border-[#1F211D] bg-[#1F211D] text-white font-medium'
                            : 'border-[#DED8CC] bg-white text-[#1F211D] hover:border-[#1F211D]'
                        }`}
                      >
                        <span>{o.label}</span>
                        {selectedOrientation === o.id && <Check className="w-3.5 h-3.5 text-[#F15B3B]" />}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col justify-between">
                  <div>
                    <span className="index-label text-[#77766C] block mb-2">CATALOGUE NOTE</span>
                    <p className="text-[11px] text-[#77766C] leading-relaxed">
                      All Sawah frames share standard ISO A4 proportions with 2mm shatterproof optical acrylic glazing and protective backing.
                    </p>
                  </div>
                  <div className="pt-4 flex items-center justify-between">
                    <button
                      onClick={clearAllFilters}
                      className="text-xs text-[#77766C] hover:text-[#1F211D] underline underline-offset-2 cursor-pointer"
                    >
                      Reset all filters
                    </button>
                    <button
                      onClick={() => setIsFilterOpen(false)}
                      className="px-4 py-1.5 bg-[#1F211D] text-white text-xs font-semibold uppercase tracking-wider rounded-[2px]"
                    >
                      Done
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 3. Product Grid */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pt-10 sm:pt-14">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="animate-pulse space-y-3 border border-[#DED8CC] p-4 bg-[#FAF8F5]">
                <div className="aspect-square bg-[#EBE6DC]" />
                <div className="h-4 bg-[#EBE6DC] w-2/3" />
                <div className="h-4 bg-[#EBE6DC] w-1/3" />
              </div>
            ))}
          </div>
        ) : listings.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            {listings.map((item) => (
              <ProductCard key={item.id} listing={item} />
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
