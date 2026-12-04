import React, { useEffect } from 'react';
import {
  SITE_URL,
  DEFAULT_OG_IMAGE,
  BreadcrumbItem,
  getBreadcrumbSchema,
} from '../../data/seo-config';
import { normalizeCanonicalPath, resolveAbsoluteSeoImageUrl } from '../../utils/seo-content';

export interface SEOHeadProps {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: 'website' | 'product' | 'article';
  ogImage?: string;
  ogImageAlt?: string;
  noindex?: boolean;
  breadcrumbs?: BreadcrumbItem[];
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

function upsertMeta(attrName: 'name' | 'property', attrValue: string, content: string) {
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export const SEOHead: React.FC<SEOHeadProps> = ({
  title,
  description,
  canonicalPath,
  ogType = 'website',
  ogImage = DEFAULT_OG_IMAGE,
  ogImageAlt,
  noindex = false,
  breadcrumbs,
  jsonLd,
}) => {
  // Serialize complex props for stable dependency comparison
  const breadcrumbsKey = breadcrumbs ? JSON.stringify(breadcrumbs) : '';
  const jsonLdKey = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    // 1. Document Title
    document.title = title;

    // 2. Canonical URL (strictly normalized to https://sawah.farazkh.dev)
    const rawPath =
      canonicalPath !== undefined ? canonicalPath : window.location.pathname || '/';
    const normalizedPath = normalizeCanonicalPath(rawPath);
    const canonicalUrl = `${SITE_URL}${normalizedPath === '/' ? '/' : normalizedPath}`;
    upsertLink('canonical', canonicalUrl);

    // 3. Primary Meta Description & Robots
    upsertMeta('name', 'description', description);
    upsertMeta(
      'name',
      'robots',
      noindex
        ? 'noindex, follow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );

    // 4. Open Graph Metadata (defensively resolves B2/Worker & relative paths)
    const resolvedOgImage = resolveAbsoluteSeoImageUrl(ogImage, DEFAULT_OG_IMAGE);
    const resolvedImageAlt = ogImageAlt?.trim() || title;

    upsertMeta('property', 'og:site_name', 'SAWAH');
    upsertMeta('property', 'og:locale', 'en_BD');
    upsertMeta('property', 'og:type', ogType);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', resolvedOgImage);
    upsertMeta('property', 'og:image:alt', resolvedImageAlt);

    // 5. Twitter Card Metadata
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', resolvedOgImage);
    upsertMeta('name', 'twitter:image:alt', resolvedImageAlt);

    // 6. Dynamic Route-Specific JSON-LD Injection (also deduping edge-injected route JSON-LD)
    const existingScripts = document.head.querySelectorAll(
      'script[data-sawah-seo-ld="true"], script[data-edge-seo="true"]'
    );
    existingScripts.forEach((script) => script.remove());

    const schemasToInject: Record<string, unknown>[] = [];

    if (breadcrumbs && breadcrumbs.length > 0) {
      schemasToInject.push(getBreadcrumbSchema(breadcrumbs));
    }

    if (jsonLd) {
      if (Array.isArray(jsonLd)) {
        schemasToInject.push(...jsonLd);
      } else {
        schemasToInject.push(jsonLd);
      }
    }

    schemasToInject.forEach((schemaObj) => {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-sawah-seo-ld', 'true');
      script.textContent = JSON.stringify(schemaObj);
      document.head.appendChild(script);
    });

    return () => {
      const injected = document.head.querySelectorAll('script[data-sawah-seo-ld="true"]');
      injected.forEach((script) => script.remove());
    };
  }, [title, description, canonicalPath, ogType, ogImage, ogImageAlt, noindex, breadcrumbsKey, jsonLdKey]);

  return null;
};
