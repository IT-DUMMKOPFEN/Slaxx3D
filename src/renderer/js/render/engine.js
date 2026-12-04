/* Slaxx3D – final rendering: realtime raster or GPU pathtracer, mono or stereo 3D, read back to RGBA pixels.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { WebGLPathTracer, FogVolumeMaterial } from 'three-gpu-pathtracer';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

let rectInit = false;
export function createRenderer(canvas, opts = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!opts.preserve, powerPreference: 'high-performance' });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.setClearColor(0x000000, 0);
  if (!rectInit) { RectAreaLightUniformsLib.init(); rectInit = true; }
  return r;
}

/** camera used for final renders: the active scene camera (or a fallback) */
export function renderCamera(editor, aspect) {
  const src = editor.activeCamera();
  const cam = new THREE.PerspectiveCamera(45, aspect, 0.05, 2000);
  if (src) {
    src.updateMatrixWorld(true);
    cam.fov = src.fov; cam.near = src.near; cam.far = src.far;
    src.matrixWorld.decompose(cam.position, cam.quaternion, cam.scale);
    cam.scale.set(1, 1, 1);
  } else {
    cam.position.set(6, 4, 8); cam.lookAt(0, 0.5, 0);
  }
  cam.aspect = aspect;
  cam.layers.set(0);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  return cam;
}

/** hide editor-only objects (helpers); returns restore fn */
export function hideEditorStuff(editor, { pathtracer = false } = {}) {
  const hidden = [];
  editor.scene.traverse(o => {
    if (o.visible && (o.userData.editorOnly || (pathtracer && o.userData.isSky))) { o.visible = false; hidden.push(o); }
  });
  return () => hidden.forEach(o => { o.visible = true; });
}

/* ---------- pathtracer helpers ---------- */
function fogVolume(editor) {
  const w = editor.world;
  if (w.fog.mode === 'none') return null;
  const box = new THREE.Box3();
  editor.forEachObject(o => { if (o.isMesh && o.visible) box.expandByObject(o); });
  const cam = editor.activeCamera();
  if (cam) box.expandByPoint(cam.getWorldPosition(new THREE.Vector3()));
  if (box.isEmpty()) box.set(new THREE.Vector3(-10, -1, -10), new THREE.Vector3(10, 10, 10));
  box.expandByScalar(Math.max(5, box.getSize(new THREE.Vector3()).length() * 0.5));
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const density = w.fog.mode === 'exp' ? w.fog.density * 1.2 : 2.2 / Math.max(1, w.fog.far);
  const m = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), new FogVolumeMaterial({ color: new THREE.Color(w.fog.color), density }));
  m.position.copy(c);
  m.userData.tempFog = true;
  return m;
}

export class PathTraceSession {
  constructor(renderer, editor) {
    this.renderer = renderer;
    this.editor = editor;
    this.pt = new WebGLPathTracer(renderer);
    // all textures share one size in the path tracer: 2048 keeps fine details (e.g. stars) visible
    this.pt.textureSize.set(2048, 2048);
    this.pt.renderDelay = 0;
    this.pt.minSamples = 1;
    this.pt.fadeDuration = 0;
    this.pt.tiles.set(2, 2);
    this.pt.renderToCanvas = true;
    this.pt.rasterizeScene = false;
    this.pt.filterGlossyFactor = 0.5;
  }
  set bounces(v) { this.pt.bounces = v; }
  /** sets up scene for this camera; call before sampling */
  setup(camera, { transparent = false, fog = true } = {}) {
    const ed = this.editor, scene = ed.scene;
    const eq = ed.atmosphere.equirect(this.renderer);
    this._saved = { bg: scene.background, env: scene.environment, fog: scene.fog, envInt: scene.environmentIntensity };
    scene.background = transparent ? null : (ed.world.bg.mode === 'color' ? new THREE.Color(ed.world.bg.color) : eq);
    scene.environment = ed.world.env.on ? eq : null;
    if (!ed.world.env.on && ed.world.bg.mode !== 'transparent') scene.environment = null;
    scene.environmentIntensity = ed.world.env.intensity;
    scene.fog = null;
    this._fog = fog ? fogVolume(ed) : null;
    if (this._fog) scene.add(this._fog);
    this.renderer.toneMappingExposure = ed.world.exposure;
    this.pt.setScene(scene, camera);
  }
  teardown() {
    const scene = this.editor.scene;
    if (this._fog) { scene.remove(this._fog); this._fog.geometry.dispose(); this._fog.material.dispose(); this._fog = null; }
    if (this._saved) { scene.background = this._saved.bg; scene.environment = this._saved.env; scene.fog = this._saved.fog; scene.environmentIntensity = this._saved.envInt; this._saved = null; }
  }
  get samples() { return this.pt.samples; }
  sample() { this.pt.renderSample(); }
  reset() { this.pt.reset(); }
  dispose() { this.teardown(); this.pt.dispose(); }
}

const nextTick = () => new Promise(r => setTimeout(r, 0));

/* ---------- pixel helpers ---------- */
function readCanvasPixels(renderer, w, h) {
  const gl = renderer.getContext();
  const buf = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
  // flip vertically
  const row = w * 4, tmp = new Uint8Array(row);
  for (let y = 0; y < (h >> 1); y++) {
    const a = y * row, b = (h - 1 - y) * row;
    tmp.set(buf.subarray(a, a + row)); buf.copyWithin(a, b, b + row); buf.set(tmp, b);
  }
  return buf;
}

/** un-premultiply alpha for transparent PNGs */
function unpremultiply(buf) {
  for (let i = 0; i < buf.length; i += 4) {
    const a = buf[i + 3];
    if (a > 0 && a < 255) { const f = 255 / a; buf[i] = Math.min(255, buf[i] * f); buf[i + 1] = Math.min(255, buf[i + 1] * f); buf[i + 2] = Math.min(255, buf[i + 2] * f); }
  }
  return buf;
}

/* ---------- stereo ---------- */
export const STEREO_MODES = ['none', 'anaglyph-rc', 'anaglyph-rg', 'sbs', 'tb'];

/** output size of a stereo mode for the requested frame size */
export function stereoOutputSize(mode, w, h, full) {
  if (mode === 'sbs' && full) return [w * 2, h];
  if (mode === 'tb' && full) return [w, h * 2];
  return [w, h];
}
/** size of each eye image */
function eyeSize(mode, w, h, full) {
  if (mode === 'sbs') return full ? [w, h] : [w >> 1, h];
  if (mode === 'tb') return full ? [w, h] : [w, h >> 1];
  return [w, h];
}

function composite(mode, L, R, ew, eh, ow, oh) {
  const out = new Uint8Array(ow * oh * 4);
  if (mode === 'sbs') {
    for (let y = 0; y < eh; y++) {
      out.set(L.subarray(y * ew * 4, (y + 1) * ew * 4), y * ow * 4);
      out.set(R.subarray(y * ew * 4, (y + 1) * ew * 4), y * ow * 4 + ew * 4);
    }
  } else if (mode === 'tb') {
    out.set(L, 0); out.set(R, ew * eh * 4);
  } else {
    const rg = mode === 'anaglyph-rg';
    for (let i = 0; i < out.length; i += 4) {
      const lY = 0.299 * L[i] + 0.587 * L[i + 1] + 0.114 * L[i + 2];
      if (rg) {
        out[i] = lY; out[i + 1] = 0.299 * R[i] + 0.587 * R[i + 1] + 0.114 * R[i + 2]; out[i + 2] = 0;
      } else {
        out[i] = lY; out[i + 1] = R[i + 1]; out[i + 2] = R[i + 2];
      }
      out[i + 3] = 255;
    }
  }
  return out;
}

/**
 * Offline renderer: one instance per export job (own WebGL context, freed with dispose()).
 */
export class FrameRenderer {
  constructor(editor) {
    this.editor = editor;
    this.canvas = document.createElement('canvas');
    this.renderer = createRenderer(this.canvas, { preserve: true });
    this.session = null;
    this.cancelled = false;
  }

  /**
   * opts: { width, height, engine:'realtime'|'pathtracer', samples, bounces, transparent, stereo:{mode, eyeSep, full}, onProgress(f 0..1) }
   * returns { width, height, data }
   */
  async render(opts) {
    const ed = this.editor;
    const st = opts.stereo && opts.stereo.mode && opts.stereo.mode !== 'none' ? opts.stereo : null;
    const [ow, oh] = st ? stereoOutputSize(st.mode, opts.width, opts.height, st.full) : [opts.width, opts.height];
    if (!st) {
      const data = await this._renderView(opts, opts.width, opts.height, opts.width / opts.height, null, (p) => opts.onProgress && opts.onProgress(p));
      return { width: ow, height: oh, data };
    }
    const [ew, eh] = eyeSize(st.mode, opts.width, opts.height, st.full);
    const aspect = opts.width / opts.height;
    const L = await this._renderView(opts, ew, eh, aspect, { eye: 'L', sep: st.eyeSep }, (p) => opts.onProgress && opts.onProgress(p * 0.5));
    if (this.cancelled) return null;
    const R = await this._renderView(opts, ew, eh, aspect, { eye: 'R', sep: st.eyeSep }, (p) => opts.onProgress && opts.onProgress(0.5 + p * 0.5));
    return { width: ow, height: oh, data: composite(st.mode, L, R, ew, eh, ow, oh) };
  }

  async _renderView(opts, w, h, aspect, eye, progress) {
    const ed = this.editor, r = this.renderer;
    r.setPixelRatio(1);
    r.setSize(w, h, false);
    let cam = renderCamera(ed, aspect);
    if (eye) {
      const sc = new THREE.StereoCamera();
      sc.eyeSep = eye.sep;
      sc.aspect = 1;
      cam.focus = Math.max(0.5, (ed.activeCamera() && ed.activeCamera().userData.s3d.cam.focus) || 5);
      cam.updateProjectionMatrix();
      sc.update(cam);
      const e = eye.eye === 'L' ? sc.cameraL : sc.cameraR;
      const c2 = new THREE.PerspectiveCamera();
      c2.projectionMatrix.copy(e.projectionMatrix);
      c2.projectionMatrixInverse.copy(e.projectionMatrix).invert();
      e.matrix.decompose(c2.position, c2.quaternion, c2.scale);
      c2.updateMatrixWorld(true);
      c2.updateProjectionMatrix = () => {}; // keep the off-axis projection
      c2.layers.set(0);
      cam = c2;
    }
    const restore = hideEditorStuff(ed, { pathtracer: opts.engine === 'pathtracer' });
    try {
      if (opts.engine === 'pathtracer') {
        if (!this.session) this.session = new PathTraceSession(r, ed);
        this.session.bounces = opts.bounces || 5;
        this.session.setup(cam, { transparent: !!opts.transparent, fog: opts.ptFog !== false });
        const target = Math.max(1, opts.samples || 64);
        let last = performance.now();
        const start = last;
        while (this.session.samples < target && !this.cancelled) {
          if (this.session.pt.isCompiling) {
            // shaders compile asynchronously – wait for them
            if (performance.now() - start > 180000) throw new Error('pathtracer shader compile timeout');
            await new Promise(res => setTimeout(res, 25));
            continue;
          }
          this.session.sample();
          if (performance.now() - last > 60) {
            progress && progress(Math.min(1, this.session.samples / target));
            await nextTick();
            last = performance.now();
          }
        }
        const data = readCanvasPixels(r, w, h);
        this.session.teardown();
        return opts.transparent ? unpremultiply(data) : data;
      }
      const scene = ed.scene;
      const bg = scene.background;
      if (opts.transparent) scene.background = null;
      const sky = ed.atmosphere.sky, skyVis = sky.visible;
      if (opts.transparent) sky.visible = false;
      ed.atmosphere.prepare(r);
      r.setClearColor(0x000000, 0);
      r.render(scene, cam);
      scene.background = bg; sky.visible = skyVis;
      progress && progress(1);
      const data = readCanvasPixels(r, w, h);
      return opts.transparent ? unpremultiply(data) : data;
    } finally {
      restore();
    }
  }

  dispose() {
    this.cancelled = true;
    if (this.session) { this.session.dispose(); this.session = null; }
    this.editor.atmosphere.forget(this.renderer);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

/* ---------- PNG encoding ---------- */
export async function pixelsToPNG(img) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(img.data.buffer, img.data.byteOffset, img.data.byteLength), img.width, img.height), 0, 0);
  const blob = await new Promise(res => c.toBlob(res, 'image/png'));
  return new Uint8Array(await blob.arrayBuffer());
}
