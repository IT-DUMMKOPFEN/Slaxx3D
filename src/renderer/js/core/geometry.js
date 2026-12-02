/* Slaxx3D – primitive geometry builders + parameter definitions.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';

const fonts = {};
export async function loadFonts() {
  const loader = new FontLoader();
  const load = (url) => new Promise((res, rej) => loader.load(url, res, undefined, rej));
  const [regular, bold] = await Promise.all([
    load('assets/fonts/droid_sans_regular.typeface.json'),
    load('assets/fonts/droid_sans_bold.typeface.json')
  ]);
  fonts.regular = regular; fonts.bold = bold;
}

/* parameter definitions: k = key, l = i18n label key, d = default, min/max/step, int, type */
export const PRIM = {
  box: { icon: 'box', params: [
    { k: 'w', l: 'p.width', d: 1, min: 0.01, max: 1000, step: 0.1 },
    { k: 'h', l: 'p.height', d: 1, min: 0.01, max: 1000, step: 0.1 },
    { k: 'd', l: 'p.depth', d: 1, min: 0.01, max: 1000, step: 0.1 },
    { k: 'round', l: 'p.round', d: 0, min: 0, max: 100, step: 0.01 }
  ] },
  sphere: { icon: 'sphere', params: [
    { k: 'r', l: 'p.radius', d: 0.6, min: 0.01, max: 1000, step: 0.1 },
    { k: 'seg', l: 'p.segments', d: 48, min: 3, max: 256, step: 1, int: true, pro: true },
    { k: 'rings', l: 'p.rings', d: 32, min: 2, max: 256, step: 1, int: true, pro: true }
  ] },
  cylinder: { icon: 'cylinder', params: [
    { k: 'rt', l: 'p.radiusTop', d: 0.5, min: 0, max: 1000, step: 0.1 },
    { k: 'rb', l: 'p.radiusBottom', d: 0.5, min: 0, max: 1000, step: 0.1 },
    { k: 'h', l: 'p.height', d: 1.2, min: 0.01, max: 1000, step: 0.1 },
    { k: 'seg', l: 'p.segments', d: 48, min: 3, max: 256, step: 1, int: true, pro: true }
  ] },
  cone: { icon: 'cone', params: [
    { k: 'r', l: 'p.radius', d: 0.6, min: 0.01, max: 1000, step: 0.1 },
    { k: 'h', l: 'p.height', d: 1.2, min: 0.01, max: 1000, step: 0.1 },
    { k: 'seg', l: 'p.segments', d: 48, min: 3, max: 256, step: 1, int: true, pro: true }
  ] },
  pyramid: { icon: 'pyramid', params: [
    { k: 'r', l: 'p.size', d: 1, min: 0.01, max: 1000, step: 0.1 },
    { k: 'h', l: 'p.height', d: 1, min: 0.01, max: 1000, step: 0.1 }
  ] },
  torus: { icon: 'torus', params: [
    { k: 'r', l: 'p.radius', d: 0.6, min: 0.01, max: 1000, step: 0.1 },
    { k: 't', l: 'p.tube', d: 0.2, min: 0.001, max: 1000, step: 0.05 },
    { k: 'arc', l: 'p.arc', d: 360, min: 1, max: 360, step: 1 },
    { k: 'seg', l: 'p.segments', d: 96, min: 3, max: 512, step: 1, int: true, pro: true }
  ] },
  knot: { icon: 'knot', params: [
    { k: 'r', l: 'p.radius', d: 0.5, min: 0.01, max: 1000, step: 0.1 },
    { k: 't', l: 'p.tube', d: 0.15, min: 0.001, max: 1000, step: 0.05 },
    { k: 'p', l: 'p.p', d: 2, min: 1, max: 20, step: 1, int: true },
    { k: 'q', l: 'p.q', d: 3, min: 1, max: 20, step: 1, int: true }
  ] },
  capsule: { icon: 'capsule', params: [
    { k: 'r', l: 'p.radius', d: 0.35, min: 0.01, max: 1000, step: 0.05 },
    { k: 'len', l: 'p.length', d: 0.8, min: 0, max: 1000, step: 0.1 }
  ] },
  plane: { icon: 'plane', params: [
    { k: 'w', l: 'p.width', d: 2, min: 0.01, max: 10000, step: 0.5 },
    { k: 'd', l: 'p.depth', d: 2, min: 0.01, max: 10000, step: 0.5 }
  ] },
  disc: { icon: 'disc', params: [
    { k: 'ri', l: 'p.radiusInner', d: 0, min: 0, max: 1000, step: 0.1 },
    { k: 'ro', l: 'p.radiusOuter', d: 0.8, min: 0.01, max: 1000, step: 0.1 },
    { k: 'seg', l: 'p.segments', d: 64, min: 3, max: 256, step: 1, int: true, pro: true }
  ] },
  ico: { icon: 'ico', params: [
    { k: 'r', l: 'p.radius', d: 0.6, min: 0.01, max: 1000, step: 0.1 },
    { k: 'detail', l: 'p.detail', d: 0, min: 0, max: 5, step: 1, int: true }
  ] },
  tube: { icon: 'tube', params: [
    { k: 'ro', l: 'p.radiusOuter', d: 0.5, min: 0.02, max: 1000, step: 0.05 },
    { k: 'ri', l: 'p.radiusInner', d: 0.4, min: 0.01, max: 1000, step: 0.05 },
    { k: 'h', l: 'p.height', d: 1.2, min: 0.01, max: 1000, step: 0.1 },
    { k: 'seg', l: 'p.segments', d: 64, min: 3, max: 256, step: 1, int: true, pro: true }
  ] },
  stairs: { icon: 'stairs', params: [
    { k: 'n', l: 'p.steps', d: 6, min: 1, max: 100, step: 1, int: true },
    { k: 'w', l: 'p.width', d: 1.2, min: 0.05, max: 100, step: 0.1 },
    { k: 'sh', l: 'p.stepHeight', d: 0.2, min: 0.01, max: 10, step: 0.05 },
    { k: 'sd', l: 'p.stepDepth', d: 0.3, min: 0.01, max: 10, step: 0.05 }
  ] },
  text: { icon: 'text', params: [
    { k: 'text', l: 'p.text', d: 'Slaxx3D', type: 'text' },
    { k: 'size', l: 'p.size', d: 0.6, min: 0.01, max: 100, step: 0.05 },
    { k: 'depth', l: 'p.depth', d: 0.15, min: 0, max: 100, step: 0.05 },
    { k: 'bevel', l: 'p.bevel', d: 0.02, min: 0, max: 10, step: 0.005 },
    { k: 'bold', l: 'p.bold', d: true, type: 'bool' }
  ] }
};

export function defaultParams(type) {
  const def = PRIM[type];
  const o = {};
  if (def) def.params.forEach(p => { o[p.k] = p.d; });
  return o;
}

function tubeGeometry(ro, ri, h, seg) {
  ri = Math.min(ri, ro - 0.001);
  const shape = new THREE.Shape();
  shape.absarc(0, 0, ro, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, ri, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: seg });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -h / 2, 0);
  return g;
}

function stairsGeometry(n, w, sh, sd) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  for (let i = 0; i < n; i++) { shape.lineTo(i * sd, (i + 1) * sh); shape.lineTo((i + 1) * sd, (i + 1) * sh); }
  shape.lineTo(n * sd, 0);
  shape.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
  g.translate(-n * sd / 2, -n * sh / 2, -w / 2);
  g.rotateY(-Math.PI / 2);
  return g;
}

export function buildGeometry(type, p) {
  let g;
  switch (type) {
    case 'box':
      if (p.round > 0) {
        const r = Math.min(p.round, p.w / 2, p.h / 2, p.d / 2);
        g = new RoundedBoxGeometry(p.w, p.h, p.d, 4, r);
      } else g = new THREE.BoxGeometry(p.w, p.h, p.d);
      break;
    case 'sphere': g = new THREE.SphereGeometry(p.r, p.seg, p.rings); break;
    case 'cylinder': g = new THREE.CylinderGeometry(p.rt, p.rb, p.h, p.seg); break;
    case 'cone': g = new THREE.ConeGeometry(p.r, p.h, p.seg); break;
    case 'pyramid': g = new THREE.ConeGeometry(p.r * Math.SQRT1_2, p.h, 4, 1); g.rotateY(Math.PI / 4); g = g.toNonIndexed(); break;
    case 'torus': g = new THREE.TorusGeometry(p.r, p.t, Math.max(8, Math.round(p.seg / 4)), p.seg, THREE.MathUtils.degToRad(p.arc)); g.rotateX(Math.PI / 2); break;
    case 'knot': g = new THREE.TorusKnotGeometry(p.r, p.t, 200, 24, p.p, p.q); break;
    case 'capsule': g = new THREE.CapsuleGeometry(p.r, p.len, 12, 32); break;
    case 'plane': g = new THREE.PlaneGeometry(p.w, p.d); g.rotateX(-Math.PI / 2); break;
    case 'disc': g = p.ri > 0 ? new THREE.RingGeometry(p.ri, p.ro, p.seg) : new THREE.CircleGeometry(p.ro, p.seg); g.rotateX(-Math.PI / 2); break;
    case 'ico': g = new THREE.IcosahedronGeometry(p.r, p.detail); break;
    case 'tube': g = tubeGeometry(p.ro, p.ri, p.h, p.seg); break;
    case 'stairs': g = stairsGeometry(p.n, p.w, p.sh, p.sd); break;
    case 'text': {
      const font = p.bold ? fonts.bold : fonts.regular;
      const txt = (p.text == null || p.text === '') ? ' ' : String(p.text);
      g = new TextGeometry(txt, {
        font, size: p.size, depth: p.depth, curveSegments: 6,
        bevelEnabled: p.bevel > 0, bevelThickness: p.bevel, bevelSize: p.bevel * 0.6, bevelSegments: 3
      });
      g.computeBoundingBox();
      const bb = g.boundingBox;
      g.translate(-(bb.max.x + bb.min.x) / 2, -(bb.max.y + bb.min.y) / 2, -(bb.max.z + bb.min.z) / 2);
      break;
    }
    default: g = new THREE.BoxGeometry(1, 1, 1);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/* ---------- baked geometry <-> plain data (for save files & undo) ---------- */
function b64(arr) {
  const u8 = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(s, Type) {
  const bin = atob(s);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Type(u8.buffer);
}

export function geometryToData(g) {
  const d = { attr: {} };
  for (const name of ['position', 'normal', 'uv']) {
    const a = g.attributes[name];
    if (!a) continue;
    const arr = a.array instanceof Float32Array ? a.array : new Float32Array(a.array);
    d.attr[name] = { n: a.itemSize, b: b64(arr) };
  }
  if (g.index) {
    const idx = g.index.array;
    const big = idx instanceof Uint32Array || g.attributes.position.count > 65535;
    d.index = { t: big ? 32 : 16, b: b64(big ? new Uint32Array(idx) : new Uint16Array(idx)) };
  }
  if (g.groups && g.groups.length) d.groups = g.groups.map(x => [x.start, x.count, x.materialIndex || 0]);
  return d;
}
export function dataToGeometry(d) {
  const g = new THREE.BufferGeometry();
  for (const name in d.attr) {
    const a = d.attr[name];
    g.setAttribute(name, new THREE.BufferAttribute(unb64(a.b, Float32Array), a.n));
  }
  if (d.index) g.setIndex(new THREE.BufferAttribute(unb64(d.index.b, d.index.t === 32 ? Uint32Array : Uint16Array), 1));
  if (!g.attributes.normal) g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
