import React from 'react';
import { LegalDocumentLayout } from '../components/legal/LegalDocumentLayout';
import { COOKIE_POLICY_DOC } from '../data/legal-shipping-cookies';
import { useCookieConsent } from '../context/CookieConsentContext';

export const CookiePolicyPage: React.FC = () => {
  const { openPreferences } = useCookieConsent();

  return (
    <LegalDocumentLayout
      document={COOKIE_POLICY_DOC}
      extraAction={{
        labelEn: 'Manage Cookie Preferences',
        labelBn: 'কুকি পছন্দ পরিবর্তন করুন',
        descriptionEn:
          'Review strictly necessary browser storage or turn optional Google Analytics 4 on or off at any time.',
        descriptionBn:
          'অত্যাবশ্যকীয় ব্রাউজার স্টোরেজ দেখুন অথবা যেকোনো সময় ঐচ্ছিক Google Analytics 4 চালু বা বন্ধ করুন।',
        onClick: openPreferences,
      }}
    />
  );
};
