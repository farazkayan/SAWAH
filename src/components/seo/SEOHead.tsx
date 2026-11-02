import React, { useEffect } from 'react';
import {
  SITE_URL,
  DEFAULT_OG_IMAGE,
  SEO_DEFAULTS,
  getCanonicalUrl,
  getBreadcrumbSchema,
} from '../../data/seo-config';
import { trackPageView } from '../../services/analytics';

export interface SEOHeadProps {
  title: string;
  description: string;
  canonicalPath: string;
  ogType?: 'website' | 'product' | 'article';
  ogImage?: string;
  ogImageAlt?: string;
  noindex?: boolean;
  breadcrumbs?: Array<{ name: string; path: string }>;
  jsonLd?: Record<string, any> | Array<Record<string, any>>;
}

/**
 * Reusable SEO Head component for SAWAH.
 * Dynamically synchronizes document title, standard meta descriptions,
 * canonical links, Open Graph cards, Twitter / X cards, geo tags for Dhaka,
 * and Schema.org JSON-LD structured data on route transitions.
 */
export const SEOHead: React.FC<SEOHeadProps> = ({
  title,
  description,
  canonicalPath,
  ogType = 'website',
  ogImage,
  ogImageAlt,
  noindex = false,
  breadcrumbs,
  jsonLd,
}) => {
  useEffect(() => {
    if (typeof document === 'undefined') return;

    // 1. Synchronize Document Title
    document.title = title;

    // Helper to find or create a meta tag
    const setMeta = (attrKey: 'name' | 'property', attrVal: string, content: string) => {
      let meta = document.querySelector(`meta[${attrKey}="${attrVal}"]`) as HTMLMetaElement | null;
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute(attrKey, attrVal);
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', content);
    };

    // Helper to find or create a link tag
    const setLink = (rel: string, href: string) => {
      let link = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', rel);
        document.head.appendChild(link);
      }
      link.setAttribute('href', href);
    };

    // 2. Standard Search Metadata
    setMeta('name', 'description', description);
    setMeta(
      'name',
      'robots',
      noindex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );

    // 3. Canonical URL
    const canonicalUrl = getCanonicalUrl(canonicalPath);
    setLink('canonical', canonicalUrl);

    // 4. Resolve Image URL
    let resolvedOgImage = ogImage || DEFAULT_OG_IMAGE;
    if (resolvedOgImage && !resolvedOgImage.startsWith('http')) {
      resolvedOgImage = `${SITE_URL}${resolvedOgImage.startsWith('/') ? resolvedOgImage : `/${resolvedOgImage}`}`;
    }

    const imageAlt = ogImageAlt || title;

    // 5. Open Graph Metadata
    setMeta('property', 'og:site_name', SEO_DEFAULTS.brandName);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:url', canonicalUrl);
    setMeta('property', 'og:type', ogType);
    setMeta('property', 'og:image', resolvedOgImage);
    setMeta('property', 'og:image:alt', imageAlt);
    setMeta('property', 'og:locale', SEO_DEFAULTS.locale);

    // 6. Twitter / X Card Metadata
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', resolvedOgImage);
    setMeta('name', 'twitter:image:alt', imageAlt);

    // 7. Local Geographic Targeting for Dhaka, Bangladesh
    setMeta('name', 'geo.region', SEO_DEFAULTS.region);
    setMeta('name', 'geo.placename', SEO_DEFAULTS.placename);
    setMeta(
      'name',
      'geo.position',
      `${SEO_DEFAULTS.geoCoordinates.latitude};${SEO_DEFAULTS.geoCoordinates.longitude}`
    );
    setMeta(
      'name',
      'ICBM',
      `${SEO_DEFAULTS.geoCoordinates.latitude}, ${SEO_DEFAULTS.geoCoordinates.longitude}`
    );

    // 8. Search Engine Verification Meta Tags (if configured)
    const googleVerification = import.meta.env.VITE_GOOGLE_SITE_VERIFICATION;
    if (googleVerification) {
      setMeta('name', 'google-site-verification', googleVerification);
    }

    const bingVerification = import.meta.env.VITE_BING_SITE_VERIFICATION;
    if (bingVerification) {
      setMeta('name', 'msvalidate.01', bingVerification);
    }

    // 9. Structured Data JSON-LD Management
    // Remove previous dynamic JSON-LD scripts to prevent duplicates across route transitions
    const existingDynamicScripts = document.querySelectorAll(
      'script[data-sawah-dynamic-schema="true"]'
    );
    existingDynamicScripts.forEach((s) => s.remove());

    const schemasToInject: any[] = [];

    // Inject Breadcrumbs Schema
    if (breadcrumbs && breadcrumbs.length > 0) {
      schemasToInject.push(getBreadcrumbSchema(breadcrumbs));
    }

    // Inject Page-Specific Schema(s)
    if (jsonLd) {
      if (Array.isArray(jsonLd)) {
        schemasToInject.push(...jsonLd);
      } else {
        schemasToInject.push(jsonLd);
      }
    }

    schemasToInject.forEach((schemaData) => {
      try {
        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.setAttribute('data-sawah-dynamic-schema', 'true');
        script.textContent = JSON.stringify(schemaData);
        document.head.appendChild(script);
      } catch (err) {
        console.warn('[SEOHead] Could not stringify Schema.org JSON-LD:', err);
      }
    });

    // 10. SPA Pageview Analytics
    trackPageView(canonicalPath, title);

    // Cleanup on unmount / next route
    return () => {
      const dynamicScripts = document.querySelectorAll('script[data-sawah-dynamic-schema="true"]');
      dynamicScripts.forEach((s) => s.remove());
    };
  }, [
    title,
    description,
    canonicalPath,
    ogType,
    ogImage,
    ogImageAlt,
    noindex,
    breadcrumbs,
    jsonLd,
  ]);

  return null;
};
