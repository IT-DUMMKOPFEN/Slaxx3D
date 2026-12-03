/* Slaxx3D – skin weight storage (compact base64) shared by objects.js and rigs.js.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';

function toB64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
function fromB64(b) { const s = atob(b); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }

/** 4 bone indices + 4 weights per vertex → base64 (indices and weights as bytes) */
export function packWeights(idx, wt) {
  const n = idx.length, u = new Uint8Array(n * 2);
  for (let i = 0; i < n; i++) { u[i] = idx[i]; u[n + i] = Math.round(wt[i] * 255); }
  return toB64(u);
}
export function unpackWeights(b64) {
  const u = fromB64(b64), n = u.length / 2;
  const idx = new Uint16Array(n), wt = new Float32Array(n);
  for (let v = 0; v < n; v += 4) {
    let s = 0;
    for (let k = 0; k < 4; k++) { idx[v + k] = u[v + k]; wt[v + k] = u[n + v + k] / 255; s += wt[v + k]; }
    for (let k = 0; k < 4; k++) wt[v + k] = s ? wt[v + k] / s : (k === 0 ? 1 : 0);
  }
  return { idx, wt };
}
/** puts the stored skin weights on the geometry; false if they don't fit (geometry changed) */
export function attachSkinAttributes(obj) {
  const s = obj.userData.s3d, g = obj.geometry;
  if (!s.skin || !s.skin.data) return false;
  const { idx, wt } = unpackWeights(s.skin.data);
  if (idx.length !== g.attributes.position.count * 4) return false;
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
  return true;
}
