import { LEGAL_VERSIONS } from '../data/legal-config';

export interface OrderLegalConsent {
  termsAccepted: boolean;
  termsVersion: string;
  privacyVersion: string;
  acceptedAt: string;
  photoRightsConfirmed: boolean;
}

export interface LegalConsentValidationResult {
  valid: boolean;
  termsError: string | null;
  photoRightsError: string | null;
  summaryError: string | null;
}

export function cartHasCustomPhotoItems(
  items: Array<{
    isCustomFrame?: boolean;
    customArtworkId?: string | null;
    customThumbnailUrl?: string | null;
  }>
): boolean {
  return items.some(
    (item) =>
      Boolean(item.isCustomFrame) ||
      Boolean(item.customArtworkId) ||
      Boolean(item.customThumbnailUrl)
  );
}

export function validateCheckoutLegalConsent(input: {
  termsAccepted: boolean;
  photoRightsConfirmed: boolean;
  hasCustomPhotoItems: boolean;
}): LegalConsentValidationResult {
  const termsError = input.termsAccepted
    ? null
    : 'Please agree to SAWAH’s Terms & Conditions and acknowledge our Privacy Policy to place your order.';

  const photoRightsError =
    input.hasCustomPhotoItems && !input.photoRightsConfirmed
      ? 'Please confirm that you own or have permission to print the uploaded photograph(s).'
      : null;

  const summaryError = termsError || photoRightsError;

  return {
    valid: !summaryError,
    termsError,
    photoRightsError,
    summaryError,
  };
}

export function buildOrderLegalConsent(input: {
  termsAccepted: boolean;
  photoRightsConfirmed: boolean;
  now?: Date;
}): OrderLegalConsent {
  return {
    termsAccepted: Boolean(input.termsAccepted),
    termsVersion: LEGAL_VERSIONS.terms,
    privacyVersion: LEGAL_VERSIONS.privacy,
    acceptedAt: (input.now ?? new Date()).toISOString(),
    photoRightsConfirmed: Boolean(input.photoRightsConfirmed),
  };
}
