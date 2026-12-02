/* Slaxx3D – keyframe animation. Every key stores a snapshot of all animatable properties of its object.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { DEG, MESH_TYPES, LIGHT_TYPES } from './objects.js';
import { WORLD_PROPS, getWorldProp, setWorldProp } from './atmosphere.js';

export const EASES = ['smooth', 'linear', 'in', 'out', 'step'];
const R = (v) => Math.round(v * 1e5) / 1e5;

export function ease(t, e) {
  switch (e) {
    case 'linear': return t;
    case 'step': return 0;
    case 'in': return t * t * t;
    case 'out': return 1 - Math.pow(1 - t, 3);
    default: return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
}

/* ---------- object property snapshots ---------- */
export function captureObject(obj) {
  const s = obj.userData.s3d;
  const p = {
    pos: obj.position.toArray().map(R),
    rot: [obj.rotation.x / DEG, obj.rotation.y / DEG, obj.rotation.z / DEG].map(R),
    scl: obj.scale.toArray().map(R),
    vis: obj.visible
  };
  if (MESH_TYPES.has(s.type)) { p.col = s.mat.color; p.opa = s.mat.opacity; p.glow = s.mat.glow; p.emi = s.mat.emissive; }
  if (LIGHT_TYPES.has(s.type)) { p.lint = s.light.intensity; p.lcol = s.light.color; if (s.type === 'spot') p.lang = s.light.angle; }
  if (s.type === 'camera') p.fov = s.cam.fov;
  return p;
}

const _c1 = new THREE.Color(), _c2 = new THREE.Color();
function lerpColor(a, b, t) { _c1.set(a); _c2.set(b); _c1.lerp(_c2, t); return '#' + _c1.getHexString(); }
function lerpVal(a, b, t) {
  if (b === undefined) return a;
  if (a === undefined) return b;
  if (Array.isArray(a)) return a.map((v, i) => v + (b[i] - v) * t);
  if (typeof a === 'number') return a + (b - a) * t;
  if (typeof a === 'string' && a[0] === '#') return lerpColor(a, b, t);
  return t < 1 ? a : b;
}

function sample(keys, frame) {
  if (!keys.length) return null;
  if (frame <= keys[0].f) return keys[0].p;
  const last = keys[keys.length - 1];
  if (frame >= last.f) return last.p;
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].f <= frame) i++;
  const k0 = keys[i], k1 = keys[i + 1];
  const t = ease((frame - k0.f) / (k1.f - k0.f), k0.e || 'smooth');
  const out = {};
  for (const k in k0.p) out[k] = lerpVal(k0.p[k], k1.p[k], t);
  return out;
}

export function applyProps(obj, p, onlyTransform = false) {
  const s = obj.userData.s3d;
  if (p.pos) obj.position.fromArray(p.pos);
  if (p.rot) obj.rotation.set(p.rot[0] * DEG, p.rot[1] * DEG, p.rot[2] * DEG);
  if (p.scl) obj.scale.fromArray(p.scl);
  if (p.vis !== undefined) obj.visible = p.vis;
  if (onlyTransform) return false;
  let changed = false;
  if (s.mat) {
    if (p.col !== undefined && s.mat.color !== p.col) { s.mat.color = p.col; changed = true; }
    if (p.opa !== undefined && s.mat.opacity !== p.opa) { s.mat.opacity = p.opa; changed = true; }
    if (p.glow !== undefined && s.mat.glow !== p.glow) { s.mat.glow = p.glow; changed = true; }
    if (p.emi !== undefined && s.mat.emissive !== p.emi) { s.mat.emissive = p.emi; changed = true; }
  }
  if (s.light) {
    if (p.lint !== undefined && s.light.intensity !== p.lint) { s.light.intensity = p.lint; changed = true; }
    if (p.lcol !== undefined && s.light.color !== p.lcol) { s.light.color = p.lcol; changed = true; }
    if (p.lang !== undefined && s.light.angle !== p.lang) { s.light.angle = p.lang; changed = true; }
  }
  if (s.cam && p.fov !== undefined && s.cam.fov !== p.fov) { s.cam.fov = p.fov; changed = true; }
  return changed;
}

/* ---------- joints ---------- */
export function clampJoint(obj) {
  const s = obj.userData.s3d;
  if (!s || s.type !== 'joint') return;
  const j = s.joint;
  if (j.kind === 'fixed') { obj.rotation.set(0, 0, 0); return; }
  const r = [obj.rotation.x / DEG, obj.rotation.y / DEG, obj.rotation.z / DEG];
  const axes = ['x', 'y', 'z'];
  for (let i = 0; i < 3; i++) {
    if (j.kind === 'hinge' && axes[i] !== j.axis) { r[i] = 0; continue; }
    r[i] = Math.min(j.max[i], Math.max(j.min[i], r[i]));
  }
  obj.rotation.set(r[0] * DEG, r[1] * DEG, r[2] * DEG);
}

/* ---------- keys ---------- */
export function setKey(keys, frame, p, e) {
  frame = Math.round(frame);
  const i = keys.findIndex(k => k.f === frame);
  if (i >= 0) { keys[i].p = p; if (e) keys[i].e = e; }
  else { keys.push({ f: frame, e: e || 'smooth', p }); keys.sort((a, b) => a.f - b.f); }
}
export function removeKey(keys, frame) {
  const i = keys.findIndex(k => k.f === Math.round(frame));
  if (i >= 0) keys.splice(i, 1);
  return i >= 0;
}
export function hasKey(keys, frame) { return keys.some(k => k.f === Math.round(frame)); }

export function captureWorld(w) {
  const p = {};
  for (const k in WORLD_PROPS) p[k] = getWorldProp(w, k);
  return p;
}

/** Evaluates the whole animation at `frame`. Returns true if materials/lights/world need re-apply. */
export function evaluate(editor, frame) {
  editor.atmosphere.time = frame / editor.anim.fps * 200; // cloud drift
  const changedObjs = [];
  editor.forEachObject(obj => {
    const s = obj.userData.s3d;
    if (s.keys && s.keys.length) {
      const p = sample(s.keys, frame);
      if (applyProps(obj, p)) changedObjs.push(obj);
    }
  });
  // joints are clamped after keys (keys normally already respect limits)
  editor.forEachObject(obj => { if (obj.userData.s3d.type === 'joint') clampJoint(obj); });
  let worldChanged = false;
  const wk = editor.anim.worldKeys;
  if (wk && wk.length) {
    const p = sample(wk, frame);
    for (const k in p) if (k in WORLD_PROPS && getWorldProp(editor.world, k) !== p[k]) { setWorldProp(editor.world, k, p[k]); worldChanged = true; }
  }
  return { changedObjs, worldChanged };
}

/** all key frames (sorted, unique) */
export function allKeyFrames(editor) {
  const set = new Set();
  editor.forEachObject(o => (o.userData.s3d.keys || []).forEach(k => set.add(k.f)));
  (editor.anim.worldKeys || []).forEach(k => set.add(k.f));
  return [...set].sort((a, b) => a - b);
}
