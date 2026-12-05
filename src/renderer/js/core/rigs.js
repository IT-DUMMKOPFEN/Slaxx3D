/* Slaxx3D – skeletons (rigs): create from templates, fit to a model, bind a model (rigid parts or skinned mesh),
   poses and ready-made animations.
   A rig is a group (s3d.rig = {kind, show}) containing joints (s3d.joint.bone = template key, .tip = bone end).
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { RIGS } from './rigdefs.js';
import { isS3D, MESH_TYPES, serializeObject, deserializeObject, disposeObject, DEG } from './objects.js';
import { setKey, captureObject, evaluate } from './animation.js';
import { packWeights, attachSkinAttributes } from './skin.js';

export { RIGS };
const V = (a) => new THREE.Vector3().fromArray(a);

/* ---------------- structure ---------------- */
export function isRig(o) { return !!(o && isS3D(o) && o.userData.s3d.rig); }
export function rigOf(o) {
  for (let p = o; p && isS3D(p); p = p.parent) if (p.userData.s3d.rig) return p;
  return null;
}
/** all joints of a rig in template order: Map key → joint */
export function rigJoints(rig) {
  const m = new Map();
  rig.traverse(c => { const s = c.userData.s3d; if (s && s.type === 'joint' && s.joint.bone && rigOf(c) === rig) m.set(s.joint.bone, c); });
  return m;
}
export function rigDef(rig) { return RIGS[rig.userData.s3d.rig.kind] || RIGS.human; }

export function createRig(editor, kind, lang = 'de') {
  const def = RIGS[kind];
  const root = editor.create('group', { name: editor.uniqueName(lang === 'de' ? def.de + '-Skelett' : def.en + ' skeleton') });
  root.userData.s3d.rig = { kind, show: true };
  const made = {};
  for (const b of def.bones) {
    const i = 'xyz'.indexOf(b.axis);
    const min = [-360, -360, -360], max = [360, 360, 360];
    if (b.kind === 'hinge') { min[i] = b.min; max[i] = b.max; } else { min.fill(b.min); max.fill(b.max); }
    const j = editor.create('joint', { name: lang === 'de' ? b.de : b.en, joint: { kind: b.kind, axis: b.axis, min, max, bone: b.key, tip: b.tip.slice(), rest: b.pos.slice() }, pos: b.pos });
    (b.parent ? made[b.parent] : root).add(j);
    made[b.key] = j;
  }
  return root;
}

export function setBonesVisible(rig, v) {
  rig.userData.s3d.rig.show = v;
  for (const j of rigJoints(rig).values()) { const hlp = j.children.find(c => c.userData.isHelper); if (hlp) hlp.visible = v; }
}
export function refreshRigs(editor) {
  editor.forEachObject(o => { if (isRig(o)) setBonesVisible(o, o.userData.s3d.rig.show !== false); });
}

/* ---------------- poses ---------------- */
export function restPose(rig) {
  for (const j of rigJoints(rig).values()) {
    j.rotation.set(0, 0, 0);
    const r = j.userData.s3d.joint.rest;
    if (r && j.userData.s3d.joint.bone === 'hips') j.position.fromArray(r);
  }
}
export function tPose(rig) {
  const J = rigJoints(rig);
  restPose(rig);
  if (rig.userData.s3d.rig.kind !== 'human') return;
  if (J.get('upperarm_l')) J.get('upperarm_l').rotation.z = 90 * DEG;
  if (J.get('upperarm_r')) J.get('upperarm_r').rotation.z = -90 * DEG;
}
/** copies the pose of one side to the other (mirrored) */
export function mirrorPose(rig, from = 'l') {
  const J = rigJoints(rig), to = from === 'l' ? 'r' : 'l';
  for (const [k, j] of J) {
    if (!k.endsWith('_' + from)) continue;
    const o = J.get(k.slice(0, -1) + to);
    if (o) o.rotation.set(j.rotation.x, -j.rotation.y, -j.rotation.z);
  }
}

/* ---------------- fitting ---------------- */
function templateBox(def) {
  const box = new THREE.Box3(), wp = {};
  for (const b of def.bones) {
    const p = b.parent ? wp[b.parent].clone().add(V(b.pos)) : V(b.pos);
    wp[b.key] = p;
    box.expandByPoint(p); box.expandByPoint(p.clone().add(V(b.tip)));
  }
  box.min.y = 0;
  return box;
}
/** scales and moves the rig so it matches the bounding box of the targets (model looks along +Z) */
export function fitRig(editor, rig, targets) {
  const box = new THREE.Box3();
  targets.forEach(t => { t.updateMatrixWorld(true); t.traverse(c => { if (c.isMesh && !c.userData.editorOnly) box.expandByObject(c); }); });
  if (box.isEmpty()) return false;
  const def = rigDef(rig), tb = templateBox(def);
  const ts = tb.getSize(new THREE.Vector3()), ms = box.getSize(new THREE.Vector3());
  let s = ms.y / ts.y;
  if (rig.userData.s3d.rig.kind !== 'human') s = (ms.y / ts.y + ms.z / ts.z) / 2;
  const parent = rig.parent;
  parent.updateMatrixWorld(true);
  const c = box.getCenter(new THREE.Vector3());
  const tc = tb.getCenter(new THREE.Vector3()).multiplyScalar(s);
  const world = new THREE.Vector3(c.x - tc.x, box.min.y, c.z - tc.z);
  rig.position.copy(parent.worldToLocal(world));
  rig.rotation.set(0, 0, 0);
  rig.scale.setScalar(s);
  rig.updateMatrixWorld(true);
  return true;
}

/* ---------------- binding ---------------- */
const CORE = { human: [['hips', 'spine', 'chest', 'shoulder_l', 'shoulder_r'], ['neck', 'head']], cat: [['hips', 'spine', 'chest'], ['neck', 'head', 'jaw']], dog: [['hips', 'spine', 'chest'], ['neck', 'head', 'jaw']] };

function segDist(p, a, b) {
  const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / (ab.lengthSq() || 1e-9)));
  return p.distanceTo(a.clone().add(ab.multiplyScalar(t)));
}
/** bone segments in world space: from the bind matrices of the joints */
function boneSegments(joints, worldMats) {
  return joints.map((j, i) => {
    const m = worldMats[i];
    const a = new THREE.Vector3().setFromMatrixPosition(m);
    const b = V(j.userData.s3d.joint.tip || [0, 0.1, 0]).applyMatrix4(m);
    return { a, b, len: a.distanceTo(b) };
  });
}
function adjacency(joints) {
  return joints.map(j => {
    const n = new Set([j]);
    if (j.parent && j.parent.userData.s3d && j.parent.userData.s3d.type === 'joint') n.add(j.parent);
    j.children.forEach(c => { if (c.userData.s3d && c.userData.s3d.type === 'joint') n.add(c); });
    return [...n].map(x => joints.indexOf(x)).filter(i => i >= 0);
  });
}

/** automatic skin weights: nearest bone + its neighbours, soft fall-off at the joints */
export function computeWeights(positionsWorld, segs, adj, sigma) {
  const n = positionsWorld.length / 3;
  const idx = new Uint16Array(n * 4), wt = new Float32Array(n * 4);
  const p = new THREE.Vector3();
  const d = new Float32Array(segs.length);
  for (let v = 0; v < n; v++) {
    p.fromArray(positionsWorld, v * 3);
    let best = 0;
    for (let i = 0; i < segs.length; i++) { d[i] = segDist(p, segs[i].a, segs[i].b); if (d[i] < d[best]) best = i; }
    const cand = adj[best].map(i => [i, Math.exp(-Math.pow((d[i] - d[best]) / sigma, 2))]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = cand.reduce((a, c) => a + c[1], 0) || 1;
    cand.forEach((c, k) => { idx[v * 4 + k] = c[0]; wt[v * 4 + k] = c[1] / sum; });
  }
  return { idx, wt };
}

function meshesOf(targets, rig) {
  const out = new Set();
  for (const t of targets) t.traverse(c => {
    if (!isS3D(c) || !MESH_TYPES.has(c.userData.s3d.type)) return;
    if (rigOf(c) === rig && !c.userData.s3d.skin) return; // already attached
    out.add(c);
  });
  return [...out];
}

function worldPositions(geometry, matrix) {
  const pa = geometry.attributes.position, out = new Float32Array(pa.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(matrix); v.toArray(out, i * 3); }
  return out;
}

/** (re)binds all skinned meshes of the scene to their joints – call after loading/undo/duplicate/delete */
export function bindSkins(editor) {
  editor.forEachObject(o => {
    const s = o.userData.s3d;
    if (!o.isSkinnedMesh || !s.skin) return;
    const sk = s.skin;
    const inv = sk.inv.map(a => new THREE.Matrix4().fromArray(a));
    const bones = sk.bones.map((id, i) => {
      const j = editor.find(id);
      if (j) return j;
      const ph = new THREE.Object3D(); ph.matrixAutoUpdate = false; ph.matrixWorldAutoUpdate = false;
      ph.matrixWorld.copy(inv[i]).invert();
      return ph;
    });
    const bindMatrix = new THREE.Matrix4().fromArray(sk.bind);
    if (!o.geometry.attributes.skinIndex || o.geometry.attributes.skinIndex.count !== o.geometry.attributes.position.count) {
      if (!attachSkinAttributes(o)) {
        // geometry changed (e.g. new shape parameters) → new weights from the stored bind pose
        const mats = inv.map(m => m.clone().invert());
        const segs = mats.map((m, i) => {
          const b = bones[i], tip = b.userData && b.userData.s3d && b.userData.s3d.joint ? b.userData.s3d.joint.tip : [0, 0.1, 0];
          return { a: new THREE.Vector3().setFromMatrixPosition(m), b: V(tip).applyMatrix4(m) };
        });
        const adj = bones.map((b, i) => { const r = [i]; bones.forEach((c, k) => { if (k !== i && (c === b.parent || c.parent === b)) r.push(k); }); return r; });
        const w = computeWeights(worldPositions(o.geometry, bindMatrix), segs, adj, sk.sigma || 0.04);
        sk.data = packWeights(w.idx, w.wt);
        attachSkinAttributes(o);
      }
    }
    o.bind(new THREE.Skeleton(bones, inv), bindMatrix);
    o.frustumCulled = false;
  });
}
function replaceObject(editor, oldObj, data) {
  const parent = oldObj.parent, i = parent.children.indexOf(oldObj);
  const n = deserializeObject(data, editor.assets);
  parent.remove(oldObj);
  parent.children.splice(i, 0, n); n.parent = parent;
  n.dispatchEvent && n.dispatchEvent({ type: 'added' });
  disposeObject(oldObj);
  editor.selection = editor.selection.map(o => o === oldObj ? n : o);
  return n;
}

/**
 * binds models to the rig. mode: 'auto' | 'rigid' | 'skin'.
 * rigid = every part hangs at its nearest bone; skin = the mesh bends with the bones (automatic weights).
 */
export function bindRig(editor, rig, targets, mode = 'auto') {
  rig.updateMatrixWorld(true);
  const kind = rig.userData.s3d.rig.kind;
  const joints = [...rigJoints(rig).values()];
  const keyOf = joints.map(j => j.userData.s3d.joint.bone);
  const mats = joints.map(j => j.matrixWorld.clone());
  const segs = boneSegments(joints, mats);
  const adj = adjacency(joints);
  const scale = new THREE.Vector3(); rig.getWorldScale(scale);
  const sigma = 0.035 * (scale.x || 1) * (kind === 'human' ? 1 : 0.6);
  const groups = CORE[kind] || [];
  const groupOf = (k) => { const gi = groups.findIndex(g => g.includes(k)); return gi >= 0 ? 'g' + gi : k; };
  const res = { rigid: 0, skin: 0 };
  for (const m of meshesOf(targets, rig)) {
    if (m.userData.s3d.skin) { unbindMesh(editor, m); continue; }
    m.updateMatrixWorld(true);
    const pw = worldPositions(m.geometry, m.matrixWorld);
    const n = pw.length / 3, step = Math.max(1, Math.floor(n / 3000));
    const count = new Array(joints.length).fill(0);
    const p = new THREE.Vector3();
    let tot = 0;
    // classify with points pulled halfway to the center: inner volume instead of the surface
    // (a wide torso's side surface would otherwise be closer to the arm bones than to the spine)
    const cen = new THREE.Vector3();
    for (let v = 0; v < n; v += step) { cen.x += pw[v * 3]; cen.y += pw[v * 3 + 1]; cen.z += pw[v * 3 + 2]; tot++; }
    cen.multiplyScalar(1 / tot); tot = 0;
    for (let v = 0; v < n; v += step) {
      p.fromArray(pw, v * 3).lerp(cen, 0.5);
      let best = 0, bd = Infinity;
      for (let i = 0; i < segs.length; i++) { const d = segDist(p, segs[i].a, segs[i].b); if (d < bd) { bd = d; best = i; } }
      count[best]++; tot++;
    }
    const sig = count.map((c, i) => [i, c / tot]).filter(x => x[1] >= 0.25).sort((a, b) => b[1] - a[1]);
    let dominant = sig.length ? sig[0][0] : count.indexOf(Math.max(...count));
    // rigid when the part belongs to one bone (or to the torso / the head); spread over many bones → soft
    const oneGroup = sig.length > 0 && new Set(sig.map(x => groupOf(keyOf[x[0]]))).size <= 1;
    // a torso part that reaches the chest hangs on the chest (the arms hang there too)
    const ci = keyOf.indexOf('chest');
    if (ci >= 0 && ['spine', 'hips'].includes(keyOf[dominant]) && count[ci] / tot >= 0.04) dominant = ci;
    let rigid = mode === 'rigid' || (mode === 'auto' && (oneGroup || n < 24));
    if (mode === 'skin' && n < 4) rigid = true;
    if (rigid) {
      if (n < 24) {
        // tiny meshes: bone nearest to the center
        const c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
        let bd = Infinity; segs.forEach((s, i) => { const d = segDist(c, s.a, s.b); if (d < bd) { bd = d; dominant = i; } });
      }
      editor.setParent(m, joints[dominant]);
      res.rigid++;
    } else {
      const w = computeWeights(pw, segs, adj, sigma);
      const d = serializeObject(m);
      d.skin = {
        rig: rig.userData.s3d.id, bones: joints.map(j => j.userData.s3d.id), sigma,
        inv: mats.map(x => x.clone().invert().toArray().map(v => Math.round(v * 1e6) / 1e6)),
        bind: m.matrixWorld.toArray().map(v => Math.round(v * 1e6) / 1e6),
        data: packWeights(w.idx, w.wt)
      };
      replaceObject(editor, m, d);
      res.skin++;
    }
  }
  // groups that are empty now (all parts went to the bones) are not needed anymore
  const empty = targets.filter(t => t.parent && t.userData.s3d.type === 'group' && !t.children.some(isS3D));
  for (const g of empty) { g.parent.remove(g); editor.selection = editor.selection.filter(o => o !== g); }
  bindSkins(editor);
  editor.emit('hierarchy');
  return res;
}

export function unbindMesh(editor, m) {
  const d = serializeObject(m);
  delete d.skin;
  return replaceObject(editor, m, d);
}

/** releases everything that is bound to the rig (parts stay where they are, skins go back to their original shape) */
export function unbindRig(editor, rig) {
  const parent = rig.parent;
  let n = 0;
  for (const j of rigJoints(rig).values()) for (const c of j.children.slice()) {
    if (isS3D(c) && c.userData.s3d.type !== 'joint') { editor.setParent(c, parent === editor.root ? null : parent); n++; }
  }
  const id = rig.userData.s3d.id;
  editor.objects().forEach(o => { if (o.userData.s3d.skin && o.userData.s3d.skin.rig === id) { unbindMesh(editor, o); n++; } });
  bindSkins(editor);
  editor.emit('hierarchy');
  return n;
}
export function boundCount(editor, rig) {
  let n = 0;
  for (const j of rigJoints(rig).values()) n += j.children.filter(c => isS3D(c) && c.userData.s3d.type !== 'joint').length;
  const id = rig.userData.s3d.id;
  editor.forEachObject(o => { if (o.userData.s3d.skin && o.userData.s3d.skin.rig === id) n++; });
  return n;
}

/** deformed copy of a skinned mesh geometry (for OBJ/STL export) */
export function bakeSkinned(o) {
  const g = o.geometry.clone();
  g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight');
  const pa = g.attributes.position, v = new THREE.Vector3();
  o.updateMatrixWorld(true);
  if (o.skeleton) o.skeleton.update();
  for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(o.geometry.attributes.position, i); o.applyBoneTransform(i, v); pa.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  return g;
}

/* ---------------- animations ---------------- */
const clipCache = {};
let humanIndex = null;
export async function listAnims(kind) {
  if (kind === 'human') {
    if (!humanIndex) {
      try { humanIndex = await (await fetch('anims/human/index.json')).json(); } catch (e) { humanIndex = []; }
    }
    return [...PROC.human.map(p => ({ id: p.id, de: p.de, en: p.en, loop: p.loop, balls: p.balls, proc: true })), ...humanIndex.map(c => Object.assign({ mocap: true }, c))];
  }
  return (PROC[kind] || []).map(p => ({ id: p.id, de: p.de, en: p.en, loop: p.loop, proc: true }));
}
export async function loadClip(kind, id) {
  const key = kind + '/' + id;
  if (clipCache[key]) return clipCache[key];
  const p = (PROC[kind] || []).find(x => x.id === id);
  let clip;
  if (p) clip = genClip(kind, p);
  else clip = await (await fetch('anims/' + kind + '/' + id + '.json')).json();
  clipCache[key] = clip;
  return clip;
}

function sampleArr(arr, t, loop) {
  const n = arr.length;
  if (loop) { t = ((t % n) + n) % n; } else t = Math.max(0, Math.min(n - 1, t));
  const i = Math.floor(t), f = t - i;
  const a = arr[i], b = arr[loop ? (i + 1) % n : Math.min(n - 1, i + 1)];
  if (f === 0 || a === b) return a.slice();
  return a.map((x, k) => x + (b[k] - x) * f);
}

/**
 * writes the clip as keyframes into the rig joints.
 * opts: { start, repeat (loops), inPlace, speed, replace }
 * returns the last frame written.
 */
export function applyClip(editor, rig, clip, opts = {}) {
  const J = rigJoints(rig);
  const fps = editor.anim.fps;
  const speed = opts.speed || 1;
  const start = Math.round(opts.start || 0);
  const reps = clip.loop ? Math.max(1, Math.round(opts.repeat || 1)) : 1;
  const C = clip.loop ? clip.n * reps : clip.n - 1;                   // clip frames to play
  const nFrames = Math.max(1, Math.round(C / clip.fps / speed * fps));
  const end = start + nFrames;
  const hips = J.get('hips');
  const def = rigDef(rig);
  const tplHips = def.bones[0].pos;
  const restHips = (hips && hips.userData.s3d.joint.rest) || tplHips;
  const k = tplHips[1] ? restHips[1] / tplHips[1] : 1;
  const mv = clip.move || [0, 0, 0];
  const used = Object.keys(clip.rot).filter(key => J.has(key));
  if (opts.replace !== false) {
    for (const key of used) { const s = J.get(key).userData.s3d; s.keys = s.keys.filter(x => x.f < start || x.f > end); }
  }
  for (let f = 0; f <= nFrames; f++) {
    const tc = Math.min(C, f / nFrames * C);
    let cycle = 0, local = tc;
    if (clip.loop) { cycle = Math.min(reps, Math.floor(tc / clip.n + 1e-9)); local = tc - cycle * clip.n; }
    const frame = start + f;
    for (const key of used) {
      const j = J.get(key);
      const p = captureObject(j);
      p.rot = sampleArr(clip.rot[key], local, clip.loop).map(v => Math.round(v * 100) / 100);
      if (key === 'hips') {
        const o = clip.root ? sampleArr(clip.root, local, clip.loop) : [0, 0, 0];
        let x = o[0] + mv[0] * cycle, z = o[2] + mv[2] * cycle;
        if (opts.inPlace) {
          if (clip.loop) { x -= mv[0] * tc / clip.n; z -= mv[2] * tc / clip.n; } else { x = 0; z = 0; }
        }
        p.pos = [restHips[0] + x * k, restHips[1] + o[1] * k, restHips[2] + z * k].map(v => Math.round(v * 1e4) / 1e4);
      }
      setKey(j.userData.s3d.keys, frame, p, 'linear');
    }
  }
  if (end > editor.anim.end) editor.anim.end = end;
  editor.emit('keys');
  return end;
}

/* ---------------- procedural clips (cat, dog, and a few for the human) ---------------- */
const TAU = Math.PI * 2;
const sm = (x) => x * x * (3 - 2 * x);
/** leg cycle: phase p (0..1), stance fraction st → swing angle (−1 front … +1 back) and lift (0..1) */
function legCycle(p, st) {
  p = ((p % 1) + 1) % 1;
  if (p < st) return { a: -1 + 2 * (p / st), lift: 0 };
  const u = (p - st) / (1 - st);
  return { a: 1 - 2 * sm(u), lift: Math.sin(u * Math.PI) };
}

const QUAD_GAITS = {
  walk: { phases: { hl: 0, fl: 0.25, hr: 0.5, fr: 0.75 }, st: 0.62, swing: 22, lift: 38, bob: 0.012, dur: 1.1, move: 0.75 },
  trot: { phases: { hl: 0, fr: 0, hr: 0.5, fl: 0.5 }, st: 0.48, swing: 30, lift: 50, bob: 0.02, dur: 0.6, move: 1.2 },
  gallop: { phases: { hl: 0, hr: 0.1, fl: 0.5, fr: 0.6 }, st: 0.36, swing: 42, lift: 60, bob: 0.05, dur: 0.48, move: 2.2, flex: 14 }
};

/** f(t in seconds, u=0..1 over the clip) → { root:[x,y,z], rot:{key:[x,y,z]} } in template units */
function quadFrame(kind, g, u, s) {
  const R = {}, set = (k, x = 0, y = 0, z = 0) => { R[k] = [x, y, z]; };
  const legs = { fl: ['upperarm', 'forearm', 'paw', 'shoulder'], fr: null, hl: ['thigh', 'shin', 'hpaw', 'hock'], hr: null };
  let rootY = 0;
  for (const leg of ['fl', 'fr', 'hl', 'hr']) {
    const side = leg[1] === 'l' ? '_l' : '_r';
    const c = legCycle(u + g.phases[leg], g.st);
    const a = c.a * g.swing, L = c.lift * g.lift;
    if (leg[0] === 'f') {
      set('shoulder' + side, a * 0.45 - L * 0.15);
      set('upperarm' + side, a * 0.55 - L * 0.35);
      set('forearm' + side, L * 0.9);
      set('paw' + side, L * 0.8);
    } else {
      set('thigh' + side, a * 0.8 - L * 0.4);
      set('shin' + side, L * 0.7);
      set('hock' + side, -L * 0.75 + a * 0.15);
      set('hpaw' + side, -L * 0.3);
    }
  }
  rootY = -g.bob * (1 + Math.cos(u * TAU * 2)) / 2;
  const flex = g.flex || 0;
  set('hips', -Math.sin(u * TAU) * flex * 0.5, Math.sin(u * TAU) * 3, 0);
  set('spine', Math.sin(u * TAU) * flex, -Math.sin(u * TAU) * 3);
  set('chest', Math.sin(u * TAU) * flex * 0.5, -Math.sin(u * TAU) * 2);
  set('neck', -8 + Math.cos(u * TAU * 2) * 3);
  set('head', 8 - Math.cos(u * TAU * 2) * 3);
  const wag = kind === 'dog' ? 25 : 8;
  for (let i = 1; i <= 5; i++) set('tail' + i, kind === 'cat' ? -6 : 4, Math.sin(u * TAU * 2 - i * 0.6) * wag / i, 0);
  return { root: [0, rootY, 0], rot: R };
}

/** keyed poses for non-cyclic quadruped actions: list of [time(s), pose] with pose = {root, rot} */
function quadPoses(kind, id) {
  const P = (root, rot) => ({ root, rot });
  const stand = P([0, 0, 0], {});
  const isCat = kind === 'cat';
  switch (id) {
    case 'sit': {
      const sit = P([0, -0.24, -0.08], { hips: [-40, 0, 0], spine: [-4, 0, 0], chest: [2, 0, 0], neck: [6, 0, 0], head: [34, 0, 0],
        shoulder_l: [30, 0, 0], shoulder_r: [30, 0, 0], upperarm_l: [4, 0, 0], upperarm_r: [4, 0, 0], forearm_l: [0, 0, 0], forearm_r: [0, 0, 0], paw_l: [-4, 0, 0], paw_r: [-4, 0, 0],
        thigh_l: [-4, 0, -4], thigh_r: [-4, 0, 4], shin_l: [56, 0, 0], shin_r: [56, 0, 0], hock_l: [-94, 0, 0], hock_r: [-94, 0, 0], hpaw_l: [10, 0, 0], hpaw_r: [10, 0, 0],
        tail1: [80, 0, 0], tail2: [20, 0, 0], tail3: [10, 0, 0], tail4: [10, 0, 0], tail5: [10, 0, 0] });
      return [[0, stand], [1.0, sit], [3.0, sit], [4.0, stand]];
    }
    case 'lie': {
      const lie = P([0, -0.4, 0], { neck: [-10, 0, 0], head: [18, 0, 0],
        shoulder_l: [-62, 0, 0], shoulder_r: [-62, 0, 0], upperarm_l: [-30, 0, 0], upperarm_r: [-30, 0, 0], forearm_l: [0, 0, 0], forearm_r: [0, 0, 0], paw_l: [8, 0, 0], paw_r: [8, 0, 0],
        thigh_l: [-62, 0, -14], thigh_r: [-62, 0, 14], shin_l: [128, 0, 0], shin_r: [128, 0, 0], hock_l: [-158, 0, 0], hock_r: [-158, 0, 0], hpaw_l: [0, 0, 0], hpaw_r: [0, 0, 0],
        tail1: [30, 0, 0], tail2: [0, 20, 0], tail3: [0, 20, 0], tail4: [0, 20, 0], tail5: [0, 15, 0] });
      return [[0, stand], [1.3, lie], [4.0, lie], [5.2, stand]];
    }
    case 'jump': {
      const crouch = P([0, -0.1, 0], { hips: [8, 0, 0], neck: [-10, 0, 0], head: [10, 0, 0], thigh_l: [-30, 0, 0], thigh_r: [-30, 0, 0], shin_l: [30, 0, 0], shin_r: [30, 0, 0], hock_l: [-50, 0, 0], hock_r: [-50, 0, 0],
        shoulder_l: [-20, 0, 0], shoulder_r: [-20, 0, 0], forearm_l: [30, 0, 0], forearm_r: [30, 0, 0] });
      const push = P([0, 0.15, 0.3], { hips: [-25, 0, 0], neck: [-10, 0, 0], shoulder_l: [-70, 0, 0], shoulder_r: [-70, 0, 0], upperarm_l: [-20, 0, 0], upperarm_r: [-20, 0, 0], forearm_l: [40, 0, 0], forearm_r: [40, 0, 0],
        thigh_l: [40, 0, 0], thigh_r: [40, 0, 0], hock_l: [10, 0, 0], hock_r: [10, 0, 0], tail1: [-20, 0, 0] });
      const air = P([0, 0.32, 0.75], { hips: [0, 0, 0], shoulder_l: [-55, 0, 0], shoulder_r: [-55, 0, 0], forearm_l: [70, 0, 0], forearm_r: [70, 0, 0], paw_l: [50, 0, 0], paw_r: [50, 0, 0],
        thigh_l: [10, 0, 0], thigh_r: [10, 0, 0], shin_l: [50, 0, 0], shin_r: [50, 0, 0], hock_l: [-70, 0, 0], hock_r: [-70, 0, 0] });
      const land = P([0, 0.05, 1.2], { hips: [18, 0, 0], shoulder_l: [10, 0, 0], shoulder_r: [10, 0, 0], forearm_l: [10, 0, 0], forearm_r: [10, 0, 0], thigh_l: [-30, 0, 0], thigh_r: [-30, 0, 0], shin_l: [40, 0, 0], shin_r: [40, 0, 0], hock_l: [-60, 0, 0], hock_r: [-60, 0, 0] });
      const end = P([0, 0, 1.4], {});
      return [[0, stand], [0.5, crouch], [0.75, push], [1.0, air], [1.3, land], [1.8, end]];
    }
    case 'look': {
      const l = P([0, 0, 0], { neck: [-5, 30, 0], head: [5, 25, 0], tail1: [0, 10, 0] }), r = P([0, 0, 0], { neck: [-5, -30, 0], head: [5, -25, 0], tail1: [0, -10, 0] });
      const up = P([0, 0, 0], { neck: [-25, 0, 0], head: [-10, 0, 0] });
      return [[0, stand], [0.8, l], [1.8, l], [2.6, r], [3.6, r], [4.3, up], [5.0, stand]];
    }
    case 'bark': {
      const b1 = P([0, -0.02, 0], { neck: [-15, 0, 0], head: [-10, 0, 0], jaw: [30, 0, 0], hips: [3, 0, 0] }), b0 = P([0, 0, 0], { neck: [-8, 0, 0], head: [-5, 0, 0], jaw: [2, 0, 0] });
      const seq = [[0, stand]];
      for (let i = 0; i < 4; i++) { seq.push([0.4 + i * 0.55, b1], [0.6 + i * 0.55, b0]); }
      seq.push([3.0, stand]);
      return seq;
    }
    case 'stretch': {
      const s1 = P([0, -0.12, 0], { hips: [-14, 0, 0], spine: [6, 0, 0], chest: [10, 0, 0], neck: [-20, 0, 0], head: [-8, 0, 0], shoulder_l: [-50, 0, 0], shoulder_r: [-50, 0, 0], upperarm_l: [-25, 0, 0], upperarm_r: [-25, 0, 0], forearm_l: [10, 0, 0], forearm_r: [10, 0, 0], paw_l: [-30, 0, 0], paw_r: [-30, 0, 0], thigh_l: [14, 0, 0], thigh_r: [14, 0, 0], tail1: [-50, 0, 0] });
      const arch = P([0, 0.03, 0], { hips: [10, 0, 0], spine: [-18, 0, 0], chest: [-6, 0, 0], neck: [20, 0, 0], head: [10, 0, 0], shoulder_l: [10, 0, 0], shoulder_r: [10, 0, 0], thigh_l: [-12, 0, 0], thigh_r: [-12, 0, 0], tail1: [40, 0, 0], tail2: [-30, 0, 0] });
      return [[0, stand], [1.2, s1], [2.4, s1], [3.4, arch], [4.4, arch], [5.4, stand]];
    }
    case 'wag': {
      const seq = [];
      for (let i = 0; i <= 12; i++) seq.push([i * 0.25, P([0, -0.004 * (i % 2), 0], { tail1: [-25, (i % 2 ? 1 : -1) * 35, 0], tail2: [0, (i % 2 ? 1 : -1) * 20, 0], tail3: [0, (i % 2 ? 1 : -1) * 15, 0], head: [-4 + (i % 2) * 3, 0, (i % 2 ? 1 : -1) * 4], neck: [-6, 0, 0], hips: [0, (i % 2 ? 1 : -1) * 3, 0] })]);
      return seq;
    }
    case 'idle': {
      const a = P([0, 0, 0], { chest: [-1.5, 0, 0], neck: [2, 0, 0], tail1: [isCat ? -10 : 5, 12, 0], tail2: [0, 10, 0], tail3: [0, 8, 0] });
      const b = P([0, -0.006, 0], { chest: [1.5, 0, 0], neck: [-2, 6, 0], head: [0, 4, 0], tail1: [isCat ? -10 : 5, -12, 0], tail2: [0, -10, 0], tail3: [0, -8, 0] });
      return [[0, a], [1.5, b], [3, a]];
    }
  }
  return [[0, stand]];
}

/** human procedural clips */
function humanPoses(id) {
  const P = (root, rot) => ({ root, rot });
  const arms = { upperarm_l: [0, 0, 6], upperarm_r: [0, 0, -6], forearm_l: [-8, 0, 0], forearm_r: [-8, 0, 0] };
  switch (id) {
    case 'idle': {
      const a = P([0, 0, 0], Object.assign({}, arms, { chest: [-1.5, 0, 0], head: [2, 0, 0] }));
      const b = P([0, -0.004, 0], Object.assign({}, arms, { chest: [1.5, 0, 0], head: [-1, 4, 0], upperarm_l: [0, 0, 4], upperarm_r: [0, 0, -4], forearm_l: [-10, 0, 0], forearm_r: [-10, 0, 0], spine: [0, 2, 0] }));
      return [[0, a], [1.6, b], [3.2, a]];
    }
    case 'nod': {
      const s = P([0, 0, 0], arms), y = P([0, 0, 0], Object.assign({}, arms, { neck: [12, 0, 0], head: [14, 0, 0] }));
      const seq = [[0, s]]; for (let i = 0; i < 3; i++) seq.push([0.3 + i * 0.5, y], [0.55 + i * 0.5, s]);
      return seq;
    }
    case 'shake': {
      const s = P([0, 0, 0], arms), l = P([0, 0, 0], Object.assign({}, arms, { neck: [0, 22, 0], head: [0, 18, 0] })), r = P([0, 0, 0], Object.assign({}, arms, { neck: [0, -22, 0], head: [0, -18, 0] }));
      return [[0, s], [0.3, l], [0.65, r], [1.0, l], [1.35, r], [1.7, s]];
    }
    case 'cheer': {
      const s = P([0, 0, 0], arms);
      const up = P([0, 0.04, 0], { upperarm_l: [0, 0, 160], upperarm_r: [0, 0, -160], forearm_l: [-15, 0, 0], forearm_r: [-15, 0, 0], head: [-15, 0, 0], chest: [-6, 0, 0] });
      const dn = P([0, -0.02, 0], { upperarm_l: [0, 0, 140], upperarm_r: [0, 0, -140], forearm_l: [-40, 0, 0], forearm_r: [-40, 0, 0], head: [-8, 0, 0], shin_l: [10, 0, 0], shin_r: [10, 0, 0], thigh_l: [-5, 0, 0], thigh_r: [-5, 0, 0] });
      return [[0, s], [0.5, up], [0.8, dn], [1.1, up], [1.4, dn], [1.7, up], [2.4, s]];
    }
    case 'bow': {
      const s = P([0, 0, 0], arms), b = P([0, -0.01, -0.03], Object.assign({}, arms, { hips: [35, 0, 0], spine: [15, 0, 0], chest: [10, 0, 0], neck: [10, 0, 0], thigh_l: [-30, 0, 0], thigh_r: [-30, 0, 0] }));
      return [[0, s], [0.8, b], [1.8, b], [2.6, s]];
    }
  }
  return [[0, P([0, 0, 0], arms)]];
}

/* ---------- juggling (3-ball cascade) ----------
   one beat = 10 frames at 25 fps; the hands throw in turn (left on even beats, right on odd beats).
   every ball flies 2 beats to the other hand, rests 1 beat there and is thrown again → pattern = 6 beats */
export const JUGGLE_BEAT = 10;
function periodic(points, u) {
  // smooth closed curve through [u, value] points (Catmull-Rom, u in 0..1)
  u = ((u % 1) + 1) % 1;
  const n = points.length;
  let i = 0; while (i < n - 1 && points[i + 1][0] <= u) i++;
  const p = (k) => points[((k % n) + n) % n];
  const u0 = p(i)[0], u1 = i + 1 < n ? p(i + 1)[0] : 1;
  const t = (u - u0) / (u1 - u0 || 1);
  const a = p(i - 1)[1], b = p(i)[1], c = p(i + 1)[1], d = p(i + 2)[1];
  return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
}
function juggleClip() {
  const fps = 25, B = JUGGLE_BEAT, n = 6 * B;
  const keys = RIGS.human.bones.map(b => b.key);
  const rot = Object.fromEntries(keys.map(k => [k, []])), root = [];
  // hand cycle u: 0 = throw (inside, high), 0.5 = catch (outside), 0.75 = lowest point of the scoop
  const elbow = [[0, -118], [0.25, -104], [0.5, -96], [0.75, -78]];
  const out = [[0, 0], [0.25, 0.65], [0.5, 1], [0.75, 0.55]];
  const lift = [[0, -30], [0.25, -27], [0.5, -25], [0.75, -21]];
  for (let f = 0; f < n; f++) {
    const R = {};
    for (const side of ['l', 'r']) {
      const u = side === 'l' ? f / (2 * B) : (f - B) / (2 * B);
      const o = periodic(out, u), e = periodic(elbow, u), l = periodic(lift, u);
      const sg = side === 'l' ? 1 : -1;
      R['shoulder_' + side] = [0, 0, sg * 2];
      R['upperarm_' + side] = [l, sg * (-24 + 30 * o), sg * (5 + 9 * o)];
      R['forearm_' + side] = [e, 0, 0];
      const uu = ((u % 1) + 1) % 1;
      R['hand_' + side] = [-28 + (uu < 0.12 ? -25 * Math.sin(uu / 0.12 * Math.PI) : 0), 0, 0];
      R['thigh_' + side] = [-7, 0, sg * 3];
      R['shin_' + side] = [12 + 3 * Math.cos(f / B * Math.PI * 2), 0, 0];
      R['foot_' + side] = [-5, 0, 0];
    }
    const beat = f / B * Math.PI * 2;
    R.hips = [3, 0, 0];
    R.spine = [-2 + Math.cos(beat) * 0.8, Math.sin(beat / 2) * 2, 0];
    R.chest = [-2, Math.sin(beat / 2) * 2, 0];
    R.neck = [-6, Math.sin(beat / 2) * 3, 0];
    R.head = [-14 + Math.cos(beat) * 2, Math.sin(beat / 2) * 4, 0];
    for (const k of keys) rot[k].push((R[k] || [0, 0, 0]).map(v => Math.round(v * 10) / 10));
    root.push([0, Math.round((-0.012 - 0.006 * Math.cos(beat)) * 1e4) / 1e4, 0]);
  }
  return { id: 'juggle', fps, n, loop: true, move: [0, 0, 0], root, rot, balls: true, beat: B };
}

/**
 * keys for the juggling balls so that they fly on real throw curves (gravity) from hand to hand.
 * Needs the juggling animation on the rig (same start, speed and length).
 */
export function juggleBalls(editor, rig, balls, { start = 0, end, speed = 1 } = {}) {
  const J = rigJoints(rig), hand = { l: J.get('hand_l'), r: J.get('hand_r') };
  if (!hand.l || !hand.r || !balls.length) return 0;
  const fps = editor.anim.fps;
  const beatF = JUGGLE_BEAT / 25 * fps / speed;                  // frames per beat
  const g = 9.81, T = 2 * beatF / fps;                            // flight time in seconds
  const saved = editor.anim.frame;
  // palm positions of both hands for every frame (+ one beat before/after)
  const f0 = Math.floor(start - 3 * beatF), f1 = Math.ceil(end + 3 * beatF), period = 6 * beatF;
  const palm = { l: [], r: [] };
  const tmp = new THREE.Vector3();
  for (let f = f0; f <= f1; f++) {
    // outside the animated range use the matching frame of the periodic pattern
    let fe = f;
    if (fe < start) fe += Math.ceil((start - fe) / period) * period;
    if (fe > end) fe -= Math.ceil((fe - end) / period) * period;
    evaluate(editor, fe);
    rig.updateWorldMatrix(true, true);
    for (const s of ['l', 'r']) {
      const hj = hand[s], tip = V(hj.userData.s3d.joint.tip);
      const sc = new THREE.Vector3(); hj.getWorldScale(sc);
      tmp.copy(tip).multiplyScalar(0.55).applyMatrix4(hj.matrixWorld);
      palm[s].push(tmp.clone());
    }
  }
  const palmAt = (s, f) => { const x = Math.max(f0, Math.min(f1, f)) - f0, i = Math.floor(x), u = x - i; const a = palm[s][Math.min(i, palm[s].length - 1)], b = palm[s][Math.min(i + 1, palm[s].length - 1)]; return a.clone().lerp(b, u); };
  const handOfBeat = (k) => (((k % 2) + 2) % 2 === 0 ? 'l' : 'r');
  let n = 0;
  balls.slice(0, 3).forEach((ball, j) => {
    const r = (ball.userData.s3d.params && ball.userData.s3d.params.r || 0.06) * ball.getWorldScale(new THREE.Vector3()).x;
    const keys = ball.userData.s3d.keys = ball.userData.s3d.keys.filter(k => k.f < start || k.f > end);
    for (let f = Math.round(start); f <= Math.round(end); f++) {
      const tb = (f - start) / beatF;
      // last throw of this ball: beats j, j+3, j+6, … (also before the start → endless pattern)
      const k = j + Math.floor((tb - j) / 3) * 3;
      const dt = tb - k;                                         // beats since the throw
      let p;
      const from = handOfBeat(k), to = handOfBeat(k + 1);
      if (dt < 2) {
        const P0 = palmAt(from, start + k * beatF), P1 = palmAt(to, start + (k + 2) * beatF);
        const u = dt / 2, tau = u * T;
        p = P0.clone().lerp(P1, u);
        p.y += 0.5 * g * tau * (T - tau);
      } else p = palmAt(to, f);
      p.y += r * 1.05;
      // world → local of the ball's parent
      const lp = ball.parent.worldToLocal(p.clone());
      ball.position.copy(lp);
      const cap = captureObject(ball);
      cap.rot = [0, (f * 9) % 360, 0];
      setKey(keys, f, cap, 'linear');
      n++;
    }
  });
  evaluate(editor, saved);
  editor.emit('keys');
  return n;
}

const PROC = {
  human: [
    { id: 'idle', de: 'Stehen & atmen', en: 'Idle (breathing)', loop: true, poses: () => humanPoses('idle') },
    { id: 'juggle', de: 'Jonglieren (3 Bälle)', en: 'Juggling (3 balls)', loop: true, balls: true, gen: juggleClip },
    { id: 'nod', de: 'Nicken', en: 'Nod', poses: () => humanPoses('nod') },
    { id: 'shake', de: 'Kopf schütteln', en: 'Shake head', poses: () => humanPoses('shake') },
    { id: 'cheer', de: 'Jubeln', en: 'Cheer', poses: () => humanPoses('cheer') },
    { id: 'bow', de: 'Verbeugen', en: 'Bow', poses: () => humanPoses('bow') }
  ],
  dog: [
    { id: 'walk', de: 'Gehen', en: 'Walk', loop: true, gait: 'walk' },
    { id: 'trot', de: 'Traben', en: 'Trot', loop: true, gait: 'trot' },
    { id: 'gallop', de: 'Rennen (Galopp)', en: 'Run (gallop)', loop: true, gait: 'gallop' },
    { id: 'idle', de: 'Stehen & atmen', en: 'Idle', loop: true, poses: (k) => quadPoses(k, 'idle') },
    { id: 'wag', de: 'Schwanzwedeln', en: 'Wag tail', poses: (k) => quadPoses(k, 'wag') },
    { id: 'bark', de: 'Bellen', en: 'Bark', poses: (k) => quadPoses(k, 'bark') },
    { id: 'sit', de: 'Sitz! (und aufstehen)', en: 'Sit (and get up)', poses: (k) => quadPoses(k, 'sit') },
    { id: 'lie', de: 'Platz! (hinlegen)', en: 'Lie down', poses: (k) => quadPoses(k, 'lie') },
    { id: 'jump', de: 'Springen', en: 'Jump', poses: (k) => quadPoses(k, 'jump') },
    { id: 'look', de: 'Umschauen', en: 'Look around', poses: (k) => quadPoses(k, 'look') }
  ],
  cat: [
    { id: 'walk', de: 'Schleichen', en: 'Walk', loop: true, gait: 'walk' },
    { id: 'trot', de: 'Traben', en: 'Trot', loop: true, gait: 'trot' },
    { id: 'gallop', de: 'Rennen', en: 'Run', loop: true, gait: 'gallop' },
    { id: 'idle', de: 'Stehen & atmen', en: 'Idle', loop: true, poses: (k) => quadPoses(k, 'idle') },
    { id: 'sit', de: 'Hinsetzen & aufstehen', en: 'Sit and get up', poses: (k) => quadPoses(k, 'sit') },
    { id: 'lie', de: 'Hinlegen', en: 'Lie down', poses: (k) => quadPoses(k, 'lie') },
    { id: 'stretch', de: 'Strecken & Buckel', en: 'Stretch & arch', poses: (k) => quadPoses(k, 'stretch') },
    { id: 'jump', de: 'Springen', en: 'Jump', poses: (k) => quadPoses(k, 'jump') },
    { id: 'look', de: 'Umschauen', en: 'Look around', poses: (k) => quadPoses(k, 'look') }
  ]
};

/** builds a clip (same format as the mocap clips) from a gait or from key poses */
function genClip(kind, p) {
  if (p.gen) return p.gen(kind);
  const fps = 25;
  const def = RIGS[kind];
  const keys = def.bones.map(b => b.key);
  const scale = kind === 'cat' ? 0.52 : 1;
  const rot = Object.fromEntries(keys.map(k => [k, []])), root = [];
  if (p.gait) {
    const g = QUAD_GAITS[p.gait];
    const dur = g.dur * (kind === 'cat' ? 0.85 : 1);
    const n = Math.round(dur * fps);
    for (let i = 0; i < n; i++) {
      const fr = quadFrame(kind, g, i / n, scale);
      for (const k of keys) rot[k].push((fr.rot[k] || [0, 0, 0]).map(v => Math.round(v * 10) / 10));
      root.push([0, fr.root[1] * scale, g.move * dur * scale * i / n].map(v => Math.round(v * 1e4) / 1e4));
    }
    return { id: p.id, fps, n, loop: true, move: [0, 0, Math.round(g.move * dur * scale * 1e4) / 1e4], root, rot };
  }
  const poses = p.poses(kind);
  const T = poses[poses.length - 1][0];
  const n = Math.max(2, Math.round(T * fps) + (p.loop ? 0 : 1));
  const get = (pose, k) => (pose.rot[k] || [0, 0, 0]);
  for (let i = 0; i < n; i++) {
    const t = i / fps;
    let a = 0; while (a < poses.length - 2 && poses[a + 1][0] <= t) a++;
    const [t0, p0] = poses[a], [t1, p1] = poses[Math.min(a + 1, poses.length - 1)];
    const u = t1 > t0 ? sm(Math.max(0, Math.min(1, (t - t0) / (t1 - t0)))) : 0;
    for (const k of keys) rot[k].push(get(p0, k).map((v, c) => Math.round((v + (get(p1, k)[c] - v) * u) * 10) / 10));
    root.push(p0.root.map((v, c) => Math.round((v + (p1.root[c] - v) * u) * scale * 1e4) / 1e4));
  }
  return { id: p.id, fps, n, loop: !!p.loop, move: [0, 0, 0], root, rot };
}
