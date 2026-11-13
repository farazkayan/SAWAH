import React, { useEffect, useState } from 'react';
import { Link } from '../../context/RouterContext';
import { SITE_CONFIG } from '../../data/site-config';
import { useTheme } from '../../context/ThemeContext';
import { Collection } from '../../types';
import { getCollections, subscribeToCatalog } from '../../services/product-service';
import { Sun, Moon } from 'lucide-react';

export const Footer: React.FC = () => {
  const { isDark, toggleTheme } = useTheme();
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
    <footer className="bg-[#1F211D] text-[#F4F0E8] pt-16 pb-12 border-t border-[#2E312B]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#2E312B]">
          {/* Brand Info */}
          <div className="md:col-span-5 space-y-4 pr-0 md:pr-8">
            <Link
              href="/"
              className="inline-block font-serif text-3xl tracking-[0.16em] uppercase font-normal text-white hover:text-[#F15B3B] transition-colors"
            >
              SAWAH
            </Link>
            <p className="text-xs text-[#DED8CC]/80 font-normal leading-relaxed max-w-sm">
              Handcrafted A4 picture frames with shatterproof acrylic front protection. Handcrafted and assembled with care in Dhaka to help people give their favourite photos a place in everyday life.
            </p>
            <div className="pt-2 text-[11px] font-mono tracking-wider uppercase text-[#77766C]">
              <span>A4 ONLY · BLACK &amp; WHITE · FROM ৳499</span>
            </div>
          </div>

          {/* Navigation Columns */}
          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8 text-xs">
            <div className="space-y-3">
              <span className="index-label text-[#77766C] block">
                SHOPPING
              </span>
              <ul className="space-y-2 text-[#DED8CC]">
                <li>
                  <Link href="/collections" className="hover:text-white transition-colors">
                    Collections
                  </Link>
                </li>
                <li>
                  <Link href="/shop" className="hover:text-white transition-colors">
                    All Products
                  </Link>
                </li>
                <li>
                  <Link href="/custom-frame" className="hover:text-[#F15B3B] transition-colors">
                    Create a Frame
                  </Link>
                </li>
                {featuredCollections.map((col) => (
                  <li key={col.id}>
                    <Link href={`/collections/${col.slug}`} className="hover:text-white transition-colors">
                      {col.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <span className="index-label text-[#77766C] block">
                ABOUT
              </span>
              <ul className="space-y-2 text-[#DED8CC]">
                <li>
                  <Link href="/about" className="hover:text-white transition-colors">
                    Our Story
                  </Link>
                </li>
                <li>
                  <Link href="/framing-guide" className="hover:text-[#F15B3B] transition-colors">
                    Framing &amp; Print Guide
                  </Link>
                </li>
                <li>
                  <Link href="/delivery" className="hover:text-white transition-colors">
                    Delivery &amp; Care
                  </Link>
                </li>
                <li>
                  <Link href="/faq" className="hover:text-white transition-colors">
                    Questions &amp; FAQ
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <span className="index-label text-[#77766C] block">
                CONTACT &amp; SOCIAL
              </span>
              <ul className="space-y-2 text-[#DED8CC]">
                <li>
                  <Link href="/contact" className="hover:text-white transition-colors">
                    Send a Message
                  </Link>
                </li>
                <li>
                  <a
                    href={SITE_CONFIG.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#F15B3B] transition-colors"
                  >
                    WhatsApp (01643945890)
                  </a>
                </li>
                <li>
                  <a
                    href={SITE_CONFIG.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#F15B3B] transition-colors"
                  >
                    Instagram (@sawah.bd)
                  </a>
                </li>
                <li>
                  <a
                    href={SITE_CONFIG.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#F15B3B] transition-colors"
                  >
                    Facebook Page
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Bar: Clean, honest attribution & theme toggle */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#77766C]">
          <span>&copy; {new Date().getFullYear()} Sawah. Handcrafted in Dhaka, Bangladesh.</span>
          <div className="flex items-center gap-4 text-[11px] font-mono">
            <span>BDT (৳)</span>
            <span>·</span>
            <span>SHATTERPROOF ACRYLIC</span>
            <span>·</span>
            <button
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 text-[#DED8CC] hover:text-white transition-colors cursor-pointer"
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
