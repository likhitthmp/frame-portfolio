import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  PORTFOLIO_PROJECTS,
  PROJECT_CATEGORIES,
  type PortfolioProject,
  type ProjectCategory,
} from '../data/projects';
import { filterProjectsByCategory, formatDuration } from '../utils/portfolioLogic';
import { CinemaPlayer } from './CinemaPlayer';

export function ProjectGallerySection() {
  const [selectedCategory, setSelectedCategory] = useState<ProjectCategory>('All');
  const [activeModalProject, setActiveModalProject] = useState<PortfolioProject | null>(null);

  const visibleProjects = filterProjectsByCategory(PORTFOLIO_PROJECTS, selectedCategory);

  useEffect(() => {
    window.dispatchEvent(new Event('portfolio:layout-change'));
  }, [selectedCategory]);

  useEffect(() => {
    if (!activeModalProject) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveModalProject(null);
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeModalProject]);

  return (
    <section
      id="projects"
      className="relative border-t border-[#263126] bg-[#101811]/35 py-24 sm:py-32 lg:py-36"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        {/* Header & Category Filters */}
        <div className="mb-12 flex flex-col gap-8 border-b border-[#263126] pb-8 section-reveal">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="font-mono-tech mb-3 text-xs uppercase tracking-[0.2em] text-[#C7FF8A]">
                Selected Works · Auto-Playing Reels
              </p>
              <h2 className="font-display text-balance text-[clamp(2rem,4.5vw,3.6rem)] font-bold uppercase leading-[0.98] tracking-[-0.025em] text-[#F2F5ED]">
                Featured Projects.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#A5B49C]">
              Each preview plays silently as you scroll into frame and pauses cleanly behind you.
              Select any film to inspect production notes and toolchains.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter projects by category"
            className="flex flex-wrap items-center gap-2"
          >
            {PROJECT_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(category)}
                  className={`min-h-[38px] rounded-sm px-3.5 py-1.5 text-xs font-medium tracking-wide transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C7FF8A] ${
                    active
                      ? 'bg-[#C7FF8A] text-[#050706] font-semibold'
                      : 'border border-[#263126] bg-transparent text-[#A5B49C] hover:border-[#C7FF8A]/60 hover:text-[#F2F5ED]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* Large Cinematic Previews Grid */}
        <div className="grid grid-cols-1 gap-x-8 gap-y-16 lg:grid-cols-2">
          {visibleProjects.map((project, idx) => {
            // Span full width for lead/closing showcase in 'All' view or when filtered to 1 project
            const isHeroFeature =
              visibleProjects.length === 1 ||
              (selectedCategory === 'All' && (idx === 0 || idx === 5));
            return (
              <article
                key={project.id}
                className={`project-card flex flex-col ${isHeroFeature ? 'lg:col-span-2' : ''}`}
              >
                <CinemaPlayer
                  title={project.title}
                  posterUrl={project.posterUrl}
                  videoUrl={project.videoUrl}
                  durationSec={project.durationSec}
                  fps={project.fps}
                  motionPreset={project.motionPreset}
                  isColorGradeSplit={project.isColorGradeSplit}
                  showExpandButton={false}
                  onExpand={() => setActiveModalProject(project)}
                />

                {/* Minimal metadata line below video */}
                <div className="mt-4 border-b border-[#263126]/80 pb-5">
                  <div className="flex flex-wrap items-center gap-2 font-mono-tech text-xs text-[#A5B49C]">
                    <span className="text-[#C7FF8A]">{project.index}</span>
                    <span aria-hidden="true">·</span>
                    <span>{project.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{project.year}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDuration(project.durationSec)}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Fullscreen Lightbox Modal */}
      {activeModalProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-project-title"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#050706]/95 p-4 sm:p-8 backdrop-blur-md"
          onClick={() => setActiveModalProject(null)}
        >
          <div
            className="relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-lg border border-[#263126] bg-[#101811] p-5 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="font-mono-tech text-xs text-[#C7FF8A]">
                  {activeModalProject.index} · {activeModalProject.category} · {activeModalProject.year}
                </p>
                <h3
                  id="modal-project-title"
                  className="font-display mt-1 text-2xl font-bold text-[#F2F5ED] sm:text-3xl"
                >
                  {activeModalProject.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModalProject(null)}
                aria-label="Close project preview"
                className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-[#263126] text-[#F2F5ED] transition-colors hover:border-[#C7FF8A] hover:text-[#C7FF8A] shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <CinemaPlayer
              title={activeModalProject.title}
              posterUrl={activeModalProject.posterUrl}
              videoUrl={activeModalProject.videoUrl}
              durationSec={activeModalProject.durationSec}
              fps={activeModalProject.fps}
              motionPreset={activeModalProject.motionPreset}
              isColorGradeSplit={activeModalProject.isColorGradeSplit}
              showLargeControls
            />

            <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#263126] pt-6 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <h4 className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#A5B49C]">
                  Edit Notes
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-[#F2F5ED]">
                  {activeModalProject.summary}
                </p>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between gap-2 border-b border-[#263126]/60 pb-2">
                  <span className="text-[#A5B49C]">Client</span>
                  <span className="text-[#F2F5ED]">{activeModalProject.client}</span>
                </div>
                <div className="flex justify-between gap-2 border-b border-[#263126]/60 pb-2">
                  <span className="text-[#A5B49C]">Role</span>
                  <span className="text-[#F2F5ED]">{activeModalProject.role}</span>
                </div>
                <div className="flex justify-between gap-2 border-b border-[#263126]/60 pb-2">
                  <span className="text-[#A5B49C]">Format</span>
                  <span className="font-mono-tech text-[#F2F5ED]">
                    {activeModalProject.aspect} · {activeModalProject.fps} fps
                  </span>
                </div>
                <div className="flex justify-between gap-2 pt-1">
                  <span className="text-[#A5B49C]">Tools</span>
                  <span className="text-right text-[#C7FF8A]">
                    {activeModalProject.tools.join(' · ')}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
