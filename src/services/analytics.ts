/**
 * Consent-Gated Google Analytics 4 (GA4) Integration
 *
 * Strictly enforces opt-in consent:
 * - Never injects gtag.js or sets GA4 cookies until explicit Analytics consent is granted.
 * - Immediately disables tracking and cleans up accessible _ga cookies when rejected or withdrawn.
 * - Active only when VITE_GA4_MEASUREMENT_ID is configured AND consent is granted.
 */

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

const GA_SCRIPT_ID = 'sawah-ga4-script';

let isInitialized = false;
let analyticsConsentGranted = false;

function getMeasurementId(): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> })?.env;
  return (metaEnv?.VITE_GA4_MEASUREMENT_ID || '').trim();
}

function clearGaCookies(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  try {
    const cookieEntries = document.cookie ? document.cookie.split(';') : [];
    const host = window.location.hostname;
    const hostParts = host.split('.');
    const domains = [host];
    if (hostParts.length >= 2) {
      domains.push(`.${hostParts.slice(-2).join('.')}`);
    }

    for (const rawEntry of cookieEntries) {
      const name = rawEntry.split('=')[0]?.trim();
      if (!name) continue;
      if (name === '_ga' || name.startsWith('_ga_') || name === '_gid' || name === '_gat') {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
        for (const domain of domains) {
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${domain}; SameSite=Lax`;
        }
      }
    }
  } catch {
    // Ignore cookie access errors in restricted environments
  }
}

export function isAnalyticsEnabled(): boolean {
  return analyticsConsentGranted;
}

export function initAnalytics(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (!analyticsConsentGranted) return;

  const measurementId = getMeasurementId();
  if (!measurementId) return;

  window[`ga-disable-${measurementId}`] = false;

  if (isInitialized) {
    window.gtag?.('consent', 'update', { analytics_storage: 'granted' });
    return;
  }

  try {
    window.dataLayer = window.dataLayer || [];
    function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    }
    window.gtag = gtag;

    gtag('consent', 'default', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'granted',
    });

    if (!document.getElementById(GA_SCRIPT_ID)) {
      const script = document.createElement('script');
      script.id = GA_SCRIPT_ID;
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
      document.head.appendChild(script);
    }

    gtag('js', new Date());
    gtag('config', measurementId, {
      send_page_view: false,
      anonymize_ip: true,
    });

    isInitialized = true;
  } catch (err) {
    console.warn('[Analytics] GA4 failed to initialize:', err);
  }
}

export function disableAnalytics(): void {
  analyticsConsentGranted = false;
  if (typeof window === 'undefined') return;

  const measurementId = getMeasurementId();
  if (measurementId) {
    window[`ga-disable-${measurementId}`] = true;
  }

  if (typeof window.gtag === 'function') {
    try {
      window.gtag('consent', 'update', {
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
        analytics_storage: 'denied',
      });
    } catch {
      // ignore gtag errors
    }
  }

  clearGaCookies();
}

export function syncAnalyticsConsent(granted: boolean): void {
  if (granted) {
    analyticsConsentGranted = true;
    initAnalytics();
    if (typeof window !== 'undefined') {
      trackPageView(window.location.pathname + window.location.search, document.title);
    }
  } else {
    disableAnalytics();
  }
}

export function trackPageView(path: string, title?: string): void {
  if (typeof window === 'undefined') return;
  if (!analyticsConsentGranted) return;

  const measurementId = getMeasurementId();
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

export function __resetAnalyticsStateForTests(): void {
  isInitialized = false;
  analyticsConsentGranted = false;
}
