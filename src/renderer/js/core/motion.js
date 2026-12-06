/* Slaxx3D – motion paths for any object: drive along an oval, a circle, a figure eight, a rounded rectangle
   or back and forth. The object turns into the driving direction (+Z = front, like the library cars).
   "Follow" puts a second object on the same path behind the first one (e.g. a police car chasing a car).
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { setKey, captureObject } from './animation.js';

export const SHAPES = ['oval', 'figure8', 'rect', 'line'];
const TAU = Math.PI * 2;

/** point on the closed curve, u = 0..1 (one lap); returns {x, z} relative to the center */
function shapePoint(shape, P, u) {
  const a = u * TAU;
  switch (shape) {
    case 'figure8': { const s = Math.sin(a), c = Math.cos(a), d = 1 + s * s; return { x: P.rx * c / d * 1.4, z: P.rz * s * c / d * 2.2 }; }
    case 'rect': {
      // rounded rectangle, parametrised by length
      const r = Math.min(P.rx, P.rz) * 0.35, w = P.rx - r, hgt = P.rz - r;
      const L = [2 * w, Math.PI * r / 2, 2 * hgt, Math.PI * r / 2, 2 * w, Math.PI * r / 2, 2 * hgt, Math.PI * r / 2];
      const tot = L.reduce((p, q) => p + q, 0);
      let s = u * tot, i = 0;
      while (i < 7 && s > L[i]) { s -= L[i]; i++; }
      const t = s / L[i];
      switch (i) {
        case 0: return { x: -w + 2 * w * t, z: P.rz };
        case 1: return { x: w + Math.sin(t * Math.PI / 2) * r, z: hgt + Math.cos(t * Math.PI / 2) * r };
        case 2: return { x: P.rx, z: hgt - 2 * hgt * t };
        case 3: return { x: w + Math.cos(t * Math.PI / 2) * r, z: -hgt - Math.sin(t * Math.PI / 2) * r };
        case 4: return { x: w - 2 * w * t, z: -P.rz };
        case 5: return { x: -w - Math.sin(t * Math.PI / 2) * r, z: -hgt - Math.cos(t * Math.PI / 2) * r };
        case 6: return { x: -P.rx, z: -hgt + 2 * hgt * t };
        default: return { x: -w - Math.cos(t * Math.PI / 2) * r, z: hgt + Math.sin(t * Math.PI / 2) * r };
      }
    }
    case 'line': return { x: -Math.cos(a) * P.rx, z: 0 };
    default: return { x: Math.sin(a) * P.rx, z: Math.cos(a) * P.rz };      // oval / circle
  }
}

/** arc-length table, so the speed along the path stays constant */
function lengthTable(shape, P) {
  const N = 720, acc = [0];
  let prev = shapePoint(shape, P, 0);
  for (let i = 1; i <= N; i++) { const p = shapePoint(shape, P, i / N); acc.push(acc[i - 1] + Math.hypot(p.x - prev.x, p.z - prev.z)); prev = p; }
  return { acc, len: acc[N], N };
}
export function pathLength(o) { return lengthTable(o.shape, o).len; }

/** position on the path after s metres (from the start phase) */
function along(shape, P, tab, s) {
  const L = tab.len;
  s = ((s + P.phase * L) % L + L) % L;
  let lo = 0, hi = tab.N;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tab.acc[m] <= s) lo = m; else hi = m; }
  const u = (lo + (s - tab.acc[lo]) / ((tab.acc[hi] - tab.acc[lo]) || 1)) / tab.N;
  return shapePoint(shape, P, P.dir < 0 ? 1 - u : u);
}

/**
 * opts: { shape, cx, cy, cz, rx, rz, rotY (deg, turns the whole path), speed (km/h), dir (1|-1), phase (0..1),
 *         start, end (frames), face (turn into driving direction), follow: { id, gapStart, gapEnd } (seconds) }
 */
export function applyMotion(editor, obj, opts) {
  const o = Object.assign({ shape: 'oval', cx: 0, cy: obj.position.y, cz: 0, rx: 10, rz: 6, rotY: 0, speed: 50, dir: 1, phase: 0, start: editor.anim.start, end: editor.anim.end, face: true }, opts);
  let P = o, gap = () => 0, t0 = o.start;
  const lead = o.follow && o.follow.id ? editor.find(o.follow.id) : null;
  if (lead && lead.userData.s3d.motion) {
    // same path as the leader, a few seconds behind (the gap may shrink: the chaser closes in)
    P = lead.userData.s3d.motion; t0 = P.start;
    const g0 = o.follow.gapStart == null ? 1.5 : o.follow.gapStart, g1 = o.follow.gapEnd == null ? g0 : o.follow.gapEnd;
    gap = (f) => g0 + (g1 - g0) * Math.min(1, Math.max(0, (f - o.start) / Math.max(1, o.end - o.start)));
  } else if (o.follow && o.follow.id) throw new Error('lead-no-motion');
  const tab = lengthTable(P.shape, P);
  const fps = editor.anim.fps, v = P.speed / 3.6;
  const rot = new THREE.Matrix4().makeRotationY((P.rotY || 0) * Math.PI / 180);
  const at = (f) => {
    const tsec = (f - t0) / fps - gap(f);
    const p = along(P.shape, P, tab, v * tsec);
    const w = new THREE.Vector3(p.x, 0, p.z).applyMatrix4(rot);
    return new THREE.Vector3(P.cx + w.x, o.cy, P.cz + w.z);
  };
  const s = obj.userData.s3d;
  s.keys = s.keys.filter(k => k.f < o.start || k.f > o.end);
  const step = 3;
  let prevYaw = null;
  const rx = obj.rotation.x, rz = obj.rotation.z;
  for (let f = o.start; f <= o.end; f += step) {
    const ff = Math.min(f, o.end);
    const p = at(ff);
    obj.position.copy(p);
    if (o.face) {
      const a = at(ff - 1), b = at(ff + 1);
      let yaw = Math.atan2(b.x - a.x, b.z - a.z) * 180 / Math.PI;
      if (prevYaw !== null) { while (yaw - prevYaw > 180) yaw -= 360; while (yaw - prevYaw < -180) yaw += 360; }
      prevYaw = yaw;
      obj.rotation.set(rx, yaw * Math.PI / 180, rz);
    }
    setKey(s.keys, ff, captureObject(obj), 'linear');
    if (f < o.end && f + step > o.end) f = o.end - step;   // always a key on the last frame
  }
  if (!lead) s.motion = { shape: o.shape, cx: o.cx, cz: o.cz, rx: o.rx, rz: o.rz, rotY: o.rotY, speed: o.speed, dir: o.dir, phase: o.phase, start: o.start, end: o.end };
  else s.motion = { follow: lead.userData.s3d.id, gapStart: o.follow.gapStart, gapEnd: o.follow.gapEnd, start: o.start, end: o.end };
  if (o.end > editor.anim.end) editor.anim.end = o.end;
  editor.emit('keys');
  return o;
}
