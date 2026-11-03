import React, { useState, useEffect } from 'react';
import { Link, useRouter } from '../../context/RouterContext';
import { useCart } from '../../context/CartContext';
import { useCustomerAuth } from '../../context/AuthContext';
import { SearchModal } from './SearchModal';
import { Search, ShoppingBag, Menu, X, ArrowRight, User as UserIcon } from 'lucide-react';

export const Header: React.FC = () => {
  const { path } = useRouter();
  const { itemCount, openCart } = useCart();
  const { user, isEmailVerified, openAuthModal } = useCustomerAuth();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [path]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMobileMenuOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#F4F0E8]/95 backdrop-blur-md border-b border-[#DED8CC] transition-colors">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex items-center justify-between gap-8 h-18">
            {/* Zone 1: Brand Wordmark (Single text element in Instrument Serif) */}
            <div className="flex items-center gap-4">
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={isMobileMenuOpen}
                className="md:hidden p-1.5 -ml-1 text-[#1F211D] hover:text-[#F15B3B] cursor-pointer"
              >
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              <Link
                href="/"
                className="font-serif text-2xl sm:text-3xl tracking-[0.16em] uppercase font-normal text-[#1F211D] hover:text-[#F15B3B] transition-colors whitespace-nowrap shrink-0"
              >
                SAWAH
              </Link>
            </div>

            {/* Zone 2: Navigation Links (Clean single-line text links exposing both shopping destinations) */}
            <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium tracking-[0.06em] text-[#1F211D]">
              {/* Destination 1: Collections */}
              <Link
                href="/collections"
                className={`hover:text-[#F15B3B] transition-colors py-1 relative whitespace-nowrap shrink-0 ${
                  path === '/collections' || path.startsWith('/collections/')
                    ? 'text-[#1F211D] font-semibold'
                    : 'text-[#1F211D]/80'
                }`}
              >
                <span>Collections</span>
                {(path === '/collections' || path.startsWith('/collections/')) && (
                  <span className="absolute -bottom-1 left-0 right-0 h-[2px] bg-[#1F211D]" />
                )}
              </Link>

              {/* Destination 2: All Products */}
              <Link
                href="/shop"
                className={`hover:text-[#F15B3B] transition-colors py-1 relative whitespace-nowrap shrink-0 ${
                  path === '/shop' || path.startsWith('/products/')
                    ? 'text-[#1F211D] font-semibold'
                    : 'text-[#1F211D]/80'
                }`}
              >
                <span>All Products</span>
                {(path === '/shop' || path.startsWith('/products/')) && (
                  <span className="absolute -bottom-1 left-0 right-0 h-[2px] bg-[#1F211D]" />
                )}
              </Link>

              {/* Create a Frame */}
              <Link
                href="/custom-frame"
                className={`hover:text-[#F15B3B] transition-colors py-1 relative whitespace-nowrap shrink-0 ${
                  path === '/custom-frame' ? 'text-[#1F211D] font-semibold' : 'text-[#1F211D]/80'
                }`}
              >
                Create a Frame
                {path === '/custom-frame' && (
                  <span className="absolute -bottom-1 left-0 right-0 h-[2px] bg-[#1F211D]" />
                )}
              </Link>

              {/* Our Story */}
              <Link
                href="/about"
                className={`hover:text-[#F15B3B] transition-colors py-1 relative whitespace-nowrap shrink-0 ${
                  path === '/about' ? 'text-[#1F211D] font-semibold' : 'text-[#1F211D]/80'
                }`}
              >
                Our Story
                {path === '/about' && (
                  <span className="absolute -bottom-1 left-0 right-0 h-[2px] bg-[#1F211D]" />
                )}
              </Link>

              {/* Framing Guide */}
              <Link
                href="/framing-guide"
                className={`hover:text-[#F15B3B] transition-colors py-1 relative whitespace-nowrap shrink-0 ${
                  path === '/framing-guide' ? 'text-[#1F211D] font-semibold' : 'text-[#1F211D]/80'
                }`}
              >
                Framing Guide
                {path === '/framing-guide' && (
                  <span className="absolute -bottom-1 left-0 right-0 h-[2px] bg-[#1F211D]" />
                )}
              </Link>

              {/* Delivery & FAQ */}
              <Link
                href="/delivery"
                className={`hover:text-[#F15B3B] transition-colors py-1 relative whitespace-nowrap shrink-0 ${
                  path === '/delivery' ? 'text-[#1F211D] font-semibold' : 'text-[#1F211D]/80'
                }`}
              >
                Delivery &amp; Care
                {path === '/delivery' && (
                  <span className="absolute -bottom-1 left-0 right-0 h-[2px] bg-[#1F211D]" />
                )}
              </Link>
            </nav>

            {/* Zone 3: Search, Account, and Bag Action */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                onClick={() => setIsSearchOpen(true)}
                aria-label="Search frames"
                className="flex items-center gap-1.5 p-2 text-[#77766C] hover:text-[#1F211D] transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4 stroke-[1.75]" />
                <span className="hidden sm:inline text-xs tracking-[0.08em] uppercase font-medium">Search</span>
              </button>

              {user ? (
                <Link
                  href="/account"
                  className="flex items-center gap-1.5 p-2 text-[#77766C] hover:text-[#1F211D] transition-colors relative cursor-pointer"
                  title="My SAWAH Account"
                >
                  <UserIcon className="w-4 h-4 stroke-[1.75]" />
                  <span className="hidden sm:inline text-xs tracking-[0.08em] uppercase font-medium">Account</span>
                  {!isEmailVerified && (
                    <span className="absolute top-1.5 right-1 w-2 h-2 bg-amber-500 rounded-full" title="Verification required" />
                  )}
                </Link>
              ) : (
                <button
                  onClick={() => openAuthModal('sign-in', '/account')}
                  className="flex items-center gap-1.5 p-2 text-[#77766C] hover:text-[#1F211D] transition-colors cursor-pointer"
                  title="Sign In or Register"
                >
                  <UserIcon className="w-4 h-4 stroke-[1.75]" />
                  <span className="hidden sm:inline text-xs tracking-[0.08em] uppercase font-medium">Sign In</span>
                </button>
              )}

              <button
                onClick={openCart}
                aria-label={`Shopping bag containing ${itemCount} items`}
                className="flex items-center gap-2.5 py-2 px-3.5 bg-[#1F211D] text-[#F4F0E8] rounded-[2px] hover:bg-[#1F211D]/90 active:translate-y-[1px] transition-all cursor-pointer shadow-xs"
              >
                <ShoppingBag className="w-3.5 h-3.5 stroke-[1.75]" />
                <span className="text-xs tracking-[0.08em] uppercase font-medium">Bag</span>
                {itemCount > 0 && (
                  <span className="inline-flex items-center justify-center px-1.5 py-0.2 bg-[#F15B3B] text-white text-[11px] font-semibold font-mono tabular-nums rounded-[1px]">
                    {itemCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-[#DED8CC] bg-[#F4F0E8] px-6 py-6 shadow-lg animate-in fade-in duration-150 max-h-[85vh] overflow-y-auto">
            <nav className="flex flex-col space-y-4">
              {/* Shopping Destination 1: Curated Collections */}
              <Link
                href="/collections"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-sm font-semibold tracking-wider uppercase text-[#1F211D] py-1 border-b border-[#DED8CC] pb-2 flex items-center justify-between"
              >
                <div className="flex items-center gap-2">
                  <span>Collections</span>
                  <span className="text-[10px] font-mono text-[#F15B3B] bg-[#F15B3B]/10 px-1.5 py-0.5 rounded-[1px]">Curated</span>
                </div>
                <ArrowRight className="w-4 h-4 text-[#77766C]" />
              </Link>

              {/* Shopping Destination 2: All Products */}
              <Link
                href="/shop"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-sm font-semibold tracking-wider uppercase text-[#1F211D] py-1 border-b border-[#DED8CC] pb-2 flex items-center justify-between"
              >
                <div className="flex items-center gap-2">
                  <span>All Products</span>
                  <span className="text-[10px] font-mono text-[#77766C]">Catalogue</span>
                </div>
                <ArrowRight className="w-4 h-4 text-[#77766C]" />
              </Link>

              <Link
                href="/custom-frame"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-sm font-semibold tracking-wider uppercase text-[#1F211D] py-1 flex items-center justify-between"
              >
                <span>Create a Frame</span>
                <span className="text-[10px] text-[#F15B3B] font-mono">Upload Photo</span>
              </Link>

              <Link
                href="/about"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-sm font-semibold tracking-wider uppercase text-[#1F211D] py-1"
              >
                Our Story
              </Link>

              <div className="pt-4 border-t border-[#DED8CC] flex flex-col space-y-2 text-xs text-[#77766C]">
                <Link
                  href="/framing-guide"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="hover:text-[#1F211D] py-1"
                >
                  Framing &amp; Print Guide
                </Link>
                <Link
                  href="/delivery"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="hover:text-[#1F211D] py-1"
                >
                  Delivery &amp; Care
                </Link>
                <Link
                  href="/faq"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="hover:text-[#1F211D] py-1"
                >
                  Frequently Asked Questions
                </Link>
                <Link
                  href="/contact"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="hover:text-[#1F211D] py-1"
                >
                  Contact
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <SearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  );
};
