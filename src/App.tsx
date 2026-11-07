/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { RouterProvider, useRouter } from './context/RouterContext';
import { CartProvider } from './context/CartContext';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AnnouncementBar } from './components/layout/AnnouncementBar';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { CartDrawer } from './components/cart/CartDrawer';
import { AuthModal } from './components/auth/AuthModal';

import { HomePage } from './pages/HomePage';
import { ShopPage } from './pages/ShopPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { AccountPage } from './pages/AccountPage';
import { AboutPage } from './pages/AboutPage';
import { DeliveryPage } from './pages/DeliveryPage';
import { FaqPage } from './pages/FaqPage';
import { ContactPage } from './pages/ContactPage';
import { FramingGuidePage } from './pages/FramingGuidePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { CustomFramePage } from './pages/CustomFramePage';
import { CollectionsPage } from './pages/CollectionsPage';
import { CollectionDetailPage } from './pages/CollectionDetailPage';

function RouteSwitch() {
  const { path } = useRouter();
  // Strip trailing slashes, defaulting empty string to root
  const clean = path.replace(/\/+$/, '') || '/';

  // 1. Home
  if (clean === '/' || clean === '') {
    return <HomePage />;
  }

  // 2. Custom Frame Studio
  if (clean === '/custom-frame') {
    return <CustomFramePage />;
  }

  // 3. Collections Landing Page (Curated Experiences)
  if (clean === '/collections' || clean === '/collection') {
    return <CollectionsPage />;
  }

  // 4. Collection Detail Page: /collections/:slug (or /collection/:slug)
  if (clean.startsWith('/collections/') || clean.startsWith('/collection/')) {
    const slug = clean.replace(/^\/collections?\//, '').split('/')[0];
    if (!slug) {
      return <CollectionsPage />;
    }
    return <CollectionDetailPage slug={slug} />;
  }

  // 5. All Products Catalogue (Everything We Sell)
  if (clean === '/shop' || clean === '/all-products' || clean === '/products') {
    return <ShopPage />;
  }

  // 6. Product Detail Page: /products/:slug (or /product/:slug)
  if (clean.startsWith('/products/') || clean.startsWith('/product/')) {
    const slug = clean.replace(/^\/products?\//, '').split('/')[0];
    if (!slug) {
      return <ShopPage />;
    }
    return <ProductDetailPage slug={slug} />;
  }

  // 7. Checkout Page
  if (clean === '/checkout') {
    return <CheckoutPage />;
  }

  // 8. Customer Account / Tracking: /account and /account/orders/:orderId
  if (clean === '/account' || clean.startsWith('/account/')) {
    const orderId = clean.startsWith('/account/orders/')
      ? clean.replace(/^\/account\/orders\//, '').split('/')[0]
      : undefined;
    return <AccountPage initialOrderId={orderId} />;
  }

  // 9. Order Confirmation Page: /order-confirmation/:orderId
  if (clean.startsWith('/order-confirmation/')) {
    const orderId = clean.replace(/^\/order-confirmation\//, '').split('/')[0];
    return <OrderConfirmationPage orderId={orderId} />;
  }

  // 10. About Page
  if (clean === '/about') {
    return <AboutPage />;
  }

  // 11. Delivery & Care Page
  if (clean === '/delivery') {
    return <DeliveryPage />;
  }

  // 11b. Framing & Print Preparation Guide
  if (clean === '/framing-guide' || clean === '/guide') {
    return <FramingGuidePage />;
  }

  // 12. FAQ Page
  if (clean === '/faq') {
    return <FaqPage />;
  }

  // 13. Contact Page
  if (clean === '/contact') {
    return <ContactPage />;
  }

  // 14. Admin Dashboard Gateway (/admin, /admin-dashboard, /dashboard)
  if (clean === '/admin' || clean === '/admin-dashboard' || clean === '/dashboard') {
    if (typeof window !== 'undefined') {
      window.location.href = '/admin-dashboard/';
    }
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center">
        <p className="text-sm font-mono text-[#77766C] mb-4">Redirecting to Sawah Admin Dashboard...</p>
        <a
          href="/admin-dashboard/"
          className="px-4 py-2 bg-[#1F211D] text-[#F4F0E8] rounded text-xs font-mono uppercase tracking-wider hover:bg-[#F15B3B] transition-colors"
        >
          Open Admin Dashboard
        </a>
      </div>
    );
  }

  // 15. Fallback 404
  return <NotFoundPage />;
}

export default function App() {
  return (
    <ThemeProvider>
      <RouterProvider>
        <AuthProvider>
          <CartProvider>
            <div className="min-h-screen flex flex-col bg-[#F4F0E8] text-[#1F211D] selection:bg-[#F15B3B]/15 selection:text-[#1F211D] transition-colors duration-200">
              {/* Top Announcement Bar */}
              <AnnouncementBar />

              {/* Sticky Navigation Header with Shop Mega-Menu */}
              <Header />

              {/* Main Route Content */}
              <main className="flex-1">
                <RouteSwitch />
              </main>

              {/* Shared Cart Drawer Modal */}
              <CartDrawer />

              {/* Customer Authentication Modal */}
              <AuthModal />

              {/* Editorial Footer */}
              <Footer />
            </div>
          </CartProvider>
        </AuthProvider>
      </RouterProvider>
    </ThemeProvider>
  );
}
