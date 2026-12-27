import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFaceHeightMap,
  computeCameraFit,
  computeTimelineState,
  easeInOutCubic,
  expSmooth,
  fitVisorProfile,
  formatCounter,
  isLeafCandidate,
  normalizeShadeValues,
  toWorldCoords,
  visorLensDepth,
  visorLensNormal,
  visorLowerEdge,
  visorTopEdge,
  voxelCapForTarget,
} from './pointCloudMath';
import { GLINT_OFF, SHINE_OFF, VISOR_WRAP_FALLBACK } from './constants';

test('isLeafCandidate identifies sprig dots on the right side of the bun', () => {
  // Inside sprig region: x > 0.13, y > 0.6, (x-0.02)^2 + (z+0.06)^2 > 0.035
  assert.equal(isLeafCandidate(0.25, 0.75, -0.06), true);
  // Too low
  assert.equal(isLeafCandidate(0.25, 0.55, -0.06), false);
  // Too far left
  assert.equal(isLeafCandidate(0.1, 0.75, -0.06), false);
  // Inside bun core radius
  assert.equal(isLeafCandidate(0.14, 0.75, -0.06), false);
});

test('visor edges include a curved top bar, nose notch, and tapered ends', () => {
  const topCenter = visorTopEdge(0);
  const topEdge = visorTopEdge(0.215);
  assert.ok(Math.abs(topCenter - 0.378) < 1e-6);
  assert.ok(Math.abs(topEdge - (0.378 - 0.022)) < 1e-6);

  const lowerCenter = visorLowerEdge(0);
  const lowerMid = visorLowerEdge(0.1);
  const lowerEdge = visorLowerEdge(0.215);
  assert.ok(lowerCenter > lowerMid, 'nose bridge notch raises lower edge at x=0');
  assert.ok(lowerEdge > lowerMid, 'outer ends taper upward via fourth-power term');
  assert.ok(topCenter > lowerCenter);
});

test('fitVisorProfile fits to height map and falls back to 2.4 when empty', () => {
  const emptyMap = buildFaceHeightMap(new Float32Array(0), new Float32Array(0), 0);
  const fallbackFit = fitVisorProfile(emptyMap);
  assert.equal(fallbackFit.wrap, VISOR_WRAP_FALLBACK);

  const pos: number[] = [];
  const norm: number[] = [];
  for (let x = -0.25; x <= 0.25; x += 0.01) {
    for (let y = 0.25; y <= 0.4; y += 0.01) {
      const z = 0.35 - 3.0 * x * x;
      pos.push(x, y, z);
      norm.push(0, 0, 1);
    }
  }
  const map = buildFaceHeightMap(new Float32Array(pos), new Float32Array(norm), pos.length / 3);
  const fit = fitVisorProfile(map);
  assert.ok(Math.abs(fit.front - (0.35 + 0.028)) < 0.005);
  assert.ok(fit.wrap > 2.5 && fit.wrap < 3.5);

  const depth = visorLensDepth(0.1, fit.front, fit.wrap);
  assert.ok(depth < fit.front);
  const [nx, ny, nz] = visorLensNormal(0.1, fit.wrap);
  assert.equal(ny, 0);
  assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-6);
  assert.ok(nx > 0 && nz > 0);
});

test('voxelCapForTarget finds minimal cap meeting target', () => {
  const counts = [1, 1, 5, 10, 20];
  // cap=4 -> 1+1+4+4+4 = 14 (< 16)
  // cap=5 -> 1+1+5+5+5 = 17 (>= 16)
  assert.equal(voxelCapForTarget(counts, 16), 5);
  assert.equal(voxelCapForTarget(counts, 100), 20);
  assert.equal(voxelCapForTarget([3, 3], 4), 2);
});

test('computeCameraFit maintains 4.7 world unit height on 1440x900 and widens on mobile', () => {
  const desktop = computeCameraFit(1440, 900);
  const tan15 = Math.tan((15 * Math.PI) / 180);
  assert.ok(Math.abs(desktop.distance - 2.35 / tan15) < 1e-5);
  assert.ok(Math.abs(desktop.cssPixelWorld * 900 - 4.7) < 1e-5);
  assert.ok(Math.abs(desktop.ringRadius - 92 * desktop.cssPixelWorld) < 1e-6);

  const mobile = computeCameraFit(375, 812);
  assert.ok(mobile.distance > desktop.distance, 'narrow screens pull camera back');
  assert.ok(mobile.cssPixelWorld * 375 >= 3.4 - 1e-4, 'width fits at least 3.4 world units');
});

test('computeTimelineState matches assembly, shine, glint, and reduced motion rules', () => {
  const start = computeTimelineState(0, false, -0.6, 0.8);
  assert.equal(start.uAssemble, 0);
  assert.equal(start.isReady, false);
  assert.equal(start.uShine, SHINE_OFF);
  assert.equal(start.uGlint, GLINT_OFF);

  const ready = computeTimelineState(1.5, false, -0.6, 0.8);
  assert.ok(ready.uAssemble > 0.55);
  assert.equal(ready.isReady, true);

  const shineStart = computeTimelineState(2.34, false, -0.6, 0.8);
  assert.ok(Math.abs(shineStart.uShine - 2.8) < 1e-5);
  const shineEnd = computeTimelineState(4.54, false, -0.6, 0.8);
  assert.ok(Math.abs(shineEnd.uShine - (2.8 - 7.4)) < 1e-4);

  const glintMid = computeTimelineState(4.6 + 0.45, false, -0.6, 0.8);
  const expectedMid = (-0.6 - 0.15 + (0.8 + 0.15)) / 2;
  assert.ok(Math.abs(glintMid.uGlint - expectedMid) < 1e-5);

  const glintGap = computeTimelineState(4.6 + 1.5, false, -0.6, 0.8);
  assert.equal(glintGap.uGlint, GLINT_OFF);

  const glintSecond = computeTimelineState(4.6 + 4.2, false, -0.6, 0.8);
  assert.ok(Math.abs(glintSecond.uGlint - (-0.6 - 0.15)) < 1e-5);

  const reduced = computeTimelineState(3.0, true, -0.6, 0.8);
  assert.equal(reduced.uTime, 0);
  assert.equal(reduced.uAssemble, 1);
  assert.equal(reduced.uShine, SHINE_OFF);
  assert.equal(reduced.uGlint, GLINT_OFF);
  assert.equal(reduced.isReady, true);
});

test('helpers: toWorldCoords, easeInOutCubic, expSmooth, formatCounter, normalizeShadeValues', () => {
  const [wx, wy, wz] = toWorldCoords(0.5, 0.5, -0.2);
  assert.ok(Math.abs(wx - 1.4) < 1e-6);
  assert.ok(Math.abs(wy - (1.4 - 0.68)) < 1e-6);
  assert.ok(Math.abs(wz + 0.56) < 1e-6);

  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);

  assert.ok(expSmooth(0, 10, 0.1, 5) > 0 && expSmooth(0, 10, 0.1, 5) < 10);
  assert.equal(formatCounter(0), '000');
  assert.equal(formatCounter(0.424), '042');
  assert.equal(formatCounter(1), '100');

  const rawRidge = new Float32Array([-10, -2, 0, 2, 10]);
  const counts = new Uint32Array([0, 5, 10, 15, 20]);
  const shade = normalizeShadeValues(rawRidge, counts, 5);
  assert.equal(shade.length, 10);
  assert.equal(shade[0], -1);
  assert.equal(shade[8], 1);
  assert.equal(shade[1], 1); // count=0 -> thin=1
  assert.equal(shade[9], 0); // count=20 > 0.55*10 -> thin clamped to 0
});
