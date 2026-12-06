/* Slaxx3D – editor model: scene, selection, assets, undo/redo, hierarchy operations.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { createObject, serializeObject, deserializeObject, updateObject, disposeObject, isS3D, newId, MESH_TYPES, LIGHT_TYPES, DEG } from './objects.js';
import { geometryToData, dataToGeometry } from './geometry.js';
import { Atmosphere, defaultWorld } from './atmosphere.js';
import { evaluate, captureObject, setKey, removeKey, captureWorld, clampJoint } from './animation.js';
import { forgetImage } from './materials.js';
import { subsetFont, ensureFont } from './fonts.js';
import { bindSkins, refreshRigs } from './rigs.js';

export const FORMAT = 'slaxx3d';
export const FORMAT_VERSION = 1;

export function defaultAnim() {
  return { fps: 25, start: 0, end: 125, frame: 0, loop: true, autokey: true, worldKeys: [] };
}
export function defaultRender() {
  return { camera: null, png: { w: 1920, h: 1080, transparent: false }, video: { w: 1920, h: 1080, fps: 25, quality: 'high' }, engine: 'realtime', samples: 64, bounces: 5 };
}

export class Editor extends EventTarget {
  constructor() {
    super();
    this.scene = new THREE.Scene();
    this.root = new THREE.Group();
    this.root.name = '__root';
    this.scene.add(this.root);
    this.atmosphere = new Atmosphere(this.scene);
    this.assets = { textures: {}, geometries: {}, fonts: {} };
    this.world = defaultWorld();
    this.anim = defaultAnim();
    this.render = defaultRender();
    this.selection = [];
    this.undoStack = [];
    this.redoStack = [];
    this.dirty = false;
    this.filePath = null;
    this.fileName = null;
    this._lastSnap = null;
    this._muted = 0;
    this.atmosphere.apply(this.world, []);
  }

  /* ---------- events ---------- */
  emit(type, detail) { if (!this._muted) this.dispatchEvent(new CustomEvent(type, { detail })); }
  on(type, cb) { this.addEventListener(type, (e) => cb(e.detail)); }

  /* ---------- traversal ---------- */
  forEachObject(cb) {
    const walk = (o) => { for (const c of o.children) if (isS3D(c)) { cb(c); walk(c); } };
    walk(this.root);
  }
  objects() { const a = []; this.forEachObject(o => a.push(o)); return a; }
  find(id) { let r = null; this.forEachObject(o => { if (o.userData.s3d.id === id) r = o; }); return r; }
  parentOf(o) { return o.parent && o.parent !== this.root && isS3D(o.parent) ? o.parent : null; }
  isAncestor(a, b) { let p = b.parent; while (p) { if (p === a) return true; p = p.parent; } return false; }
  cameras() { return this.objects().filter(o => o.userData.s3d.type === 'camera'); }
  activeCamera(frame = this.anim.frame) {
    // camera cuts: from frame f on, camera id is the one that films
    const cuts = this.render.cuts;
    if (cuts && cuts.length) {
      let best = null;
      for (const k of cuts) if (k.f <= frame && (!best || k.f >= best.f)) best = k;
      const cc = best && this.find(best.id);
      if (cc && cc.userData.s3d.type === 'camera') return cc;
    }
    let c = this.render.camera ? this.find(this.render.camera) : null;
    if (!c || c.userData.s3d.type !== 'camera') c = this.cameras()[0] || null;
    return c;
  }
  /** camera cut: from frame f on, film with camera cam (null removes the cut at f) */
  setCut(f, cam) {
    const cuts = (this.render.cuts || []).filter(k => k.f !== f && this.find(k.id));
    if (cam) cuts.push({ f, id: cam.userData.s3d.id });
    cuts.sort((a, b) => a.f - b.f);
    this.render.cuts = cuts;
    if (cam && !this.render.camera) this.render.camera = cam.userData.s3d.id;
    this.emit('keys');
  }
  sunLights() { return this.objects().filter(o => o.userData.s3d.type === 'sun'); }

  /* ---------- assets ---------- */
  addTexture(name, url) {
    for (const id in this.assets.textures) if (this.assets.textures[id].url === url) return id;
    const id = 't' + newId();
    this.assets.textures[id] = { name, url };
    return id;
  }
  /** font asset: { family, style, path } – returns id */
  addFont(meta) {
    for (const id in this.assets.fonts) {
      const f = this.assets.fonts[id];
      if ((meta.path && f.path === meta.path) || (!meta.path && f.family === meta.family && f.style === meta.style)) return id;
    }
    const id = 'f' + newId();
    this.assets.fonts[id] = { family: meta.family, style: meta.style || 'Regular', path: meta.path || null, bytes: meta.bytes || null };
    return id;
  }
  /** loads all font assets and rebuilds texts that use them */
  async loadFonts() {
    const ids = Object.keys(this.assets.fonts);
    const res = await Promise.all(ids.map(id => ensureFont(id, this.assets.fonts[id])));
    if (res.some(Boolean)) this.rebuildTexts();
  }
  rebuildTexts(fontId) {
    this.forEachObject(o => {
      const s = o.userData.s3d;
      if (s.type === 'text' && (!fontId || s.params.font === fontId)) updateObject(o, this.assets, { geometry: true });
    });
    bindSkins(this);
    this.emit('hierarchy');
  }
  addGeometry(geometry) {
    const id = 'g' + newId();
    this.assets.geometries[id] = { geometry, data: null };
    return id;
  }

  /* ---------- object management ---------- */
  create(type, data = {}) { return createObject(type, data, this.assets); }

  uniqueName(base) {
    const names = new Set(this.objects().map(o => o.name));
    if (!names.has(base)) return base;
    for (let i = 2; ; i++) if (!names.has(`${base} ${i}`)) return `${base} ${i}`;
  }

  add(obj, parent = null) {
    (parent || this.root).add(obj);
    this.emit('hierarchy');
    return obj;
  }

  remove(objs) {
    objs = objs.filter(o => o && o.parent);
    // keep only top-most
    objs = objs.filter(o => !objs.some(p => p !== o && this.isAncestor(p, o)));
    for (const o of objs) { o.parent.remove(o); disposeObject(o); }
    bindSkins(this);
    if (this.render.camera && !this.find(this.render.camera)) this.render.camera = null;
    this.selection = this.selection.filter(o => this.find(o.userData.s3d.id));
    this.emit('hierarchy');
    this.emit('select');
  }

  /** reparent keeping world transform */
  setParent(obj, parent, index = -1) {
    parent = parent || this.root;
    if (obj === parent || this.isAncestor(obj, parent)) return false;
    parent.attach(obj);
    if (index >= 0) {
      const kids = parent.children;
      kids.splice(kids.indexOf(obj), 1);
      const s3dKids = kids.filter(isS3D);
      const ref = s3dKids[index];
      kids.splice(ref ? kids.indexOf(ref) : kids.length, 0, obj);
    }
    this.emit('hierarchy');
    return true;
  }

  duplicate(objs) {
    const out = [];
    for (const o of objs) {
      const d = serializeObject(o);
      const remap = (x) => { x.id = newId(); if (x.children) x.children.forEach(remap); };
      remap(d);
      d.name = this.uniqueName(o.name);
      const c = deserializeObject(d, this.assets);
      c.position.x += 0.5; c.position.z += 0.5;
      (o.parent || this.root).add(c);
      out.push(c);
    }
    bindSkins(this); refreshRigs(this);
    this.emit('hierarchy');
    return out;
  }

  group(objs, name) {
    if (!objs.length) return null;
    const parent = objs[0].parent;
    const g = this.create('group', { name });
    const box = new THREE.Box3();
    objs.forEach(o => box.expandByObject(o));
    const c = box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3());
    c.y = box.isEmpty() ? 0 : box.min.y;
    parent.add(g);
    g.position.copy(parent.worldToLocal(c.clone()));
    g.updateMatrixWorld(true);
    objs.forEach(o => g.attach(o));
    this.emit('hierarchy');
    return g;
  }

  ungroup(g) {
    const parent = g.parent;
    const kids = g.children.filter(isS3D);
    kids.forEach(k => parent.attach(k));
    parent.remove(g);
    this.emit('hierarchy');
    return kids;
  }

  /** inserts a joint at the given world position and puts the objects under it */
  addJoint(objs, where = 'center', name) {
    const j = this.create('joint', { name });
    const parent = objs.length ? objs[0].parent : this.root;
    const box = new THREE.Box3();
    objs.forEach(o => box.expandByObject(o));
    let p = new THREE.Vector3();
    if (!box.isEmpty()) {
      box.getCenter(p);
      if (where === 'top') p.y = box.max.y;
      if (where === 'bottom') p.y = box.min.y;
      if (where === 'origin' && objs[0]) objs[0].getWorldPosition(p);
    }
    parent.add(j);
    parent.updateMatrixWorld(true);
    j.position.copy(parent.worldToLocal(p));
    j.updateMatrixWorld(true);
    objs.forEach(o => j.attach(o));
    this.emit('hierarchy');
    return j;
  }

  /** moves only the pivot (joint/group) without moving its children */
  movePivot(obj, apply) {
    const kids = obj.children.filter(isS3D);
    const mats = kids.map(k => { k.updateMatrixWorld(true); return k.matrixWorld.clone(); });
    apply();
    obj.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
    kids.forEach((k, i) => {
      const m = inv.clone().multiply(mats[i]);
      m.decompose(k.position, k.quaternion, k.scale);
    });
  }

  updateObj(obj, opts = {}) {
    updateObject(obj, this.assets, opts);
    if (opts.geometry && obj.isSkinnedMesh) bindSkins(this);
    this.emit('object', obj);
  }

  /* ---------- selection ---------- */
  select(objs, mode = 'set') {
    objs = (objs || []).filter(o => o && isS3D(o) && this.isAncestor(this.root, o));
    if (mode === 'set') this.selection = objs.slice();
    else if (mode === 'add') { for (const o of objs) if (!this.selection.includes(o)) this.selection.push(o); }
    else if (mode === 'toggle') {
      for (const o of objs) {
        const i = this.selection.indexOf(o);
        if (i >= 0) this.selection.splice(i, 1); else this.selection.push(o);
      }
    }
    this.emit('select');
  }
  get primary() { return this.selection[this.selection.length - 1] || null; }

  /* ---------- world ---------- */
  applyWorld() {
    this.atmosphere.apply(this.world, this.sunLights());
    this.emit('world');
  }

  /* ---------- animation ---------- */
  setFrame(f, { force = false } = {}) {
    f = Math.max(0, Math.round(f));
    if (f === this.anim.frame && !force) return;
    this.anim.frame = f;
    this.evaluate();
    this.emit('frame', f);
  }
  evaluate() {
    const r = evaluate(this, this.anim.frame);
    for (const o of r.changedObjs) updateObject(o, this.assets);
    if (r.worldChanged || r.changedObjs.length || this.world.bg.mode === 'sky') this.atmosphere.apply(this.world, this.sunLights());
    this.applyLookAt();
    if (r.changedObjs.length || r.worldChanged) this.emit('animated');
  }
  applyLookAt() {
    this.forEachObject(o => {
      const s = o.userData.s3d;
      if (!s.look) return;
      const t = this.find(s.look);
      if (!t || t === o) return;
      o.updateWorldMatrix(true, false);
      t.updateWorldMatrix(true, false);
      const tp = new THREE.Vector3().setFromMatrixPosition(t.matrixWorld);
      o.lookAt(tp);
    });
  }
  keyObjects(objs, frame = this.anim.frame) {
    for (const o of objs) {
      const s = o.userData.s3d;
      if (s.type === 'joint') clampJoint(o);
      setKey(s.keys, frame, captureObject(o));
    }
    this.emit('keys');
  }
  unkeyObjects(objs, frame = this.anim.frame) {
    let any = false;
    for (const o of objs) any = removeKey(o.userData.s3d.keys, frame) || any;
    this.emit('keys');
    return any;
  }
  keyWorld(frame = this.anim.frame) {
    setKey(this.anim.worldKeys, frame, captureWorld(this.world));
    this.emit('keys');
  }
  /** called after the user changed objects. before = Map(obj → props captured before the change).
      If an object had no keys yet and we're past the start frame, the old state becomes the start key. */
  autoKey(objs, before) {
    if (!this.anim.autokey) return;
    const f = this.anim.frame, start = this.anim.start;
    let any = false;
    for (const o of objs) {
      const s = o.userData.s3d;
      if (!s.keys.length) {
        if (f <= start) continue;
        if (before && before.get(o)) setKey(s.keys, start, before.get(o));
      }
      if (s.type === 'joint') clampJoint(o);
      setKey(s.keys, f, captureObject(o));
      any = true;
    }
    if (any) this.emit('keys');
  }
  autoKeyWorld(beforeWorld) {
    if (!this.anim.autokey) return;
    const f = this.anim.frame, start = this.anim.start, wk = this.anim.worldKeys;
    if (!wk.length) {
      if (f <= start) return;
      if (beforeWorld) setKey(wk, start, captureWorld(beforeWorld));
    }
    setKey(wk, f, captureWorld(this.world));
    this.emit('keys');
  }

  /* ---------- serialization ---------- */
  snapshot() {
    return JSON.stringify({
      objects: this.root.children.filter(isS3D).map(serializeObject),
      world: this.world, anim: this.anim, render: this.render
    });
  }

  restore(json, keepSelection = true) {
    const d = typeof json === 'string' ? JSON.parse(json) : json;
    const selIds = keepSelection ? this.selection.map(o => o.userData.s3d.id) : [];
    this._muted++;
    for (const c of this.root.children.slice()) { if (isS3D(c)) { this.root.remove(c); disposeObject(c); } }
    (d.objects || []).forEach(od => this.root.add(deserializeObject(od, this.assets)));
    bindSkins(this); refreshRigs(this);
    this.world = Object.assign(defaultWorldMerge(d.world));
    this.anim = Object.assign(defaultAnim(), d.anim || {});
    if (!this.anim.worldKeys) this.anim.worldKeys = [];
    this.render = deepMerge(defaultRender(), d.render || {});
    this.selection = selIds.map(id => this.find(id)).filter(Boolean);
    this._muted--;
    this.applyWorld();
    this.evaluate();
    this.emit('hierarchy');
    this.emit('select');
    this.emit('frame', this.anim.frame);
    this.emit('keys');
  }

  /* ---------- undo ---------- */
  resetHistory() {
    this.undoStack = []; this.redoStack = [];
    this._lastSnap = this.snapshot();
    this.emit('history', 'reset');
  }
  commit(label = '') {
    const snap = this.snapshot();
    if (snap === this._lastSnap) return;
    this.undoStack.push({ label, snap: this._lastSnap });
    if (this.undoStack.length > 120) this.undoStack.shift();
    this.redoStack = [];
    this._lastSnap = snap;
    this.setDirty(true);
    this.emit('history', 'commit');
  }
  undo() {
    const e = this.undoStack.pop();
    if (!e) return false;
    this.redoStack.push({ label: e.label, snap: this._lastSnap });
    this._lastSnap = e.snap;
    this.restore(e.snap);
    this.setDirty(true);
    this.emit('history', 'undo');
    return e.label;
  }
  redo() {
    const e = this.redoStack.pop();
    if (!e) return false;
    this.undoStack.push({ label: e.label, snap: this._lastSnap });
    this._lastSnap = e.snap;
    this.restore(e.snap);
    this.setDirty(true);
    this.emit('history', 'redo');
    return e.label;
  }
  setDirty(v) { if (this.dirty !== v) { this.dirty = v; this.emit('dirty'); } }

  /* ---------- project file ---------- */
  toProject(appVersion) {
    const snap = JSON.parse(this.snapshot());
    // collect used assets
    const usedTex = new Set(), usedGeo = new Set();
    const walk = (o) => {
      if (o.mat && o.mat.map) usedTex.add(o.mat.map);
      if (o.geo) usedGeo.add(o.geo);
      (o.children || []).forEach(walk);
    };
    snap.objects.forEach(walk);
    const assets = { textures: {}, geometries: {}, fonts: {} };
    const fontChars = {};
    const walkF = (o) => {
      if (o.type === 'text' && o.params && o.params.font) fontChars[o.params.font] = (fontChars[o.params.font] || '') + String(o.params.text || '');
      (o.children || []).forEach(walkF);
    };
    snap.objects.forEach(walkF);
    for (const id in fontChars) {
      const f = this.assets.fonts[id];
      if (!f) continue;
      const data = subsetFont(id, fontChars[id]) || f.data || null;
      assets.fonts[id] = { family: f.family, style: f.style, path: f.path, data };
    }
    usedTex.forEach(id => { if (this.assets.textures[id]) assets.textures[id] = this.assets.textures[id]; });
    usedGeo.forEach(id => {
      const g = this.assets.geometries[id];
      if (!g) return;
      if (!g.data) g.data = geometryToData(g.geometry);
      assets.geometries[id] = g.data;
    });
    return Object.assign({ format: FORMAT, version: FORMAT_VERSION, app: 'Slaxx3D ' + (appVersion || ''), author: 'IT-DUMMKOPFEN', saved: new Date().toISOString() }, snap, { assets });
  }

  loadProject(p) {
    if (!p || p.format !== FORMAT) throw new Error('not a Slaxx3D file');
    this.assets.textures = {};
    for (const g in this.assets.geometries) this.assets.geometries[g].geometry.dispose();
    this.assets.geometries = {};
    this.assets.fonts = {};
    const a = p.assets || {};
    for (const id in a.fonts || {}) this.assets.fonts[id] = a.fonts[id];
    for (const id in a.textures || {}) { forgetImage(id); this.assets.textures[id] = a.textures[id]; }
    for (const id in a.geometries || {}) this.assets.geometries[id] = { geometry: dataToGeometry(a.geometries[id]), data: a.geometries[id] };
    this.selection = [];
    this.restore(p, false);
    this.resetHistory();
    this.setDirty(false);
    this.loadFonts();
  }
}

function deepMerge(a, b) {
  for (const k in b) {
    if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') deepMerge(a[k], b[k]);
    else a[k] = b[k];
  }
  return a;
}
function defaultWorldMerge(w) { return deepMerge(defaultWorld(), w ? JSON.parse(JSON.stringify(w)) : {}); }

export { MESH_TYPES, LIGHT_TYPES, DEG, deepMerge };
