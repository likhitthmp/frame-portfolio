import type { PortfolioProject, ProjectCategory } from '../data/projects';

export function filterProjectsByCategory(
  projects: PortfolioProject[],
  category: ProjectCategory,
): PortfolioProject[] {
  if (category === 'All') return projects;
  return projects.filter((p) => p.category === category);
}

/**
 * Formats seconds into SMPTE-style timecode MM:SS:FF at the given fps.
 */
export function formatTimecode(seconds: number, fps = 24): string {
  const safeSec = Number.isFinite(seconds) && seconds >= 0 ? seconds : 0;
  const mins = Math.floor(safeSec / 60);
  const secs = Math.floor(safeSec % 60);
  const frames = Math.floor((safeSec - Math.floor(safeSec)) * fps) % fps;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

/**
 * Formats seconds into compact display MM:SS.
 */
export function formatDuration(seconds: number): string {
  const safeSec = Number.isFinite(seconds) && seconds >= 0 ? seconds : 0;
  const mins = Math.floor(safeSec / 60);
  const secs = Math.floor(safeSec % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 50;
  return Math.min(100, Math.max(0, value));
}

export interface ContactFormInput {
  name: string;
  email: string;
  projectType: string;
  message: string;
}

export interface ContactFormValidation {
  valid: boolean;
  errors: Partial<Record<keyof ContactFormInput, string>>;
}

export function validateContactForm(input: ContactFormInput): ContactFormValidation {
  const errors: Partial<Record<keyof ContactFormInput, string>> = {};
  if (input.name.trim().length < 2) {
    errors.name = 'Please enter your name.';
  }
  const email = input.email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (input.message.trim().length < 12) {
    errors.message = 'Share a short brief (at least 12 characters).';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export type VideoSourceKind = 'none' | 'video' | 'youtube' | 'vimeo';

export interface ParsedVideoSource {
  kind: VideoSourceKind;
  src: string;
}

/**
 * Classifies and safely normalizes a user-provided video URL or file path.
 * Supports YouTube, Vimeo, direct MP4/WebM/MOV URLs, relative paths, and blob URLs.
 */
export function parseVideoSource(raw: string | undefined | null): ParsedVideoSource {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return { kind: 'none', src: '' };

  // Allow local blob URLs created from file picker previews
  if (trimmed.startsWith('blob:')) {
    return { kind: 'video', src: trimmed };
  }

  // Allow safe relative paths like ./videos/showreel.mp4 or /videos/showreel.mp4
  if (trimmed.startsWith('/') || trimmed.startsWith('./') || trimmed.startsWith('../')) {
    return { kind: 'video', src: trimmed };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { kind: 'none', src: '' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { kind: 'none', src: '' };
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

  const youtubeEmbed = (id: string) =>
    `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&playsinline=1&rel=0&modestbranding=1&enablejsapi=1`;

  // YouTube (watch, youtu.be, shorts, embed)
  if (host === 'youtu.be') {
    const id = parsed.pathname.split('/').filter(Boolean)[0];
    if (id && /^[a-zA-Z0-9_-]{6,15}$/.test(id)) {
      return {
        kind: 'youtube',
        src: youtubeEmbed(id),
      };
    }
  }
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    const watchId = parsed.searchParams.get('v');
    if (watchId && /^[a-zA-Z0-9_-]{6,15}$/.test(watchId)) {
      return {
        kind: 'youtube',
        src: youtubeEmbed(watchId),
      };
    }
    const parts = parsed.pathname.split('/').filter(Boolean);
    if ((parts[0] === 'embed' || parts[0] === 'shorts') && parts[1] && /^[a-zA-Z0-9_-]{6,15}$/.test(parts[1])) {
      return {
        kind: 'youtube',
        src: youtubeEmbed(parts[1]),
      };
    }
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const match = parsed.pathname.match(/(?:video\/|^\/)(\d{5,15})/);
    if (match) {
      return {
        kind: 'vimeo',
        src: `https://player.vimeo.com/video/${match[1]}?autoplay=1&muted=1&loop=1&playsinline=1&api=1`,
      };
    }
  }

  return { kind: 'video', src: trimmed };
}

