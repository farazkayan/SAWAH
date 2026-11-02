import React from 'react';
import { Link } from '../context/RouterContext';
import { ArrowRight } from 'lucide-react';
import { SEOHead } from '../components/seo/SEOHead';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="py-24 sm:py-32 max-w-xl mx-auto px-5 text-center">
      <SEOHead
        title="Page Not Found | SAWAH"
        description="The requested page could not be located in our catalogue."
        canonicalPath="/404"
        noindex={true}
      />
      <span className="index-label text-[#77766C] block mb-2">
        404 / NOT FOUND
      </span>
      <h1 className="font-serif text-4xl sm:text-5xl font-normal text-[#1F211D]">
        Page Not Found
      </h1>
      <p className="text-xs sm:text-sm text-[#77766C] mt-3 max-w-sm mx-auto leading-relaxed">
        The page you are looking for does not exist within our frame catalogue.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
        <Link
          href="/"
          className="px-6 py-3.5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D]/90 transition-colors"
        >
          Return Home
        </Link>
        <Link
          href="/shop"
          className="px-6 py-3.5 border border-[#1F211D] bg-[#FAF8F5] text-[#1F211D] text-xs font-semibold tracking-wider uppercase rounded-[2px] hover:bg-[#1F211D] hover:text-white transition-colors inline-flex items-center gap-2"
        >
          <span>Explore All Frames</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
};
