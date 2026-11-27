import { validateBangladeshiPhone } from './pricing';

export type CustomFrameStepId = 'photo' | 'frame' | 'adjust';

export interface CustomFrameStep {
  id: CustomFrameStepId;
  index: number;
  label: string;
  shortLabel: string;
}

export const CUSTOM_FRAME_STEPS: readonly CustomFrameStep[] = [
  { id: 'photo', index: 0, label: 'Select Photo', shortLabel: '01. Photo' },
  { id: 'frame', index: 1, label: 'Frame Style', shortLabel: '02. Frame' },
  { id: 'adjust', index: 2, label: 'Align & Order', shortLabel: '03. Order' },
] as const;

export function getNextStudioStep(current: CustomFrameStepId): CustomFrameStepId {
  if (current === 'photo') return 'frame';
  if (current === 'frame') return 'adjust';
  return 'adjust';
}

export function getPrevStudioStep(current: CustomFrameStepId): CustomFrameStepId {
  if (current === 'adjust') return 'frame';
  if (current === 'frame') return 'photo';
  return 'photo';
}

export function canAdvanceStudioStep(
  current: CustomFrameStepId,
  hasUploadedImage: boolean
): boolean {
  if (current === 'photo') return hasUploadedImage;
  return true;
}

export function clampGalleryIndex(index: number, count: number): number {
  if (!Number.isFinite(count) || count <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(Math.trunc(index), count - 1));
}

export function formatDimensionsSummary(orientation: 'portrait' | 'landscape'): string {
  return orientation === 'landscape' ? '297 × 210 mm' : '210 × 297 mm';
}

export interface CheckoutValidationInput {
  fullName: string;
  phoneNumber: string;
  addressLine: string;
}

export interface CheckoutValidationResult {
  valid: boolean;
  fullNameError: string | null;
  phoneError: string | null;
  addressError: string | null;
  normalizedPhone: string;
}

export function validateCheckoutFields(input: CheckoutValidationInput): CheckoutValidationResult {
  const trimmedName = input.fullName.trim();
  const trimmedAddress = input.addressLine.trim();
  const phoneCheck = validateBangladeshiPhone(input.phoneNumber || '');

  const fullNameError =
    trimmedName.length < 2 ? 'Please enter the recipient’s full name.' : null;
  const phoneError = phoneCheck.valid
    ? null
    : phoneCheck.error || 'Please enter a valid 11-digit Bangladeshi mobile number.';
  const addressError =
    trimmedAddress.length < 6
      ? 'Please enter a complete house, road, and Dhaka area address.'
      : null;

  return {
    valid: !fullNameError && !phoneError && !addressError,
    fullNameError,
    phoneError,
    addressError,
    normalizedPhone: phoneCheck.normalized,
  };
}
