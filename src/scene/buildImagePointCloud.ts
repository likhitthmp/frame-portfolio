import * as THREE from 'three';
import {
  PART_BUST,
  PART_VISOR_FRAME,
  PART_VISOR_LENS,
  TOTAL_DOTS,
} from './constants';
import {
  computeSamplingWeight,
  estimatePortraitDepthAndNormal,
  imageUvToWorld,
  isExcludedBackgroundPixel,
  isGlassesFramePixel,
  isGlassesLensBounds,
} from './imagePointCloudMath';
import { clamp } from './pointCloudMath';

export interface BuiltImagePointCloud {
  geometry: THREE.BufferGeometry;
  count: number;
  glintMinX: number;
  glintMaxX: number;
}

async function decodeImage(buffer: ArrayBuffer): Promise<{
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  imageAspect: number;
}> {
  const blob = new Blob([buffer], { type: 'image/png' });
  const objectUrl = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode portrait image.'));
      el.src = objectUrl;
    });

    const imageAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    const maxSampleWidth = 960;
    const width = Math.min(maxSampleWidth, img.naturalWidth);
    const height = Math.max(1, Math.round(width / imageAspect));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Could not acquire 2D context for image sampling.');
    }
    ctx.drawImage(img, 0, 0, width, height);
    return { canvas, width, height, imageAspect };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function buildImagePointCloud(
  buffer: ArrayBuffer,
): Promise<BuiltImagePointCloud> {
  const { canvas, width, height, imageAspect } = await decodeImage(buffer);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const pixelCount = width * height;

  const rBuf = new Float32Array(pixelCount);
  const gBuf = new Float32Array(pixelCount);
  const bBuf = new Float32Array(pixelCount);
  const lumBuf = new Float32Array(pixelCount);

  for (let i = 0; i < pixelCount; i++) {
    const p4 = i * 4;
    const r = pixels[p4] / 255;
    const g = pixels[p4 + 1] / 255;
    const b = pixels[p4 + 2] / 255;
    rBuf[i] = r;
    gBuf[i] = g;
    bBuf[i] = b;
    lumBuf[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }

  // Compute local average luminance (radius 2 box blur) to suppress isolated specks
  // and measure local ridge contrast for sculptural lighting.
  const horiz = new Float32Array(pixelCount);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let cnt = 0;
      const x0 = Math.max(0, x - 2);
      const x1 = Math.min(width - 1, x + 2);
      for (let xx = x0; xx <= x1; xx++) {
        sum += lumBuf[row + xx];
        cnt++;
      }
      horiz[row + x] = sum / cnt;
    }
  }

  const avgLum = new Float32Array(pixelCount);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - 2);
    const y1 = Math.min(height - 1, y + 2);
    const inv = 1 / (y1 - y0 + 1);
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let yy = y0; yy <= y1; yy++) {
        sum += horiz[yy * width + x];
      }
      avgLum[y * width + x] = sum * inv;
    }
  }

  // Collect valid weighted candidate pixels
  const candIndices: number[] = [];
  const candCumWeights: number[] = [];
  let totalWeight = 0;

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const idx = row + x;
      const lum = lumBuf[idx];
      if (lum < 0.07) continue;

      const u = (x + 0.5) / width;
      if (isExcludedBackgroundPixel(u, v, lum, avgLum[idx])) continue;

      const frame = isGlassesFramePixel(u, v, rBuf[idx], gBuf[idx], bBuf[idx], lum);
      const w = computeSamplingWeight(lum, frame);
      if (w <= 0) continue;

      totalWeight += w;
      candIndices.push(idx);
      candCumWeights.push(totalWeight);
    }
  }

  if (candIndices.length === 0 || totalWeight <= 0) {
    throw new Error('Image contains no valid foreground dots to sample.');
  }

  const positions = new Float32Array(TOTAL_DOTS * 3);
  const normals = new Float32Array(TOTAL_DOTS * 3);
  const rands = new Float32Array(TOTAL_DOTS);
  const parts = new Float32Array(TOTAL_DOTS);
  const shades = new Float32Array(TOTAL_DOTS * 2);
  const lums = new Float32Array(TOTAL_DOTS);

  let glintMinX = Infinity;
  let glintMaxX = -Infinity;

  const lensDotsReserved = 900;
  const imageDotsCount = TOTAL_DOTS - lensDotsReserved;

  const findCandidate = (target: number): number => {
    let lo = 0;
    let hi = candCumWeights.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (candCumWeights[mid] < target) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    return candIndices[lo];
  };

  for (let i = 0; i < imageDotsCount; i++) {
    // Stratified random sample across cumulative weight distribution for smooth coverage
    const target = ((i + Math.random()) / imageDotsCount) * totalWeight;
    const idx = findCandidate(target);
    const px = idx % width;
    const py = (idx - px) / width;

    const u = (px + 0.5 + (Math.random() - 0.5) * 0.9) / width;
    const v = (py + 0.5 + (Math.random() - 0.5) * 0.9) / height;

    const lum = lumBuf[idx];
    const xL = Math.max(0, px - 1);
    const xR = Math.min(width - 1, px + 1);
    const yU = Math.max(0, py - 1);
    const yD = Math.min(height - 1, py + 1);
    const gradX = lumBuf[py * width + xR] - lumBuf[py * width + xL];
    const gradY = lumBuf[yD * width + px] - lumBuf[yU * width + px];

    const dn = estimatePortraitDepthAndNormal(u, v, lum, gradX, gradY);
    const [wx, wy, wz] = imageUvToWorld(u, v, dn.z, imageAspect);

    const frame = isGlassesFramePixel(u, v, rBuf[idx], gBuf[idx], bBuf[idx], lum);
    const part = frame ? PART_VISOR_FRAME : PART_BUST;

    const i3 = i * 3;
    positions[i3] = wx;
    positions[i3 + 1] = wy;
    positions[i3 + 2] = wz;

    normals[i3] = dn.nx;
    normals[i3 + 1] = dn.ny;
    normals[i3 + 2] = dn.nz;

    const ridge = clamp((lum - avgLum[idx]) * 3.2, -1, 1);
    const thin = clamp(lum * 0.65 - avgLum[idx] * 0.4, 0, 1);
    shades[i * 2] = ridge;
    shades[i * 2 + 1] = thin;
    lums[i] = lum;
    parts[i] = part;
    rands[i] = Math.random();

    if (part === PART_VISOR_FRAME) {
      if (wx < glintMinX) glintMinX = wx;
      if (wx > glintMaxX) glintMaxX = wx;
    }
  }

  // Reserve a whisper-light set of sage-tinted lens dots inside the two lenses
  // so the glasses read cleanly with a faint sage reflection and catch the glint.
  let lensPlaced = 0;
  let attempts = 0;
  while (lensPlaced < lensDotsReserved && attempts < lensDotsReserved * 10) {
    attempts++;
    const isLeft = (lensPlaced & 1) === 0;
    const u = isLeft
      ? 0.445 + Math.random() * 0.078
      : 0.558 + Math.random() * 0.078;
    const v = 0.351 + Math.random() * 0.052;
    if (!isGlassesLensBounds(u, v)) continue;

    // Slight oval contour trimming to stay neatly inside the narrow frames
    const cx = isLeft ? 0.484 : 0.597;
    const dx = (u - cx) / 0.04;
    const dy = (v - 0.377) / 0.026;
    if (dx * dx + dy * dy > 1.05) continue;

    const i = imageDotsCount + lensPlaced;
    const dn = estimatePortraitDepthAndNormal(u, v, 0.35, 0, 0);
    const [wx, wy, wz] = imageUvToWorld(u, v, dn.z + 0.025, imageAspect);

    const i3 = i * 3;
    positions[i3] = wx;
    positions[i3 + 1] = wy;
    positions[i3 + 2] = wz;

    normals[i3] = dn.nx;
    normals[i3 + 1] = dn.ny;
    normals[i3 + 2] = dn.nz;

    shades[i * 2] = 0.1;
    shades[i * 2 + 1] = 0.25;
    lums[i] = 0.38;
    parts[i] = PART_VISOR_LENS;
    rands[i] = Math.random();

    if (wx < glintMinX) glintMinX = wx;
    if (wx > glintMaxX) glintMaxX = wx;
    lensPlaced++;
  }

  // Fallback fill if any lens slots skipped
  while (imageDotsCount + lensPlaced < TOTAL_DOTS) {
    const i = imageDotsCount + lensPlaced;
    const src = Math.floor(Math.random() * imageDotsCount);
    const i3 = i * 3;
    const s3 = src * 3;
    positions[i3] = positions[s3];
    positions[i3 + 1] = positions[s3 + 1];
    positions[i3 + 2] = positions[s3 + 2];
    normals[i3] = normals[s3];
    normals[i3 + 1] = normals[s3 + 1];
    normals[i3 + 2] = normals[s3 + 2];
    shades[i * 2] = shades[src * 2];
    shades[i * 2 + 1] = shades[src * 2 + 1];
    lums[i] = lums[src];
    parts[i] = parts[src];
    rands[i] = Math.random();
    lensPlaced++;
  }

  if (!Number.isFinite(glintMinX) || !Number.isFinite(glintMaxX)) {
    glintMinX = -0.7;
    glintMaxX = 0.7;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('aRand', new THREE.BufferAttribute(rands, 1));
  geometry.setAttribute('aPart', new THREE.BufferAttribute(parts, 1));
  geometry.setAttribute('aShade', new THREE.BufferAttribute(shades, 2));
  geometry.setAttribute('aLum', new THREE.BufferAttribute(lums, 1));

  return {
    geometry,
    count: TOTAL_DOTS,
    glintMinX,
    glintMaxX,
  };
}
