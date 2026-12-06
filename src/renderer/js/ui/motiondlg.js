/* Slaxx3D – "Motion path…" dialog: let the selected object drive along an oval, a figure eight, a rounded
   rectangle or back and forth – or chase another object on its path.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import { h, modal, numField, selectField, toggle, row, slider, toast } from './dom.js';
import { t } from '../i18n.js';
import { SHAPES, applyMotion, pathLength } from '../core/motion.js';
import { isRig } from '../core/rigs.js';

const ICONS = {
  oval: 'M6 18a22 12 0 1 0 44 0a22 12 0 1 0 -44 0',
  figure8: 'M28 18c-6-8-20-8-20 0s14 8 20 0s20-8 20 0s-14 8-20 0',
  rect: 'M12 6h32a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6z',
  line: 'M6 18h44M12 13l-6 5 6 5M44 13l6 5-6 5'
};

export function motionDialog(app) {
  const ed = app.editor;
  const obj = ed.primary;
  const bad = !obj || isRig(obj) || ['camera', 'sun', 'hemi'].includes(obj.userData.s3d.type);
  if (bad) return toast(t('mo.selectFirst'), 'err', 4000);
  const old = obj.userData.s3d.motion || {};
  const leaders = ed.objects().filter(o => o !== obj && o.userData.s3d.motion && !o.userData.s3d.motion.follow);
  const st = {
    mode: old.follow && leaders.some(l => l.userData.s3d.id === old.follow) ? 'follow' : 'path',
    shape: old.shape || 'oval', cx: old.cx != null ? old.cx : +obj.position.x.toFixed(2), cz: old.cz != null ? old.cz : +obj.position.z.toFixed(2),
    rx: old.rx || 10, rz: old.rz || 6, rotY: old.rotY || 0, speed: old.speed || 50, dir: old.dir || 1, phase: old.phase || 0,
    start: old.start != null ? old.start : ed.anim.start, seconds: old.start != null ? +((old.end - old.start) / ed.anim.fps).toFixed(1) : +((ed.anim.end - ed.anim.start) / ed.anim.fps).toFixed(1),
    face: true, follow: old.follow || (leaders[0] ? leaders[0].userData.s3d.id : ''), gapStart: old.gapStart != null ? old.gapStart : 2, gapEnd: old.gapEnd != null ? old.gapEnd : 0.8
  };
  const grid = h('div', { class: 'path-grid' });
  const params = h('div', {});
  const info = h('div', { class: 'note' });
  const draw = () => {
    grid.innerHTML = '';
    for (const k of SHAPES) {
      const el = h('div', { class: 'path-card' + (st.mode === 'path' && st.shape === k ? ' active' : '') });
      el.innerHTML = `<svg viewBox="0 0 56 36"><path d="${ICONS[k]}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      el.append(h('b', {}, t('mo.' + k)), h('small', {}, t('mo.' + k + 'D')));
      el.onclick = () => { st.mode = 'path'; st.shape = k; draw(); };
      grid.append(el);
    }
    const fl = h('div', { class: 'path-card' + (st.mode === 'follow' ? ' active' : '') + (leaders.length ? '' : ' disabled') });
    fl.innerHTML = `<svg viewBox="0 0 56 36"><path d="M6 24h44" stroke-dasharray="3 3" fill="none" stroke="currentColor" stroke-width="2"/><rect x="34" y="14" width="12" height="7" rx="2" fill="currentColor"/><rect x="10" y="14" width="12" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
    fl.append(h('b', {}, t('mo.follow')), h('small', {}, t('mo.followD')));
    fl.onclick = () => { if (!leaders.length) return toast(t('mo.noLeader'), 'err', 4000); st.mode = 'follow'; draw(); };
    grid.append(fl);
    drawParams();
  };
  const upd = () => {
    if (st.mode === 'follow') { info.textContent = ''; return; }
    const len = pathLength(st), v = st.speed / 3.6;
    info.textContent = t('mo.info', { len: len.toFixed(0), lap: (len / v).toFixed(1), laps: (st.seconds * v / len).toFixed(1) });
  };
  const num = (key, label, o = {}) => numField(Object.assign({ value: st[key], axis: 'd', label, step: 0.5, prec: 2, onChange: (v) => { st[key] = v; upd(); } }, o));
  const drawParams = () => {
    params.innerHTML = '';
    if (st.mode === 'follow') {
      params.append(row(t('mo.leader'), selectField({ value: st.follow, options: leaders.map(o => ({ value: o.userData.s3d.id, label: o.name })), onChange: (v) => { st.follow = v; } })));
      params.append(row(t('mo.gapStart'), num('gapStart', '⏱', { min: 0, step: 0.1, unit: 's' })));
      params.append(row(t('mo.gapEnd'), num('gapEnd', '⏱', { min: 0, step: 0.1, unit: 's' })));
      params.append(h('div', { class: 'note' }, t('mo.gapHint')));
    } else {
      params.append(row(t('mo.center'), h('div', { class: 'vec', style: { gridTemplateColumns: '1fr 1fr' } }, num('cx', 'X'), num('cz', 'Z'))));
      if (st.shape !== 'line') params.append(row(t('mo.radius'), h('div', { class: 'vec', style: { gridTemplateColumns: '1fr 1fr' } }, num('rx', 'X', { min: 0.1 }), num('rz', 'Z', { min: 0.1 }))));
      else params.append(row(t('mo.halfLen'), num('rx', '↔', { min: 0.1, unit: 'm' })));
      params.append(row(t('mo.turn'), num('rotY', '⟳', { step: 5, prec: 1, unit: '°' })));
      params.append(row(t('mo.speed'), slider({ value: st.speed, min: 1, max: 250, hardMax: 5000, step: 1, prec: 0, unit: 'km/h', onChange: (v) => { st.speed = v; upd(); } })));
      params.append(row(t('mo.direction'), selectField({ value: String(st.dir), options: [{ value: '1', label: t('path.ccw') }, { value: '-1', label: t('path.cw') }], onChange: (v) => { st.dir = +v; } })));
      params.append(row(t('mo.phase'), slider({ value: st.phase, min: 0, max: 1, step: 0.01, prec: 2, onChange: (v) => { st.phase = v; } })));
    }
    params.append(row(t('path.startFrame'), numField({ value: st.start, axis: 'd', label: 'F', min: 0, int: true, step: 1, onChange: (v) => { st.start = v; } })));
    params.append(row(t('path.duration'), slider({ value: st.seconds, min: 1, max: 60, hardMax: 600, step: 0.5, prec: 1, unit: 's', onChange: (v) => { st.seconds = v; upd(); } })));
    params.append(row(t('mo.face'), toggle({ value: st.face, onChange: (v) => { st.face = v; } })));
    params.append(info);
    upd();
  };
  const body = h('div', { class: 'path-dlg' },
    h('div', {}, h('div', { class: 'sec-title' }, t('mo.shapes')), grid, h('div', { class: 'note', style: { marginTop: '10px' } }, t('mo.hint'))),
    h('div', { class: 'path-params' }, h('div', { class: 'sec-title' }, t('mo.for', { n: obj.name })), params));
  draw();
  modal({
    title: t('mo.title'), iconName: 'car', body, cls: 'xwide',
    buttons: ['grow', { label: t('ui.cancel') }, { label: t('mo.apply'), icon: 'check', cls: 'primary', action: () => apply() }]
  });
  function apply() {
    const end = st.start + Math.max(2, Math.round(st.seconds * ed.anim.fps));
    const o = { start: st.start, end, face: st.face };
    if (st.mode === 'follow') o.follow = { id: st.follow, gapStart: st.gapStart, gapEnd: st.gapEnd };
    else Object.assign(o, { shape: st.shape, cx: st.cx, cz: st.cz, rx: st.rx, rz: st.shape === 'line' ? 0 : st.rz, rotY: st.rotY, speed: st.speed, dir: st.dir, phase: st.phase });
    applyMotion(ed, obj, o);
    ed.setFrame(st.start, { force: true });
    ed.commit('motion');
    app.timeline.fit();
    app.status(t('mo.applied', { n: obj.name }), 'ok');
    app.emitTutorial && app.emitTutorial('motion');
  }
}
