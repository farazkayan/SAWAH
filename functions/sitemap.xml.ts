import {
  DEFAULT_MEDIA_WORKER_URL,
  EdgeEnv,
  buildSitemapXml,
  fetchPublishedCatalogForEdge,
} from './_seo-edge';

interface PagesContext {
  request: Request;
  env: EdgeEnv;
  next: () => Promise<Response>;
}

/**
 * Dynamic Cloudflare Pages Function for /sitemap.xml.
 * Queries published collections and products from Supabase so newly published editions
 * automatically appear in /sitemap.xml. Falls back cleanly to static public/sitemap.xml
 * whenever Supabase credentials are unavailable or temporarily unreachable.
 */
export async function onRequestGet(context: PagesContext): Promise<Response> {
  const { env } = context;
  const catalog = await fetchPublishedCatalogForEdge(env);

  if (!catalog || (catalog.products.length === 0 && catalog.collections.length === 0)) {
    return context.next();
  }

  const xml = buildSitemapXml(
    catalog.collections,
    catalog.products,
    env.VITE_MEDIA_WORKER_URL || DEFAULT_MEDIA_WORKER_URL
  );

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      'X-Sawah-Sitemap': 'dynamic',
    },
  });
}
