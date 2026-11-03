/**
 * SAWAH SEO Configuration & Schema.org Structured Data Generators
 * Target Market: Dhaka, Bangladesh
 * Primary Language: English
 * Production URL: https://sawah.farazkh.dev
 */

import { Product, Collection } from '../types';

export const SITE_URL = 'https://sawah.farazkh.dev';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/images/products/a4-black-portrait.webp`;

export const SEO_DEFAULTS = {
  brandName: 'SAWAH',
  siteTitle: 'SAWAH — Contemporary Picture Framing in Dhaka',
  siteDescription:
    'Handcrafted contemporary A4 picture frames in Dhaka. Velvet matte black & studio white finishes, shatterproof acrylic front protection, and glossy photo printing from ৳499.',
  locale: 'en_US',
  currency: 'BDT',
  region: 'BD-13',
  placename: 'Dhaka, Bangladesh',
};

/**
 * Returns canonical full URL for a given route path
 */
export function getCanonicalUrl(path: string): string {
  if (!path || path === '/') {
    return `${SITE_URL}/`;
  }
  const clean = path.replace(/\/+$/, '').split('?')[0];
  return `${SITE_URL}${clean.startsWith('/') ? clean : `/${clean}`}`;
}

/**
 * Organization Schema (Structured data matching true business details:
 * online-only framing business, handcrafted in Dhaka, no fake retail showroom)
 */
export function getOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: 'SAWAH',
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/images/products/a4-black-portrait.webp`,
    image: `${SITE_URL}/images/products/a4-black-portrait.webp`,
    description:
      'Contemporary picture framing brand handcrafted with care in Dhaka, Bangladesh. Offering A4 frames in matte black and studio white with shatterproof acrylic front protection and glossy photo printing. Handcrafted and assembled with care in Dhaka.',
    email: 'inquiries@sawahframes.com',
    telephone: '+8801643945890',
    areaServed: {
      '@type': 'City',
      name: 'Dhaka',
      addressCountry: 'BD',
    },
    currenciesAccepted: 'BDT',
    priceRange: '৳৳',
    paymentAccepted: 'Cash on Delivery',
    sameAs: [
      'https://www.instagram.com/sawah.bd/',
      'https://www.facebook.com/profile.php?id=61590185577800',
    ],
    contactPoint: [
      {
        '@type': 'ContactPoint',
        telephone: '+8801643945890',
        url: 'https://wa.me/8801643945890',
        contactType: 'customer service',
        availableLanguage: ['English', 'Bengali'],
        areaServed: 'BD',
      },
    ],
  };
}

/**
 * WebSite Schema with SearchAction targeting the catalogue
 */
export function getWebSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: `${SITE_URL}/`,
    name: 'SAWAH',
    description: 'Contemporary Picture Framing in Dhaka, Bangladesh',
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
 * BreadcrumbList Schema for any page hierarchy
 */
export function getBreadcrumbSchema(items: Array<{ name: string; path: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: getCanonicalUrl(item.path),
    })),
  };
}

/**
 * Product Schema for individual A4 frame pages
 */
export function getProductSchema(product: Product) {
  const isLandscape = product.orientation === 'landscape';
  const canonicalUrl = `${SITE_URL}/products/${product.slug}`;
  const images = [
    product.imagePath.startsWith('http') ? product.imagePath : `${SITE_URL}${product.imagePath}`,
    ...(product.detailImages || []).map((img) =>
      img.startsWith('http') ? img : `${SITE_URL}${img}`
    ),
  ].filter(Boolean);

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${canonicalUrl}#product`,
    name: product.name,
    description: product.description,
    image: images,
    sku: product.id,
    mpn: product.id,
    brand: {
      '@type': 'Brand',
      name: 'SAWAH',
    },
    color: product.finish === 'white' ? 'White' : 'Black',
    material: 'Contemporary Architectural Profile, Shatterproof Acrylic Front Protection, Wall-Hanging Hook',
    size: isLandscape ? 'A4 Landscape (297 × 210 mm)' : 'A4 Portrait (210 × 297 mm)',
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
      priceValidUntil: '2027-12-31',
      itemCondition: 'https://schema.org/NewCondition',
      availability: 'https://schema.org/InStock',
      seller: {
        '@id': `${SITE_URL}/#organization`,
      },
      areaServed: {
        '@type': 'City',
        name: 'Dhaka',
      },
      shippingDetails: {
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
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'BD',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 3,
        returnMethod: 'https://schema.org/ReturnByMail',
        returnFees: 'https://schema.org/FreeReturn',
        description: 'Full replacement if a frame arrives damaged or printing is incorrect, requested within 3 days of delivery.',
      },
    },
  };
}

/**
 * CollectionPage Schema for /collections and /collections/:slug
 */
export function getCollectionSchema(
  collection: Collection,
  memberProducts: Product[] = []
) {
  const canonicalUrl = `${SITE_URL}/collections/${collection.slug}`;

  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${canonicalUrl}#collection`,
    url: canonicalUrl,
    name: collection.title,
    description: collection.description || collection.leadStory,
    publisher: {
      '@id': `${SITE_URL}/#organization`,
    },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: memberProducts.length,
      itemListElement: memberProducts.map((p, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: `${SITE_URL}/products/${p.slug}`,
        name: p.name,
      })),
    },
  };
}

/**
 * FAQPage Schema
 */
export function getFaqPageSchema(faqs: Array<{ q: string; a: string }>) {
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

/**
 * WebApplication Schema for Custom Frame Studio
 */
export function getCustomFrameStudioSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    '@id': `${SITE_URL}/custom-frame#app`,
    name: 'SAWAH Custom Frame Studio',
    url: `${SITE_URL}/custom-frame`,
    applicationCategory: 'DesignApplication',
    operatingSystem: 'All modern web browsers',
    browserRequirements: 'Requires JavaScript and HTML5 canvas support.',
    description:
      'Online interactive picture frame builder. Upload personal photos, adjust alignment, choose contemporary black or white frames with shatterproof acrylic front protection, and order handcrafted frames in Dhaka from ৳499 with free glossy photo printing.',
    offers: {
      '@type': 'Offer',
      price: 499,
      priceCurrency: 'BDT',
      availability: 'https://schema.org/InStock',
    },
    creator: {
      '@id': `${SITE_URL}/#organization`,
    },
  };
}

/**
 * Article / Guide Schema for SAWAH Framing & Print Preparation Guide
 */
export function getFramingGuideSchema() {
  const canonicalUrl = `${SITE_URL}/framing-guide`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${canonicalUrl}#article`,
    headline: 'How to Choose, Print & Hang Contemporary A4 Picture Frames in Dhaka',
    name: 'SAWAH Contemporary Framing & Print Preparation Guide',
    description:
      'A practical guide to ISO A4 dimensions, digital photo print resolution (300 DPI vs 150 DPI), aspect ratios, shatterproof acrylic front protection, and the 57-inch gallery hanging rule in Dhaka.',
    url: canonicalUrl,
    inLanguage: 'en-US',
    publisher: {
      '@id': `${SITE_URL}/#organization`,
    },
    author: {
      '@type': 'Organization',
      name: 'SAWAH',
      url: `${SITE_URL}/`,
    },
    image: `${SITE_URL}/images/products/a4-black-portrait.webp`,
    datePublished: '2026-11-01',
    dateModified: '2026-11-03',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    about: [
      { '@type': 'Thing', name: 'Picture Framing' },
      { '@type': 'Thing', name: 'A4 Photo Printing' },
      { '@type': 'Thing', name: 'Wall Art Installation' },
    ],
  };
}
