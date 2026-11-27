export type OrbitalStageId = 'components' | 'alignment' | 'assembly' | 'glaze' | 'wall';

export const DESKTOP_3D_MIN_WIDTH_PX = 1024;

export interface Desktop3DCapabilitySignals {
  viewportWidth: number;
  hasFinePointer: boolean;
  canHover: boolean;
  prefersReducedMotion: boolean;
  hasWebGL: boolean;
}

/**
 * Pure multi-signal gate ensuring the Three.js 3D frame assembly runs ONLY on
 * true desktop environments (wide viewport + fine cursor + hover + motion allowed + WebGL).
 * Mobile phones, tablets (even 1024px+ touch devices), and reduced-motion users
 * always evaluate to false so WebGL assets are never loaded or initialized.
 */
export function shouldEnableDesktop3D(signals: Desktop3DCapabilitySignals): boolean {
  if (!Number.isFinite(signals.viewportWidth)) return false;
  if (signals.viewportWidth < DESKTOP_3D_MIN_WIDTH_PX) return false;
  if (!signals.hasFinePointer || !signals.canHover) return false;
  if (signals.prefersReducedMotion) return false;
  return Boolean(signals.hasWebGL);
}

let cachedWebGLSupport: boolean | null = null;

/**
 * Lightweight synchronous probe for WebGL context support. Cached once per
 * session and only invoked after viewport/pointer/motion desktop checks pass.
 */
export function checkWebGLAvailability(): boolean {
  if (cachedWebGLSupport !== null) return cachedWebGLSupport;
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    cachedWebGLSupport = Boolean(gl);
    return cachedWebGLSupport;
  } catch {
    cachedWebGLSupport = false;
    return false;
  }
}

export interface OrbitalStageMeta {
  id: OrbitalStageId;
  indexLabel: string;
  title: string;
  headline: string;
  description: string;
}

export const ORBITAL_STAGES: OrbitalStageMeta[] = [
  {
    id: 'components',
    indexLabel: '01 / THE COMPONENTS',
    title: 'Disassembled Precision',
    headline: 'Every detail has a place.',
    description:
      'Four mitred ISO A4 rails, a rigid archival backing board, brass hanging hardware, a photographic print, and a 2mm clear acrylic pane.',
  },
  {
    id: 'alignment',
    indexLabel: '01 / THE COMPONENTS',
    title: 'Spatial Alignment',
    headline: 'Every detail has a place.',
    description:
      'Each component slows its orbit and locks onto its architectural axis before assembly begins.',
  },
  {
    id: 'assembly',
    indexLabel: '02 / THE ASSEMBLY',
    title: 'Joining the Profile',
    headline: 'Built around the photograph.',
    description:
      'The backing seals behind the print, the hanging hook mounts cleanly to the rear, the matte charcoal rails meet at 45° mitres, and clear acrylic locks in front.',
  },
  {
    id: 'glaze',
    indexLabel: '02 / THE ASSEMBLY',
    title: 'Crystal Acrylic Glazing',
    headline: 'Built around the photograph.',
    description:
      'Shatterproof 2mm optical acrylic settles into the front rabbet—protecting the photograph with crisp clarity.',
  },
  {
    id: 'wall',
    indexLabel: '03 / THE FINAL PLACE',
    title: 'Hung in Natural Light',
    headline: 'Some moments deserve a place of their own.',
    description:
      'Handcrafted and assembled with care in Dhaka, arriving with a pre-installed wall hook—ready to hang in natural light.',
  },
];

export const FRAME_SPECS_3D = {
  outerWidth: 2.10, // 210 mm
  outerHeight: 2.97, // 297 mm
  railWidth: 0.16, // 20 mm face ratio
  railDepth: 0.24, // 24 mm architectural depth ratio
  printWidth: 1.82,
  printHeight: 2.69,
  printDepth: 0.022,
  backingWidth: 1.98,
  backingHeight: 2.85,
  backingDepth: 0.046,
  acrylicWidth: 1.82,
  acrylicHeight: 2.69,
  acrylicDepth: 0.018,
} as const;

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface ComponentPose {
  position: Vec3Tuple;
  rotation: Vec3Tuple;
}

export interface OrbitalAssemblyState {
  stage: OrbitalStageMeta;
  stageIndex: number;
  orbitWeight: number;
  alignmentProgress: number;
  assemblyProgress: number;
  acrylicSheen: number;
  wallProgress: number;
  wallBackdropOpacity: number;
  screwScale: number;
  assemblyGroup: ComponentPose & { scale: number };
  camera: {
    position: Vec3Tuple;
    lookAt: Vec3Tuple;
  };
  parts: {
    print: ComponentPose;
    backing: ComponentPose;
    hangingHook: ComponentPose;
    screw: ComponentPose;
    acrylic: ComponentPose;
    topRail: ComponentPose;
    bottomRail: ComponentPose;
    leftRail: ComponentPose;
    rightRail: ComponentPose;
  };
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function segmentProgress(p: number, start: number, end: number): number {
  if (end <= start) return p >= end ? 1 : 0;
  return clamp01((p - start) / (end - start));
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function getOrbitalStageIndex(progress: number): number {
  const p = clamp01(progress);
  if (p < 0.20) return 0;
  if (p < 0.35) return 1;
  if (p < 0.65) return 2;
  if (p < 0.75) return 3;
  return 4;
}

/**
 * Pure, deterministic kinematic solver for the complete scroll-scrubbed
 * orbital frame assembly and wall placement transition.
 *
 * Scroll choreography:
 *   0.00 - 0.20 : Components float in coordinated 3D orbital paths
 *   0.20 - 0.35 : Orbital motion slows smoothly, parts align onto structural axes
 *   0.35 - 0.65 : Mechanically staggered convergence (backing -> rails -> acrylic)
 *   0.65 - 0.75 : Completed frame settles and acrylic glazing catches specular light
 *   0.75 - 1.00 : Same continuous 3D frame moves back and mounts onto sunlit wall
 */
export function evaluateOrbitalAssembly(
  scrollProgress: number,
  elapsedTime = 0
): OrbitalAssemblyState {
  const p = clamp01(scrollProgress);
  const stageIndex = getOrbitalStageIndex(p);
  const stage = ORBITAL_STAGES[stageIndex];

  // Phase curves
  const alignT = easeInOutCubic(segmentProgress(p, 0.20, 0.35));
  const orbitWeight = 1 - alignT;

  // Individual non-intersecting mechanical assembly curves (0.35 -> 0.65)
  const backingJoinT = easeOutCubic(segmentProgress(p, 0.35, 0.48));
  const railsJoinT = easeOutCubic(segmentProgress(p, 0.40, 0.58));
  const hookJoinT = easeOutCubic(segmentProgress(p, 0.44, 0.60));
  const screwJoinT = easeOutCubic(segmentProgress(p, 0.48, 0.63));
  const acrylicJoinT = easeOutCubic(segmentProgress(p, 0.52, 0.65));
  const overallAssemblyT = easeInOutCubic(segmentProgress(p, 0.35, 0.65));

  // Acrylic glazing specular sweep (0.65 -> 0.75)
  const glazeT = segmentProgress(p, 0.65, 0.75);
  const acrylicSheen =
    p >= 0.64 && p <= 0.85
      ? Math.sin(Math.min(1, segmentProgress(p, 0.64, 0.78)) * Math.PI) * 0.85 +
        0.15 * easeOutCubic(glazeT)
      : p > 0.85
      ? 0.15
      : 0;

  // Wall mount travel (0.75 -> 1.00)
  const wallT = easeInOutCubic(segmentProgress(p, 0.75, 1.0));
  const wallBackdropOpacity = easeInOutCubic(segmentProgress(p, 0.66, 0.82));

  // Assembled local coordinates relative to frame group center
  const { outerWidth: W, outerHeight: H, railWidth: R } = FRAME_SPECS_3D;
  const topY = H / 2 - R / 2;
  const bottomY = -(H / 2 - R / 2);
  const leftX = -(W / 2 - R / 2);
  const rightX = W / 2 - R / 2;

  // Gentle synchronized orbital motion (zero random spinning)
  const t = elapsedTime * 0.55;
  const orbitAmp = orbitWeight;

  // Central Photograph: calm anchor with minimal breathing pitch in Scene 01
  const printPose: ComponentPose = {
    position: {
      x: 0,
      y: Math.sin(t) * 0.03 * orbitAmp,
      z: 0,
    },
    rotation: {
      x: Math.cos(t * 0.7) * 0.03 * orbitAmp,
      y: Math.sin(t * 0.8) * 0.08 * orbitAmp,
      z: 0,
    },
  };

  // Backing Board (starts behind-left in Z/X with subtle lateral arc -> aligns directly behind -> seats at z = -0.044)
  const backingOrbitPos: Vec3Tuple = {
    x: -0.78 * orbitAmp + Math.sin(t + 1.1) * 0.14 * orbitAmp,
    y: -0.20 * orbitAmp + Math.cos(t * 0.8 + 0.5) * 0.10 * orbitAmp,
    z: -1.15 - Math.cos(t + 0.4) * 0.14 * orbitAmp,
  };
  const backingAlignedPos: Vec3Tuple = { x: 0, y: 0, z: -0.95 };
  const backingAssembledPos: Vec3Tuple = { x: 0, y: 0, z: -0.044 };
  const backingPrePos = {
    x: lerp(backingOrbitPos.x, backingAlignedPos.x, alignT),
    y: lerp(backingOrbitPos.y, backingAlignedPos.y, alignT),
    z: lerp(backingOrbitPos.z, backingAlignedPos.z, alignT),
  };
  const backingPose: ComponentPose = {
    position: {
      x: lerp(backingPrePos.x, backingAssembledPos.x, backingJoinT),
      y: lerp(backingPrePos.y, backingAssembledPos.y, backingJoinT),
      z: lerp(backingPrePos.z, backingAssembledPos.z, backingJoinT),
    },
    rotation: {
      x: lerp(0.14 * orbitAmp, 0, Math.max(alignT, backingJoinT)),
      y: lerp(-0.34 * orbitAmp, 0, Math.max(alignT, backingJoinT)),
      z: lerp(-0.06 * orbitAmp, 0, Math.max(alignT, backingJoinT)),
    },
  };

  // Wall-Hanging Hook Hardware (floats visibly upper-right in orbit -> aligns behind upper center -> mounts flush on rear of backing)
  const hookMountY = FRAME_SPECS_3D.backingHeight * 0.28;
  const hookMountZ = backingAssembledPos.z - FRAME_SPECS_3D.backingDepth / 2 - 0.008;
  const hookOrbitPos: Vec3Tuple = {
    x: 2.08 * orbitAmp + Math.sin(t + 0.35) * 0.08 * orbitAmp,
    y: 1.04 * orbitAmp + Math.cos(t * 0.85) * 0.07 * orbitAmp,
    z: -0.58 - Math.sin(t + 0.9) * 0.10 * orbitAmp,
  };
  const hookAlignedPos: Vec3Tuple = { x: 0, y: hookMountY + 0.24, z: -1.24 };
  const hookAssembledPos: Vec3Tuple = { x: 0, y: hookMountY, z: hookMountZ };
  const hookPrePos = {
    x: lerp(hookOrbitPos.x, hookAlignedPos.x, alignT),
    y: lerp(hookOrbitPos.y, hookAlignedPos.y, alignT),
    z: lerp(hookOrbitPos.z, hookAlignedPos.z, alignT),
  };
  const hookRotDamp = 1 - Math.max(alignT, hookJoinT);
  const hangingHookPose: ComponentPose = {
    position: {
      x: lerp(hookPrePos.x, hookAssembledPos.x, hookJoinT),
      y: lerp(hookPrePos.y, hookAssembledPos.y, hookJoinT),
      z: lerp(hookPrePos.z, hookAssembledPos.z, hookJoinT),
    },
    rotation: {
      x: (0.20 + Math.sin(t * 0.7) * 0.05) * hookRotDamp,
      y: (-0.42 + Math.cos(t * 0.6) * 0.08) * hookRotDamp,
      z: -0.12 * hookRotDamp,
    },
  };

  // Single Silver Screw Hardware (orbits visibly separated below-right of the hook at true 1:1 hardware scale -> aligns behind clasp hole -> threads into hook)
  const screwHoleY = hookMountY - 0.024;
  const screwOrbitPos: Vec3Tuple = {
    x: 2.22 * orbitAmp + Math.cos(t + 1.1) * 0.06 * orbitAmp,
    y: 0.84 * orbitAmp + Math.sin(t * 0.9) * 0.05 * orbitAmp,
    z: -0.44 + Math.sin(t + 0.4) * 0.08 * orbitAmp,
  };
  const screwAlignedPos: Vec3Tuple = { x: 0, y: screwHoleY + 0.24, z: -1.46 };
  const screwAssembledPos: Vec3Tuple = { x: 0, y: screwHoleY, z: hookMountZ };
  const screwPrePos = {
    x: lerp(screwOrbitPos.x, screwAlignedPos.x, alignT),
    y: lerp(screwOrbitPos.y, screwAlignedPos.y, alignT),
    z: lerp(screwOrbitPos.z, screwAlignedPos.z, alignT),
  };
  const screwRotDamp = 1 - Math.max(alignT, screwJoinT);
  const screwTurnZ = p >= 0.48 && p < 0.63 ? Math.PI * 2 * (1 - screwJoinT) : 0;
  const screwScale = 1.0;
  const screwPose: ComponentPose = {
    position: {
      x: lerp(screwPrePos.x, screwAssembledPos.x, screwJoinT),
      y: lerp(screwPrePos.y, screwAssembledPos.y, screwJoinT),
      z: lerp(screwPrePos.z, screwAssembledPos.z, screwJoinT),
    },
    rotation: {
      x: (0.42 + Math.sin(t * 0.8) * 0.08) * screwRotDamp,
      y: (0.72 + Math.cos(t * 0.7) * 0.10) * screwRotDamp,
      z: (-0.34 * screwRotDamp) + screwTurnZ,
    },
  };

  // Acrylic Front Panel (starts forward-right catching light -> aligns ahead -> seats at z = +0.034)
  const acrylicOrbitPos: Vec3Tuple = {
    x: 0.74 * orbitAmp + Math.cos(t + 0.7) * 0.14 * orbitAmp,
    y: 0.18 * orbitAmp + Math.sin(t * 0.9) * 0.10 * orbitAmp,
    z: 1.05 + Math.sin(t + 1.2) * 0.14 * orbitAmp,
  };
  const acrylicAlignedPos: Vec3Tuple = { x: 0, y: 0, z: 0.95 };
  const acrylicAssembledPos: Vec3Tuple = { x: 0, y: 0, z: 0.034 };
  const acrylicPrePos = {
    x: lerp(acrylicOrbitPos.x, acrylicAlignedPos.x, alignT),
    y: lerp(acrylicOrbitPos.y, acrylicAlignedPos.y, alignT),
    z: lerp(acrylicOrbitPos.z, acrylicAlignedPos.z, alignT),
  };
  const acrylicPose: ComponentPose = {
    position: {
      x: lerp(acrylicPrePos.x, acrylicAssembledPos.x, acrylicJoinT),
      y: lerp(acrylicPrePos.y, acrylicAssembledPos.y, acrylicJoinT),
      z: lerp(acrylicPrePos.z, acrylicAssembledPos.z, acrylicJoinT),
    },
    rotation: {
      x: lerp(-0.12 * orbitAmp, 0, Math.max(alignT, acrylicJoinT)),
      y: lerp(0.32 * orbitAmp, 0, Math.max(alignT, acrylicJoinT)),
      z: lerp(0.05 * orbitAmp, 0, Math.max(alignT, acrylicJoinT)),
    },
  };

  // Four Mitred Frame Moulding Rails (Top, Bottom, Left, Right)
  // Exploded orbit positions expand outward along each rail's normal + staged depth lanes
  // so no rail passes through the photo or another rail while converging.
  const railPre = (
    orbitPos: Vec3Tuple,
    alignedPos: Vec3Tuple,
    assembledPos: Vec3Tuple,
    orbitRot: Vec3Tuple
  ): ComponentPose => {
    const stageX = lerp(orbitPos.x, alignedPos.x, alignT);
    const stageY = lerp(orbitPos.y, alignedPos.y, alignT);
    const stageZ = lerp(orbitPos.z, alignedPos.z, alignT);
    const rotDamp = 1 - Math.max(alignT, railsJoinT);

    return {
      position: {
        x: lerp(stageX, assembledPos.x, railsJoinT),
        y: lerp(stageY, assembledPos.y, railsJoinT),
        z: lerp(stageZ, assembledPos.z, railsJoinT),
      },
      rotation: {
        x: orbitRot.x * rotDamp,
        y: orbitRot.y * rotDamp,
        z: orbitRot.z * rotDamp,
      },
    };
  };

  const topRail = railPre(
    {
      x: Math.cos(t) * 0.14 * orbitAmp,
      y: topY + 0.44 + Math.sin(t * 0.8) * 0.08 * orbitAmp,
      z: 0.34 + Math.sin(t + 0.5) * 0.1 * orbitAmp,
    },
    { x: 0, y: topY + 0.34, z: 0.18 },
    { x: 0, y: topY, z: 0 },
    { x: -0.22, y: 0.14 + Math.sin(t) * 0.06, z: -0.05 }
  );

  const bottomRail = railPre(
    {
      x: -Math.cos(t) * 0.14 * orbitAmp,
      y: bottomY - 0.44 - Math.sin(t * 0.8) * 0.08 * orbitAmp,
      z: -0.30 - Math.sin(t + 0.5) * 0.1 * orbitAmp,
    },
    { x: 0, y: bottomY - 0.34, z: -0.16 },
    { x: 0, y: bottomY, z: 0 },
    { x: 0.22, y: -0.14 - Math.sin(t) * 0.06, z: 0.05 }
  );

  const leftRail = railPre(
    {
      x: leftX - 0.56 - Math.sin(t + 1.4) * 0.1 * orbitAmp,
      y: 0.10 * orbitAmp + Math.cos(t * 0.9) * 0.08 * orbitAmp,
      z: 0.28 + Math.cos(t) * 0.1 * orbitAmp,
    },
    { x: leftX - 0.42, y: 0, z: 0.14 },
    { x: leftX, y: 0, z: 0 },
    { x: 0.14, y: 0.26 + Math.cos(t) * 0.05, z: 0.06 }
  );

  const rightRail = railPre(
    {
      x: rightX + 0.56 + Math.sin(t + 1.4) * 0.1 * orbitAmp,
      y: -0.10 * orbitAmp - Math.cos(t * 0.9) * 0.08 * orbitAmp,
      z: -0.26 - Math.cos(t) * 0.1 * orbitAmp,
    },
    { x: rightX + 0.42, y: 0, z: -0.14 },
    { x: rightX, y: 0, z: 0 },
    { x: -0.14, y: -0.26 - Math.cos(t) * 0.05, z: -0.06 }
  );

  // Entire assembly group trajectory:
  // - Scene 01/02: subtle 3/4 exploded view angle offset cleanly right of the top-left caption
  // - Scene 03/03.5: smooth settle facing studio camera
  // - Scene 04: travels back in Z toward plaster wall at z = -2.74 and levels straight against wall
  const inspectYaw = lerp(-0.32, 0.10 * Math.sin(glazeT * Math.PI), overallAssemblyT);
  const inspectPitch = lerp(0.12, 0.03, overallAssemblyT);

  const groupRotY = lerp(inspectYaw, 0, wallT);
  const groupRotX = lerp(inspectPitch, 0, wallT);
  const groupX = lerp(0.34, 0.14, wallT);
  const groupY = lerp(0.02, 0.10, wallT);
  const groupZ = lerp(0, -2.60, wallT);
  const groupScale = lerp(0.95, 0.88, wallT);

  // Coordinated camera pull-back & framing across the continuous scene
  const camZPre = lerp(7.6, 6.4, overallAssemblyT);
  const camZFinal = lerp(camZPre, 5.2, wallT);
  const camX = lerp(0.0, 0.18, wallT);
  const camY = lerp(0.04, 0.08, wallT);

  return {
    stage,
    stageIndex,
    orbitWeight,
    alignmentProgress: alignT,
    assemblyProgress: overallAssemblyT,
    acrylicSheen,
    wallProgress: wallT,
    wallBackdropOpacity,
    screwScale,
    assemblyGroup: {
      position: { x: groupX, y: groupY, z: groupZ },
      rotation: { x: groupRotX, y: groupRotY, z: 0 },
      scale: groupScale,
    },
    camera: {
      position: { x: camX, y: camY, z: camZFinal },
      lookAt: { x: lerp(0.14, 0.06, wallT), y: lerp(0, 0.06, wallT), z: lerp(0, -2.35, wallT) },
    },
    parts: {
      print: printPose,
      backing: backingPose,
      hangingHook: hangingHookPose,
      screw: screwPose,
      acrylic: acrylicPose,
      topRail,
      bottomRail,
      leftRail,
      rightRail,
    },
  };
}
