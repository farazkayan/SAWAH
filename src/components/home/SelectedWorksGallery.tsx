import React from 'react';
import { Link } from '../../context/RouterContext';
import { Product } from '../../types';
import { FramePreview } from '../ui/FramePreview';
import { formatPrice } from '../../utils/pricing';
import { ArrowRight } from 'lucide-react';

export interface SelectedWorksGalleryProps {
  products: Product[];
  loading: boolean;
}

export const SelectedWorksGallery: React.FC<SelectedWorksGalleryProps> = ({
  products,
  loading,
}) => {
  const curatedProducts = (products || []).slice(0, 4);

  if (loading) {
    return (
      <section className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-20 animate-pulse">
        <div className="space-y-3 mb-12">
          <div className="h-3 bg-[#EBE6DC] w-36 rounded-[1px]" />
          <div className="h-10 bg-[#EBE6DC] w-72 sm:w-96 rounded-[1px]" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="aspect-[4/5] bg-[#FAF8F5] border border-[#DED8CC]" />
          ))}
        </div>
      </section>
    );
  }

  if (curatedProducts.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="selected-works-heading"
      className="py-20 sm:py-28"
      data-testid="selected-works-section"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 space-y-12 sm:space-y-14">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#DED8CC] dark:border-[#2D302A] pb-8">
          <div className="space-y-2.5 max-w-xl">
            <p className="text-[11px] font-mono tracking-[0.18em] uppercase text-[#77766C]">
              Selected Works
            </p>
            <h2
              id="selected-works-heading"
              className="font-serif text-3xl sm:text-5xl text-[#1F211D] font-normal leading-[1.05] tracking-[-0.01em] text-balance"
            >
              Your walls, in a new light.
            </h2>
          </div>

          <Link
            href="/shop"
            className="group inline-flex items-center gap-2 text-xs font-semibold tracking-[0.14em] uppercase text-[#1F211D] hover:text-[#F15B3B] transition-colors shrink-0 whitespace-nowrap pb-1"
          >
            <span>Browse All Frames</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-9">
          {curatedProducts.map((product) => {
            const finishLabel =
              product.finish === 'white' ? 'Studio Satin White' : 'Matte Charcoal Black';
            const orientationLabel =
              product.orientation === 'landscape' ? 'Landscape' : 'Portrait';

            return (
              <article key={product.id} className="group flex flex-col">
                <Link
                  href={`/products/${product.slug}`}
                  className="block focus-visible:outline-2 focus-visible:outline-[#F15B3B]"
                >
                  <div className="relative aspect-[4/5] bg-[#EDE6DA] dark:bg-[#171916] border border-[#DED8CC] dark:border-[#2D302A] group-hover:border-[#1F211D] dark:group-hover:border-[#F5F0DC]/50 transition-colors duration-300 flex items-center justify-center p-7 sm:p-8 overflow-hidden">
                    <div
                      className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(255,255,255,0.48),transparent_72%)] dark:bg-[radial-gradient(circle_at_50%_35%,rgba(245,240,220,0.05),transparent_72%)]"
                      aria-hidden="true"
                    />
                    <div className="relative z-10 w-[78%] max-w-[210px] transition-transform duration-500 ease-out group-hover:scale-[1.02]">
                      <FramePreview
                        src={product.imagePath}
                        alt={`${product.name} in ${finishLabel} finish`}
                        finish={product.finish === 'white' ? 'white' : 'black'}
                        orientation={product.orientation}
                        dimensions={product.dimensions}
                        aspectRatio="stage-natural"
                        className="!bg-transparent !p-0"
                      />
                    </div>
                  </div>
                </Link>

                <div className="pt-4 flex items-baseline justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <h3 className="font-serif text-xl sm:text-2xl font-normal text-[#1F211D] group-hover:text-[#F15B3B] transition-colors truncate">
                      <Link href={`/products/${product.slug}`}>{product.name}</Link>
                    </h3>
                    <p className="text-xs text-[#77766C] truncate">
                      {finishLabel} · {orientationLabel}
                    </p>
                  </div>

                  <span className="font-serif text-lg sm:text-xl text-[#1F211D] tabular-nums shrink-0">
                    {formatPrice(product.basePrice)}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
