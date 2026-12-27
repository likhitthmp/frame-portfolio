import { useEffect, useRef } from 'react';
import { ArrowUp } from 'lucide-react';

export function Footer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;

    const particles = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.7 + Math.random() * 1.4,
      speed: 0.00018 + Math.random() * 0.00035,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.12 + Math.random() * 0.28,
    }));

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width;
      canvas.height = height;
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.y -= p.speed;
        if (p.y < -0.05) {
          p.y = 1.05;
          p.x = Math.random();
        }
        const px = p.x * width + Math.sin(t * 0.0005 + p.phase) * 8;
        const py = p.y * height;
        ctx.fillStyle = `rgba(199, 255, 138, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative overflow-hidden border-t border-[#263126] bg-[#050706]">
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-70"
      />
      <div className="relative z-10 mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-6 px-5 py-10 sm:flex-row sm:items-center sm:px-8 lg:px-12">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
          <span className="font-display text-lg font-bold tracking-tight text-[#F2F5ED]">
            frame
          </span>
          <span className="hidden text-[#263126] sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="text-xs text-[#A5B49C]">
            © 2026 Likhith MP. All rights reserved.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-[#A5B49C]">
          <a href="https://instagram.com" target="_blank" rel="noreferrer" className="transition-colors hover:text-[#C7FF8A]">
            Instagram
          </a>
          <a href="https://youtube.com" target="_blank" rel="noreferrer" className="transition-colors hover:text-[#C7FF8A]">
            YouTube
          </a>
          <a href="https://linkedin.com" target="_blank" rel="noreferrer" className="transition-colors hover:text-[#C7FF8A]">
            LinkedIn
          </a>
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex min-h-[36px] items-center gap-1.5 font-mono-tech uppercase tracking-[0.14em] text-[#F2F5ED] transition-colors hover:text-[#C7FF8A]"
          >
            <span>Back to top</span>
            <ArrowUp size={13} aria-hidden="true" />
          </button>
        </div>
      </div>
    </footer>
  );
}
