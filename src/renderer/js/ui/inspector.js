/* Slaxx3D – inspector: object / material / world properties.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { h, ic, numField, slider, colorField, selectField, toggle, textField, row, iconBtn, toast } from './dom.js';
import { t } from '../i18n.js';
import { PRIM, ROCK_PRESETS } from '../core/geometry.js';
import { PRESETS, PROCEDURAL, proceduralDataURL, defaultMaterial } from '../core/materials.js';
import { MESH_TYPES, LIGHT_TYPES, DEG, typeNameKey, isS3D } from '../core/objects.js';
import { captureObject, clampJoint, hasKey } from '../core/animation.js';
import { typeIcon } from './outliner.js';
import { fontDialog } from './fontdlg.js';
import { rigSection } from './rigdlg.js';

const TEX_NAMES = Object.keys(PROCEDURAL);
const texCache = {};

export class Inspector {
  constructor(editor, panel, app) {
    this.editor = editor;
    this.app = app;
    this.tab = 'object';
    this.fields = [];
    this.tabs = h('div', { class: 'tabs' });
    this.body = h('div', { class: 'insp' });
    panel.append(this.tabs, this.body);
    this._before = null;
    this._worldBefore = null;
    const rebuild = () => this.build();
    editor.on('select', rebuild);
    editor.on('hierarchy', () => this.refresh());
    editor.on('transform', () => this.refresh());
    editor.on('frame', () => this.refresh());
    editor.on('animated', () => this.refresh());
    editor.on('history', (k) => { if (k === 'commit') this.refresh(); else this.build(); });
    editor.on('keys', () => this.refreshKeys());
    this.build();
  }

  buildTabs() {
    this.tabs.innerHTML = '';
    const p = this.editor.primary;
    const hasMat = this.matMeshes().length > 0;
    const tabs = [['object', 'object', t('tab.object')], ['material', 'palette', t('tab.material')], ['world', 'world', t('tab.world')]];
    if (this.tab === 'material' && !hasMat) this.tab = p ? 'object' : this.tab;
    for (const [k, i, label] of tabs) {
      const b = h('button', { class: 'tab' + (this.tab === k ? ' active' : ''), type: 'button' }, ic(i), label);
      if (k === 'material' && !hasMat) { b.disabled = true; b.style.opacity = .4; }
      b.onclick = () => { this.tab = k; this.build(); };
      this.tabs.append(b);
    }
  }

  showTab(k) { this.tab = k; this.build(); }

  /** data-URL of a built-in procedural texture (cached) */
  procTex(n) { if (!texCache[n]) texCache[n] = proceduralDataURL(n); return texCache[n]; }

  /** meshes whose material is edited: selected meshes, or all meshes inside selected groups/joints */
  matMeshes() {
    const out = [];
    for (const o of this.editor.selection) {
      o.traverse(c => { if (c.userData && c.userData.s3d && MESH_TYPES.has(c.userData.s3d.type) && !out.includes(c)) out.push(c); });
    }
    return out;
  }

  build() {
    const st = this.body.scrollTop;
    this.buildTabs();
    this.fields = [];
    this.keyBtns = null;
    this.body.innerHTML = '';
    if (this.tab === 'world') this.buildWorld();
    else if (this.tab === 'material') this.buildMaterial();
    else this.buildObject();
    this.body.scrollTop = st;
  }

  /** registers a field with a getter so refresh() can update it */
  reg(el, get) { this.fields.push({ el, get }); return el; }
  refresh() {
    for (const f of this.fields) { try { const v = f.get(); if (v !== undefined) f.el.set(v); } catch (e) { /* removed */ } }
    this.refreshKeys();
  }

  /* ---------- edit helpers ---------- */
  /** change objects: fn(o) mutates; final → autokey + undo commit */
  editObjs(objs, fn, final, opts = {}) {
    const ed = this.editor;
    if (!this._before) this._before = new Map(objs.map(o => [o, captureObject(o)]));
    for (const o of objs) { fn(o); if (opts.update) ed.updateObj(o, opts.update === 'geometry' ? { geometry: true } : {}); }
    ed.applyLookAt();
    ed.emit('transform');
    if (final) {
      if (opts.key !== false) ed.autoKey(objs, this._before);
      ed.commit(opts.label || 'edit');
      this._before = null;
      if (opts.rebuild) this.build();
    }
    this.app.viewport.needsRender = true;
  }
  editWorld(fn, final, label = 'world', key = true) {
    const ed = this.editor;
    if (!this._worldBefore) this._worldBefore = JSON.parse(JSON.stringify(ed.world));
    fn(ed.world);
    ed.applyWorld();
    if (final) {
      if (key) ed.autoKeyWorld(this._worldBefore);
      ed.commit(label);
      this._worldBefore = null;
    }
    this.app.viewport.needsRender = true;
  }

  /* ---------- object tab ---------- */
  buildObject() {
    const ed = this.editor, sel = ed.selection, o = ed.primary;
    const B = this.body;
    if (!o) {
      B.append(h('div', { class: 'empty-insp' }, ic('select'), h('div', {}, t('insp.nothing')), h('div', { class: 'note', style: { marginTop: '12px' } }, t('insp.nothingHint'))));
      return;
    }
    if (sel.length > 1) return this.buildMulti();
    const s = o.userData.s3d;
    const objs = [o];

    // header
    const nameInp = h('input', { class: 'name', value: o.name || '', spellcheck: 'false' });
    nameInp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') nameInp.blur(); });
    nameInp.addEventListener('change', () => { o.name = nameInp.value.trim() || o.name; ed.commit('rename'); ed.emit('hierarchy'); });
    B.append(h('div', { class: 'insp-head' }, ic(s.rig ? ({ human: 'human', cat: 'cat', dog: 'dog' }[s.rig.kind] || 'bone') : s.joint && s.joint.bone ? 'bone' : typeIcon(s.type)), nameInp));
    B.append(h('div', { class: 'insp-type' }, (s.rig ? t('rig.typeName') : t(typeNameKey(s.type))) + (s.locked ? ' · ' + t('ui.locked') : '')));

    // keyframes
    B.append(this.keySection(objs));
    const rs = rigSection(this.app, o);
    if (rs) B.append(rs);

    // transform
    const tr = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('insp.transform')));
    const vec = (label, get, set, step, prec, unit) => {
      const els = ['x', 'y', 'z'].map((a, i) => this.reg(numField({ value: get()[i], axis: a, label: a.toUpperCase(), step, prec, unit,
        onChange: (v, f) => this.editObjs(objs, () => { const arr = get(); arr[i] = v; set(arr); }, f, { label: 'transform' }) }), () => get()[i]));
      return row(label, h('div', { class: 'vec' }, ...els));
    };
    tr.append(vec(t('insp.position'), () => o.position.toArray(), (a) => o.position.fromArray(a), 0.1, 3));
    if (s.type !== 'hemi' && s.type !== 'point') {
      tr.append(vec(t('insp.rotation'), () => [o.rotation.x / DEG, o.rotation.y / DEG, o.rotation.z / DEG], (a) => { o.rotation.set(a[0] * DEG, a[1] * DEG, a[2] * DEG); if (s.type === 'joint') clampJoint(o); }, 5, 1, '°'));
    }
    if (!LIGHT_TYPES.has(s.type) && s.type !== 'camera') {
      tr.append(row(t('insp.size'), this.reg(numField({ value: o.scale.x, axis: 'd', label: '⤢', step: 0.05, prec: 3, min: 0.001,
        onChange: (v, f) => this.editObjs(objs, () => { const k = v / (o.scale.x || 1); o.scale.multiplyScalar(k); }, f, { label: 'scale' }) }), () => o.scale.x)));
      const sv = vec(t('insp.scale'), () => o.scale.toArray(), (a) => o.scale.fromArray(a.map(v => Math.max(0.001, v))), 0.05, 3);
      sv.classList.add('pro');
      tr.append(sv);
    }
    const tb = h('div', { class: 'keybar', style: { marginTop: '8px' } },
      h('button', { class: 'btn sm', onclick: () => this.editObjs(objs, () => { o.position.set(0, o.position.y, 0); }, true) }, t('insp.center')),
      h('button', { class: 'btn sm', onclick: () => this.app.dropToGround(objs) }, t('insp.toGround')),
      h('button', { class: 'btn sm pro', onclick: () => this.editObjs(objs, () => { o.rotation.set(0, 0, 0); }, true) }, t('insp.resetRot')));
    tr.append(tb);
    B.append(tr);

    if (PRIM[s.type]) B.append(this.shapeSection(o));
    if (MESH_TYPES.has(s.type)) B.append(this.meshSection(o));
    if (LIGHT_TYPES.has(s.type)) B.append(this.lightSection(o));
    if (s.type === 'camera') B.append(this.cameraSection(o));
    if (s.type === 'joint') B.append(this.jointSection(o));
    if (s.type === 'group' || s.type === 'joint') B.append(this.groupSection(o));
    if (s.type === 'camera' || s.type === 'spot' || s.type === 'sun' || s.type === 'area' || s.type === 'mesh' || PRIM[s.type] || s.type === 'group') B.append(this.lookSection(o));
  }

  keySection(objs) {
    const ed = this.editor;
    const sec = h('div', { class: 'sec', style: { borderTop: '0', paddingTop: '4px', marginTop: '6px' } });
    const has = () => objs.some(o => hasKey(o.userData.s3d.keys, ed.anim.frame));
    const set = h('button', { class: 'btn sm', 'data-tip': t('tip.setKey'), 'data-key': 'K' }, h('span', { class: 'kd' }), t('insp.setKey'));
    set.onclick = () => { ed.keyObjects(objs); ed.commit('key'); toast(t('msg.keySet', { f: ed.anim.frame })); };
    const del = h('button', { class: 'btn sm', 'data-tip': t('tip.delKey') }, ic('keyDel'), t('insp.delKey'));
    del.onclick = () => { if (ed.unkeyObjects(objs)) { ed.commit('unkey'); ed.evaluate(); } };
    const clr = h('button', { class: 'btn sm pro', 'data-tip': t('tip.clearKeys') }, ic('trash'), t('insp.clearKeys'));
    clr.onclick = () => { objs.forEach(o => { o.userData.s3d.keys = []; }); ed.emit('keys'); ed.commit('clearkeys'); };
    const info = h('div', { class: 'note' });
    this.keyBtns = { set, del, clr, info, has, objs };
    sec.append(h('div', { class: 'keybar' }, set, del, clr), info);
    this.refreshKeys();
    return sec;
  }
  refreshKeys() {
    const k = this.keyBtns;
    if (!k) return;
    const ed = this.editor, n = k.objs.reduce((a, o) => a + o.userData.s3d.keys.length, 0);
    const on = k.has();
    k.set.classList.toggle('primary', on);
    k.del.disabled = !on;
    k.clr.disabled = !n;
    k.info.textContent = n ? t('insp.keyInfo', { n, f: ed.anim.frame }) + (on ? ' ' + t('insp.onKey') : '') : (ed.anim.autokey ? t('insp.autoKeyHint') : t('insp.noKeys'));
  }

  shapeSection(o) {
    const s = o.userData.s3d;
    const sec = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('insp.shape')));
    if (s.type === 'rock') {
      const chips = h('div', { class: 'chips', style: { marginBottom: '6px' } });
      for (const k in ROCK_PRESETS) chips.append(h('button', { class: 'chip', type: 'button', onclick: () => { this.editObjs([o], () => { Object.assign(s.params, ROCK_PRESETS[k]); }, true, { update: 'geometry', key: false, label: 'shape' }); this.build(); } }, t('rock.' + k)));
      sec.append(chips);
    }
    for (const p of PRIM[s.type].params) {
      let ctl;
      const ch = (v, f) => this.editObjs([o], () => { s.params[p.k] = v; }, f, { update: 'geometry', key: false, label: 'shape' });
      if (p.type === 'text') ctl = textField({ value: s.params[p.k], onChange: ch });
      else if (p.type === 'bool') {
        if (p.k === 'bold' && s.params.font) continue; // only for the built-in font
        ctl = toggle({ value: s.params[p.k], onChange: (v) => ch(v, true) });
      }
      else if (p.type === 'font') {
        const f = s.params.font && this.editor.assets.fonts[s.params.font];
        ctl = h('button', { class: 'btn sm full', type: 'button', style: { justifyContent: 'space-between' }, onclick: () => fontDialog(this.app, s.params.font, (id) => { this.editObjs([o], () => { s.params.font = id; }, true, { update: 'geometry', key: false, label: 'font' }); this.build(); }) },
          h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, f ? f.family + (f.style && f.style !== 'Regular' ? ' ' + f.style : '') : t('font.builtin')), ic('down'));
      }
      else if (p.type === 'seed') {
        const nf = numField({ value: s.params[p.k], axis: 'd', label: '#', min: p.min, max: p.max, step: 1, int: true, prec: 0, onChange: ch });
        const dice = h('button', { class: 'btn sm', type: 'button', 'data-tip': t('tip.reroll') }, ic('dice'), t('rock.reroll'));
        dice.onclick = () => { const v = 1 + Math.floor(Math.random() * 99998); nf.set(v); ch(v, true); };
        ctl = h('div', { class: 'ctl' }, nf, dice);
      }
      else ctl = numField({ value: s.params[p.k], axis: 'd', label: '↔', min: p.min, max: p.max, step: p.step, int: p.int, prec: p.int ? 0 : 3, onChange: ch });
      const r = row(t(p.l), ctl);
      if (p.pro) r.classList.add('pro');
      sec.append(r);
    }
    return sec;
  }

  meshSection(o) {
    const s = o.userData.s3d, ed = this.editor;
    const sec = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('insp.display')));
    sec.append(row(t('insp.visible'), this.reg(toggle({ value: o.visible, onChange: (v) => this.editObjs([o], () => { o.visible = v; }, true) }), () => o.visible)));
    const cast = row(t('insp.castShadow'), toggle({ value: s.cast, onChange: (v) => this.editObjs([o], () => { s.cast = v; }, true, { update: true, key: false }) }));
    const recv = row(t('insp.recvShadow'), toggle({ value: s.recv, onChange: (v) => this.editObjs([o], () => { s.recv = v; }, true, { update: true, key: false }) }));
    cast.classList.add('pro'); recv.classList.add('pro');
    sec.append(cast, recv);
    sec.append(h('button', { class: 'btn sm full', style: { marginTop: '6px' }, onclick: () => this.showTab('material') }, ic('palette'), t('insp.editMaterial')));
    if (s.type === 'mesh') {
      const g = o.geometry;
      sec.append(h('div', { class: 'note' }, t('insp.meshInfo', { v: g.attributes.position.count, f: g.index ? g.index.count / 3 : g.attributes.position.count / 3 })));
    }
    return sec;
  }

  lightSection(o) {
    const s = o.userData.s3d, L = s.light;
    const sec = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('insp.light')));
    const ch = (fn, f) => this.editObjs([o], fn, f, { update: true, label: 'light' });
    sec.append(row(t('insp.color'), this.reg(colorField({ value: L.color, onChange: (v, f) => ch(() => { L.color = v; }, f) }), () => L.color)));
    const maxI = { sun: 20, point: 300, spot: 600, area: 60, hemi: 6 }[s.type];
    sec.append(row(t('insp.intensity'), this.reg(slider({ value: L.intensity, min: 0, max: maxI, hardMax: 100000, step: 0.1, prec: 1, onChange: (v, f) => ch(() => { L.intensity = v; }, f) }), () => L.intensity)));
    if (s.type === 'hemi') sec.append(row(t('insp.groundColor'), colorField({ value: L.ground, onChange: (v, f) => ch(() => { L.ground = v; }, f) })));
    if (s.type === 'point' || s.type === 'spot') {
      const r = row(t('insp.range'), numField({ value: L.range, axis: 'd', label: '↔', min: 0, step: 0.5, prec: 2, onChange: (v, f) => ch(() => { L.range = v; }, f) }));
      r.classList.add('pro'); sec.append(r);
      sec.append(h('div', { class: 'note pro' }, t('insp.rangeHint')));
    }
    if (s.type === 'spot') {
      sec.append(row(t('insp.angle'), this.reg(slider({ value: L.angle, min: 1, max: 89, step: 1, prec: 0, unit: '°', onChange: (v, f) => ch(() => { L.angle = v; }, f) }), () => L.angle)));
      sec.append(row(t('insp.penumbra'), slider({ value: L.penumbra, min: 0, max: 1, step: 0.01, onChange: (v, f) => ch(() => { L.penumbra = v; }, f) })));
    }
    if (s.type === 'area') {
      sec.append(row(t('p.width'), numField({ value: L.width, axis: 'd', label: '↔', min: 0.01, step: 0.1, onChange: (v, f) => ch(() => { L.width = v; }, f) })));
      sec.append(row(t('p.height'), numField({ value: L.height, axis: 'd', label: '↕', min: 0.01, step: 0.1, onChange: (v, f) => ch(() => { L.height = v; }, f) })));
      sec.append(h('div', { class: 'note' }, t('insp.areaHint')));
    }
    if (o.shadow) {
      sec.append(row(t('insp.shadows'), toggle({ value: L.shadow, onChange: (v) => ch(() => { L.shadow = v; }, true) })));
      const soft = row(t('insp.softness'), slider({ value: L.soft || 0, min: 0, max: 3, step: 0.1, onChange: (v, f) => ch(() => { L.soft = v; }, f) }));
      soft.classList.add('pro'); sec.append(soft);
      if (s.type === 'sun') {
        const sz = row(t('insp.shadowArea'), numField({ value: L.shadowSize, axis: 'd', label: '↔', min: 1, max: 500, step: 1, onChange: (v, f) => ch(() => { L.shadowSize = v; }, f) }));
        sz.classList.add('pro'); sec.append(sz);
      }
    }
    if (s.type === 'sun' && this.editor.world.bg.mode === 'sky' && this.editor.world.sky.linkSun) sec.append(h('div', { class: 'note warn' }, t('insp.sunLinked')));
    return sec;
  }

  cameraSection(o) {
    const s = o.userData.s3d, ed = this.editor, vp = this.app.viewport;
    const sec = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('insp.camera')));
    const ch = (fn, f) => this.editObjs([o], fn, f, { update: true, label: 'camera' });
    const mm = (fov) => (18 / Math.tan(fov * DEG / 2)).toFixed(0); // 36mm full frame width → vertical 24mm: 12 / tan
    const lens = h('span', { class: 'hex' });
    const upd = () => { lens.textContent = '≈ ' + (12 / Math.tan(s.cam.fov * DEG / 2)).toFixed(0) + ' mm'; };
    upd();
    sec.append(row(t('insp.fov'), this.reg(slider({ value: s.cam.fov, min: 5, max: 120, step: 1, prec: 0, unit: '°', onChange: (v, f) => { ch(() => { s.cam.fov = v; }, f); upd(); } }), () => s.cam.fov)));
    sec.append(row('', lens));
    const active = ed.activeCamera() === o;
    sec.append(h('div', { class: 'keybar', style: { marginTop: '6px' } },
      h('button', { class: 'btn sm' + (active ? ' primary' : ''), onclick: () => { ed.render.camera = s.id; ed.commit('activecam'); ed.emit('hierarchy'); this.build(); vp.needsRender = true; } }, ic('check'), active ? t('insp.isActive') : t('insp.makeActive')),
      h('button', { class: 'btn sm', onclick: () => { ed.render.camera = s.id; vp.setView('camera'); } }, ic('camera'), t('insp.lookThrough')),
      h('button', { class: 'btn sm', 'data-tip': t('tip.camFromView'), onclick: () => { const before = new Map([[o, captureObject(o)]]); if (vp.view === 'camera') vp.setView('persp', false); vp.cameraFromView(o); ed.autoKey([o], before); ed.commit('camview'); this.app.emitTutorial('camview'); ed.emit('transform'); vp.needsRender = true; } }, ic('focus'), t('insp.camFromView'))));
    sec.append(h('button', { class: 'btn sm full', style: { marginTop: '8px' }, 'data-tip': t('tip.campath'), onclick: () => this.app.cmd('campath') }, ic('path'), t('path.button')));
    // camera cuts: several cameras in one film
    const cuts = (ed.render.cuts || []).filter(k => ed.find(k.id));
    sec.append(h('button', { class: 'btn sm full', style: { marginTop: '6px' }, 'data-cut': '1', 'data-tip': t('tip.cut'), onclick: () => { ed.setCut(ed.anim.frame, o); ed.commit('cut'); this.app.emitTutorial('cut'); this.build(); vp.needsRender = true; } }, ic('film'), t('cut.here')));
    if (cuts.length) {
      const list = h('div', { class: 'cutlist' });
      for (const k of cuts) {
        const c = ed.find(k.id);
        list.append(h('div', { class: 'keybar' }, h('span', { class: 'grow', style: { cursor: 'pointer' }, onclick: () => ed.setFrame(k.f) }, t('cut.from', { f: k.f, n: c.name })),
          h('button', { class: 'ibtn sm', 'data-tip': t('cmd.delete'), onclick: () => { ed.setCut(k.f, null); ed.commit('cut'); this.build(); vp.needsRender = true; } }, ic('trash'))));
      }
      sec.append(h('div', { class: 'note' }, t('cut.hint')), list);
    }
    const foc = row(t('insp.focus'), numField({ value: s.cam.focus, axis: 'd', label: '◎', min: 0.1, step: 0.25, prec: 2, onChange: (v, f) => ch(() => { s.cam.focus = v; }, f) }));
    foc.classList.add('pro');
    sec.append(foc, h('div', { class: 'note pro' }, t('insp.focusHint')));
    return sec;
  }

  jointSection(o) {
    const s = o.userData.s3d, j = s.joint;
    const sec = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('insp.joint')));
    const ch = (fn, f) => { this.editObjs([o], () => { fn(); clampJoint(o); }, f, { update: true, label: 'joint', key: false }); this.app.viewport.attachGizmo(); };
    sec.append(row(t('insp.jointType'), selectField({ value: j.kind, options: [{ value: 'hinge', label: t('joint.hinge') }, { value: 'ball', label: t('joint.ball') }, { value: 'fixed', label: t('joint.fixed') }],
      onChange: (v) => { ch(() => { j.kind = v; }, true); this.build(); } })));
    if (j.kind === 'hinge') {
      sec.append(row(t('insp.axis'), selectField({ value: j.axis, options: [{ value: 'x', label: t('axis.x') }, { value: 'y', label: t('axis.y') }, { value: 'z', label: t('axis.z') }],
        onChange: (v) => { ch(() => { j.axis = v; }, true); this.build(); } })));
    }
    if (j.kind !== 'fixed') {
      const axes = j.kind === 'hinge' ? [j.axis] : ['x', 'y', 'z'];
      for (const a of axes) {
        const i = 'xyz'.indexOf(a);
        sec.append(row(t('insp.limit') + (j.kind === 'ball' ? ' ' + a.toUpperCase() : ''), h('div', { class: 'vec', style: { gridTemplateColumns: '1fr 1fr' } },
          numField({ value: j.min[i], axis: a, label: 'min', min: -360, max: 0, step: 5, prec: 0, unit: '°', onChange: (v, f) => ch(() => { j.min[i] = v; }, f) }),
          numField({ value: j.max[i], axis: a, label: 'max', min: 0, max: 360, step: 5, prec: 0, unit: '°', onChange: (v, f) => ch(() => { j.max[i] = v; }, f) }))));
      }
      // quick "bend" slider for the hinge
      if (j.kind === 'hinge') {
        const i = 'xyz'.indexOf(j.axis);
        sec.append(row(t('insp.bend'), this.reg(slider({ value: o.rotation[j.axis] / DEG, min: j.min[i], max: j.max[i], step: 1, prec: 0, unit: '°',
          onChange: (v, f) => this.editObjs([o], () => { o.rotation[j.axis] = v * DEG; clampJoint(o); }, f, { label: 'bend' }) }), () => o.rotation[j.axis] / DEG)));
      }
    }
    sec.append(h('div', { class: 'note' }, t('insp.jointHint')));
    return sec;
  }

  groupSection(o) {
    const ed = this.editor, vp = this.app.viewport;
    const sec = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('insp.pivot')));
    sec.append(row(t('insp.pivotMode'), toggle({ value: vp.pivotMode, onChange: (v) => { this.app.setPivotMode(v); } })));
    sec.append(h('div', { class: 'note' }, t('insp.pivotHint')));
    const kids = o.children.filter(isS3D).length;
    sec.append(h('div', { class: 'note' }, t('insp.children', { n: kids })));
    if (o.userData.s3d.type === 'group') sec.append(h('button', { class: 'btn sm', onclick: () => this.app.cmd('ungroup') }, ic('ungroup'), t('cmd.ungroup')));
    if (this.matMeshes().length) sec.append(h('button', { class: 'btn sm full', style: { marginTop: '8px' }, onclick: () => this.showTab('material') }, ic('palette'), t('insp.editMaterialAll')));
    return sec;
  }

  lookSection(o) {
    const s = o.userData.s3d, ed = this.editor;
    const opts = [{ value: '', label: t('insp.lookNone') }].concat(ed.objects().filter(x => x !== o && !o.children.includes(x)).map(x => ({ value: x.userData.s3d.id, label: x.name || t(typeNameKey(x.userData.s3d.type)) })));
    const sec = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('insp.lookAt')));
    sec.append(row(t('insp.target'), selectField({ value: s.look || '', options: opts, onChange: (v) => this.editObjs([o], () => { s.look = v || null; }, true, { key: false, label: 'lookat' }) })));
    sec.append(h('div', { class: 'note' }, t('insp.lookHint')));
    if (!(s.type === 'camera' || s.type === 'spot' || s.type === 'sun')) sec.classList.add('pro');
    return sec;
  }

  buildMulti() {
    const ed = this.editor, sel = ed.selection, B = this.body, app = this.app;
    B.append(h('div', { class: 'insp-head' }, ic('layers'), h('div', { style: { fontWeight: 700, fontSize: '15px' } }, t('insp.multi', { n: sel.length }))));
    B.append(this.keySection(sel.slice()));
    const meshes = sel.filter(o => MESH_TYPES.has(o.userData.s3d.type)).length;
    const sec = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('insp.combine')));
    const btn = (icn, label, c, dis, tip) => h('button', { class: 'btn sm', disabled: dis || null, 'data-tip': tip || null, onclick: () => app.cmd(c) }, ic(icn), label);
    sec.append(h('div', { class: 'keybar' },
      btn('group', t('cmd.group'), 'group', false, t('tip.group')),
      btn('joint', t('cmd.joint'), 'joint', false, t('tip.joint'))));
    sec.append(h('div', { class: 'note' }, t('insp.combineHint')));
    sec.append(h('div', { class: 'keybar', style: { marginTop: '6px' } },
      btn('union', t('cmd.union'), 'union', meshes < 2, t('tip.union')),
      btn('subtract', t('cmd.subtract'), 'subtract', meshes < 2, t('tip.subtract')),
      btn('intersect', t('cmd.intersect'), 'intersect', meshes < 2, t('tip.intersect'))));
    if (meshes < 2) sec.append(h('div', { class: 'note' }, t('insp.needMeshes')));
    B.append(sec);
    const s2 = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('insp.actions')));
    s2.append(h('div', { class: 'keybar' }, btn('duplicate', t('cmd.duplicate'), 'duplicate'), btn('trash', t('cmd.delete'), 'delete'), h('button', { class: 'btn sm', onclick: () => app.dropToGround(sel) }, t('insp.toGround'))));
    B.append(s2);
    if (meshes) B.append(h('button', { class: 'btn sm full', style: { marginTop: '12px' }, onclick: () => this.showTab('material') }, ic('palette'), t('insp.editMaterialAll')));
  }

  /* ---------- material tab ---------- */
  buildMaterial() {
    const ed = this.editor, B = this.body;
    const meshes = this.matMeshes();
    if (!meshes.length) { B.append(h('div', { class: 'empty-insp' }, ic('palette'), t('insp.noMaterial'))); return; }
    const o = meshes.includes(ed.primary) ? ed.primary : meshes[0];
    const fromGroup = !ed.selection.some(x => MESH_TYPES.has(x.userData.s3d.type));
    const m = o.userData.s3d.mat;
    const ch = (fn, f, label = 'material') => this.editObjs(meshes, (x) => fn(x.userData.s3d.mat), f, { update: true, label });
    B.append(h('div', { class: 'insp-head' }, ic('palette'), h('div', { style: { fontWeight: 700, fontSize: '15px' } }, meshes.length > 1 ? t('insp.multiMat', { n: meshes.length }) : (o.name || t(typeNameKey(o.userData.s3d.type))))));
    if (fromGroup) B.append(h('div', { class: 'note' }, t('insp.groupMat')));

    // presets
    const pre = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('insp.presets')));
    const chips = h('div', { class: 'chips' });
    for (const p of PRESETS) {
      const sw = h('span', { class: 'sw', style: { background: p.m.color || m.color } });
      if (p.m.glass) sw.style.background = 'linear-gradient(135deg,#fff8,#9cf6)';
      if (p.m.glow) sw.style.boxShadow = '0 0 6px ' + p.m.emissive;
      chips.append(h('button', { class: 'chip', type: 'button', onclick: () => { ch((mm) => Object.assign(mm, { glow: 0, emissive: '#000000', clearcoat: 0, glass: 0, opacity: 1 }, p.m), true); this.build(); } }, sw, t(p.k)));
    }
    pre.append(chips);
    B.append(pre);

    const base = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('insp.surface')));
    base.append(row(t('insp.color'), this.reg(colorField({ value: m.color, onChange: (v, f) => ch((mm) => { mm.color = v; }, f) }), () => m.color)));
    base.append(row(t('mat.metalness'), slider({ value: m.metal, min: 0, max: 1, step: 0.01, onChange: (v, f) => ch((mm) => { mm.metal = v; }, f) })));
    base.append(row(t('mat.roughness'), slider({ value: m.rough, min: 0, max: 1, step: 0.01, onChange: (v, f) => ch((mm) => { mm.rough = v; }, f) })));
    base.append(row(t('mat.opacity'), this.reg(slider({ value: m.opacity, min: 0, max: 1, step: 0.01, onChange: (v, f) => ch((mm) => { mm.opacity = v; }, f) }), () => m.opacity)));
    base.append(row(t('mat.glass'), slider({ value: m.glass, min: 0, max: 1, step: 0.01, onChange: (v, f) => ch((mm) => { mm.glass = v; }, f) })));
    const ior = row(t('mat.ior'), slider({ value: m.ior, min: 1, max: 2.4, step: 0.01, onChange: (v, f) => ch((mm) => { mm.ior = v; }, f) }));
    const cc = row(t('mat.clearcoat'), slider({ value: m.clearcoat, min: 0, max: 1, step: 0.01, onChange: (v, f) => ch((mm) => { mm.clearcoat = v; }, f) }));
    ior.classList.add('pro'); cc.classList.add('pro');
    base.append(ior, cc);
    B.append(base);

    const glow = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('mat.glow')));
    glow.append(row(t('insp.color'), colorField({ value: m.emissive === '#000000' ? '#7fc4ff' : m.emissive, onChange: (v, f) => ch((mm) => { mm.emissive = v; if (!mm.glow) mm.glow = 1; }, f) })));
    glow.append(row(t('mat.glowStrength'), this.reg(slider({ value: m.glow, min: 0, max: 10, step: 0.1, prec: 1, onChange: (v, f) => ch((mm) => { mm.glow = v; if (mm.emissive === '#000000') mm.emissive = '#7fc4ff'; }, f) }), () => m.glow)));
    if (m.map) glow.append(row(t('mat.emitMap'), toggle({ value: !!m.emitMap, onChange: (v) => { ch((mm) => { mm.emitMap = v; if (v && !mm.glow) { mm.glow = 1; mm.emissive = '#ffffff'; } }, true); } })));
    B.append(glow);

    // textures
    const tex = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('mat.texture')));
    const grid = h('div', { class: 'texgrid' });
    const none = h('div', { class: 'texitem' + (!m.map ? ' active' : ''), 'data-tip': t('mat.noTexture') }, ic('x'), h('span', {}, t('mat.none')));
    none.onclick = () => { ch((mm) => { mm.map = null; }, true); this.build(); };
    grid.append(none);
    const curName = m.map && ed.assets.textures[m.map] ? ed.assets.textures[m.map].name : null;
    for (const n of TEX_NAMES) {
      if (!texCache[n]) texCache[n] = proceduralDataURL(n);
      const it = h('div', { class: 'texitem' + (curName === 'proc:' + n ? ' active' : ''), style: { backgroundImage: `url(${texCache[n]})` } }, h('span', {}, t('tex.' + n)));
      it.onclick = () => { const id = ed.addTexture('proc:' + n, texCache[n]); ch((mm) => { mm.map = id; mm.color = '#ffffff'; }, true); this.build(); };
      grid.append(it);
    }
    // user images already in the project
    for (const id in ed.assets.textures) {
      const a = ed.assets.textures[id];
      if (a.name.startsWith('proc:')) continue;
      const it = h('div', { class: 'texitem' + (m.map === id ? ' active' : ''), style: { backgroundImage: `url(${a.url})` }, 'data-tip': a.name }, h('span', {}, a.name));
      it.onclick = () => { ch((mm) => { mm.map = id; }, true); this.build(); };
      grid.append(it);
    }
    const up = h('div', { class: 'texitem', 'data-tip': t('mat.loadImage') }, ic('upload'), h('span', {}, t('mat.image')));
    up.onclick = () => this.app.loadTextureImage((id) => { ch((mm) => { mm.map = id; mm.color = '#ffffff'; }, true); this.build(); });
    grid.append(up);
    tex.append(grid);
    if (m.map) {
      // quick repeat for everyone: 1× … 8× plus a free number
      const same = m.repeat[0] === m.repeat[1];
      const chips = h('div', { class: 'chips rep-chips' });
      const setRep = (n) => { ch((mm) => { mm.repeat = [n, n]; }, true); this.build(); };
      for (let n = 1; n <= 8; n++) chips.append(h('button', { class: 'chip' + (same && m.repeat[0] === n ? ' active' : ''), type: 'button', onclick: () => setRep(n) }, n + '×'));
      chips.append(numField({ value: same ? m.repeat[0] : m.repeat[0], axis: 'd', label: '×', min: 0.05, max: 1000, step: 1, prec: 2, onChange: (v, f) => { if (f) setRep(v); } }));
      tex.append(h('div', { class: 'row', style: { alignItems: 'flex-start' } }, h('label', {}, t('mat.repeatHow')), h('div', { class: 'ctl' }, chips)));
      tex.append(h('div', { class: 'note' }, t('mat.repeatHint')));
      tex.append(row(t('mat.repeatUV'), h('div', { class: 'vec', style: { gridTemplateColumns: '1fr 1fr' } },
        numField({ value: m.repeat[0], axis: 'x', label: 'U', min: 0.01, max: 1000, step: 0.25, prec: 2, onChange: (v, f) => ch((mm) => { mm.repeat = [v, mm.repeat[1]]; }, f) }),
        numField({ value: m.repeat[1], axis: 'y', label: 'V', min: 0.01, max: 1000, step: 0.25, prec: 2, onChange: (v, f) => ch((mm) => { mm.repeat = [mm.repeat[0], v]; }, f) })), 'pro'));
      tex.append(row(t('mat.bump'), slider({ value: m.bump || 0, min: 0, max: 1, step: 0.01, onChange: (v, f) => ch((mm) => { mm.bump = v; }, f) })));
    }
    B.append(tex);

    const disp = h('div', { class: 'sec pro' }, h('div', { class: 'sec-title' }, t('insp.display')));
    disp.append(row(t('mat.flat'), toggle({ value: m.flat, onChange: (v) => ch((mm) => { mm.flat = v; }, true) })));
    disp.append(row(t('mat.wire'), toggle({ value: m.wire, onChange: (v) => ch((mm) => { mm.wire = v; }, true) })));
    disp.append(row(t('mat.double'), toggle({ value: m.double, onChange: (v) => ch((mm) => { mm.double = v; }, true) })));
    B.append(disp);
    B.append(h('button', { class: 'btn sm', style: { marginTop: '12px' }, onclick: () => { ch((mm) => Object.assign(mm, defaultMaterial(mm.color)), true); this.build(); } }, t('mat.reset')));
  }

  /* ---------- world tab ---------- */
  buildWorld() {
    const ed = this.editor, B = this.body, w = ed.world;
    const ch = (fn, f, label, key) => this.editWorld(fn, f, label, key !== false);
    B.append(h('div', { class: 'insp-head' }, ic('world'), h('div', { style: { fontWeight: 700, fontSize: '15px' } }, t('world.title'))));

    // world keys
    const kb = h('div', { class: 'keybar', style: { marginBottom: '4px' } },
      h('button', { class: 'btn sm', 'data-tip': t('tip.worldKey'), onclick: () => { ed.keyWorld(); ed.commit('worldkey'); toast(t('msg.keySet', { f: ed.anim.frame })); } }, h('span', { class: 'kd' }), t('insp.setKey')),
      h('button', { class: 'btn sm', disabled: !ed.anim.worldKeys.length || null, onclick: () => { const i = ed.anim.worldKeys.findIndex(k => k.f === ed.anim.frame); if (i >= 0) { ed.anim.worldKeys.splice(i, 1); ed.emit('keys'); ed.commit('unkey'); } } }, ic('keyDel'), t('insp.delKey')));
    B.append(kb, h('div', { class: 'note' }, t('world.keyHint')));

    // background
    const bg = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('world.background')));
    const modes = h('div', { class: 'chips' });
    for (const [k, l] of [['color', 'world.bgColor'], ['gradient', 'world.bgGradient'], ['sky', 'world.bgSky']]) {
      modes.append(h('button', { class: 'chip' + (w.bg.mode === k ? ' active' : ''), type: 'button', onclick: () => { ch((W) => { W.bg.mode = k; }, true, 'bg'); this.build(); } }, t(l)));
    }
    bg.append(modes);
    if (w.bg.mode === 'color') bg.append(row(t('insp.color'), this.reg(colorField({ value: w.bg.color, onChange: (v, f) => ch((W) => { W.bg.color = v; }, f) }), () => w.bg.color)));
    if (w.bg.mode === 'gradient') {
      bg.append(row(t('world.top'), this.reg(colorField({ value: w.bg.top, onChange: (v, f) => ch((W) => { W.bg.top = v; }, f) }), () => w.bg.top)));
      bg.append(row(t('world.bottom'), this.reg(colorField({ value: w.bg.bottom, onChange: (v, f) => ch((W) => { W.bg.bottom = v; }, f) }), () => w.bg.bottom)));
    }
    if (w.bg.mode === 'sky') {
      const presets = h('div', { class: 'chips', style: { margin: '6px 0' } });
      for (const [k, v] of [['world.morning', [8, 95, 6]], ['world.noon', [62, 160, 3]], ['world.evening', [3, 250, 8]], ['world.dusk', [-2, 260, 10]], ['world.night', [-12, 200, 2]]]) {
        presets.append(h('button', { class: 'chip', type: 'button', onclick: () => { ch((W) => { W.sky.elev = v[0]; W.sky.azim = v[1]; W.sky.turbidity = v[2]; }, true, 'sky'); this.build(); } }, t(k)));
      }
      bg.append(presets);
      bg.append(row(t('world.sunHeight'), this.reg(slider({ value: w.sky.elev, min: -20, max: 90, step: 0.5, prec: 1, unit: '°', onChange: (v, f) => ch((W) => { W.sky.elev = v; }, f) }), () => w.sky.elev)));
      bg.append(row(t('world.sunDir'), this.reg(slider({ value: w.sky.azim, min: 0, max: 360, step: 1, prec: 0, unit: '°', onChange: (v, f) => ch((W) => { W.sky.azim = v; }, f) }), () => w.sky.azim)));
      bg.append(row(t('world.haze'), this.reg(slider({ value: w.sky.turbidity, min: 0, max: 20, step: 0.1, prec: 1, onChange: (v, f) => ch((W) => { W.sky.turbidity = v; }, f) }), () => w.sky.turbidity)));
      bg.append(row(t('world.clouds'), this.reg(slider({ value: w.sky.clouds || 0, min: 0, max: 1, step: 0.01, onChange: (v, f) => ch((W) => { W.sky.clouds = v; }, f) }), () => w.sky.clouds || 0)));
      const ray = row(t('world.rayleigh'), slider({ value: w.sky.rayleigh, min: 0, max: 4, step: 0.05, onChange: (v, f) => ch((W) => { W.sky.rayleigh = v; }, f) }));
      ray.classList.add('pro'); bg.append(ray);
      bg.append(row(t('world.linkSun'), toggle({ value: w.sky.linkSun, onChange: (v) => { ch((W) => { W.sky.linkSun = v; }, true); if (!v) ed.sunLights().forEach(L => ed.updateObj(L)); } })));
      bg.append(h('div', { class: 'note' }, t('world.linkSunHint')));
    }
    B.append(bg);

    // fog
    const fog = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, ic('fog'), t('world.fog')));
    const fm = h('div', { class: 'chips' });
    for (const [k, l] of [['none', 'world.fogNone'], ['linear', 'world.fogLinear'], ['exp', 'world.fogExp']]) {
      fm.append(h('button', { class: 'chip' + (w.fog.mode === k ? ' active' : ''), type: 'button', onclick: () => { ch((W) => { W.fog.mode = k; }, true, 'fog'); this.build(); } }, t(l)));
    }
    fog.append(fm);
    if (w.fog.mode !== 'none') {
      fog.append(row(t('insp.color'), this.reg(colorField({ value: w.fog.color, onChange: (v, f) => ch((W) => { W.fog.color = v; }, f) }), () => w.fog.color)));
      fog.append(h('button', { class: 'btn sm', style: { margin: '2px 0 4px 104px' }, onclick: () => { ch((W) => { W.fog.color = W.bg.mode === 'gradient' ? this._mixHex(W.bg.top, W.bg.bottom) : W.bg.mode === 'sky' ? '#b9c8da' : W.bg.color; }, true); this.build(); } }, t('world.fogMatch')));
      if (w.fog.mode === 'linear') {
        fog.append(row(t('world.fogNear'), this.reg(slider({ value: w.fog.near, min: 0, max: 100, hardMax: 100000, step: 0.5, prec: 1, onChange: (v, f) => ch((W) => { W.fog.near = v; }, f) }), () => w.fog.near)));
        fog.append(row(t('world.fogFar'), this.reg(slider({ value: w.fog.far, min: 1, max: 300, hardMax: 100000, step: 0.5, prec: 1, onChange: (v, f) => ch((W) => { W.fog.far = v; }, f) }), () => w.fog.far)));
      } else {
        fog.append(row(t('world.fogDensity'), this.reg(slider({ value: w.fog.density, min: 0, max: 0.3, step: 0.001, prec: 3, onChange: (v, f) => ch((W) => { W.fog.density = v; }, f) }), () => w.fog.density)));
      }
    }
    B.append(fog);

    // lighting
    const li = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, ic('bulb'), t('world.lighting')));
    li.append(row(t('world.ambient'), this.reg(slider({ value: w.ambient.intensity, min: 0, max: 3, step: 0.01, onChange: (v, f) => ch((W) => { W.ambient.intensity = v; }, f) }), () => w.ambient.intensity)));
    const ac = row(t('world.ambientColor'), colorField({ value: w.ambient.color, onChange: (v, f) => ch((W) => { W.ambient.color = v; }, f) }));
    ac.classList.add('pro'); li.append(ac);
    li.append(row(t('world.reflections'), toggle({ value: w.env.on, onChange: (v) => ch((W) => { W.env.on = v; }, true) })));
    li.append(row(t('world.envStrength'), this.reg(slider({ value: w.env.intensity, min: 0, max: 3, step: 0.01, onChange: (v, f) => ch((W) => { W.env.intensity = v; }, f) }), () => w.env.intensity)));
    li.append(row(t('world.exposure'), this.reg(slider({ value: w.exposure, min: 0.1, max: 3, step: 0.01, onChange: (v, f) => ch((W) => { W.exposure = v; }, f) }), () => w.exposure)));
    B.append(li);

    const gr = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('world.ground')));
    gr.append(row(t('world.groundOn'), toggle({ value: w.ground.on, onChange: (v) => ch((W) => { W.ground.on = v; }, true, 'ground', false) })));
    gr.append(row(t('insp.color'), colorField({ value: w.ground.color, onChange: (v, f) => ch((W) => { W.ground.color = v; }, f, 'ground', false) })));
    gr.append(h('div', { class: 'note' }, t('world.groundHint')));
    B.append(gr);
  }

  _mixHex(a, b) { return '#' + new THREE.Color(a).lerp(new THREE.Color(b), 0.6).getHexString(); }
}
