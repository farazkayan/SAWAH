import React from 'react';
import { LegalDocumentLayout } from '../components/legal/LegalDocumentLayout';
import { PRIVACY_POLICY_DOC } from '../data/legal-privacy-terms';

export const PrivacyPolicyPage: React.FC = () => {
  return <LegalDocumentLayout document={PRIVACY_POLICY_DOC} />;
};
