export const EDGE_SITE_URL = 'https://sawah.farazkh.dev';
export const DEFAULT_SUPABASE_URL = 'https://iwfcwwzbijwanxyucwru.supabase.co';
export const DEFAULT_MEDIA_WORKER_URL =
  'https://sawah-media.farazkayanhaque-official.workers.dev';
export const DEFAULT_OG_IMAGE_URL = `${EDGE_SITE_URL}/images/products/a4-black-portrait.webp`;
export const DEFAULT_ROBOTS =
  'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

export interface EdgeEnv {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  VITE_MEDIA_WORKER_URL?: string;
}

export interface EdgeSeoPayload {
  status: number;
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  ogType: 'website' | 'product' | 'article';
  ogImage: string;
  ogImageAlt: string;
  preloadImageUrl?: string;
  jsonLd?: object | object[];
  cacheControl?: string;
}

export interface EdgeProductImageRow {
  id?: string;
  storage_key?: string | null;
  is_primary?: boolean | null;
  display_order?: number | null;
  sort_order?: number | null;
  created_at?: string | null;
}

export interface EdgeCollectionProductRow {
  collection_id?: string | null;
  product_id?: string | null;
  sort_order?: number | null;
}

export interface EdgeProductRow {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  base_price?: number | null;
  price?: number | null;
  image_path?: string | null;
  image_url?: string | null;
  detail_images?: string[] | null;
  product_images?: EdgeProductImageRow[] | null;
  collection_products?: EdgeCollectionProductRow[] | null;
  finish?: string | null;
  frame_tone?: string | null;
  orientation?: string | null;
  dimensions?: string | null;
  stock_status?: string | null;
  collection_id?: string | null;
  featured?: boolean | null;
  sort_order?: number | null;
  updated_at?: string | null;
  status?: string | null;
}

export interface EdgeCollectionRow {
  id: string;
  slug: string;
  title: string;
  tagline?: string | null;
  description?: string | null;
  lead_story?: string | null;
  story?: string | null;
  cover_image_key?: string | null;
  image_path?: string | null;
  product_ids?: string[] | null;
  collection_products?: EdgeCollectionProductRow[] | null;
  sort_order?: number | null;
  updated_at?: string | null;
  status?: string | null;
}

export interface SitemapUrlEntry {
  loc: string;
  lastmod?: string;
  changefreq?: 'daily' | 'weekly' | 'monthly';
  priority?: string;
  images?: Array<{ loc: string; title: string; caption?: string }>;
}

interface StaticRouteMeta {
  path: string;
  title: string;
  description: string;
  ogType: 'website' | 'article';
  ogImage: string;
  ogImageAlt: string;
  priority: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  lastmod: string;
  jsonLd?: object | object[];
}

const STATIC_ROUTE_TABLE: Record<string, StaticRouteMeta> = {
  '/': {
    path: '/',
    title: 'SAWAH — Custom Photo Frames & A4 Framed Wall Art in Dhaka',
    description:
      'Handcrafted custom A4 photo frames and curated framed wall art in Dhaka, Bangladesh. Matte black & studio white finishes, shatterproof 2mm acrylic, and free glossy printing from ৳499.',
    ogType: 'website',
    ogImage: `${EDGE_SITE_URL}/images/products/a4-black-portrait.webp`,
    ogImageAlt: 'SAWAH handcrafted matte black A4 photo frame in Dhaka, Bangladesh',
    priority: '1.0',
    changefreq: 'weekly',
    lastmod: '2026-12-03',
  },
  '/custom-frame': {
    path: '/custom-frame',
    title: 'Custom Photo Frame Online in Dhaka · Upload & Print A4 | SAWAH',
    description:
      'Upload your photo and preview live inside handcrafted Matte Black or Studio White A4 frames. Free glossy photo printing, shatterproof acrylic, ৳499 with Dhaka delivery.',
    ogType: 'website',
    ogImage: `${EDGE_SITE_URL}/images/editorial/custom-studio-900.webp`,
    ogImageAlt: 'SAWAH Custom A4 Photo Frame Studio in Dhaka with live photo upload and preview',
    priority: '0.9',
    changefreq: 'weekly',
    lastmod: '2026-12-03',
  },
  '/shop': {
    path: '/shop',
    title: 'Shop All A4 Photo Frames & Framed Wall Art in Dhaka | SAWAH',
    description:
      'Browse all handcrafted A4 framed art prints and custom picture frames in Dhaka. Matte black & studio white finishes with shatterproof acrylic from ৳499.',
    ogType: 'website',
    ogImage: `${EDGE_SITE_URL}/images/products/a4-black-portrait.webp`,
    ogImageAlt: 'SAWAH complete A4 framed wall art and photo frame catalogue in Dhaka',
    priority: '0.9',
    changefreq: 'daily',
    lastmod: '2026-12-03',
  },
  '/collections': {
    path: '/collections',
    title: 'Curated A4 Frame Collections · Gallery Wall Sets | SAWAH Dhaka',
    description:
      'Explore coordinated handcrafted A4 picture frame collections for gallery walls in Dhaka. Order individual frames from ৳499 or curated sets with shatterproof acrylic.',
    ogType: 'website',
    ogImage: `${EDGE_SITE_URL}/images/editorial/gallery-interior-1200.webp`,
    ogImageAlt: 'Curated handcrafted SAWAH A4 picture frame collections arranged on a gallery wall',
    priority: '0.9',
    changefreq: 'weekly',
    lastmod: '2026-12-03',
  },
  '/framing-guide': {
    path: '/framing-guide',
    title: 'How to Choose, Print & Hang A4 Photo Frames in Dhaka | SAWAH Framing Guide',
    description:
      'A practical guide to contemporary A4 picture framing in Dhaka: exact ISO dimensions, photo print resolution guidance, shatterproof acrylic protection, and wall hanging guidelines.',
    ogType: 'article',
    ogImage: `${EDGE_SITE_URL}/images/editorial/atelier-craft-1200.webp`,
    ogImageAlt: 'Handcrafted SAWAH A4 picture frame studio guide in Dhaka',
    priority: '0.8',
    changefreq: 'monthly',
    lastmod: '2026-12-03',
  },
  '/guides': {
    path: '/guides',
    title: 'Photo Framing & Wall Decor Guides for Dhaka | SAWAH',
    description:
      'Practical guides from SAWAH Dhaka on personalized photo frame gifts, A4 gallery wall layouts, print resolution DPI, and shatterproof acrylic frame care.',
    ogType: 'website',
    ogImage: `${EDGE_SITE_URL}/images/editorial/gallery-interior-1200.webp`,
    ogImageAlt: 'Minimalist gallery wall with handcrafted SAWAH A4 picture frames',
    priority: '0.8',
    changefreq: 'monthly',
    lastmod: '2026-12-03',
  },
  '/guides/photo-frame-gift-ideas-dhaka': {
    path: '/guides/photo-frame-gift-ideas-dhaka',
    title: 'Personalized Photo Frame Gift Ideas in Dhaka | SAWAH',
    description:
      'Practical ideas for gifting custom A4 photo frames in Dhaka for birthdays, anniversaries, and graduations—covering photo selection, frame finishes, and delivery timing.',
    ogType: 'article',
    ogImage: `${EDGE_SITE_URL}/images/editorial/custom-studio-900.webp`,
    ogImageAlt: 'Handcrafted SAWAH custom A4 photo frame prepared as a personalized gift in Dhaka',
    priority: '0.7',
    changefreq: 'monthly',
    lastmod: '2026-12-03',
  },
  '/guides/how-to-build-a-gallery-wall': {
    path: '/guides/how-to-build-a-gallery-wall',
    title: 'How to Plan & Hang an A4 Gallery Wall at Home | SAWAH Dhaka',
    description:
      'Step-by-step A4 gallery wall layouts for bedrooms, desks, and living rooms in Dhaka—covering 2-frame pairs, 3-frame triptychs, 4-frame grids, and exact spacing.',
    ogType: 'article',
    ogImage: `${EDGE_SITE_URL}/images/editorial/gallery-interior-1200.webp`,
    ogImageAlt: 'Minimalist gallery wall with aligned handcrafted SAWAH A4 picture frames',
    priority: '0.7',
    changefreq: 'monthly',
    lastmod: '2026-12-03',
  },
  '/guides/acrylic-vs-glass-picture-frames': {
    path: '/guides/acrylic-vs-glass-picture-frames',
    title: 'Shatterproof Acrylic vs Glass Picture Frames | SAWAH Dhaka',
    description:
      'An honest comparison of 2mm shatterproof acrylic vs float glass picture frames for Dhaka homes—covering optical clarity, safe courier delivery, weight, and cleaning care.',
    ogType: 'article',
    ogImage: `${EDGE_SITE_URL}/images/editorial/care-guide-960.webp`,
    ogImageAlt: 'Close-up of SAWAH handcrafted A4 picture frame with clear 2mm shatterproof acrylic',
    priority: '0.7',
    changefreq: 'monthly',
    lastmod: '2026-12-03',
  },
  '/delivery': {
    path: '/delivery',
    title: 'Delivery, Payment & Replacement Standards · Dhaka | SAWAH',
    description:
      'Flat ৳70 delivery across Dhaka in 3–5 days with Cash on Delivery, shock-absorbing protective packaging, and our 3-day replacement guarantee.',
    ogType: 'website',
    ogImage: `${EDGE_SITE_URL}/images/products/a4-black-portrait.webp`,
    ogImageAlt: 'SAWAH handcrafted A4 picture frame packaged for safe Dhaka delivery',
    priority: '0.7',
    changefreq: 'monthly',
    lastmod: '2026-12-03',
  },
  '/faq': {
    path: '/faq',
    title: 'Frequently Asked Questions · Photo Framing in Dhaka | SAWAH',
    description:
      'Answers on SAWAH A4 frame dimensions, Matte Black and Studio White finishes, custom photo printing, bundle pricing, Cash on Delivery across Dhaka, and frame care.',
    ogType: 'website',
    ogImage: `${EDGE_SITE_URL}/images/products/a4-black-portrait.webp`,
    ogImageAlt: 'SAWAH Dhaka picture framing FAQ and customer support',
    priority: '0.7',
    changefreq: 'monthly',
    lastmod: '2026-12-03',
  },
  '/about': {
    path: '/about',
    title: 'Our Story & Craft · Handcrafted Picture Frames in Dhaka | SAWAH',
    description:
      'Meet SAWAH, a founder-led online picture framing studio in Dhaka crafting minimalist A4 frames with shatterproof 2mm acrylic and glossy photo printing.',
    ogType: 'website',
    ogImage: `${EDGE_SITE_URL}/images/editorial/atelier-craft-1200.webp`,
    ogImageAlt: 'SAWAH Dhaka handcrafted A4 picture framing workshop and story',
    priority: '0.6',
    changefreq: 'monthly',
    lastmod: '2026-12-03',
  },
  '/contact': {
    path: '/contact',
    title: 'Contact SAWAH · WhatsApp, Email & Custom Orders in Dhaka',
    description:
      'Contact SAWAH directly via WhatsApp (01643945890), email, Instagram (@sawah.bd), or our message form for custom photo framing and Dhaka order support.',
    ogType: 'website',
    ogImage: `${EDGE_SITE_URL}/images/products/a4-black-portrait.webp`,
    ogImageAlt: 'Contact SAWAH online custom photo frame studio in Dhaka',
    priority: '0.6',
    changefreq: 'monthly',
    lastmod: '2026-12-03',
  },
  '/privacy-policy': {
    path: '/privacy-policy',
    title: 'Privacy Policy | SAWAH Dhaka',
    description:
      'How SAWAH collects, uses, protects, and deletes customer information and personal photographs uploaded for custom A4 photo frames in Dhaka, Bangladesh.',
    ogType: 'website',
    ogImage: `${EDGE_SITE_URL}/images/products/a4-black-portrait.webp`,
    ogImageAlt: 'SAWAH Dhaka Privacy Policy and Customer Photograph Protection',
    priority: '0.5',
    changefreq: 'monthly',
    lastmod: '2026-12-11',
  },
  '/terms-and-conditions': {
    path: '/terms-and-conditions',
    title: 'Terms & Conditions | SAWAH Dhaka',
    description:
      'Terms and conditions governing custom A4 photo frames, curated framed prints, uploaded photograph rights, pricing, Cash on Delivery, and dispute resolution at SAWAH Dhaka.',
    ogType: 'website',
    ogImage: `${EDGE_SITE_URL}/images/products/a4-black-portrait.webp`,
    ogImageAlt: 'SAWAH Dhaka Terms and Conditions',
    priority: '0.5',
    changefreq: 'monthly',
    lastmod: '2026-12-11',
  },
  '/shipping-and-returns': {
    path: '/shipping-and-returns',
    title: 'Shipping, Returns & Replacement Policy | SAWAH Dhaka',
    description:
      'Dhaka delivery rates (৳70 standard, free on orders ৳5,000+), 3–5 calendar day timeline, Cash on Delivery, and SAWAH’s 3-day full replacement guarantee.',
    ogType: 'website',
    ogImage: `${EDGE_SITE_URL}/images/products/a4-black-portrait.webp`,
    ogImageAlt: 'SAWAH Dhaka Shipping, Returns and 3-Day Replacement Policy',
    priority: '0.6',
    changefreq: 'monthly',
    lastmod: '2026-12-11',
  },
  '/cookie-policy': {
    path: '/cookie-policy',
    title: 'Cookie & Browser Storage Policy | SAWAH Dhaka',
    description:
      'Transparent inventory of the exact cookies and browser storage used by SAWAH, including strictly necessary site functionality and consent-gated Google Analytics 4.',
    ogType: 'website',
    ogImage: `${EDGE_SITE_URL}/images/products/a4-black-portrait.webp`,
    ogImageAlt: 'SAWAH Cookie and Browser Storage Policy',
    priority: '0.5',
    changefreq: 'monthly',
    lastmod: '2026-12-11',
  },
};

export function normalizeEdgePath(rawPath: string): string {
  if (!rawPath) return '/';
  const withoutQuery = rawPath.split('?')[0].split('#')[0].trim();
  if (!withoutQuery || withoutQuery === '/') return '/';
  const collapsed = withoutQuery.replace(/\/{2,}/g, '/');
  const withLeading = collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
  return withLeading.length > 1 ? withLeading.replace(/\/+$/, '') : '/';
}

/**
 * Returns a canonical redirect pathname if the incoming path is a legacy alias,
 * or null if no redirect should happen.
 */
export function getEdgeAliasRedirect(rawPath: string): string | null {
  const clean = normalizeEdgePath(rawPath);
  if (clean === '/all-products' || clean === '/products' || clean === '/product') {
    return '/shop';
  }
  if (clean === '/collection') {
    return '/collections';
  }
  if (clean === '/guide') {
    return '/framing-guide';
  }
  if (clean.startsWith('/product/')) {
    const slug = clean.slice('/product/'.length).split('/')[0]?.trim();
    return slug ? `/products/${slug}` : '/shop';
  }
  if (clean.startsWith('/collection/')) {
    const slug = clean.slice('/collection/'.length).split('/')[0]?.trim();
    return slug ? `/collections/${slug}` : '/collections';
  }
  return null;
}

/**
 * Returns true if the request path is a static file, discovery resource, or admin path
 * that should bypass HTML SEO middleware completely.
 */
export function shouldBypassEdgeSeo(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  if (
    lower === '/llms.txt' ||
    lower === '/robots.txt' ||
    lower === '/sitemap.xml' ||
    lower === '/site.webmanifest' ||
    lower.startsWith('/.well-known/') ||
    lower.startsWith('/assets/') ||
    lower.startsWith('/images/') ||
    lower.startsWith('/admin-dashboard') ||
    lower.startsWith('/api/')
  ) {
    return true;
  }
  return /\.(?:js|mjs|css|png|jpg|jpeg|webp|avif|svg|ico|woff2?|ttf|json|xml|txt|map|pdf)$/i.test(
    lower
  );
}

export function isPrivateNoindexRoute(rawPath: string): boolean {
  const clean = normalizeEdgePath(rawPath);
  return (
    clean === '/checkout' ||
    clean === '/account' ||
    clean.startsWith('/account/') ||
    clean.startsWith('/order-confirmation/') ||
    clean === '/admin' ||
    clean === '/dashboard'
  );
}

export function resolveEdgeImageUrl(
  imagePath?: string | null,
  mediaWorkerBase: string = DEFAULT_MEDIA_WORKER_URL
): string {
  if (!imagePath || typeof imagePath !== 'string') return DEFAULT_OG_IMAGE_URL;
  const trimmed = imagePath.trim();
  if (!trimmed || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    return DEFAULT_OG_IMAGE_URL;
  }
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/images/') || trimmed.startsWith('/assets/') || trimmed.startsWith('/favicon')) {
    return `${EDGE_SITE_URL}${trimmed}`;
  }
  const cleanBase = mediaWorkerBase.replace(/\/+$/, '');
  const cleanKey = trimmed.replace(/^\/+/, '');
  return `${cleanBase}/${cleanKey}`;
}

export function truncateEdgeText(text: string, maxLength: number): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) return normalized;
  const sliced = normalized.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > maxLength * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[.,;:\-–—]+$/, '')}…`;
}

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function safeIsoDate(raw?: string | null, fallback = '2026-12-03'): string {
  if (!raw) return fallback;
  const match = String(raw).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : fallback;
}

export function buildNotFoundSeoPayload(rawPath: string): EdgeSeoPayload {
  const clean = normalizeEdgePath(rawPath);
  return {
    status: 404,
    title: 'Page Not Found | SAWAH Dhaka',
    description:
      'The page you requested could not be found on SAWAH. Browse our handcrafted A4 photo frames or create a custom frame in Dhaka.',
    canonicalUrl: `${EDGE_SITE_URL}${clean}`,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE_URL,
    ogImageAlt: 'SAWAH handcrafted A4 photo frames in Dhaka',
    cacheControl: 'public, max-age=60',
  };
}

export function extractProductImages(
  product: EdgeProductRow,
  mediaWorkerBase: string = DEFAULT_MEDIA_WORKER_URL
): { primary: string; all: string[] } {
  const rawJoined = Array.isArray(product.product_images) ? product.product_images : [];
  if (rawJoined.length > 0) {
    const sorted = [...rawJoined].sort((a, b) => {
      const orderA = a.display_order ?? a.sort_order ?? 0;
      const orderB = b.display_order ?? b.sort_order ?? 0;
      if (orderA !== orderB) return orderA - orderB;
      return (
        new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
      );
    });
    const primaryRow = rawJoined.find((img) => img.is_primary) || sorted[0];
    const primary = resolveEdgeImageUrl(primaryRow?.storage_key, mediaWorkerBase);
    const all = Array.from(
      new Set(
        [primaryRow, ...sorted]
          .filter((img): img is EdgeProductImageRow => Boolean(img?.storage_key))
          .map((img) => resolveEdgeImageUrl(img.storage_key, mediaWorkerBase))
      )
    );
    return { primary, all: all.length > 0 ? all : [primary] };
  }

  const primary = resolveEdgeImageUrl(
    product.image_path || product.image_url,
    mediaWorkerBase
  );
  const all = Array.from(
    new Set([
      primary,
      ...(Array.isArray(product.detail_images)
        ? product.detail_images
            .filter((img): img is string => typeof img === 'string' && img.trim().length > 0)
            .map((img) => resolveEdgeImageUrl(img, mediaWorkerBase))
        : []),
    ])
  );
  return { primary, all };
}

export function buildProductEdgeSeoPayload(
  product: EdgeProductRow,
  parentCollection?: EdgeCollectionRow | null,
  mediaWorkerBase: string = DEFAULT_MEDIA_WORKER_URL
): EdgeSeoPayload {
  const canonicalUrl = `${EDGE_SITE_URL}/products/${product.slug}`;
  // Every frame sells at the one standard price, whatever an older catalogue row says
  const price = 499;
  const orientation =
    product.orientation === 'landscape' ||
    (product.dimensions && product.dimensions.trim().startsWith('297'))
      ? 'landscape'
      : 'portrait';
  const finishRaw = product.finish || product.frame_tone;
  const finishLabel =
    finishRaw === 'white'
      ? 'Studio White'
      : finishRaw === 'black'
      ? 'Matte Black'
      : 'Matte Black / Studio White';

  const titleCandidate = `${product.name.trim()} · A4 Framed Art Print | SAWAH Dhaka`;
  const title =
    titleCandidate.length <= 68
      ? titleCandidate
      : `${truncateEdgeText(product.name.trim(), 42)} · A4 Frame | SAWAH`;

  const rawDesc = (product.description || '').replace(/\s+/g, ' ').trim();
  const lead = rawDesc
    ? truncateEdgeText(rawDesc, 108)
    : `Handcrafted A4 ${orientation} picture frame with shatterproof 2mm acrylic front protection.`;
  const description = truncateEdgeText(
    `${lead} Available in Matte Black & Studio White (৳${Math.round(price)}). Dhaka delivery.`,
    158
  );

  const { primary: primaryImage, all: allImages } = extractProductImages(
    product,
    mediaWorkerBase
  );

  const ogImageAlt = `${product.name.trim()} — handcrafted A4 ${orientation} framed art print in ${finishLabel.toLowerCase()} finish with shatterproof acrylic`;

  const availability =
    product.stock_status === 'out_of_stock'
      ? 'https://schema.org/OutOfStock'
      : 'https://schema.org/InStock';

  const breadcrumbs = parentCollection
    ? [
        { name: 'Home', url: `${EDGE_SITE_URL}/` },
        { name: 'Curated Collections', url: `${EDGE_SITE_URL}/collections` },
        {
          name: parentCollection.title,
          url: `${EDGE_SITE_URL}/collections/${parentCollection.slug}`,
        },
        { name: product.name.trim(), url: canonicalUrl },
      ]
    : [
        { name: 'Home', url: `${EDGE_SITE_URL}/` },
        { name: 'All Frames', url: `${EDGE_SITE_URL}/shop` },
        { name: product.name.trim(), url: canonicalUrl },
      ];

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${canonicalUrl}#product`,
    name: product.name.trim(),
    description:
      rawDesc ||
      `Handcrafted A4 ${orientation} framed art print in ${finishLabel} finish with shatterproof 2mm acrylic front protection, assembled in Dhaka.`,
    image: allImages,
    sku: product.slug,
    brand: { '@type': 'Brand', name: 'SAWAH' },
    color: finishLabel,
    material: 'Handcrafted A4 Frame Moulding, 2mm Shatterproof Acrylic Front Protection',
    size: `A4 ${orientation === 'landscape' ? 'Landscape' : 'Portrait'} (${
      product.dimensions || (orientation === 'landscape' ? '297 × 210 mm' : '210 × 297 mm')
    })`,
    category: 'Home & Garden > Decor > Picture Frames',
    countryOfOrigin: { '@type': 'Country', name: 'Bangladesh' },
    offers: {
      '@type': 'Offer',
      '@id': `${canonicalUrl}#offer`,
      url: canonicalUrl,
      priceCurrency: 'BDT',
      price,
      itemCondition: 'https://schema.org/NewCondition',
      availability,
      seller: { '@id': `${EDGE_SITE_URL}/#organization` },
      areaServed: { '@type': 'City', name: 'Dhaka' },
    },
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((crumb, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: crumb.name,
      item: crumb.url,
    })),
  };

  return {
    status: 200,
    title,
    description,
    canonicalUrl,
    robots: DEFAULT_ROBOTS,
    ogType: 'product',
    ogImage: primaryImage,
    ogImageAlt,
    preloadImageUrl: primaryImage,
    jsonLd: [productSchema, breadcrumbSchema],
    cacheControl: 'public, max-age=300, s-maxage=600',
  };
}

export function buildCollectionEdgeSeoPayload(
  collection: EdgeCollectionRow,
  products: EdgeProductRow[],
  mediaWorkerBase: string = DEFAULT_MEDIA_WORKER_URL
): EdgeSeoPayload {
  const canonicalUrl = `${EDGE_SITE_URL}/collections/${collection.slug}`;
  const titleText = collection.title.trim();
  const titleCandidate = `${titleText} · A4 Framed Wall Art Collection | SAWAH Dhaka`;
  const title =
    titleCandidate.length <= 68
      ? titleCandidate
      : `${truncateEdgeText(titleText, 38)} · A4 Frames | SAWAH`;

  const storyText = (collection.lead_story || collection.story || collection.description || '')
    .replace(/\s+/g, ' ')
    .trim();
  const lead = storyText
    ? truncateEdgeText(storyText, 110)
    : `Explore ${titleText} handcrafted A4 picture frames in matte black and studio white.`;
  const count = products.length;
  const suffix =
    count > 0
      ? `Browse ${count} framed A4 ${count === 1 ? 'edition' : 'editions'} from ৳499 with Dhaka delivery.`
      : 'Handcrafted with shatterproof acrylic from ৳499 with Dhaka delivery.';
  const description = truncateEdgeText(`${lead} ${suffix}`, 158);

  const rawCover = (collection.cover_image_key || collection.image_path || '').trim();
  const hasValidCover = Boolean(rawCover && !rawCover.startsWith('/images/collections/'));
  const firstProductImg = products.length > 0 ? extractProductImages(products[0], mediaWorkerBase).primary : DEFAULT_OG_IMAGE_URL;
  const ogImage = hasValidCover
    ? resolveEdgeImageUrl(rawCover, mediaWorkerBase)
    : firstProductImg;
  const ogImageAlt = `${titleText} — curated A4 framed wall art collection by SAWAH Dhaka`;

  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonicalUrl}#collection`,
    name: titleText,
    description: storyText || description,
    url: canonicalUrl,
    isPartOf: { '@id': `${EDGE_SITE_URL}/#website` },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: products.length,
      itemListElement: products.slice(0, 50).map((prod, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: prod.name,
        url: `${EDGE_SITE_URL}/products/${prod.slug}`,
      })),
    },
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${EDGE_SITE_URL}/` },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Curated Collections',
        item: `${EDGE_SITE_URL}/collections`,
      },
      { '@type': 'ListItem', position: 3, name: titleText, item: canonicalUrl },
    ],
  };

  return {
    status: 200,
    title,
    description,
    canonicalUrl,
    robots: DEFAULT_ROBOTS,
    ogType: 'website',
    ogImage,
    ogImageAlt,
    jsonLd: [collectionSchema, breadcrumbSchema],
    cacheControl: 'public, max-age=300, s-maxage=600',
  };
}

/**
 * Fetches JSON from Supabase REST API using public anon credentials, with a tight timeout
 * so edge rendering never stalls HTML responses.
 */
async function fetchSupabaseRest<T>(
  env: EdgeEnv,
  restPath: string,
  fetchImpl: typeof fetch = fetch
): Promise<T | null> {
  const supabaseUrl = (env.VITE_SUPABASE_URL || env.SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(
    /\/+$/,
    ''
  );
  const anonKey = env.VITE_SUPABASE_ANON_KEY || env.SUPABASE_ANON_KEY || '';
  if (!anonKey) {
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 2500);
  try {
    const response = await fetchImpl(`${supabaseUrl}/rest/v1/${restPath}`, {
      method: 'GET',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function fetchPublishedCatalogForEdge(
  env: EdgeEnv,
  fetchImpl: typeof fetch = fetch
): Promise<{ products: EdgeProductRow[]; collections: EdgeCollectionRow[] } | null> {
  const [products, collections] = await Promise.all([
    fetchSupabaseRest<EdgeProductRow[]>(
      env,
      'products?select=id,slug,name,featured,sort_order,updated_at,product_images(id,storage_key,is_primary,display_order,sort_order,created_at)&status=eq.published&order=sort_order.asc',
      fetchImpl
    ),
    fetchSupabaseRest<EdgeCollectionRow[]>(
      env,
      'collections?select=id,slug,title,cover_image_key,sort_order,updated_at&status=eq.published&order=sort_order.asc',
      fetchImpl
    ),
  ]);

  if (!products && !collections) return null;
  return {
    products: Array.isArray(products) ? products : [],
    collections: Array.isArray(collections) ? collections : [],
  };
}

/**
 * Resolves full initial-HTML SEO metadata, status code, preload hint, and JSON-LD
 * for any storefront URL.
 */
export async function resolveEdgeSeoForRequest(
  rawPathname: string,
  rawSearch: string,
  env: EdgeEnv = {},
  fetchImpl: typeof fetch = fetch
): Promise<EdgeSeoPayload> {
  const cleanPath = normalizeEdgePath(rawPathname);
  const mediaWorkerBase = env.VITE_MEDIA_WORKER_URL || DEFAULT_MEDIA_WORKER_URL;

  // 1. Private / transactional routes -> 200 SPA HTML with strict noindex, nofollow
  if (isPrivateNoindexRoute(cleanPath)) {
    return {
      status: 200,
      title: 'SAWAH — Dhaka Studio',
      description: 'SAWAH online custom photo framing studio in Dhaka, Bangladesh.',
      canonicalUrl: `${EDGE_SITE_URL}${cleanPath}`,
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE_URL,
      ogImageAlt: 'SAWAH Dhaka Studio',
      cacheControl: 'no-store',
    };
  }

  // 2. Known static & editorial guide routes
  const staticEntry = STATIC_ROUTE_TABLE[cleanPath];
  if (staticEntry) {
    const params = new URLSearchParams(rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch);
    const isSearchFilteredShop =
      cleanPath === '/shop' && Boolean(params.get('q') && params.get('q')!.trim().length > 0);

    let preloadImageUrl: string | undefined;
    // P1 LCP discoverability: preload the first featured product image on Homepage HTML
    if (cleanPath === '/') {
      const featuredRows = await fetchSupabaseRest<EdgeProductRow[]>(
        env,
        'products?select=slug,featured,sort_order,product_images(id,storage_key,is_primary,display_order,sort_order,created_at)&status=eq.published&featured=eq.true&order=sort_order.asc&limit=1',
        fetchImpl
      );
      if (featuredRows?.[0]) {
        const extracted = extractProductImages(featuredRows[0], mediaWorkerBase).primary;
        if (extracted && extracted !== DEFAULT_OG_IMAGE_URL) {
          preloadImageUrl = extracted;
        }
      }
    }

    return {
      status: 200,
      title: staticEntry.title,
      description: staticEntry.description,
      canonicalUrl: `${EDGE_SITE_URL}${cleanPath === '/' ? '/' : cleanPath}`,
      robots: isSearchFilteredShop ? 'noindex, follow' : DEFAULT_ROBOTS,
      ogType: staticEntry.ogType,
      ogImage: staticEntry.ogImage,
      ogImageAlt: staticEntry.ogImageAlt,
      preloadImageUrl,
      cacheControl: isSearchFilteredShop ? 'no-store' : 'public, max-age=300, s-maxage=600',
    };
  }

  // 3. Dynamic Product Detail Page: /products/:slug
  if (cleanPath.startsWith('/products/')) {
    const slug = cleanPath.slice('/products/'.length).split('/')[0]?.trim();
    if (!slug || cleanPath.slice('/products/'.length).includes('/')) {
      return buildNotFoundSeoPayload(cleanPath);
    }

    const productRows = await fetchSupabaseRest<EdgeProductRow[]>(
      env,
      `products?select=id,slug,name,description,base_price,finish,orientation,dimensions,updated_at,product_images(id,storage_key,is_primary,display_order,sort_order,created_at),collection_products(collection_id,sort_order)&slug=eq.${encodeURIComponent(
        slug
      )}&status=eq.published&limit=1`,
      fetchImpl
    );

    // If Supabase env is unavailable, gracefully return 200 with canonical metadata so SPA hydrates
    if (productRows === null) {
      const readableName = slug
        .split('-')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
      return {
        status: 200,
        title: `${truncateEdgeText(readableName, 42)} · A4 Framed Print | SAWAH Dhaka`,
        description:
          'Handcrafted A4 framed art print with shatterproof 2mm acrylic front protection in Matte Black or Studio White. Assembled and delivered across Dhaka.',
        canonicalUrl: `${EDGE_SITE_URL}/products/${slug}`,
        robots: DEFAULT_ROBOTS,
        ogType: 'product',
        ogImage: DEFAULT_OG_IMAGE_URL,
        ogImageAlt: `${readableName} — handcrafted SAWAH A4 framed art print`,
      };
    }

    const product = productRows[0];
    if (!product) {
      return buildNotFoundSeoPayload(cleanPath);
    }

    let parentCollection: EdgeCollectionRow | null = null;
    const parentColId =
      product.collection_products?.[0]?.collection_id || product.collection_id || null;
    if (parentColId) {
      const colRows = await fetchSupabaseRest<EdgeCollectionRow[]>(
        env,
        `collections?select=id,slug,title&id=eq.${encodeURIComponent(
          parentColId
        )}&status=eq.published&limit=1`,
        fetchImpl
      );
      parentCollection = colRows?.[0] ?? null;
    }

    return buildProductEdgeSeoPayload(product, parentCollection, mediaWorkerBase);
  }

  // 4. Dynamic Collection Detail Page: /collections/:slug
  if (cleanPath.startsWith('/collections/')) {
    const slug = cleanPath.slice('/collections/'.length).split('/')[0]?.trim();
    if (!slug || cleanPath.slice('/collections/'.length).includes('/')) {
      return buildNotFoundSeoPayload(cleanPath);
    }

    const colRows = await fetchSupabaseRest<EdgeCollectionRow[]>(
      env,
      `collections?select=id,slug,title,description,lead_story,cover_image_key,updated_at,collection_products(product_id,sort_order)&slug=eq.${encodeURIComponent(
        slug
      )}&status=eq.published&limit=1`,
      fetchImpl
    );

    if (colRows === null) {
      const readableTitle = slug
        .split('-')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
      return {
        status: 200,
        title: `${truncateEdgeText(readableTitle, 38)} · A4 Frame Collection | SAWAH Dhaka`,
        description:
          'Explore curated handcrafted A4 picture frames in matte black and studio white with shatterproof acrylic and Dhaka delivery.',
        canonicalUrl: `${EDGE_SITE_URL}/collections/${slug}`,
        robots: DEFAULT_ROBOTS,
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE_URL,
        ogImageAlt: `${readableTitle} — curated A4 framed wall art collection by SAWAH Dhaka`,
      };
    }

    const collection = colRows[0];
    if (!collection) {
      return buildNotFoundSeoPayload(cleanPath);
    }

    const memberIds = (collection.collection_products || [])
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((cp) => cp.product_id)
      .filter((id): id is string => Boolean(id));

    let memberRows: EdgeProductRow[] = [];
    if (memberIds.length > 0) {
      const idList = memberIds.map((id) => encodeURIComponent(id)).join(',');
      const fetched =
        (await fetchSupabaseRest<EdgeProductRow[]>(
          env,
          `products?select=id,slug,name,product_images(id,storage_key,is_primary,display_order,sort_order,created_at)&id=in.(${idList})&status=eq.published`,
          fetchImpl
        )) ?? [];
      const byId = new Map(fetched.map((p) => [p.id, p]));
      memberRows = memberIds
        .map((id) => byId.get(id))
        .filter((p): p is EdgeProductRow => Boolean(p));
    }

    return buildCollectionEdgeSeoPayload(collection, memberRows, mediaWorkerBase);
  }

  // 5. Unknown route -> genuine HTTP 404 + noindex, nofollow (eliminates soft-404s)
  return buildNotFoundSeoPayload(cleanPath);
}

/**
 * Generates a clean, valid XML Sitemap (with image sitemap extension) combining
 * static pages, editorial guides, live published collections, and live published products.
 */
export function buildSitemapXml(
  collections: EdgeCollectionRow[],
  products: EdgeProductRow[],
  mediaWorkerBase: string = DEFAULT_MEDIA_WORKER_URL
): string {
  const entries: SitemapUrlEntry[] = [];

  for (const meta of Object.values(STATIC_ROUTE_TABLE)) {
    const loc = `${EDGE_SITE_URL}${meta.path === '/' ? '/' : meta.path}`;
    const images: SitemapUrlEntry['images'] = [];
    if (meta.path === '/' || meta.path === '/custom-frame') {
      images.push({
        loc: `${EDGE_SITE_URL}/images/products/a4-black-portrait.webp`,
        title: 'SAWAH Matte Black A4 Custom Photo Frame',
        caption: 'Handcrafted A4 portrait picture frame with shatterproof acrylic in Dhaka',
      });
    } else if (meta.path.startsWith('/guides') || meta.path === '/framing-guide') {
      images.push({
        loc: meta.ogImage,
        title: meta.title,
      });
    }

    entries.push({
      loc,
      lastmod: meta.lastmod,
      changefreq: meta.changefreq,
      priority: meta.priority,
      images: images.length > 0 ? images : undefined,
    });
  }

  const seenLocs = new Set(entries.map((e) => e.loc));

  for (const col of collections) {
    if (!col.slug) continue;
    const loc = `${EDGE_SITE_URL}/collections/${col.slug}`;
    if (seenLocs.has(loc)) continue;
    seenLocs.add(loc);
    const rawCover = (col.cover_image_key || col.image_path || '').trim();
    const hasCustomCover = Boolean(rawCover && !rawCover.startsWith('/images/collections/'));
    entries.push({
      loc,
      lastmod: safeIsoDate(col.updated_at),
      changefreq: 'weekly',
      priority: '0.8',
      images: hasCustomCover
        ? [
            {
              loc: resolveEdgeImageUrl(rawCover, mediaWorkerBase),
              title: `${col.title} — SAWAH A4 Frame Collection`,
            },
          ]
        : undefined,
    });
  }

  for (const prod of products) {
    if (!prod.slug) continue;
    const loc = `${EDGE_SITE_URL}/products/${prod.slug}`;
    if (seenLocs.has(loc)) continue;
    seenLocs.add(loc);
    const extracted = extractProductImages(prod, mediaWorkerBase).primary;
    const hasProductImg = Boolean(extracted && extracted !== DEFAULT_OG_IMAGE_URL);
    entries.push({
      loc,
      lastmod: safeIsoDate(prod.updated_at),
      changefreq: 'weekly',
      priority: prod.featured ? '0.8' : '0.7',
      images: hasProductImg
        ? [
            {
              loc: extracted,
              title: `${prod.name} — SAWAH A4 Framed Print`,
            },
          ]
        : undefined,
    });
  }

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  ];

  for (const entry of entries) {
    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
    if (entry.lastmod) lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
    if (entry.changefreq) lines.push(`    <changefreq>${entry.changefreq}</changefreq>`);
    if (entry.priority) lines.push(`    <priority>${entry.priority}</priority>`);
    if (entry.images) {
      for (const img of entry.images) {
        lines.push('    <image:image>');
        lines.push(`      <image:loc>${escapeXml(img.loc)}</image:loc>`);
        lines.push(`      <image:title>${escapeXml(img.title)}</image:title>`);
        if (img.caption) {
          lines.push(`      <image:caption>${escapeXml(img.caption)}</image:caption>`);
        }
        lines.push('    </image:image>');
      }
    }
    lines.push('  </url>');
  }

  lines.push('</urlset>');
  return `${lines.join('\n')}\n`;
}
