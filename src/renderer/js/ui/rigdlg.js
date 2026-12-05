/* Slaxx3D – skeleton UI: inspector section, "bind model" dialog and "animation" dialog.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import { h, ic, modal, numField, selectField, toggle, row, slider, toast } from './dom.js';
import { t, getLang } from '../i18n.js';
import { isS3D, MESH_TYPES, typeNameKey } from '../core/objects.js';
import { RIGS, rigOf, isRig, rigJoints, fitRig, bindRig, unbindRig, unbindMesh, boundCount, restPose, tPose, mirrorPose, setBonesVisible, listAnims, loadClip, applyClip, bindSkins, juggleBalls } from '../core/rigs.js';

import { captureObject } from '../core/animation.js';

const L = (o) => (getLang() === 'de' ? o.de : o.en);

/* ---------------- inspector ---------------- */
export function rigSection(app, o) {
  const ed = app.editor;
  const s = o.userData.s3d;
  if (s.skin) {
    const rig = ed.find(s.skin.rig);
    const sec = h('div', { class: 'sec rig-sec' }, h('div', { class: 'sec-title' }, ic('bone'), t('rig.title')));
    sec.append(h('div', { class: 'note' }, t('rig.skinned', { n: rig ? rig.name : '?' })));
    sec.append(h('div', { class: 'keybar' },
      rig ? h('button', { class: 'btn sm', onclick: () => ed.select([rig]) }, ic('bone'), t('rig.selectRig')) : null,
      rig ? h('button', { class: 'btn sm', onclick: () => animDialog(app, rig) }, ic('play'), t('rig.anim')) : null,
      h('button', { class: 'btn sm', onclick: () => { const n = unbindMesh(ed, o); bindSkins(ed); ed.emit('hierarchy'); ed.select([n]); ed.commit('unbind'); toast(t('rig.unbound', { n: 1 })); } }, ic('x'), t('rig.unbindOne'))));
    return sec;
  }
  const rig = rigOf(o);
  if (!rig) return null;
  const kind = rig.userData.s3d.rig.kind;
  const def = RIGS[kind];
  const bound = boundCount(ed, rig);
  const sec = h('div', { class: 'sec rig-sec' }, h('div', { class: 'sec-title' }, ic('bone'), t('rig.title') + ' · ' + L(def)));
  const pose = (fn, label) => () => {
    const joints = [...rigJoints(rig).values()];
    const before = new Map(joints.map(j => [j, captureObject(j)]));
    fn();
    ed.autoKey(joints, before);
    ed.commit(label); ed.emit('object', o); app.viewport.needsRender = true; app.inspector.build();
  };
  sec.append(h('div', { class: 'keybar' },
    h('button', { class: 'btn sm primary', 'data-tip': t('rig.bindTip'), onclick: () => bindDialog(app, rig) }, ic('link'), t('rig.bind')),
    h('button', { class: 'btn sm primary', 'data-tip': t('rig.animTip'), onclick: () => animDialog(app, rig) }, ic('play'), t('rig.anim'))));
  sec.append(h('div', { class: 'note' }, bound ? t('rig.boundN', { n: bound }) : t('rig.noneBound')));
  sec.append(h('div', { class: 'keybar', style: { marginTop: '6px' } },
    h('button', { class: 'btn sm', 'data-tip': t('rig.restTip'), onclick: pose(() => restPose(rig), 'rest') }, t('rig.rest')),
    kind === 'human' ? h('button', { class: 'btn sm', 'data-tip': t('rig.tposeTip'), onclick: pose(() => tPose(rig), 'tpose') }, t('rig.tpose')) : null,
    h('button', { class: 'btn sm', 'data-tip': t('rig.mirrorTip'), onclick: pose(() => mirrorPose(rig, 'l'), 'mirror') }, t('rig.mirror'))));
  sec.append(row(t('rig.showBones'), toggle({ value: rig.userData.s3d.rig.show !== false, onChange: (v) => { setBonesVisible(rig, v); ed.commit('bones'); app.viewport.needsRender = true; } })));
  if (o === rig) sec.append(h('button', { class: 'btn sm full', onclick: () => selectBone(app, rig, 'hips') }, ic('bone'), t('rig.selectHips')));
  if (bound) sec.append(h('button', { class: 'btn sm full', style: { marginTop: '6px' }, onclick: () => { const n = unbindRig(ed, rig); ed.commit('unbind'); toast(t('rig.unbound', { n })); app.inspector.build(); } }, ic('x'), t('rig.unbindAll')));
  sec.append(h('div', { class: 'note' }, t('rig.hint')));
  return sec;
}
function selectBone(app, rig, key) { const j = rigJoints(rig).get(key); if (j) app.editor.select([j]); }

/* ---------------- bind dialog ---------------- */
function hasMesh(o) { let m = false; o.traverse(c => { if (isS3D(c) && MESH_TYPES.has(c.userData.s3d.type)) m = true; }); return m; }

export function bindDialog(app, rig) {
  const ed = app.editor;
  const cands = ed.root.children.filter(o => isS3D(o) && o !== rig && !isRig(o) && hasMesh(o) && !(o.userData.s3d.type === 'plane' && o.scale.x * (o.userData.s3d.params.w || 1) > 6));
  const sel = new Set(ed.selection.filter(o => o !== rig && !rigOf(o)).map(o => { let p = o; while (p.parent && p.parent !== ed.root) p = p.parent; return p; }));
  const picked = new Set(cands.filter(c => sel.has(c)));
  const st = { fit: boundCount(ed, rig) === 0, mode: 'auto' };
  const list = h('div', { class: 'rig-list' });
  const draw = () => {
    list.innerHTML = '';
    if (!cands.length) list.append(h('div', { class: 'note' }, t('rig.noModels')));
    for (const c of cands) {
      const cb = h('input', { type: 'checkbox', checked: picked.has(c) || null });
      cb.onchange = () => { if (cb.checked) picked.add(c); else picked.delete(c); };
      let n = 0; c.traverse(x => { if (isS3D(x) && MESH_TYPES.has(x.userData.s3d.type)) n++; });
      list.append(h('label', { class: 'rig-item' }, cb, ic(c.userData.s3d.type === 'group' ? 'group' : 'box'), h('span', {}, c.name || t(typeNameKey(c.userData.s3d.type))), h('small', {}, t('rig.parts', { n }))));
    }
  };
  draw();
  const body = h('div', {},
    h('div', { class: 'note', style: { marginBottom: '10px' } }, t('rig.bindIntro')),
    h('div', { class: 'sec-title' }, t('rig.which')), list,
    h('div', { class: 'keybar', style: { margin: '6px 0 12px' } },
      h('button', { class: 'btn sm', type: 'button', onclick: () => { cands.forEach(c => picked.add(c)); draw(); } }, t('rig.all')),
      h('button', { class: 'btn sm', type: 'button', onclick: () => { picked.clear(); draw(); } }, t('rig.none'))),
    row(t('rig.fit'), toggle({ value: st.fit, onChange: (v) => { st.fit = v; } })),
    h('div', { class: 'note' }, t('rig.fitHint')),
    row(t('rig.mode'), selectField({ value: st.mode, options: [{ value: 'auto', label: t('rig.modeAuto') }, { value: 'rigid', label: t('rig.modeRigid') }, { value: 'skin', label: t('rig.modeSkin') }], onChange: (v) => { st.mode = v; } })),
    h('div', { class: 'note' }, t('rig.modeHint')));
  modal({
    title: t('rig.bindTitle'), iconName: 'link', body, cls: 'wide',
    buttons: ['grow', { label: t('ui.cancel') }, { label: t('rig.bindGo'), icon: 'check', cls: 'primary', action: () => {
      const targets = [...picked];
      if (!targets.length) { toast(t('rig.pickSome'), 'err'); return false; }
      if (st.fit) fitRig(ed, rig, targets);
      const r = bindRig(ed, rig, targets, st.mode);
      ed.select([rig]);
      ed.commit('bind');
      app.viewport.needsRender = true;
      toast(t('rig.boundRes', { r: r.rigid, s: r.skin }), 'ok', 4000);
      app.tutEvents && app.tutEvents.add('bind');
    } }]
  });
}

/* ---------------- animation dialog ---------------- */
export async function animDialog(app, rig) {
  const ed = app.editor;
  const kind = rig.userData.s3d.rig.kind;
  const anims = await listAnims(kind);
  const st = { id: anims[0] && anims[0].id, start: ed.anim.frame, repeat: 4, speed: 1, inPlace: false, replace: true };
  const grid = h('div', { class: 'anim-grid' });
  const params = h('div', {});
  const draw = () => {
    grid.innerHTML = '';
    for (const a of anims) {
      const secs = a.n ? (a.n / (a.fps || 25)) : null;
      const el = h('div', { class: 'anim-card' + (st.id === a.id ? ' active' : '') },
        ic(a.loop ? 'loop' : 'play'), h('b', {}, L(a)),
        h('small', {}, [a.mocap ? t('rig.mocap') : t('rig.proc'), a.loop ? t('rig.loop') : (secs ? secs.toFixed(1) + ' s' : '')].filter(Boolean).join(' · ')));
      el.onclick = () => { st.id = a.id; draw(); };
      el.ondblclick = () => { st.id = a.id; go().then(close); };
      grid.append(el);
    }
    drawParams();
  };
  const drawParams = () => {
    params.innerHTML = '';
    const a = anims.find(x => x.id === st.id) || {};
    params.append(row(t('rig.start'), numField({ value: st.start, axis: 'd', label: 'F', min: 0, int: true, step: 1, onChange: (v) => { st.start = v; } })));
    if (a.loop) params.append(row(t('rig.repeat'), numField({ value: st.repeat, axis: 'd', label: '×', min: 1, max: 200, int: true, step: 1, onChange: (v) => { st.repeat = v; } })));
    params.append(row(t('rig.speed'), slider({ value: st.speed, min: 0.25, max: 3, step: 0.05, prec: 2, unit: '×', onChange: (v) => { st.speed = v; } })));
    params.append(row(t('rig.inPlace'), toggle({ value: st.inPlace, onChange: (v) => { st.inPlace = v; } })));
    params.append(h('div', { class: 'note' }, t('rig.inPlaceHint')));
    params.append(row(t('rig.replace'), toggle({ value: st.replace, onChange: (v) => { st.replace = v; } })));
    if (a.src) params.append(h('div', { class: 'note' }, t('rig.source', { s: a.src })));
    if (a.balls) {
      const b = findBalls();
      params.append(h('div', { class: 'note', style: { color: b.length ? '' : 'var(--danger)' } }, b.length ? t('rig.balls', { n: b.map(x => x.name).join(', ') }) : t('rig.noBalls')));
    }
  };
  // juggling balls: selected spheres, else spheres called "Ball…", else the smallest free spheres
  function findBalls() {
    const free = (o) => o.userData.s3d.type === 'sphere' && !rigOf(o) && !o.userData.s3d.skin;
    let b = ed.selection.filter(free);
    if (!b.length) b = ed.objects().filter(o => free(o) && /ball/i.test(o.name || ''));
    if (!b.length) b = ed.objects().filter(o => free(o) && o.userData.s3d.params.r * o.scale.x <= 0.2).sort((x, y) => x.userData.s3d.params.r - y.userData.s3d.params.r);
    return b.slice(0, 3);
  }
  draw();
  const body = h('div', { class: 'path-dlg' },
    h('div', {}, h('div', { class: 'sec-title' }, t('rig.anims', { n: L(RIGS[kind]) })), grid),
    h('div', { class: 'path-params' }, h('div', { class: 'sec-title' }, t('path.settings')), params,
      h('button', { class: 'btn sm full', type: 'button', style: { marginTop: '14px' }, onclick: () => { clearAnim(ed, rig); ed.commit('clearanim'); toast(t('rig.cleared')); } }, ic('trash'), t('rig.clear'))));
  const m = modal({
    title: t('rig.animTitle'), iconName: 'play', body, cls: 'xwide',
    buttons: ['grow', { label: t('ui.cancel') }, { label: t('rig.animGo'), icon: 'check', cls: 'primary', action: () => { go(); } }]
  });
  const close = () => m.close();
  async function go() {
    const clip = await loadClip(kind, st.id);
    const end = applyClip(ed, rig, clip, { start: st.start, repeat: st.repeat, speed: st.speed, inPlace: st.inPlace, replace: st.replace });
    if (clip.balls) juggleBalls(ed, rig, findBalls(), { start: st.start, end, speed: st.speed });
    ed.setFrame(st.start, { force: true });
    ed.commit('anim');
    app.timeline.fit();
    const a = anims.find(x => x.id === st.id);
    app.status(t('rig.applied', { n: L(a), a: st.start, b: end }), 'ok');
    app.tutEvents && app.tutEvents.add('anim');
    return end;
  }
}

export function clearAnim(ed, rig) {
  for (const j of rigJoints(rig).values()) j.userData.s3d.keys = [];
  restPose(rig);
  ed.emit('keys');
}

export { RIGS };
