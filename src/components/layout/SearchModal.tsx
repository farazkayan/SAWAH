import React, { useState, useEffect, useRef } from 'react';
import { CatalogListing } from '../../types';
import { searchAndFilterCatalogListings } from '../../services/product-service';
import { Link } from '../../context/RouterContext';
import { formatPrice } from '../../utils/pricing';
import { ProductMedia } from '../ui/ProductMedia';
import { CollectionCoverMedia } from '../ui/CollectionCoverMedia';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import { Search, X } from 'lucide-react';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CatalogListing[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, isOpen);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      setQuery('');
      setResults([]);
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const fetchResults = async () => {
      const matching = await searchAndFilterCatalogListings({ searchQuery: query });
      if (!cancelled) {
        setResults(matching);
      }
    };
    fetchResults();
    return () => {
      cancelled = true;
    };
  }, [query, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="search-modal-title"
      className="fixed inset-0 z-50 flex items-start justify-center pt-14 sm:pt-24 px-3 sm:px-4 bg-black/40 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="focus:outline-hidden w-full max-w-xl bg-[#F4F0E8] border border-[#DED8CC] shadow-2xl p-4 sm:p-6 relative max-h-[82dvh] flex flex-col rounded-[2px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Prominent input */}
        <div className="flex items-center gap-2.5 border-b border-[#DED8CC] pb-2.5">
          <Search className="w-4 h-4 text-[#6B695E] shrink-0" />
          <input
            ref={inputRef}
            type="search"
            id="search-modal-title"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search collections or individual frames..."
            className="w-full bg-transparent text-base text-[#1F211D] placeholder:text-[#6B695E] focus:outline-hidden font-medium min-h-[40px]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="w-11 h-11 -mr-1.5 flex items-center justify-center text-[#6B695E] hover:text-[#1F211D] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="mt-4 overflow-y-auto flex-1 divide-y divide-[#DED8CC] pr-1">
          {results.length > 0 ? (
            <div className="space-y-1">
              <span className="index-label text-[#6B695E] block pb-2">
                {query ? `Results (${results.length})` : 'Popular frames'}
              </span>
              {results.map((item) => {
                const isCollection = item.kind === 'collection';
                return (
                  <Link
                    key={item.id}
                    href={item.detailUrl}
                    onClick={onClose}
                    className="flex items-center gap-3.5 p-2.5 hover:bg-[#FAF8F5] transition-colors group rounded-[1px]"
                  >
                    <div className="w-12 h-14 shrink-0 bg-[#EBE6DC] overflow-hidden border border-[#DED8CC] rounded-[1px]">
                      {isCollection ? (
                        <CollectionCoverMedia
                          collectionId={item.slug}
                          imagePath={item.imagePath}
                          title={item.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ProductMedia
                          src={item.imagePath}
                          alt={item.title}
                          aspectRatio="4/5"
                          frameTone={(item.finish === 'white' ? 'white' : 'black') as any}
                          dimensions={item.dimensions}
                          label={item.title}
                          showMatting={false}
                        />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`text-[11px] font-mono tracking-wider uppercase px-1 py-0.2 rounded-[1px] ${
                          isCollection ? 'bg-[#1F211D] text-white' : 'border border-[#DED8CC] text-[#6B695E]'
                        }`}>
                          {item.badgeLabel}
                        </span>
                        <h4 className="text-sm font-serif font-normal text-[#1F211D] group-hover:text-[#F15B3B] transition-colors truncate">
                          {item.title}
                        </h4>
                      </div>
                      <p className="text-xs text-[#6B695E] font-mono truncate mt-0.5">
                        {item.subtitle}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs font-semibold text-[#1F211D] font-mono tabular-nums block">
                        {formatPrice(item.price)}
                      </span>
                      {item.savingsAmount ? (
                        <span className="text-[11px] text-[#F15B3B] font-mono block">
                          Save {formatPrice(item.savingsAmount)}
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#6B695E] font-mono block">
                          (৳400 in bundles)
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-[#6B695E]">
              No offerings found matching &ldquo;{query}&rdquo;
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
