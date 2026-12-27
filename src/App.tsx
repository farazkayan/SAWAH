/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useEffect } from 'react';
import { LazyMotion, domAnimation } from 'motion/react';
import { RouterProvider, useRouter } from './context/RouterContext';
import { getAliasRedirectTarget } from './utils/seo-content';
import { CartProvider, useCart } from './context/CartContext';
import { AuthProvider, useCustomerAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { CookieConsentProvider } from './context/CookieConsentContext';
import { AnnouncementBar } from './components/layout/AnnouncementBar';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { CookieConsentManager } from './components/privacy/CookieConsentManager';
import { trackPageView } from './services/analytics';

import { HomePage } from './pages/HomePage';

const CartDrawer = React.lazy(() =>
  import('./components/cart/CartDrawer').then((m) => ({ default: m.CartDrawer }))
);
const AuthModal = React.lazy(() =>
  import('./components/auth/AuthModal').then((m) => ({ default: m.AuthModal }))
);

const ShopPage = React.lazy(() =>
  import('./pages/ShopPage').then((m) => ({ default: m.ShopPage }))
);
const ProductDetailPage = React.lazy(() =>
  import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const CheckoutPage = React.lazy(() =>
  import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const OrderConfirmationPage = React.lazy(() =>
  import('./pages/OrderConfirmationPage').then((m) => ({ default: m.OrderConfirmationPage }))
);
const AccountPage = React.lazy(() =>
  import('./pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const AboutPage = React.lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const DeliveryPage = React.lazy(() =>
  import('./pages/DeliveryPage').then((m) => ({ default: m.DeliveryPage }))
);
const FaqPage = React.lazy(() =>
  import('./pages/FaqPage').then((m) => ({ default: m.FaqPage }))
);
const ContactPage = React.lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const FramingGuidePage = React.lazy(() =>
  import('./pages/FramingGuidePage').then((m) => ({ default: m.FramingGuidePage }))
);
const NotFoundPage = React.lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);
const CustomFramePage = React.lazy(() =>
  import('./pages/CustomFramePage').then((m) => ({ default: m.CustomFramePage }))
);
const CollectionsPage = React.lazy(() =>
  import('./pages/CollectionsPage').then((m) => ({ default: m.CollectionsPage }))
);
const CollectionDetailPage = React.lazy(() =>
  import('./pages/CollectionDetailPage').then((m) => ({ default: m.CollectionDetailPage }))
);
const GuidesHubPage = React.lazy(() =>
  import('./pages/GuidesHubPage').then((m) => ({ default: m.GuidesHubPage }))
);
const EditorialGuidePage = React.lazy(() =>
  import('./pages/EditorialGuidePage').then((m) => ({ default: m.EditorialGuidePage }))
);
const PrivacyPolicyPage = React.lazy(() =>
  import('./pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsConditionsPage = React.lazy(() =>
  import('./pages/TermsConditionsPage').then((m) => ({ default: m.TermsConditionsPage }))
);
const ShippingReturnsPage = React.lazy(() =>
  import('./pages/ShippingReturnsPage').then((m) => ({ default: m.ShippingReturnsPage }))
);
const CookiePolicyPage = React.lazy(() =>
  import('./pages/CookiePolicyPage').then((m) => ({ default: m.CookiePolicyPage }))
);

class RouteErrorBoundary extends React.Component<
  { children: React.ReactNode; resetKey: string },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; resetKey: string }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center px-6 py-16 text-center">
          <p className="text-xs font-mono tracking-[0.18em] uppercase text-[#6B695E] mb-3">
            SAWAH STUDIO
          </p>
          <h1 className="font-serif text-3xl text-[#1F211D] font-normal mb-3">
            We couldn’t open this view right now.
          </h1>
          <p className="text-sm text-[#6B695E] max-w-md mb-6">
            Please refresh the page to reload the latest studio catalogue.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-3 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white transition-colors cursor-pointer"
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function RouteFallback() {
  return (
    <div className="min-h-[55vh] flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="w-8 h-[1px] bg-[#DED8CC] mb-4 animate-pulse" />
      <p className="text-[11px] font-mono tracking-[0.2em] uppercase text-[#6B695E]">
        Loading Studio View…
      </p>
    </div>
  );
}

function RouteSwitch() {
  const { path, queryString, navigate } = useRouter();
  // Strip trailing slashes, defaulting empty string to root
  const clean = path.replace(/\/+$/, '') || '/';

  // Normalize legacy/singular alias routes to their canonical URL path
  useEffect(() => {
    const canonicalTarget = getAliasRedirectTarget(clean);
    if (canonicalTarget && canonicalTarget !== clean) {
      navigate(`${canonicalTarget}${queryString}`, {
        replace: true,
        preserveScroll: true,
      });
    }
  }, [clean, queryString, navigate]);

  // Consent-gated SPA page view tracking (no-op unless analytics consent is granted)
  useEffect(() => {
    trackPageView(`${clean}${queryString}`);
  }, [clean, queryString]);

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

  // 11c. Editorial Framing Guides Hub & Articles
  if (clean === '/guides') {
    return <GuidesHubPage />;
  }
  if (clean.startsWith('/guides/')) {
    const slug = clean.replace(/^\/guides\//, '').split('/')[0];
    if (!slug) {
      return <GuidesHubPage />;
    }
    return <EditorialGuidePage slug={slug} />;
  }

  // 12. FAQ Page
  if (clean === '/faq') {
    return <FaqPage />;
  }

  // 13. Contact Page
  if (clean === '/contact') {
    return <ContactPage />;
  }

  // 13b. Legal & Privacy Policy Pages (Bilingual EN / বাংলা)
  if (clean === '/privacy-policy') {
    return <PrivacyPolicyPage />;
  }
  if (clean === '/terms-and-conditions') {
    return <TermsConditionsPage />;
  }
  if (clean === '/shipping-and-returns') {
    return <ShippingReturnsPage />;
  }
  if (clean === '/cookie-policy') {
    return <CookiePolicyPage />;
  }

  // 14. Admin Dashboard Gateway (/admin, /admin-dashboard, /dashboard)
  if (clean === '/admin' || clean === '/admin-dashboard' || clean === '/dashboard') {
    if (typeof window !== 'undefined') {
      window.location.href = '/admin-dashboard/';
    }
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center">
        <p className="text-sm font-mono text-[#6B695E] mb-4">Redirecting to Sawah Admin Dashboard...</p>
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

/** Keyed by path so an error on one page clears as soon as the visitor opens another. */
function RoutedContent() {
  const { path } = useRouter();
  return (
    <RouteErrorBoundary resetKey={path}>
      <Suspense fallback={<RouteFallback />}>
        <RouteSwitch />
      </Suspense>
    </RouteErrorBoundary>
  );
}

function LazyCartDrawerSlot() {
  const { isCartOpen } = useCart();
  if (!isCartOpen) return null;
  return (
    <Suspense fallback={null}>
      <CartDrawer />
    </Suspense>
  );
}

function LazyAuthModalSlot() {
  const { isAuthModalOpen } = useCustomerAuth();
  if (!isAuthModalOpen) return null;
  return (
    <Suspense fallback={null}>
      <AuthModal />
    </Suspense>
  );
}

export default function App() {
  return (
    <LazyMotion features={domAnimation}>
      <ThemeProvider>
        <RouterProvider>
          <CookieConsentProvider>
            <AuthProvider>
              <CartProvider>
                <div className="min-h-screen flex flex-col bg-[#F4F0E8] text-[#1F211D] selection:bg-[#F15B3B]/15 selection:text-[#1F211D] transition-colors duration-200">
                  {/* Top Announcement Bar */}
                  <a href="#main-content" className="skip-link">Skip to content</a>
                  <AnnouncementBar />

                  {/* Sticky Navigation Header with Shop Mega-Menu */}
                  <Header />

                  {/* Main Route Content */}
                  <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-hidden">
                    <RoutedContent />
                  </main>

                  {/* Shared Cart Drawer Modal (loaded on demand) */}
                  <LazyCartDrawerSlot />

                  {/* Customer Authentication Modal (loaded on demand) */}
                  <LazyAuthModalSlot />

                  {/* Consent-Gated Cookie Banner & Preferences Modal */}
                  <CookieConsentManager />

                  {/* Editorial Footer */}
                  <Footer />
                </div>
              </CartProvider>
            </AuthProvider>
          </CookieConsentProvider>
        </RouterProvider>
      </ThemeProvider>
    </LazyMotion>
  );
}
