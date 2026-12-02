/* Slaxx3D – camera path dialog (presets + own saved paths).
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import { h, ic, modal, numField, selectField, toggle, row, slider, toast } from './dom.js';
import { t } from '../i18n.js';
import { PRESETS, PRESET_ORDER, applyPath, targetInfo, loadUserPaths, saveUserPaths, capturePath } from '../core/campaths.js';
import { typeNameKey, isS3D } from '../core/objects.js';

export function cameraPathDialog(app, opts = {}) {
  const ed = app.editor;
  let cam = ed.activeCamera();
  const sel = ed.primary && ed.primary.userData.s3d.type !== 'camera' ? ed.primary : null;
  const st = {
    preset: opts.preset || 'orbit', custom: null, target: sel ? sel.userData.s3d.id : '',
    seconds: 6, start: ed.anim.start, smooth: true, dir: 1, turns: null, radius: null, height: null
  };
  const info = () => targetInfo(ed, st.target ? ed.find(st.target) : null);
  const grid = h('div', { class: 'path-grid' });
  const own = h('div', { class: 'path-grid' });
  const params = h('div', {});
  const draw = () => {
    grid.innerHTML = '';
    for (const k of PRESET_ORDER) {
      const el = h('div', { class: 'path-card' + (!st.custom && st.preset === k ? ' active' : '') });
      el.innerHTML = `<svg viewBox="0 0 56 36"><path d="${PRESETS[k].icon}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      el.append(h('b', {}, t('path.' + k)), h('small', {}, t('path.' + k + 'D')));
      el.onclick = () => { st.preset = k; st.custom = null; st.turns = null; draw(); };
      grid.append(el);
    }
    own.innerHTML = '';
    const list = loadUserPaths();
    if (!list.length) own.append(h('div', { class: 'note' }, t('path.noneSaved')));
    for (const c of list) {
      const del = h('button', { class: 'ibtn sm', type: 'button', 'data-tip': t('cmd.delete') }, ic('trash'));
      del.onclick = (e) => { e.stopPropagation(); saveUserPaths(loadUserPaths().filter(x => x.id !== c.id)); if (st.custom && st.custom.id === c.id) st.custom = null; draw(); };
      const el = h('div', { class: 'path-card own' + (st.custom && st.custom.id === c.id ? ' active' : '') }, ic('path'), h('b', {}, c.name), h('small', {}, c.seconds.toFixed(1) + ' s · ' + c.keys.length + ' Keys'), del);
      el.onclick = () => { st.custom = c; st.seconds = +c.seconds.toFixed(1); draw(); };
      own.append(el);
    }
    drawParams();
  };
  const drawParams = () => {
    params.innerHTML = '';
    const i = info();
    const objs = ed.objects().filter(o => o.userData.s3d.type !== 'camera');
    params.append(row(t('path.target'), selectField({ value: st.target, options: [{ value: '', label: t('path.sceneCenter') }].concat(objs.map(o => ({ value: o.userData.s3d.id, label: o.name || t(typeNameKey(o.userData.s3d.type)) }))), onChange: (v) => { st.target = v; st.radius = null; st.height = null; drawParams(); } })));
    params.append(row(t('path.duration'), slider({ value: st.seconds, min: 1, max: 30, hardMax: 600, step: 0.5, prec: 1, unit: 's', onChange: (v) => { st.seconds = v; } })));
    params.append(row(t('path.startFrame'), numField({ value: st.start, axis: 'd', label: 'F', min: 0, int: true, step: 1, onChange: (v) => { st.start = v; } })));
    params.append(row(t('path.distance'), numField({ value: st.radius != null ? st.radius : +i.radius.toFixed(2), axis: 'd', label: '↔', min: 0.1, step: 0.25, prec: 2, unit: 'm', onChange: (v) => { st.radius = v; } })));
    const pk = st.custom ? null : st.preset;
    if (pk && pk !== 'pan' && pk !== 'spiral' && pk !== 'rise') params.append(row(t('path.height'), numField({ value: st.height != null ? st.height : +i.height.toFixed(2), axis: 'd', label: '↕', step: 0.1, prec: 2, unit: 'm', onChange: (v) => { st.height = v; } })));
    if (pk && ['orbit', 'spiral', 'pan'].includes(pk)) params.append(row(t('path.turns'), numField({ value: st.turns || PRESETS[pk].def.turns, axis: 'd', label: '⟳', min: 0.25, max: 50, step: 0.25, prec: 2, onChange: (v) => { st.turns = v; } })));
    if (pk && ['orbit', 'spiral', 'pan', 'square'].includes(pk)) params.append(row(t('path.direction'), selectField({ value: String(st.dir), options: [{ value: '1', label: t('path.ccw') }, { value: '-1', label: t('path.cw') }], onChange: (v) => { st.dir = +v; } })));
    params.append(row(t('path.smooth'), toggle({ value: st.smooth, onChange: (v) => { st.smooth = v; } })));
    params.append(h('div', { class: 'note' }, cam ? t('path.appliesTo', { n: cam.name || t('n.camera') }) : t('path.newCam')));
  };
  const nameInp = h('input', { type: 'text', class: 'txt', placeholder: t('path.namePh'), spellcheck: 'false' });
  nameInp.addEventListener('keydown', e => e.stopPropagation());
  const saveBtn = h('button', { class: 'btn sm', type: 'button' }, ic('save'), t('path.saveCurrent'));
  saveBtn.onclick = () => {
    const c = ed.activeCamera();
    if (!c) return toast(t('msg.noCamera'), 'err');
    const p = capturePath(ed, c, nameInp.value.trim() || t('path.myPath') + ' ' + (loadUserPaths().length + 1));
    if (!p) return toast(t('path.needKeys'), 'err', 4000);
    saveUserPaths(loadUserPaths().concat([p]));
    nameInp.value = '';
    toast(t('path.saved', { n: p.name }));
    draw();
  };
  const body = h('div', { class: 'path-dlg' },
    h('div', {}, h('div', { class: 'sec-title' }, t('path.presets')), grid,
      h('div', { class: 'sec-title', style: { marginTop: '14px' } }, t('path.own')), own,
      h('div', { class: 'keybar', style: { marginTop: '8px' } }, nameInp, saveBtn), h('div', { class: 'note' }, t('path.saveHint'))),
    h('div', { class: 'path-params' }, h('div', { class: 'sec-title' }, t('path.settings')), params));
  draw();
  modal({
    title: t('path.title'), iconName: 'path', body, cls: 'xwide',
    buttons: ['grow', { label: t('ui.cancel') }, { label: t('path.apply'), icon: 'check', cls: 'primary', action: () => apply() }]
  });
  function apply() {
    if (!cam) { cam = app.addObject('camera'); }
    const target = st.target ? ed.find(st.target) : null;
    const frames = Math.max(2, Math.round(st.seconds * ed.anim.fps));
    const tg = applyPath(ed, cam, {
      preset: st.preset, custom: st.custom, target, start: st.start, frames, smooth: st.smooth, dir: st.dir,
      turns: st.turns, radius: st.radius, height: st.height, targetName: t('path.targetName')
    });
    ed.render.camera = cam.userData.s3d.id;
    ed.setFrame(st.start, { force: true });
    ed.commit('campath');
    app.timeline.fit();
    app.viewport.setView('camera');
    app.status(t('path.applied', { n: st.custom ? st.custom.name : t('path.' + st.preset) }), 'ok');
    app.emitTutorial && app.emitTutorial('campath');
    if (opts.onApplied) opts.onApplied(tg);
  }
}
