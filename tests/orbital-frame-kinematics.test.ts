import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ORBITAL_STAGES,
  FRAME_SPECS_3D,
  DESKTOP_3D_MIN_WIDTH_PX,
  clamp01,
  segmentProgress,
  getOrbitalStageIndex,
  evaluateOrbitalAssembly,
  shouldEnableDesktop3D,
} from '../src/utils/orbital-frame-kinematics';

describe('SAWAH 3D Orbital Frame Kinematics', () => {
  it('maps scroll progress cleanly across the five choreography phases', () => {
    assert.strictEqual(getOrbitalStageIndex(0.0), 0); // 0-20%: orbit
    assert.strictEqual(getOrbitalStageIndex(0.18), 0);
    assert.strictEqual(getOrbitalStageIndex(0.25), 1); // 20-35%: alignment
    assert.strictEqual(getOrbitalStageIndex(0.50), 2); // 35-65%: assembly
    assert.strictEqual(getOrbitalStageIndex(0.70), 3); // 65-75%: settle + acrylic glaze
    assert.strictEqual(getOrbitalStageIndex(0.90), 4); // 75-100%: move to wall
    assert.strictEqual(ORBITAL_STAGES[4].id, 'wall');
  });

  it('maintains exploded spatial separation during Scene 01 orbit and smoothly reduces orbit amplitude in Alignment', () => {
    const orbitStart = evaluateOrbitalAssembly(0.05, 1.0);
    const alignMid = evaluateOrbitalAssembly(0.28, 1.0);
    const alignEnd = evaluateOrbitalAssembly(0.35, 1.0);

    assert.strictEqual(orbitStart.orbitWeight, 1);
    assert.ok(alignMid.orbitWeight < 1 && alignMid.orbitWeight > 0);
    assert.strictEqual(alignEnd.orbitWeight, 0);

    // Backing remains strictly behind print; acrylic remains strictly in front
    assert.ok(orbitStart.parts.backing.position.z < orbitStart.parts.print.position.z);
    assert.ok(orbitStart.parts.acrylic.position.z > orbitStart.parts.print.position.z);

    // Wall-hanging hook and silver screw orbit visibly separated in upper-right space then align behind backing
    assert.ok(orbitStart.parts.hangingHook.position.x > 1.0);
    assert.ok(orbitStart.parts.hangingHook.position.y > 0.7);
    assert.ok(orbitStart.parts.screw.position.x > orbitStart.parts.hangingHook.position.x);
    assert.ok(orbitStart.parts.screw.position.y < orbitStart.parts.hangingHook.position.y);
    assert.strictEqual(orbitStart.screwScale, 1);
    assert.ok(Math.abs(alignEnd.parts.hangingHook.position.x) < 1e-6);
    assert.ok(Math.abs(alignEnd.parts.screw.position.x) < 1e-6);
    assert.ok(alignEnd.parts.hangingHook.position.z < alignEnd.parts.backing.position.z);
    assert.ok(alignEnd.parts.screw.position.z < alignEnd.parts.hangingHook.position.z);

    // Rails stay radially separated during orbit and alignment
    assert.ok(orbitStart.parts.topRail.position.y > FRAME_SPECS_3D.outerHeight / 2);
    assert.ok(orbitStart.parts.bottomRail.position.y < -FRAME_SPECS_3D.outerHeight / 2);
    assert.ok(alignEnd.parts.leftRail.position.x < -FRAME_SPECS_3D.outerWidth / 2);
    assert.ok(alignEnd.parts.rightRail.position.x > FRAME_SPECS_3D.outerWidth / 2);
  });

  it('converges all 8 physical components into flush ISO A4 frame geometry at assembly completion', () => {
    const assembled = evaluateOrbitalAssembly(0.65, 2.5);
    const { outerWidth: W, outerHeight: H, railWidth: R } = FRAME_SPECS_3D;

    assert.strictEqual(assembled.assemblyProgress, 1);
    assert.strictEqual(assembled.parts.print.position.z, 0);
    assert.ok(assembled.parts.backing.position.z < 0);
    assert.ok(assembled.parts.acrylic.position.z > 0);

    // Hanging hook and silver screw seat flush onto upper rear of the backing board with zero residual tilt
    assert.ok(Math.abs(assembled.parts.hangingHook.position.x) < 1e-6);
    assert.ok(assembled.parts.hangingHook.position.y > 0.5);
    assert.ok(assembled.parts.hangingHook.position.z < assembled.parts.backing.position.z);
    assert.ok(Math.abs(assembled.parts.hangingHook.rotation.x) < 1e-6);
    assert.ok(Math.abs(assembled.parts.hangingHook.rotation.y) < 1e-6);
    assert.ok(Math.abs(assembled.parts.hangingHook.rotation.z) < 1e-6);

    assert.strictEqual(assembled.screwScale, 1);

    assert.ok(Math.abs(assembled.parts.screw.position.x) < 1e-6);
    assert.ok(Math.abs(assembled.parts.screw.position.y - (assembled.parts.hangingHook.position.y - 0.024)) < 1e-6);
    assert.ok(Math.abs(assembled.parts.screw.position.z - assembled.parts.hangingHook.position.z) < 1e-6);
    assert.ok(Math.abs(assembled.parts.screw.rotation.x) < 1e-6);
    assert.ok(Math.abs(assembled.parts.screw.rotation.y) < 1e-6);
    assert.ok(Math.abs(assembled.parts.screw.rotation.z) < 1e-6);

    // Verify exact rail alignment matching outer ISO A4 dimensions with zero mitre gap
    assert.ok(Math.abs(assembled.parts.topRail.position.y - (H / 2 - R / 2)) < 1e-6);
    assert.ok(Math.abs(assembled.parts.bottomRail.position.y + (H / 2 - R / 2)) < 1e-6);
    assert.ok(Math.abs(assembled.parts.leftRail.position.x + (W / 2 - R / 2)) < 1e-6);
    assert.ok(Math.abs(assembled.parts.rightRail.position.x - (W / 2 - R / 2)) < 1e-6);

    // All rotations settle cleanly to zero in assembled state
    assert.ok(Math.abs(assembled.parts.topRail.rotation.x) < 1e-6);
    assert.ok(Math.abs(assembled.parts.acrylic.rotation.y) < 1e-6);
    assert.ok(Math.abs(assembled.parts.backing.rotation.y) < 1e-6);
  });

  it('catches acrylic specular sheen after assembly and mounts the exact continuous frame flush on the wall at 1.0', () => {
    const glazePeak = evaluateOrbitalAssembly(0.71, 0);
    assert.ok(glazePeak.acrylicSheen > 0.5, 'Acrylic light reflection should brighten around 65-75% scroll');

    const mounted = evaluateOrbitalAssembly(1.0, 0);
    assert.strictEqual(mounted.wallProgress, 1);
    assert.strictEqual(mounted.wallBackdropOpacity, 1);
    assert.ok(Math.abs(mounted.assemblyGroup.rotation.x) < 1e-6);
    assert.ok(Math.abs(mounted.assemblyGroup.rotation.y) < 1e-6);
    assert.ok(mounted.assemblyGroup.position.z < -2.0, 'Frame should move backward to wall depth');
  });

  it('clamps out-of-range inputs and supports smooth reverse scrubbing', () => {
    assert.strictEqual(clamp01(-0.5), 0);
    assert.strictEqual(clamp01(2.5), 1);
    assert.strictEqual(clamp01(Number.NaN), 0);
    assert.ok(Math.abs(segmentProgress(0.5, 0.2, 0.8) - 0.5) < 1e-6);

    const forward = evaluateOrbitalAssembly(0.45, 0);
    const reverse = evaluateOrbitalAssembly(0.45, 0);
    assert.deepStrictEqual(forward, reverse);
  });

  it('restricts 3D WebGL experience exclusively to desktop environments with fine pointer, hover, motion, and WebGL', () => {
    assert.strictEqual(DESKTOP_3D_MIN_WIDTH_PX, 1024);

    // Desktop laptop / monitor with mouse + hover + motion + WebGL -> enabled
    assert.strictEqual(
      shouldEnableDesktop3D({
        viewportWidth: 1440,
        hasFinePointer: true,
        canHover: true,
        prefersReducedMotion: false,
        hasWebGL: true,
      }),
      true
    );

    // Phone (narrow viewport, coarse touch) -> disabled
    assert.strictEqual(
      shouldEnableDesktop3D({
        viewportWidth: 390,
        hasFinePointer: false,
        canHover: false,
        prefersReducedMotion: false,
        hasWebGL: true,
      }),
      false
    );

    // Large Tablet (e.g. iPad Pro 1024px–1366px with touch/no-hover) -> disabled!
    assert.strictEqual(
      shouldEnableDesktop3D({
        viewportWidth: 1024,
        hasFinePointer: false,
        canHover: false,
        prefersReducedMotion: false,
        hasWebGL: true,
      }),
      false
    );
    assert.strictEqual(
      shouldEnableDesktop3D({
        viewportWidth: 1366,
        hasFinePointer: false,
        canHover: true,
        prefersReducedMotion: false,
        hasWebGL: true,
      }),
      false
    );

    // Desktop resized below threshold -> disabled
    assert.strictEqual(
      shouldEnableDesktop3D({
        viewportWidth: 900,
        hasFinePointer: true,
        canHover: true,
        prefersReducedMotion: false,
        hasWebGL: true,
      }),
      false
    );

    // Desktop with prefers-reduced-motion -> disabled
    assert.strictEqual(
      shouldEnableDesktop3D({
        viewportWidth: 1440,
        hasFinePointer: true,
        canHover: true,
        prefersReducedMotion: true,
        hasWebGL: true,
      }),
      false
    );

    // Desktop without WebGL -> disabled
    assert.strictEqual(
      shouldEnableDesktop3D({
        viewportWidth: 1440,
        hasFinePointer: true,
        canHover: true,
        prefersReducedMotion: false,
        hasWebGL: false,
      }),
      false
    );
  });

  it('verifies OrbitalFrameExperience gates LazyOrbitalFrameCanvas strictly behind desktop capability and HomePage mounts recovered features', () => {
    const expContent = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/home/OrbitalFrameExperience.tsx'),
      'utf-8'
    );
    const homeContent = fs.readFileSync(
      path.resolve(process.cwd(), 'src/pages/HomePage.tsx'),
      'utf-8'
    );

    assert.ok(expContent.includes("(pointer: fine)"));
    assert.ok(expContent.includes("(hover: hover)"));
    assert.ok(expContent.includes("(prefers-reduced-motion: reduce)"));
    assert.ok(expContent.includes('StaticWallFramePresentation'));
    assert.strictEqual(expContent.includes('LightweightFrameSequence'), false);

    assert.ok(homeContent.includes('<EditorialMarquee />'));
    assert.ok(homeContent.includes('<PictureRailGallery'));
    assert.ok(homeContent.includes('<HeroShowcase'));
    assert.ok(homeContent.includes('<OrbitalFrameExperience />'));
  });
});
