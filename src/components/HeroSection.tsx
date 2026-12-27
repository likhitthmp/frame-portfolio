import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { NoaScene } from '../scene/NoaScene';
import { RING_DOT_COUNT } from '../scene/constants';
import { formatCounter } from '../scene/pointCloudMath';
import { MagneticButton } from './MagneticButton';

const RING_DOTS = Array.from({ length: RING_DOT_COUNT }, (_, i) => {
  const angle = (i / RING_DOT_COUNT) * Math.PI * 2 - Math.PI / 2;
  const cx = Math.round(82 * Math.cos(angle) * 100) / 100;
  const cy = Math.round(82 * Math.sin(angle) * 100) / 100;
  return { index: i, ratio: i / RING_DOT_COUNT, cx, cy };
});

export function HeroSection() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<'loading' | 'ready'>('loading');
  const [dotCount, setDotCount] = useState(0);

  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    const scene = new NoaScene(container, {
      onProgress: (p) => setProgress(p),
      onReady: () => setPhase('ready'),
      onError: () => setPhase('ready'),
      onLoaded: (count) => setDotCount(count),
    });

    return () => {
      scene.dispose();
    };
  }, []);

  const scrollToWork = () => {
    const target = document.getElementById('projects');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const scrollToShowreel = () => {
    const target = document.getElementById('showreel');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section
      id="home"
      data-phase={phase}
      data-dot-count={dotCount || undefined}
      className="relative flex min-h-screen w-full items-end overflow-hidden bg-[#050706] pt-20 pb-12 sm:pb-16 lg:pb-20"
    >
      {/* Full-screen WebGL 66,000-dot portrait background */}
      <div
        ref={stageRef}
        aria-hidden="true"
        data-testid="hero-particle-stage"
        className="absolute inset-0 z-0 -translate-y-20 sm:translate-y-0"
      />

      {/* Measured contrast scrim so typography reads crisply while portrait shines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] hidden sm:block"
        style={{
          background:
            'linear-gradient(to top, rgba(5,7,6,0.92) 0%, rgba(5,7,6,0.45) 36%, rgba(5,7,6,0.08) 68%, rgba(5,7,6,0.52) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] sm:hidden"
        style={{
          background:
            'linear-gradient(to top, rgba(5,7,6,0.98) 0%, rgba(5,7,6,0.92) 34%, rgba(5,7,6,0.55) 56%, rgba(5,7,6,0.08) 76%, rgba(5,7,6,0.45) 100%)',
        }}
      />

      {/* Ring loader while streaming the portrait particles */}
      <div
        aria-hidden={phase === 'ready'}
        className={`pointer-events-none absolute inset-0 z-[2] grid place-items-center transition-opacity duration-500 ${
          phase === 'ready' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="relative flex flex-col items-center justify-center">
          <svg className="loader-ring" viewBox="-100 -100 200 200">
            {RING_DOTS.map((dot) => (
              <circle
                key={dot.index}
                cx={dot.cx}
                cy={dot.cy}
                r={1.5}
                data-on={dot.ratio < progress ? '' : undefined}
              />
            ))}
          </svg>
          <span className="font-mono-tech absolute text-2xl tracking-wider text-[#F2F5ED]">
            {formatCounter(progress)}
          </span>
        </div>
      </div>

      {/* Hero foreground content */}
      <div className="relative z-10 mx-auto w-full max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col items-start gap-7 lg:flex-row lg:items-end lg:justify-end">

          <div className="flex flex-wrap items-center gap-4 hero-reveal">
            <MagneticButton
              as="button"
              onClick={scrollToWork}
              className="inline-flex min-h-[48px] items-center gap-2.5 rounded-sm bg-[#C7FF8A] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#050706] shadow-[0_0_28px_rgba(199,255,138,0.18)] hover:bg-[#B4F58A] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C7FF8A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050706]"
            >
              <span>Explore My Work</span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </MagneticButton>

            <button
              type="button"
              onClick={scrollToShowreel}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-sm border border-[#263126] bg-[#101811]/70 px-5 py-3 text-xs font-medium uppercase tracking-[0.14em] text-[#F2F5ED] transition-colors hover:border-[#C7FF8A] hover:text-[#C7FF8A] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C7FF8A]"
            >
              Watch Showreel
            </button>
          </div>
        </div>

        {/* Scroll down indicator */}
        <div className="mt-10 flex items-center justify-between border-t border-[#263126]/70 pt-5 text-xs text-[#A5B49C]">
          <span className="font-mono-tech tracking-wider">frame · Likhith MP</span>
          <button
            type="button"
            onClick={scrollToShowreel}
            aria-label="Scroll to showreel"
            className="inline-flex items-center gap-2 font-mono-tech uppercase tracking-[0.18em] text-[#A5B49C] transition-colors hover:text-[#C7FF8A]"
          >
            <span>Scroll</span>
            <ArrowDown size={14} className="animate-scroll-cue" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
