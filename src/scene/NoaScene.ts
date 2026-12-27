import * as THREE from 'three';
import {
  CAMERA_FAR,
  CAMERA_FOV_DEG,
  CAMERA_NEAR,
  CAMERA_TARGET_Y,
  COLOR_DOTS,
  COLOR_NIGHT,
  COLOR_PAPER,
  COLOR_TECH,
  DUST_COUNT,
  ESTIMATED_MODEL_BYTES,
  GLINT_OFF,
  HOLD_AFTER_LOAD_MS,
  INITIAL_LIGHT_POS,
  LIGHT_PLANE_Z,
  MAX_DT,
  MODEL_URL,
  SHINE_OFF,
  TOUCH_IDLE_TIMEOUT_SEC,
} from './constants';
import { buildImagePointCloud } from './buildImagePointCloud';
import { computeCameraFit, computeTimelineState, expSmooth } from './pointCloudMath';
import {
  BUST_FRAGMENT_SHADER,
  BUST_VERTEX_SHADER,
  DUST_FRAGMENT_SHADER,
  DUST_VERTEX_SHADER,
  LIGHT_FRAGMENT_SHADER,
  LIGHT_VERTEX_SHADER,
} from './shaders';

export interface NoaSceneCallbacks {
  onProgress: (progress: number) => void;
  onReady: () => void;
  onError: () => void;
  onLoaded?: (dotCount: number) => void;
}

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _lightPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -LIGHT_PLANE_Z);
const _planeHit = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

async function fetchModelWithProgress(
  url: string,
  onProgress: (p: number) => void,
  signal: AbortSignal,
): Promise<ArrayBuffer> {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const contentLengthHeader = response.headers.get('content-length');
  const totalBytes = contentLengthHeader ? parseInt(contentLengthHeader, 10) : 0;
  const hasLength = Number.isFinite(totalBytes) && totalBytes > 0;

  if (!response.body) {
    const buffer = await response.arrayBuffer();
    onProgress(1);
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      received += value.byteLength;
      const progress = hasLength
        ? Math.min(0.99, received / totalBytes)
        : Math.min(0.95, received / ESTIMATED_MODEL_BYTES);
      onProgress(progress);
    }
  }

  const merged = new Uint8Array(received);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    merged.set(chunks[i], offset);
    offset += chunks[i].byteLength;
  }
  return merged.buffer;
}

export class NoaScene {
  private container: HTMLElement;
  private callbacks: NoaSceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private dpr: number;
  private reducedMotion: boolean;

  private bustMaterial: THREE.ShaderMaterial | null = null;
  private bustPoints: THREE.Points | null = null;
  private lightMaterial: THREE.ShaderMaterial;
  private lightPoints: THREE.Points;
  private dustMaterial: THREE.ShaderMaterial;
  private dustPoints: THREE.Points;

  private glintMinX = -0.65;
  private glintMaxX = 0.85;

  private pointerActive = false;
  private lastTouchAt = -Infinity;
  private pointerTarget = new THREE.Vector3(...INITIAL_LIGHT_POS);
  private pointerNdc = new THREE.Vector2(0, 0);
  private currentLight = new THREE.Vector3(...INITIAL_LIGHT_POS);
  private currentHead = new THREE.Vector2(0, 0);
  private lightOn = 0;
  private dustOn = 0;

  private elapsed = 0;
  private lastFrameMs = 0;
  private frameId = 0;
  private isTimeoutId = false;
  private holdTimer = 0;
  private readyFired = false;
  private disposed = false;
  private abortController = new AbortController();

  constructor(container: HTMLElement, callbacks: NoaSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setClearColor(new THREE.Color(COLOR_NIGHT), 1);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, 1, CAMERA_NEAR, CAMERA_FAR);

    // Cursor light point
    const lightGeom = new THREE.BufferGeometry();
    lightGeom.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0]), 3));
    this.lightMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uSize: { value: 520 * this.dpr },
        uOn: { value: this.reducedMotion ? 1 : 0 },
      },
      vertexShader: LIGHT_VERTEX_SHADER,
      fragmentShader: LIGHT_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.lightPoints = new THREE.Points(lightGeom, this.lightMaterial);
    this.lightPoints.frustumCulled = false;
    this.lightPoints.position.copy(this.currentLight);
    this.scene.add(this.lightPoints);

    // Ambient dust (900 points)
    const dustPos = new Float32Array(DUST_COUNT * 3);
    const dustRand = new Float32Array(DUST_COUNT);
    for (let i = 0; i < DUST_COUNT; i++) {
      const i3 = i * 3;
      dustPos[i3] = -9 + Math.random() * 18;
      dustPos[i3 + 1] = -6 + Math.random() * 12;
      dustPos[i3 + 2] = -6 + Math.random() * 8;
      dustRand[i] = Math.random();
    }
    const dustGeom = new THREE.BufferGeometry();
    dustGeom.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeom.setAttribute('aRand', new THREE.BufferAttribute(dustRand, 1));
    this.dustMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSize: { value: 22 * this.dpr },
        uOn: { value: this.reducedMotion ? 1 : 0 },
        uInk: { value: new THREE.Color(COLOR_DOTS) },
      },
      vertexShader: DUST_VERTEX_SHADER,
      fragmentShader: DUST_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(dustGeom, this.dustMaterial);
    this.dustPoints.frustumCulled = false;
    this.scene.add(this.dustPoints);

    if (this.reducedMotion) {
      this.lightOn = 1;
      this.dustOn = 1;
    }

    this.handleResize();
    this.bindEvents();
    this.renderer.render(this.scene, this.camera);
    void this.loadModel();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerdown', this.handlePointerDown);
    document.addEventListener('pointerleave', this.handlePointerLeave);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerdown', this.handlePointerDown);
    document.removeEventListener('pointerleave', this.handlePointerLeave);
    window.removeEventListener('pointerup', this.handlePointerUp);
  }

  private updatePointerFromEvent(e: PointerEvent): void {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const x = ((e.clientX - rect.left) / w) * 2 - 1;
    const y = -(((e.clientY - rect.top) / h) * 2 - 1);
    this.pointerNdc.set(x, y);
    _ndc.set(x, y);
    _raycaster.setFromCamera(_ndc, this.camera);
    if (_raycaster.ray.intersectPlane(_lightPlane, _planeHit)) {
      this.pointerTarget.copy(_planeHit);
    }
    this.pointerActive = true;
    if (e.pointerType === 'touch') {
      this.lastTouchAt = performance.now() / 1000;
    }
    if (this.reducedMotion) {
      this.currentLight.copy(this.pointerTarget);
      this.lightPoints.position.copy(this.currentLight);
      this.renderer.render(this.scene, this.camera);
    }
  }

  private handlePointerMove = (e: PointerEvent): void => {
    this.updatePointerFromEvent(e);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.updatePointerFromEvent(e);
  };

  private handlePointerLeave = (): void => {
    this.pointerActive = false;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.lastTouchAt = performance.now() / 1000;
    }
  };

  private handleResize = (): void => {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(width, height, false);

    const fit = computeCameraFit(width, height);
    this.camera.aspect = width / height;
    this.camera.position.set(0, CAMERA_TARGET_Y, fit.distance);
    this.camera.lookAt(0, CAMERA_TARGET_Y, 0);
    this.camera.updateProjectionMatrix();

    if (this.bustMaterial) {
      this.bustMaterial.uniforms.uRingCenter.value.set(0, CAMERA_TARGET_Y, 0);
      this.bustMaterial.uniforms.uRingRadius.value = fit.ringRadius;
      this.bustMaterial.uniforms.uSize.value = 26 * this.dpr;
    }
    this.lightMaterial.uniforms.uSize.value = 520 * this.dpr;
    this.dustMaterial.uniforms.uSize.value = 22 * this.dpr;

    if (this.reducedMotion) {
      this.renderer.render(this.scene, this.camera);
    }
  };

  private async loadModel(): Promise<void> {
    try {
      const buffer = await fetchModelWithProgress(
        MODEL_URL,
        (progress) => {
          if (!this.disposed) this.callbacks.onProgress(progress);
        },
        this.abortController.signal,
      );
      if (this.disposed) return;

      const built = await buildImagePointCloud(buffer);
      if (this.disposed) {
        built.geometry.dispose();
        return;
      }

      this.glintMinX = built.glintMinX;
      this.glintMaxX = built.glintMaxX;

      const width = Math.max(1, this.container.clientWidth || window.innerWidth);
      const height = Math.max(1, this.container.clientHeight || window.innerHeight);
      const fit = computeCameraFit(width, height);

      this.bustMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uAssemble: { value: this.reducedMotion ? 1 : 0 },
          uSize: { value: 26 * this.dpr },
          uGlint: { value: GLINT_OFF },
          uShine: { value: SHINE_OFF },
          uHead: { value: new THREE.Vector2(0, 0) },
          uLight: { value: this.currentLight.clone() },
          uRingCenter: { value: new THREE.Vector3(0, CAMERA_TARGET_Y, 0) },
          uRingRadius: { value: fit.ringRadius },
          uInk: { value: new THREE.Color(COLOR_DOTS) },
          uBlue: { value: new THREE.Color(COLOR_TECH) },
          uCream: { value: new THREE.Color(COLOR_PAPER) },
        },
        vertexShader: BUST_VERTEX_SHADER,
        fragmentShader: BUST_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      this.bustPoints = new THREE.Points(built.geometry, this.bustMaterial);
      this.bustPoints.frustumCulled = false;
      this.scene.add(this.bustPoints);

      this.callbacks.onProgress(1);
      this.callbacks.onLoaded?.(built.count);

      if (this.reducedMotion) {
        this.fireReady();
        this.renderer.render(this.scene, this.camera);
        this.lastFrameMs = performance.now();
        this.scheduleNextFrame();
      } else {
        this.holdTimer = window.setTimeout(() => {
          if (this.disposed) return;
          this.lastFrameMs = performance.now();
          this.elapsed = 0;
          this.tick();
        }, HOLD_AFTER_LOAD_MS);
      }
    } catch {
      if (this.disposed) return;
      this.callbacks.onError();
    }
  }

  private fireReady(): void {
    if (!this.readyFired) {
      this.readyFired = true;
      this.callbacks.onReady();
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.isTimeoutId = true;
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.isTimeoutId = true;
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.isTimeoutId = true;
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.isTimeoutId = true;
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.isTimeoutId = false;
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = nowMs;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DT);

    if (!this.reducedMotion) {
      this.elapsed += dt;
    }

    const timeline = computeTimelineState(
      this.elapsed,
      this.reducedMotion,
      this.glintMinX,
      this.glintMaxX,
    );

    if (timeline.isReady) {
      this.fireReady();
    }

    const nowSec = nowMs / 1000;
    const touchTimedOut = this.lastTouchAt > 0 && nowSec - this.lastTouchAt > TOUCH_IDLE_TIMEOUT_SEC;
    const usePointer = this.pointerActive && !touchTimedOut;

    if (this.reducedMotion) {
      this.lightOn = 1;
      this.dustOn = 1;
      if (usePointer) {
        this.currentLight.copy(this.pointerTarget);
      } else {
        this.currentLight.set(...INITIAL_LIGHT_POS);
      }
      this.currentHead.set(0, 0);
    } else {
      const targetLightOn = Math.min(1, 1.6 * timeline.uAssemble);
      this.lightOn = expSmooth(this.lightOn, targetLightOn, dt, 4);
      this.dustOn = expSmooth(this.dustOn, 1, dt, 0.8);

      if (usePointer) {
        this.currentLight.x = expSmooth(this.currentLight.x, this.pointerTarget.x, dt, 5);
        this.currentLight.y = expSmooth(this.currentLight.y, this.pointerTarget.y, dt, 5);
        this.currentLight.z = expSmooth(this.currentLight.z, this.pointerTarget.z, dt, 5);

        this.currentHead.x = expSmooth(this.currentHead.x, 0.5 * this.pointerNdc.x, dt, 3);
        this.currentHead.y = expSmooth(this.currentHead.y, 0.18 * this.pointerNdc.y, dt, 3);
      } else {
        const t = timeline.uTime;
        const orbX = 1.9 * Math.sin(0.45 * t);
        const orbY = 0.5 + 0.8 * Math.cos(0.33 * t);
        this.currentLight.x = expSmooth(this.currentLight.x, orbX, dt, 1.5);
        this.currentLight.y = expSmooth(this.currentLight.y, orbY, dt, 1.5);
        this.currentLight.z = expSmooth(this.currentLight.z, LIGHT_PLANE_Z, dt, 1.5);

        this.currentHead.x = expSmooth(this.currentHead.x, 0.35 * Math.sin(0.45 * t), dt, 1.5);
        this.currentHead.y = expSmooth(this.currentHead.y, 0.12 * Math.cos(0.33 * t), dt, 1.5);
      }
    }

    if (this.bustMaterial) {
      const u = this.bustMaterial.uniforms;
      u.uTime.value = timeline.uTime;
      u.uAssemble.value = timeline.uAssemble;
      u.uGlint.value = timeline.uGlint;
      u.uShine.value = timeline.uShine;
      u.uHead.value.set(this.currentHead.x, -this.currentHead.y);
      u.uLight.value.copy(this.currentLight);
    }

    this.lightPoints.position.copy(this.currentLight);
    this.lightMaterial.uniforms.uOn.value = this.lightOn;

    this.dustMaterial.uniforms.uTime.value = timeline.uTime;
    this.dustMaterial.uniforms.uOn.value = this.dustOn;

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  public dispose(): void {
    this.disposed = true;
    this.abortController.abort();
    if (this.holdTimer) {
      clearTimeout(this.holdTimer);
      this.holdTimer = 0;
    }
    if (this.frameId) {
      if (this.isTimeoutId) {
        clearTimeout(this.frameId);
      } else {
        cancelAnimationFrame(this.frameId);
      }
      this.frameId = 0;
    }
    this.unbindEvents();

    if (this.bustPoints) {
      this.bustPoints.geometry.dispose();
      this.bustMaterial?.dispose();
    }
    this.lightPoints.geometry.dispose();
    this.lightMaterial.dispose();
    this.dustPoints.geometry.dispose();
    this.dustMaterial.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
