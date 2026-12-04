import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter, Link } from '../context/RouterContext';
import { CatalogListing } from '../types';
import { searchAndFilterCatalogListings, subscribeToCatalog } from '../services/product-service';
import { ProductCard } from '../components/product/ProductCard';
import { Search, SlidersHorizontal, X, ArrowRight, ChevronDown } from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';
import { getCatalogDirectorySchema } from '../data/seo-config';
import { isShopSearchQuery } from '../utils/seo-content';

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
  const filterMenuRef = useRef<HTMLDivElement>(null);

  // Close filter popover on click outside or Escape
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (filterMenuRef.current && !filterMenuRef.current.contains(event.target as Node)) {
        setIsFilterOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsFilterOpen(false);
      }
    }
    if (isFilterOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
        document.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isFilterOpen]);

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

  // Execute filtering & sorting and keep in sync with live catalog updates
  useEffect(() => {
    let cancelled = false;
    async function filter(silent = false) {
      if (!silent) {
        setLoading(true);
      }
      try {
        const results = await searchAndFilterCatalogListings({
          itemKind: selectedKind,
          finish: selectedFinish,
          orientation: selectedOrientation,
          searchQuery: searchQuery,
          sortBy: sortBy,
        });
        if (!cancelled) {
          setListings(results);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    filter(false);
    const unsubscribe = subscribeToCatalog(() => {
      filter(true);
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [selectedKind, selectedFinish, selectedOrientation, searchQuery, sortBy]);

  const updateUrl = (kind: string, finish: string, orientation: string, sort: string, q: string) => {
    const params = new URLSearchParams();
    if (kind !== 'all') params.set('type', kind);
    if (finish !== 'all') params.set('finish', finish);
    if (orientation !== 'all') params.set('orientation', orientation);
    if (sort !== 'featured') params.set('sort', sort);
    if (q.trim().length > 0) params.set('q', q.trim());
    const query = params.toString();
    navigate(`/shop${query ? `?${query}` : ''}`, { replace: true, preserveScroll: true });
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
    navigate('/shop', { replace: true, preserveScroll: true });
  };

  const activeFilterCount =
    (selectedFinish !== 'all' ? 1 : 0) +
    (selectedOrientation !== 'all' ? 1 : 0);

  const hasSearchQuery = isShopSearchQuery(queryString);

  return (
    <div className="pb-28">
      <SEOHead
        title="Shop A4 Picture Frames & Framed Wall Art in Dhaka | SAWAH"
        description="Browse handcrafted A4 picture frames and curated framed wall art in Dhaka, Bangladesh. Matte black & studio white finishes with shatterproof 2mm acrylic from ৳499."
        canonicalPath="/shop"
        ogType="website"
        ogImageAlt="SAWAH handcrafted A4 picture frames and curated wall art in Dhaka"
        noindex={hasSearchQuery}
        breadcrumbs={[
          { name: 'Home', path: '/' },
          { name: 'Shop All Frames', path: '/shop' },
        ]}
        jsonLd={getCatalogDirectorySchema({
          path: '/shop',
          name: 'All Picture Frames & Framed Wall Art · SAWAH Dhaka',
          description:
            'Handcrafted A4 picture frames and curated framed art prints in matte black and studio white finishes.',
          items: listings.map((item) => ({
            name: item.title,
            path: item.detailUrl,
          })),
        })}
      />

      {/* 1. Header: Minimal, Clean, Uncluttered */}
      <section className="pt-8 sm:pt-16 pb-6 sm:pb-8 border-b border-[#DED8CC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 sm:gap-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono tracking-[0.16em] uppercase text-[#77766C] mb-1.5 sm:mb-2">
                <span>CATALOGUE</span>
                <span>/</span>
                <span>ALL PRODUCTS</span>
              </div>
              <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-normal text-[#1F211D] tracking-tight">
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

      {/* 2. Streamlined Controls Bar with Consolidated Filter Menu */}
      <section className="sticky top-14 sm:top-16 z-30 bg-[#F4F0E8]/95 backdrop-blur-md border-b border-[#DED8CC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 sm:gap-3 py-2.5 sm:py-3">
            {/* View Mode & Collections Direct Link */}
            <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 sm:gap-3">
              <div className="flex items-center gap-1 p-1 bg-[#EBE6DC]/80 rounded-[2px] border border-[#DED8CC] max-w-full">
                <span className="px-2.5 sm:px-3 min-h-[32px] sm:min-h-[34px] inline-flex items-center text-[11px] sm:text-xs font-mono font-medium rounded-[1px] bg-[#1F211D] text-white tabular-nums whitespace-nowrap">
                  All ({listings.length})
                </span>
                <Link
                  href="/collections"
                  className="px-2.5 sm:px-3 min-h-[32px] sm:min-h-[34px] inline-flex items-center gap-1 text-[11px] sm:text-xs font-mono font-medium rounded-[1px] text-[#1F211D] hover:bg-white/60 transition-colors whitespace-nowrap"
                >
                  <span>Curated Sets</span>
                  <ArrowRight className="w-3 h-3 text-[#77766C]" />
                </Link>
              </div>

              {/* Consolidated Unified Filter Menu */}
              <div className="relative" ref={filterMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsFilterOpen(!isFilterOpen)}
                  aria-expanded={isFilterOpen}
                  aria-haspopup="dialog"
                  aria-label="Filter catalogue by finish and format"
                  className={`flex items-center gap-1.5 sm:gap-2 px-3 min-h-[40px] sm:min-h-[38px] border text-xs font-mono transition-colors cursor-pointer rounded-[2px] select-none ${
                    isFilterOpen || activeFilterCount > 0
                      ? 'border-[#1F211D] bg-[#1F211D] text-[#F4F0E8]'
                      : 'border-[#DED8CC] bg-[#FAF8F5] text-[#1F211D] hover:border-[#1F211D]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Filters</span>
                  {activeFilterCount > 0 && (
                    <span className="min-w-[16px] h-4 px-1 rounded-[1px] bg-[#F15B3B] text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
                      {activeFilterCount}
                    </span>
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      isFilterOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {/* Filter Menu Dropdown Popover */}
                {isFilterOpen && (
                  <div
                    className="absolute right-0 sm:right-auto sm:left-0 top-full mt-2 w-[min(21rem,calc(100vw-2rem))] bg-[#FAF8F5] border border-[#1F211D]/20 shadow-xl rounded-[2px] p-4 sm:p-4.5 z-50 text-xs animate-in fade-in slide-in-from-top-1 duration-150"
                    role="dialog"
                    aria-label="Filter Options"
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between pb-3 mb-3.5 border-b border-[#DED8CC]">
                      <div className="flex items-center gap-2">
                        <span className="font-serif text-base font-normal text-[#1F211D]">Filter Frames</span>
                        {activeFilterCount > 0 && (
                          <span className="px-1.5 py-0.5 text-[10px] font-mono bg-[#1F211D] text-white rounded-[1px]">
                            {activeFilterCount} selected
                          </span>
                        )}
                      </div>
                      {activeFilterCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFinish('all');
                            setSelectedOrientation('all');
                            updateUrl(selectedKind, 'all', 'all', sortBy, searchQuery);
                          }}
                          className="text-[11px] font-mono text-[#77766C] hover:text-[#F15B3B] underline underline-offset-2 transition-colors cursor-pointer"
                        >
                          Reset filters
                        </button>
                      )}
                    </div>

                    <div className="space-y-4">
                      {/* Section 1: Finish / Moulding */}
                      <div>
                        <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#77766C] block mb-2">
                          Moulding Finish
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {FINISHES.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => handleFinishSelect(f.id)}
                              className={`flex items-center justify-center gap-1.5 min-h-[42px] py-2 px-2 border text-xs font-mono rounded-[1px] transition-colors cursor-pointer ${
                                selectedFinish === f.id
                                  ? 'bg-[#1F211D] text-white border-[#1F211D] shadow-xs'
                                  : 'bg-white text-[#1F211D] border-[#DED8CC] hover:border-[#1F211D]'
                              }`}
                            >
                              {f.id === 'black' && (
                                <span className="w-2.5 h-2.5 rounded-[1px] bg-[#1F211D] border border-white/40 shrink-0" />
                              )}
                              {f.id === 'white' && (
                                <span className="w-2.5 h-2.5 rounded-[1px] bg-white border border-[#DED8CC] shrink-0" />
                              )}
                              <span>{f.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Section 2: Format / Orientation */}
                      <div>
                        <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-[#77766C] block mb-2">
                          Format & Orientation
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {ORIENTATIONS.map((o) => (
                            <button
                              key={o.id}
                              type="button"
                              onClick={() => handleOrientationSelect(o.id)}
                              className={`flex items-center justify-center gap-1.5 min-h-[42px] py-2 px-2 border text-xs font-mono rounded-[1px] transition-colors cursor-pointer ${
                                selectedOrientation === o.id
                                  ? 'bg-[#1F211D] text-white border-[#1F211D] shadow-xs'
                                  : 'bg-white text-[#1F211D] border-[#DED8CC] hover:border-[#1F211D]'
                              }`}
                            >
                              {o.id === 'portrait' && (
                                <span className="w-2 h-2.5 border border-current shrink-0" />
                              )}
                              {o.id === 'landscape' && (
                                <span className="w-2.5 h-2 border border-current shrink-0" />
                              )}
                              <span>{o.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Popover Footer */}
                    <div className="mt-4 pt-3 border-t border-[#DED8CC] flex items-center justify-between">
                      <span className="text-[11px] font-mono text-[#77766C]">
                        {listings.length} piece{listings.length === 1 ? '' : 's'} matching
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsFilterOpen(false)}
                        className="px-4 min-h-[40px] bg-[#1F211D] text-[#F4F0E8] text-xs font-mono font-medium rounded-[1px] hover:bg-[#1F211D]/90 transition-colors cursor-pointer"
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Active Filter Tags (desktop inline) */}
              {selectedFinish !== 'all' && (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FAF8F5] border border-[#DED8CC] rounded-[1px] text-xs font-mono text-[#1F211D]">
                  <span className="text-[#77766C]">Finish:</span>
                  <span className="capitalize">{selectedFinish}</span>
                  <button
                    type="button"
                    onClick={() => handleFinishSelect('all')}
                    aria-label="Remove finish filter"
                    className="text-[#77766C] hover:text-[#F15B3B] cursor-pointer ml-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {selectedOrientation !== 'all' && (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FAF8F5] border border-[#DED8CC] rounded-[1px] text-xs font-mono text-[#1F211D]">
                  <span className="text-[#77766C]">Format:</span>
                  <span className="capitalize">{selectedOrientation}</span>
                  <button
                    type="button"
                    onClick={() => handleOrientationSelect('all')}
                    aria-label="Remove orientation filter"
                    className="text-[#77766C] hover:text-[#F15B3B] cursor-pointer ml-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
            </div>

            {/* Search and Sort */}
            <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto sm:ml-auto">
              {/* Search input */}
              <div className="relative flex-1 sm:flex-initial">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search frames..."
                  aria-label="Search all products"
                  className="w-full sm:w-44 bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] min-h-[42px] sm:min-h-[36px] pl-8 pr-8 text-base sm:text-xs text-[#1F211D] focus:outline-hidden focus:border-[#1F211D] placeholder:text-[#77766C]"
                />
                <Search className="w-3.5 h-3.5 text-[#77766C] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => handleSearchChange('')}
                    aria-label="Clear search"
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#77766C] hover:text-[#1F211D] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Sort selector */}
              <select
                value={sortBy}
                onChange={(e) => handleSortChange(e.target.value as any)}
                aria-label="Sort products by"
                className="bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] min-h-[42px] sm:min-h-[36px] px-2.5 text-base sm:text-xs text-[#1F211D] focus:outline-hidden font-medium cursor-pointer shrink-0 max-w-[44%] sm:max-w-none"
              >
                <option value="featured">Featured</option>
                <option value="name">Name: A–Z</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>

            {/* Active Filter Tags (mobile dismissible pills) */}
            {(selectedFinish !== 'all' || selectedOrientation !== 'all') && (
              <div className="flex sm:hidden flex-wrap items-center gap-2 pt-0.5">
                {selectedFinish !== 'all' && (
                  <button
                    type="button"
                    onClick={() => handleFinishSelect('all')}
                    className="inline-flex items-center gap-1.5 px-2.5 min-h-[34px] bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] text-[11px] font-mono text-[#1F211D] cursor-pointer"
                  >
                    <span className="text-[#77766C]">Finish:</span>
                    <span className="capitalize">{selectedFinish}</span>
                    <X className="w-3 h-3 text-[#77766C]" />
                  </button>
                )}
                {selectedOrientation !== 'all' && (
                  <button
                    type="button"
                    onClick={() => handleOrientationSelect('all')}
                    className="inline-flex items-center gap-1.5 px-2.5 min-h-[34px] bg-[#FAF8F5] border border-[#DED8CC] rounded-[2px] text-[11px] font-mono text-[#1F211D] cursor-pointer"
                  >
                    <span className="text-[#77766C]">Format:</span>
                    <span className="capitalize">{selectedOrientation}</span>
                    <X className="w-3 h-3 text-[#77766C]" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. Product Presentation Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 pt-6 sm:pt-14">
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-8 lg:gap-10">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="animate-pulse space-y-3 sm:space-y-4 border border-[#DED8CC] p-3 sm:p-5 bg-[#FAF8F5]">
                <div className="aspect-[4/5] bg-[#EBE6DC]" />
                <div className="h-4 sm:h-5 bg-[#EBE6DC] w-2/3" />
                <div className="h-3.5 sm:h-4 bg-[#EBE6DC] w-1/3" />
              </div>
            ))}
          </div>
        ) : listings.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-8 lg:gap-10">
            {listings.map((item, idx) => (
              <ProductCard key={item.id} listing={item} priority={idx < 4} />
            ))}
          </div>
        ) : (
          <div className="py-16 sm:py-24 text-center max-w-sm mx-auto">
            <h3 className="font-serif text-2xl text-[#1F211D]">
              No matching offerings
            </h3>
            <p className="text-xs text-[#77766C] mt-2 leading-relaxed">
              We couldn’t find any items matching your active filter or search query.
            </p>
            <button
              onClick={clearAllFilters}
              className="mt-6 px-6 min-h-[44px] bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        )}

        {/* Feature Prompt Banner for Custom Frame Studio */}
        <div className="mt-14 sm:mt-20 border border-[#DED8CC] bg-sage/50 p-6 sm:p-12 flex flex-col sm:flex-row items-center justify-between gap-6 sm:gap-8 rounded-[2px]">
          <div className="space-y-2 text-center sm:text-left max-w-xl">
            <div className="flex items-center justify-center sm:justify-start gap-2 text-[11px] font-mono tracking-[0.16em] uppercase text-[#77766C]">
              <span className="text-[#F15B3B]">/</span>
              <span>CUSTOM PHOTO MOUNTING</span>
            </div>
            <h3 className="font-serif text-2xl sm:text-3xl font-normal text-[#1F211D]">
              Have a personal photo to frame?
            </h3>
            <p className="text-xs sm:text-sm text-[#1F211D]/75 leading-relaxed">
              Upload your image, choose Black or White finish, inspect the real-time crop preview, and we will print it on glossy photo paper and mount it with shatterproof acrylic front protection.
            </p>
          </div>
          <Link
            href="/custom-frame"
            className="w-full sm:w-auto px-7 min-h-[48px] bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white transition-colors shrink-0 inline-flex items-center justify-center gap-2"
          >
            <span>Create a Frame</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>
    </div>
  );
};
