import { LEGAL_VERSIONS } from '../data/legal-config';

export const COOKIE_CONSENT_STORAGE_KEY = 'sawah_cookie_consent';
export const COOKIE_CONSENT_SCHEMA_VERSION = LEGAL_VERSIONS.consentSchema;

export type ConsentDecisionStatus = 'accepted_all' | 'rejected_optional' | 'customized';

export interface CookieConsentCategories {
  necessary: true;
  analytics: boolean;
}

export interface CookieConsentRecord {
  version: number;
  policyVersion: string;
  status: ConsentDecisionStatus;
  categories: CookieConsentCategories;
  updatedAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getSafeStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function buildConsentRecord(
  decision: ConsentDecisionStatus,
  analyticsGranted: boolean,
  now: Date = new Date()
): CookieConsentRecord {
  const analytics =
    decision === 'accepted_all'
      ? true
      : decision === 'rejected_optional'
      ? false
      : Boolean(analyticsGranted);

  return {
    version: COOKIE_CONSENT_SCHEMA_VERSION,
    policyVersion: LEGAL_VERSIONS.cookie,
    status: decision,
    categories: {
      necessary: true,
      analytics,
    },
    updatedAt: now.toISOString(),
  };
}

export function isValidConsentRecord(value: unknown): value is CookieConsentRecord {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;

  if (candidate.version !== COOKIE_CONSENT_SCHEMA_VERSION) return false;
  if (typeof candidate.policyVersion !== 'string' || !candidate.policyVersion.trim()) return false;
  if (
    candidate.status !== 'accepted_all' &&
    candidate.status !== 'rejected_optional' &&
    candidate.status !== 'customized'
  ) {
    return false;
  }
  if (typeof candidate.updatedAt !== 'string' || Number.isNaN(Date.parse(candidate.updatedAt))) {
    return false;
  }

  const cats = candidate.categories as Record<string, unknown> | undefined;
  if (!cats || typeof cats !== 'object') return false;
  if (cats.necessary !== true) return false;
  if (typeof cats.analytics !== 'boolean') return false;

  return true;
}

export function readStoredConsent(storage?: StorageLike | null): CookieConsentRecord | null {
  const store = getSafeStorage(storage);
  if (!store) return null;

  try {
    const raw = store.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidConsentRecord(parsed)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredConsent(
  record: CookieConsentRecord,
  storage?: StorageLike | null
): boolean {
  const store = getSafeStorage(storage);
  if (!store) return false;
  try {
    store.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function clearStoredConsent(storage?: StorageLike | null): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.removeItem(COOKIE_CONSENT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function hasAnalyticsConsent(record: CookieConsentRecord | null | undefined): boolean {
  return Boolean(record && record.categories.analytics === true);
}
