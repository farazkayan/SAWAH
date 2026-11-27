import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  FRAME_SPECS_3D,
  evaluateOrbitalAssembly,
} from '../../utils/orbital-frame-kinematics';

const FEATURED_PRINT_IMAGE_SRC = '/images/editorial/porsche-gt3rs-a4.webp';

export interface OrbitalFrameCanvasProps {
  /** Normalized scroll progress 0..1 */
  progressRef: React.MutableRefObject<number>;
  /** Current UI dark mode flag */
  isDark: boolean;
  /** Optional fallback trigger if WebGL context cannot initialize */
  onWebGLError?: () => void;
}

/**
 * Generates a subtle 45-degree mitred rail ExtrudeGeometry centered at z = 0
 * around the origin in X/Y, aligned cleanly to ISO A4 outer/inner dimensions.
 */
function createMitredRailGeometry(
  orientation: 'top' | 'bottom' | 'left' | 'right',
  outerWidth: number,
  outerHeight: number,
  railWidth: number,
  railDepth: number
): THREE.ExtrudeGeometry {
  const halfW = outerWidth / 2;
  const halfH = outerHeight / 2;
  const halfR = railWidth / 2;
  const innerHalfW = halfW - railWidth;
  const innerHalfH = halfH - railWidth;

  const shape = new THREE.Shape();

  if (orientation === 'top') {
    shape.moveTo(-halfW, halfR);
    shape.lineTo(halfW, halfR);
    shape.lineTo(innerHalfW, -halfR);
    shape.lineTo(-innerHalfW, -halfR);
    shape.closePath();
  } else if (orientation === 'bottom') {
    shape.moveTo(-innerHalfW, halfR);
    shape.lineTo(innerHalfW, halfR);
    shape.lineTo(halfW, -halfR);
    shape.lineTo(-halfW, -halfR);
    shape.closePath();
  } else if (orientation === 'left') {
    shape.moveTo(-halfR, -halfH);
    shape.lineTo(-halfR, halfH);
    shape.lineTo(halfR, innerHalfH);
    shape.lineTo(halfR, -innerHalfH);
    shape.closePath();
  } else {
    shape.moveTo(-halfR, -innerHalfH);
    shape.lineTo(-halfR, innerHalfH);
    shape.lineTo(halfR, halfH);
    shape.lineTo(halfR, -halfH);
    shape.closePath();
  }

  const extrudeDepth = Math.max(0.04, railDepth - 0.010);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 2,
  });

  // Center depth neatly along z = 0
  geometry.translate(0, 0, -extrudeDepth / 2);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Procedural fine-grain matte charcoal frame moulding textures (subtle longitudinal grain
 * albedo, tactile micro-bump, and 0.78-0.94 matte roughness) so the matte black finish
 * carries rich physical surface depth without ever washing out into grey or silver.
 */
function createMouldingTextureSet(): {
  mapH: THREE.CanvasTexture;
  mapV: THREE.CanvasTexture;
  bumpMapH: THREE.CanvasTexture;
  bumpMapV: THREE.CanvasTexture;
  roughnessMapH: THREE.CanvasTexture;
  roughnessMapV: THREE.CanvasTexture;
} {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (aCtx && bCtx && rCtx) {
    // Deep rich velvet matte black base (resists studio wash-out into charcoal/grey)
    aCtx.fillStyle = '#060706';
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#e6e6e6';
    rCtx.fillRect(0, 0, size, size);

    // Subtle directional architectural timber & satin-matte grain running horizontally along rail
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const len = 14 + Math.random() * 52;
      const thickness = Math.random() > 0.7 ? 1.5 : 1;
      const raised = Math.random() > 0.48;

      aCtx.fillStyle = raised ? 'rgba(17, 18, 16, 0.34)' : 'rgba(1, 1, 1, 0.56)';
      aCtx.fillRect(x, y, len, thickness);
      if (x + len > size) {
        aCtx.fillRect(x - size, y, len, thickness);
      }

      bCtx.fillStyle = raised ? 'rgba(174, 174, 174, 0.34)' : 'rgba(84, 84, 84, 0.36)';
      bCtx.fillRect(x, y, len, thickness);
      if (x + len > size) {
        bCtx.fillRect(x - size, y, len, thickness);
      }

      const rVal = raised ? Math.round(218 + Math.random() * 14) : Math.round(238 + Math.random() * 14);
      rCtx.fillStyle = `rgba(${rVal},${rVal},${rVal},0.50)`;
      rCtx.fillRect(x, y, len, thickness);
      if (x + len > size) {
        rCtx.fillRect(x - size, y, len, thickness);
      }
    }

    // Fine micro-matte mineral stipple across surface
    for (let i = 0; i < 4800; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const raised = Math.random() > 0.5;
      aCtx.fillStyle = raised ? 'rgba(15, 16, 14, 0.22)' : 'rgba(1, 1, 1, 0.34)';
      aCtx.fillRect(x, y, 1.5, 1.5);
      bCtx.fillStyle = raised ? 'rgba(160, 160, 160, 0.24)' : 'rgba(94, 94, 94, 0.26)';
      bCtx.fillRect(x, y, 1.5, 1.5);
      const rVal = Math.round(224 + Math.random() * 22);
      rCtx.fillStyle = `rgba(${rVal},${rVal},${rVal},0.36)`;
      rCtx.fillRect(x, y, 2, 2);
    }
  }

  const configureTex = (canvas: HTMLCanvasElement, isColor: boolean, rotated: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.85, 0.85);
    if (rotated) {
      tex.center.set(0.5, 0.5);
      tex.rotation = Math.PI / 2;
    }
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    return tex;
  };

  return {
    mapH: configureTex(albedoCanvas, true, false),
    mapV: configureTex(albedoCanvas, true, true),
    bumpMapH: configureTex(bumpCanvas, false, false),
    bumpMapV: configureTex(bumpCanvas, false, true),
    roughnessMapH: configureTex(roughCanvas, false, false),
    roughnessMapV: configureTex(roughCanvas, false, true),
  };
}

/**
 * Procedural darker compressed crushed-wood / MDF hardboard backing textures
 * (interlocking pressed wood fibers, resinous lignin flecks, tactile bump & roughness maps).
 */
function createBackingBoardTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 724;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const aCtx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d');

  if (aCtx && bCtx && rCtx) {
    // Rich medium-dark compressed wood / Masonite MDF base gradient
    const baseGrad = aCtx.createLinearGradient(0, 0, w, h);
    baseGrad.addColorStop(0, '#7E5E47');
    baseGrad.addColorStop(0.5, '#6D4F3B');
    baseGrad.addColorStop(1, '#5D4230');
    aCtx.fillStyle = baseGrad;
    aCtx.fillRect(0, 0, w, h);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, w, h);

    rCtx.fillStyle = '#d6d6d6';
    rCtx.fillRect(0, 0, w, h);

    // 1. Subtle pressed-density clouds from heat/pressure platen curing
    for (let i = 0; i < 24; i++) {
      const cx = Math.random() * w;
      const cy = Math.random() * h;
      const rad = 75 + Math.random() * 140;
      const grad = aCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      const lighter = i % 2 === 0;
      grad.addColorStop(0, lighter ? 'rgba(148, 114, 86, 0.16)' : 'rgba(58, 39, 26, 0.18)');
      grad.addColorStop(1, 'rgba(109, 79, 59, 0)');
      aCtx.fillStyle = grad;
      aCtx.fillRect(0, 0, w, h);
    }

    // 2. Compressed crushed wood chips & short interlocking wood fibers
    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const len = 2.5 + Math.random() * 8.5;
      const thick = 0.9 + Math.random() * 1.4;
      const angle = (Math.random() - 0.5) * Math.PI * 0.9;
      const toneRoll = Math.random();

      aCtx.save();
      aCtx.translate(x, y);
      aCtx.rotate(angle);
      if (toneRoll < 0.34) {
        aCtx.fillStyle = 'rgba(156, 120, 90, 0.34)'; // light crushed pine fiber
      } else if (toneRoll < 0.68) {
        aCtx.fillStyle = 'rgba(116, 84, 60, 0.32)'; // mid warm wood fiber
      } else {
        aCtx.fillStyle = 'rgba(52, 34, 22, 0.36)'; // darker compressed resinous fiber
      }
      aCtx.fillRect(-len / 2, -thick / 2, len, thick);
      aCtx.restore();

      bCtx.save();
      bCtx.translate(x, y);
      bCtx.rotate(angle);
      bCtx.fillStyle = toneRoll < 0.5 ? 'rgba(176, 176, 176, 0.34)' : 'rgba(82, 82, 82, 0.34)';
      bCtx.fillRect(-len / 2, -thick / 2, len, thick);
      bCtx.restore();

      rCtx.save();
      rCtx.translate(x, y);
      rCtx.rotate(angle);
      const rVal = toneRoll < 0.34 ? 196 : 232;
      rCtx.fillStyle = `rgba(${rVal},${rVal},${rVal},0.38)`;
      rCtx.fillRect(-len / 2, -thick / 2, len, thick);
      rCtx.restore();
    }

    // 3. Fine crushed sawdust / pressed wood-pulp granularity & pores
    for (let i = 0; i < 9000; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const sz = 1 + Math.random() * 1.6;
      const roll = Math.random();
      aCtx.fillStyle =
        roll < 0.38
          ? 'rgba(164, 128, 96, 0.24)'
          : roll < 0.72
          ? 'rgba(84, 58, 40, 0.24)'
          : 'rgba(42, 27, 17, 0.28)';
      aCtx.fillRect(x, y, sz, sz);

      bCtx.fillStyle = roll < 0.5 ? 'rgba(168, 168, 168, 0.28)' : 'rgba(88, 88, 88, 0.30)';
      bCtx.fillRect(x, y, sz, sz);
    }

    // 4. Clean sawn compressed-wood perimeter edge darkening
    aCtx.strokeStyle = 'rgba(44, 29, 19, 0.48)';
    aCtx.lineWidth = 4;
    aCtx.strokeRect(2, 2, w - 4, h - 4);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  return { map, bumpMap, roughnessMap };
}

/**
 * Procedural warm sunlit gallery plaster texture with natural afternoon diagonal window light.
 */
function createSunlitPlasterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Base warm limewash plaster wall
    const baseGrad = ctx.createLinearGradient(0, 0, 1024, 768);
    baseGrad.addColorStop(0, '#EBE3D5');
    baseGrad.addColorStop(0.55, '#DFD6C6');
    baseGrad.addColorStop(1, '#CFC4B1');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 1024, 768);

    // Afternoon diagonal sunlight window wash across the center wall
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(120, 80);
    ctx.lineTo(590, 80);
    ctx.lineTo(840, 650);
    ctx.lineTo(270, 650);
    ctx.closePath();
    const sunGrad = ctx.createLinearGradient(160, 90, 740, 580);
    sunGrad.addColorStop(0, 'rgba(255, 251, 240, 0.72)');
    sunGrad.addColorStop(0.5, 'rgba(255, 246, 224, 0.34)');
    sunGrad.addColorStop(1, 'rgba(255, 242, 214, 0.0)');
    ctx.fillStyle = sunGrad;
    ctx.fill();
    ctx.restore();

    // Subtle organic limewash plaster grain
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * 1024;
      const y = Math.random() * 768;
      const alpha = 0.015 + Math.random() * 0.024;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(80,72,58,${alpha})`;
      ctx.fillRect(x, y, 2 + Math.random() * 4, 2 + Math.random() * 3);
    }

    // Subtle lower architectural chair-rail shadow line visible inside bottom third of Scene 04
    ctx.fillStyle = 'rgba(31, 33, 29, 0.065)';
    ctx.fillRect(0, 514, 1024, 2);
    ctx.fillStyle = 'rgba(196, 186, 168, 0.22)';
    ctx.fillRect(0, 516, 1024, 252);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Procedural architectural dark gallery plaster wall with soft overhead gallery spotlight
 * so the matte-black frame silhouette and drop-shadow remain distinct in dark theme.
 */
function createDarkPlasterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Deep architectural matte charcoal-slate limewash base (calibrated for key + hemi lighting)
    const baseGrad = ctx.createLinearGradient(0, 0, 1024, 768);
    baseGrad.addColorStop(0, '#161714');
    baseGrad.addColorStop(0.55, '#121311');
    baseGrad.addColorStop(1, '#0E0F0D');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 1024, 768);

    // Subtle diagonal afternoon architectural gallery light beam
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(140, 60);
    ctx.lineTo(620, 60);
    ctx.lineTo(860, 670);
    ctx.lineTo(290, 670);
    ctx.closePath();
    const beamGrad = ctx.createLinearGradient(180, 90, 740, 580);
    beamGrad.addColorStop(0, 'rgba(245, 240, 220, 0.055)');
    beamGrad.addColorStop(0.5, 'rgba(245, 240, 220, 0.022)');
    beamGrad.addColorStop(1, 'rgba(245, 240, 220, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fill();
    ctx.restore();

    // Soft warm gallery spotlight halo behind the hanging frame so black rails stay distinct
    const spotGrad = ctx.createRadialGradient(512, 345, 36, 512, 365, 420);
    spotGrad.addColorStop(0, 'rgba(235, 228, 212, 0.095)');
    spotGrad.addColorStop(0.45, 'rgba(220, 214, 198, 0.042)');
    spotGrad.addColorStop(1, 'rgba(18, 19, 17, 0)');
    ctx.fillStyle = spotGrad;
    ctx.fillRect(0, 0, 1024, 768);

    // Ultra-fine silky 1px plaster tonal micro-dither (zero blocky rectangles)
    for (let i = 0; i < 6000; i++) {
      const x = Math.floor(Math.random() * 1024);
      const y = Math.floor(Math.random() * 768);
      const alpha = 0.004 + Math.random() * 0.005;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(245,240,220,${alpha})` : `rgba(0,0,0,${alpha * 1.3})`;
      ctx.fillRect(x, y, 1, 1);
    }

    // Subtle lower architectural chair-rail line matching light gallery wall proportions
    ctx.fillStyle = 'rgba(245, 240, 220, 0.032)';
    ctx.fillRect(0, 514, 1024, 1.5);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(0, 516, 1024, 252);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Procedural soft radial + directional contact shadow cast on the gallery wall behind the frame.
 */
function createWallShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 680;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 680);
    // Soft multi-pass rectangular frame drop-shadow offset down-right matching afternoon upper-left sun
    ctx.save();
    ctx.filter = 'blur(26px)';
    ctx.fillStyle = 'rgba(20, 18, 14, 0.36)';
    ctx.fillRect(104, 108, 316, 446);
    ctx.filter = 'blur(10px)';
    ctx.fillStyle = 'rgba(20, 18, 14, 0.30)';
    ctx.fillRect(92, 96, 318, 448);
    ctx.restore();
  }
  return new THREE.CanvasTexture(canvas);
}

/**
 * Razor-crisp, narrow diagonal edge glint for crystal-clear 2mm acrylic without clouding the print.
 */
function createAcrylicSheenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);
    // Narrow sharp corner-edge highlight strictly near top-right periphery (zero center haze)
    ctx.save();
    ctx.translate(340, 110);
    ctx.rotate(-Math.PI / 4.2);
    const grad = ctx.createLinearGradient(-16, 0, 16, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.22)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.92)');
    grad.addColorStop(0.65, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-16, -260, 32, 520);
    ctx.restore();
  }
  return new THREE.CanvasTexture(canvas);
}

export const OrbitalFrameCanvas: React.FC<OrbitalFrameCanvasProps> = ({
  progressRef,
  isDark,
  onWebGLError,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const onErrorRef = useRef(onWebGLError);
  onErrorRef.current = onWebGLError;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL cleanly without touching layout/geometry parity
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onErrorRef.current?.();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialBg = isDarkRef.current ? 0x1b1d19 : 0xf2ede4;
    const bgColor = new THREE.Color(initialBg);
    const lightStudioBg = new THREE.Color(0xf2ede4);
    const darkStudioBg = new THREE.Color(0x1b1d19);
    const sunlitWallBg = new THREE.Color(0xe6dfd2);
    const darkWallBg = new THREE.Color(0x181a17);
    scene.background = bgColor;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    camera.position.set(0, 0.04, 7.6);

    // Procedural Studio IBL via RoomEnvironment (environment intensity controlled per material)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Restrained 3-Point Architectural Lighting Rig (crisp form contrast, zero specular blowout)
    const hemiLight = new THREE.HemisphereLight(0xf6f2e8, 0x8d8578, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e6, 1.38);
    keyLight.position.set(-3.6, 4.4, 5.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 16;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -4;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffe9d4, 0.36);
    rimLight.position.set(4.5, -1.5, 3.2);
    scene.add(rimLight);

    // Track disposable resources cleanly
    const disposables: Array<{ dispose: () => void }> = [envTarget];
    const register = <T extends { dispose: () => void }>(res: T): T => {
      disposables.push(res);
      return res;
    };

    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

    // =========================================================================
    // PROCEDURAL MATERIALS (CALIBRATED FOR TEXTURED MATTE BLACK & CRYSTAL CLARITY)
    // =========================================================================
    const mouldingTex = createMouldingTextureSet();
    register(mouldingTex.mapH);
    register(mouldingTex.mapV);
    register(mouldingTex.bumpMapH);
    register(mouldingTex.bumpMapV);
    register(mouldingTex.roughnessMapH);
    register(mouldingTex.roughnessMapV);

    mouldingTex.mapH.anisotropy = maxAnisotropy;
    mouldingTex.mapV.anisotropy = maxAnisotropy;

    const railMaterialH = register(
      new THREE.MeshStandardMaterial({
        color: 0xaeb0ac,
        map: mouldingTex.mapH,
        bumpMap: mouldingTex.bumpMapH,
        bumpScale: 0.004,
        roughness: 0.94,
        roughnessMap: mouldingTex.roughnessMapH,
        metalness: 0.0,
        envMapIntensity: 0.04,
      })
    );

    const railMaterialV = register(
      new THREE.MeshStandardMaterial({
        color: 0xaeb0ac,
        map: mouldingTex.mapV,
        bumpMap: mouldingTex.bumpMapV,
        bumpScale: 0.004,
        roughness: 0.94,
        roughnessMap: mouldingTex.roughnessMapV,
        metalness: 0.0,
        envMapIntensity: 0.04,
      })
    );

    const railEdgeMaterial = register(
      new THREE.LineBasicMaterial({
        color: 0x161715,
        transparent: true,
        opacity: 0.30,
      })
    );

    const paperEdgeMaterial = register(
      new THREE.MeshStandardMaterial({
        color: 0x4a4640,
        roughness: 0.88,
        metalness: 0.0,
        envMapIntensity: 0.10,
      })
    );

    // Crisp glossy ISO A4 Porsche 911 GT3RS poster print canvas (instant load, true color saturation)
    const printCanvas = document.createElement('canvas');
    printCanvas.width = 1050;
    printCanvas.height = 1485;
    const printCtx = printCanvas.getContext('2d');
    if (printCtx) {
      printCtx.fillStyle = '#B8968D';
      printCtx.fillRect(0, 0, printCanvas.width, printCanvas.height);
    }

    const printTexture = register(new THREE.CanvasTexture(printCanvas));
    printTexture.colorSpace = THREE.SRGBColorSpace;
    printTexture.anisotropy = maxAnisotropy;
    printTexture.minFilter = THREE.LinearMipmapLinearFilter;
    printTexture.magFilter = THREE.LinearFilter;
    const photoFaceMaterial = register(
      new THREE.MeshStandardMaterial({
        map: printTexture,
        color: 0x202020,
        emissiveMap: printTexture,
        emissive: 0xffffff,
        emissiveIntensity: 0.90,
        roughness: 0.55,
        metalness: 0.0,
        envMapIntensity: 0.05,
        toneMapped: false,
      })
    );

    const backingTextures = createBackingBoardTextures();
    register(backingTextures.map);
    register(backingTextures.bumpMap);
    register(backingTextures.roughnessMap);
    backingTextures.map.anisotropy = maxAnisotropy;
    const backingMaterial = register(
      new THREE.MeshStandardMaterial({
        map: backingTextures.map,
        bumpMap: backingTextures.bumpMap,
        bumpScale: 0.0045,
        roughness: 0.88,
        roughnessMap: backingTextures.roughnessMap,
        metalness: 0.0,
        envMapIntensity: 0.10,
      })
    );

    const backingEdgeMaterial = register(
      new THREE.LineBasicMaterial({
        color: 0x3d2a1c,
        transparent: true,
        opacity: 0.48,
      })
    );

    const brassMaterial = register(
      new THREE.MeshStandardMaterial({
        color: 0xb88f44,
        roughness: 0.26,
        metalness: 0.88,
        envMapIntensity: 0.92,
      })
    );

    const acrylicMaterial = register(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.008,
        roughness: 0.0,
        metalness: 0.0,
        ior: 1.49,
        reflectivity: 0.14,
        specularIntensity: 0.18,
        clearcoat: 0.0,
        envMapIntensity: 0.06,
        depthWrite: false,
        side: THREE.FrontSide,
      })
    );

    const acrylicEdgeMaterial = register(
      new THREE.LineBasicMaterial({
        color: 0xe6eef2,
        transparent: true,
        opacity: 0.42,
      })
    );

    const sheenTexture = register(createAcrylicSheenTexture());
    const sheenMaterial = register(
      new THREE.MeshBasicMaterial({
        map: sheenTexture,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );

    // =========================================================================
    // COMPOSITE 3D FRAME ASSEMBLY GROUP (8 DISCRETE PHYSICAL COMPONENTS)
    // =========================================================================
    const assemblyGroup = new THREE.Group();
    scene.add(assemblyGroup);

    const {
      outerWidth: W,
      outerHeight: H,
      railWidth: R,
      railDepth: D,
      printWidth: W_p,
      printHeight: H_p,
      printDepth: D_p,
      backingWidth: W_b,
      backingHeight: H_b,
      backingDepth: D_b,
      acrylicWidth: W_a,
      acrylicHeight: H_a,
      acrylicDepth: D_a,
    } = FRAME_SPECS_3D;

    // 1. Photograph Print (Paper Substrate + Sharp Unobstructed Print Surface)
    const printGroup = new THREE.Group();
    const printSubGeo = register(new THREE.BoxGeometry(W_p, H_p, D_p));
    const printSubMesh = new THREE.Mesh(printSubGeo, paperEdgeMaterial);
    printSubMesh.castShadow = !isSoftwareGl;
    printSubMesh.receiveShadow = true;
    printGroup.add(printSubMesh);

    const printPlaneGeo = register(new THREE.PlaneGeometry(W_p + 0.002, H_p + 0.002));
    const printPlaneMesh = new THREE.Mesh(printPlaneGeo, photoFaceMaterial);
    printPlaneMesh.position.z = D_p / 2 + 0.0018;
    printPlaneMesh.receiveShadow = true;
    printGroup.add(printPlaneMesh);
    assemblyGroup.add(printGroup);

    // 2. Rigid Precision Backing Board (Thick Pressed Archival Board)
    const backingGroup = new THREE.Group();
    const backingGeo = register(new THREE.BoxGeometry(W_b, H_b, D_b));
    const backingMesh = new THREE.Mesh(backingGeo, backingMaterial);
    backingMesh.castShadow = !isSoftwareGl;
    backingMesh.receiveShadow = true;
    backingGroup.add(backingMesh);

    const backingEdgesGeo = register(new THREE.EdgesGeometry(backingGeo, 25));
    const backingEdges = new THREE.LineSegments(backingEdgesGeo, backingEdgeMaterial);
    backingGroup.add(backingEdges);
    assemblyGroup.add(backingGroup);

    // 3. Minimal Single-Screw Picture-Frame Hook (Small Ring + Tight Clasp Tab + One Contrasting Screw, No Plate)
    const hangingHookGroup = new THREE.Group();

    // Compact rounded brass clasp tab just big enough for the single screw hole + ring pin (no wide plate)
    const hookTabShape = new THREE.Shape();
    hookTabShape.absarc(0, -0.024, 0.026, Math.PI, 0, false); // crisp rounded bottom around single screw
    hookTabShape.lineTo(0.018, 0.034);
    hookTabShape.absarc(0, 0.034, 0.018, 0, Math.PI, false); // tight folded loop holding the ring
    hookTabShape.closePath();

    const hookTabGeo = register(
      new THREE.ExtrudeGeometry(hookTabShape, {
        depth: 0.008,
        bevelEnabled: true,
        bevelThickness: 0.002,
        bevelSize: 0.0015,
        bevelSegments: 2,
        curveSegments: 16,
      })
    );
    hookTabGeo.translate(0, 0, -0.004);
    const hookTabMesh = new THREE.Mesh(hookTabGeo, brassMaterial);
    hookTabMesh.castShadow = !isSoftwareGl;
    hangingHookGroup.add(hookTabMesh);

    // Small brass hanging ring / eyelet seated through the top fold of the clasp
    const ringGeo = register(new THREE.TorusGeometry(0.044, 0.009, 14, 28));
    const ringMesh = new THREE.Mesh(ringGeo, brassMaterial);
    ringMesh.position.set(0, 0.072, -0.001);
    ringMesh.castShadow = !isSoftwareGl;
    hangingHookGroup.add(ringMesh);

    // Subtle dark countersunk bore on the brass clasp where the silver screw threads in
    const hookBoreMat = register(
      new THREE.MeshStandardMaterial({
        color: 0x2a2419,
        roughness: 0.75,
        metalness: 0.25,
      })
    );
    const hookBoreGeo = register(new THREE.CylinderGeometry(0.011, 0.011, 0.013, 14));
    hookBoreGeo.rotateX(Math.PI / 2);
    const hookBoreMesh = new THREE.Mesh(hookBoreGeo, hookBoreMat);
    hookBoreMesh.position.set(0, -0.024, 0);
    hangingHookGroup.add(hookBoreMesh);

    assemblyGroup.add(hangingHookGroup);

    // 3b. Independent Orbiting Single Silver Screw (Bright machined stainless silver with visible threaded shaft)
    const screwGroup = new THREE.Group();

    const screwMaterial = register(
      new THREE.MeshStandardMaterial({
        color: 0xe3e9f0,
        roughness: 0.20,
        metalness: 0.80,
        envMapIntensity: 1.05,
      })
    );
    const screwGrooveMaterial = register(
      new THREE.MeshStandardMaterial({
        color: 0x8d96a2,
        roughness: 0.36,
        metalness: 0.72,
        envMapIntensity: 0.75,
      })
    );
    const screwSlotMaterial = register(
      new THREE.MeshStandardMaterial({
        color: 0x2c3138,
        roughness: 0.72,
        metalness: 0.28,
      })
    );

    // Domed brushed-silver micro screw head sized to fit inside the 0.026-radius brass clasp tab
    const screwHeadGeo = register(new THREE.CylinderGeometry(0.0155, 0.017, 0.011, 20));
    screwHeadGeo.rotateX(Math.PI / 2);
    const screwHeadMesh = new THREE.Mesh(screwHeadGeo, screwMaterial);
    screwHeadMesh.position.set(0, 0, -0.0085);
    screwHeadMesh.castShadow = !isSoftwareGl;
    screwGroup.add(screwHeadMesh);

    // Subtle steel bevel ring around screw collar for crisp edge readability on ivory background
    const screwCollarGeo = register(new THREE.TorusGeometry(0.0162, 0.0014, 8, 20));
    const screwCollarMesh = new THREE.Mesh(screwCollarGeo, screwGrooveMaterial);
    screwCollarMesh.position.set(0, 0, -0.0035);
    screwGroup.add(screwCollarMesh);

    // Crisp cross-drive (Phillips) slot across the small silver screw head
    const screwSlotGeoH = register(new THREE.BoxGeometry(0.021, 0.0032, 0.003));
    const screwSlotMeshH = new THREE.Mesh(screwSlotGeoH, screwSlotMaterial);
    screwSlotMeshH.position.set(0, 0, -0.014);
    screwGroup.add(screwSlotMeshH);
    const screwSlotGeoV = register(new THREE.BoxGeometry(0.0032, 0.021, 0.003));
    const screwSlotMeshV = new THREE.Mesh(screwSlotGeoV, screwSlotMaterial);
    screwSlotMeshV.position.set(0, 0, -0.014);
    screwGroup.add(screwSlotMeshV);

    // Proportional tapered silver screw shank (+Z) matching the 0.011-radius clasp hole
    const screwShaftGeo = register(new THREE.CylinderGeometry(0.0078, 0.0026, 0.042, 16));
    screwShaftGeo.rotateX(Math.PI / 2);
    const screwShaftMesh = new THREE.Mesh(screwShaftGeo, screwGrooveMaterial);
    screwShaftMesh.position.set(0, 0, 0.019);
    screwShaftMesh.castShadow = !isSoftwareGl;
    screwGroup.add(screwShaftMesh);

    const threadPositions = [
      { z: 0.008, r: 0.0096 },
      { z: 0.016, r: 0.0090 },
      { z: 0.024, r: 0.0080 },
      { z: 0.032, r: 0.0068 },
    ];
    threadPositions.forEach(({ z, r }) => {
      const threadGeo = register(new THREE.TorusGeometry(r, 0.0016, 8, 18));
      const threadMesh = new THREE.Mesh(threadGeo, screwMaterial);
      threadMesh.position.set(0, 0, z);
      screwGroup.add(threadMesh);
    });

    assemblyGroup.add(screwGroup);

    // 4-7. Four Individual Mitred Matte-Black Frame Moulding Rails (Directional Grain)
    const topGeo = register(createMitredRailGeometry('top', W, H, R, D));
    const bottomGeo = register(createMitredRailGeometry('bottom', W, H, R, D));
    const leftGeo = register(createMitredRailGeometry('left', W, H, R, D));
    const rightGeo = register(createMitredRailGeometry('right', W, H, R, D));

    const makeRailMesh = (geo: THREE.ExtrudeGeometry, mat: THREE.MeshStandardMaterial) => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = !isSoftwareGl;
      m.receiveShadow = true;
      const edgeGeo = register(new THREE.EdgesGeometry(geo, 30));
      const edges = new THREE.LineSegments(edgeGeo, railEdgeMaterial);
      m.add(edges);
      assemblyGroup.add(m);
      return m;
    };

    const topRailMesh = makeRailMesh(topGeo, railMaterialH);
    const bottomRailMesh = makeRailMesh(bottomGeo, railMaterialH);
    const leftRailMesh = makeRailMesh(leftGeo, railMaterialV);
    const rightRailMesh = makeRailMesh(rightGeo, railMaterialV);

    // 8. Shatterproof 2mm Optical Clear Acrylic Front Panel + Crisp Single-Plane Perimeter Rim + Narrow Specular Glint
    const acrylicGroup = new THREE.Group();
    const acrylicGeo = register(new THREE.BoxGeometry(W_a, H_a, D_a));
    const acrylicMesh = new THREE.Mesh(acrylicGeo, acrylicMaterial);
    acrylicMesh.renderOrder = 3;
    acrylicGroup.add(acrylicMesh);

    const acrylicBorderPlaneGeo = register(new THREE.PlaneGeometry(W_a, H_a));
    const acrylicEdgesGeo = register(new THREE.EdgesGeometry(acrylicBorderPlaneGeo));
    const acrylicEdges = new THREE.LineSegments(acrylicEdgesGeo, acrylicEdgeMaterial);
    acrylicEdges.position.z = D_a / 2 + 0.001;
    acrylicEdges.renderOrder = 4;
    acrylicGroup.add(acrylicEdges);

    const sheenPlaneGeo = register(new THREE.PlaneGeometry(W_a * 0.98, H_a * 0.98));
    const sheenPlane = new THREE.Mesh(sheenPlaneGeo, sheenMaterial);
    sheenPlane.position.z = D_a / 2 + 0.002;
    sheenPlane.renderOrder = 4;
    acrylicGroup.add(sheenPlane);
    assemblyGroup.add(acrylicGroup);

    // =========================================================================
    // SCENE 04 CONTINUOUS GALLERY PLASTER WALL (AT z = -2.74)
    // =========================================================================
    const plasterTextureLight = register(createSunlitPlasterTexture());
    plasterTextureLight.anisotropy = maxAnisotropy;
    const plasterTextureDark = register(createDarkPlasterTexture());
    plasterTextureDark.anisotropy = maxAnisotropy;
    const plasterWallMat = register(
      new THREE.MeshStandardMaterial({
        map: isDarkRef.current ? plasterTextureDark : plasterTextureLight,
        roughness: 0.94,
        metalness: 0.0,
        envMapIntensity: isDarkRef.current ? 0.14 : 0.65,
        transparent: true,
        opacity: 0,
      })
    );
    const plasterWallGeo = register(new THREE.PlaneGeometry(18, 12));
    const plasterWall = new THREE.Mesh(plasterWallGeo, plasterWallMat);
    plasterWall.position.set(0, 0.12, -2.74);
    plasterWall.receiveShadow = true;
    plasterWall.visible = false;
    scene.add(plasterWall);

    // Dedicated soft physical wall shadow right behind the mounted frame
    const wallShadowTex = register(createWallShadowTexture());
    const wallShadowMat = register(
      new THREE.MeshBasicMaterial({
        map: wallShadowTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    const wallShadowGeo = register(new THREE.PlaneGeometry(W * 1.44, H * 1.34));
    const wallShadowMesh = new THREE.Mesh(wallShadowGeo, wallShadowMat);
    wallShadowMesh.position.set(0.28, 0.02, -2.722);
    wallShadowMesh.visible = false;
    wallShadowMesh.renderOrder = 1;
    scene.add(wallShadowMesh);

    // Pre-allocated helpers (zero GC inside animation loop)
    const _lookAtTarget = new THREE.Vector3();
    let smoothedProgress = progressRef.current;
    let isVisible = true;
    let frameId = 0;
    let disposed = false;
    const startClockMs = performance.now();
    let lastTickMs = startClockMs;

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const wasVisible = isVisible;
        isVisible = entry.isIntersecting;
        if (isVisible && !wasVisible && !disposed) {
          lastTickMs = performance.now();
          scheduleNext();
        }
      },
      { threshold: 0.01 }
    );
    io.observe(container);

    const applyPose = (mesh: THREE.Object3D, pos: { x: number; y: number; z: number }, rot: { x: number; y: number; z: number }) => {
      mesh.position.set(pos.x, pos.y, pos.z);
      mesh.rotation.set(rot.x, rot.y, rot.z);
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.1, Math.max(0.001, (now - lastTickMs) / 1000));
      lastTickMs = now;
      const elapsed = (now - startClockMs) / 1000;

      // Exponentially damp scroll scrub so wheel/scrollbar steps glide physically
      smoothedProgress = THREE.MathUtils.damp(
        smoothedProgress,
        progressRef.current,
        11,
        dt
      );

      const state = evaluateOrbitalAssembly(smoothedProgress, elapsed);

      const darkMode = isDarkRef.current;

      // Update background & wall gracefully per active theme
      const baseBg = darkMode ? darkStudioBg : lightStudioBg;
      const wallBg = darkMode ? darkWallBg : sunlitWallBg;
      bgColor.copy(baseBg).lerp(wallBg, state.wallBackdropOpacity);
      scene.background = bgColor;

      // Sync wall plaster map & subtle edge/rim separation without altering light theme
      const targetWallTex = darkMode ? plasterTextureDark : plasterTextureLight;
      if (plasterWallMat.map !== targetWallTex) {
        plasterWallMat.map = targetWallTex;
        plasterWallMat.needsUpdate = true;
      }
      plasterWallMat.envMapIntensity = darkMode ? 0.14 : 0.65;
      railEdgeMaterial.color.setHex(darkMode ? 0x3b3d38 : 0x161715);
      railEdgeMaterial.opacity = darkMode ? 0.34 : 0.30;
      acrylicEdgeMaterial.color.setHex(darkMode ? 0x8b969c : 0xe6eef2);
      rimLight.intensity = darkMode ? 0.44 : 0.36;

      // Update composite frame group transform
      assemblyGroup.position.set(
        state.assemblyGroup.position.x,
        state.assemblyGroup.position.y,
        state.assemblyGroup.position.z
      );
      assemblyGroup.rotation.set(
        state.assemblyGroup.rotation.x,
        state.assemblyGroup.rotation.y,
        state.assemblyGroup.rotation.z
      );
      assemblyGroup.scale.setScalar(state.assemblyGroup.scale);

      // Update all 9 physical components (including independent orbiting silver screw)
      applyPose(printGroup, state.parts.print.position, state.parts.print.rotation);
      applyPose(backingGroup, state.parts.backing.position, state.parts.backing.rotation);
      applyPose(hangingHookGroup, state.parts.hangingHook.position, state.parts.hangingHook.rotation);
      applyPose(screwGroup, state.parts.screw.position, state.parts.screw.rotation);
      screwGroup.scale.setScalar(state.screwScale);
      applyPose(acrylicGroup, state.parts.acrylic.position, state.parts.acrylic.rotation);
      applyPose(topRailMesh, state.parts.topRail.position, state.parts.topRail.rotation);
      applyPose(bottomRailMesh, state.parts.bottomRail.position, state.parts.bottomRail.rotation);
      applyPose(leftRailMesh, state.parts.leftRail.position, state.parts.leftRail.rotation);
      applyPose(rightRailMesh, state.parts.rightRail.position, state.parts.rightRail.rotation);

      // Ultra-clean narrow corner glint & crisp 2mm edge rim while disassembled
      sheenMaterial.opacity = state.acrylicSheen * (darkMode ? 0.08 : 0.10);
      acrylicEdgeMaterial.opacity = THREE.MathUtils.lerp(
        darkMode ? 0.20 : 0.42,
        darkMode ? 0.025 : 0.04,
        state.assemblyProgress
      );

      // Gallery plaster wall + soft physical drop shadow fade in during Scene 04
      const showWall = state.wallBackdropOpacity > 0.005;
      plasterWall.visible = showWall;
      plasterWallMat.opacity = state.wallBackdropOpacity;
      wallShadowMesh.visible = showWall;
      wallShadowMat.opacity = state.wallBackdropOpacity * (darkMode ? 0.85 : 0.72);
      wallShadowMesh.position.set(
        state.assemblyGroup.position.x + 0.15,
        state.assemblyGroup.position.y - 0.08,
        -2.722
      );

      // Update camera continuity
      camera.position.set(
        state.camera.position.x,
        state.camera.position.y,
        state.camera.position.z
      );
      _lookAtTarget.set(
        state.camera.lookAt.x,
        state.camera.lookAt.y,
        state.camera.lookAt.z
      );
      camera.lookAt(_lookAtTarget);

      renderer.render(scene, camera);
    };

    function afterDraw(cb: () => void) {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) {
              if (sync) gl.deleteSync(sync);
              return;
            }
            const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (status === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
          return;
        }
      } catch {
        // fallback below
      }
      frameId = window.setTimeout(cb, 80);
    }

    function scheduleNext() {
      if (disposed || !isVisible) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    function tick() {
      if (disposed || !isVisible) return;
      renderFrame(performance.now());
      scheduleNext();
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Initial synchronous draw + start render loop
    renderFrame(performance.now());
    scheduleNext();

    // Load optimized pre-rendered WebP poster image instantaneously (zero 22MB PDF decode delay)
    const posterImg = new Image();
    posterImg.decoding = 'async';
    posterImg.onload = () => {
      if (disposed || !printCtx) return;
      printCtx.save();
      printCtx.filter = 'saturate(1.12) contrast(1.03)';
      printCtx.drawImage(posterImg, 0, 0, printCanvas.width, printCanvas.height);
      printCtx.restore();
      printTexture.needsUpdate = true;
      renderFrame(performance.now());
    };
    posterImg.src = FEATURED_PRINT_IMAGE_SRC;

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width <= 0 || rect.height <= 0 || disposed) return;
      camera.aspect = rect.width / rect.height;
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height, false);
      renderFrame(performance.now());
    });
    ro.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      io.disconnect();
      ro.disconnect();
      posterImg.onload = null;

      disposables.forEach((res) => {
        try {
          res.dispose();
        } catch {
          // ignore
        }
      });

      scene.clear();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 w-full h-full"
      aria-hidden="true"
      data-testid="orbital-webgl-stage"
    />
  );
};

export default OrbitalFrameCanvas;
