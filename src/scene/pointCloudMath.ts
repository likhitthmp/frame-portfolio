import {
  CAMERA_FOV_DEG,
  CAMERA_VIEW_HALF_HEIGHT,
  CAMERA_VIEW_HALF_WIDTH,
  GLINT_DURATION,
  GLINT_OFF,
  GLINT_PERIOD,
  GLINT_START,
  READY_ASSEMBLE_THRESHOLD,
  RING_RADIUS_PX,
  SHINE_DURATION,
  SHINE_OFF,
  SHINE_START,
  VISOR_CLEARANCE,
  VISOR_HALF_WIDTH,
  VISOR_WRAP_FALLBACK,
  WORLD_OFFSET_Y,
  WORLD_SCALE,
  ASSEMBLE_DURATION,
} from './constants';

export interface CameraFit {
  distance: number;
  cssPixelWorld: number;
  ringRadius: number;
}

export interface TimelineState {
  uTime: number;
  uAssemble: number;
  uShine: number;
  uGlint: number;
  isReady: boolean;
}

export interface FaceHeightMap {
  cellSize: number;
  cells: Map<string, number>;
  sampleMax3x3: (x: number, y: number) => number | null;
}

export interface VisorFit {
  front: number;
  wrap: number;
}

export function isLeafCandidate(x: number, y: number, z: number): boolean {
  if (x <= 0.13 || y <= 0.6) return false;
  const dx = x - 0.02;
  const dz = z + 0.06;
  return dx * dx + dz * dz > 0.035;
}

export function visorTopEdge(x: number, halfWidth = VISOR_HALF_WIDTH): number {
  const u = x / halfWidth;
  return 0.378 - 0.022 * u * u;
}

export function visorLowerEdge(x: number, halfWidth = VISOR_HALF_WIDTH): number {
  const u = x / halfWidth;
  const n = x / 0.034;
  return 0.282 + 0.032 * Math.exp(-(n * n)) + 0.026 * u * u * u * u;
}

export function visorLensDepth(x: number, front: number, wrap: number): number {
  return front - wrap * x * x;
}

export function visorLensNormal(x: number, wrap: number): [number, number, number] {
  const nx = 2 * wrap * x;
  const len = Math.hypot(nx, 1);
  return [nx / len, 0, 1 / len];
}

export function toWorldCoords(x: number, y: number, z: number): [number, number, number] {
  return [x * WORLD_SCALE, y * WORLD_SCALE + WORLD_OFFSET_Y, z * WORLD_SCALE];
}

export function buildFaceHeightMap(
  positions: Float32Array,
  normals: Float32Array,
  count: number,
  cellSize = 0.01,
): FaceHeightMap {
  const cells = new Map<string, number>();

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const nz = normals[i3 + 2];
    if (nz < 0.2) continue;
    const x = positions[i3];
    const y = positions[i3 + 1];
    if (x < -0.32 || x > 0.32 || y < 0.2 || y > 0.45) continue;
    const z = positions[i3 + 2];
    const cx = Math.floor(x / cellSize);
    const cy = Math.floor(y / cellSize);
    const key = `${cx},${cy}`;
    const prev = cells.get(key);
    if (prev === undefined || z > prev) {
      cells.set(key, z);
    }
  }

  const sampleMax3x3 = (x: number, y: number): number | null => {
    const cx = Math.floor(x / cellSize);
    const cy = Math.floor(y / cellSize);
    let best = -Infinity;
    let found = false;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const val = cells.get(`${cx + dx},${cy + dy}`);
        if (val !== undefined && val > best) {
          best = val;
          found = true;
        }
      }
    }
    return found ? best : null;
  };

  return { cellSize, cells, sampleMax3x3 };
}

export function fitVisorProfile(
  heightMap: FaceHeightMap,
  halfWidth = VISOR_HALF_WIDTH,
  clearance = VISOR_CLEARANCE,
): VisorFit {
  let frontFace = -Infinity;
  for (let x = -0.06; x <= 0.0601; x += 0.005) {
    for (let y = 0.3; y <= 0.3601; y += 0.005) {
      const h = heightMap.sampleMax3x3(x, y);
      if (h !== null && h > frontFace) {
        frontFace = h;
      }
    }
  }

  if (!Number.isFinite(frontFace)) {
    return { front: 0.34 + clearance, wrap: VISOR_WRAP_FALLBACK };
  }

  const front = frontFace + clearance;
  let minWrap = Infinity;

  for (let x = -halfWidth; x <= halfWidth + 0.0001; x += 0.01) {
    if (Math.abs(x) < 0.05) continue;
    const yLo = visorLowerEdge(x, halfWidth);
    const yHi = visorTopEdge(x, halfWidth);
    let need = -Infinity;
    for (let y = yLo; y <= yHi + 0.0001; y += 0.005) {
      const h = heightMap.sampleMax3x3(x, y);
      if (h !== null && h > need) {
        need = h;
      }
    }
    if (Number.isFinite(need)) {
      const candidateWrap = (front - need - 0.7 * clearance) / (x * x);
      if (candidateWrap < minWrap) {
        minWrap = candidateWrap;
      }
    }
  }

  const wrap =
    Number.isFinite(minWrap) && minWrap > 0 ? minWrap : VISOR_WRAP_FALLBACK;
  return { front, wrap };
}

export function voxelCapForTarget(counts: Iterable<number>, target: number): number {
  const arr = counts instanceof Array ? counts : Array.from(counts);
  if (arr.length === 0 || target <= 0) return 1;

  let maxCount = 0;
  let total = 0;
  for (let i = 0; i < arr.length; i++) {
    const c = arr[i];
    if (c > maxCount) maxCount = c;
    total += c;
  }

  if (total <= target) return maxCount;

  let lo = 1;
  let hi = maxCount;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    let sum = 0;
    for (let i = 0; i < arr.length; i++) {
      sum += arr[i] < mid ? arr[i] : mid;
    }
    if (sum >= target) {
      hi = mid;
    } else {
      lo = mid + 1;
    }
  }
  return lo;
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function expSmooth(current: number, target: number, dt: number, rate: number): number {
  const alpha = 1 - Math.exp(-dt * rate);
  return current + (target - current) * alpha;
}

export function computeCameraFit(width: number, height: number): CameraFit {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const aspect = safeW / safeH;
  const tanHalfFov = Math.tan(((CAMERA_FOV_DEG / 2) * Math.PI) / 180);
  const distance = Math.max(
    CAMERA_VIEW_HALF_HEIGHT / tanHalfFov,
    CAMERA_VIEW_HALF_WIDTH / (tanHalfFov * aspect),
  );
  const cssPixelWorld = (2 * distance * tanHalfFov) / safeH;
  const ringRadius = RING_RADIUS_PX * cssPixelWorld;
  return { distance, cssPixelWorld, ringRadius };
}

export function computeTimelineState(
  elapsed: number,
  reducedMotion: boolean,
  nonBustMinX: number,
  nonBustMaxX: number,
): TimelineState {
  if (reducedMotion) {
    return {
      uTime: 0,
      uAssemble: 1,
      uShine: SHINE_OFF,
      uGlint: GLINT_OFF,
      isReady: true,
    };
  }

  const t = Math.max(0, elapsed);
  const uAssemble = Math.min(1, t / ASSEMBLE_DURATION);
  const isReady = uAssemble > READY_ASSEMBLE_THRESHOLD;

  let uShine = SHINE_OFF;
  if (t >= SHINE_START && t <= SHINE_START + SHINE_DURATION) {
    const s = (t - SHINE_START) / SHINE_DURATION;
    uShine = 2.8 - (1 - (1 - s) * (1 - s)) * 7.4;
  }

  let uGlint = GLINT_OFF;
  if (t >= GLINT_START) {
    const cycle = (t - GLINT_START) % GLINT_PERIOD;
    if (cycle < GLINT_DURATION) {
      const p = cycle / GLINT_DURATION;
      const startX = nonBustMinX - 0.15;
      const endX = nonBustMaxX + 0.15;
      uGlint = startX + (endX - startX) * p;
    }
  }

  return {
    uTime: t,
    uAssemble,
    uShine,
    uGlint,
    isReady,
  };
}

export function formatCounter(progress: number): string {
  const pct = Math.round(clamp(progress, 0, 1) * 100);
  return String(pct).padStart(3, '0');
}

export function normalizeShadeValues(
  rawRidge: Float32Array,
  counts: Uint32Array,
  dotCount: number,
): Float32Array {
  const out = new Float32Array(dotCount * 2);
  if (dotCount === 0) return out;

  const absRidge = new Float32Array(dotCount);
  const sortedCounts = new Uint32Array(counts);

  for (let i = 0; i < dotCount; i++) {
    absRidge[i] = Math.abs(rawRidge[i]);
  }
  absRidge.sort();
  sortedCounts.sort();

  const p90Idx = Math.min(dotCount - 1, Math.floor(dotCount * 0.9));
  const p90 = absRidge[p90Idx] > 1e-6 ? absRidge[p90Idx] : 1;

  const medIdx = dotCount >> 1;
  const medianCount =
    dotCount % 2 === 1
      ? sortedCounts[medIdx]
      : (sortedCounts[medIdx - 1] + sortedCounts[medIdx]) / 2;
  const thinDenom = 0.55 * medianCount > 1e-6 ? 0.55 * medianCount : 1;

  for (let i = 0; i < dotCount; i++) {
    out[i * 2] = clamp(rawRidge[i] / p90, -1, 1);
    out[i * 2 + 1] = clamp(1 - counts[i] / thinDenom, 0, 1);
  }

  return out;
}
