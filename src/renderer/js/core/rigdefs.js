/* Slaxx3D – skeleton templates (pure data, also used by tools/anim).
   Units: meters. Y is up, the character looks along +Z, its left side is +X.
   Every bone: key, German/English name, parent key, pos (relative to the parent joint), tip (bone end, local),
   kind (ball|hinge), axis/min/max for hinges. In the rest pose all joint rotations are 0.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */

const B = (key, de, en, parent, pos, tip, kind = 'ball', axis = 'x', min = -360, max = 360) => ({ key, de, en, parent, pos, tip, kind, axis, min, max });

function mirror(list) {
  const out = [];
  for (const b of list) {
    if (!b.key.endsWith('_l')) { out.push(b); continue; }
    out.push(b);
    out.push(Object.assign({}, b, {
      key: b.key.replace(/_l$/, '_r'), de: b.de.replace(/ L$/, ' R'), en: b.en.replace(/ L$/, ' R'),
      parent: b.parent && b.parent.endsWith('_l') ? b.parent.replace(/_l$/, '_r') : b.parent,
      pos: [-b.pos[0], b.pos[1], b.pos[2]], tip: [-b.tip[0], b.tip[1], b.tip[2]]
    }));
  }
  return out;
}

/* ---------------- human ---------------- */
const HUMAN = mirror([
  B('hips', 'Hüfte', 'Hips', null, [0, 0.95, 0], [0, 0.12, 0]),
  B('spine', 'Bauch', 'Spine', 'hips', [0, 0.12, 0], [0, 0.17, 0]),
  B('chest', 'Brust', 'Chest', 'spine', [0, 0.17, 0], [0, 0.22, 0]),
  B('neck', 'Hals', 'Neck', 'chest', [0, 0.22, 0], [0, 0.08, 0.01]),
  B('head', 'Kopf', 'Head', 'neck', [0, 0.08, 0.01], [0, 0.2, 0]),
  B('shoulder_l', 'Schulter L', 'Shoulder L', 'chest', [0.03, 0.17, 0], [0.17, 0, 0]),
  B('upperarm_l', 'Oberarm L', 'Upper arm L', 'shoulder_l', [0.17, 0, 0], [0, -0.28, 0]),
  B('forearm_l', 'Unterarm L', 'Forearm L', 'upperarm_l', [0, -0.28, 0], [0, -0.25, 0], 'hinge', 'x', -160, 0),
  B('hand_l', 'Hand L', 'Hand L', 'forearm_l', [0, -0.25, 0], [0, -0.17, 0]),
  B('thigh_l', 'Oberschenkel L', 'Thigh L', 'hips', [0.1, -0.02, 0], [0, -0.44, 0]),
  B('shin_l', 'Schienbein L', 'Shin L', 'thigh_l', [0, -0.44, 0], [0, -0.42, 0], 'hinge', 'x', 0, 160),
  B('foot_l', 'Fuß L', 'Foot L', 'shin_l', [0, -0.42, 0], [0, -0.06, 0.16])
]);

/* ---------------- four-legged animals (dog; the cat is a scaled variant with a longer tail) ---------------- */
function quadruped(s, o) {
  const S = (v) => v.map(x => Math.round(x * s * 10000) / 10000);
  const list = [
    B('hips', 'Becken', 'Pelvis', null, S([0, o.hipY, -o.body / 2]), S([0, 0.02, o.body * 0.36])),
    B('spine', 'Rücken', 'Back', 'hips', S([0, 0.02, o.body * 0.36]), S([0, 0.01, o.body * 0.36])),
    B('chest', 'Brust', 'Chest', 'spine', S([0, 0.01, o.body * 0.36]), S([0, 0.02, o.body * 0.24])),
    B('neck', 'Hals', 'Neck', 'chest', S([0, 0.02, o.body * 0.24]), S([0, o.neck, o.neck * 0.6])),
    B('head', 'Kopf', 'Head', 'neck', S([0, o.neck, o.neck * 0.6]), S([0, -0.02, o.head])),
    B('jaw', 'Maul', 'Jaw', 'head', S([0, -0.035, o.head * 0.2]), S([0, -0.01, o.head * 0.72]), 'hinge', 'x', -5, 40),
    B('shoulder_l', 'Schulter L', 'Shoulder L', 'chest', S([0.085, -0.02, o.body * 0.04]), S([0, -0.13, -0.03])),
    B('upperarm_l', 'Oberarm L', 'Upper arm L', 'shoulder_l', S([0, -0.13, -0.03]), S([0, -0.15, 0.02])),
    B('forearm_l', 'Unterarm L', 'Forearm L', 'upperarm_l', S([0, -0.15, 0.02]), S([0, -0.18, 0]), 'hinge', 'x', -40, 130),
    B('paw_l', 'Vorderpfote L', 'Front paw L', 'forearm_l', S([0, -0.18, 0]), S([0, -0.05, 0.05])),
    B('thigh_l', 'Oberschenkel L', 'Thigh L', 'hips', S([0.08, -0.03, 0]), S([0, -0.17, 0.07])),
    B('shin_l', 'Unterschenkel L', 'Lower leg L', 'thigh_l', S([0, -0.17, 0.07]), S([0, -0.17, -0.09]), 'hinge', 'x', -60, 160),
    B('hock_l', 'Sprunggelenk L', 'Hock L', 'shin_l', S([0, -0.17, -0.09]), S([0, -0.12, 0.01])),
    B('hpaw_l', 'Hinterpfote L', 'Hind paw L', 'hock_l', S([0, -0.12, 0.01]), S([0, -0.01, 0.05]))
  ];
  let parent = 'hips', pos = [0, 0.03, -0.04];
  for (let i = 0; i < o.tail.length; i++) {
    const tip = o.tail[i];
    list.push(B('tail' + (i + 1), 'Schwanz ' + (i + 1), 'Tail ' + (i + 1), parent, S(pos), S(tip)));
    parent = 'tail' + (i + 1); pos = tip;
  }
  return mirror(list);
}
const DOG = quadruped(1, { hipY: 0.52, body: 0.5, neck: 0.13, head: 0.2, tail: [[0, 0.04, -0.09], [0, 0.03, -0.09], [0, 0.02, -0.08]] });
const CAT = quadruped(0.52, { hipY: 0.52, body: 0.62, neck: 0.1, head: 0.17, tail: [[0, 0.02, -0.11], [0, 0.05, -0.1], [0, 0.07, -0.08], [0, 0.07, -0.05], [0, 0.04, 0.0]] });

export const RIGS = {
  human: { de: 'Mensch', en: 'Human', icon: 'human', bones: HUMAN },
  cat: { de: 'Katze', en: 'Cat', icon: 'cat', bones: CAT },
  dog: { de: 'Hund', en: 'Dog', icon: 'dog', bones: DOG }
};
export const RIG_ORDER = ['human', 'cat', 'dog'];
