import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Navbar } from './components/Navbar';
import { CustomCursor } from './components/CustomCursor';
import { HeroSection } from './components/HeroSection';
import { ShowreelSection } from './components/ShowreelSection';
import { ProjectGallerySection } from './components/ProjectGallerySection';
import { AboutSection } from './components/AboutSection';
import { ServicesSection } from './components/ServicesSection';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !rootRef.current) return;

    const ctx = gsap.context(() => {
      // Hero stagger entrance
      gsap.from('.hero-reveal', {
        y: 28,
        opacity: 0,
        duration: 0.9,
        stagger: 0.12,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, rootRef);

    const revealElements = Array.from(
      rootRef.current.querySelectorAll<HTMLElement>('.section-reveal')
    );
    const skillBars = Array.from(
      rootRef.current.querySelectorAll<HTMLElement>('.skill-bar-fill')
    );

    const revealed = new WeakSet<HTMLElement>();
    const revealSection = (el: HTMLElement) => {
      if (revealed.has(el)) return;
      revealed.add(el);
      gsap.to(el, {
        y: 0,
        opacity: 1,
        duration: 0.7,
        ease: 'power2.out',
        overwrite: 'auto',
        clearProps: 'transform,opacity',
      });
    };

    const revealSkillBar = (bar: HTMLElement) => {
      if (revealed.has(bar)) return;
      revealed.add(bar);
      gsap.to(bar, {
        scaleX: 1,
        duration: 0.85,
        ease: 'power3.out',
        overwrite: 'auto',
        clearProps: 'transform',
      });
    };

    const checkVisibleNow = () => {
      const vh = window.innerHeight || 900;
      for (const el of revealElements) {
        if (revealed.has(el)) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= vh * 0.96) {
          revealSection(el);
        }
      }
      for (const bar of skillBars) {
        if (revealed.has(bar)) continue;
        const rect = bar.getBoundingClientRect();
        if (rect.top <= vh * 0.98) {
          revealSkillBar(bar);
        }
      }
    };

    // Hide only elements currently below the viewport fold
    const vh = window.innerHeight || 900;
    for (const el of revealElements) {
      const rect = el.getBoundingClientRect();
      if (rect.top > vh * 0.96) {
        gsap.set(el, { y: 24, opacity: 0 });
      } else {
        revealed.add(el);
      }
    }
    for (const bar of skillBars) {
      const rect = bar.getBoundingClientRect();
      if (rect.top > vh * 0.98) {
        gsap.set(bar, { scaleX: 0, transformOrigin: 'left center' });
      } else {
        revealed.add(bar);
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const target = entry.target as HTMLElement;
          if (entry.isIntersecting || entry.boundingClientRect.top <= (window.innerHeight || 900)) {
            if (target.classList.contains('skill-bar-fill')) {
              revealSkillBar(target);
            } else {
              revealSection(target);
            }
            observer.unobserve(target);
          }
        }
      },
      { rootMargin: '0px 0px -24px 0px', threshold: 0.01 }
    );

    for (const el of revealElements) {
      if (!revealed.has(el)) observer.observe(el);
    }
    for (const bar of skillBars) {
      if (!revealed.has(bar)) observer.observe(bar);
    }

    // Re-sweep on scroll, resize, or custom layout-shift events (e.g. category filter changes)
    const onLayoutChange = () => {
      ScrollTrigger.refresh();
      requestAnimationFrame(checkVisibleNow);
    };

    window.addEventListener('scroll', checkVisibleNow, { passive: true });
    window.addEventListener('resize', onLayoutChange, { passive: true });
    window.addEventListener('portfolio:layout-change', onLayoutChange);

    // Ensure already-visible elements never stall
    requestAnimationFrame(checkVisibleNow);

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', checkVisibleNow);
      window.removeEventListener('resize', onLayoutChange);
      window.removeEventListener('portfolio:layout-change', onLayoutChange);
      gsap.killTweensOf(revealElements);
      gsap.killTweensOf(skillBars);
      ctx.revert();
    };
  }, []);

  return (
    <div ref={rootRef} className="relative min-h-screen bg-[#050706] text-[#F2F5ED]">
      {/* Global subtle film grain overlay */}
      <div aria-hidden="true" className="film-grain fixed inset-0 z-[60]" />

      <CustomCursor />
      <Navbar />

      <main>
        <HeroSection />
        <ShowreelSection />
        <ProjectGallerySection />
        <AboutSection />
        <ServicesSection />
        <ContactSection />
      </main>

      <Footer />
    </div>
  );
}
