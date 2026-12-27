export const MODEL_URL = '/assets/aistudio/image_e3978bc4.png';

export const ESTIMATED_MODEL_BYTES = 2_440_877;

export const TOTAL_DOTS = 66_000;
export const CANDIDATE_COUNT = TOTAL_DOTS * 5; // 330,000
export const VOXEL_SIZE = 0.022;
export const VOXEL_HEADROOM = 1.8;
export const LEAF_KEEP_RATIO = 0.6;
export const SHADE_RADIUS = 0.03;

export const WORLD_SCALE = 2.8;
export const WORLD_OFFSET_Y = -0.68;

export const DUST_COUNT = 900;
export const RING_DOT_COUNT = 96;
export const RING_RADIUS_PX = 92;

export const PART_BUST = 1;
export const PART_LEAF = 2;
export const PART_VISOR_FRAME = 3;
export const PART_VISOR_LENS = 4;

export const VISOR_HALF_WIDTH = 0.215;
export const VISOR_CLEARANCE = 0.028;
export const VISOR_WRAP_FALLBACK = 2.4;

export const VISOR_TOP_BAR_COUNT = 950;
export const VISOR_LOWER_EDGE_COUNT = 380;
export const VISOR_END_COUNT_PER_SIDE = 70;
export const VISOR_LENS_COUNT = 1_500;
export const VISOR_ARM_COUNT_PER_SIDE = 70;

export const CAMERA_FOV_DEG = 30;
export const CAMERA_NEAR = 0.1;
export const CAMERA_FAR = 100;
export const CAMERA_TARGET_Y = -0.15;
export const CAMERA_VIEW_HALF_HEIGHT = 2.35;
export const CAMERA_VIEW_HALF_WIDTH = 1.7;

export const COLOR_NIGHT = '#050706';
export const COLOR_PAPER = '#f2f5ed';
export const COLOR_DOTS = '#b9e391';
export const COLOR_TECH = '#c7ff8a';
export const COLOR_MUTED = '#a5b49c';

export const ASSEMBLE_DURATION = 2.6;
export const READY_ASSEMBLE_THRESHOLD = 0.55;
export const HOLD_AFTER_LOAD_MS = 380;

export const SHINE_START = 2.34;
export const SHINE_DURATION = 2.2;
export const SHINE_OFF = 99;

export const GLINT_START = 4.6;
export const GLINT_PERIOD = 4.2;
export const GLINT_DURATION = 0.9;
export const GLINT_OFF = -9;

export const LIGHT_PLANE_Z = 2.6;
export const INITIAL_LIGHT_POS: [number, number, number] = [-1.4, 1.2, 1.6];
export const TOUCH_IDLE_TIMEOUT_SEC = 1.5;
export const MAX_DT = 0.05;
