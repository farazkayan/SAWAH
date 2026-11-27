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
    if (!isMobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isMobileMenuOpen]);

  const isRouteActive = (href: string) =>
    path === href || (href !== '/' && path.startsWith(`${href}/`));

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#F4F0E8]/92 dark:bg-[#121312]/95 backdrop-blur-md border-b border-[#1F211D]/[0.06] dark:border-[#2D302A] transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-8 lg:px-12">
          <div className="flex items-center justify-between h-14 sm:h-17">
            {/* Zone 1: Mobile Menu Trigger + Wordmark */}
            <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={isMobileMenuOpen}
                className="md:hidden w-11 h-11 -ml-1.5 rounded-full flex items-center justify-center text-[#1F211D] dark:text-[#EDE8DB] hover:bg-[#1F211D]/[0.05] dark:hover:bg-[#EDE8DB]/10 transition-colors cursor-pointer shrink-0"
              >
                {isMobileMenuOpen ? (
                  <X className="w-5 h-5 stroke-[1.5]" />
                ) : (
                  <Menu className="w-5 h-5 stroke-[1.5]" />
                )}
              </button>
              <Link
                href="/"
                className="font-serif text-xl sm:text-2xl tracking-[0.16em] sm:tracking-[0.2em] uppercase font-normal text-[#1F211D] dark:text-[#EDE8DB] hover:opacity-70 transition-opacity whitespace-nowrap"
              >
                SAWAH
              </Link>
            </div>

            {/* Zone 2: Primary Curated Navigation (Desktop) */}
            <nav className="hidden md:flex items-center gap-8 lg:gap-10 text-[11px] uppercase tracking-[0.18em] font-medium text-[#1F211D] dark:text-[#EDE8DB]">
              <Link
                href="/collections"
                className={`py-1.5 relative transition-colors duration-200 ${
                  path === '/collections' || path.startsWith('/collections/')
                    ? 'text-[#1F211D] dark:text-[#EDE8DB] font-semibold'
                    : 'text-[#1F211D]/60 dark:text-[#EDE8DB]/75 hover:text-[#1F211D] hover:dark:text-[#EDE8DB]'
                }`}
              >
                <span>Collections</span>
                {(path === '/collections' || path.startsWith('/collections/')) && (
                  <span className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-[#1F211D] dark:bg-[#EDE8DB]" />
                )}
              </Link>

              <Link
                href="/shop"
                className={`py-1.5 relative transition-colors duration-200 ${
                  path === '/shop' || path.startsWith('/products/')
                    ? 'text-[#1F211D] dark:text-[#EDE8DB] font-semibold'
                    : 'text-[#1F211D]/60 dark:text-[#EDE8DB]/75 hover:text-[#1F211D] hover:dark:text-[#EDE8DB]'
                }`}
              >
                <span>Shop</span>
                {(path === '/shop' || path.startsWith('/products/')) && (
                  <span className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-[#1F211D] dark:bg-[#EDE8DB]" />
                )}
              </Link>

              <Link
                href="/custom-frame"
                className={`py-1.5 relative transition-colors duration-200 ${
                  path === '/custom-frame'
                    ? 'text-[#1F211D] dark:text-[#EDE8DB] font-semibold'
                    : 'text-[#1F211D]/60 dark:text-[#EDE8DB]/75 hover:text-[#1F211D] hover:dark:text-[#EDE8DB]'
                }`}
              >
                <span>Custom Frame</span>
                {path === '/custom-frame' && (
                  <span className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-[#1F211D] dark:bg-[#EDE8DB]" />
                )}
              </Link>

              <Link
                href="/about"
                className={`py-1.5 relative transition-colors duration-200 ${
                  path === '/about'
                    ? 'text-[#1F211D] dark:text-[#EDE8DB] font-semibold'
                    : 'text-[#1F211D]/60 dark:text-[#EDE8DB]/75 hover:text-[#1F211D] hover:dark:text-[#EDE8DB]'
                }`}
              >
                <span>About</span>
                {path === '/about' && (
                  <span className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-[#1F211D] dark:bg-[#EDE8DB]" />
                )}
              </Link>
            </nav>

            {/* Zone 3: Quiet Minimal Utility Icons (>=44px touch targets on mobile) */}
            <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                aria-label="Search catalogue"
                className="w-11 h-11 md:w-9 md:h-9 rounded-full flex items-center justify-center text-[#1F211D]/80 dark:text-[#EDE8DB] hover:text-[#1F211D] hover:dark:text-white hover:bg-[#1F211D]/[0.05] dark:hover:bg-[#EDE8DB]/10 transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4 stroke-[1.5]" />
              </button>

              {user ? (
                <Link
                  href="/account"
                  aria-label="Account"
                  className="w-11 h-11 md:w-9 md:h-9 rounded-full flex items-center justify-center text-[#1F211D]/80 dark:text-[#EDE8DB] hover:text-[#1F211D] hover:dark:text-white hover:bg-[#1F211D]/[0.05] dark:hover:bg-[#EDE8DB]/10 transition-colors relative cursor-pointer"
                  title="Account"
                >
                  <UserIcon className="w-4 h-4 stroke-[1.5]" />
                  {!isEmailVerified && (
                    <span className="absolute top-2.5 right-2.5 md:top-2 md:right-2 w-1.5 h-1.5 bg-amber-500 rounded-full" />
                  )}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('sign-in', '/account')}
                  aria-label="Sign in"
                  className="w-11 h-11 md:w-9 md:h-9 rounded-full flex items-center justify-center text-[#1F211D]/80 dark:text-[#EDE8DB] hover:text-[#1F211D] hover:dark:text-white hover:bg-[#1F211D]/[0.05] dark:hover:bg-[#EDE8DB]/10 transition-colors cursor-pointer"
                  title="Sign In"
                >
                  <UserIcon className="w-4 h-4 stroke-[1.5]" />
                </button>
              )}

              {/* Desktop Theme Toggle Button (Mobile theme switcher lives inside mobile drawer) */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                className="hidden md:flex w-9 h-9 rounded-full items-center justify-center text-[#1F211D]/80 dark:text-[#EDE8DB] hover:text-[#1F211D] hover:dark:text-white hover:bg-[#1F211D]/[0.05] dark:hover:bg-[#EDE8DB]/10 transition-colors cursor-pointer"
              >
                {isDark ? (
                  <Sun className="w-4 h-4 stroke-[1.5] text-amber-300 animate-in spin-in-90 duration-200" />
                ) : (
                  <Moon className="w-4 h-4 stroke-[1.5] animate-in spin-in-90 duration-200" />
                )}
              </button>

              <button
                type="button"
                onClick={openCart}
                aria-label={`Shopping bag containing ${itemCount} items`}
                className="w-11 h-11 md:w-9 md:h-9 rounded-full flex items-center justify-center text-[#1F211D]/80 dark:text-[#F5F0DC]/85 hover:text-[#1F211D] hover:dark:text-[#F5F0DC] hover:bg-[#1F211D]/[0.05] hover:dark:bg-[#F5F0DC]/10 transition-colors relative cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 stroke-[1.5]" />
                {itemCount > 0 && (
                  <span className="absolute top-1.5 right-1 md:-top-0.5 md:-right-0.5 min-w-[16px] h-4 px-1 bg-[#1F211D] dark:bg-[#F5F0DC] text-[#F4F0E8] dark:text-[#121312] text-[9px] font-mono font-medium rounded-full flex items-center justify-center tabular-nums">
                    {itemCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer + Backdrop */}
        {isMobileMenuOpen && (
          <div className="md:hidden relative">
            <div
              className="fixed inset-0 top-14 bg-black/35 backdrop-blur-xs z-30"
              onClick={() => setIsMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div
              role="dialog"
              aria-label="Mobile Navigation"
              className="relative z-40 border-t border-[#1F211D]/[0.08] dark:border-[#2D302A] bg-[#F4F0E8] dark:bg-[#1C1E1B] px-5 py-5 max-h-[calc(100dvh-3.5rem)] overflow-y-auto shadow-2xl pb-safe"
            >
              <nav className="flex flex-col space-y-1">
                {[
                  { href: '/collections', label: 'Collections' },
                  { href: '/shop', label: 'Shop All Products', matchPrefix: '/products' },
                  { href: '/custom-frame', label: 'Custom Frame Studio' },
                  { href: '/about', label: 'About SAWAH' },
                ].map((item) => {
                  const active =
                    isRouteActive(item.href) ||
                    (item.matchPrefix ? path.startsWith(item.matchPrefix) : false);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`min-h-[48px] px-3 text-[13px] font-medium tracking-[0.14em] uppercase border-b border-[#1F211D]/[0.06] dark:border-[#EDE8DB]/10 flex items-center justify-between transition-colors ${
                        active
                          ? 'text-[#F15B3B] font-semibold bg-[#FAF8F5]/70 dark:bg-[#242622]'
                          : 'text-[#1F211D] dark:text-[#EDE8DB]'
                      }`}
                    >
                      <span>{item.label}</span>
                      <ArrowRight
                        className={`w-4 h-4 ${
                          active ? 'text-[#F15B3B]' : 'text-[#1F211D]/40 dark:text-[#EDE8DB]/40'
                        }`}
                      />
                    </Link>
                  );
                })}

                <div className="pt-3 grid grid-cols-2 gap-2 text-[11px] uppercase tracking-[0.1em] text-[#1F211D]/70 dark:text-[#EDE8DB]/75">
                  <Link
                    href="/framing-guide"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="min-h-[44px] px-3 flex items-center border border-[#DED8CC]/70 dark:border-[#2D302A] bg-[#FAF8F5]/60 dark:bg-[#171916] rounded-[2px]"
                  >
                    Framing Guide
                  </Link>
                  <Link
                    href="/delivery"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="min-h-[44px] px-3 flex items-center border border-[#DED8CC]/70 dark:border-[#2D302A] bg-[#FAF8F5]/60 dark:bg-[#171916] rounded-[2px]"
                  >
                    Delivery &amp; Care
                  </Link>
                  <Link
                    href="/faq"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="min-h-[44px] px-3 flex items-center border border-[#DED8CC]/70 dark:border-[#2D302A] bg-[#FAF8F5]/60 dark:bg-[#171916] rounded-[2px]"
                  >
                    Questions &amp; FAQ
                  </Link>
                  <Link
                    href="/contact"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="min-h-[44px] px-3 flex items-center border border-[#DED8CC]/70 dark:border-[#2D302A] bg-[#FAF8F5]/60 dark:bg-[#171916] rounded-[2px]"
                  >
                    Contact Us
                  </Link>
                </div>

                <div className="pt-4 mt-2 border-t border-[#1F211D]/[0.08] dark:border-[#EDE8DB]/10 flex items-center justify-between">
                  <span className="text-[11px] font-mono tracking-wider uppercase text-[#1F211D]/70 dark:text-[#EDE8DB]/70">
                    Appearance
                  </span>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="min-h-[44px] flex items-center gap-2 px-4 py-2 rounded-full border border-[#1F211D]/15 dark:border-[#EDE8DB]/20 text-[#1F211D] dark:text-[#EDE8DB] text-xs font-mono tracking-wider hover:bg-[#1F211D]/[0.05] dark:hover:bg-[#EDE8DB]/10 transition-colors cursor-pointer"
                  >
                    {isDark ? (
                      <>
                        <Sun className="w-4 h-4 text-amber-300" />
                        <span>Dark Theme</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-4 h-4" />
                        <span>Light Theme</span>
                      </>
                    )}
                  </button>
                </div>
              </nav>
            </div>
          </div>
        )}
      </header>

      <SearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  );
};
