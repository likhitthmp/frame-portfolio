export type ProjectCategory =
  | 'All'
  | 'Cinematic Edits'
  | 'Documentary Films'
  | 'Social Media Reels'
  | 'Commercial Videos'
  | 'Motion Graphics'
  | 'Color Grading';

export interface PortfolioProject {
  id: string;
  index: string;
  title: string;
  category: Exclude<ProjectCategory, 'All'>;
  client: string;
  year: string;
  durationSec: number;
  aspect: string;
  fps: string;
  role: string;
  summary: string;
  tools: string[];
  posterUrl: string;
  /**
   * Drop your own MP4/WebM path (e.g. "/videos/my-edit.mp4") or direct CDN URL
   * to play real video with Intersection Observer autoplay, mute/unmute, and scrubbing.
   */
  videoUrl?: string;
  isColorGradeSplit?: boolean;
  /** Ken Burns animation style used when no external videoUrl is provided */
  motionPreset: 'push-in' | 'pan-right' | 'drift-up' | 'kinetic-zoom' | 'pull-back' | 'grade-sweep';
}

export const SHOWREEL_MEDIA = {
  title: '2026 Director’s Cut Showreel',
  subtitle: 'Selected cuts, rhythm studies, title sequences, and graded frames (2024–2026)',
  durationSec: 18,
  fps: '24',
  resolution: 'HD 16:9 · H.264',
  posterUrl: '/src/assets/images/showreel_frame_still_1798345757072.jpg',
  /** Replace public/videos/showreel.mp4 or paste a YouTube/Vimeo/MP4 URL */
  videoUrl: './videos/showreel.mp4',
};

export const PROFILE_IMAGE_URL = '/assets/aistudio/image_278fdc46.png';

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  'All',
  'Cinematic Edits',
  'Documentary Films',
  'Social Media Reels',
  'Commercial Videos',
  'Motion Graphics',
  'Color Grading',
];

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: 'midnight-pass',
    index: '01',
    title: 'Rise of RCB',
    category: 'Cinematic Edits',
    client: 'Independent Edit',
    year: '2026',
    durationSec: 38,
    aspect: '16:9',
    fps: '24',
    role: 'Lead Editor & Sound Design',
    summary:
      'High-energy sports narrative cut moving from monochrome setbacks into the trophy celebration, paced with sharp beat-synced transitions and sound design.',
    tools: ['DaVinci Resolve', 'Premiere Pro', 'After Effects'],
    posterUrl: './videos/rcb-poster.jpg',
    videoUrl: '/assets/aistudio/rice_of_rcb-compressed_82fcdfe2.mp4',
    motionPreset: 'pan-right',
  },
  {
    id: 'glasshouse-notes',
    index: '02',
    title: 'Keepers of the Glasshouse',
    category: 'Documentary Films',
    client: 'Greenfield Journal',
    year: '2025',
    durationSec: 8,
    aspect: '16:9',
    fps: '24',
    role: 'Offline & Online Editor',
    summary:
      'Short observational documentary following a lifelong botanist tending rare alpine ferns through winter dusk and quiet archival voiceover.',
    tools: ['Premiere Pro', 'DaVinci Resolve'],
    posterUrl: '/src/assets/images/project_documentary_film_1798345754274.jpg',
    videoUrl: './videos/glasshouse-notes.mp4',
    motionPreset: 'push-in',
  },
  {
    id: 'concrete-cadence',
    index: '03',
    title: 'Concrete Cadence',
    category: 'Social Media Reels',
    client: 'Strider Athletic',
    year: '2026',
    durationSec: 8,
    aspect: '16:9 / 9:16',
    fps: '24',
    role: 'Editor & Speed-Ramp Artist',
    summary:
      'High-retention kinetic edit cut to percussive footfalls and rain ambience, engineered for the first 1.2-second hook on Instagram and YouTube Shorts.',
    tools: ['Premiere Pro', 'After Effects'],
    posterUrl: '/src/assets/images/project_social_reel_1798345757761.jpg',
    videoUrl: './videos/concrete-cadence.mp4',
    motionPreset: 'kinetic-zoom',
  },
  {
    id: 'optic-prime-spot',
    index: '04',
    title: 'Series Prime 35mm',
    category: 'Commercial Videos',
    client: 'Monolith Optics',
    year: '2026',
    durationSec: 8,
    aspect: '2.00:1',
    fps: '24',
    role: 'Commercial Editor & Finishing',
    summary:
      'Minimalist product launch spot emphasizing optical glass reflections, crisp foley transitions, and disciplined negative space.',
    tools: ['Premiere Pro', 'DaVinci Resolve', 'Cinema 4D'],
    posterUrl: '/src/assets/images/project_commercial_video_1798345759128.jpg',
    videoUrl: './videos/optic-prime-spot.mp4',
    motionPreset: 'pull-back',
  },
  {
    id: 'obsidian-titles',
    index: '05',
    title: 'Monolith Opening Sequence',
    category: 'Motion Graphics',
    client: 'Northline Festival',
    year: '2025',
    durationSec: 8,
    aspect: '16:9',
    fps: '24',
    role: 'Motion Designer & Compositor',
    summary:
      'Main title sequence combining smoked refractive glass plates, procedural particle ribbons, and restrained typographic cadence.',
    tools: ['After Effects', 'Cinema 4D', 'Blender'],
    posterUrl: '/src/assets/images/project_motion_graphics_1798345758014.jpg',
    videoUrl: './videos/obsidian-titles.mp4',
    motionPreset: 'drift-up',
  },
  {
    id: 'obsidian-grade-study',
    index: '06',
    title: 'Studio Night — Log to Grade',
    category: 'Color Grading',
    client: 'Frame Color Lab',
    year: '2026',
    durationSec: 8,
    aspect: '16:9',
    fps: '24',
    role: 'Senior Colorist',
    summary:
      'Interactive comparison moving from flat camera Log-C capture into a deep moss-black theatrical print emulation with controlled skin and highlight roll-off.',
    tools: ['DaVinci Resolve', 'ACEScct Pipeline'],
    posterUrl: '/src/assets/images/showreel_frame_still_1798345757072.jpg',
    videoUrl: './videos/obsidian-grade-study.mp4',
    isColorGradeSplit: true,
    motionPreset: 'grade-sweep',
  },
];

export interface SkillGroup {
  title: string;
  items: { name: string; level: number }[];
}

export const SKILL_GROUPS: SkillGroup[] = [
  {
    title: 'Video Editing',
    items: [
      { name: 'Narrative Pacing & Assembly', level: 96 },
      { name: 'Rhythm & Sound-Sync Cuts', level: 94 },
      { name: 'Multi-Cam & Documentary Flow', level: 90 },
    ],
  },
  {
    title: 'Motion Graphics',
    items: [
      { name: 'Kinetic Typography & Titles', level: 92 },
      { name: '3D Glass & Particle Compositing', level: 86 },
      { name: 'Match-Moving & Clean Plates', level: 84 },
    ],
  },
  {
    title: 'Color Grading',
    items: [
      { name: 'Log-to-Rec.709 & ACEScct', level: 91 },
      { name: 'Look Development & Film Grain', level: 93 },
      { name: 'Shot Matching & Skin Balance', level: 89 },
    ],
  },
  {
    title: 'Software Suite',
    items: [
      { name: 'Adobe Premiere Pro & Audition', level: 97 },
      { name: 'After Effects & DaVinci Resolve', level: 94 },
    ],
  },
];

export interface ServiceItem {
  index: string;
  title: string;
  description: string;
  deliverable: string;
}

export const CREATIVE_SERVICES: ServiceItem[] = [
  {
    index: '01',
    title: 'Professional Video Editing',
    description: 'Precision offline and online editing built around rhythm, clarity, and audience retention from rough assembly to master export.',
    deliverable: '4K Masters · Social Cutdowns',
  },
  {
    index: '02',
    title: 'Cinematic Storytelling',
    description: 'Narrative structure, layered foley, and measured pacing that turn raw footage into cohesive atmospheric films.',
    deliverable: 'Brand Films · Music Visuals',
  },
  {
    index: '03',
    title: 'Documentary Editing',
    description: 'Patient, character-led cutting that weaves interviews, archival texture, and ambient sound into honest human stories.',
    deliverable: 'Short Docs · Mini-Series',
  },
  {
    index: '04',
    title: 'Motion Graphics',
    description: 'Bespoke title sequences, sleek lower-thirds, kinetic type, and particle-driven 3D transitions tailored to your visual identity.',
    deliverable: 'Title Packs · 3D Loops',
  },
  {
    index: '05',
    title: 'Color Grading',
    description: 'Node-based theatrical look development, calibrated shot matching, and subtle film emulation inside DaVinci Resolve.',
    deliverable: 'Graded Masters · Custom LUTs',
  },
  {
    index: '06',
    title: 'Social Media Content',
    description: 'Scroll-stopping vertical reels and launch teasers cut with intentional hooks, clean captions, and crisp sound design.',
    deliverable: '9:16 Reels · YouTube Shorts',
  },
];
