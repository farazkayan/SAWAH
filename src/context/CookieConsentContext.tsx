import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  buildConsentRecord,
  CookieConsentRecord,
  hasAnalyticsConsent,
  readStoredConsent,
  writeStoredConsent,
} from '../utils/cookie-consent';
import { syncAnalyticsConsent } from '../services/analytics';

interface CookieConsentContextValue {
  consent: CookieConsentRecord | null;
  hasDecided: boolean;
  analyticsEnabled: boolean;
  isBannerVisible: boolean;
  isPreferencesOpen: boolean;
  openPreferences: () => void;
  closePreferences: () => void;
  acceptAll: () => void;
  rejectOptional: () => void;
  savePreferences: (preferences: { analytics: boolean }) => void;
}

const CookieConsentContext = createContext<CookieConsentContextValue | undefined>(undefined);

export const CookieConsentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [consent, setConsent] = useState<CookieConsentRecord | null>(() => readStoredConsent());
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);

  const analyticsEnabled = hasAnalyticsConsent(consent);
  const hasDecided = consent !== null;
  const isBannerVisible = !hasDecided && !isPreferencesOpen;

  useEffect(() => {
    syncAnalyticsConsent(analyticsEnabled);
  }, [analyticsEnabled]);

  const commitConsent = useCallback((record: CookieConsentRecord) => {
    writeStoredConsent(record);
    setConsent(record);
    setIsPreferencesOpen(false);
    syncAnalyticsConsent(record.categories.analytics);
  }, []);

  const acceptAll = useCallback(() => {
    commitConsent(buildConsentRecord('accepted_all', true));
  }, [commitConsent]);

  const rejectOptional = useCallback(() => {
    commitConsent(buildConsentRecord('rejected_optional', false));
  }, [commitConsent]);

  const savePreferences = useCallback(
    ({ analytics }: { analytics: boolean }) => {
      const status = analytics ? 'customized' : 'rejected_optional';
      commitConsent(buildConsentRecord(status, analytics));
    },
    [commitConsent]
  );

  const openPreferences = useCallback(() => {
    setIsPreferencesOpen(true);
  }, []);

  const closePreferences = useCallback(() => {
    setIsPreferencesOpen(false);
  }, []);

  return (
    <CookieConsentContext.Provider
      value={{
        consent,
        hasDecided,
        analyticsEnabled,
        isBannerVisible,
        isPreferencesOpen,
        openPreferences,
        closePreferences,
        acceptAll,
        rejectOptional,
        savePreferences,
      }}
    >
      {children}
    </CookieConsentContext.Provider>
  );
};

export function useCookieConsent(): CookieConsentContextValue {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) {
    throw new Error('useCookieConsent must be used inside CookieConsentProvider');
  }
  return ctx;
}
