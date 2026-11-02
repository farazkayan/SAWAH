/**
 * Lightweight Google Analytics 4 (GA4) integration
 * Zero-dependency script injector with automatic SPA pageview tracking.
 * Active only when VITE_GA4_MEASUREMENT_ID is provided.
 */

declare global {
  interface Window {
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
  }
}

let isInitialized = false;

export function initAnalytics() {
  if (typeof window === 'undefined') return;

  const measurementId = import.meta.env.VITE_GA4_MEASUREMENT_ID;
  if (!measurementId || isInitialized) return;

  try {
    // Inject gtag.js script
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    document.head.appendChild(script);

    // Initialize dataLayer
    window.dataLayer = window.dataLayer || [];
    function gtag(...args: any[]) {
      window.dataLayer?.push(args);
    }
    window.gtag = gtag;

    gtag('js', new Date());
    gtag('config', measurementId, {
      send_page_view: false, // We manually send page views on router transitions
    });

    isInitialized = true;
  } catch (err) {
    console.warn('[Analytics] GA4 failed to initialize:', err);
  }
}

export function trackPageView(path: string, title?: string) {
  if (typeof window === 'undefined') return;

  const measurementId = import.meta.env.VITE_GA4_MEASUREMENT_ID;
  if (!measurementId || !window.gtag) return;

  try {
    window.gtag('event', 'page_view', {
      page_path: path,
      page_title: title || document.title,
      page_location: window.location.href,
    });
  } catch (err) {
    console.warn('[Analytics] Failed to track page view:', err);
  }
}
