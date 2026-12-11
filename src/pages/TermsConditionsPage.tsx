import React from 'react';
import { LegalDocumentLayout } from '../components/legal/LegalDocumentLayout';
import { TERMS_CONDITIONS_DOC } from '../data/legal-privacy-terms';

export const TermsConditionsPage: React.FC = () => {
  return <LegalDocumentLayout document={TERMS_CONDITIONS_DOC} />;
};
