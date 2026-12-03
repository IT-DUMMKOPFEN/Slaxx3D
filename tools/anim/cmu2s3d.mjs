/* Slaxx3D – converts CMU motion capture (BVH, cgspeed conversion) to Slaxx3D human-skeleton clips.
   Usage: node tools/anim/cmu2s3d.mjs <cmu-mocap-dir>
   Retargeting: every Slaxx3D bone is aligned to the direction of the matching CMU bone (plus a second
   direction for the twist), solved top-down. Elbows/knees become pure hinge rotations.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from '../../src/renderer/vendor/three/three.module.js';
import { RIGS } from '../../src/renderer/js/core/rigdefs.js';

const SRC = process.argv[2] || '/tmp/cmu';
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../src/renderer/anims/human');
const FPS = 25;

/* id, file, [from, to] seconds (to < 0: until end), loop (walk cycle search), German, English */
const CLIPS = [
  ['walk', '016/16_15.bvh', [0.5, -1], 'loop', 'Gehen', 'Walk'],
  ['jog', '016/16_35.bvh', [0.3, -1], 'loop', 'Joggen', 'Jog'],
  ['run', '009/09_01.bvh', [0.1, -1], 'loop', 'Rennen', 'Run'],
  ['jump', '016/16_01.bvh', [0.1, -1], '', 'Hochspringen', 'Jump'],
  ['longjump', '016/16_05.bvh', [0.1, -1], '', 'Weitsprung', 'Long jump'],
  ['jacks', '013/13_29.bvh', [0.1, 9], '', 'Hampelmann', 'Jumping jacks'],
  ['wave', '013/13_26.bvh', [0.1, 12], '', 'Winken', 'Wave'],
  ['box', '002/02_05.bvh', [0.1, 12], '', 'Boxen', 'Boxing'],
  ['dance', '005/05_02.bvh', [0.1, 14], '', 'Tanzen', 'Dance'],
  ['sit', '013/13_01.bvh', [0.1, -1], '', 'Hinsetzen & aufstehen', 'Sit down & stand up'],
  ['kick', '010/10_01.bvh', [0.1, -1], '', 'Ball schießen', 'Kick'],
  ['stretch', '042/42_01.bvh', [0.1, 16], '', 'Dehnen', 'Stretch'],
  ['cartwheel', '049/49_06.bvh', [0.1, -1], '', 'Rad schlagen', 'Cartwheel']
];
const ONLY = process.argv[3] ? process.argv[3].split(',') : null;

/* ---------------- BVH ---------------- */
function parseBVH(txt) {
  const tok = txt.split(/\s+/).filter(Boolean);
  let i = 0;
  const joints = [];
  const readJoint = (parent) => {
    const type = tok[i++]; // ROOT | JOINT | End
    let name;
    if (type === 'End') { i++; name = (parent ? parent.name : '') + '_End'; } else name = tok[i++];
    const j = { name, parent, offset: [0, 0, 0], channels: [], children: [], end: type === 'End' };
    i++; // {
    while (tok[i] !== '}') {
      const t = tok[i++];
      if (t === 'OFFSET') { j.offset = [+tok[i++], +tok[i++], +tok[i++]]; }
      else if (t === 'CHANNELS') { const n = +tok[i++]; for (let k = 0; k < n; k++) j.channels.push(tok[i++]); }
      else if (t === 'JOINT' || t === 'End') { i--; j.children.push(readJoint(j)); }
    }
    i++; // }
    joints.push(j);
    return j;
  };
  while (tok[i] !== 'ROOT') i++;
  const root = readJoint(null);
  while (tok[i] !== 'Frames:') i++;
  const nFrames = +tok[i + 1];
  const dt = +tok[i + 4];
  i += 5;
  const order = [];
  const walk = (j) => { order.push(j); j.children.forEach(walk); };
  walk(root);
  const nCh = order.reduce((a, j) => a + j.channels.length, 0);
  const frames = [];
  for (let f = 0; f < nFrames; f++) { frames.push(tok.slice(i, i + nCh).map(Number)); i += nCh; }
  return { root, order, frames, dt };
}

/** world positions + world quaternions of all joints for one frame */
function fk(bvh, vals) {
  const pos = {}, quat = {};
  let c = 0;
  const e = new THREE.Euler(), q = new THREE.Quaternion();
  for (const j of bvh.order) {
    const local = new THREE.Vector3(...j.offset);
    const lq = new THREE.Quaternion();
    for (const ch of j.channels) {
      const v = vals[c++];
      if (ch === 'Xposition') local.x = v; else if (ch === 'Yposition') local.y = v; else if (ch === 'Zposition') local.z = v;
      else {
        const ax = ch[0] === 'X' ? new THREE.Vector3(1, 0, 0) : ch[0] === 'Y' ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
        lq.multiply(q.setFromAxisAngle(ax, v * Math.PI / 180));
      }
    }
    if (j.parent) {
      const pq = quat[j.parent.name];
      pos[j.name] = local.applyQuaternion(pq).add(pos[j.parent.name]);
      quat[j.name] = pq.clone().multiply(lq);
    } else { pos[j.name] = local; quat[j.name] = lq; }
  }
  return { pos, quat };
}

/* ---------------- retarget setup ---------------- */
const bones = RIGS.human.bones;
const byKey = Object.fromEntries(bones.map(b => [b.key, b]));
const V = (a) => new THREE.Vector3(...a);
const X = V([1, 0, 0]), Z = V([0, 0, 1]), Y = V([0, 1, 0]);
/* key: [from, to, twistBone, cmuRestSecondary, myRestSecondary, mode]
   from/to: CMU joints (direction), or functions; secondary vectors = the same anatomical direction in the CMU T-pose and in our rest pose */
const MAP = {
  // torso, head, shoulders and feet stand like ours in the CMU T-pose → copy the change of orientation (delta)
  hips: { delta: 'Hips' },
  spine: { delta: 'Spine' },
  chest: { delta: 'Spine1' },
  neck: { delta: 'Neck' },
  head: { delta: 'Head' },
  shoulder_l: { delta: 'LeftShoulder' },
  shoulder_r: { delta: 'RightShoulder' },
  foot_l: { delta: 'LeftFoot' },
  foot_r: { delta: 'RightFoot' },
  // arms hang down in our rest pose but are horizontal in the T-pose → follow the bone directions
  upperarm_l: { a: 'LeftArm', b: 'LeftForeArm', twist: 'LeftArm', cs: Z, my: Z, bend: ['LeftForeArm', 'LeftHand'] },
  upperarm_r: { a: 'RightArm', b: 'RightForeArm', twist: 'RightArm', cs: Z, my: Z, bend: ['RightForeArm', 'RightHand'] },
  forearm_l: { a: 'LeftForeArm', b: 'LeftHand', hinge: true },
  forearm_r: { a: 'RightForeArm', b: 'RightHand', hinge: true },
  hand_l: { a: 'LeftHand', b: 'LeftHandIndex1', twist: 'LeftHand', cs: V([0, -1, 0]), my: V([-1, 0, 0]) },
  hand_r: { a: 'RightHand', b: 'RightHandIndex1', twist: 'RightHand', cs: V([0, -1, 0]), my: V([1, 0, 0]) },
  thigh_l: { a: 'LeftUpLeg', b: 'LeftLeg', twist: 'LeftUpLeg', cs: V([0, 0, -1]), my: V([0, 0, -1]), bend: ['LeftLeg', 'LeftFoot'] },
  thigh_r: { a: 'RightUpLeg', b: 'RightLeg', twist: 'RightUpLeg', cs: V([0, 0, -1]), my: V([0, 0, -1]), bend: ['RightLeg', 'RightFoot'] },
  shin_l: { a: 'LeftLeg', b: 'LeftFoot', hinge: true },
  shin_r: { a: 'RightLeg', b: 'RightFoot', hinge: true }
};

const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4();
/** rotation that maps (p0, s0) onto (p1, s1) */
function align(p0, s0, p1, s1) {
  const basis = (p, s) => {
    const a = p.clone().normalize();
    const b = s.clone().sub(a.clone().multiplyScalar(s.dot(a)));
    if (b.lengthSq() < 1e-8) b.copy(Math.abs(a.y) < 0.9 ? Y : X).sub(a.clone().multiplyScalar((Math.abs(a.y) < 0.9 ? Y : X).dot(a)));
    b.normalize();
    const c = a.clone().cross(b);
    return new THREE.Matrix4().makeBasis(a, b, c);
  };
  const m0 = basis(p0, s0), m1 = basis(p1, s1);
  return new THREE.Quaternion().setFromRotationMatrix(m1.multiply(m0.transpose()));
}

function retarget(bvh, from, to) {
  const rest = fk(bvh, bvh.frames[0]); // T-pose
  const restQ = rest.quat;
  // scale: CMU hip→ankle vs ours
  const myLeg = Math.abs(byKey.thigh_l.pos[1]) + Math.abs(byKey.shin_l.pos[1]) + Math.abs(byKey.foot_l.pos[1]);
  const cmuLeg = rest.pos.LeftUpLeg.distanceTo(rest.pos.LeftLeg) + rest.pos.LeftLeg.distanceTo(rest.pos.LeftFoot) + Math.abs(rest.pos.Hips.y - rest.pos.LeftUpLeg.y);
  const scale = myLeg / cmuLeg;
  const out = [];
  const step = 1 / FPS;
  const dur = (bvh.frames.length - 1) * bvh.dt;
  const t1 = to < 0 ? dur : Math.min(dur, to);
  for (let t = Math.max(from, bvh.dt); t <= t1 + 1e-6; t += step) {
    // interpolate BVH frames linearly in channel space would break angles; nearest frame is fine at 120 fps
    const fi = Math.min(bvh.frames.length - 1, Math.round(t / bvh.dt));
    const { pos: P, quat: Q } = fk(bvh, bvh.frames[fi]);
    const Qw = {}, rot = {};
    for (const b of bones) {
      const m = MAP[b.key];
      const parentQ = b.parent ? Qw[b.parent] : new THREE.Quaternion();
      if (m.delta) {
        const q = Q[m.delta].clone().multiply(restQ[m.delta].clone().invert());
        Qw[b.key] = q;
        rot[b.key] = parentQ.clone().invert().multiply(q);
        continue;
      }
      const prim = P[m.b].clone().sub(P[m.a]);
      const myPrim = V(b.tip);
      let q;
      if (m.hinge) {
        const v = prim.clone().normalize().applyQuaternion(parentQ.clone().invert());
        let th = Math.atan2(-v.z, -v.y) * 180 / Math.PI;
        th = Math.min(b.max, Math.max(b.min, th));
        const lq = new THREE.Quaternion().setFromAxisAngle(X, th * Math.PI / 180);
        Qw[b.key] = parentQ.clone().multiply(lq);
        rot[b.key] = lq;
        continue;
      }
      let sec;
      if (m.sec) sec = m.sec(P);
      else {
        const delta = Q[m.twist].clone().multiply(restQ[m.twist].clone().invert());
        sec = m.cs.clone().applyQuaternion(delta);
        if (m.bend) {
          const d2 = P[m.bend[1]].clone().sub(P[m.bend[0]]).normalize();
          const pn = prim.clone().normalize();
          const perp = d2.clone().sub(pn.clone().multiplyScalar(d2.dot(pn)));
          const w = THREE.MathUtils.smoothstep(perp.length(), 0.12, 0.45);
          const sp = sec.clone().sub(pn.clone().multiplyScalar(sec.dot(pn))).normalize();
          sec = sp.multiplyScalar(1 - w).add(perp.normalize().multiplyScalar(w));
        }
      }
      q = align(myPrim, m.my, prim, sec);
      Qw[b.key] = q;
      rot[b.key] = parentQ.clone().invert().multiply(q);
    }
    const hp = P.Hips.clone().multiplyScalar(scale);
    out.push({ rot, Qw, hips: hp });
  }
  return out;
}

/** forward kinematics of our rig → world position of a bone tip */
function tipWorld(frame, key, hipsPos) {
  const chain = [];
  for (let b = byKey[key]; b; b = b.parent ? byKey[b.parent] : null) chain.unshift(b);
  let p = hipsPos.clone(), q = new THREE.Quaternion();
  for (let i = 0; i < chain.length; i++) {
    const b = chain[i];
    if (i > 0) p.add(V(b.pos).applyQuaternion(q));
    q = q.clone().multiply(frame.rot[b.key]);
  }
  return p.add(V(byKey[key].tip).applyQuaternion(q));
}

function yawOf(v) { return Math.atan2(v.x, v.z); }

function finish(frames, loop) {
  // facing / travel direction → +Z, start at x=z=0
  let yaw;
  if (loop) yaw = yawOf(frames[frames.length - 1].hips.clone().sub(frames[0].hips));
  else { const f0 = frames[0]; const fwd = V([0, 0, 1]).applyQuaternion(f0.Qw.hips); yaw = yawOf(fwd); }
  const ry = new THREE.Quaternion().setFromAxisAngle(Y, -yaw);
  const o = frames[0].hips.clone();
  for (const f of frames) {
    f.hips.sub(new THREE.Vector3(o.x, 0, o.z)).applyQuaternion(ry);
    f.rot.hips = ry.clone().multiply(f.rot.hips);
  }
  // ground: lowest foot point over the clip = 0
  let minY = Infinity;
  for (const f of frames) for (const k of ['foot_l', 'foot_r']) {
    const p = tipWorld(f, k, f.hips); const heel = tipWorld(f, k.replace('foot', 'shin'), f.hips);
    minY = Math.min(minY, p.y, heel.y - 0.05);
  }
  for (const f of frames) f.hips.y -= minY;
  return frames;
}

/** finds the best repeating window (one gait cycle) */
function cutLoop(frames) {
  const keys = ['thigh_l', 'thigh_r', 'shin_l', 'shin_r', 'upperarm_l', 'upperarm_r', 'forearm_l', 'forearm_r', 'spine', 'chest'];
  const dist = (a, b) => {
    let d = 0;
    for (const k of keys) d += 1 - Math.abs(a.rot[k].dot(b.rot[k]));
    d += Math.abs(a.hips.y - b.hips.y) * 4;
    return d;
  };
  let best = null;
  const n = frames.length;
  for (let i = 2; i < n - 20; i++) for (let L = Math.round(FPS * 0.55); L <= Math.round(FPS * 1.6) && i + L < n - 1; L++) {
    const d = dist(frames[i], frames[i + L]) + dist(frames[i + 1], frames[i + L + 1]);
    if (!best || d < best.d) best = { i, L, d };
  }
  const seg = frames.slice(best.i, best.i + best.L + 1); // inclusive end = start of next cycle
  return { seg, info: best };
}

/* ---------------- output ---------------- */
const R1 = (v) => Math.round(v * 10) / 10, R3 = (v) => Math.round(v * 1000) / 1000;
function toClip(frames, meta, loop) {
  const keys = bones.map(b => b.key);
  const eul = {};
  for (const k of keys) {
    const arr = [];
    let prev = null;
    for (const f of frames) {
      const e = new THREE.Euler().setFromQuaternion(f.rot[k], 'XYZ');
      let v = [e.x, e.y, e.z].map(x => x * 180 / Math.PI);
      if (prev) v = v.map((x, i) => { while (x - prev[i] > 180) x -= 360; while (x - prev[i] < -180) x += 360; return x; });
      arr.push(v); prev = v;
    }
    eul[k] = arr;
  }
  const rest = byKey.hips.pos;
  let move = [0, 0, 0];
  let n = frames.length;
  if (loop) {
    // last frame == first frame of the next cycle → remove the seam error linearly, then drop it
    const last = n - 1;
    for (const k of keys) {
      const a = eul[k][0], b = eul[k][last];
      const d = b.map((x, i) => { let v = x - a[i]; v -= Math.round(v / 360) * 360; return v; });
      const off = b.map((x, i) => x - a[i] - d[i]);
      for (let f = 0; f <= last; f++) eul[k][f] = eul[k][f].map((x, i) => x - d[i] * f / last - (f === last ? off[i] : 0));
    }
    const h0 = frames[0].hips, h1 = frames[last].hips;
    move = [h1.x - h0.x, 0, h1.z - h0.z].map(R3);
    const dy = h1.y - h0.y;
    frames.forEach((f, i) => { f.hips.y -= dy * i / last; });
    n = last;
  }
  const clip = {
    id: meta[0], de: meta[4], en: meta[5], fps: FPS, n, loop: !!loop, move,
    src: 'CMU Graphics Lab Motion Capture Database, ' + path.basename(meta[1], '.bvh'),
    root: frames.slice(0, n).map(f => [R3(f.hips.x - rest[0]), R3(f.hips.y - rest[1]), R3(f.hips.z - rest[2])]),
    rot: Object.fromEntries(keys.map(k => [k, eul[k].slice(0, n).map(v => v.map(R1))]))
  };
  return clip;
}

fs.mkdirSync(OUT, { recursive: true });
const index = [];
for (const meta of CLIPS) {
  if (ONLY && !ONLY.includes(meta[0])) continue;
  const bvh = parseBVH(fs.readFileSync(path.join(SRC, 'data', meta[1]), 'utf8'));
  let frames = retarget(bvh, meta[2][0], meta[2][1]);
  const loop = meta[3] === 'loop';
  if (loop) { const r = cutLoop(frames); frames = r.seg; console.log(meta[0], 'loop at', r.info.i, 'len', r.info.L, 'err', r.info.d.toFixed(3)); }
  frames = finish(frames, loop);
  const clip = toClip(frames, meta, loop);
  fs.writeFileSync(path.join(OUT, meta[0] + '.json'), JSON.stringify(clip));
  index.push({ id: clip.id, de: clip.de, en: clip.en, loop: clip.loop, n: clip.n, fps: FPS, src: clip.src });
  console.log(meta[0], clip.n, 'frames', (clip.n / FPS).toFixed(1) + 's', 'move', clip.move.join(','));
}
if (!ONLY) fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(index, null, 1));
