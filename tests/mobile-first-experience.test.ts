import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CUSTOM_FRAME_STEPS,
  getNextStudioStep,
  getPrevStudioStep,
  canAdvanceStudioStep,
  clampGalleryIndex,
  formatDimensionsSummary,
  validateCheckoutFields,
} from '../src/utils/mobile-studio';

describe('SAWAH Mobile-First Studio & Checkout Utilities', () => {
  it('defines 3 sequential Custom Studio mobile steps with valid transitions', () => {
    assert.strictEqual(CUSTOM_FRAME_STEPS.length, 3);
    assert.strictEqual(CUSTOM_FRAME_STEPS[0].id, 'photo');
    assert.strictEqual(CUSTOM_FRAME_STEPS[1].id, 'frame');
    assert.strictEqual(CUSTOM_FRAME_STEPS[2].id, 'adjust');

    assert.strictEqual(canAdvanceStudioStep('photo', false), false);
    assert.strictEqual(canAdvanceStudioStep('photo', true), true);
    assert.strictEqual(canAdvanceStudioStep('frame', true), true);

    assert.strictEqual(getNextStudioStep('photo'), 'frame');
    assert.strictEqual(getNextStudioStep('frame'), 'adjust');
    assert.strictEqual(getNextStudioStep('adjust'), 'adjust');

    assert.strictEqual(getPrevStudioStep('adjust'), 'frame');
    assert.strictEqual(getPrevStudioStep('frame'), 'photo');
    assert.strictEqual(getPrevStudioStep('photo'), 'photo');
  });

  it('clamps mobile rail gallery index cleanly across bounds', () => {
    assert.strictEqual(clampGalleryIndex(-3, 5), 0);
    assert.strictEqual(clampGalleryIndex(2, 5), 2);
    assert.strictEqual(clampGalleryIndex(99, 5), 4);
    assert.strictEqual(clampGalleryIndex(0, 0), 0);
    assert.strictEqual(clampGalleryIndex(Number.NaN, 4), 0);
  });

  it('formats ISO A4 physical dimensions by orientation', () => {
    assert.strictEqual(formatDimensionsSummary('portrait'), '210 × 297 mm');
    assert.strictEqual(formatDimensionsSummary('landscape'), '297 × 210 mm');
  });

  it('validates checkout fields inline with normalized Bangladeshi phone format', () => {
    const empty = validateCheckoutFields({
      fullName: '',
      phoneNumber: '',
      addressLine: '',
    });
    assert.strictEqual(empty.valid, false);
    assert.ok(empty.fullNameError);
    assert.ok(empty.phoneError);
    assert.ok(empty.addressError);

    const invalidPhone = validateCheckoutFields({
      fullName: 'Faraz Rahman',
      phoneNumber: '12345',
      addressLine: 'House 14, Road 7, Banani',
    });
    assert.strictEqual(invalidPhone.valid, false);
    assert.strictEqual(invalidPhone.fullNameError, null);
    assert.ok(invalidPhone.phoneError);
    assert.strictEqual(invalidPhone.addressError, null);

    const validResult = validateCheckoutFields({
      fullName: 'Faraz Rahman',
      phoneNumber: '+880 1712-345678',
      addressLine: 'House 14, Road 7, Banani',
    });
    assert.strictEqual(validResult.valid, true);
    assert.strictEqual(validResult.fullNameError, null);
    assert.strictEqual(validResult.phoneError, null);
    assert.strictEqual(validResult.addressError, null);
    assert.strictEqual(validResult.normalizedPhone, '01712345678');
  });

  it('verifies responsive AVIF/WebP editorial assets exist on disk', () => {
    const editorialDir = path.resolve(process.cwd(), 'public/images/editorial');
    const expectedFiles = [
      'editorial-print-480.avif',
      'editorial-print-480.webp',
      'editorial-print-900.avif',
      'editorial-print-900.webp',
      'custom-studio-480.avif',
      'custom-studio-480.webp',
      'custom-studio-900.avif',
      'custom-studio-900.webp',
      'care-guide-480.webp',
      'care-guide-960.webp',
    ];
    for (const file of expectedFiles) {
      assert.strictEqual(
        fs.existsSync(path.join(editorialDir, file)),
        true,
        `Missing optimized editorial image: ${file}`
      );
    }
  });
});
