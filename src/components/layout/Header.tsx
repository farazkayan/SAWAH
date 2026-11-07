import React, { useState, useEffect } from 'react';
import { Link, useRouter } from '../../context/RouterContext';
import { useCart } from '../../context/CartContext';
import { useCustomerAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { SearchModal } from './SearchModal';
import { Search, ShoppingBag, Menu, X, ArrowRight, User as UserIcon, Sun, Moon } from 'lucide-react';

export const Header: React.FC = () => {
  const { path } = useRouter();
  const { itemCount, openCart } = useCart();
  const { user, isEmailVerified, openAuthModal } = useCustomerAuth();
  const { isDark, toggleTheme } = useTheme();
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
      <header className="sticky top-0 z-40 bg-[#F4F0E8]/90 dark:bg-[#141612]/95 backdrop-blur-md border-b border-[#1F211D]/[0.06] dark:border-[#EDE8DB]/10 transition-colors">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex items-center justify-between h-16 sm:h-17">
            {/* Zone 1: Wordmark */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={isMobileMenuOpen}
                className="md:hidden p-1.5 -ml-1 text-[#1F211D] dark:text-[#EDE8DB] hover:opacity-70 transition-opacity cursor-pointer"
              >
                {isMobileMenuOpen ? (
                  <X className="w-5 h-5 stroke-[1.5]" />
                ) : (
                  <Menu className="w-5 h-5 stroke-[1.5]" />
                )}
              </button>
              <Link
                href="/"
                className="font-serif text-2xl tracking-[0.2em] uppercase font-normal text-[#1F211D] dark:text-[#EDE8DB] hover:opacity-70 transition-opacity whitespace-nowrap"
              >
                SAWAH
              </Link>
            </div>

            {/* Zone 2: Primary Curated Navigation */}
            <nav className="hidden md:flex items-center gap-8 lg:gap-10 text-[11px] uppercase tracking-[0.18em] font-medium text-[#1F211D] dark:text-[#EDE8DB]">
              <Link
                href="/collections"
                className={`py-1 relative transition-colors duration-200 ${
                  path === '/collections' || path.startsWith('/collections/')
                    ? 'text-[#1F211D] dark:text-[#EDE8DB] font-semibold'
                    : 'text-[#1F211D]/60 dark:text-[#EDE8DB]/75 hover:text-[#1F211D] hover:dark:text-[#EDE8DB]'
                }`}
              >
                <span>Collections</span>
                {(path === '/collections' || path.startsWith('/collections/')) && (
                  <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1F211D] dark:bg-[#EDE8DB]" />
                )}
              </Link>

              <Link
                href="/shop"
                className={`py-1 relative transition-colors duration-200 ${
                  path === '/shop' || path.startsWith('/products/')
                    ? 'text-[#1F211D] dark:text-[#EDE8DB] font-semibold'
                    : 'text-[#1F211D]/60 dark:text-[#EDE8DB]/75 hover:text-[#1F211D] hover:dark:text-[#EDE8DB]'
                }`}
              >
                <span>Shop</span>
                {(path === '/shop' || path.startsWith('/products/')) && (
                  <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1F211D] dark:bg-[#EDE8DB]" />
                )}
              </Link>

              <Link
                href="/custom-frame"
                className={`py-1 relative transition-colors duration-200 ${
                  path === '/custom-frame'
                    ? 'text-[#1F211D] dark:text-[#EDE8DB] font-semibold'
                    : 'text-[#1F211D]/60 dark:text-[#EDE8DB]/75 hover:text-[#1F211D] hover:dark:text-[#EDE8DB]'
                }`}
              >
                <span>Custom Frame</span>
                {path === '/custom-frame' && (
                  <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1F211D] dark:bg-[#EDE8DB]" />
                )}
              </Link>

              <Link
                href="/about"
                className={`py-1 relative transition-colors duration-200 ${
                  path === '/about'
                    ? 'text-[#1F211D] dark:text-[#EDE8DB] font-semibold'
                    : 'text-[#1F211D]/60 dark:text-[#EDE8DB]/75 hover:text-[#1F211D] hover:dark:text-[#EDE8DB]'
                }`}
              >
                <span>About</span>
                {path === '/about' && (
                  <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1F211D] dark:bg-[#EDE8DB]" />
                )}
              </Link>
            </nav>

            {/* Zone 3: Quiet Minimal Utility Icons */}
            <div className="flex items-center gap-1 sm:gap-1.5">
              <button
                onClick={() => setIsSearchOpen(true)}
                aria-label="Search catalogue"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#1F211D]/75 dark:text-[#EDE8DB]/85 hover:text-[#1F211D] hover:dark:text-[#EDE8DB] hover:bg-[#1F211D]/[0.05] hover:dark:bg-[#EDE8DB]/10 transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4 stroke-[1.5]" />
              </button>

              {user ? (
                <Link
                  href="/account"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[#1F211D]/75 dark:text-[#EDE8DB]/85 hover:text-[#1F211D] hover:dark:text-[#EDE8DB] hover:bg-[#1F211D]/[0.05] hover:dark:bg-[#EDE8DB]/10 transition-colors relative cursor-pointer"
                  title="Account"
                >
                  <UserIcon className="w-4 h-4 stroke-[1.5]" />
                  {!isEmailVerified && (
                    <span className="absolute top-2 right-2 w-1.5 h-1.5 bg-amber-500 rounded-full" />
                  )}
                </Link>
              ) : (
                <button
                  onClick={() => openAuthModal('sign-in', '/account')}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[#1F211D]/75 dark:text-[#EDE8DB]/85 hover:text-[#1F211D] hover:dark:text-[#EDE8DB] hover:bg-[#1F211D]/[0.05] hover:dark:bg-[#EDE8DB]/10 transition-colors cursor-pointer"
                  title="Sign In"
                >
                  <UserIcon className="w-4 h-4 stroke-[1.5]" />
                </button>
              )}

              {/* Theme Toggle Button */}
              <button
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#1F211D]/75 dark:text-[#EDE8DB]/85 hover:text-[#1F211D] hover:dark:text-[#EDE8DB] hover:bg-[#1F211D]/[0.05] hover:dark:bg-[#EDE8DB]/10 transition-colors cursor-pointer"
              >
                {isDark ? (
                  <Sun className="w-4 h-4 stroke-[1.5] text-amber-300 animate-in spin-in-90 duration-200" />
                ) : (
                  <Moon className="w-4 h-4 stroke-[1.5] animate-in spin-in-90 duration-200" />
                )}
              </button>

              <button
                onClick={openCart}
                aria-label={`Shopping bag containing ${itemCount} items`}
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#1F211D]/80 dark:text-[#EDE8DB]/85 hover:text-[#1F211D] hover:dark:text-[#EDE8DB] hover:bg-[#1F211D]/[0.05] hover:dark:bg-[#EDE8DB]/10 transition-colors relative cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 stroke-[1.5]" />
                {itemCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-[#1F211D] dark:bg-[#EDE8DB] text-[#F4F0E8] dark:text-[#141612] text-[9px] font-mono font-medium rounded-full flex items-center justify-center tabular-nums">
                    {itemCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-[#1F211D]/[0.06] dark:border-[#EDE8DB]/10 bg-[#F4F0E8] dark:bg-[#141612] px-6 py-6 shadow-xl animate-in fade-in duration-150">
            <nav className="flex flex-col space-y-3.5">
              <Link
                href="/collections"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-[13px] font-medium tracking-[0.14em] uppercase text-[#1F211D] dark:text-[#EDE8DB] py-2 border-b border-[#1F211D]/[0.06] dark:border-[#EDE8DB]/10 flex items-center justify-between"
              >
                <span>Collections</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#1F211D]/40 dark:text-[#EDE8DB]/40" />
              </Link>

              <Link
                href="/shop"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-[13px] font-medium tracking-[0.14em] uppercase text-[#1F211D] dark:text-[#EDE8DB] py-2 border-b border-[#1F211D]/[0.06] dark:border-[#EDE8DB]/10 flex items-center justify-between"
              >
                <span>Shop All Products</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#1F211D]/40 dark:text-[#EDE8DB]/40" />
              </Link>

              <Link
                href="/custom-frame"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-[13px] font-medium tracking-[0.14em] uppercase text-[#1F211D] dark:text-[#EDE8DB] py-2 border-b border-[#1F211D]/[0.06] dark:border-[#EDE8DB]/10 flex items-center justify-between"
              >
                <span>Custom Frame Studio</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#1F211D]/40 dark:text-[#EDE8DB]/40" />
              </Link>

              <Link
                href="/about"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-[13px] font-medium tracking-[0.14em] uppercase text-[#1F211D] dark:text-[#EDE8DB] py-2 border-b border-[#1F211D]/[0.06] dark:border-[#EDE8DB]/10 flex items-center justify-between"
              >
                <span>About SAWAH</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#1F211D]/40 dark:text-[#EDE8DB]/40" />
              </Link>

              <div className="pt-2 flex flex-col space-y-2 text-[11px] uppercase tracking-[0.12em] text-[#1F211D]/60 dark:text-[#EDE8DB]/70">
                <Link
                  href="/framing-guide"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="hover:text-[#1F211D] dark:hover:text-[#EDE8DB] py-1"
                >
                  Framing &amp; Print Guide
                </Link>
                <Link
                  href="/delivery"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="hover:text-[#1F211D] dark:hover:text-[#EDE8DB] py-1"
                >
                  Delivery &amp; Care
                </Link>
                <Link
                  href="/faq"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="hover:text-[#1F211D] dark:hover:text-[#EDE8DB] py-1"
                >
                  Frequently Asked Questions
                </Link>
                <Link
                  href="/contact"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="hover:text-[#1F211D] dark:hover:text-[#EDE8DB] py-1"
                >
                  Contact Us
                </Link>

                <div className="pt-3 mt-1 border-t border-[#1F211D]/[0.08] dark:border-[#EDE8DB]/10 flex items-center justify-between">
                  <span className="text-[11px] font-mono tracking-wider uppercase text-[#1F211D]/70 dark:text-[#EDE8DB]/70">
                    Theme
                  </span>
                  <button
                    onClick={toggleTheme}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#1F211D]/15 dark:border-[#EDE8DB]/20 text-[#1F211D] dark:text-[#EDE8DB] text-xs font-mono tracking-wider hover:bg-[#1F211D]/[0.05] dark:hover:bg-[#EDE8DB]/10 transition-colors"
                  >
                    {isDark ? (
                      <>
                        <Sun className="w-3.5 h-3.5 text-amber-300" />
                        <span>Dark Theme</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-3.5 h-3.5" />
                        <span>Light Theme</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </nav>
          </div>
        )}
      </header>

      <SearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  );
};
