import React, { useEffect, useRef, useState } from 'react';
import { Link2, RotateCcw, Upload, X } from 'lucide-react';
import { SHOWREEL_MEDIA } from '../data/projects';
import { formatDuration, parseVideoSource } from '../utils/portfolioLogic';
import { CinemaPlayer } from './CinemaPlayer';

const SHOWREEL_STORAGE_KEY = 'frame_showreel_video_url';

export function ShowreelSection() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  const [videoUrl, setVideoUrl] = useState<string>(() => {
    if (SHOWREEL_MEDIA.videoUrl) return SHOWREEL_MEDIA.videoUrl;
    try {
      return localStorage.getItem(SHOWREEL_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [localFileName, setLocalFileName] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setErrorMsg('Please select a valid video file (MP4, WebM, or MOV).');
      return;
    }
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
    }
    const nextBlob = URL.createObjectURL(file);
    blobUrlRef.current = nextBlob;
    setVideoUrl(nextBlob);
    setLocalFileName(file.name);
    setErrorMsg('');
    setEditorOpen(false);
    e.target.value = '';
  };

  const handleApplyUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseVideoSource(urlDraft);
    if (parsed.kind === 'none') {
      setErrorMsg('Enter a valid YouTube, Vimeo, or direct MP4/WebM URL.');
      return;
    }
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    const trimmed = urlDraft.trim();
    setVideoUrl(trimmed);
    setLocalFileName(null);
    setErrorMsg('');
    setUrlDraft('');
    setEditorOpen(false);
    try {
      localStorage.setItem(SHOWREEL_STORAGE_KEY, trimmed);
    } catch {
      // Ignore storage quota issues
    }
  };

  const handleReset = () => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    setVideoUrl(SHOWREEL_MEDIA.videoUrl || '');
    setLocalFileName(null);
    setUrlDraft('');
    setErrorMsg('');
    setEditorOpen(false);
    try {
      localStorage.removeItem(SHOWREEL_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const hasCustomVideo = Boolean(videoUrl && videoUrl !== SHOWREEL_MEDIA.videoUrl);

  return (
    <section
      id="showreel"
      className="relative bg-[#050706] py-24 sm:py-32 lg:py-36"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="mb-10 flex flex-col gap-4 border-b border-[#263126] pb-8 md:flex-row md:items-end md:justify-between section-reveal">
          <div>
            <p className="font-mono-tech mb-3 text-xs uppercase tracking-[0.2em] text-[#C7FF8A]">
              Showreel · 2026
            </p>
            <h2 className="font-display text-balance text-[clamp(2rem,4.5vw,3.6rem)] font-bold uppercase leading-[0.98] tracking-[-0.025em] text-[#F2F5ED]">
              A glimpse of my work.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#A5B49C] font-mono-tech">
            <span>{SHOWREEL_MEDIA.resolution}</span>
            <span aria-hidden="true">·</span>
            <span>{SHOWREEL_MEDIA.fps} fps</span>
            <span aria-hidden="true">·</span>
            <span>{formatDuration(SHOWREEL_MEDIA.durationSec)}</span>
          </div>
        </div>

        <div className="section-reveal">
          <CinemaPlayer
            title={SHOWREEL_MEDIA.title}
            posterUrl={SHOWREEL_MEDIA.posterUrl}
            videoUrl={videoUrl}
            durationSec={SHOWREEL_MEDIA.durationSec}
            fps={SHOWREEL_MEDIA.fps}
            motionPreset="push-in"
            showLargeControls
            className="shadow-[0_24px_80px_-24px_rgba(0,0,0,0.85)]"
          />

          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/*"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Upload showreel video file"
          />

          <div className="mt-5 flex flex-col justify-between gap-4 text-sm text-[#A5B49C] sm:flex-row sm:items-center">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
              <span className="font-medium text-[#F2F5ED]">{SHOWREEL_MEDIA.title}</span>
              <span className="hidden text-[#263126] sm:inline" aria-hidden="true">
                |
              </span>
              <span className="text-xs sm:text-sm">
                {localFileName ? `Previewing: ${localFileName}` : SHOWREEL_MEDIA.subtitle}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {hasCustomVideo && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-[#263126] px-3 py-1.5 text-xs font-medium text-[#A5B49C] transition-colors hover:border-[#C7FF8A]/60 hover:text-[#F2F5ED] whitespace-nowrap"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setEditorOpen((prev) => !prev);
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-[#263126] bg-[#101811] px-3.5 py-1.5 text-xs font-medium text-[#F2F5ED] transition-colors hover:border-[#C7FF8A] hover:text-[#C7FF8A] whitespace-nowrap"
              >
                {editorOpen ? (
                  <>
                    <X size={13} aria-hidden="true" />
                    <span>Close</span>
                  </>
                ) : (
                  <>
                    <Upload size={13} aria-hidden="true" />
                    <span>{hasCustomVideo ? 'Change Video' : 'Add Video'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {editorOpen && (
            <div className="mt-5 rounded-lg border border-[#263126] bg-[#101811]/80 p-5 sm:p-6">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                <form onSubmit={handleApplyUrl} className="flex flex-1 flex-col gap-3">
                  <label
                    htmlFor="showreel-video-url"
                    className="font-mono-tech flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[#C7FF8A]"
                  >
                    <Link2 size={13} aria-hidden="true" />
                    <span>Paste YouTube, Vimeo, or MP4 URL</span>
                  </label>
                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <input
                      id="showreel-video-url"
                      type="text"
                      value={urlDraft}
                      onChange={(e) => {
                        setUrlDraft(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="https://youtu.be/... or https://vimeo.com/... or ./videos/showreel.mp4"
                      className="h-10 flex-1 rounded-sm border border-[#263126] bg-[#050706] px-3.5 text-sm text-[#F2F5ED] placeholder-[#A5B49C]/45 focus:border-[#C7FF8A] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-10 items-center justify-center rounded-sm bg-[#C7FF8A] px-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#050706] transition-colors hover:bg-[#B4F58A] whitespace-nowrap shrink-0"
                    >
                      Load Video
                    </button>
                  </div>
                </form>

                <div className="flex items-center gap-3 lg:pb-0.5">
                  <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-[#A5B49C]">
                    or
                  </span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-10 items-center gap-2 rounded-sm border border-[#263126] bg-[#050706] px-4 text-xs font-medium text-[#F2F5ED] transition-colors hover:border-[#C7FF8A] hover:text-[#C7FF8A] whitespace-nowrap shrink-0"
                  >
                    <Upload size={14} aria-hidden="true" />
                    <span>Choose Local Video</span>
                  </button>
                </div>
              </div>

              {errorMsg && (
                <p role="alert" className="mt-3 text-xs text-[#C7FF8A]">
                  {errorMsg}
                </p>
              )}

              <p className="mt-3 text-xs leading-relaxed text-[#A5B49C]">
                Local video previews play immediately in your browser. For a permanent live video
                after publishing, paste a YouTube/Vimeo link or place your MP4 inside{' '}
                <span className="font-mono-tech text-[#F2F5ED]">public/videos/</span> and set{' '}
                <span className="font-mono-tech text-[#F2F5ED]">SHOWREEL_MEDIA.videoUrl</span> in{' '}
                <span className="font-mono-tech text-[#F2F5ED]">src/data/projects.ts</span>.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

