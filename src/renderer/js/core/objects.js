/* Slaxx3D – scene objects: creation, editor helpers, updating, (de)serialization.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { PRIM, buildGeometry, defaultParams } from './geometry.js';
import { defaultMaterial, applyMaterial } from './materials.js';
import { attachSkinAttributes } from './skin.js';

export const LAYER_EDITOR = 1;
export const MESH_TYPES = new Set([...Object.keys(PRIM), 'mesh']);
export const LIGHT_TYPES = new Set(['sun', 'point', 'spot', 'area', 'hemi']);
export const DEG = THREE.MathUtils.DEG2RAD;

let idCounter = 0;
export function newId() { return 'o' + Date.now().toString(36) + (idCounter++).toString(36) + Math.floor(Math.random() * 1e4).toString(36); }

export function isS3D(o) { return !!(o && o.userData && o.userData.s3d); }
export function s3d(o) { return o.userData.s3d; }

/* ---------- editor-only helper visuals (layer 1, hidden in renders) ---------- */
const helperMats = {};
function hmat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!helperMats[key]) helperMats[key] = opts.line
    ? new THREE.LineBasicMaterial({ color, depthTest: true, transparent: true, opacity: 0.9 })
    : new THREE.MeshBasicMaterial({ color, transparent: true, opacity: opts.opacity || 0.95, depthTest: true });
  return helperMats[key];
}
function markEditor(o) {
  o.traverse(c => { c.userData.editorOnly = true; c.layers.set(LAYER_EDITOR); c.castShadow = false; c.receiveShadow = false; });
  o.userData.editorOnly = true;
  return o;
}
function lines(points, color) {
  const g = new THREE.BufferGeometry().setFromPoints(points);
  return new THREE.LineSegments(g, hmat(color, { line: true }));
}

function lightHelper(type, s) {
  const grp = new THREE.Group();
  const col = '#ffd24a';
  if (type === 'sun') {
    grp.add(new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), hmat(col)));
    const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1.6)];
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0), new THREE.Vector3(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0)); }
    grp.add(lines(pts, col));
  } else if (type === 'point') {
    grp.add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), hmat(col)));
    const pts = [];
    for (let i = 0; i < 6; i++) { const d = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]][i]; pts.push(new THREE.Vector3(d[0] * 0.2, d[1] * 0.2, d[2] * 0.2), new THREE.Vector3(d[0] * 0.38, d[1] * 0.38, d[2] * 0.38)); }
    grp.add(lines(pts, col));
  } else if (type === 'spot') {
    grp.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), hmat(col)));
    const a = s.light ? s.light.angle * DEG : 0.5, L = 1.2, r = Math.tan(a) * L, pts = [];
    for (let i = 0; i < 4; i++) { const t = i / 4 * Math.PI * 2; pts.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(t) * r, Math.sin(t) * r, -L)); }
    for (let i = 0; i < 24; i++) { const t1 = i / 24 * Math.PI * 2, t2 = (i + 1) / 24 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(t1) * r, Math.sin(t1) * r, -L), new THREE.Vector3(Math.cos(t2) * r, Math.sin(t2) * r, -L)); }
    grp.add(lines(pts, col));
  } else if (type === 'area') {
    const w = (s.light && s.light.width || 2) / 2, h = (s.light && s.light.height || 1) / 2;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, h * 2), hmat(col, { opacity: 0.25 }));
    plane.material.side = THREE.DoubleSide;
    grp.add(plane);
    grp.add(lines([new THREE.Vector3(-w, -h, 0), new THREE.Vector3(w, -h, 0), new THREE.Vector3(w, -h, 0), new THREE.Vector3(w, h, 0), new THREE.Vector3(w, h, 0), new THREE.Vector3(-w, h, 0), new THREE.Vector3(-w, h, 0), new THREE.Vector3(-w, -h, 0), new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -0.8)], col));
  } else if (type === 'hemi') {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), hmat('#7fc4ff'));
    m.material.side = THREE.DoubleSide;
    grp.add(m);
    const m2 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), hmat('#6b5a3a'));
    grp.add(m2);
  }
  return markEditor(grp);
}

function cameraHelper() {
  const grp = new THREE.Group();
  const c = '#cdd9ea', w = 0.3, h = 0.18, d = 0.45;
  grp.add(lines([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(-w, -h, -d), new THREE.Vector3(0, 0, 0), new THREE.Vector3(w, -h, -d),
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(w, h, -d), new THREE.Vector3(0, 0, 0), new THREE.Vector3(-w, h, -d),
    new THREE.Vector3(-w, -h, -d), new THREE.Vector3(w, -h, -d), new THREE.Vector3(w, -h, -d), new THREE.Vector3(w, h, -d),
    new THREE.Vector3(w, h, -d), new THREE.Vector3(-w, h, -d), new THREE.Vector3(-w, h, -d), new THREE.Vector3(-w, -h, -d),
    new THREE.Vector3(-w * 0.5, h * 1.15, -d), new THREE.Vector3(0, h * 1.6, -d), new THREE.Vector3(0, h * 1.6, -d), new THREE.Vector3(w * 0.5, h * 1.15, -d)
  ], c));
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.2), hmat('#8fa6c9'));
  body.position.z = 0.1;
  grp.add(body);
  return markEditor(grp);
}

/* bones of a skeleton: x-ray shapes from the joint to the bone end, always visible through the model */
const boneMats = {};
function boneMat(color, wire) {
  const k = color + (wire ? 'w' : '');
  if (!boneMats[k]) boneMats[k] = wire
    ? new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95, depthTest: false })
    : new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthTest: false, depthWrite: false });
  return boneMats[k];
}
function boneHelper(j) {
  const grp = new THREE.Group();
  const tip = new THREE.Vector3().fromArray(j.tip);
  const len = Math.max(0.005, tip.length());
  const col = /_l$/.test(j.bone || '') ? '#4fa3ff' : /_r$/.test(j.bone || '') ? '#ff6b7a' : '#ffb347';
  const w = Math.max(0.006, Math.min(0.045, len * 0.13));
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(w, len * 0.18, 0), new THREE.Vector3(0, len * 0.18, w), new THREE.Vector3(-w, len * 0.18, 0), new THREE.Vector3(0, len * 0.18, -w), new THREE.Vector3(0, len, 0)];
  const idx = [0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4, 5, 1, 2, 5, 2, 3, 5, 3, 4, 5, 4, 1];
  const g = new THREE.BufferGeometry().setFromPoints(pts); g.setIndex(idx);
  const m = new THREE.Mesh(g, boneMat(col)); m.renderOrder = 998; m.userData.isBone = true;
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), boneMat(col, true)); e.renderOrder = 999; e.userData.isBone = true;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(w * 0.75, 12, 8), boneMat(col)); ball.renderOrder = 998; ball.userData.isBone = true;
  const bone = new THREE.Group(); bone.add(m, e);
  bone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().normalize());
  grp.add(bone, ball);
  markEditor(grp);
  grp.traverse(c => { c.userData.isBone = true; });
  return grp;
}

function jointHelper(j) {
  if (j.tip) return boneHelper(j);
  const grp = new THREE.Group();
  const col = j.kind === 'fixed' ? '#9db2d6' : '#ff9f3a';
  grp.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), hmat(col)));
  if (j.kind === 'hinge') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 40), hmat(col));
    const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 8), hmat(col));
    if (j.axis === 'x') { ring.rotation.y = Math.PI / 2; ax.rotation.z = Math.PI / 2; }
    else if (j.axis === 'y') { ring.rotation.x = Math.PI / 2; }
    else { ax.rotation.x = Math.PI / 2; }
    grp.add(ring, ax);
  } else if (j.kind === 'ball') {
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.008, 6, 40), hmat(col));
      if (i === 1) ring.rotation.x = Math.PI / 2; if (i === 2) ring.rotation.y = Math.PI / 2;
      grp.add(ring);
    }
  }
  return markEditor(grp);
}

function replaceHelper(obj, helper) {
  const old = obj.children.find(c => c.userData.isHelper);
  if (old) { obj.remove(old); old.traverse(c => { if (c.geometry) c.geometry.dispose(); }); }
  if (helper) { helper.userData.isHelper = true; obj.add(helper); }
}

/* ---------- creation ---------- */
const TYPE_NAMES = {
  box: 'n.box', sphere: 'n.sphere', cylinder: 'n.cylinder', cone: 'n.cone', pyramid: 'n.pyramid', torus: 'n.torus', knot: 'n.knot',
  capsule: 'n.capsule', rock: 'n.rock', plane: 'n.plane', disc: 'n.disc', ico: 'n.ico', tube: 'n.tube', stairs: 'n.stairs', text: 'n.text', mesh: 'n.mesh',
  group: 'n.group', joint: 'n.joint', sun: 'n.sun', point: 'n.point', spot: 'n.spot', area: 'n.area', hemi: 'n.hemi', camera: 'n.camera'
};
export function typeNameKey(type) { return TYPE_NAMES[type] || 'n.object'; }

export function defaultLight(type) {
  switch (type) {
    case 'sun': return { color: '#fff4e0', intensity: 3, shadow: true, shadowSize: 12, soft: 1 };
    case 'point': return { color: '#ffffff', intensity: 25, range: 0, shadow: true, soft: 1 };
    case 'spot': return { color: '#ffffff', intensity: 60, range: 0, angle: 30, penumbra: 0.3, shadow: true, soft: 1 };
    case 'area': return { color: '#ffffff', intensity: 6, width: 2, height: 1 };
    case 'hemi': return { color: '#cfe3ff', ground: '#4a3d2a', intensity: 1 };
  }
  return {};
}

/**
 * Creates a Slaxx3D object. data = serialized/partial s3d data.
 * assets = editor assets (for textures and baked geometries)
 */
export function createObject(type, data = {}, assets) {
  const s = {
    id: data.id || newId(), type,
    keys: data.keys ? JSON.parse(JSON.stringify(data.keys)) : [],
    look: data.look || null, locked: !!data.locked
  };
  if (data.motion) s.motion = JSON.parse(JSON.stringify(data.motion));
  let obj;
  if (MESH_TYPES.has(type)) {
    if (type === 'mesh') s.geo = data.geo;
    else s.params = Object.assign(defaultParams(type), data.params || {});
    s.mat = Object.assign(defaultMaterial(), data.mat || {});
    s.cast = data.cast !== false; s.recv = data.recv !== false;
    let geo = type === 'mesh'
      ? (assets.geometries[s.geo] ? assets.geometries[s.geo].geometry : new THREE.BoxGeometry(1, 1, 1))
      : buildGeometry(type, s.params);
    if (data.skin) {
      // bound to a skeleton: own geometry copy with skin weights, bones are attached later (rigs.bindSkins)
      s.skin = JSON.parse(JSON.stringify(data.skin));
      if (type === 'mesh') geo = geo.clone();
      obj = new THREE.SkinnedMesh(geo);
      obj.frustumCulled = false;
    } else obj = new THREE.Mesh(geo);
  } else if (LIGHT_TYPES.has(type)) {
    s.light = Object.assign(defaultLight(type), data.light || {});
    if (type === 'sun') obj = new THREE.DirectionalLight();
    else if (type === 'point') obj = new THREE.PointLight();
    else if (type === 'spot') obj = new THREE.SpotLight();
    else if (type === 'area') obj = new THREE.RectAreaLight();
    else obj = new THREE.HemisphereLight();
    if (obj.target) {
      const t = new THREE.Object3D();
      t.position.set(0, 0, -1);
      t.userData.isTarget = true;
      obj.add(t);
      obj.target = t;
    }
  } else if (type === 'camera') {
    s.cam = Object.assign({ fov: 45, near: 0.05, far: 2000, dof: 0, focus: 5 }, data.cam || {});
    obj = new THREE.PerspectiveCamera(s.cam.fov, 16 / 9, s.cam.near, s.cam.far);
  } else if (type === 'joint') {
    s.joint = Object.assign({ kind: 'hinge', axis: 'x', min: [-180, -180, -180], max: [180, 180, 180] }, data.joint || {});
    obj = new THREE.Group();
  } else {
    obj = new THREE.Group();
    if (data.rig) s.rig = Object.assign({}, data.rig);
  }
  obj.userData.s3d = s;
  if (obj.isSkinnedMesh) attachSkinAttributes(obj);
  obj.name = data.name || '';
  if (data.pos) obj.position.fromArray(data.pos);
  if (data.rot) obj.rotation.set(data.rot[0] * DEG, data.rot[1] * DEG, data.rot[2] * DEG);
  if (data.scl) obj.scale.fromArray(data.scl);
  obj.visible = data.vis !== false;
  updateObject(obj, assets);
  return obj;
}

/** Re-applies the s3d data (material, light, camera, joint helper, ...) to the three.js object */
export function updateObject(obj, assets, opts = {}) {
  const s = obj.userData.s3d;
  if (MESH_TYPES.has(s.type)) {
    if (opts.geometry && s.type !== 'mesh') {
      const g = buildGeometry(s.type, s.params);
      obj.geometry.dispose();
      obj.geometry = g;
      if (s.skin) attachSkinAttributes(obj);
    }
    applyMaterial(obj, s.mat, assets);
    obj.castShadow = s.cast;
    obj.receiveShadow = s.recv;
  } else if (LIGHT_TYPES.has(s.type)) {
    const L = s.light;
    obj.color.set(L.color);
    obj.intensity = L.intensity;
    if (s.type === 'hemi') obj.groundColor.set(L.ground);
    if (s.type === 'point' || s.type === 'spot') { obj.distance = L.range || 0; obj.decay = 2; }
    if (s.type === 'spot') { obj.angle = Math.min(89, Math.max(1, L.angle)) * DEG; obj.penumbra = L.penumbra; }
    if (s.type === 'area') { obj.width = L.width; obj.height = L.height; }
    if (obj.shadow) {
      obj.castShadow = !!L.shadow;
      obj.shadow.mapSize.set(2048, 2048);
      obj.shadow.bias = -0.0004;
      obj.shadow.normalBias = 0.02;
      obj.shadow.radius = 1 + (L.soft || 0) * 3;
      if (s.type === 'point' || s.type === 'spot') {
        // small near plane: objects close to the lamp (e.g. a tabletop under a candle) must still cast shadows
        obj.shadow.camera.near = 0.02;
        obj.shadow.camera.far = 200;
        obj.shadow.camera.updateProjectionMatrix();
        obj.shadow.bias = -0.002;
        obj.shadow.normalBias = 0.01;
        obj.shadow.mapSize.set(1024, 1024);
      }
      if (s.type === 'sun') {
        const z = L.shadowSize || 12, c = obj.shadow.camera;
        c.left = -z; c.right = z; c.top = z; c.bottom = -z; c.near = 0.1; c.far = Math.max(400, z * 8);
        c.updateProjectionMatrix();
        obj.shadow.needsUpdate = true;
      }
    }
    replaceHelper(obj, lightHelper(s.type, s));
  } else if (s.type === 'camera') {
    obj.fov = s.cam.fov; obj.near = s.cam.near; obj.far = s.cam.far;
    obj.updateProjectionMatrix();
    replaceHelper(obj, cameraHelper());
  } else if (s.type === 'joint') {
    replaceHelper(obj, jointHelper(s.joint));
  }
}

/* ---------- (de)serialization ---------- */
const R = (v) => Math.round(v * 1e5) / 1e5;
export function serializeObject(obj) {
  const s = obj.userData.s3d;
  const d = {
    id: s.id, type: s.type, name: obj.name,
    pos: obj.position.toArray().map(R),
    rot: [obj.rotation.x / DEG, obj.rotation.y / DEG, obj.rotation.z / DEG].map(R),
    scl: obj.scale.toArray().map(R)
  };
  if (!obj.visible) d.vis = false;
  if (s.locked) d.locked = true;
  if (s.look) d.look = s.look;
  if (s.motion) d.motion = s.motion;
  if (s.params) d.params = Object.assign({}, s.params);
  if (s.geo) d.geo = s.geo;
  if (s.mat) d.mat = JSON.parse(JSON.stringify(s.mat));
  if (s.cast === false) d.cast = false;
  if (s.recv === false) d.recv = false;
  if (s.light) d.light = Object.assign({}, s.light);
  if (s.cam) d.cam = Object.assign({}, s.cam);
  if (s.joint) d.joint = JSON.parse(JSON.stringify(s.joint));
  if (s.rig) d.rig = Object.assign({}, s.rig);
  if (s.skin) d.skin = JSON.parse(JSON.stringify(s.skin));
  if (s.keys && s.keys.length) d.keys = JSON.parse(JSON.stringify(s.keys));
  const kids = obj.children.filter(isS3D);
  if (kids.length) d.children = kids.map(serializeObject);
  return d;
}

export function deserializeObject(d, assets) {
  const obj = createObject(d.type, d, assets);
  if (d.children) d.children.forEach(c => obj.add(deserializeObject(c, assets)));
  return obj;
}

export function disposeObject(obj) {
  obj.traverse(c => {
    if (c.userData.editorOnly) return;
    if (c.isMesh) {
      const s = c.userData.s3d;
      if (!(s && s.type === 'mesh') || c.isSkinnedMesh) c.geometry && c.geometry.dispose();
      if (c.material && c.material.map) c.material.map.dispose();
      if (c.material) c.material.dispose();
    }
    if (c.isLight && c.shadow && c.shadow.map) c.shadow.map.dispose();
  });
}
