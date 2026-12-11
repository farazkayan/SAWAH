import React from 'react';
import { LegalDocumentLayout } from '../components/legal/LegalDocumentLayout';
import { SHIPPING_RETURNS_DOC } from '../data/legal-shipping-cookies';

export const ShippingReturnsPage: React.FC = () => {
  return <LegalDocumentLayout document={SHIPPING_RETURNS_DOC} />;
};
