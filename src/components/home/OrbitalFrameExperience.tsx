import React, { Suspense, useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from '../../context/RouterContext';
import { useTheme } from '../../context/ThemeContext';
import {
  ORBITAL_STAGES,
  checkWebGLAvailability,
  getOrbitalStageIndex,
  shouldEnableDesktop3D,
} from '../../utils/orbital-frame-kinematics';
import {
  ScrollParallax,
  ScrollReveal,
  ScrollStaggerGroup,
  ScrollStaggerItem,
} from '../ui/ScrollMotion';

const LazyOrbitalFrameCanvas = React.lazy(() => import('./OrbitalFrameCanvas'));

const FEATURED_PRINT_SRC = new URL(
  '../../assets/images/editorial_print_dhaka_1795449952701.jpg',
  import.meta.url
).href;

interface WebGLErrorBoundaryProps {
  onError: () => void;
  children: React.ReactNode;
}

class WebGLErrorBoundary extends React.Component<
  WebGLErrorBoundaryProps,
  { hasError: boolean }
> {
  constructor(props: WebGLErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

const STAGE_STOPS = [0.06, 0.27, 0.52, 0.70, 0.94] as const;

const STAGE_SHORT_LABELS = [
  'Orbit',
  'Align',
  'Assemble',
  'Glaze',
  'The Wall',
] as const;

function evaluateClientDesktopCapability(): boolean {
  if (typeof window === 'undefined') return false;
  const viewportWidth = window.innerWidth;
  const hasFinePointer = window.matchMedia('(pointer: fine)').matches;
  const canHover = window.matchMedia('(hover: hover)').matches;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Never probe WebGL on phones, tablets, or reduced-motion browsers
  if (!shouldEnableDesktop3D({
    viewportWidth,
    hasFinePointer,
    canHover,
    prefersReducedMotion,
    hasWebGL: true,
  })) {
    return false;
  }

  return checkWebGLAvailability();
}

/**
 * Lightweight static wall presentation for mobile phones, tablets,
 * reduced-motion preferences, and WebGL-unavailable browsers.
 * Zero Three.js bundle downloads, zero WebGL initialization, zero scroll pinning:
 * one completed, properly framed photograph hanging in warm gallery light.
 */
const StaticWallFramePresentation: React.FC = () => {
  return (
    <div
      className="max-w-5xl mx-auto px-4 sm:px-8 py-10 sm:py-20"
      data-testid="static-wall-frame-presentation"
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-12 items-center">
        {/* Sunlit Interior Wall Composition with One Completed Framed Photograph */}
        <ScrollReveal distance={22} duration={0.72} className="md:col-span-7">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[2px] border border-[#DED8CC] dark:border-[#2D302A] bg-[linear-gradient(140deg,#F1ECE2_0%,#E4DDD0_54%,#D7CEBE_100%)] dark:bg-[linear-gradient(140deg,#242621_0%,#1B1D19_58%,#141613_100%)] flex items-center justify-center p-6 sm:p-12">
            {/* Soft diagonal warm sunlight wash */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,rgba(255,248,232,0.58)_0%,rgba(255,244,220,0.18)_46%,transparent_72%)] dark:bg-[linear-gradient(125deg,rgba(245,240,220,0.08)_0%,transparent_66%)]"
            />
            {/* Subtle plaster baseboard / horizon whisper */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[14%] bg-gradient-to-t from-black/[0.04] to-transparent dark:from-black/25"
            />

            {/* Completed, Ready-to-Hang ISO A4 Matte Black Frame */}
            <ScrollParallax offset={12} className="relative z-10">
              <div
                className="w-[150px] sm:w-[205px] aspect-[210/297] bg-[#161715] p-[10px] sm:p-[13px] rounded-[1px] ring-1 ring-black/20 dark:ring-white/15 transition-transform duration-500 ease-out"
                style={{
                  boxShadow:
                    '14px 22px 38px -8px rgba(22,20,17,0.38), 0 8px 18px -4px rgba(22,20,17,0.22)',
                }}
              >
                <div className="relative w-full h-full overflow-hidden bg-[#F7F5EE] shadow-[inset_0_1px_5px_rgba(0,0,0,0.28)]">
                  <picture className="w-full h-full block">
                    <source
                      type="image/avif"
                      srcSet="/images/editorial/editorial-print-480.avif 480w, /images/editorial/editorial-print-900.avif 900w"
                      sizes="220px"
                    />
                    <source
                      type="image/webp"
                      srcSet="/images/editorial/editorial-print-480.webp 480w, /images/editorial/editorial-print-900.webp 900w"
                      sizes="220px"
                    />
                    <img
                      src={FEATURED_PRINT_SRC}
                      alt="Completed SAWAH Matte Charcoal Black A4 frame hanging in natural gallery light"
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover block"
                    />
                  </picture>
                  {/* Crisp optical clear glazing edge glint */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.14)_0%,rgba(255,255,255,0.02)_38%,transparent_62%)]"
                  />
                </div>
              </div>
            </ScrollParallax>
          </div>
        </ScrollReveal>

        {/* Same Brand Message, Craft Details & Direct CTA */}
        <ScrollStaggerGroup className="md:col-span-5 space-y-4 sm:space-y-5">
          <ScrollStaggerItem distance={12}>
            <p className="text-[10px] sm:text-[11px] font-mono tracking-[0.18em] uppercase text-[#6B695E]">
              CRAFTED IN DHAKA · ISO A4
            </p>
          </ScrollStaggerItem>

          <ScrollStaggerItem distance={16}>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#1F211D] font-normal leading-[1.08] tracking-tight text-balance">
              Some moments deserve a place of their own.
            </h2>
          </ScrollStaggerItem>

          <ScrollStaggerItem distance={14}>
            <p className="text-sm text-[#1F211D]/80 leading-relaxed">
              Every SAWAH frame unites solid matte-black moulding, 2mm crystal-clear shatterproof acrylic, an archival backing board, and a concealed brass wall hook—assembled around your photograph in Dhaka.
            </p>
          </ScrollStaggerItem>

          <ScrollStaggerItem distance={12}>
            <div className="pt-1 sm:pt-2 space-y-3 sm:space-y-4">
              <Link
                href="/custom-frame"
                className="min-h-[48px] w-full sm:w-auto justify-center inline-flex items-center gap-2.5 px-6 py-3.5 bg-[#1F211D] text-[#F4F0E8] text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] hover:bg-[#F15B3B] hover:text-white transition-colors cursor-pointer"
              >
                <span>Create Your Frame</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>

              <p className="text-[11px] font-mono text-[#6B695E] tabular-nums">
                210 × 297 mm · Shatterproof Acrylic · Ready to Hang
              </p>
            </div>
          </ScrollStaggerItem>
        </ScrollStaggerGroup>
      </div>
    </div>
  );
};

/**
 * Section B — Signature Centerpiece: The Orbital Frame Assembly
 *
 * Desktop ONLY (viewport >= 1024px, fine pointer + hover, motion enabled, WebGL available):
 *   Pinned 3D WebGL viewport scrubbing through physical components orbiting,
 *   aligning, assembling around one fixed photograph, and travelling continuously onto
 *   a warm sunlit plaster gallery wall.
 *
 * Phones, Tablets, Reduced-Motion, WebGL-Unavailable:
 *   StaticWallFramePresentation — never imports Three.js or initializes WebGL.
 */
export const OrbitalFrameExperience: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const { isDark } = useTheme();

  const [isDesktopCapable, setIsDesktopCapable] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [shouldMountCanvas, setShouldMountCanvas] = useState(false);
  const [webGLFailed, setWebGLFailed] = useState(false);
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const [reachedFinalWall, setReachedFinalWall] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mqWidth = window.matchMedia('(min-width: 1024px)');
    const mqPointer = window.matchMedia('(pointer: fine)');
    const mqHover = window.matchMedia('(hover: hover)');
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const syncCapabilities = () => {
      const reduced = mqMotion.matches;
      const capable = evaluateClientDesktopCapability();
      setPrefersReducedMotion(reduced);
      setIsDesktopCapable(capable);
      if (!capable) {
        setShouldMountCanvas(false);
      }
    };

    syncCapabilities();
    mqWidth.addEventListener('change', syncCapabilities);
    mqPointer.addEventListener('change', syncCapabilities);
    mqHover.addEventListener('change', syncCapabilities);
    mqMotion.addEventListener('change', syncCapabilities);
    window.addEventListener('resize', syncCapabilities, { passive: true });

    return () => {
      mqWidth.removeEventListener('change', syncCapabilities);
      mqPointer.removeEventListener('change', syncCapabilities);
      mqHover.removeEventListener('change', syncCapabilities);
      mqMotion.removeEventListener('change', syncCapabilities);
      window.removeEventListener('resize', syncCapabilities);
    };
  }, []);

  const use3DDesktop = isDesktopCapable && !prefersReducedMotion && !webGLFailed;

  // Preload the optimized WebP print texture on desktop so the 3D poster appears instantaneously
  useEffect(() => {
    if (!use3DDesktop || typeof window === 'undefined') return;
    const img = new window.Image();
    img.decoding = 'async';
    img.src = '/images/editorial/porsche-gt3rs-a4.webp';
  }, [use3DDesktop]);

  // Defer downloading Three.js until the visitor nears Section B (700px buffer),
  // AND strictly ONLY when use3DDesktop is true.
  useEffect(() => {
    if (!use3DDesktop || shouldMountCanvas) return;
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldMountCanvas(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldMountCanvas(true);
          observer.disconnect();
        }
      },
      { rootMargin: '700px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [use3DDesktop, shouldMountCanvas]);

  useEffect(() => {
    if (!use3DDesktop || typeof window === 'undefined') return;

    let rafId = 0;
    let cachedScrollable = 0;

    const measureScrollable = () => {
      const el = trackRef.current;
      if (!el) return;
      cachedScrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    };

    const runUpdate = () => {
      rafId = 0;
      const el = trackRef.current;
      if (!el) return;
      if (cachedScrollable <= 0) {
        cachedScrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      }
      const rect = el.getBoundingClientRect();
      const next = Math.max(0, Math.min(1, -rect.top / cachedScrollable));
      progressRef.current = next;

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${Math.max(0.04, next)})`;
      }

      const nextIdx = getOrbitalStageIndex(next);
      setActiveStageIndex((prev) => (prev === nextIdx ? prev : nextIdx));
      const nextFinal = next >= 0.74;
      setReachedFinalWall((prev) => (prev === nextFinal ? prev : nextFinal));
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(runUpdate);
      }
    };

    const handleResize = () => {
      cachedScrollable = 0;
      scheduleUpdate();
    };

    // Defer initial measurement to rAF so mount never triggers a synchronous forced reflow
    if (window.scrollY > 0) {
      scheduleUpdate();
    }

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && trackRef.current) {
      ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          cachedScrollable = Math.max(1, entry.contentRect.height - window.innerHeight);
        }
      });
      ro.observe(trackRef.current);
    } else {
      measureScrollable();
    }

    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', handleResize);
    };
  }, [use3DDesktop]);

  const jumpToStage = (idx: number) => {
    if (!use3DDesktop) return;
    setShouldMountCanvas(true);
    const el = trackRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const docTop = window.scrollY + rect.top;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetY = docTop + scrollable * (STAGE_STOPS[idx] ?? 0);
    window.scrollTo({
      top: targetY,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const activeStage = ORBITAL_STAGES[activeStageIndex] ?? ORBITAL_STAGES[0];
  const isFinalWallStage = activeStageIndex === 4 || reachedFinalWall;

  return (
    <section
      ref={sectionRef}
      aria-label="SAWAH A4 Frame Craft"
      className="relative border-y border-[#DED8CC] dark:border-[#2D302A] bg-[#F2EDE4] dark:bg-[#1B1D19]"
      data-testid="orbital-frame-section"
      data-mode={use3DDesktop ? 'desktop-3d' : 'static-interior'}
    >
      {use3DDesktop ? (
        <div ref={trackRef} className="relative h-[285vh]">
          <div className="sticky top-16 h-[calc(100vh-4rem)] min-h-[580px] max-h-[860px] w-full overflow-hidden">
            {/* Full-Bleed Unobstructed 3D WebGL Canvas */}
            {shouldMountCanvas ? (
              <WebGLErrorBoundary onError={() => setWebGLFailed(true)}>
                <Suspense
                  fallback={
                    <div className="absolute inset-0 flex items-center justify-center bg-[#F2EDE4] dark:bg-[#1B1D19]">
                      <span className="text-xs font-mono tracking-[0.18em] uppercase text-[#6B695E]">
                        Preparing Studio Scene…
                      </span>
                    </div>
                  }
                >
                  <LazyOrbitalFrameCanvas
                    progressRef={progressRef}
                    isDark={isDark}
                    onWebGLError={() => setWebGLFailed(true)}
                  />
                </Suspense>
              </WebGLErrorBoundary>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-[#F2EDE4] dark:bg-[#1B1D19]">
                <span className="text-xs font-mono tracking-[0.18em] uppercase text-[#6B695E]">
                  Preparing Studio Scene…
                </span>
              </div>
            )}

            {/* Minimal Top-Left Curatorial Caption (Zero center obstruction) */}
            <div className="pointer-events-none absolute top-7 left-8 lg:left-12 z-10 max-w-sm">
              <div
                className={`transition-colors duration-500 ${
                  isFinalWallStage && !isDark ? 'text-[#1F211D]' : 'text-[#1F211D] dark:text-[#F5F0DC]'
                }`}
              >
                <p
                  className={`text-[10px] font-mono tracking-[0.18em] uppercase ${
                    isFinalWallStage && !isDark
                      ? 'text-[#1F211D]/70'
                      : 'text-[#6B695E] dark:text-[#B4B0A3]'
                  }`}
                >
                  {activeStage.indexLabel}
                </p>
                <h2 className="font-serif text-3xl xl:text-4xl font-normal leading-[1.08] mt-1.5 text-balance">
                  {activeStage.headline}
                </h2>
              </div>
            </div>

            {/* Minimal Bottom Dock: Scrubber Hairline + Stage Links + Wall Reveal CTA */}
            <div className="absolute bottom-6 left-8 right-8 lg:left-12 lg:right-12 z-10 flex items-end justify-between gap-6 pointer-events-none">
              <div
                className={`pointer-events-auto max-w-md space-y-2.5 transition-colors duration-500 ${
                  isFinalWallStage && !isDark ? 'text-[#1F211D]' : 'text-[#1F211D] dark:text-[#F5F0DC]'
                }`}
              >
                <p
                  className={`text-xs leading-relaxed ${
                    isFinalWallStage && !isDark
                      ? 'text-[#1F211D]/80'
                      : 'text-[#1F211D]/75 dark:text-[#EDE8DB]/80'
                  }`}
                >
                  {activeStage.description}
                </p>

                {/* Thin Hairline Progress & Stage Jump Controls */}
                <div className="space-y-2 pt-1">
                  <div
                    className={`h-[1.5px] w-full overflow-hidden ${
                      isFinalWallStage && !isDark
                        ? 'bg-[#1F211D]/15'
                        : 'bg-[#DED8CC] dark:bg-[#2D302A]'
                    }`}
                  >
                    <div
                      ref={progressBarRef}
                      className={`h-full transition-transform duration-150 ease-out origin-left will-change-transform ${
                        isFinalWallStage && !isDark
                          ? 'bg-[#1F211D]'
                          : 'bg-[#1F211D] dark:bg-[#F5F0DC]'
                      }`}
                      style={{
                        transform: 'scaleX(0.04)',
                      }}
                    />
                  </div>

                  <div
                    className="flex items-center gap-4"
                    role="tablist"
                    aria-label="Orbital assembly phases"
                  >
                    {ORBITAL_STAGES.map((stage, idx) => {
                      const active = idx === activeStageIndex;
                      return (
                        <button
                          key={stage.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => jumpToStage(idx)}
                          className={`min-h-[28px] text-[10px] font-mono tracking-[0.14em] uppercase transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? isFinalWallStage && !isDark
                                ? 'text-[#1F211D] font-semibold'
                                : 'text-[#1F211D] dark:text-[#F5F0DC] font-semibold'
                              : isFinalWallStage && !isDark
                              ? 'text-[#1F211D]/65 hover:text-[#1F211D]'
                              : 'text-[#6B695E] dark:text-[#B4B0A3] hover:text-[#1F211D] dark:hover:text-[#F5F0DC]'
                          }`}
                        >
                          0{idx + 1} · {STAGE_SHORT_LABELS[idx]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Action CTA — Calm throughout, accented when frame hangs on wall */}
              <div className="pointer-events-auto shrink-0">
                <Link
                  href="/custom-frame"
                  className={`inline-flex items-center gap-2.5 px-6 py-3.5 text-xs font-semibold tracking-[0.14em] uppercase rounded-[2px] transition-all cursor-pointer whitespace-nowrap ${
                    isFinalWallStage
                      ? 'bg-[#F15B3B] text-white hover:bg-[#E04F30] shadow-sm'
                      : 'bg-[#1F211D] text-[#F4F0E8] hover:bg-[#F15B3B] hover:text-white'
                  }`}
                >
                  <span>Create Your Frame</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <StaticWallFramePresentation />
      )}
    </section>
  );
};
