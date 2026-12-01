import React, {
  useState,
  useRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useId,
} from 'react';
import { createPortal } from 'react-dom';
import { Link, useRouter } from '../../context/RouterContext';
import { Product } from '../../types';
import { getProductMediaUrl } from '../../utils/media';
import { formatPrice } from '../../utils/pricing';
import {
  PictureRailItem,
  adaptProductsToPictureRailItems,
} from '../../utils/picture-rail-adapter';
import { FramePreview } from './FramePreview';
import { ScrollReveal } from './ScrollMotion';
import { ArrowRight, ArrowLeft, ChevronLeft, ChevronRight, X, ExternalLink } from 'lucide-react';

export type { PictureRailItem };
export { adaptProductsToPictureRailItems };

export interface PictureRailGalleryLabels {
  front?: string;
  back?: string;
  close?: string;
  open?: string;
}

export interface PictureRailGalleryProps extends React.HTMLAttributes<HTMLElement> {
  items: PictureRailItem[];
  eyebrow?: React.ReactNode;
  heading?: React.ReactNode;
  caption?: React.ReactNode;
  action?: React.ReactNode;
  autoplay?: boolean;
  interval?: number;
  active?: number | null;
  onActiveChange?: (index: number | null) => void;
  onOpenChange?: (open: boolean) => void;
  labels?: PictureRailGalleryLabels;
  className?: string;
}

const DEFAULT_LABELS: Required<PictureRailGalleryLabels> = {
  front: 'Front',
  back: 'Back',
  close: 'Close',
  open: 'Lift to view',
};

// Physics and layout constants
const PERSPECTIVE = 1200;
const GAP_RATIO = 0.3;
const EXTRA_ACTIVE_GAP = 0.1;
const CONTACT_EPSILON = 0.05;
const PADDING_X = 36;
const CAROUSEL_BREAKPOINT_UNIT = 90;
const MAX_UNIT = 150;
const CAROUSEL_MAX_UNIT = 128;
const SCALE_ACTIVE = 1.12;
const ELEVATION_Z = 26;
const TILT_X = -6;
const REST_TILT_MAX = 14;
const PENDULUM_GRAVITY = 3900;
const DAMPING_LINEAR = 2.2;
const RAD_TO_DEG = 180 / Math.PI;

// Physical frame finishes matching SAWAH specifications
const FRAME_BASE_COLORS: Record<string, string> = {
  black: '#151513',
  white: '#FAF8F5',
  oak: 'color-mix(in oklab, burlywood 62%, peru)',
};

const FRAME_TONES: Record<string, [number, number, number, number, number, number]> = {
  black: [-0.45, 0.22, 0.06, -0.14, -0.5, 1],
  white: [-0.15, 0.05, 0.02, -0.05, -0.2, 0.55],
  oak: [-0.36, 0.18, 0.05, -0.12, -0.42, 1],
};

const BRASS_GOLD =
  'linear-gradient(to bottom, color-mix(in oklab, gold 35%, white) 0%, color-mix(in oklab, goldenrod 80%, white) 32%, color-mix(in oklab, darkgoldenrod 85%, black) 72%, color-mix(in oklab, darkgoldenrod 55%, black) 100%)';
const BRASS_HOOD =
  'linear-gradient(to bottom, color-mix(in oklab, goldenrod 50%, white) 0%, color-mix(in oklab, darkgoldenrod 78%, black) 38%, color-mix(in oklab, darkgoldenrod 48%, black) 100%)';
const BRASS_HOOK =
  'linear-gradient(to right, color-mix(in oklab, goldenrod 70%, white), color-mix(in oklab, darkgoldenrod 80%, black) 70%, color-mix(in oklab, darkgoldenrod 50%, black))';
const WARM_LIGHT_COLOR = 'color-mix(in oklab, white 55%, gold)';
const MAT_COLOR = '#F7F5EE';
const BACK_LABEL_TEXT = '#1F211D';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function mixColor(color: string, amount: number): string {
  if (amount === 0) return color;
  const pct = Math.round((1 - Math.min(1, Math.abs(amount))) * 1000) / 10;
  return `color-mix(in oklab, ${color} ${pct}%, ${amount > 0 ? 'white' : 'black'})`;
}

function toneGradient(amount: number): string {
  const c = `color-mix(in oklab, ${amount > 0 ? 'white' : 'black'} ${Math.round(Math.abs(amount) * 100)}%, transparent)`;
  return `linear-gradient(${c}, ${c})`;
}

function restTilt(_index: number): number {
  return 0;
}

interface ItemShape {
  frame: string;
  mold: number;
  mat: number;
  matB: number;
  w: number;
  h: number;
}

function shapeOf(item: PictureRailItem): ItemShape {
  const aspect = clamp(item.aspect ?? 210 / 297, 0.4, 2.5);
  const frame = item.frame === 'white' ? 'white' : 'black';
  const mold = frame === 'white' ? 0.058 : 0.046;
  const mat = item.mat ? 0.08 : 0;
  const matB = item.mat ? 0.02 : 0;
  const sqrtAspect = Math.sqrt(aspect);
  return {
    frame,
    mold,
    mat,
    matB,
    w: sqrtAspect,
    h: 1 / sqrtAspect,
  };
}

interface RailLayout {
  width: number;
  unit: number;
  carousel: boolean;
  railTop: number;
  railT: number;
  pivotY: number;
  tops: number[];
  stageH: number;
}

function layoutFor(shapes: ItemShape[], drops: number[], width: number): RailLayout {
  const count = shapes.length;
  // Always use unified carousel layout so swipe / drag moves all components together on both PC and mobile
  const carousel = true;
  // Sizing: tuned for balanced presence across mobile, tablet, and desktop
  const isMobile = width < 640;
  const isTablet = width >= 640 && width < 1024;
  const unit = isMobile
    ? clamp(width * 0.56, 175, 225)
    : isTablet
    ? clamp(width * 0.20, 145, 175)
    : clamp(width * 0.15, 160, 190);



  const railTop = 6;
  const railT = Math.round(clamp(unit * 0.11, 9, 16));
  const pivotY = railTop + railT + Math.round(unit * 0.045) + 2;

  const maxH = shapes.reduce((acc, s) => Math.max(acc, s.h), 0) * unit;
  const centerY = pivotY + unit * 0.22 + maxH / 2;

  const tops = shapes.map((s, idx) =>
    Math.round(Math.max(pivotY + unit * 0.08, centerY - (s.h * unit) / 2 + clamp(drops[idx] ?? 0, -0.15, 0.6) * unit))
  );

  const maxBottom = shapes.reduce((acc, s, idx) => Math.max(acc, (tops[idx] ?? 0) + s.h * unit), pivotY);

  return {
    width,
    unit,
    carousel,
    railTop,
    railT,
    pivotY,
    tops,
    stageH: Math.round(maxBottom + 36),
  };
}

interface PhysicsSim {
  x: number[];
  vx: number[];
  tx: number[];
  sw: number[];
  vsw: number[];
  e: number[];
  ve: number[];
  te: number[];
  ty: number[];
  vty: number[];
  tty: number[];
  drag: number;
  grab: number;
  free: number;
  last: number;
  raf: number;
  hx: number[];
  hv: number[];
}

function emptySim(): PhysicsSim {
  return {
    x: [],
    vx: [],
    tx: [],
    sw: [],
    vsw: [],
    e: [],
    ve: [],
    te: [],
    ty: [],
    vty: [],
    tty: [],
    drag: -1,
    grab: 0,
    free: 0,
    last: 0,
    raf: 0,
    hx: [],
    hv: [],
  };
}

function pendulumLength(layout: RailLayout, shape: ItemShape, index: number): number {
  return Math.max(30, (layout.tops[index] ?? 0) - layout.pivotY + (shape.h * layout.unit) / 2);
}

function reach(sim: PhysicsSim, layout: RailLayout, shape: ItemShape, index: number): [number, number] {
  const elev = clamp(sim.e[index] ?? 0, 0, 1);
  const halfW = (shape.w * layout.unit * (1 + (SCALE_ACTIVE - 1) * elev)) / 2;
  return [-halfW, halfW];
}

function resolveContacts(sim: PhysicsSim, layout: RailLayout, shapes: ItemShape[], gap: number): void {
  const count = shapes.length;
  for (let iter = 0; iter < 3; iter++) {
    for (let i = 0; i < count - 1; i++) {
      const s1 = shapes[i];
      const s2 = shapes[i + 1];
      if (!s1 || !s2) continue;
      const overlap = (sim.x[i] ?? 0) + reach(sim, layout, s1, i)[1] - ((sim.x[i + 1] ?? 0) + reach(sim, layout, s2, i + 1)[0]) + gap;
      if (overlap <= 0) continue;

      if (i === sim.drag) {
        sim.x[i + 1] = (sim.x[i + 1] ?? 0) + overlap;
      } else if (i + 1 === sim.drag) {
        sim.x[i] = (sim.x[i] ?? 0) - overlap;
      } else {
        sim.x[i] = (sim.x[i] ?? 0) - overlap / 2;
        sim.x[i + 1] = (sim.x[i + 1] ?? 0) + overlap / 2;
      }

      const v1 = sim.vx[i] ?? 0;
      const v2 = sim.vx[i + 1] ?? 0;
      if (v1 > v2) {
        const vMid = (v1 + v2) / 2;
        if (i !== sim.drag) sim.vx[i] = vMid;
        if (i + 1 !== sim.drag) sim.vx[i + 1] = vMid;
      }
    }
  }

  if (!layout.carousel && count > 0) {
    const maxX = layout.width - 6;
    const first = shapes[0];
    const last = shapes[count - 1];
    if (first) {
      const leftExtent = reach(sim, layout, first, 0)[0];
      if ((sim.x[0] ?? 0) + leftExtent < 6) {
        sim.x[0] = 6 - leftExtent;
        sim.vx[0] = Math.abs(sim.vx[0] ?? 0) * 0.3;
      }
    }
    for (let i = 0; i < count - 1; i++) {
      const s1 = shapes[i];
      const s2 = shapes[i + 1];
      if (!s1 || !s2) continue;
      const minX = (sim.x[i] ?? 0) + reach(sim, layout, s1, i)[1] - reach(sim, layout, s2, i + 1)[0] + gap;
      if ((sim.x[i + 1] ?? 0) < minX) sim.x[i + 1] = minX;
    }
    if (last) {
      const rightExtent = reach(sim, layout, last, count - 1)[1];
      if ((sim.x[count - 1] ?? 0) + rightExtent > maxX) {
        sim.x[count - 1] = maxX - rightExtent;
        sim.vx[count - 1] = -Math.abs(sim.vx[count - 1] ?? 0) * 0.3;
      }
    }
    for (let i = count - 2; i >= 0; i--) {
      const s1 = shapes[i];
      const s2 = shapes[i + 1];
      if (!s1 || !s2) continue;
      const maxXPos = (sim.x[i + 1] ?? 0) + reach(sim, layout, s2, i + 1)[0] - reach(sim, layout, s1, i)[1] - gap;
      if ((sim.x[i] ?? 0) > maxXPos) sim.x[i] = maxXPos;
    }
  }
}

// ---------------------------------------------------------------------------
// SUBCOMPONENTS
// ---------------------------------------------------------------------------

// 1. Picture Rail Hook
function Hook({ x, railTop, railT, pivotY }: { x: number; railTop: number; railT: number; pivotY: number }) {
  const hookWidth = clamp(railT * 0.36, 3, 6);
  const totalH = pivotY - railTop + 6;
  return (
    <span
      aria-hidden="true"
      className="absolute pointer-events-none"
      style={{ left: x - hookWidth, top: railTop - 3, width: hookWidth * 2, height: totalH }}
    >
      <span
        className="absolute inset-x-0 top-0 rounded-full"
        style={{ height: 4, background: BRASS_GOLD, boxShadow: '0 1px 1px color-mix(in oklab, black 30%, transparent)' }}
      />
      <span
        className="absolute top-[3px] rounded-b-[1px]"
        style={{
          left: hookWidth * 0.5,
          width: hookWidth,
          bottom: 5,
          background: BRASS_HOOK,
          boxShadow: '1px 1px 1.5px color-mix(in oklab, black 28%, transparent)',
        }}
      />
      <svg
        aria-hidden="true"
        className="absolute bottom-0 left-0 overflow-visible"
        width={hookWidth * 2}
        height={7}
        style={{ color: 'color-mix(in oklab, darkgoldenrod 80%, black)' }}
      >
        <path
          d={`M${hookWidth * 0.62},0 Q${hookWidth * 0.62},6.2 ${hookWidth},6.2 Q${hookWidth * 1.38},6.2 ${hookWidth * 1.38},2.4`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

// 2. Picture Frame 4-Part Moulding Miters
function Moulding({ frame, m }: { frame: string; m: number }) {
  const baseColor = FRAME_BASE_COLORS[frame] || FRAME_BASE_COLORS.black;
  const [topShade, rightShade, bottomShade, leftShade, shadowAmt, lightMult] =
    FRAME_TONES[frame] || FRAME_TONES.black;

  const sides = [
    {
      key: 't',
      style: {
        left: 0,
        right: 0,
        top: 0,
        height: m,
        clipPath: `polygon(0 0, 100% 0, calc(100% - ${m}px) 100%, ${m}px 100%)`,
      },
      dir: 'to bottom',
      along: '178.6deg',
      light: 0.16,
    },
    {
      key: 'l',
      style: {
        left: 0,
        top: 0,
        bottom: 0,
        width: m,
        clipPath: `polygon(0 0, 100% ${m}px, 100% calc(100% - ${m}px), 0 100%)`,
      },
      dir: 'to right',
      along: '91.2deg',
      light: 0.04,
    },
    {
      key: 'r',
      style: {
        right: 0,
        top: 0,
        bottom: 0,
        width: m,
        clipPath: `polygon(0 ${m}px, 100% 0, 100% 100%, 0 calc(100% - ${m}px))`,
      },
      dir: 'to left',
      along: '88.9deg',
      light: -0.14,
    },
    {
      key: 'b',
      style: {
        left: 0,
        right: 0,
        bottom: 0,
        height: m,
        clipPath: `polygon(${m}px 0, calc(100% - ${m}px) 0, 100% 100%, 0 100%)`,
      },
      dir: 'to top',
      along: '1.3deg',
      light: -0.24,
    },
  ];

  return (
    <>
      {sides.map((side) => {
        const bgLayers = [toneGradient(side.light * lightMult)];
        if (frame === 'oak') {
          bgLayers.push(
            `repeating-linear-gradient(${side.along}, transparent 0 1.7px, color-mix(in oklab, sienna 26%, transparent) 1.7px 2.3px, transparent 2.3px 4.4px, color-mix(in oklab, saddlebrown 16%, transparent) 4.4px 4.9px, transparent 4.9px 7.6px)`
          );
        }
        bgLayers.push(
          `linear-gradient(${side.dir}, ${mixColor(baseColor, topShade)} 0%, ${mixColor(baseColor, rightShade)} 16%, ${mixColor(baseColor, bottomShade)} 32%, ${baseColor} 56%, ${mixColor(baseColor, leftShade)} 82%, ${mixColor(baseColor, shadowAmt)} 100%)`
        );
        return (
          <span
            key={side.key}
            aria-hidden="true"
            className="absolute pointer-events-none"
            style={{ ...side.style, background: bgLayers.join(', ') }}
          />
        );
      })}
    </>
  );
}

// 3. Overhead Picture Light Brass Fixture
function Fixture({ width, hood, arm }: { width: number; hood: number; arm: number }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 -translate-x-1/2"
      style={{ bottom: '100%', width, height: arm + hood }}
    >
      {[0.26, 0.74].map((ratio) => (
        <span
          key={ratio}
          className="absolute bottom-0"
          style={{
            left: `calc(${ratio * 100}% - 0.75px)`,
            width: 1.5,
            height: arm + hood * 0.5,
            background:
              'linear-gradient(to right, color-mix(in oklab, goldenrod 60%, white), color-mix(in oklab, darkgoldenrod 70%, black))',
          }}
        />
      ))}
      <span
        className="absolute inset-x-0 top-0 rounded-full"
        style={{
          height: hood,
          background: BRASS_HOOD,
          boxShadow: '0 1px 2px color-mix(in oklab, black 35%, transparent)',
        }}
      />
      <span
        className="absolute top-0 rounded-full bg-white opacity-30"
        style={{
          left: '8%',
          right: '8%',
          height: Math.max(1, hood * 0.22),
          marginTop: hood * 0.12,
        }}
      />
    </span>
  );
}

// 4. Fine Art Fallback Composition for pristine loading / error state
function FallbackArt({ aspect }: { aspect: number }) {
  const isLandscape = aspect > 1;
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-[#F7F5EE] select-none pointer-events-none">
      <svg
        viewBox={isLandscape ? '0 0 297 210' : '0 0 210 297'}
        className="w-full h-full object-cover"
        aria-hidden="true"
      >
        <rect width={isLandscape ? 297 : 210} height={isLandscape ? 210 : 297} fill="#F7F5EE" />
        <circle cx={isLandscape ? 190 : 105} cy={isLandscape ? 70 : 96} r="34" fill="#F15B3B" opacity="0.95" />
        <path
          d={isLandscape ? 'M 40 160 Q 90 70 150 110 T 250 160 Z' : 'M 56 232 L 56 154 A 49 49 0 0 1 154 154 L 154 232 Z'}
          fill="#1F211D"
        />
        <text
          x={isLandscape ? 32 : 38}
          y={isLandscape ? 188 : 258}
          fontFamily="Georgia, serif"
          fontSize="9"
          fill="#1F211D"
          letterSpacing="0.12em"
        >
          SAWAH
        </text>
        <text
          x={isLandscape ? 82 : 118}
          y={isLandscape ? 188 : 258}
          fontFamily="monospace"
          fontSize="6"
          fill="#6B695E"
          letterSpacing="0.16em"
        >
          {isLandscape ? '297 × 210 MM' : '210 × 297 MM'}
        </text>
      </svg>
    </div>
  );
}

// 5. Front Artwork Presentation inside the Hanging Frame
function FrameArt({
  item,
  dimRef,
}: {
  item: PictureRailItem;
  shape?: ItemShape;
  unit?: number;
  lit?: number;
  lightRef?: React.Ref<HTMLSpanElement>;
  glareRef?: React.Ref<HTMLSpanElement>;
  dimRef?: React.Ref<HTMLSpanElement>;
}) {
  const isLandscape = (item.aspect ?? 0.707) > 1;
  const finish = item.frame === 'white' ? 'white' : 'black';

  return (
    <div
      className={`relative w-full h-full select-none ${
        finish === 'white'
          ? 'filter drop-shadow-[0_4px_14px_rgba(31,33,29,0.20)] drop-shadow-[0_1px_3px_rgba(31,33,29,0.16)]'
          : 'filter drop-shadow-[0_4px_16px_rgba(0,0,0,0.35)] dark:drop-shadow-[0_0_1px_rgba(245,240,220,0.35)] dark:drop-shadow-[0_8px_24px_rgba(0,0,0,0.7)]'
      }`}
    >
      {/* Real Physical Code-Generated Frame via SAWAH FramePreview */}
      <FramePreview
        src={item.image}
        alt={item.title}
        finish={finish}
        orientation={isLandscape ? 'landscape' : 'portrait'}
        aspectRatio="gallery-fill"
        showGlassSheen={true}
        className="w-full h-full"
      />

      {/* Subtle Ambient Dimming Overlay for background non-focused frames */}
      <span
        ref={dimRef}
        data-dim
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 block bg-black/15 opacity-0 rounded-[1px] transition-opacity duration-300"
      />
    </div>
  );
}

// 6. Back of Physical Frame (Protective backing board, Wall hook, Gallery Label)
function FrameBack({ item, shape, unit }: { item: PictureRailItem; shape: ItemShape; unit: number }) {
  const frameW = shape.w * unit;
  const frameH = shape.h * unit;
  const moldBack = Math.max(4, shape.mold * unit * 0.85);
  const innerW = frameW - moldBack * 2;
  const innerH = frameH - moldBack * 2;
  const borderOffset = clamp(unit * 0.035, 4, 12);
  const ringY = innerH * 0.24;
  const ringX = [innerW * 0.16, innerW * 0.84];
  const wireDropY = ringY + innerH * 0.13;
  const labelFontSize = clamp(unit * 0.034, 8.5, 13);

  return (
    <div
      className="absolute inset-0 overflow-hidden rounded-[2px]"
      style={{
        background:
          'repeating-linear-gradient(90.6deg, transparent 0 3px, color-mix(in oklab, sienna 12%, transparent) 3px 3.6px, transparent 3.6px 8px), linear-gradient(to bottom, color-mix(in oklab, burlywood 70%, white), color-mix(in oklab, burlywood 85%, sienna))',
        boxShadow: 'inset 0 0 0 0.6px rgba(0,0,0,0.4)',
      }}
    >
      <div
        className="absolute"
        style={{
          inset: moldBack,
          background:
            'repeating-linear-gradient(33deg, transparent 0 2.6px, color-mix(in oklab, sienna 7%, transparent) 2.6px 3.4px), repeating-linear-gradient(-61deg, transparent 0 4px, rgba(255,255,255,0.06) 4px 4.8px), linear-gradient(160deg, color-mix(in oklab, tan 82%, white), color-mix(in oklab, tan 70%, sienna))',
          boxShadow: `inset 0 0 0 ${borderOffset}px color-mix(in oklab, peru 52%, tan), inset 0 0 0 ${borderOffset + 0.6}px rgba(160,82,45,0.3), 0 0 0 0.5px rgba(0,0,0,0.3)`,
        }}
      >
        {/* Steel Wire & Brass D-Rings on Back */}
        <svg aria-hidden="true" className="absolute inset-0 overflow-visible" width={innerW} height={innerH}>
          <path
            d={`M${ringX[0]},${ringY + 5} Q${innerW / 2},${wireDropY + 10} ${ringX[1]},${ringY + 5}`}
            fill="none"
            stroke="rgba(0,0,0,0.3)"
            strokeWidth="2.2"
            transform="translate(0.8 1.4)"
          />
          <path
            d={`M${ringX[0]},${ringY + 5} Q${innerW / 2},${wireDropY + 10} ${ringX[1]},${ringY + 5}`}
            fill="none"
            stroke="color-mix(in oklab, gray 70%, white)"
            strokeWidth="1.6"
          />
          <path
            d={`M${ringX[0]},${ringY + 5} Q${innerW / 2},${wireDropY + 10} ${ringX[1]},${ringY + 5}`}
            fill="none"
            stroke="white"
            strokeOpacity="0.55"
            strokeWidth="0.5"
            strokeDasharray="1.2 1.6"
          />
          {ringX.map((rx, idx) => (
            <g key={rx}>
              <path
                d={`M${rx + (idx ? -4 : 4)},${ringY + 5} l${idx ? -9 : 9},2.2 l${idx ? 1.6 : -1.6},1.4 l${idx ? -8 : 8},1.6`}
                fill="none"
                stroke="color-mix(in oklab, gray 60%, white)"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
              <rect
                x={rx - 5}
                y={ringY - 9}
                width="10"
                height="13"
                rx="2"
                fill="color-mix(in oklab, gray 55%, white)"
                stroke="rgba(0,0,0,0.35)"
                strokeWidth="0.6"
              />
              <circle cx={rx} cy={ringY - 5} r="1.5" fill="color-mix(in oklab, gray 70%, black)" />
              <circle cx={rx} cy={ringY + 0.4} r="1.5" fill="color-mix(in oklab, gray 70%, black)" />
              <path
                d={`M${rx - 4.5},${ringY + 3} Q${rx - 4.5},${ringY + 10} ${rx},${ringY + 10} Q${rx + 4.5},${ringY + 10} ${rx + 4.5},${ringY + 3}`}
                fill="none"
                stroke="color-mix(in oklab, gray 45%, white)"
                strokeWidth="2"
              />
              <path
                d={`M${rx - 4.5},${ringY + 3} Q${rx - 4.5},${ringY + 10} ${rx},${ringY + 10}`}
                fill="none"
                stroke="white"
                strokeOpacity="0.6"
                strokeWidth="0.6"
              />
            </g>
          ))}
          {/* Felt Bumper Pads */}
          {[
            [borderOffset * 2.2, innerH - borderOffset * 2.2],
            [innerW - borderOffset * 2.2, innerH - borderOffset * 2.2],
          ].map(([bx, by]) => (
            <g key={`${bx}-${by}`}>
              <circle cx={bx} cy={by} r={clamp(unit * 0.03, 3, 7)} fill="color-mix(in oklab, black 70%, white)" />
              <circle
                cx={(bx ?? 0) - 0.8}
                cy={(by ?? 0) - 0.9}
                r={clamp(unit * 0.012, 1, 2.6)}
                fill="white"
                fillOpacity="0.35"
              />
            </g>
          ))}
        </svg>

        {/* SAWAH Gallery Specification Label */}
        <div
          data-back-label
          className="absolute left-1/2 -translate-x-1/2 rounded-[2px] text-left border border-[#DED8CC]"
          style={{
            bottom: innerH * 0.12,
            width: clamp(innerW * 0.72, 130, 320),
            padding: `${labelFontSize * 0.8}px ${labelFontSize}px`,
            fontSize: labelFontSize,
            lineHeight: 1.35,
            background: '#FAF8F5',
            color: BACK_LABEL_TEXT,
            boxShadow: '0 2px 4px rgba(0,0,0,0.15)',
          }}
        >
          <div className="flex items-center justify-between pb-1 mb-1 border-b border-[#DED8CC]">
            <p className="uppercase text-[0.68em] tracking-[0.2em] text-[#6B695E] font-mono">
              SAWAH · FRAME SPEC
            </p>
            {item.tag && <span className="text-[0.72em] font-mono text-[#F15B3B] font-semibold">{item.tag}</span>}
          </div>

          <p className="font-serif font-normal text-[1.22em] leading-snug">{item.title}</p>
          {(item.artist || item.year) && (
            <p className="text-[0.85em] text-[#6B695E] mt-0.5 font-mono">
              {[item.artist, item.year].filter(Boolean).join(' · ')}
            </p>
          )}

          {item.details && item.details.length > 0 && (
            <ul className="mt-1.5 pt-1.5 border-t border-[#DED8CC]/70 space-y-0.5 text-[0.8em] text-[#1F211D]/80">
              {item.details.map((detail) => (
                <li key={detail} className="flex items-center gap-1.5">
                  <span className="w-1 h-1 rounded-full bg-[#1F211D]/40" />
                  <span>{detail}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Genuine Signature Seal */}
          <div className="mt-2 pt-1 border-t border-[#DED8CC] flex items-center justify-between text-[0.7em] text-[#6B695E]">
            <span className="font-mono tracking-wider">A4 CONTEMPORARY</span>
            <span className="font-serif italic">Handcrafted</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// 7. Interactive 3D Lift-Off Inspector Modal
function DetailModal({
  uid,
  item,
  shape,
  index,
  total,
  labels,
  reduced,
  sourceRect,
  onLift,
  onClose,
}: {
  uid: string;
  item: PictureRailItem;
  shape: ItemShape;
  index: number;
  total: number;
  labels: Required<PictureRailGalleryLabels>;
  reduced: boolean;
  sourceRect: () => DOMRect | null;
  onLift: (lifted: boolean) => void;
  onClose: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const figureRef = useRef<HTMLDivElement>(null);
  const spinRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const [face, setFace] = useState<'front' | 'back'>('front');
  const [activeAnim, setActiveAnim] = useState(false);

  const getFitUnit = useCallback(
    (s: ItemShape): number => {
      if (typeof window === 'undefined') return 240;
      const padW = window.innerWidth < 768 ? 48 : 360;
      const padH = 140;
      const availW = Math.max(180, window.innerWidth - padW);
      const availH = Math.max(220, window.innerHeight - padH);
      return Math.min(availW / s.w, availH / s.h, 320);
    },
    []
  );

  const [unit, setUnit] = useState(() => getFitUnit(shape));

  const spinState = useRef({
    value: 0,
    target: 0,
    velocity: 0,
    raf: 0,
    last: 0,
    dragging: false,
    startX: 0,
    startAngle: 0,
  });
  const closingRef = useRef(false);
  const titleId = `${uid}-detail-title`;

  useEffect(() => {
    const onResize = () => setUnit(getFitUnit(shape));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [shape, getFitUnit]);

  const animateSpin = useCallback(() => {
    const s = spinState.current;
    const el = spinRef.current;
    const loop = (now: number) => {
      const dt = s.last ? Math.min(0.1, (now - s.last) / 1000) : 0.016;
      s.last = now;
      const steps = Math.ceil(dt / 0.012);
      for (let i = 0; i < steps; i++) {
        const spring = -90 * (s.value - s.target) - 2 * Math.sqrt(90) * 0.82 * s.velocity;
        s.velocity += (spring * dt) / steps;
        s.value += (s.velocity * dt) / steps;
      }
      if (el) el.style.transform = `rotateY(${s.value.toFixed(2)}deg)`;

      if (Math.abs(s.value - s.target) < 0.05 && Math.abs(s.velocity) < 0.05) {
        s.value = s.target;
        if (el) el.style.transform = `rotateY(${s.value}deg)`;
        s.raf = 0;
        s.last = 0;
        return;
      }
      s.raf = requestAnimationFrame(loop);
    };

    if (reduced) {
      s.value = s.target;
      if (el) el.style.transform = `rotateY(${s.value}deg)`;
      return;
    }
    if (!s.raf) s.raf = requestAnimationFrame(loop);
  }, [reduced]);

  const setTargetFace = useCallback(
    (targetFace: 'front' | 'back') => {
      const s = spinState.current;
      const nearestFullTurn = Math.round(s.value / 360) * 360;
      s.target = nearestFullTurn + (targetFace === 'back' ? 180 : 0);
      if (Math.abs(s.target - s.value) > 180) {
        s.target -= 360 * Math.sign(s.target - s.value);
      }
      setFace(targetFace);
      animateSpin();
    },
    [animateSpin]
  );

  useLayoutEffect(() => {
    const fig = figureRef.current;
    // Batch all DOM layout reads BEFORE writing body overflow to avoid forced reflow
    const src = sourceRect();
    const targetRect = fig && src && !reduced && src.width > 0 ? fig.getBoundingClientRect() : null;
    closeBtnRef.current?.focus({ preventScroll: true });
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    let anim: Animation | null = null;
    if (fig && src && targetRect && targetRect.width > 0) {
      const scale = src.width / targetRect.width;
      const dx = src.left + src.width / 2 - (targetRect.left + targetRect.width / 2);
      const dy = src.top + src.height / 2 - (targetRect.top + targetRect.height / 2);
      const arc = Math.min(90, Math.abs(dy) * 0.25 + 30);
      onLift(true);
      anim = fig.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
          {
            transform: `translate(${dx * 0.4}px, ${dy * 0.4 - arc}px) scale(${((scale + 1) / 2) * 1.03}) rotate(${dx > 0 ? -2.5 : 2.5}deg)`,
            offset: 0.5,
          },
          { transform: 'none' },
        ],
        { duration: 680, easing: 'cubic-bezier(.22,.85,.3,1)' }
      );
    } else {
      onLift(true);
    }

    const rafId = requestAnimationFrame(() => setActiveAnim(true));
    const s = spinState.current;

    return () => {
      cancelAnimationFrame(rafId);
      anim?.cancel();
      document.body.style.overflow = prevOverflow;
      cancelAnimationFrame(s.raf);
      s.raf = 0;
      onLift(false);
    };
  }, [sourceRect, reduced, onLift]);

  const handleClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setActiveAnim(false);

    const fig = figureRef.current;
    const src = sourceRect();
    if (!fig || !src || reduced || src.width === 0) {
      onClose();
      return;
    }

    const cur = fig.getBoundingClientRect();
    const scale = src.width / cur.width;
    const dx = src.left + src.width / 2 - (cur.left + cur.width / 2);
    const dy = src.top + src.height / 2 - (cur.top + cur.height / 2);

    const anim = fig.animate(
      [
        { transform: 'none' },
        { transform: `translate(${dx * 0.6}px, ${dy * 0.6 - 30}px) scale(${(scale + 1) / 2})`, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
      ],
      { duration: 560, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'forwards' }
    );
    anim.onfinish = () => onClose();
  }, [sourceRect, reduced, onClose]);

  // Keyboard navigation inside modal
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        setTargetFace(face === 'front' ? 'back' : 'front');
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [handleClose, setTargetFace, face]);

  const frameWidthPx = shape.w * unit;
  const frameHeightPx = shape.h * unit;
  const metaSubtitle = [item.artist, item.year].filter(Boolean).join(' · ');

  return createPortal(
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto px-4 pt-16 pb-6 sm:p-6 text-[#1F211D]"
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 bg-[#F4F0E8]/90 backdrop-blur-xl transition-opacity duration-300 motion-reduce:transition-none ${
          activeAnim ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={handleClose}
      />

      {/* Close button */}
      <button
        ref={closeBtnRef}
        type="button"
        onClick={handleClose}
        aria-label={labels.close}
        className={`min-h-[44px] absolute right-4 top-4 sm:right-6 sm:top-6 z-10 inline-flex items-center gap-2 rounded-full border border-[#DED8CC] bg-[#FAF8F5] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#1F211D] shadow-xs outline-none transition-[opacity,transform,background-color] duration-300 hover:bg-white hover:border-[#1F211D] focus-visible:ring-2 focus-visible:ring-[#F15B3B] motion-reduce:transition-none cursor-pointer ${
          activeAnim ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <span>{labels.close}</span>
        <X className="w-3.5 h-3.5" />
      </button>

      {/* Modal Content Stage */}
      <div className="relative my-auto grid w-full max-w-5xl items-center justify-items-center gap-6 sm:gap-8 pt-6 sm:pt-12 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:gap-14">
        {/* 3D Spin Stage for Hanging Frame */}
        <div
          ref={figureRef}
          data-figure
          className="relative"
          style={{ width: frameWidthPx, height: frameHeightPx }}
        >
          {/* Floor Shadow */}
          <div
            aria-hidden="true"
            className="absolute inset-x-[10%] -bottom-[8%] h-[16%] rounded-[50%] bg-black opacity-[0.24] blur-xl"
          />

          <div
            data-spin-area
            className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing"
            style={{ perspective: '1600px' }}
            onPointerDown={(e) => {
              const s = spinState.current;
              s.dragging = true;
              s.startX = e.clientX;
              s.startAngle = s.value;
              cancelAnimationFrame(s.raf);
              s.raf = 0;
              s.last = 0;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const s = spinState.current;
              if (s.dragging) {
                s.value = clamp(s.startAngle + (e.clientX - s.startX) * 0.45, s.startAngle - 220, s.startAngle + 220);
                if (spinRef.current) {
                  spinRef.current.style.transform = `rotateY(${s.value.toFixed(2)}deg)`;
                }
              }
            }}
            onPointerUp={() => {
              const s = spinState.current;
              if (!s.dragging) return;
              s.dragging = false;
              const normalized = ((s.value % 360) + 360) % 360;
              setTargetFace(normalized > 90 && normalized < 270 ? 'back' : 'front');
            }}
            onPointerCancel={() => {
              spinState.current.dragging = false;
              setTargetFace(face);
            }}
          >
            <div ref={spinRef} className="absolute inset-0 [transform-style:preserve-3d]">
              <div data-face="front" className="absolute inset-0 [backface-visibility:hidden]">
                <FrameArt item={item} shape={shape} unit={unit} lit={0.9} />
              </div>
              <div
                data-face="back"
                className="absolute inset-0 [backface-visibility:hidden]"
                style={{ transform: 'rotateY(180deg)' }}
              >
                <FrameBack item={item} shape={shape} unit={unit} />
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar Product Metadata & Action */}
        <div
          className={`flex flex-col gap-4 text-center transition-[opacity,transform] delay-150 duration-500 motion-reduce:transition-none md:text-left ${
            activeAnim ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
          }`}
        >
          <div className="flex items-center justify-center md:justify-start gap-2 text-xs font-mono tracking-[0.2em] uppercase text-[#6B695E]">
            <span className="w-1.5 h-1.5 bg-[#F15B3B]" />
            <span>
              {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </span>
          </div>

          <h3 id={titleId} className="font-serif text-3xl sm:text-4xl font-normal text-[#1F211D] tracking-tight leading-tight">
            {item.title}
          </h3>

          {metaSubtitle && (
            <p className="text-xs font-mono tracking-wide text-[#6B695E]">{metaSubtitle}</p>
          )}

          {item.tag && (
            <p className="font-serif text-2xl font-normal text-[#1F211D] tabular-nums">{item.tag}</p>
          )}

          {/* Explicit Front / Back View Toggle for effortless mobile touch inspection */}
          <div
            className="inline-flex items-center self-center md:self-start rounded-[2px] border border-[#DED8CC] bg-[#FAF8F5] p-1 gap-1"
            role="group"
            aria-label="Inspect frame side"
          >
            <button
              type="button"
              onClick={() => setTargetFace('front')}
              aria-pressed={face === 'front'}
              className={`min-h-[40px] px-4 py-2 text-[11px] font-mono tracking-[0.14em] uppercase rounded-[1px] transition-colors cursor-pointer ${
                face === 'front'
                  ? 'bg-[#1F211D] text-[#F4F0E8]'
                  : 'text-[#6B695E] hover:text-[#1F211D]'
              }`}
            >
              {labels.front} View
            </button>
            <button
              type="button"
              onClick={() => setTargetFace('back')}
              aria-pressed={face === 'back'}
              className={`min-h-[40px] px-4 py-2 text-[11px] font-mono tracking-[0.14em] uppercase rounded-[1px] transition-colors cursor-pointer ${
                face === 'back'
                  ? 'bg-[#1F211D] text-[#F4F0E8]'
                  : 'text-[#6B695E] hover:text-[#1F211D]'
              }`}
            >
              {labels.back} &amp; Specs
            </button>
          </div>

          {/* Explore Product in Store Link */}
          <div className="pt-3 border-t border-[#DED8CC] flex flex-col sm:flex-row gap-3 items-stretch justify-start">
            <Link
              href={`/products/${item.slug || item.productId || item.id}`}
              onClick={handleClose}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-[2px] bg-[#1F211D] px-6 py-3.5 text-xs font-semibold tracking-wider uppercase text-[#F4F0E8] hover:bg-[#1F211D]/90 active:translate-y-[1px] transition-all cursor-pointer shadow-xs"
            >
              <span>Explore Frame</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ---------------------------------------------------------------------------
// MAIN PICTURE RAIL GALLERY COMPONENT
// ---------------------------------------------------------------------------

export const PictureRailGallery: React.FC<PictureRailGalleryProps> = ({
  items,
  eyebrow,
  heading,
  caption,
  action,
  autoplay = false,
  interval = 2600,
  active,
  onActiveChange,
  onOpenChange,
  labels = DEFAULT_LABELS,
  className = '',
  ...restProps
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const count = items.length;
  const isControlled = active !== undefined;

  const stageRef = useRef<HTMLDivElement>(null);
  const stageLeftRef = useRef<number | null>(null);
  const mobileTrackRef = useRef<HTMLDivElement>(null);
  const mobileCardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mobileCardCentersRef = useRef<number[]>([]);
  const mobileTrackHalfWidthRef = useRef<number>(0);
  const mobileScrollRafRef = useRef<number>(0);
  const hangRefs = useRef<(HTMLDivElement | null)[]>([]);
  const shadowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const swingRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tiltRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const lightRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const glareRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const dimRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const blurRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const washRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const simRef = useRef<PhysicsSim>(emptySim());
  const shapes = useMemo(() => items.map(shapeOf), [items]);
  const drops = useMemo(() => items.map((item) => item.drop ?? 0), [items]);

  const [containerWidth, setContainerWidth] = useState(0);
  const isMobileRail = containerWidth > 0 && containerWidth < 640;
  const layout = useMemo(() => layoutFor(shapes, drops, containerWidth), [shapes, drops, containerWidth]);

  const [internalActive, setInternalActive] = useState<number | null>(null);
  const activeIndex = isControlled ? active ?? null : internalActive;
  const validActive = activeIndex !== null && activeIndex >= 0 && activeIndex < count ? activeIndex : null;

  const [focusIndex, setFocusIndex] = useState(0);
  const [modalIndex, setModalIndex] = useState<number | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [autoPlayEnabled, setAutoPlayEnabled] = useState(autoplay);
  const [liftedIndex, setLiftedIndex] = useState<number | null>(null);
  const pendingClickRef = useRef(-1);

  const pointerState = useRef({
    id: -1,
    index: -1,
    x: 0,
    y: 0,
    moved: false,
    kind: '',
    swipe: 0,
    grab: 0,
    lastX: 0,
    lastT: 0,
    v: 0,
  });

  const stateRef = useRef({
    active: null as number | null,
    layout,
    shapes,
    reduced: reducedMotion,
    count,
    openIndex: null as number | null,
    carouselIndex: Math.min(1, Math.max(0, count - 1)),
  });

  stateRef.current = {
    ...stateRef.current,
    active: validActive,
    layout,
    shapes,
    reduced: reducedMotion,
    count,
    openIndex: modalIndex,
  };

  const carouselActiveIndex = isMobileRail
    ? validActive ?? focusIndex
    : layout.carousel
    ? validActive ?? stateRef.current.carouselIndex
    : null;

  // Media query prefers-reduced-motion
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotion = () => setReducedMotion(media.matches);
    updateMotion();
    media.addEventListener('change', updateMotion);
    return () => media.removeEventListener('change', updateMotion);
  }, []);

  useEffect(() => {
    setAutoPlayEnabled(autoplay);
  }, [autoplay]);

  // Measure stage width via ResizeObserver (avoids synchronous clientWidth forced reflow on mount)
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = (w: number) => {
      stageLeftRef.current = null;
      setContainerWidth((prev) => (Math.abs(prev - w) < 0.5 ? prev : Math.round(w * 100) / 100));
    };

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) measure(entry.contentRect.width);
      });
      ro.observe(stage);
      return () => ro.disconnect();
    }

    const rafId = requestAnimationFrame(() => {
      if (stageRef.current) measure(stageRef.current.clientWidth);
    });
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Cache mobile card centers after layout so scroll handling avoids per-card offsetLeft/offsetWidth reads
  useEffect(() => {
    if (!isMobileRail || typeof window === 'undefined') {
      mobileCardCentersRef.current = [];
      return;
    }
    const rafId = requestAnimationFrame(() => {
      const track = mobileTrackRef.current;
      if (!track) return;
      mobileTrackHalfWidthRef.current = track.clientWidth / 2;
      const centers: number[] = [];
      for (let i = 0; i < count; i++) {
        const card = mobileCardRefs.current[i];
        centers[i] = card ? card.offsetLeft + card.offsetWidth / 2 : 0;
      }
      mobileCardCentersRef.current = centers;
    });
    return () => cancelAnimationFrame(rafId);
  }, [isMobileRail, count, containerWidth]);

  useEffect(() => {
    return () => {
      if (mobileScrollRafRef.current) {
        cancelAnimationFrame(mobileScrollRafRef.current);
      }
    };
  }, []);

  // Compute resting target X positions
  const computeTargets = useCallback(
    (l: RailLayout, act: number | null, carIdx: number): number[] => {
      const numShapes = shapes.length;
      const widths = shapes.map((s, i) => s.w * l.unit * (i === act ? SCALE_ACTIVE : 1));
      const getGap = (i: number) => l.unit * (GAP_RATIO + (act !== null && (i === act || i + 1 === act) ? EXTRA_ACTIVE_GAP : 0));
      const targets = widths.map(() => 0);

      if (l.carousel) {
        const centerIdx = clamp(act ?? carIdx, 0, Math.max(0, numShapes - 1));
        targets[centerIdx] = l.width / 2;
        for (let i = centerIdx + 1; i < numShapes; i++) {
          targets[i] = (targets[i - 1] ?? 0) + ((widths[i - 1] ?? 0) + (widths[i] ?? 0)) / 2 + getGap(i - 1);
        }
        for (let i = centerIdx - 1; i >= 0; i--) {
          targets[i] = (targets[i + 1] ?? 0) - ((widths[i + 1] ?? 0) + (widths[i] ?? 0)) / 2 - getGap(i);
        }
        return targets;
      }

      let totalWidth = 0;
      for (let i = 0; i < numShapes; i++) {
        totalWidth += (widths[i] ?? 0) + (i < numShapes - 1 ? getGap(i) : 0);
      }
      let curX = (l.width - totalWidth) / 2;
      for (let i = 0; i < numShapes; i++) {
        targets[i] = curX + (widths[i] ?? 0) / 2;
        curX += (widths[i] ?? 0) + getGap(i);
      }
      return targets;
    },
    [shapes]
  );

  // Apply simulated physics state directly to DOM elements
  const applyDOM = useCallback((i: number) => {
    const sim = simRef.current;
    const { layout: curLayout, shapes: curShapes, count: curCount } = stateRef.current;
    const s = curShapes[i];
    if (!s) return;

    const frameW = s.w * curLayout.unit;
    const curX = sim.x[i] ?? 0;
    const swingDeg = sim.sw[i] ?? 0;
    const elev = clamp(sim.e[i] ?? 0, 0, 1.2);
    const elevNorm = clamp(elev, 0, 1);
    const tiltDeg = (sim.ty[i] ?? 0) * elevNorm;

    const translate = `translate3d(${(curX - frameW / 2).toFixed(2)}px,0,0)`;
    const hangEl = hangRefs.current[i];
    if (hangEl) hangEl.style.transform = translate;

    const shadowEl = shadowRefs.current[i];
    if (shadowEl) shadowEl.style.transform = translate;

    const swingEl = swingRefs.current[i];
    if (swingEl) swingEl.style.transform = 'none';

    const tiltEl = tiltRefs.current[i];
    if (tiltEl) {
      tiltEl.style.transform = `perspective(1000px) translate3d(0, ${(-3 * elev).toFixed(2)}px, ${(8 * elev).toFixed(2)}px) rotateY(${(tiltDeg * 0.25).toFixed(2)}deg) scale(${(1 + 0.02 * elev).toFixed(4)})`;
    }

    const blurEl = blurRefs.current[i];
    if (blurEl) {
      blurEl.style.transform = `translate3d(0, ${(6 + 4 * elev).toFixed(2)}px, 0) scale(${(1 + 0.03 * elev).toFixed(4)})`;
      blurEl.style.opacity = (0.24 + 0.08 * elevNorm).toFixed(3);
    }

    let maxOtherElev = 0;
    for (let o = 0; o < curCount; o++) {
      if (o !== i) maxOtherElev = Math.max(maxOtherElev, sim.e[o] ?? 0);
    }
    const dimEl = dimRefs.current[i];
    if (dimEl) dimEl.style.opacity = (0.12 * clamp(maxOtherElev, 0, 1) * (1 - elevNorm)).toFixed(4);
  }, []);

  // Physics animation tick
  const stepPhysics = useCallback(
    (now: number) => {
      const sim = simRef.current;
      const { layout: curLayout, shapes: curShapes, count: curCount } = stateRef.current;
      const dt = sim.last ? Math.min(0.1, (now - sim.last) / 1000) : 1 / 60;
      sim.last = now;

      const subSteps = Math.max(3, Math.ceil(dt / 0.0115));
      const stepDt = dt / subSteps;
      const gap = CONTACT_EPSILON * curLayout.unit;
      const isFree = now > sim.free;

      for (let s = 0; s < subSteps; s++) {
        for (let i = 0; i < curCount; i++) {
          const shape = curShapes[i];
          if (!shape) continue;
          const pendLen = pendulumLength(curLayout, shape, i);

          if (i !== sim.drag) {
            const vx = sim.vx[i] ?? 0;
            const kSpring = isFree ? 130 : 0;
            const kDamp = isFree ? 2 * Math.sqrt(130) * 0.86 : 3.2;
            const forceX = -kSpring * ((sim.x[i] ?? 0) - (sim.tx[i] ?? 0)) - kDamp * vx;
            sim.vx[i] = vx + forceX * stepDt;
            sim.x[i] = (sim.x[i] ?? 0) + (sim.vx[i] ?? 0) * stepDt;
          }

          const elevForce = -150 * ((sim.e[i] ?? 0) - (sim.te[i] ?? 0)) - 2 * Math.sqrt(150) * 0.78 * (sim.ve[i] ?? 0);
          sim.ve[i] = (sim.ve[i] ?? 0) + elevForce * stepDt;
          sim.e[i] = (sim.e[i] ?? 0) + (sim.ve[i] ?? 0) * stepDt;

          const tiltForce = -110 * ((sim.ty[i] ?? 0) - (sim.tty[i] ?? 0)) - 2 * Math.sqrt(110) * 0.72 * (sim.vty[i] ?? 0);
          sim.vty[i] = (sim.vty[i] ?? 0) + tiltForce * stepDt;
          sim.ty[i] = (sim.ty[i] ?? 0) + (sim.vty[i] ?? 0) * stepDt;

          sim.sw[i] = 0;
          sim.vsw[i] = 0;
        }
        resolveContacts(sim, curLayout, curShapes, gap);
      }

      // Smooth horizontal velocity
      const decay = 1 - Math.exp(-dt / 0.035);
      for (let i = 0; i < curCount; i++) {
        const curX = sim.x[i] ?? 0;
        const curHv = sim.hv[i] ?? 0;
        const targetHv = curHv + ((curX - (sim.hx[i] ?? curX)) / dt - curHv) * decay;
        sim.hx[i] = curX;
        sim.hv[i] = targetHv;
        sim.sw[i] = 0;
        sim.vsw[i] = 0;
      }

      if (sim.drag >= 0) {
        sim.vx[sim.drag] = sim.hv[sim.drag] ?? 0;
      }

      let keepRunning = sim.drag >= 0 || now < sim.free;
      for (let i = 0; i < curCount; i++) {
        applyDOM(i);
        if (
          Math.abs(sim.vx[i] ?? 0) > 0.4 ||
          (isFree && Math.abs((sim.x[i] ?? 0) - (sim.tx[i] ?? 0)) > 0.25) ||
          Math.abs((sim.e[i] ?? 0) - (sim.te[i] ?? 0)) > 0.002 ||
          Math.abs(sim.ve[i] ?? 0) > 0.01 ||
          Math.abs((sim.ty[i] ?? 0) - (sim.tty[i] ?? 0)) > 0.02 ||
          Math.abs(sim.vty[i] ?? 0) > 0.05
        ) {
          keepRunning = true;
        }
      }

      if (keepRunning) {
        sim.raf = requestAnimationFrame(stepPhysics);
      } else {
        sim.raf = 0;
        sim.last = 0;
        for (let i = 0; i < curCount; i++) {
          if (isFree) sim.x[i] = sim.tx[i] ?? 0;
          sim.hx[i] = sim.x[i] ?? 0;
          sim.hv[i] = 0;
          sim.vx[i] = 0;
          sim.e[i] = sim.te[i] ?? 0;
          sim.ve[i] = 0;
          sim.ty[i] = sim.tty[i] ?? 0;
          sim.vty[i] = 0;
          sim.sw[i] = 0;
          sim.vsw[i] = 0;
          applyDOM(i);
        }
      }
    },
    [applyDOM]
  );

  const startPhysics = useCallback(() => {
    if (isMobileRail) return;
    const sim = simRef.current;
    if (stateRef.current.reduced) {
      for (let i = 0; i < stateRef.current.count; i++) {
        sim.x[i] = sim.tx[i] ?? 0;
        sim.vx[i] = 0;
        sim.hx[i] = sim.x[i] ?? 0;
        sim.hv[i] = 0;
        sim.e[i] = sim.te[i] ?? 0;
        sim.ve[i] = 0;
        sim.ty[i] = sim.tty[i] ?? 0;
        sim.vty[i] = 0;
        sim.sw[i] = 0;
        sim.vsw[i] = 0;
        applyDOM(i);
      }
      return;
    }
    if (!sim.raf) {
      sim.last = 0;
      sim.raf = requestAnimationFrame(stepPhysics);
    }
  }, [applyDOM, stepPhysics, isMobileRail]);

  // Sync positions when layout or active changes (desktop/tablet rail only)
  useLayoutEffect(() => {
    if (!layout.width || isMobileRail) return;
    const sim = simRef.current;
    const targets = computeTargets(layout, validActive, stateRef.current.carouselIndex);
    const lengthChanged = sim.x.length !== count;

    for (let i = 0; i < count; i++) {
      sim.tx[i] = (targets[i] ?? 0) + (layout.carousel ? pointerState.current.swipe : 0);
      sim.te[i] = i === validActive ? 1 : 0;
      if (i !== validActive) sim.tty[i] = 0;

      if (lengthChanged || reducedMotion) {
        sim.x[i] = sim.tx[i] ?? 0;
        sim.vx[i] = 0;
        sim.hx[i] = sim.x[i] ?? 0;
        sim.hv[i] = 0;
        sim.e[i] = sim.te[i] ?? 0;
        sim.ve[i] = 0;
        sim.ty[i] = sim.tty[i] ?? 0;
        sim.vty[i] = 0;
        sim.sw[i] = 0;
        sim.vsw[i] = 0;
      }
    }

    if (lengthChanged) {
      for (const arr of [sim.x, sim.vx, sim.tx, sim.sw, sim.vsw, sim.e, sim.ve, sim.te, sim.ty, sim.vty, sim.tty, sim.hx, sim.hv]) {
        arr.length = count;
      }
    }

    for (let i = 0; i < count; i++) applyDOM(i);
    startPhysics();
  }, [layout, validActive, count, reducedMotion, computeTargets, applyDOM, startPhysics, isMobileRail]);

  // Keep carouselIndex in sync with active changes
  const prevActiveRef = useRef<number | null>(null);
  useEffect(() => {
    const prev = prevActiveRef.current;
    prevActiveRef.current = validActive;
    if (prev !== validActive && validActive !== null) {
      stateRef.current.carouselIndex = validActive;
    }
  }, [validActive]);

  const setActive = useCallback(
    (index: number | null) => {
      if (isControlled) {
        onActiveChange?.(index);
      } else {
        setInternalActive(index);
      }
    },
    [isControlled, onActiveChange]
  );

  // Autoplay support
  const stopAutoplay = useCallback(() => setAutoPlayEnabled(false), []);
  useEffect(() => {
    if (!autoPlayEnabled || count <= 1 || modalIndex !== null) return;
    const timer = window.setInterval(() => {
      const cur = stateRef.current.active ?? stateRef.current.carouselIndex;
      const next = (cur + 1) % count;
      setActive(next);
    }, interval);
    return () => window.clearInterval(timer);
  }, [autoPlayEnabled, count, modalIndex, interval, setActive]);

  // Pointer interactions (swipe / drag navigation moving all components together)
  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const ps = pointerState.current;
      const sim = simRef.current;
      const { layout: curLayout, count: curCount } = stateRef.current;

      if (ps.id === e.pointerId) {
        const dx = e.clientX - ps.lastX;
        const dt = Math.max(0.001, (performance.now() - ps.lastT) / 1000);
        ps.lastX = e.clientX;
        ps.lastT = performance.now();
        ps.v = dx / dt;

        if (Math.abs(e.clientX - ps.x) > 4) ps.moved = true;

        // Group swipe navigation: moves all frames together in unison on PC and mobile
        ps.swipe = e.clientX - ps.x;
        const curCenter = stateRef.current.carouselIndex;
        const targets = computeTargets(curLayout, null, curCenter);
        for (let i = 0; i < curCount; i++) {
          sim.tx[i] = (targets[i] ?? 0) + ps.swipe;
        }
        startPhysics();
        return;
      }

      // Gentle perspective tilt on active frame when cursor hovers (uses cached stage offset + physics x, zero per-move DOM reflow)
      if (e.pointerType === 'mouse' && ps.id < 0) {
        const curActive = stateRef.current.active ?? stateRef.current.carouselIndex;
        const activeShape = stateRef.current.shapes[curActive];
        if (activeShape) {
          if (stageLeftRef.current === null && stageRef.current) {
            stageLeftRef.current = stageRef.current.getBoundingClientRect().left;
          }
          const stageLeft = stageLeftRef.current ?? 0;
          const centerX = stageLeft + (sim.x[curActive] ?? curLayout.width / 2);
          const halfW = (activeShape.w * curLayout.unit) / 2;
          if (halfW > 0 && e.clientX >= centerX - halfW && e.clientX <= centerX + halfW) {
            const relX = clamp((e.clientX - centerX) / halfW, -1, 1);
            sim.tty[curActive] = relX * 6;
            startPhysics();
          } else if (sim.tty[curActive] !== 0) {
            sim.tty[curActive] = 0;
            startPhysics();
          }
        }
      }
    },
    [computeTargets, startPhysics]
  );

  const openItemModal = useCallback(
    (idx: number) => {
      stopAutoplay();
      setModalIndex(idx);
      onOpenChange?.(true);
    },
    [stopAutoplay, onOpenChange]
  );

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const target = (e.target as HTMLElement).closest('[data-frame]');
      const frameIdx = target ? parseInt(target.getAttribute('data-frame') || '-1', 10) : -1;
      const ps = pointerState.current;

      ps.id = e.pointerId;
      ps.index = frameIdx;
      ps.x = e.clientX;
      ps.y = e.clientY;
      ps.lastX = e.clientX;
      ps.lastT = performance.now();
      ps.v = 0;
      ps.moved = false;
      ps.kind = e.pointerType;
      ps.swipe = 0;

      e.currentTarget.setPointerCapture(e.pointerId);
    },
    []
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }

      const ps = pointerState.current;
      const sim = simRef.current;
      const curLayout = stateRef.current.layout;

      if (ps.id !== e.pointerId) return;
      ps.id = -1;

      if (ps.moved) {
        const dx = e.clientX - ps.x;
        const curActive = stateRef.current.active ?? stateRef.current.carouselIndex;
        // Sensitivity: swipe more than 35px or quick velocity flick
        const shift = Math.abs(dx) > 35 || Math.abs(ps.v) > 0.35 ? (dx < 0 ? 1 : -1) : 0;
        ps.swipe = 0;
        const newIdx = clamp(curActive + shift, 0, stateRef.current.count - 1);
        stateRef.current.carouselIndex = newIdx;
        const targets = computeTargets(curLayout, isControlled ? stateRef.current.active : newIdx, newIdx);
        for (let i = 0; i < stateRef.current.count; i++) sim.tx[i] = targets[i] ?? 0;
        startPhysics();
        setActive(newIdx);
        return;
      }

      // If user clicked or tapped without dragging
      if (!cancelled && !ps.moved && ps.index >= 0) {
        stopAutoplay();
        const curActive = stateRef.current.carouselIndex;
        if (ps.index === curActive) {
          openItemModal(ps.index);
        } else {
          // Center clicked neighboring frame
          stateRef.current.carouselIndex = ps.index;
          setActive(ps.index);
          const targets = computeTargets(curLayout, ps.index, ps.index);
          for (let i = 0; i < stateRef.current.count; i++) sim.tx[i] = targets[i] ?? 0;
          startPhysics();
        }
      }
    },
    [computeTargets, startPhysics, isControlled, setActive, stopAutoplay, openItemModal]
  );


  // Keyboard navigation
  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      stopAutoplay();
      const cur = validActive ?? focusIndex;
      const next =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
          ? count - 1
          : clamp(cur + (e.key === 'ArrowRight' ? 1 : -1), 0, count - 1);

      setFocusIndex(next);
      setActive(next);
      btnRefs.current[next]?.focus({ preventScroll: true });
    },
    [validActive, focusIndex, count, stopAutoplay, setActive]
  );

  const scrollToMobileIndex = useCallback(
    (idx: number) => {
      const next = clamp(idx, 0, Math.max(0, count - 1));
      setFocusIndex(next);
      setActive(next);
      stateRef.current.carouselIndex = next;
      const card = mobileCardRefs.current[next];
      if (card) {
        card.scrollIntoView({
          behavior: reducedMotion ? 'auto' : 'smooth',
          inline: 'center',
          block: 'nearest',
        });
      }
    },
    [count, reducedMotion, setActive]
  );

  const handleMobileScroll = useCallback(() => {
    if (!isMobileRail || mobileScrollRafRef.current) return;
    mobileScrollRafRef.current = requestAnimationFrame(() => {
      mobileScrollRafRef.current = 0;
      const track = mobileTrackRef.current;
      if (!track) return;
      const centers = mobileCardCentersRef.current;
      const halfWidth = mobileTrackHalfWidthRef.current || track.clientWidth / 2;
      const trackCenter = track.scrollLeft + halfWidth;
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < count; i++) {
        const cardCenter = centers[i];
        if (cardCenter === undefined) continue;
        const dist = Math.abs(cardCenter - trackCenter);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
      if (bestIdx !== stateRef.current.carouselIndex) {
        setFocusIndex(bestIdx);
        stateRef.current.carouselIndex = bestIdx;
        setActive(bestIdx);
      }
    });
  }, [isMobileRail, count, setActive]);

  const selectIndex = useCallback(
    (idx: number) => {
      stopAutoplay();
      const clamped = clamp(idx, 0, Math.max(0, count - 1));
      if (isMobileRail) {
        scrollToMobileIndex(clamped);
        return;
      }
      stateRef.current.carouselIndex = clamped;
      setFocusIndex(clamped);
      setActive(clamped);
      const targets = computeTargets(layout, clamped, clamped);
      for (let i = 0; i < count; i++) simRef.current.tx[i] = targets[i] ?? 0;
      startPhysics();
    },
    [stopAutoplay, count, isMobileRail, scrollToMobileIndex, setActive, computeTargets, layout, startPhysics]
  );

  const activeItem = isMobileRail
    ? items[carouselActiveIndex ?? 0] ?? null
    : validActive === null
    ? null
    : items[validActive];
  const activeSubtitle = activeItem
    ? [[activeItem.artist, activeItem.year].filter(Boolean).join(' · '), activeItem.tag].filter(Boolean).join(' · ')
    : '';

  return (
    <section
      {...restProps}
      data-slot="picture-rail-gallery"
      data-mode={isMobileRail ? 'mobile-snap' : layout.carousel ? 'carousel' : 'rail'}
      data-active={isMobileRail ? carouselActiveIndex ?? 0 : validActive ?? ''}
      aria-roledescription="picture rail gallery"
      className={`relative isolate w-full overflow-hidden bg-[#EFE9DF] text-[#1F211D] ${className}`}
    >

      {/* Editorial Header */}
      {(eyebrow || heading) && (
        <header className="relative z-10 flex flex-col items-center gap-2 px-5 sm:px-6 pt-8 sm:pt-10 text-center">
          {eyebrow && (
            <ScrollReveal distance={12} duration={0.55}>
              <div className="flex items-center gap-2 text-xs font-mono tracking-[0.24em] uppercase text-[#6B695E]">
                <span className="w-1.5 h-1.5 bg-[#F15B3B]" />
                <span>{eyebrow}</span>
              </div>
            </ScrollReveal>
          )}
          {heading && (
            <ScrollReveal delay={0.08} distance={18} duration={0.68}>
              <h2 className="font-serif text-3xl sm:text-5xl font-normal text-[#1F211D] tracking-tight leading-tight max-w-2xl">
                {heading}
              </h2>
            </ScrollReveal>
          )}
        </header>
      )}

      {/* Main Picture Rail Interactive Stage */}
      <div
        ref={stageRef}
        data-stage
        role="group"
        aria-label={typeof heading === 'string' ? heading : 'Picture rail'}
        className={`relative mt-6 sm:mt-8 w-full select-none bg-gradient-to-b from-transparent via-[#E8E1D5]/35 to-transparent dark:from-transparent dark:via-[#262B21]/90 dark:to-transparent before:pointer-events-none before:absolute before:inset-0 before:bg-[radial-gradient(ellipse_85%_70%_at_50%_40%,rgba(255,255,255,0.4)_0%,rgba(239,233,223,0)_70%)] dark:before:bg-[radial-gradient(ellipse_85%_70%_at_50%_40%,rgba(82,92,72,0.45)_0%,rgba(48,55,42,0.3)_45%,rgba(23,25,22,0)_80%)] ${
          isMobileRail ? '' : 'touch-pan-y cursor-grab active:cursor-grabbing'
        }`}
        style={isMobileRail ? undefined : { height: layout.stageH, overflowX: 'clip' }}
        onPointerEnter={
          isMobileRail
            ? undefined
            : () => {
                if (stageRef.current) {
                  stageLeftRef.current = stageRef.current.getBoundingClientRect().left;
                }
              }
        }
        onPointerMove={isMobileRail ? undefined : onPointerMove}
        onPointerDown={isMobileRail ? undefined : onPointerDown}
        onPointerUp={isMobileRail ? undefined : (e) => onPointerUp(e, false)}
        onPointerCancel={isMobileRail ? undefined : (e) => onPointerUp(e, true)}
        onPointerLeave={
          isMobileRail
            ? undefined
            : (e) => {
                if (e.pointerType !== 'mouse' || pointerState.current.id >= 0) return;
                for (let i = 0; i < count; i++) simRef.current.tty[i] = 0;
                startPhysics();
              }
        }
        onKeyDown={onKeyDown}
      >
        {/* Overhead Picture Rail Bar */}
        <div
          aria-hidden="true"
          data-rail
          className="pointer-events-none absolute inset-x-0 z-[1]"
          style={{ top: layout.railTop, height: layout.railT }}
        >
          {/* Shadow dropped below rail */}
          <div className="absolute inset-x-0 top-full h-3 bg-black/10 blur-[5px]" />
          {/* Anodized Rail Metal Texture */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(to bottom, #EBE6DC 0%, #DED8CC 16%, #C8C1B3 30%, #E8E2D5 46%, #DED8CC 62%, #B5ADA0 86%, #9C9487 100%)',
              boxShadow: '0 1px 0 rgba(31,33,29,0.14), 0 -1px 0 rgba(31,33,29,0.08)',
            }}
          />
          <div className="absolute inset-x-0 top-[30%] h-px bg-black/15" />
          <div className="absolute inset-x-0 top-0 h-px bg-white/70" />
        </div>

        {/* Mobile Native CSS Scroll-Snap Rail vs. Desktop Physics Hanging Stage */}
        {isMobileRail ? (
          <div
            ref={mobileTrackRef}
            onScroll={handleMobileScroll}
            className="relative z-10 flex items-start gap-5 overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth"
            style={{
              paddingLeft: 'max(16px, calc(50% - 92px))',
              paddingRight: 'max(16px, calc(50% - 92px))',
            }}
          >
            {items.map((item, idx) => {
              const shape = shapes[idx];
              if (!shape) return null;
              const frameW = shape.w * layout.unit;
              const frameH = shape.h * layout.unit;
              const topY = layout.tops[idx] ?? 52;
              const isCurrent = (carouselActiveIndex ?? 0) === idx;
              const wireTargetY = topY + frameH * 0.07;

              return (
                <div
                  key={item.id}
                  ref={(el) => {
                    mobileCardRefs.current[idx] = el;
                  }}
                  data-hang={idx}
                  className="snap-center shrink-0 relative flex flex-col items-center"
                  style={{ width: frameW }}
                >
                  {/* Brass Hook + Steel Hanging Wires aligned with Overhead Rail */}
                  <div className="relative w-full pointer-events-none" style={{ height: topY }}>
                    <Hook x={frameW / 2} railTop={layout.railTop} railT={layout.railT} pivotY={layout.pivotY} />
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 top-0 overflow-visible text-[#1F211D] dark:text-[#DED8CC]"
                      width={Math.max(1, frameW)}
                      height={Math.max(1, wireTargetY)}
                    >
                      {[frameW * 0.2, frameW * 0.8].map((wireX) => (
                        <g key={wireX}>
                          <line
                            x1={frameW / 2 + 0.7}
                            y1={layout.pivotY + 1.8}
                            x2={wireX + 0.7}
                            y2={wireTargetY + 0.8}
                            stroke="black"
                            strokeOpacity="0.16"
                            strokeWidth="1.4"
                          />
                          <line
                            x1={frameW / 2}
                            y1={layout.pivotY + 1}
                            x2={wireX}
                            y2={wireTargetY}
                            stroke="currentColor"
                            strokeOpacity="0.65"
                            strokeWidth="1"
                          />
                        </g>
                      ))}
                    </svg>
                  </div>

                  {/* Interactive Framed Print */}
                  <button
                    ref={(el) => {
                      btnRefs.current[idx] = el;
                    }}
                    type="button"
                    data-frame={idx}
                    data-lit={isCurrent || undefined}
                    aria-label={`${item.title} — Inspect artwork and frame`}
                    aria-pressed={isCurrent}
                    onClick={() => {
                      if (isCurrent) {
                        openItemModal(idx);
                      } else {
                        scrollToMobileIndex(idx);
                      }
                    }}
                    className={`relative block cursor-pointer rounded-[2px] outline-none transition-transform duration-300 focus-visible:ring-2 focus-visible:ring-[#F15B3B] ${
                      isCurrent ? 'scale-[1.03]' : 'scale-95 opacity-85'
                    }`}
                    style={{
                      width: frameW,
                      height: frameH,
                      visibility: liftedIndex === idx ? 'hidden' : undefined,
                    }}
                  >
                    <FrameArt item={item} shape={shape} unit={layout.unit} />
                  </button>

                  {/* Price Tag Badge */}
                  {item.tag && (
                    <div className="mt-3 mb-4 flex justify-end w-full">
                      <span
                        data-label
                        className={`whitespace-nowrap rounded-[2px] border border-[#DED8CC] bg-[#FAF8F5] px-2 py-0.5 text-[10px] font-mono leading-none tabular-nums shadow-xs ${
                          isCurrent ? 'text-[#F15B3B] border-[#1F211D]' : 'text-[#6B695E]'
                        }`}
                      >
                        {isCurrent && (
                          <span aria-hidden="true" className="mr-1 inline-block size-1.5 rounded-full bg-[#F15B3B] align-middle" />
                        )}
                        {item.tag}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <>
            {/* Ambient Warm Downlight Wash and Wall Drop Shadow Layer */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[2]">
              {items.map((item, idx) => {
                const shape = shapes[idx];
                if (!shape) return null;
                const frameW = shape.w * layout.unit;
                const frameH = shape.h * layout.unit;
                const topY = layout.tops[idx] ?? 0;
                return (
                  <div
                    key={item.id}
                    ref={(el) => {
                      shadowRefs.current[idx] = el;
                    }}
                    className="absolute left-0 top-0"
                    style={{
                      width: frameW,
                      height: 0,
                      transformOrigin: `${frameW / 2}px ${layout.pivotY + 1}px`,
                      visibility: liftedIndex === idx ? 'hidden' : undefined,
                    }}
                  >
                    {/* Natural Soft Ambient Wall Shadow cast by Hanging Frame */}
                    <span
                      className="absolute pointer-events-none"
                      style={{
                        left: 0,
                        top: topY,
                        width: frameW,
                        height: frameH,
                        filter: `blur(${Math.max(4, layout.unit * 0.045).toFixed(1)}px)`,
                      }}
                    >
                      <span
                        ref={(el) => {
                          blurRefs.current[idx] = el;
                        }}
                        className={`absolute inset-0 rounded-[2px] ${
                          item.frame === 'white' ? 'bg-[#141412]/35 scale-[1.03]' : 'bg-[#141412]/20'
                        }`}
                      />
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Hanging Frames and Suspension Wires */}
            {items.map((item, idx) => {
              const shape = shapes[idx];
              if (!shape) return null;
              const frameW = shape.w * layout.unit;
              const frameH = shape.h * layout.unit;
              const topY = layout.tops[idx] ?? 0;
              const isCurrent = validActive === idx;
              const wireTargetY = topY + frameH * 0.07;

              return (
                <div
                  key={item.id}
                  ref={(el) => {
                    hangRefs.current[idx] = el;
                  }}
                  data-hang={idx}
                  className="pointer-events-none absolute left-0 top-0"
                  style={{ width: frameW, height: 0, zIndex: isCurrent ? 30 : 10 + idx }}
                >
                  {/* Rail Hook */}
                  <Hook x={frameW / 2} railTop={layout.railTop} railT={layout.railT} pivotY={layout.pivotY} />

                  {/* Price Tag Badge */}
                  {item.tag && (
                    <span
                      data-label
                      className={`absolute whitespace-nowrap rounded-[2px] border border-[#DED8CC] bg-[#FAF8F5] px-2 py-0.5 text-[10px] font-mono leading-none tabular-nums shadow-xs transition-colors ${
                        isCurrent ? 'text-[#F15B3B] border-[#1F211D]' : 'text-[#6B695E]'
                      }`}
                      style={{ top: topY + frameH + 12, right: 0 }}
                    >
                      {isCurrent && <span aria-hidden="true" className="mr-1 inline-block size-1.5 rounded-full bg-[#F15B3B] align-middle" />}
                      {item.tag}
                    </span>
                  )}

                  {/* Hanging Wire and Frame with Pendulum Swing */}
                  <span
                    ref={(el) => {
                      swingRefs.current[idx] = el;
                    }}
                    data-swing
                    className="absolute left-0 top-0"
                    style={{
                      width: frameW,
                      height: 0,
                      transformOrigin: `${frameW / 2}px ${layout.pivotY + 1}px`,
                      visibility: liftedIndex === idx ? 'hidden' : undefined,
                    }}
                  >
                    {/* Dual Steel Hanging Wires */}
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute left-0 top-0 overflow-visible text-[#1F211D] dark:text-[#DED8CC]"
                      width={Math.max(1, frameW)}
                      height={Math.max(1, wireTargetY)}
                    >
                      {[frameW * 0.2, frameW * 0.8].map((wireX) => (
                        <g key={wireX}>
                          {/* Wire Drop Shadow */}
                          <line
                            x1={frameW / 2 + 0.7}
                            y1={layout.pivotY + 1.8}
                            x2={wireX + 0.7}
                            y2={wireTargetY + 0.8}
                            stroke="black"
                            strokeOpacity="0.16"
                            strokeWidth="1.4"
                          />
                          {/* Core Steel Wire */}
                          <line
                            x1={frameW / 2}
                            y1={layout.pivotY + 1}
                            x2={wireX}
                            y2={wireTargetY}
                            stroke="currentColor"
                            strokeOpacity="0.65"
                            strokeWidth="1"
                          />
                          {/* Metallic Highlight Line */}
                          <line
                            x1={frameW / 2 - 0.3}
                            y1={layout.pivotY + 1}
                            x2={wireX - 0.3}
                            y2={wireTargetY}
                            stroke="white"
                            strokeOpacity="0.4"
                            strokeWidth="0.4"
                          />
                        </g>
                      ))}
                    </svg>

                    {/* Interactive Clickable Frame Button */}
                    <button
                      ref={(el) => {
                        btnRefs.current[idx] = el;
                      }}
                      type="button"
                      data-frame={idx}
                      data-lit={isCurrent || undefined}
                      tabIndex={idx === (validActive ?? focusIndex) ? 0 : -1}
                      aria-label={`${item.title} — Inspect artwork and frame in 3D`}
                      aria-describedby={`${uid}-caption`}
                      aria-pressed={isCurrent}
                      className="pointer-events-auto absolute cursor-pointer rounded-[2px] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[6px] focus-visible:outline-[#F15B3B]"
                      style={{ left: 0, top: topY, width: frameW, height: frameH }}
                      onFocus={() => {
                        setFocusIndex(idx);
                        if (pointerState.current.id < 0) {
                          stopAutoplay();
                          setActive(idx);
                        }
                      }}
                      onClick={(e) => {
                        if (pointerState.current.moved) {
                          e.stopPropagation();
                          return;
                        }
                        e.stopPropagation();
                        stopAutoplay();
                        const curActive = stateRef.current.carouselIndex;
                        if (validActive === idx || curActive === idx) {
                          openItemModal(idx);
                        } else {
                          setActive(idx);
                          stateRef.current.carouselIndex = idx;
                          const targets = computeTargets(layout, idx, idx);
                          for (let i = 0; i < count; i++) simRef.current.tx[i] = targets[i] ?? 0;
                          startPhysics();
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          stopAutoplay();
                          setActive(idx);
                          openItemModal(idx);
                        }
                      }}
                    >
                      <span
                        ref={(el) => {
                          tiltRefs.current[idx] = el;
                        }}
                        data-tilt
                        className="absolute inset-0 block rounded-[2px]"
                        style={{ transformOrigin: 'center center' }}
                      >
                        <FrameArt
                          item={item}
                          shape={shape}
                          unit={layout.unit}
                          dimRef={(el) => {
                            dimRefs.current[idx] = el;
                          }}
                        />
                      </span>
                    </button>
                  </span>
                </div>
              );
            })}
            {/* Floating Side Arrow Controls for Desktop Viewports */}
            {count > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous frame"
                  onClick={(e) => {
                    e.stopPropagation();
                    selectIndex((carouselActiveIndex ?? 0) - 1);
                  }}
                  disabled={(carouselActiveIndex ?? 0) <= 0}
                  className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-40 w-9 h-9 items-center justify-center rounded-full bg-[#FAF8F5]/90 border border-[#DED8CC] text-[#1F211D] shadow-xs hover:bg-white hover:border-[#1F211D] disabled:opacity-0 disabled:pointer-events-none transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  aria-label="Next frame"
                  onClick={(e) => {
                    e.stopPropagation();
                    selectIndex((carouselActiveIndex ?? 0) + 1);
                  }}
                  disabled={(carouselActiveIndex ?? 0) >= count - 1}
                  className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-40 w-9 h-9 items-center justify-center rounded-full bg-[#FAF8F5]/90 border border-[#DED8CC] text-[#1F211D] shadow-xs hover:bg-white hover:border-[#1F211D] disabled:opacity-0 disabled:pointer-events-none transition-all cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}
          </>
        )}
      </div>

      {/* Carousel Navigation Controls (Arrows & Active Indicator Dots for All Viewports) */}
      {count > 1 && (
        <div
          className="relative z-10 mt-2 sm:mt-3 flex items-center justify-center gap-1 sm:gap-2 px-4"
          role="group"
          aria-label={typeof heading === 'string' ? heading : 'Frames'}
        >
          <button
            type="button"
            aria-label="Previous frame"
            disabled={(carouselActiveIndex ?? 0) <= 0}
            onClick={() => selectIndex((carouselActiveIndex ?? 0) - 1)}
            className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center text-[#6B695E] hover:text-[#1F211D] disabled:opacity-20 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div
            className={`flex items-center flex-wrap justify-center ${
              count > 8 ? 'max-w-[216px] sm:max-w-full' : 'max-w-full'
            }`}
          >
            {items.map((item, idx) => {
              const isCurrent = carouselActiveIndex === idx;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.title}
                  aria-current={isCurrent}
                  onClick={() => selectIndex(idx)}
                  className={`group/dot min-w-[24px] w-6 ${
                    count > 8
                      ? 'min-h-[28px] h-7 sm:min-h-[36px] sm:h-9'
                      : 'min-w-[28px] w-7 min-h-[44px] sm:min-w-[24px] sm:w-6 sm:min-h-[36px]'
                  } flex items-center justify-center rounded-[2px] outline-none focus-visible:ring-2 focus-visible:ring-[#F15B3B] cursor-pointer`}
                >
                  <span
                    className={`h-1.5 w-5 origin-center rounded-full block transition-[transform,background-color] duration-300 motion-reduce:transition-none ${
                      isCurrent
                        ? 'scale-x-100 bg-[#1F211D]'
                        : 'scale-x-[0.3] bg-[#1F211D]/25 group-hover/dot:bg-[#1F211D]/45'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Next frame"
            disabled={(carouselActiveIndex ?? 0) >= count - 1}
            onClick={() => selectIndex((carouselActiveIndex ?? 0) + 1)}
            className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center text-[#6B695E] hover:text-[#1F211D] disabled:opacity-20 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Editorial Caption & Call-to-Action Bar */}
      <ScrollReveal delay={0.08} distance={14} duration={0.6}>
        <div className="relative z-10 flex flex-col items-center gap-3 px-5 sm:px-6 pb-10 sm:pb-12 pt-3 sm:pt-4 text-center">
          <div id={`${uid}-caption`} aria-live="polite" className="min-h-[2.5rem]">
            <p className="font-serif text-lg sm:text-xl font-normal text-[#1F211D]">
              {activeItem ? activeItem.title : caption}
            </p>
            {activeItem && (
              <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-mono text-[#6B695E]">
                {activeSubtitle && <span>{activeSubtitle}</span>}
                <button
                  type="button"
                  onClick={() => openItemModal(carouselActiveIndex ?? validActive ?? 0)}
                  className="min-h-[36px] px-2 text-[#1F211D] font-semibold underline underline-offset-2 hover:text-[#F15B3B] transition-colors cursor-pointer inline-flex items-center"
                >
                  {labels.open}
                </button>
              </div>
            )}
          </div>

          {action && <div className="mt-1 sm:mt-2">{action}</div>}
        </div>
      </ScrollReveal>

      {/* 3D Lift-Off Inspector Modal */}
      {modalIndex !== null && items[modalIndex] && shapes[modalIndex] && (
        <DetailModal
          uid={uid}
          item={items[modalIndex]}
          shape={shapes[modalIndex]}
          index={modalIndex}
          total={count}
          labels={labels as Required<PictureRailGalleryLabels>}
          reduced={reducedMotion}
          sourceRect={() => btnRefs.current[modalIndex]?.getBoundingClientRect() || null}
          onLift={(lifted) => setLiftedIndex(lifted ? modalIndex : null)}
          onClose={() => {
            setModalIndex(null);
            onOpenChange?.(false);
          }}
        />
      )}
    </section>
  );
};

export default PictureRailGallery;
