import React, { useEffect, useState } from 'react';
import { Link } from '../../context/RouterContext';
import { SITE_CONFIG } from '../../data/site-config';
import { useTheme } from '../../context/ThemeContext';
import { useCookieConsent } from '../../context/CookieConsentContext';
import { Collection } from '../../types';
import { getCollections, subscribeToCatalog } from '../../services/product-service';
import { Sun, Moon } from 'lucide-react';

export const Footer: React.FC = () => {
  const { isDark, toggleTheme } = useTheme();
  const { openPreferences } = useCookieConsent();
  const [featuredCollections, setFeaturedCollections] = useState<Collection[]>([]);

  useEffect(() => {
    let mounted = true;
    const loadCollections = async () => {
      try {
        const cols = await getCollections();
        if (mounted) {
          setFeaturedCollections(cols.slice(0, 3));
        }
      } catch (err) {
        console.warn('[Footer] Failed to load collections:', err);
      }
    };
    loadCollections();
    const unsubscribe = subscribeToCatalog(loadCollections);
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  return (
    <footer className="bg-[#1F211D] text-[#F4F0E8] pt-14 sm:pt-20 pb-10 sm:pb-12 pb-safe border-t border-[#2E312B]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 sm:gap-12 pb-12 sm:pb-16 border-b border-[#2E312B]">
          {/* Editorial Wordmark & Studio Colophon */}
          <div className="md:col-span-5 space-y-4 sm:space-y-5 pr-0 md:pr-10">
            <span className="block text-[10px] font-mono tracking-[0.2em] uppercase text-[#9C988C]">
              THE FRAME INDEX · DHAKA STUDIO
            </span>
            <Link
              href="/"
              className="inline-block font-serif text-4xl sm:text-5xl lg:text-6xl tracking-[0.14em] uppercase font-normal text-white hover:text-[#F15B3B] transition-colors leading-none"
            >
              SAWAH
            </Link>
            <p className="text-xs sm:text-sm text-[#DED8CC]/80 font-normal leading-relaxed max-w-sm">
              Handcrafted A4 picture frames with shatterproof acrylic front protection. Handcrafted and assembled with care in Dhaka to help people give their favourite photos a place in everyday life.
            </p>
            <div className="pt-2 border-t border-[#2E312B] text-[11px] font-mono tracking-[0.12em] uppercase text-[#9C988C] tabular-nums">
              <span>ISO A4 (210 × 297 MM) · MATTE BLACK &amp; STUDIO WHITE · FROM ৳499</span>
            </div>
          </div>

          {/* Navigation Columns */}
          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-7 sm:gap-8 text-xs">
            <div className="space-y-3">
              <span className="index-label text-[#9C988C] block">
                SHOPPING
              </span>
              <ul className="space-y-2 text-[#DED8CC]">
                <li>
                  <Link href="/collections" className="inline-block py-1 hover:text-white transition-colors">
                    Collections
                  </Link>
                </li>
                <li>
                  <Link href="/shop" className="inline-block py-1 hover:text-white transition-colors">
                    All Products
                  </Link>
                </li>
                <li>
                  <Link href="/custom-frame" className="inline-block py-1 hover:text-[#F15B3B] transition-colors">
                    Create a Frame
                  </Link>
                </li>
                {featuredCollections.map((col) => (
                  <li key={col.id}>
                    <Link href={`/collections/${col.slug}`} className="inline-block py-1 hover:text-white transition-colors">
                      {col.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <span className="index-label text-[#9C988C] block">
                STUDIO
              </span>
              <ul className="space-y-2 text-[#DED8CC]">
                <li>
                  <Link href="/about" className="inline-block py-1 hover:text-white transition-colors">
                    Our Story
                  </Link>
                </li>
                <li>
                  <Link href="/framing-guide" className="inline-block py-1 hover:text-[#F15B3B] transition-colors">
                    Framing &amp; Print Guide
                  </Link>
                </li>
                <li>
                  <Link href="/guides" className="inline-block py-1 hover:text-white transition-colors">
                    Framing Guides
                  </Link>
                </li>
                <li>
                  <Link href="/delivery" className="inline-block py-1 hover:text-white transition-colors">
                    Delivery &amp; Care
                  </Link>
                </li>
                <li>
                  <Link href="/faq" className="inline-block py-1 hover:text-white transition-colors">
                    Questions &amp; FAQ
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3 col-span-2 sm:col-span-1">
              <span className="index-label text-[#9C988C] block">
                CONTACT &amp; SOCIAL
              </span>
              <ul className="space-y-2 text-[#DED8CC]">
                <li>
                  <Link href="/contact" className="inline-block py-1 hover:text-white transition-colors">
                    Send a Message
                  </Link>
                </li>
                <li>
                  <a
                    href={SITE_CONFIG.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block py-1 hover:text-[#F15B3B] transition-colors tabular-nums"
                  >
                    WhatsApp (01643945890)
                  </a>
                </li>
                <li>
                  <a
                    href={SITE_CONFIG.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block py-1 hover:text-[#F15B3B] transition-colors"
                  >
                    Instagram (@sawah.bd)
                  </a>
                </li>
                <li>
                  <a
                    href={SITE_CONFIG.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block py-1 hover:text-[#F15B3B] transition-colors"
                  >
                    Facebook Page
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Legal & Privacy Navigation Strip */}
        <nav
          aria-label="Legal and privacy policies"
          className="py-5 border-b border-[#2E312B] flex flex-wrap items-center justify-center sm:justify-between gap-x-6 gap-y-2 text-xs text-[#DED8CC]"
        >
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-2">
            <Link
              href="/privacy-policy"
              className="py-1 hover:text-white transition-colors"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms-and-conditions"
              className="py-1 hover:text-white transition-colors"
            >
              Terms &amp; Conditions
            </Link>
            <Link
              href="/shipping-and-returns"
              className="py-1 hover:text-white transition-colors"
            >
              Shipping &amp; Returns
            </Link>
            <Link
              href="/cookie-policy"
              className="py-1 hover:text-white transition-colors"
            >
              Cookie Policy
            </Link>
            <Link
              href="/contact"
              className="py-1 hover:text-white transition-colors"
            >
              Contact
            </Link>
          </div>

          <button
            type="button"
            onClick={openPreferences}
            data-testid="footer-cookie-preferences"
            className="min-h-[36px] px-3 py-1 border border-[#2E312B] hover:border-[#77766C] rounded-[2px] text-[11px] font-mono uppercase tracking-wider text-[#DED8CC] hover:text-white transition-colors cursor-pointer"
          >
            Cookie Preferences
          </button>
        </nav>

        {/* Bottom Bar: Clean, honest attribution & theme toggle */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9C988C] text-center sm:text-left">
          <span>&copy; {new Date().getFullYear()} Sawah. Handcrafted in Dhaka, Bangladesh.</span>
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-[11px] font-mono">
            <span>BDT (৳)</span>
            <span aria-hidden="true">·</span>
            <span>SHATTERPROOF ACRYLIC</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[40px] sm:min-h-0 px-2.5 py-1 border border-[#2E312B] hover:border-[#77766C] rounded-[2px] inline-flex items-center gap-1.5 text-[#DED8CC] hover:text-white transition-colors cursor-pointer"
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                  <span>LIGHT THEME</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  <span>DARK THEME</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
