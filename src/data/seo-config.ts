import { Collection, Product } from '../types';
import { SITE_CONFIG } from './site-config';
import {
  CANONICAL_SITE_URL,
  DEFAULT_OG_IMAGE_URL,
  getOrientationDisplayLabel,
  normalizeCanonicalPath,
  resolveAbsoluteSeoImageUrl,
} from '../utils/seo-content';

export const SITE_URL = CANONICAL_SITE_URL;
export const DEFAULT_OG_IMAGE = DEFAULT_OG_IMAGE_URL;
export const SITE_LOGO_URL = `${SITE_URL}/favicon-512.png`;

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface EditorialGuideSchemaInput {
  slug: string;
  path: string;
  headline: string;
  description: string;
  imagePath?: string;
  datePublished: string;
  dateModified: string;
  keywords?: string[];
}

/**
 * Returns the canonical absolute URL for a given storefront pathname.
 */
export function getCanonicalUrl(path: string): string {
  const normalized = normalizeCanonicalPath(path);
  return `${SITE_URL}${normalized === '/' ? '/' : normalized}`;
}

/**
 * Shared MerchantReturnPolicy schema matching SAWAH's real published 3-day replacement policy.
 */
export function getMerchantReturnPolicySchema() {
  return {
    '@type': 'MerchantReturnPolicy',
    applicableCountry: 'BD',
    returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
    merchantReturnDays: 3,
    returnMethod: 'https://schema.org/ReturnByMail',
    returnFees: 'https://schema.org/FreeReturn',
    description:
      'Full replacement if a frame arrives damaged or printing is incorrect, requested within 3 days of delivery.',
  };
}

/**
 * Shared Dhaka OfferShippingDetails schema matching SAWAH's published ৳70 flat rate & 3–5 day delivery.
 */
export function getDhakaShippingDetailsSchema() {
  return {
    '@type': 'OfferShippingDetails',
    shippingRate: {
      '@type': 'MonetaryAmount',
      value: 70,
      currency: 'BDT',
    },
    shippingDestination: {
      '@type': 'DefinedRegion',
      addressCountry: 'BD',
      addressRegion: 'Dhaka',
    },
    deliveryTime: {
      '@type': 'ShippingDeliveryTime',
      handlingTime: {
        '@type': 'QuantitativeValue',
        minValue: 1,
        maxValue: 2,
        unitCode: 'DAY',
      },
      transitTime: {
        '@type': 'QuantitativeValue',
        minValue: 3,
        maxValue: 5,
        unitCode: 'DAY',
      },
    },
  };
}

/**
 * Core OnlineStore Schema.org Identity for SAWAH.
 * Uses OnlineStore (subtype of Organization) because SAWAH operates exclusively online
 * in Dhaka, Bangladesh without a walk-in physical showroom or storefront street address.
 */
export function getOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'OnlineStore',
    '@id': `${SITE_URL}/#organization`,
    name: 'SAWAH',
    url: `${SITE_URL}/`,
    logo: {
      '@type': 'ImageObject',
      url: SITE_LOGO_URL,
      width: 512,
      height: 512,
    },
    image: DEFAULT_OG_IMAGE,
    description:
      'Dhaka-based online custom photo-framing studio crafting minimalist A4 picture frames in Matte Black and Studio White with shatterproof 2mm acrylic front protection and complimentary glossy photo printing.',
    email: SITE_CONFIG.email,
    telephone: '+8801643945890',
    areaServed: {
      '@type': 'City',
      name: 'Dhaka',
      addressCountry: 'BD',
    },
    currenciesAccepted: 'BDT',
    priceRange: '৳499',
    paymentAccepted: 'Cash on Delivery',
    hasMerchantReturnPolicy: getMerchantReturnPolicySchema(),
    sameAs: [SITE_CONFIG.instagramUrl, SITE_CONFIG.facebookUrl],
    contactPoint: [
      {
        '@type': 'ContactPoint',
        telephone: '+8801643945890',
        url: SITE_CONFIG.whatsappUrl,
        contactType: 'customer service',
        availableLanguage: ['English', 'Bengali'],
        areaServed: 'BD',
      },
    ],
  };
}

/**
 * WebSite Schema with SearchAction targeting /shop?q={search_term_string}
 */
export function getWebSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: `${SITE_URL}/`,
    name: 'SAWAH',
    description: 'Custom Photo Frames & Framed A4 Wall Art in Dhaka, Bangladesh',
    inLanguage: 'en-BD',
    publisher: {
      '@id': `${SITE_URL}/#organization`,
    },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_URL}/shop?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

/**
 * BreadcrumbList Schema helper
 */
export function getBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.path.startsWith('http') ? item.path : getCanonicalUrl(item.path),
    })),
  };
}

/**
 * Maps internal stock status to truthful Schema.org ItemAvailability URI.
 */
export function getSchemaAvailability(product: Pick<Product, 'stockStatus' | 'availableVariants'>): string {
  if (product.stockStatus === 'out_of_stock') {
    return 'https://schema.org/OutOfStock';
  }
  if (
    Array.isArray(product.availableVariants) &&
    product.availableVariants.length > 0 &&
    product.availableVariants.every((variant) => variant.inStock === false)
  ) {
    return 'https://schema.org/OutOfStock';
  }
  return 'https://schema.org/InStock';
}

/**
 * Product + Offer Schema for dynamic catalog products.
 * Resolves all B2/Worker media keys to valid HTTPS URLs, reflects real price & stock status,
 * aligns SKU with SAWAH's Merchant Center offerId (slug), and never fabricates reviews or ratings.
 */
export function getProductSchema(
  product: Product,
  options?: {
    selectedFinish?: 'black' | 'white';
  }
) {
  const canonicalUrl = `${SITE_URL}/products/${product.slug}`;
  const rawImages = [
    product.imagePath,
    ...(Array.isArray(product.detailImages) ? product.detailImages : []),
  ];
  const resolvedImages = Array.from(
    new Set(
      rawImages
        .filter((img): img is string => typeof img === 'string' && img.trim().length > 0)
        .map((img) => resolveAbsoluteSeoImageUrl(img))
    )
  );
  if (resolvedImages.length === 0) {
    resolvedImages.push(DEFAULT_OG_IMAGE);
  }

  const orientationLabel = getOrientationDisplayLabel(product.orientation, product.dimensions);
  const orientationTitle = orientationLabel === 'landscape' ? 'Landscape' : 'Portrait';
  const colorLabel =
    options?.selectedFinish === 'black'
      ? 'Matte Black'
      : options?.selectedFinish === 'white'
      ? 'Studio White'
      : product.finish === 'black'
      ? 'Matte Black'
      : product.finish === 'white'
      ? 'Studio White'
      : 'Matte Black / Studio White';

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${canonicalUrl}#product`,
    name: product.name,
    description:
      (product.description && product.description.trim()) ||
      `Handcrafted A4 ${orientationLabel} framed art print in ${colorLabel} finish with shatterproof 2mm acrylic front protection and ready-to-hang wall hook, assembled in Dhaka.`,
    image: resolvedImages,
    sku: product.slug,
    brand: {
      '@type': 'Brand',
      name: 'SAWAH',
    },
    color: colorLabel,
    material: 'Handcrafted A4 Frame Moulding, 2mm Shatterproof Acrylic Front Protection',
    size: `A4 ${orientationTitle} (${product.dimensions || (orientationLabel === 'landscape' ? '297 × 210 mm' : '210 × 297 mm')})`,
    category: 'Home & Garden > Decor > Picture Frames',
    countryOfOrigin: {
      '@type': 'Country',
      name: 'Bangladesh',
    },
    offers: {
      '@type': 'Offer',
      '@id': `${canonicalUrl}#offer`,
      url: canonicalUrl,
      priceCurrency: 'BDT',
      price: product.basePrice,
      itemCondition: 'https://schema.org/NewCondition',
      availability: getSchemaAvailability(product),
      seller: {
        '@id': `${SITE_URL}/#organization`,
      },
      areaServed: {
        '@type': 'City',
        name: 'Dhaka',
      },
      shippingDetails: getDhakaShippingDetailsSchema(),
      hasMerchantReturnPolicy: getMerchantReturnPolicySchema(),
    },
  };
}

/**
 * CollectionPage + ItemList Schema for individual curated collections (`/collections/:slug`).
 */
export function getCollectionSchema(collection: Collection, products: Product[]) {
  const canonicalUrl = `${SITE_URL}/collections/${collection.slug}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonicalUrl}#collection`,
    name: collection.title,
    description:
      (collection.leadStory || collection.description || '').trim() ||
      `Curated A4 framed wall art editions in the ${collection.title} by SAWAH Dhaka.`,
    url: canonicalUrl,
    isPartOf: {
      '@id': `${SITE_URL}/#website`,
    },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: products.length,
      itemListElement: products.slice(0, 50).map((prod, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: prod.name,
        url: `${SITE_URL}/products/${prod.slug}`,
      })),
    },
  };
}

export const getCollectionPageSchema = getCollectionSchema;

/**
 * CollectionPage + ItemList Schema for `/shop` or `/collections` directory pages.
 */
export function getCatalogDirectorySchema(options: {
  path: string;
  name: string;
  description: string;
  items: Array<{ name: string; path: string }>;
}) {
  const canonicalUrl = getCanonicalUrl(options.path);
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonicalUrl}#collection`,
    name: options.name,
    description: options.description,
    url: canonicalUrl,
    isPartOf: {
      '@id': `${SITE_URL}/#website`,
    },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: options.items.length,
      itemListElement: options.items.slice(0, 60).map((item, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: item.name,
        url: getCanonicalUrl(item.path),
      })),
    },
  };
}

/**
 * Custom Frame Studio WebApplication Schema
 */
export function getCustomFrameStudioSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    '@id': `${SITE_URL}/custom-frame#studio`,
    name: 'SAWAH Custom Frame Studio',
    url: `${SITE_URL}/custom-frame`,
    applicationCategory: 'DesignApplication',
    operatingSystem: 'All',
    browserRequirements: 'Requires HTML5 Canvas and JavaScript',
    description:
      'Interactive online custom A4 photo framing studio in Dhaka. Upload a photograph, preview live crop & alignment in Matte Black or Studio White frames with shatterproof acrylic, and order with complimentary glossy printing.',
    provider: {
      '@id': `${SITE_URL}/#organization`,
    },
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/custom-frame`,
      priceCurrency: 'BDT',
      price: 499,
      availability: 'https://schema.org/InStock',
    },
  };
}

/**
 * Custom Frame Product Schema paired with the interactive studio on `/custom-frame`.
 */
export function getCustomFrameProductSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${SITE_URL}/custom-frame#product`,
    name: 'Custom A4 Photo Frame (With Free Glossy Photo Print)',
    description:
      'Upload your own digital photograph, preview your live crop inside handcrafted Matte Black or Studio White A4 frames with shatterproof 2mm acrylic front protection, and receive complimentary glossy photo printing in Dhaka.',
    image: [
      `${SITE_URL}/images/products/a4-black-portrait.webp`,
      `${SITE_URL}/images/products/a4-white-portrait.webp`,
    ],
    sku: 'custom-a4-photo-frame',
    brand: {
      '@type': 'Brand',
      name: 'SAWAH',
    },
    material: 'Handcrafted A4 Frame Moulding, 2mm Shatterproof Acrylic, Glossy Photo Paper',
    size: 'ISO A4 (210 × 297 mm Portrait or 297 × 210 mm Landscape)',
    category: 'Home & Garden > Decor > Picture Frames',
    countryOfOrigin: {
      '@type': 'Country',
      name: 'Bangladesh',
    },
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/custom-frame`,
      priceCurrency: 'BDT',
      price: 499,
      itemCondition: 'https://schema.org/NewCondition',
      availability: 'https://schema.org/InStock',
      seller: {
        '@id': `${SITE_URL}/#organization`,
      },
      areaServed: {
        '@type': 'City',
        name: 'Dhaka',
      },
      shippingDetails: getDhakaShippingDetailsSchema(),
      hasMerchantReturnPolicy: getMerchantReturnPolicySchema(),
    },
  };
}

/**
 * FAQPage Schema helper
 */
export function getFaqPageSchema(faqs: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };
}

export const getFaqSchema = getFaqPageSchema;

/**
 * Article Schema for the flagship Framing & Print Guide (`/framing-guide`).
 */
export function getFramingGuideSchema() {
  return getEditorialArticleSchema({
    slug: 'framing-guide',
    path: '/framing-guide',
    headline: 'How to Choose, Print & Hang A4 Photo Frames in Dhaka',
    description:
      'A practical guide to contemporary A4 picture framing in Dhaka: exact ISO dimensions (210 × 297 mm), photo resolution & DPI standards, shatterproof acrylic glazing, and wall-hanging heights.',
    imagePath: '/images/products/a4-black-portrait.webp',
    datePublished: '2026-11-01',
    dateModified: '2026-12-03',
    keywords: [
      'A4 photo frame size',
      'custom photo framing Dhaka',
      'photo print resolution DPI',
      'shatterproof acrylic picture frame',
      'how to hang photo frames',
    ],
  });
}

/**
 * Reusable Article Schema for SAWAH's high-intent editorial guides.
 */
export function getEditorialArticleSchema(input: EditorialGuideSchemaInput) {
  const canonicalUrl = getCanonicalUrl(input.path);
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${canonicalUrl}#article`,
    headline: input.headline,
    description: input.description,
    image: resolveAbsoluteSeoImageUrl(input.imagePath),
    inLanguage: 'en-BD',
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    ...(input.keywords && input.keywords.length > 0 ? { keywords: input.keywords.join(', ') } : {}),
    author: {
      '@id': `${SITE_URL}/#organization`,
    },
    publisher: {
      '@id': `${SITE_URL}/#organization`,
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
  };
}
