import React, { useState } from 'react';
import { Product } from '../../types';
import { Link } from '../../context/RouterContext';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { formatPrice } from '../../utils/pricing';

export interface IncludedCoordinatedDesignsProps {
  products: Product[];
  className?: string;
  maxInitialItems?: number; // 2 rows of 2 frames = 4 frames
}

export const IncludedCoordinatedDesigns: React.FC<IncludedCoordinatedDesignsProps> = ({
  products,
  className = '',
  maxInitialItems = 4,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!products || products.length === 0) {
    return null;
  }

  const hasMore = products.length > maxInitialItems;
  const visibleProducts = isExpanded || !hasMore ? products : products.slice(0, maxInitialItems);

  return (
    <div className={`pt-2 space-y-2 ${className}`} data-testid="included-coordinated-designs">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-mono tracking-[0.14em] uppercase text-[#77766C] block">
          Included Coordinated Designs ({products.length}):
        </span>
        {hasMore && (
          <span className="text-[10px] font-mono text-[#77766C]">
            {isExpanded ? `Showing all ${products.length}` : `Showing 4 of ${products.length}`}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {visibleProducts.map((prod) => (
          <Link
            key={prod.id}
            href={`/products/${prod.slug}`}
            className="group/item p-2.5 bg-white border border-[#DED8CC] rounded-[1px] hover:border-[#1F211D] transition-all flex items-center justify-between"
          >
            <div className="min-w-0 pr-2">
              <span className="block text-xs font-medium text-[#1F211D] group-hover/item:text-[#F15B3B] truncate">
                {prod.name}
              </span>
              <span className="text-[10px] font-mono text-[#77766C] block">
                {prod.dimensions}
              </span>
            </div>
            <span className="text-[10px] font-mono text-[#77766C] group-hover/item:text-[#1F211D] shrink-0">
              {formatPrice(prod.basePrice || 499)} &rarr;
            </span>
          </Link>
        ))}
      </div>

      {hasMore && (
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="w-full py-2 px-3 border border-dashed border-[#DED8CC] hover:border-[#1F211D] bg-white hover:bg-[#FAF8F5] text-[11px] font-mono uppercase tracking-wider text-[#77766C] hover:text-[#1F211D] rounded-[1px] transition-colors flex items-center justify-center gap-1.5 cursor-pointer mt-1"
          aria-expanded={isExpanded}
        >
          {isExpanded ? (
            <>
              <span>Show fewer (2 rows)</span>
              <ChevronUp className="w-3.5 h-3.5" />
            </>
          ) : (
            <>
              <span>Show all {products.length} designs (+{products.length - maxInitialItems} more)</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      )}
    </div>
  );
};
