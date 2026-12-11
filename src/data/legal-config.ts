import { SITE_CONFIG } from './site-config';

export type LegalLanguage = 'en' | 'bn';

export type LegalDocumentSlug =
  | 'privacy-policy'
  | 'terms-and-conditions'
  | 'shipping-and-returns'
  | 'cookie-policy';

export const LEGAL_VERSIONS = {
  terms: '2026-12-11-v1',
  privacy: '2026-12-11-v1',
  shipping: '2026-12-11-v1',
  cookie: '2026-12-11-v1',
  consentSchema: 1,
} as const;

export const LEGAL_DATES = {
  effectiveIso: '2026-12-11',
  lastUpdatedIso: '2026-12-11',
  effectiveEn: 'December 11, 2026',
  lastUpdatedEn: 'December 11, 2026',
  effectiveBn: '১১ ডিসেম্বর ২০২৬',
  lastUpdatedBn: '১১ ডিসেম্বর ২০২৬',
} as const;

export const LEGAL_CONTACT = {
  brandName: SITE_CONFIG.brandName,
  email: SITE_CONFIG.email,
  phone: SITE_CONFIG.phone,
  whatsappUrl: SITE_CONFIG.whatsappUrl,
  cityEn: 'Dhaka, Bangladesh',
  cityBn: 'ঢাকা, বাংলাদেশ',
  website: 'https://sawah.farazkh.dev',
  supportHoursEn: 'Saturday to Thursday, 10:00 AM – 8:00 PM (Bangladesh Standard Time)',
  supportHoursBn: 'শনিবার থেকে বৃহস্পতিবার, সকাল ১০:০০ – রাত ৮:০০ (বাংলাদেশ সময়)',
} as const;

export const ARTWORK_RETENTION_POLICY = {
  abandonedUploadHours: 24,
  postDeliveryRetentionDays: 30,
  defaultOrderRetentionDays: 45,
  replacementWindowDays: 3,
  signedDownloadTtlMinutes: 15,
  maxUploadSizeMb: 25,
} as const;

export interface LegalSection {
  id: string;
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  callout?: {
    label: string;
    text: string;
  };
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface LegalLocalizedDoc {
  eyebrow: string;
  title: string;
  subtitle: string;
  summaryPoints: string[];
  sections: LegalSection[];
  founderNote?: string;
}

export interface LegalDocumentDefinition {
  slug: LegalDocumentSlug;
  path: `/${LegalDocumentSlug}`;
  version: string;
  seoTitle: string;
  seoDescription: string;
  navLabelEn: string;
  navLabelBn: string;
  en: LegalLocalizedDoc;
  bn: LegalLocalizedDoc;
}

export const LEGAL_NAV_ITEMS: Array<{
  slug: LegalDocumentSlug;
  path: `/${LegalDocumentSlug}`;
  labelEn: string;
  labelBn: string;
}> = [
  {
    slug: 'privacy-policy',
    path: '/privacy-policy',
    labelEn: 'Privacy Policy',
    labelBn: 'গোপনীয়তা নীতিমালা',
  },
  {
    slug: 'terms-and-conditions',
    path: '/terms-and-conditions',
    labelEn: 'Terms & Conditions',
    labelBn: 'শর্তাবলী',
  },
  {
    slug: 'shipping-and-returns',
    path: '/shipping-and-returns',
    labelEn: 'Shipping & Returns',
    labelBn: 'ডেলিভারি ও রিটার্ন নীতিমালা',
  },
  {
    slug: 'cookie-policy',
    path: '/cookie-policy',
    labelEn: 'Cookie Policy',
    labelBn: 'কুকি নীতিমালা',
  },
];
