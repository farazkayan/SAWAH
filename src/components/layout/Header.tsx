import React, { Suspense, useState, useEffect } from 'react';
import { Link, useRouter } from '../../context/RouterContext';
import { useCart } from '../../context/CartContext';
import { useCustomerAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { Search, ShoppingBag, Menu, X, ArrowRight, User as UserIcon, Sun, Moon } from 'lucide-react';

const SearchModal = React.lazy(() =>
  import('./SearchModal').then((m) => ({ default: m.SearchModal }))
);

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
      <header className="sticky top-0 z-40 bg-[#F4F0E8]/95 dark:bg-[#121312]/95 backdrop-blur-md border-b border-[#DED8CC] dark:border-[#2D302A] transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-8 lg:px-12">
          <div className="flex items-center justify-between h-14 sm:h-16">
            {/* Zone 1: Mobile Menu Trigger + Wordmark */}
            <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={isMobileMenuOpen}
                className="md:hidden w-11 h-11 -ml-1.5 rounded-[2px] flex items-center justify-center text-[#1F211D] dark:text-[#EDE8DB] hover:bg-[#1F211D]/[0.05] dark:hover:bg-[#EDE8DB]/10 transition-colors cursor-pointer shrink-0"
              >
                {isMobileMenuOpen ? (
                  <X className="w-5 h-5 stroke-[1.5]" />
                ) : (
                  <Menu className="w-5 h-5 stroke-[1.5]" />
                )}
              </button>
              <Link
                href="/"
                className="font-serif text-[22px] sm:text-[26px] tracking-[0.16em] sm:tracking-[0.2em] uppercase font-normal text-[#1F211D] dark:text-[#EDE8DB] hover:opacity-75 transition-opacity whitespace-nowrap leading-none"
              >
                SAWAH
              </Link>
            </div>

            {/* Zone 2: Primary Curated Navigation (Desktop) */}
            <nav aria-label="Primary" className="hidden md:flex items-center gap-8 lg:gap-10 text-[11px] uppercase tracking-[0.18em] font-medium text-[#1F211D] dark:text-[#EDE8DB]">
              {[
                { href: '/collections', label: 'Collections', active: path === '/collections' || path.startsWith('/collections/') },
                { href: '/shop', label: 'Shop', active: path === '/shop' || path.startsWith('/products/') },
                { href: '/custom-frame', label: 'Custom Frame', active: path === '/custom-frame' },
                { href: '/about', label: 'About', active: path === '/about' },
              ].map((navItem) => (
                <Link
                  key={navItem.href}
                  href={navItem.href}
                  className={`py-2 relative transition-colors duration-200 ${
                    navItem.active
                      ? 'text-[#1F211D] dark:text-[#EDE8DB] font-semibold'
                      : 'text-[#1F211D]/65 dark:text-[#EDE8DB]/75 hover:text-[#1F211D] hover:dark:text-[#EDE8DB]'
                  }`}
                >
                  <span>{navItem.label}</span>
                  {navItem.active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-[#F15B3B]" />
                  )}
                </Link>
              ))}
            </nav>

            {/* Zone 3: Quiet Minimal Utility Icons (>=44px touch targets on mobile) */}
            <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                aria-label="Search catalogue"
                className="w-11 h-11 md:w-9 md:h-9 rounded-[2px] flex items-center justify-center text-[#1F211D]/80 dark:text-[#EDE8DB] hover:text-[#1F211D] hover:dark:text-white hover:bg-[#1F211D]/[0.05] dark:hover:bg-[#EDE8DB]/10 transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4 stroke-[1.5]" />
              </button>

              {user ? (
                <Link
                  href="/account"
                  aria-label="Account"
                  className="w-11 h-11 md:w-9 md:h-9 rounded-[2px] flex items-center justify-center text-[#1F211D]/80 dark:text-[#EDE8DB] hover:text-[#1F211D] hover:dark:text-white hover:bg-[#1F211D]/[0.05] dark:hover:bg-[#EDE8DB]/10 transition-colors relative cursor-pointer"
                  title="Account"
                >
                  <UserIcon className="w-4 h-4 stroke-[1.5]" />
                  {!isEmailVerified && (
                    <span className="absolute top-2.5 right-2.5 md:top-2 md:right-2 w-1.5 h-1.5 bg-amber-500 rounded-[1px]" />
                  )}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('sign-in', '/account')}
                  aria-label="Sign in"
                  className="w-11 h-11 md:w-9 md:h-9 rounded-[2px] flex items-center justify-center text-[#1F211D]/80 dark:text-[#EDE8DB] hover:text-[#1F211D] hover:dark:text-white hover:bg-[#1F211D]/[0.05] dark:hover:bg-[#EDE8DB]/10 transition-colors cursor-pointer"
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
                className="hidden md:flex w-9 h-9 rounded-[2px] items-center justify-center text-[#1F211D]/80 dark:text-[#EDE8DB] hover:text-[#1F211D] hover:dark:text-white hover:bg-[#1F211D]/[0.05] dark:hover:bg-[#EDE8DB]/10 transition-colors cursor-pointer"
              >
                {isDark ? (
                  <Sun className="w-4 h-4 stroke-[1.5] text-amber-300" />
                ) : (
                  <Moon className="w-4 h-4 stroke-[1.5]" />
                )}
              </button>

              <button
                type="button"
                onClick={openCart}
                aria-label={`Shopping bag containing ${itemCount} items`}
                className="w-11 h-11 md:w-9 md:h-9 rounded-[2px] flex items-center justify-center text-[#1F211D]/80 dark:text-[#F5F0DC]/85 hover:text-[#1F211D] hover:dark:text-[#F5F0DC] hover:bg-[#1F211D]/[0.05] hover:dark:bg-[#F5F0DC]/10 transition-colors relative cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 stroke-[1.5]" />
                {itemCount > 0 && (
                  <span className="absolute top-1.5 right-1 md:top-0.5 md:right-0.5 min-w-[16px] h-4 px-1 bg-[#F15B3B] text-white text-[9px] font-mono font-semibold rounded-[2px] flex items-center justify-center tabular-nums">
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
              className="relative z-40 border-t border-[#DED8CC] dark:border-[#2D302A] bg-[#F4F0E8] dark:bg-[#1C1E1B] px-5 py-5 max-h-[calc(100dvh-3.5rem)] overflow-y-auto shadow-2xl pb-safe"
            >
              <nav className="flex flex-col space-y-1">
                {[
                  { href: '/collections', label: 'Collections', code: '01' },
                  { href: '/shop', label: 'Shop All Frames', matchPrefix: '/products', code: '02' },
                  { href: '/custom-frame', label: 'Custom Frame Studio', code: '03' },
                  { href: '/about', label: 'About SAWAH', code: '04' },
                ].map((item) => {
                  const active =
                    isRouteActive(item.href) ||
                    (item.matchPrefix ? path.startsWith(item.matchPrefix) : false);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`min-h-[50px] px-3 text-[13px] font-medium tracking-[0.14em] uppercase border-b border-[#DED8CC]/80 dark:border-[#2D302A] flex items-center justify-between transition-colors ${
                        active
                          ? 'text-[#F15B3B] font-semibold bg-[#FAF8F5] dark:bg-[#242622]'
                          : 'text-[#1F211D] dark:text-[#EDE8DB]'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span className="text-[10px] font-mono text-[#6B695E] tabular-nums">{item.code}</span>
                        <span>{item.label}</span>
                      </span>
                      <ArrowRight
                        className={`w-4 h-4 ${
                          active ? 'text-[#F15B3B]' : 'text-[#1F211D]/40 dark:text-[#EDE8DB]/40'
                        }`}
                      />
                    </Link>
                  );
                })}

                <div className="pt-3 grid grid-cols-2 gap-2 text-[11px] uppercase tracking-[0.1em] text-[#1F211D]/80 dark:text-[#EDE8DB]/75">
                  <Link
                    href="/framing-guide"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="min-h-[44px] px-3 flex items-center border border-[#DED8CC] dark:border-[#2D302A] bg-[#FAF8F5] dark:bg-[#171916] rounded-[2px]"
                  >
                    Framing Guide
                  </Link>
                  <Link
                    href="/delivery"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="min-h-[44px] px-3 flex items-center border border-[#DED8CC] dark:border-[#2D302A] bg-[#FAF8F5] dark:bg-[#171916] rounded-[2px]"
                  >
                    Delivery &amp; Care
                  </Link>
                  <Link
                    href="/faq"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="min-h-[44px] px-3 flex items-center border border-[#DED8CC] dark:border-[#2D302A] bg-[#FAF8F5] dark:bg-[#171916] rounded-[2px]"
                  >
                    Questions &amp; FAQ
                  </Link>
                  <Link
                    href="/contact"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="min-h-[44px] px-3 flex items-center border border-[#DED8CC] dark:border-[#2D302A] bg-[#FAF8F5] dark:bg-[#171916] rounded-[2px]"
                  >
                    Contact Us
                  </Link>
                </div>

                <div className="pt-4 mt-2 border-t border-[#DED8CC] dark:border-[#2D302A] flex items-center justify-between">
                  <span className="text-[11px] font-mono tracking-wider uppercase text-[#6B695E] dark:text-[#EDE8DB]/70">
                    Appearance
                  </span>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                    className="min-h-[44px] flex items-center gap-2 px-4 py-2 rounded-[2px] border border-[#DED8CC] dark:border-[#2D302A] bg-[#FAF8F5] dark:bg-[#171916] text-[#1F211D] dark:text-[#EDE8DB] text-xs font-mono tracking-wider hover:border-[#1F211D] transition-colors cursor-pointer"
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

      {isSearchOpen && (
        <Suspense fallback={null}>
          <SearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
        </Suspense>
      )}
    </>
  );
};
