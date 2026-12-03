/* Slaxx3D – camera paths: ready-made camera moves + user-saved moves.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { DEG, isS3D } from './objects.js';
import { captureObject, ease, evaluate } from './animation.js';

/* every preset: f(u, P) → { pos:Vector3, fov? }   (u = 0..1, P = params incl. center, radius, height) */
const TAU = Math.PI * 2;
export const PRESETS = {
  orbit: { icon: 'M28 6a22 10 0 1 0 .1 0M44 12l4 4-5 2', look: true, def: { turns: 1, dir: 1 },
    f: (u, P) => circ(P, P.a0 + P.dir * u * TAU * P.turns, P.height) },
  spiral: { icon: 'M8 30c8 4 32 4 40 0M10 22c8 4 28 4 36 0M12 14c8 4 24 4 32 0M14 6c8 3 20 3 28 0', look: true, def: { turns: 2, dir: 1 },
    f: (u, P) => circ(P, P.a0 + P.dir * u * TAU * P.turns, P.low + (P.high - P.low) * u) },
  pan: { icon: 'M28 18m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M28 4a14 14 0 1 1-14 14M14 18l-3-4M14 18l4-3', look: false, def: { turns: 1, dir: 1 },
    f: (u, P) => ({ pos: P.camPos.clone(), yaw: P.yaw0 + P.dir * u * 360 * P.turns }) },
  square: { icon: 'M10 8h36v20H10zM28 18m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0', look: true, def: { dir: 1 },
    f: (u, P) => {
      const c0 = [[1, 1], [-1, 1], [-1, -1], [1, -1]], c = P.dir > 0 ? c0 : c0.slice().reverse();
      const k = (u * 4) % 4, i = Math.floor(k), t = k - i;
      const a = c[i % 4], b = c[(i + 1) % 4];
      const r = P.radius * 0.8;
      const rot = new THREE.Vector2(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t).rotateAround(new THREE.Vector2(), P.a0 - Math.PI / 4);
      return { pos: new THREE.Vector3(P.center.x + rot.x * r, P.center.y + P.height, P.center.z + rot.y * r) };
    } },
  dolly: { icon: 'M6 18h34M36 12l8 6-8 6M48 10v16', look: true, def: {},
    f: (u, P) => along(P, P.radius * 2.2 + (P.radius * 0.7 - P.radius * 2.2) * u, P.height) },
  dollyOut: { icon: 'M50 18H16M20 12l-8 6 8 6M8 10v16', look: true, def: {},
    f: (u, P) => along(P, P.radius * 0.7 + (P.radius * 2.2 - P.radius * 0.7) * u, P.height) },
  crane: { icon: 'M10 30h36M28 30V8M28 8l14 6M42 14v8', look: true, def: {},
    f: (u, P) => along(P, P.radius * (1.3 - 0.3 * u), P.radius * 0.1 + (P.radius * 1.6) * u) },
  flyover: { icon: 'M4 28c10-20 38-20 48 0M28 30v-4', look: true, def: {},
    f: (u, P) => { const x = (u - 0.5) * 2; const d = new THREE.Vector3(Math.cos(P.a0), 0, Math.sin(P.a0)); return { pos: P.center.clone().add(d.multiplyScalar(x * P.radius * 2)).add(new THREE.Vector3(0, P.height + P.radius * 0.9 * (1 - x * x), 0)) }; } },
  pendulum: { icon: 'M28 6L14 26M28 6l14 20M10 28a20 20 0 0 0 36 0', look: true, def: { swing: 60 },
    f: (u, P) => circ(P, P.a0 + Math.sin(u * TAU) * P.swing * DEG, P.height) },
  figure8: { icon: 'M28 18c-6-10-18-10-18 0s12 10 18 0 18-10 18 0-12 10-18 0', look: true, def: {},
    f: (u, P) => { const a = u * TAU; const s = Math.sin(a), c = Math.cos(a), d = 1 + s * s; const x = c / d * P.radius * 1.6, z = s * c / d * P.radius * 1.6;
      const v = new THREE.Vector2(x, z).rotateAround(new THREE.Vector2(), P.a0); return { pos: new THREE.Vector3(P.center.x + v.x, P.center.y + P.height + Math.sin(a * 2) * P.radius * 0.2, P.center.z + v.y) }; } },
  vertigo: { icon: 'M6 6l20 12L6 30M50 4L30 18l20 14M28 18h2', look: true, def: {},
    f: (u, P) => {
      const d0 = P.radius * 2.2, d1 = P.radius * 0.9, d = d0 + (d1 - d0) * u;
      const H = 2 * d0 * Math.tan(P.fov0 * DEG / 2);
      return Object.assign(along(P, d, P.height * d / d0), { fov: Math.min(120, 2 * Math.atan(H / (2 * d)) / DEG) });
    } },
  rise: { icon: 'M28 30V6M20 14l8-8 8 8M14 30h28', look: true, def: {},
    f: (u, P) => along(P, P.radius * 1.4, -P.center.y + 0.15 + (P.height * 2.2) * u) }
};
export const PRESET_ORDER = ['orbit', 'spiral', 'pan', 'square', 'dolly', 'dollyOut', 'crane', 'flyover', 'pendulum', 'figure8', 'vertigo', 'rise'];

function circ(P, a, h) { return { pos: new THREE.Vector3(P.center.x + Math.cos(a) * P.radius, P.center.y + h, P.center.z + Math.sin(a) * P.radius) }; }
function along(P, dist, h) { const d = new THREE.Vector3(Math.cos(P.a0), 0, Math.sin(P.a0)); return { pos: P.center.clone().add(d.multiplyScalar(dist)).add(new THREE.Vector3(0, h, 0)) }; }

/** target object + its center and a good radius */
export function targetInfo(editor, target) {
  const box = new THREE.Box3();
  if (target) box.expandByObject(target);
  else editor.root.children.filter(isS3D).forEach(o => { const s = o.userData.s3d; if (!['camera', 'sun', 'point', 'spot', 'area', 'hemi'].includes(s.type) && !(s.type === 'plane' && o.scale.x * (s.params ? s.params.w : 1) > 8)) box.expandByObject(o); });
  if (box.isEmpty()) box.set(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 1, 1));
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const radius = Math.max(1.5, Math.hypot(size.x, size.z) * 1.4, size.y * 1.4);
  return { center, radius, height: Math.max(0.6, size.y * 0.6) };
}

/**
 * writes keyframes for the camera. opts: { preset | custom, target (object|null), start, frames, radius, height, low, high, turns, dir, smooth, swing }
 */
export function applyPath(editor, cam, opts) {
  const s = cam.userData.s3d;
  const def = opts.custom ? null : PRESETS[opts.preset];
  const start = Math.round(opts.start), end = Math.round(opts.start + opts.frames);
  // look-at target: the chosen object, or a helper target at the center
  let target = opts.target || null;
  const info = targetInfo(editor, target);
  const center = (opts.center || info.center).clone();
  let radius = opts.radius || info.radius;
  if (target && !opts.center) {
    // the target moves (e.g. a walking character) → circle around the middle of its way
    const pts = targetTrack(editor, target, start, end);
    if (pts.length) {
      const b = new THREE.Box3().setFromPoints(pts), ext = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      const spread = Math.hypot(ext.x, ext.z);
      if (spread > 0.3) { center.x = c.x; center.z = c.z; if (!opts.radius) radius = spread / 2 + Math.max(2.5, info.radius * 1.6); }
    }
  }
  if (!target && (def ? def.look : opts.custom.look)) {
    target = editor.create('group', { name: editor.uniqueName(opts.targetName || 'Kameraziel') });
    target.position.copy(center);
    editor.add(target);
  }
  cam.updateMatrixWorld(true);
  const camPos = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
  const rel = camPos.clone().sub(center);
  const P = Object.assign({}, def ? def.def : {}, {
    center, radius, height: opts.height != null ? opts.height : info.height,
    low: opts.low != null ? opts.low : -center.y + 0.2, high: opts.high != null ? opts.high : info.radius * 1.2,
    turns: opts.turns || (def && def.def.turns) || 1, dir: opts.dir || 1, swing: opts.swing || 60,
    a0: Math.atan2(rel.z, rel.x), camPos, yaw0: cam.rotation.y / DEG, fov0: s.cam.fov
  });
  const base = captureObject(cam);
  // keep the camera's normal lens when replacing an earlier move (e.g. a vertigo effect)
  const first = s.keys.find(k => k.f >= start && k.f <= end);
  if (first && first.p.fov) base.fov = first.p.fov;
  P.fov0 = base.fov || s.cam.fov;
  // remove keys inside the range
  s.keys = s.keys.filter(k => k.f < start || k.f > end);
  const steps = Math.max(12, Math.min(120, Math.round(opts.frames / 4)));
  const parentInv = cam.parent.matrixWorld.clone().invert();
  let lastYaw = null;
  for (let i = 0; i <= steps; i++) {
    const uLin = i / steps;
    const u = opts.smooth ? ease(uLin, 'smooth') : uLin;
    const f = start + (end - start) * uLin;
    let pos, yaw, fov;
    if (opts.custom) {
      const k = sampleCustom(opts.custom, u);
      const sc = radius / (opts.custom.radius || info.radius);
      pos = center.clone().add(new THREE.Vector3().fromArray(k.pos).multiplyScalar(sc));
      yaw = k.rot ? k.rot[1] : null; fov = k.fov;
    } else {
      const r = def.f(u, P);
      pos = r.pos; yaw = r.yaw; fov = r.fov;
    }
    const lp = pos.clone().applyMatrix4(parentInv);
    const p = Object.assign({}, base, { pos: lp.toArray().map(v => Math.round(v * 1e4) / 1e4) });
    if (yaw != null && !(def ? def.look : opts.custom.look)) {
      if (lastYaw != null) while (yaw - lastYaw > 180) yaw -= 360;
      lastYaw = yaw;
      p.rot = [base.rot[0], yaw, base.rot[2]];
    }
    if (fov) p.fov = fov;
    const fr = Math.round(f);
    const ex = s.keys.findIndex(k => k.f === fr);
    const key = { f: fr, e: 'linear', p };
    if (ex >= 0) s.keys[ex] = key; else s.keys.push(key);
  }
  s.keys.sort((a, b) => a.f - b.f);
  s.look = (def ? def.look : opts.custom.look) ? target.userData.s3d.id : null;
  if (end > editor.anim.end) editor.anim.end = end;
  editor.emit('keys');
  editor.emit('hierarchy');
  return target;
}

/** world positions of an (animated) object over a frame range */
function targetTrack(editor, target, start, end) {
  const has = (o) => { for (let p = o; p && p !== editor.root; p = p.parent) if (p.userData.s3d && p.userData.s3d.keys && p.userData.s3d.keys.length > 1) return true; let k = false; o.traverse(c => { if (c.userData.s3d && c.userData.s3d.keys && c.userData.s3d.keys.length > 1) k = true; }); return k; };
  if (!has(target)) return [];
  const saved = editor.anim.frame, pts = [];
  const step = Math.max(1, Math.round((end - start) / 40));
  for (let f = start; f <= end; f += step) {
    evaluate(editor, f);
    target.updateWorldMatrix(true, true);
    const bx = new THREE.Box3().setFromObject(target);
    pts.push(bx.isEmpty() ? target.getWorldPosition(new THREE.Vector3()) : bx.getCenter(new THREE.Vector3()));
  }
  evaluate(editor, saved);
  editor.forEachObject(o => o.updateMatrixWorld(true));
  return pts;
}

function sampleCustom(c, u) {
  const ks = c.keys, f = u * c.len;
  if (f <= ks[0].f) return ks[0];
  for (let i = 0; i < ks.length - 1; i++) {
    const a = ks[i], b = ks[i + 1];
    if (f >= a.f && f <= b.f) {
      const t = ease((f - a.f) / Math.max(1e-6, b.f - a.f), a.e || 'smooth');
      const lerp = (x, y) => x.map((v, j) => v + (y[j] - v) * t);
      return { pos: lerp(a.pos, b.pos), rot: a.rot && b.rot ? lerp(a.rot, b.rot) : a.rot, fov: a.fov != null && b.fov != null ? a.fov + (b.fov - a.fov) * t : a.fov };
    }
  }
  return ks[ks.length - 1];
}

/* ---------- user paths (stored locally) ---------- */
const KEY = 'slaxx3d.campaths';
export function loadUserPaths() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
export function saveUserPaths(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { /* */ } }

/** captures the active camera's keyframes as a reusable path (relative to its look target / scene center) */
export function capturePath(editor, cam, name) {
  const s = cam.userData.s3d;
  if (s.keys.length < 2) return null;
  const target = s.look ? editor.find(s.look) : null;
  const info = targetInfo(editor, target);
  const center = target ? target.getWorldPosition(new THREE.Vector3()) : info.center;
  const f0 = s.keys[0].f, len = s.keys[s.keys.length - 1].f - f0;
  const pm = cam.parent.matrixWorld;
  const keys = s.keys.map(k => {
    const wp = new THREE.Vector3().fromArray(k.p.pos).applyMatrix4(pm).sub(center);
    return { f: k.f - f0, e: k.e, pos: wp.toArray().map(v => Math.round(v * 1e4) / 1e4), rot: k.p.rot, fov: k.p.fov };
  });
  return { id: 'u' + Date.now().toString(36), name, len, look: !!target, radius: info.radius, keys, seconds: len / editor.anim.fps };
}
