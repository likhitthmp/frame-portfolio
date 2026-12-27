import { CAMERA_TARGET_Y, CAMERA_VIEW_HALF_HEIGHT } from './constants';
import { clamp } from './pointCloudMath';

export const PORTRAIT_CENTER_X = 0.541;
export const PORTRAIT_CENTER_Y = 0.4;

export interface DepthNormal {
  z: number;
  nx: number;
  ny: number;
  nz: number;
}

/**
 * Exclude the static star light dot in the top-right corner and sparse
 * isolated background noise specks outside the bust silhouette.
 */
export function isExcludedBackgroundPixel(
  u: number,
  v: number,
  lum: number,
  neighborAvgLum: number,
): boolean {
  // Static glowing orb in the top-right of the source image
  const dxStar = u - 0.831;
  const dyStar = v - 0.071;
  if (dxStar * dxStar + dyStar * dyStar < 0.0045) {
    return true;
  }

  // Faint background area far outside head & shoulders
  const outsideTopCorners = v < 0.28 && (u < 0.32 || u > 0.76);
  const outsideMidSides = v >= 0.28 && v < 0.62 && (u < 0.33 || u > 0.76);
  const outsideLowerSides = v >= 0.62 && (u < 0.14 || u > 0.95);
  if (outsideTopCorners || outsideMidSides || outsideLowerSides) {
    return true;
  }

  // Reject near-black background or tiny isolated dust specks
  if (lum < 0.07) {
    return true;
  }
  if (neighborAvgLum < 0.025 && lum < 0.45) {
    return true;
  }

  return false;
}

/**
 * Detect dots belonging to the narrow glasses frames across the eyes so
 * the periodic sage-teal glint sweeps cleanly across them.
 */
export function isGlassesFramePixel(
  u: number,
  v: number,
  r: number,
  g: number,
  b: number,
  lum: number,
): boolean {
  if (u < 0.42 || u > 0.665 || v < 0.338 || v > 0.415) {
    return false;
  }
  // Glasses rim is brighter and slightly cooler/more neutral than skin/hair
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const neutralness = maxC > 0.01 ? 1 - (maxC - minC) / maxC : 0;
  return lum > 0.42 && (lum > 0.62 || neutralness > 0.58);
}

/**
 * Detect interior dark lens pixels inside the left/right glasses bounds
 * so they can carry a faint sage tint during the glint sweep.
 */
export function isGlassesLensBounds(u: number, v: number): boolean {
  if (v < 0.348 || v > 0.405) return false;
  const inLeftLens = u >= 0.442 && u <= 0.526;
  const inRightLens = u >= 0.556 && u <= 0.640;
  return inLeftLens || inRightLens;
}

/**
 * Map normalized portrait coordinates (u, v ∈ [0, 1], origin top-left)
 * into world coordinates matching the camera's 4.7-unit vertical frustum.
 */
export function imageUvToWorld(
  u: number,
  v: number,
  z: number,
  imageAspect: number,
): [number, number, number] {
  const viewHeight = CAMERA_VIEW_HALF_HEIGHT * 2; // 4.7
  const viewWidth = viewHeight * imageAspect;
  const x = (u - PORTRAIT_CENTER_X) * viewWidth;
  const y = CAMERA_TARGET_Y + (0.5 - v) * viewHeight;
  return [x, y, z];
}

/**
 * Estimate smooth 2.5D depth and surface normal from image coordinates and
 * luminance gradients so the moving cursor light and gentle head turn
 * respond with natural sculptural volume.
 */
export function estimatePortraitDepthAndNormal(
  u: number,
  v: number,
  lum: number,
  gradX: number,
  gradY: number,
): DepthNormal {
  // Base elliptical head dome
  const hx = (u - PORTRAIT_CENTER_X) / 0.175;
  const hy = (v - 0.36) / 0.25;
  const headR2 = hx * hx + hy * hy;
  const headZ = headR2 < 1.25 ? Math.sqrt(Math.max(0, 1.25 - headR2)) * 0.58 : 0;

  // Hair volume mound above brow
  const hrx = (u - PORTRAIT_CENTER_X) / 0.19;
  const hry = (v - 0.2) / 0.17;
  const hairZ = Math.exp(-(hrx * hrx + hry * hry) * 1.4) * 0.34;

  // Nose & center-face projection
  const nxFace = (u - PORTRAIT_CENTER_X) / 0.05;
  const nyFace = (v - 0.45) / 0.088;
  const noseZ = Math.exp(-(nxFace * nxFace + nyFace * nyFace) * 1.2) * 0.22;

  // Glasses frame protrusion
  const gx = (u - PORTRAIT_CENTER_X) / 0.118;
  const gy = (v - 0.377) / 0.032;
  const glassesZ =
    Math.abs(gx) < 1.05 && Math.abs(gy) < 1.2
      ? Math.exp(-gy * gy * 1.6) * (1 - 0.2 * gx * gx) * 0.22
      : 0;

  // Neck cylinder below chin
  const neckBlend = clamp((v - 0.55) / 0.14, 0, 1);
  const nkx = (u - PORTRAIT_CENTER_X) / 0.095;
  const neckZ = neckBlend * Math.max(0, 1 - nkx * nkx) * 0.28;

  // Broad shoulders slope below collar
  const shoulderBlend = clamp((v - 0.63) / 0.2, 0, 1);
  const shx = (u - PORTRAIT_CENTER_X) / 0.4;
  const shoulderZ = shoulderBlend * Math.max(0, 1 - shx * shx) * 0.48;

  // Micro-relief driven by pixel brightness (curls, collar folds, rims)
  const reliefZ = lum * 0.14;

  const z = Math.max(headZ + hairZ * 0.55 + noseZ + glassesZ, neckZ, shoulderZ) + reliefZ - 0.22;

  // Combine macro portrait slope with fine luminance gradient for normals
  let sx = -(u - PORTRAIT_CENTER_X) * 2.2 - gradX * 1.4;
  let sy = (v - 0.42) * (v < 0.58 ? 1.5 : -0.6) + gradY * 1.4;
  const len = Math.hypot(sx, sy, 1);
  return {
    z,
    nx: sx / len,
    ny: sy / len,
    nz: 1 / len,
  };
}

/**
 * Sampling weight for choosing 66,000 dots from image pixels.
 * Balances high-luminance rim/glasses precision with midtone face & shirt texture.
 */
export function computeSamplingWeight(lum: number, isGlassesFrame: boolean): number {
  if (lum < 0.07) return 0;
  const base = Math.pow(lum, 1.15);
  return isGlassesFrame ? base * 1.65 : base;
}
