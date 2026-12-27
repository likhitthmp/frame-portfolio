import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSamplingWeight,
  estimatePortraitDepthAndNormal,
  imageUvToWorld,
  isExcludedBackgroundPixel,
  isGlassesFramePixel,
  isGlassesLensBounds,
} from './imagePointCloudMath';

test('isExcludedBackgroundPixel masks top-right star dot and faint specks', () => {
  // Static light orb in top-right corner
  assert.equal(isExcludedBackgroundPixel(0.831, 0.071, 1.0, 0.8), true);
  // Dark background
  assert.equal(isExcludedBackgroundPixel(0.54, 0.4, 0.03, 0.03), true);
  // Isolated faint dust outside figure
  assert.equal(isExcludedBackgroundPixel(0.12, 0.15, 0.6, 0.5), true);
  // Isolated single pixel speck inside mid box
  assert.equal(isExcludedBackgroundPixel(0.45, 0.2, 0.25, 0.01), true);
  // Valid hair/face dot
  assert.equal(isExcludedBackgroundPixel(0.54, 0.35, 0.72, 0.32), false);
});

test('isGlassesFramePixel and isGlassesLensBounds locate the glasses across the eyes', () => {
  // Bright neutral rim dot on glasses
  assert.equal(isGlassesFramePixel(0.54, 0.35, 0.92, 0.95, 0.91, 0.93), true);
  // Darker pixel on glasses interior is not frame
  assert.equal(isGlassesFramePixel(0.484, 0.377, 0.12, 0.15, 0.12, 0.13), false);
  // Bright highlight on hair is outside glasses region
  assert.equal(isGlassesFramePixel(0.55, 0.15, 0.95, 0.98, 0.9, 0.95), false);

  assert.equal(isGlassesLensBounds(0.484, 0.377), true);
  assert.equal(isGlassesLensBounds(0.597, 0.377), true);
  assert.equal(isGlassesLensBounds(0.541, 0.377), false);
});

test('imageUvToWorld preserves image aspect ratio and aligns to camera frustum', () => {
  const aspect = 1435 / 1096;
  const [cx, cy, cz] = imageUvToWorld(0.541, 0.5, 0.2, aspect);
  assert.ok(Math.abs(cx) < 1e-6);
  assert.ok(Math.abs(cy - -0.15) < 1e-6);
  assert.equal(cz, 0.2);

  const [, topY] = imageUvToWorld(0.541, 0, 0, aspect);
  const [, botY] = imageUvToWorld(0.541, 1, 0, aspect);
  assert.ok(Math.abs(topY - botY - 4.7) < 1e-6);
});

test('estimatePortraitDepthAndNormal produces forward face depth and unit normals', () => {
  const nose = estimatePortraitDepthAndNormal(0.541, 0.45, 0.7, 0, 0);
  const cheek = estimatePortraitDepthAndNormal(0.45, 0.45, 0.4, 0, 0);
  const hairEdge = estimatePortraitDepthAndNormal(0.36, 0.25, 0.6, 0, 0);

  assert.ok(nose.z > cheek.z, 'nose stands proud of cheek');
  assert.ok(cheek.z > hairEdge.z, 'face center stands proud of side edge');
  assert.ok(Math.abs(Math.hypot(nose.nx, nose.ny, nose.nz) - 1) < 1e-6);
  assert.ok(nose.nz > 0.5, 'normals face toward viewer');
});

test('computeSamplingWeight favors bright features and glasses frames', () => {
  assert.equal(computeSamplingWeight(0.03, false), 0);
  const dim = computeSamplingWeight(0.3, false);
  const bright = computeSamplingWeight(0.8, false);
  const glasses = computeSamplingWeight(0.8, true);
  assert.ok(bright > dim);
  assert.ok(glasses > bright);
});
