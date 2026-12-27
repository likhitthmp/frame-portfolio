import { useEffect, useRef, useState } from 'react';
import { Maximize2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { clampPercent, formatTimecode, parseVideoSource } from '../utils/portfolioLogic';

interface CinemaPlayerProps {
  title: string;
  posterUrl: string;
  videoUrl?: string;
  durationSec: number;
  fps?: string;
  motionPreset?: 'push-in' | 'pan-right' | 'drift-up' | 'kinetic-zoom' | 'pull-back' | 'grade-sweep';
  isColorGradeSplit?: boolean;
  onExpand?: () => void;
  autoPlayInView?: boolean;
  showLargeControls?: boolean;
  showExpandButton?: boolean;
  className?: string;
}

const MOTION_CLASS: Record<string, string> = {
  'push-in': 'motion-push-in',
  'pan-right': 'motion-pan-right',
  'drift-up': 'motion-drift-up',
  'kinetic-zoom': 'motion-kinetic-zoom',
  'pull-back': 'motion-pull-back',
  'grade-sweep': 'motion-grade-sweep',
};

export function CinemaPlayer({
  title,
  posterUrl,
  videoUrl,
  durationSec,
  fps = '24',
  motionPreset = 'push-in',
  isColorGradeSplit = false,
  onExpand,
  autoPlayInView = true,
  showLargeControls = false,
  showExpandButton = true,
  className = '',
}: CinemaPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const rawVideoRef = useRef<HTMLVideoElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [inView, setInView] = useState(false);
  const [hasLoadedVideo, setHasLoadedVideo] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [progress, setProgress] = useState(0); // 0..1
  const [realDuration, setRealDuration] = useState<number | null>(null);
  const [splitPos, setSplitPos] = useState(52); // Color grading split %
  const [imageError, setImageError] = useState(false);

  const parsedSource = parseVideoSource(videoUrl);
  const hasEmbed = parsedSource.kind === 'youtube' || parsedSource.kind === 'vimeo';
  const hasRealVideo = parsedSource.kind === 'video';
  const fpsNum = Math.max(1, parseInt(fps, 10) || 24);

  // Immediately load & play when the user supplies a new video source
  useEffect(() => {
    if (parsedSource.kind === 'video') {
      setHasLoadedVideo(true);
      setProgress(0);
      setRealDuration(null);
      if (autoPlayInView && inView) {
        setIsPlaying(true);
      } else {
        setIsPlaying(false);
      }
    } else if (parsedSource.kind === 'youtube' || parsedSource.kind === 'vimeo') {
      setIframeLoaded(false);
      setRealDuration(null);
      if (inView) {
        setHasLoadedVideo(true);
        setIsPlaying(true);
      } else {
        setHasLoadedVideo(false);
        setIsPlaying(false);
      }
    } else if (parsedSource.kind === 'none') {
      setHasLoadedVideo(false);
      setIframeLoaded(false);
      setRealDuration(null);
      setProgress(0);
    }
  }, [parsedSource.kind, parsedSource.src, autoPlayInView]);

  // Intersection Observer for automatic muted autoplay & pause when leaving viewport
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const visible = entry.isIntersecting && entry.intersectionRatio >= 0.2;
        setInView(visible);
        if (visible && (hasRealVideo || hasEmbed)) {
          setHasLoadedVideo(true);
        }
        if (autoPlayInView) {
          setIsPlaying(visible);
        }
      },
      { threshold: [0, 0.1, 0.2, 0.35, 0.6] },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [autoPlayInView, hasRealVideo, hasEmbed]);

  // Sync real HTML5 video element (and optional Log-C split video) with playback state
  useEffect(() => {
    const vid = videoRef.current;
    const rawVid = rawVideoRef.current;
    if (!vid || !hasRealVideo) return;
    vid.muted = isMuted;
    if (rawVid) rawVid.muted = true;
    if (isPlaying) {
      void vid.play().catch(() => {
        // Retry muted autoplay if browser blocked unmuted playback
        if (!vid.muted) {
          vid.muted = true;
          setIsMuted(true);
          void vid.play().catch(() => setIsPlaying(false));
        } else {
          setIsPlaying(false);
        }
      });
      if (rawVid) {
        if (Number.isFinite(vid.currentTime)) {
          rawVid.currentTime = vid.currentTime;
        }
        void rawVid.play().catch(() => {});
      }
    } else {
      vid.pause();
      rawVid?.pause();
    }
  }, [isPlaying, isMuted, hasRealVideo, hasLoadedVideo, parsedSource.src]);

  // Sync YouTube / Vimeo embed playback state when scrolling into or out of view
  useEffect(() => {
    if (!hasEmbed || !hasLoadedVideo || !iframeLoaded) return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    if (parsedSource.kind === 'youtube') {
      win.postMessage(
        JSON.stringify({ event: 'command', func: isPlaying ? 'playVideo' : 'pauseVideo', args: [] }),
        'https://www.youtube.com',
      );
    } else if (parsedSource.kind === 'vimeo') {
      win.postMessage(
        JSON.stringify({ method: isPlaying ? 'play' : 'pause' }),
        'https://player.vimeo.com',
      );
    }
  }, [hasEmbed, hasLoadedVideo, iframeLoaded, isPlaying, parsedSource.kind]);

  // Advance smooth playback timecode loop when using the kinetic preview placeholder
  useEffect(() => {
    if (hasRealVideo || hasEmbed || !isPlaying) return;

    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      setProgress((prev) => {
        const next = prev + dt / Math.max(8, durationSec);
        return next >= 1 ? next - 1 : next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, hasRealVideo, hasEmbed, durationSec]);

  const handleTogglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsPlaying((prev) => !prev);
  };

  const handleToggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMuted((prev) => !prev);
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
    setProgress(ratio);
    if (videoRef.current && hasRealVideo && Number.isFinite(videoRef.current.duration)) {
      const targetTime = ratio * videoRef.current.duration;
      videoRef.current.currentTime = targetTime;
      if (rawVideoRef.current) {
        rawVideoRef.current.currentTime = targetTime;
      }
    }
  };

  const handleFullscreen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onExpand) {
      onExpand();
      return;
    }
    const el = containerRef.current;
    if (el && typeof el.requestFullscreen === 'function') {
      void el.requestFullscreen().catch(() => {});
    }
  };

  const effectiveDuration = realDuration && realDuration > 0 ? realDuration : durationSec;
  const currentSec = progress * effectiveDuration;
  const motionClass = `${MOTION_CLASS[motionPreset] ?? 'motion-push-in'} ${isPlaying ? '' : 'reel-paused'}`;

  if (hasEmbed) {
    return (
      <div
        ref={containerRef}
        data-playing={isPlaying ? 'true' : 'false'}
        data-in-view={inView ? 'true' : 'false'}
        className={`relative aspect-video w-full overflow-hidden rounded-lg border border-[#263126] bg-[#050706] ${className}`}
      >
        {hasLoadedVideo ? (
          <iframe
            ref={iframeRef}
            src={parsedSource.src}
            title={title}
            onLoad={() => setIframeLoaded(true)}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            className="h-full w-full border-0"
          />
        ) : (
          <img
            src={posterUrl}
            alt={title}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover opacity-85"
          />
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-playing={isPlaying ? 'true' : 'false'}
      data-in-view={inView ? 'true' : 'false'}
      className={`group relative aspect-video w-full overflow-hidden rounded-lg border border-[#263126] bg-[#101811] ${className}`}
    >
      {/* Poster / Animated Kinetic Frame (only when no real MP4 video is provided) */}
      {!hasRealVideo && (
        !imageError ? (
          <img
            src={posterUrl}
            alt={title}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImageError(true)}
            className={`h-full w-full object-cover transition-all duration-700 ${motionClass} ${
              isPlaying ? 'opacity-100 brightness-100' : 'opacity-80 brightness-90'
            } group-hover:scale-[1.03]`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#101811] text-sm text-[#A5B49C]">
            <span>{title}</span>
          </div>
        )
      )}

      {/* Interactive Before/After Log-to-Grade Split Layer for Color Grading */}
      {isColorGradeSplit && !imageError && (
        <div className="absolute inset-0 z-10 overflow-hidden">
          {/* Raw flat Log-C layer clipped to splitPos */}
          <div
            className="absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
          >
            {hasRealVideo ? (
              <video
                key={`${parsedSource.src}-raw`}
                ref={rawVideoRef}
                src={parsedSource.src}
                poster={posterUrl}
                autoPlay={autoPlayInView && inView}
                loop
                muted
                playsInline
                preload={hasLoadedVideo ? 'auto' : 'metadata'}
                onCanPlay={(e) => {
                  if (isPlaying) {
                    const rv = e.currentTarget;
                    if (videoRef.current && Number.isFinite(videoRef.current.currentTime)) {
                      rv.currentTime = videoRef.current.currentTime;
                    }
                    void rv.play().catch(() => {});
                  }
                }}
                className="h-full w-full object-cover"
                style={{
                  filter: 'saturate(0.18) contrast(0.68) brightness(1.18)',
                }}
              />
            ) : (
              <img
                src={posterUrl}
                alt={`${title} ungraded Log-C raw frame`}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover ${motionClass}`}
                style={{
                  filter: 'saturate(0.18) contrast(0.68) brightness(1.18)',
                }}
              />
            )}
            <span className="font-mono-tech absolute top-4 left-4 bg-[#050706]/80 px-2.5 py-1 text-[11px] tracking-wider text-[#F2F5ED] border border-[#263126]">
              LOG-C RAW
            </span>
          </div>

          <span className="font-mono-tech pointer-events-none absolute top-4 right-4 bg-[#050706]/80 px-2.5 py-1 text-[11px] tracking-wider text-[#C7FF8A] border border-[#263126]">
            FINAL GRADE
          </span>

          {/* Split divider hairline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#C7FF8A] shadow-[0_0_14px_rgba(199,255,138,0.65)]"
            style={{ left: `${splitPos}%` }}
          >
            <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#C7FF8A] bg-[#050706]/90 text-[10px] font-semibold text-[#C7FF8A]">
              ‹ ›
            </div>
          </div>

          <input
            type="range"
            min={0}
            max={100}
            value={splitPos}
            aria-label="Compare raw Log-C footage and final color grade"
            onChange={(e) => setSplitPos(clampPercent(Number(e.target.value)))}
            onClick={(e) => e.stopPropagation()}
            className="grade-range absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
          />
        </div>
      )}

      {/* Real HTML5 Video element when videoUrl is set */}
      {hasRealVideo && (
        <video
          key={parsedSource.src}
          ref={videoRef}
          src={parsedSource.src}
          poster={posterUrl}
          autoPlay={autoPlayInView && inView}
          loop
          muted={isMuted}
          playsInline
          preload={hasLoadedVideo ? 'auto' : 'metadata'}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) {
              setRealDuration(d);
            }
          }}
          onCanPlay={(e) => {
            if (isPlaying) {
              const v = e.currentTarget;
              v.muted = isMuted;
              void v.play().catch(() => {
                v.muted = true;
                setIsMuted(true);
                void v.play().catch(() => {});
              });
            }
          }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            if (Number.isFinite(v.duration) && v.duration > 0) {
              setProgress(v.currentTime / v.duration);
            }
            const rv = rawVideoRef.current;
            if (rv && Math.abs(rv.currentTime - v.currentTime) > 0.15) {
              rv.currentTime = v.currentTime;
            }
          }}
          className={`h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.02] ${
            isPlaying ? 'brightness-100' : 'brightness-90'
          }`}
        />
      )}

      {/* Subtle animated light sweep during playback */}
      {isPlaying && !isColorGradeSplit && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[6] overflow-hidden"
        >
          <div
            className="animate-reel-sweep h-full w-1/3"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(199,255,138,0.12) 50%, transparent 100%)',
            }}
          />
        </div>
      )}

      {/* Film grain texture */}
      <div aria-hidden="true" className="film-grain absolute inset-0 z-[7]" />

      {/* Bottom readability scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[8] h-28 bg-gradient-to-t from-[#050706]/90 via-[#050706]/35 to-transparent"
      />

      {/* Center Play/Pause trigger for Showreel or paused states */}
      {(showLargeControls || !isPlaying) && !isColorGradeSplit && (
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? `Pause ${title}` : `Play ${title}`}
          className={`absolute top-1/2 left-1/2 z-[25] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#C7FF8A]/60 bg-[#050706]/70 text-[#C7FF8A] backdrop-blur-sm transition-all duration-300 hover:scale-105 hover:bg-[#C7FF8A] hover:text-[#050706] ${
            showLargeControls ? 'h-16 w-16 sm:h-20 sm:w-20' : 'h-14 w-14'
          } ${isPlaying ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'}`}
        >
          {isPlaying ? <Pause size={showLargeControls ? 24 : 20} /> : <Play size={showLargeControls ? 24 : 20} className="ml-0.5" />}
        </button>
      )}

      {/* Minimal Bottom Player Controls Bar */}
      <div className="absolute inset-x-0 bottom-0 z-[25] flex flex-col gap-2.5 px-4 pb-3.5 pt-2 sm:px-5 sm:pb-4">
        {/* Lime-green scrub progress bar */}
        <div
          role="slider"
          aria-label={`Timeline progress for ${title}`}
          aria-valuemin={0}
          aria-valuemax={Math.round(effectiveDuration)}
          aria-valuenow={Math.round(currentSec)}
          tabIndex={0}
          onClick={handleSeek}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') setProgress((p) => Math.min(1, p + 0.05));
            if (e.key === 'ArrowLeft') setProgress((p) => Math.max(0, p - 0.05));
          }}
          className="relative h-2 w-full cursor-pointer py-[3px]"
        >
          <div className="h-[2px] w-full overflow-hidden bg-[#F2F5ED]/20">
            <div
              className="h-full bg-[#C7FF8A] transition-[width] duration-75"
              style={{ width: `${(progress * 100).toFixed(2)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? `Pause ${title}` : `Play ${title}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-[#F2F5ED] transition-colors hover:text-[#C7FF8A]"
            >
              {isPlaying ? <Pause size={15} /> : <Play size={15} />}
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? `Unmute ${title}` : `Mute ${title}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-[#F2F5ED] transition-colors hover:text-[#C7FF8A]"
            >
              {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>

            <span className="font-mono-tech text-[11px] tracking-wider text-[#F2F5ED]/85">
              {formatTimecode(currentSec, fpsNum)}
              <span className="mx-1.5 text-[#A5B49C]/60">/</span>
              <span className="text-[#A5B49C]">{formatTimecode(effectiveDuration, fpsNum)}</span>
            </span>
          </div>

          {showExpandButton && (
            <button
              type="button"
              onClick={handleFullscreen}
              aria-label={`Expand ${title}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-sm text-[#A5B49C] transition-colors hover:text-[#C7FF8A]"
            >
              <Maximize2 size={15} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
