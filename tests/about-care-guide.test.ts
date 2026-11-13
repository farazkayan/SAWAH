import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('SAWAH — About Page Frame Care Guide Verification', () => {
  const rootDir = process.cwd();
  const aboutPath = path.resolve(rootDir, 'src/pages/AboutPage.tsx');
  const careGuideAssetPath = path.resolve(
    rootDir,
    'public/assets/aistudio/Do_not_use_water__alcohol__oranycleaningagents_on_the_frame_or_acrylic_surface._Clean_only_with_a_soft__dry_microfiber_cloth._Keep_away_from_direct_sunlight__heat__and_moisture_to_prevent_damage_o_874347ff.png'
  );

  it('verifies the uploaded Frame Care Guide image exists in public assets', () => {
    assert.strictEqual(fs.existsSync(careGuideAssetPath), true);
  });

  it('verifies AboutPage embeds the exact uploaded asset upright with rotated A4 aspect ratio', () => {
    const content = fs.readFileSync(aboutPath, 'utf-8');
    assert.strictEqual(
      content.includes(
        'src="/assets/aistudio/Do_not_use_water__alcohol__oranycleaningagents_on_the_frame_or_acrylic_surface._Clean_only_with_a_soft__dry_microfiber_cloth._Keep_away_from_direct_sunlight__heat__and_moisture_to_prevent_damage_o_874347ff.png"'
      ),
      true,
      'AboutPage must reference the updated Frame Care Guide asset'
    );
    assert.strictEqual(
      content.includes('-rotate-90'),
      true,
      'AboutPage must rotate the sideways source PNG -90deg so text reads upright'
    );
    assert.strictEqual(
      content.includes('aspect-[2000/1414]'),
      true,
      'AboutPage container must match the rotated 2000:1414 landscape ratio'
    );
    assert.strictEqual(
      content.includes('w-[70.7%]'),
      true,
      'Rotated image width must be 70.7% (1414/2000) so unrotated height fills 100% width cleanly'
    );
  });
});
