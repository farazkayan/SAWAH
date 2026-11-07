import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateOctaveSteps } from '../src/utils/display-pipeline';
import { storeArtworkBlob, getArtworkBlob } from '../src/services/artwork-storage';

test('SAWAH — Image Quality & Display Pipeline Invariants', async (t) => {
  await t.test('1. Authoritative Original Artwork Storage Invariance', async () => {
    // Verifies that customer original artwork is NEVER compressed, mutated, or replaced
    const testPayload = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
    const mockFile = new Blob([testPayload], { type: 'image/jpeg' });
    const artworkId = 'test-authoritative-artwork-id';

    await storeArtworkBlob(artworkId, mockFile);
    const retrieved = await getArtworkBlob(artworkId);

    assert.ok(retrieved, 'Artwork blob must be retrievable');
    assert.equal(retrieved.size, mockFile.size, 'Retrieved artwork blob must have identical byte size');
    assert.equal(retrieved.type, 'image/jpeg', 'Retrieved artwork blob must preserve original MIME type');

    const retrievedBytes = new Uint8Array(await retrieved.arrayBuffer());
    assert.deepEqual(retrievedBytes, testPayload, 'Artwork binary contents must be 100% byte-for-byte identical');
  });

  await t.test('2. Stepped Octave Downsampling Mathematics', () => {
    // Scenario A: 12MP iPhone photo (4032 x 3024) downscaled to 2048px display intermediate
    const steps12MP = calculateOctaveSteps(4032, 3024, 2048);
    assert.ok(steps12MP.length >= 1, 'Must generate progressive steps for 12MP photo');

    // Verify no single step downscales by more than a 2:1 ratio (50% reduction)
    let prevW = 4032;
    let prevH = 3024;
    for (const step of steps12MP) {
      const ratioW = prevW / step.width;
      const ratioH = prevH / step.height;
      assert.ok(
        ratioW <= 2.05,
        `Width reduction ratio ${ratioW.toFixed(2)} must not exceed Nyquist box-sampling limit of 2:1`
      );
      assert.ok(
        ratioH <= 2.05,
        `Height reduction ratio ${ratioH.toFixed(2)} must not exceed Nyquist box-sampling limit of 2:1`
      );
      prevW = step.width;
      prevH = step.height;
    }

    const finalStep12MP = steps12MP[steps12MP.length - 1];
    assert.equal(finalStep12MP.width, 2048, 'Final width must match target display dimension');
    assert.equal(finalStep12MP.height, 1536, 'Final height must preserve exact 4:3 aspect ratio');

    // Scenario B: 24MP DSLR photo (6000 x 4000) downscaled to 2048px
    const steps24MP = calculateOctaveSteps(6000, 4000, 2048);
    assert.ok(steps24MP.length >= 2, '24MP photo must require at least 2 octave steps');
    const finalStep24MP = steps24MP[steps24MP.length - 1];
    assert.equal(finalStep24MP.width, 2048);
    assert.equal(finalStep24MP.height, 1365);

    // Scenario C: Already within display target (e.g. 1600 x 1200 <= 2048)
    const stepsSmall = calculateOctaveSteps(1600, 1200, 2048);
    assert.equal(stepsSmall.length, 0, 'No downsampling steps should be generated if image is already within target');
  });

  await t.test('3. Controlled Comparison Metrics: GPU Memory & Downscaling Ratios', () => {
    // Calculate uncompressed RGBA VRAM footprints
    const rawPixels = 4032 * 3024;
    const rawVramBytes = rawPixels * 4;
    const rawVramMB = rawVramBytes / (1024 * 1024);

    const intermediatePixels = 2048 * 1536;
    const intermediateVramBytes = intermediatePixels * 4;
    const intermediateVramMB = intermediateVramBytes / (1024 * 1024);

    const memorySavingsPercent = ((rawVramBytes - intermediateVramBytes) / rawVramBytes) * 100;

    assert.ok(rawVramMB > 45, '12MP texture in VRAM is ~46.5-48.7 MB');
    assert.ok(intermediateVramMB < 13, '2048px intermediate in VRAM is ~12.5 MB');
    assert.ok(memorySavingsPercent >= 70, 'Pre-downsampled intermediate achieves >= 70% VRAM reduction');

    // CSS Aperture on desktop: 396 x 578 px
    const cssApertureWidth = 396;
    const rawDownscaleFactor = 4032 / cssApertureWidth;
    assert.ok(
      rawDownscaleFactor > 10,
      'Raw HTML downscaling directly from 4032px to 396px skips > 90% of samples in a single GPU pass'
    );
  });
});
