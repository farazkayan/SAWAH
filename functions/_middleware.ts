import {
  EDGE_SITE_URL,
  EdgeEnv,
  escapeHtmlAttr,
  getEdgeAliasRedirect,
  resolveEdgeSeoForRequest,
  shouldBypassEdgeSeo,
} from './_seo-edge';

import { applySecurityHeaders } from './_security-headers';

interface PagesContext {
  request: Request;
  env: EdgeEnv;
  next: () => Promise<Response>;
}

/**
 * Cloudflare Pages Middleware for SAWAH SEO & LCP discoverability:
 * 1. Issues 301 permanent redirects for legacy/singular alias routes (/product/*, /collection/*, /all-products, /products, /guide).
 * 2. Injects route-accurate <title>, <meta description>, <link rel="canonical">, robots, Open Graph,
 *    Twitter Cards, JSON-LD structured data, and LCP image preload into the initial HTML response.
 * 3. Returns genuine HTTP 404 + noindex on nonexistent routes and unpublished/missing product or collection slugs.
 * 4. Completely bypasses static assets, /llms.txt, /.well-known/*, /robots.txt, /sitemap.xml, and /admin-dashboard.
 */
export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, env } = context;

  // Only intercept GET/HEAD navigation requests
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return context.next();
  }

  const url = new URL(request.url);
  if (shouldBypassEdgeSeo(url.pathname)) {
    return context.next();
  }

  // 1. Canonical 301 Redirects for alias routes
  const aliasTarget = getEdgeAliasRedirect(url.pathname);
  if (aliasTarget) {
    const redirectUrl = `${EDGE_SITE_URL}${aliasTarget}${url.search}`;
    return Response.redirect(redirectUrl, 301);
  }

  // Only rewrite HTML responses
  const accept = request.headers.get('accept') || '';
  if (accept && !accept.includes('text/html') && !accept.includes('*/*')) {
    return context.next();
  }

  const originResponse = await context.next();
  const contentType = originResponse.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('text/html')) {
    return originResponse;
  }

  const seo = await resolveEdgeSeoForRequest(url.pathname, url.search, env);

  // Use Cloudflare HTMLRewriter when available at the edge
  const HTMLRewriterCtor = (globalThis as unknown as { HTMLRewriter?: new () => any }).HTMLRewriter;
  if (!HTMLRewriterCtor) {
    const headers = new Headers(originResponse.headers);
    if (seo.cacheControl) headers.set('Cache-Control', seo.cacheControl);
    applySecurityHeaders(headers);
    return new Response(originResponse.body, {
      status: seo.status,
      headers,
    });
  }

  const headInjections: string[] = [];
  if (seo.preloadImageUrl) {
    headInjections.push(
      `<link rel="preload" as="image" href="${escapeHtmlAttr(seo.preloadImageUrl)}" fetchpriority="high" />`
    );
  }
  if (seo.jsonLd) {
    const schemas = Array.isArray(seo.jsonLd) ? seo.jsonLd : [seo.jsonLd];
    for (const schema of schemas) {
      const safeJson = JSON.stringify(schema).replace(/</g, '\\u003c');
      headInjections.push(
        `<script type="application/ld+json" data-edge-seo="true">${safeJson}</script>`
      );
    }
  }

  const rewriter = new HTMLRewriterCtor()
    .on('title', {
      element(el: any) {
        el.setInnerContent(seo.title);
      },
    })
    .on('meta[name="description"]', {
      element(el: any) {
        el.setAttribute('content', seo.description);
      },
    })
    .on('meta[name="robots"]', {
      element(el: any) {
        el.setAttribute('content', seo.robots);
      },
    })
    .on('link[rel="canonical"]', {
      element(el: any) {
        el.setAttribute('href', seo.canonicalUrl);
      },
    })
    .on('meta[property="og:type"]', {
      element(el: any) {
        el.setAttribute('content', seo.ogType);
      },
    })
    .on('meta[property="og:url"]', {
      element(el: any) {
        el.setAttribute('content', seo.canonicalUrl);
      },
    })
    .on('meta[property="og:title"]', {
      element(el: any) {
        el.setAttribute('content', seo.title);
      },
    })
    .on('meta[property="og:description"]', {
      element(el: any) {
        el.setAttribute('content', seo.description);
      },
    })
    .on('meta[property="og:image"]', {
      element(el: any) {
        el.setAttribute('content', seo.ogImage);
      },
    })
    .on('meta[property="og:image:alt"]', {
      element(el: any) {
        el.setAttribute('content', seo.ogImageAlt);
      },
    })
    .on('meta[name="twitter:title"]', {
      element(el: any) {
        el.setAttribute('content', seo.title);
      },
    })
    .on('meta[name="twitter:description"]', {
      element(el: any) {
        el.setAttribute('content', seo.description);
      },
    })
    .on('meta[name="twitter:image"]', {
      element(el: any) {
        el.setAttribute('content', seo.ogImage);
      },
    })
    .on('meta[name="twitter:image:alt"]', {
      element(el: any) {
        el.setAttribute('content', seo.ogImageAlt);
      },
    });

  if (headInjections.length > 0) {
    rewriter.on('head', {
      element(el: any) {
        el.append(headInjections.join('\n'), { html: true });
      },
    });
  }

  const transformed = rewriter.transform(originResponse);
  const headers = new Headers(transformed.headers);
  if (seo.cacheControl) {
    headers.set('Cache-Control', seo.cacheControl);
  }
  headers.set('X-Sawah-Edge-SEO', '1');
  applySecurityHeaders(headers);

  return new Response(transformed.body, {
    status: seo.status,
    headers,
  });
}
