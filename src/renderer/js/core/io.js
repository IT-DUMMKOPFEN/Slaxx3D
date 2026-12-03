/* Slaxx3D – project files (.s3d), model import (glTF/GLB, OBJ, STL) and model export (GLB/glTF for Blender, OBJ, STL).
   .s3d = gzip-compressed JSON (format "slaxx3d"), textures embedded as data-URLs, baked meshes as base64 arrays.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { isS3D, MESH_TYPES, DEG } from './objects.js';
import { readMaterial, defaultMaterial } from './materials.js';
import { evaluate } from './animation.js';
import { bakeSkinned } from './rigs.js';

/* ---------------- gzip ---------------- */
async function gzip(bytes) {
  const cs = new CompressionStream('gzip');
  const stream = new Blob([bytes]).stream().pipeThrough(cs);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
async function gunzip(bytes) {
  const ds = new DecompressionStream('gzip');
  const stream = new Blob([bytes]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function encodeProject(project) {
  return gzip(new TextEncoder().encode(JSON.stringify(project)));
}
export async function decodeProject(bytes) {
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = await gunzip(bytes);
  return JSON.parse(new TextDecoder().decode(bytes));
}

/* ---------------- import ---------------- */
function imageToDataURL(img, max = 2048) {
  if (!img) return null;
  const w = img.width || img.videoWidth, h = img.height || img.videoHeight;
  if (!w || !h) return null;
  const sc = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc));
  const ctx = c.getContext('2d');
  try {
    if (img.data && !(img instanceof HTMLImageElement) && !(img instanceof ImageBitmap)) {
      const id = new ImageData(new Uint8ClampedArray(img.data.buffer ? img.data : img.data), w, h);
      const t = document.createElement('canvas'); t.width = w; t.height = h; t.getContext('2d').putImageData(id, 0, 0);
      ctx.drawImage(t, 0, 0, c.width, c.height);
    } else ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  } catch (e) { return null; }
}

/**
 * Converts a loaded three.js object tree into Slaxx3D serialized data (for editor.restore-like deserialization).
 */
function convertTree(root, editor, baseName) {
  root.updateMatrixWorld(true);
  const conv = (node) => {
    const d = {
      name: node.name || '', pos: node.position.toArray(),
      rot: [node.rotation.x / DEG, node.rotation.y / DEG, node.rotation.z / DEG], scl: node.scale.toArray()
    };
    if (node.isMesh && node.geometry && node.geometry.attributes.position) {
      let g = node.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      g.clearGroups();
      d.type = 'mesh';
      d.geo = editor.addGeometry(g);
      const srcMat = Array.isArray(node.material) ? node.material[0] : node.material;
      d.mat = readMaterial(srcMat);
      if (srcMat && srcMat.map && srcMat.map.image) {
        const url = imageToDataURL(srcMat.map.image);
        if (url) {
          d.mat.map = editor.addTexture((srcMat.map.name || baseName) + '', url);
          d.mat.repeat = [srcMat.map.repeat.x, srcMat.map.repeat.y];
          if (srcMat.map.offset.x || srcMat.map.offset.y) d.mat.offset = [srcMat.map.offset.x, srcMat.map.offset.y];
          if (srcMat.map.flipY === false) d.mat.flipY = false;
        }
      }
      if (!d.name) d.name = baseName;
    } else {
      d.type = 'group';
      if (!d.name) d.name = baseName;
    }
    const kids = node.children.filter(c => c.isMesh || c.isGroup || c.isObject3D && !c.isLight && !c.isCamera && !c.isBone);
    if (kids.length) d.children = kids.map(conv).filter(Boolean);
    return d;
  };
  return conv(root);
}

export async function importModel(name, bytes, editor) {
  const ext = name.split('.').pop().toLowerCase();
  const baseName = name.replace(/\.[^.]+$/, '');
  let root;
  if (ext === 'glb' || ext === 'gltf') {
    const loader = new GLTFLoader();
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const gltf = await new Promise((res, rej) => loader.parse(ext === 'gltf' ? new TextDecoder().decode(bytes) : buf, '', res, rej));
    root = gltf.scene;
  } else if (ext === 'obj') {
    root = new OBJLoader().parse(new TextDecoder().decode(bytes));
  } else if (ext === 'stl') {
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const g = new STLLoader().parse(buf);
    root = new THREE.Group();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xb8c4d6, roughness: 0.5 }));
    m.name = baseName;
    m.rotation.x = -Math.PI / 2; // STL is usually Z-up
    root.add(m);
  } else throw new Error('format');

  return finishImport(root, baseName, editor);
}

/** loads a glTF/GLB from a URL (library) – external .bin files and textures are resolved relative to it */
export async function importModelURL(url, name, editor) {
  const gltf = await new GLTFLoader().loadAsync(url);
  return finishImport(gltf.scene, name, editor);
}

function finishImport(root, baseName, editor) {
  // normalize size + put on ground
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const wrap = new THREE.Group();
  wrap.name = baseName;
  wrap.add(root);
  if (maxDim > 40 || maxDim < 0.05) root.scale.multiplyScalar(2 / maxDim);
  root.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(root);
  const c = b2.getCenter(new THREE.Vector3());
  root.position.x -= c.x; root.position.z -= c.z; root.position.y -= b2.min.y;
  const data = convertTree(wrap, editor, baseName);
  // collapse chains of single-child groups (keeps the combined transform) → simple objects in the scene tree
  const mat = (x) => new THREE.Matrix4().compose(new THREE.Vector3().fromArray(x.pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(x.rot[0] * DEG, x.rot[1] * DEG, x.rot[2] * DEG)), new THREE.Vector3().fromArray(x.scl));
  let d = data;
  while (d.type === 'group' && d.children && d.children.length === 1) {
    const ch = d.children[0];
    const m = mat(d).multiply(mat(ch));
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    m.decompose(p, q, sc);
    const e = new THREE.Euler().setFromQuaternion(q);
    d = Object.assign({}, ch, { name: d.name || ch.name, pos: p.toArray(), rot: [e.x / DEG, e.y / DEG, e.z / DEG], scl: sc.toArray() });
  }
  const strip = (x) => { (x.children || []).forEach(strip); if (x.children && !x.children.length) delete x.children; };
  strip(d);
  return d;
}

/* ---------------- export ---------------- */

/** builds a clean three.js scene (no editor helpers) mirroring the editor objects. map: s3d object → export node */
function buildExportScene(editor, { lights = true, cameras = true, bake = false } = {}) {
  const scene = new THREE.Scene();
  scene.name = 'Slaxx3D';
  const map = new Map(), skins = [];
  const conv = (o) => {
    const s = o.userData.s3d;
    let n;
    if (MESH_TYPES.has(s.type)) {
      const m = o.material.clone();
      if (o.material.map) { m.map = o.material.map; }
      if (o.isSkinnedMesh && bake) n = new THREE.Mesh(bakeSkinned(o), m);
      else if (o.isSkinnedMesh) { n = new THREE.SkinnedMesh(o.geometry, m); skins.push([o, n]); }
      else n = new THREE.Mesh(o.geometry, m);
    } else if (s.type === 'camera' && cameras) {
      n = new THREE.PerspectiveCamera(o.fov, 16 / 9, o.near, o.far);
    } else if (lights && (s.type === 'sun' || s.type === 'point' || s.type === 'spot')) {
      n = s.type === 'sun' ? new THREE.DirectionalLight(o.color, o.intensity)
        : s.type === 'point' ? new THREE.PointLight(o.color, o.intensity, o.distance, o.decay)
          : new THREE.SpotLight(o.color, o.intensity, o.distance, o.angle, o.penumbra, o.decay);
      if (n.target) { const t = new THREE.Object3D(); t.position.set(0, 0, -1); n.add(t); n.target = t; }
    } else n = new THREE.Object3D();
    n.name = o.name || s.type;
    n.position.copy(o.position); n.quaternion.copy(o.quaternion); n.scale.copy(o.scale);
    n.visible = o.visible;
    n.userData = { slaxx3dType: s.type };
    map.set(o, n);
    for (const c of o.children) if (isS3D(c)) n.add(conv(c));
    return n;
  };
  for (const c of editor.root.children) if (isS3D(c)) scene.add(conv(c));
  // skinned meshes: same skeleton, made of the exported joint nodes (Blender gets an armature)
  for (const [o, n] of skins) {
    const bones = o.skeleton.bones.map(b => map.get(b) || new THREE.Bone());
    n.bind(new THREE.Skeleton(bones, o.skeleton.boneInverses.map(m => m.clone())), o.bindMatrix.clone());
  }
  // ensure unique names (Blender + animation binding)
  const used = new Set();
  scene.traverse(n => { if (n === scene) return; let nm = n.name || 'Object', i = 1; while (used.has(nm)) nm = `${n.name}.${String(i++).padStart(3, '0')}`; n.name = nm; used.add(nm); });
  return { scene, map };
}

function bakeAnimation(editor, map) {
  const a = editor.anim, fps = a.fps;
  const animated = editor.objects().filter(o => o.userData.s3d.keys && o.userData.s3d.keys.length > 1 || o.userData.s3d.look);
  if (!animated.length) return [];
  const frames = [];
  for (let f = a.start; f <= a.end; f++) frames.push(f);
  const tracks = new Map(animated.map(o => [o, { p: [], q: [], s: [] }]));
  const saved = a.frame;
  for (const f of frames) {
    evaluate(editor, f);
    editor.applyLookAt();
    for (const o of animated) {
      const t = tracks.get(o);
      t.p.push(...o.position.toArray()); t.q.push(...o.quaternion.toArray()); t.s.push(...o.scale.toArray());
    }
  }
  editor.setFrame(saved, { force: true });
  const times = frames.map(f => (f - a.start) / fps);
  const out = [];
  for (const [o, t] of tracks) {
    const n = map.get(o);
    if (!n) continue;
    out.push(new THREE.VectorKeyframeTrack(n.name + '.position', times, t.p));
    out.push(new THREE.QuaternionKeyframeTrack(n.name + '.quaternion', times, t.q));
    out.push(new THREE.VectorKeyframeTrack(n.name + '.scale', times, t.s));
  }
  return [new THREE.AnimationClip('Slaxx3D', (a.end - a.start) / fps, out)];
}

export async function exportGLTF(editor, { binary = true, animation = true } = {}) {
  const { scene, map } = buildExportScene(editor);
  const clips = animation ? bakeAnimation(editor, map) : [];
  const res = await new GLTFExporter().parseAsync(scene, { binary, animations: clips, onlyVisible: false, maxTextureSize: 4096 });
  if (binary) return new Uint8Array(res);
  return new TextEncoder().encode(JSON.stringify(res, null, 1));
}

export function exportOBJ(editor) {
  const { scene } = buildExportScene(editor, { lights: false, cameras: false, bake: true });
  return new TextEncoder().encode('# Slaxx3D – Done by IT-DUMMKOPFEN\n' + new OBJExporter().parse(scene));
}

export function exportSTL(editor) {
  const { scene } = buildExportScene(editor, { lights: false, cameras: false, bake: true });
  // STL is Z-up by convention (3D printing)
  scene.rotation.x = Math.PI / 2;
  scene.updateMatrixWorld(true);
  const dv = new STLExporter().parse(scene, { binary: true });
  return new Uint8Array(dv.buffer);
}

export { defaultMaterial };
