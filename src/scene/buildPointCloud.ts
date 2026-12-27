import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';
import {
  CANDIDATE_COUNT,
  LEAF_KEEP_RATIO,
  PART_BUST,
  PART_LEAF,
  PART_VISOR_FRAME,
  PART_VISOR_LENS,
  SHADE_RADIUS,
  TOTAL_DOTS,
  VISOR_ARM_COUNT_PER_SIDE,
  VISOR_END_COUNT_PER_SIDE,
  VISOR_HALF_WIDTH,
  VISOR_LENS_COUNT,
  VISOR_LOWER_EDGE_COUNT,
  VISOR_TOP_BAR_COUNT,
  VOXEL_HEADROOM,
  VOXEL_SIZE,
} from './constants';
import {
  buildFaceHeightMap,
  fitVisorProfile,
  isLeafCandidate,
  normalizeShadeValues,
  toWorldCoords,
  visorLensDepth,
  visorLensNormal,
  visorLowerEdge,
  visorTopEdge,
  voxelCapForTarget,
} from './pointCloudMath';

export interface BuiltPointCloud {
  geometry: THREE.BufferGeometry;
  count: number;
  glintMinX: number;
  glintMaxX: number;
}

function hashCell(ix: number, iy: number, iz: number): number {
  return ((ix + 512) << 20) | ((iy + 512) << 10) | (iz + 512);
}

function findFirstMesh(root: THREE.Object3D): THREE.Mesh | null {
  let found: THREE.Mesh | null = null;
  root.traverse((obj) => {
    if (!found && obj instanceof THREE.Mesh) {
      found = obj;
    }
  });
  return found;
}

function shuffleIntArray(arr: Int32Array): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
}

export function buildPointCloud(gltfScene: THREE.Object3D): BuiltPointCloud {
  gltfScene.updateMatrixWorld(true);
  const mesh = findFirstMesh(gltfScene);
  if (!mesh) {
    throw new Error('No mesh found in GLB model.');
  }

  const clonedGeom = mesh.geometry.clone();
  clonedGeom.applyMatrix4(mesh.matrixWorld);
  if (!clonedGeom.getAttribute('normal')) {
    clonedGeom.computeVertexNormals();
  }

  const samplerMesh = new THREE.Mesh(clonedGeom);
  const sampler = new MeshSurfaceSampler(samplerMesh).build();

  // Sample 330,000 candidate points in model units
  const candPos = new Float32Array(CANDIDATE_COUNT * 3);
  const candNorm = new Float32Array(CANDIDATE_COUNT * 3);
  const candIsLeaf = new Uint8Array(CANDIDATE_COUNT);
  const tmpPos = new THREE.Vector3();
  const tmpNorm = new THREE.Vector3();

  const leafIndices: number[] = [];
  const voxelCounts = new Map<number, number>();
  const candVoxelKey = new Int32Array(CANDIDATE_COUNT);

  for (let i = 0; i < CANDIDATE_COUNT; i++) {
    sampler.sample(tmpPos, tmpNorm);
    const i3 = i * 3;
    const x = tmpPos.x;
    const y = tmpPos.y;
    const z = tmpPos.z;
    candPos[i3] = x;
    candPos[i3 + 1] = y;
    candPos[i3 + 2] = z;

    const len = tmpNorm.length();
    if (len > 1e-6) {
      candNorm[i3] = tmpNorm.x / len;
      candNorm[i3 + 1] = tmpNorm.y / len;
      candNorm[i3 + 2] = tmpNorm.z / len;
    } else {
      candNorm[i3] = 0;
      candNorm[i3 + 1] = 0;
      candNorm[i3 + 2] = 1;
    }

    if (isLeafCandidate(x, y, z)) {
      candIsLeaf[i] = 1;
      leafIndices.push(i);
    } else {
      const vx = Math.floor(x / VOXEL_SIZE);
      const vy = Math.floor(y / VOXEL_SIZE);
      const vz = Math.floor(z / VOXEL_SIZE);
      const key = hashCell(vx, vy, vz);
      candVoxelKey[i] = key;
      voxelCounts.set(key, (voxelCounts.get(key) ?? 0) + 1);
    }
  }

  // Build visor dots (parts 3 & 4)
  const heightMap = buildFaceHeightMap(candPos, candNorm, CANDIDATE_COUNT, 0.01);
  const visorFit = fitVisorProfile(heightMap);
  const { front, wrap } = visorFit;

  const visorTotal =
    VISOR_TOP_BAR_COUNT +
    VISOR_LOWER_EDGE_COUNT +
    VISOR_END_COUNT_PER_SIDE * 2 +
    VISOR_LENS_COUNT +
    VISOR_ARM_COUNT_PER_SIDE * 2;

  const visorPos = new Float32Array(visorTotal * 3);
  const visorNorm = new Float32Array(visorTotal * 3);
  const visorPart = new Float32Array(visorTotal);
  let vCursor = 0;

  const pushVisorDot = (
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    part: number,
  ) => {
    const i3 = vCursor * 3;
    visorPos[i3] = x;
    visorPos[i3 + 1] = y;
    visorPos[i3 + 2] = z;
    visorNorm[i3] = nx;
    visorNorm[i3 + 1] = ny;
    visorNorm[i3 + 2] = nz;
    visorPart[vCursor] = part;
    vCursor++;
  };

  // Top bar (950)
  for (let i = 0; i < VISOR_TOP_BAR_COUNT; i++) {
    const x = (Math.random() * 2 - 1) * VISOR_HALF_WIDTH;
    const drop = Math.pow(Math.random(), 2) * 0.016;
    const y = visorTopEdge(x) - drop + (Math.random() - 0.5) * 0.002;
    const z = visorLensDepth(x, front, wrap) + 0.004 + (Math.random() - 0.5) * 0.002;
    const [nx, ny, nz] = visorLensNormal(x, wrap);
    pushVisorDot(x + (Math.random() - 0.5) * 0.002, y, z, nx, ny, nz, PART_VISOR_FRAME);
  }

  // Lower edge (380)
  for (let i = 0; i < VISOR_LOWER_EDGE_COUNT; i++) {
    const x = (Math.random() * 2 - 1) * VISOR_HALF_WIDTH;
    const y = visorLowerEdge(x) + (Math.random() - 0.5) * 0.0025;
    const z = visorLensDepth(x, front, wrap) + 0.002 + (Math.random() - 0.5) * 0.002;
    const [nx, ny, nz] = visorLensNormal(x, wrap);
    pushVisorDot(x + (Math.random() - 0.5) * 0.002, y, z, nx, ny, nz, PART_VISOR_FRAME);
  }

  // Ends (70 per side)
  for (const side of [-1, 1]) {
    const xBase = side * VISOR_HALF_WIDTH;
    const yLo = visorLowerEdge(xBase);
    const yHi = visorTopEdge(xBase);
    const zBase = visorLensDepth(xBase, front, wrap);
    const [nx, ny, nz] = visorLensNormal(xBase, wrap);
    for (let i = 0; i < VISOR_END_COUNT_PER_SIDE; i++) {
      const y = yLo + Math.random() * (yHi - yLo);
      pushVisorDot(
        xBase + (Math.random() - 0.5) * 0.003,
        y + (Math.random() - 0.5) * 0.002,
        zBase + (Math.random() - 0.5) * 0.003,
        nx,
        ny,
        nz,
        PART_VISOR_FRAME,
      );
    }
  }

  // Lens dots (1,500, part 4) — area-weighted rejection sampling for uniform density
  const maxSpan = visorTopEdge(0) - 0.282;
  let lensPlaced = 0;
  while (lensPlaced < VISOR_LENS_COUNT) {
    const x = (Math.random() * 2 - 1) * VISOR_HALF_WIDTH;
    const yLo = visorLowerEdge(x);
    const yHi = visorTopEdge(x);
    const span = Math.max(0, yHi - yLo);
    if (Math.random() * maxSpan > span) continue;
    const y = yLo + Math.random() * span;
    const z = visorLensDepth(x, front, wrap) + (Math.random() - 0.5) * 0.0015;
    const [nx, ny, nz] = visorLensNormal(x, wrap);
    pushVisorDot(
      x + (Math.random() - 0.5) * 0.0015,
      y + (Math.random() - 0.5) * 0.0015,
      z,
      nx,
      ny,
      nz,
      PART_VISOR_LENS,
    );
    lensPlaced++;
  }

  // Arms (70 per side, part 3)
  for (const side of [-1, 1]) {
    const xStart = side * VISOR_HALF_WIDTH;
    const yStart = visorTopEdge(xStart) - 0.008;
    const zStart = visorLensDepth(xStart, front, wrap);
    for (let i = 0; i < VISOR_ARM_COUNT_PER_SIDE; i++) {
      const t = i / (VISOR_ARM_COUNT_PER_SIDE - 1);
      const x = xStart + side * 0.03 * t + (Math.random() - 0.5) * 0.002;
      const y = yStart + (Math.random() - 0.5) * 0.004;
      const z = zStart - 0.15 * t + (Math.random() - 0.5) * 0.002;
      pushVisorDot(x, y, z, side * 0.96, 0.05, 0.27, PART_VISOR_FRAME);
    }
  }

  // Leaf sprig (part 2): keep first 60% of leaf candidates
  const maxLeaves = Math.max(0, TOTAL_DOTS - visorTotal);
  const keptLeafCount = Math.min(maxLeaves, Math.floor(leafIndices.length * LEAF_KEEP_RATIO));

  // Bust dots (part 1): fill the rest from voxel-thinned pool
  const bustNeeded = Math.max(0, TOTAL_DOTS - visorTotal - keptLeafCount);
  const voxelTarget = Math.ceil(bustNeeded * VOXEL_HEADROOM);
  const cap = voxelCapForTarget(voxelCounts.values(), voxelTarget);

  const takenPerVoxel = new Map<number, number>();
  const poolArr: number[] = [];
  for (let i = 0; i < CANDIDATE_COUNT; i++) {
    if (candIsLeaf[i] === 1) continue;
    const key = candVoxelKey[i];
    const used = takenPerVoxel.get(key) ?? 0;
    if (used < cap) {
      takenPerVoxel.set(key, used + 1);
      poolArr.push(i);
    }
  }
  const pool = Int32Array.from(poolArr);
  shuffleIntArray(pool);

  // Assemble final model-space arrays (exactly TOTAL_DOTS = 66,000)
  const modelPos = new Float32Array(TOTAL_DOTS * 3);
  const worldPos = new Float32Array(TOTAL_DOTS * 3);
  const norms = new Float32Array(TOTAL_DOTS * 3);
  const parts = new Float32Array(TOTAL_DOTS);
  const rands = new Float32Array(TOTAL_DOTS);

  let glintMinX = Infinity;
  let glintMaxX = -Infinity;
  let cursor = 0;

  const writeDot = (
    mx: number,
    my: number,
    mz: number,
    nx: number,
    ny: number,
    nz: number,
    part: number,
  ) => {
    const i3 = cursor * 3;
    modelPos[i3] = mx;
    modelPos[i3 + 1] = my;
    modelPos[i3 + 2] = mz;

    const [wx, wy, wz] = toWorldCoords(mx, my, mz);
    worldPos[i3] = wx;
    worldPos[i3 + 1] = wy;
    worldPos[i3 + 2] = wz;

    norms[i3] = nx;
    norms[i3 + 1] = ny;
    norms[i3 + 2] = nz;
    parts[cursor] = part;
    rands[cursor] = Math.random();

    if (part >= PART_LEAF) {
      if (wx < glintMinX) glintMinX = wx;
      if (wx > glintMaxX) glintMaxX = wx;
    }
    cursor++;
  };

  // 1) Visor dots
  for (let i = 0; i < visorTotal && cursor < TOTAL_DOTS; i++) {
    const i3 = i * 3;
    writeDot(
      visorPos[i3],
      visorPos[i3 + 1],
      visorPos[i3 + 2],
      visorNorm[i3],
      visorNorm[i3 + 1],
      visorNorm[i3 + 2],
      visorPart[i],
    );
  }

  // 2) Leaf dots
  for (let i = 0; i < keptLeafCount && cursor < TOTAL_DOTS; i++) {
    const idx = leafIndices[i];
    const i3 = idx * 3;
    writeDot(
      candPos[i3],
      candPos[i3 + 1],
      candPos[i3 + 2],
      candNorm[i3],
      candNorm[i3 + 1],
      candNorm[i3 + 2],
      PART_LEAF,
    );
  }

  // 3) Voxel-thinned bust dots
  const bustToTake = Math.min(pool.length, TOTAL_DOTS - cursor);
  for (let i = 0; i < bustToTake; i++) {
    const idx = pool[i];
    const i3 = idx * 3;
    writeDot(
      candPos[i3],
      candPos[i3 + 1],
      candPos[i3 + 2],
      candNorm[i3],
      candNorm[i3 + 1],
      candNorm[i3 + 2],
      PART_BUST,
    );
  }

  // Safety fill if pool somehow fell short
  let fallbackIdx = 0;
  while (cursor < TOTAL_DOTS) {
    const idx = fallbackIdx % CANDIDATE_COUNT;
    const i3 = idx * 3;
    writeDot(
      candPos[i3],
      candPos[i3 + 1],
      candPos[i3 + 2],
      candNorm[i3],
      candNorm[i3 + 1],
      candNorm[i3 + 2],
      PART_BUST,
    );
    fallbackIdx++;
  }

  // Build spatial hash grid from first half of candidates (R = 0.03)
  const halfCand = CANDIDATE_COUNT >> 1;
  const grid = new Map<number, number[]>();
  const rSq = SHADE_RADIUS * SHADE_RADIUS;

  for (let i = 0; i < halfCand; i++) {
    const i3 = i * 3;
    const cx = Math.floor(candPos[i3] / SHADE_RADIUS);
    const cy = Math.floor(candPos[i3 + 1] / SHADE_RADIUS);
    const cz = Math.floor(candPos[i3 + 2] / SHADE_RADIUS);
    const key = hashCell(cx, cy, cz);
    let bucket = grid.get(key);
    if (!bucket) {
      bucket = [];
      grid.set(key, bucket);
    }
    bucket.push(i);
  }

  // Compute raw ridge and neighbour counts for each final dot
  const rawRidge = new Float32Array(TOTAL_DOTS);
  const nbCounts = new Uint32Array(TOTAL_DOTS);

  for (let i = 0; i < TOTAL_DOTS; i++) {
    const i3 = i * 3;
    const px = modelPos[i3];
    const py = modelPos[i3 + 1];
    const pz = modelPos[i3 + 2];
    const nx = norms[i3];
    const ny = norms[i3 + 1];
    const nz = norms[i3 + 2];

    const cx = Math.floor(px / SHADE_RADIUS);
    const cy = Math.floor(py / SHADE_RADIUS);
    const cz = Math.floor(pz / SHADE_RADIUS);

    let sumDot = 0;
    let count = 0;

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          const bucket = grid.get(hashCell(cx + dx, cy + dy, cz + dz));
          if (!bucket) continue;
          for (let b = 0; b < bucket.length; b++) {
            const ni3 = bucket[b] * 3;
            const ox = candPos[ni3] - px;
            const oy = candPos[ni3 + 1] - py;
            const oz = candPos[ni3 + 2] - pz;
            if (ox * ox + oy * oy + oz * oz <= rSq) {
              sumDot += ox * nx + oy * ny + oz * nz;
              count++;
            }
          }
        }
      }
    }

    nbCounts[i] = count;
    rawRidge[i] = count > 0 ? -(sumDot / count) / SHADE_RADIUS : 0;
  }

  const shadeAttr = normalizeShadeValues(rawRidge, nbCounts, TOTAL_DOTS);

  clonedGeom.dispose();

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(worldPos, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(norms, 3));
  geometry.setAttribute('aRand', new THREE.BufferAttribute(rands, 1));
  geometry.setAttribute('aPart', new THREE.BufferAttribute(parts, 1));
  geometry.setAttribute('aShade', new THREE.BufferAttribute(shadeAttr, 2));

  if (!Number.isFinite(glintMinX) || !Number.isFinite(glintMaxX)) {
    glintMinX = -0.65;
    glintMaxX = 0.85;
  }

  return {
    geometry,
    count: TOTAL_DOTS,
    glintMinX,
    glintMaxX,
  };
}
