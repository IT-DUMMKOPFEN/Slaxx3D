/* Slaxx3D – scene tree (outliner) with drag & drop parenting, visibility and lock.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import { h, ic } from './dom.js';
import { t } from '../i18n.js';
import { isS3D, typeNameKey, LIGHT_TYPES } from '../core/objects.js';
import { PRIM } from '../core/geometry.js';
import { captureObject } from '../core/animation.js';

export function typeIcon(type) {
  if (PRIM[type]) return PRIM[type].icon;
  return { mesh: 'mesh', group: 'group', joint: 'joint', sun: 'sun', point: 'point', spot: 'spot', area: 'area', hemi: 'hemi', camera: 'camera' }[type] || 'object';
}

export class Outliner {
  constructor(editor, panel, app) {
    this.editor = editor;
    this.app = app;
    this.collapsed = new Set();
    this.panel = panel;
    panel.append(h('div', { class: 'panel-title' }, ic('layers'), h('span', { 'data-i18n': 'ui.scene' }, t('ui.scene')), h('span', { class: 'grow' }),
      h('span', { class: 'count', style: { color: 'var(--text3)', fontWeight: 600, letterSpacing: 0 } })));
    this.tree = h('div', { class: 'tree' });
    panel.append(this.tree);
    const rebuild = () => this.render();
    editor.on('hierarchy', rebuild);
    editor.on('select', rebuild);
    editor.on('keys', rebuild);
    editor.on('object', (o) => this.updateRow(o));
    // drop on empty area = move to root
    this.tree.addEventListener('dragover', (e) => { if (this.drag) { e.preventDefault(); } });
    this.tree.addEventListener('drop', (e) => {
      if (!this.drag || e.target.closest('.tree-row')) return;
      e.preventDefault();
      const objs = this.dragObjs();
      objs.forEach(o => editor.setParent(o, null));
      editor.commit('parent');
      this.drag = null;
    });
    this.tree.addEventListener('mousedown', (e) => { if (e.target === this.tree) editor.select([]); });
    this.render();
  }

  dragObjs() {
    const ed = this.editor;
    return ed.selection.includes(this.drag) ? ed.selection.slice() : [this.drag];
  }

  render() {
    const ed = this.editor;
    this.tree.innerHTML = '';
    const top = ed.root.children.filter(isS3D);
    this.panel.querySelector('.count').textContent = ed.objects().length || '';
    if (!top.length) { this.tree.append(h('div', { class: 'tree-empty' }, t('ui.sceneEmpty'))); return; }
    const walk = (o, depth) => {
      this.tree.append(this.makeRow(o, depth));
      if (!this.collapsed.has(o.userData.s3d.id)) for (const c of o.children) if (isS3D(c)) walk(c, depth + 1);
    };
    top.forEach(o => walk(o, 0));
    this.tree.append(h('div', { class: 'tree-root-drop' }));
  }

  updateRow(o) {
    const row = this.tree.querySelector(`[data-id="${o.userData.s3d.id}"]`);
    if (row) row.replaceWith(this.makeRow(o, +row.dataset.depth));
  }

  makeRow(o, depth) {
    const ed = this.editor, s = o.userData.s3d;
    const kids = o.children.filter(isS3D);
    const sel = ed.selection.includes(o);
    const row = h('div', {
      class: 'tree-row' + (sel ? ' sel' : '') + (o === ed.primary ? ' primary' : '') + (!o.visible ? ' hiddenobj' : ''),
      'data-id': s.id, 'data-depth': depth, draggable: 'true', style: { paddingLeft: (4 + depth * 14) + 'px' }
    });
    const tw = h('span', { class: 'tw' + (this.collapsed.has(s.id) ? '' : ' open') });
    if (kids.length) {
      tw.append(ic('chevron'));
      tw.onclick = (e) => { e.stopPropagation(); if (this.collapsed.has(s.id)) this.collapsed.delete(s.id); else this.collapsed.add(s.id); this.render(); };
    }
    const tIcon = ic(s.rig ? ({ human: 'human', cat: 'cat', dog: 'dog' }[s.rig.kind] || 'bone') : s.joint && s.joint.bone ? 'bone' : s.skin ? 'human' : typeIcon(s.type), 'ic ti' + (LIGHT_TYPES.has(s.type) ? ' light' : s.type === 'joint' ? ' joint' : s.type === 'camera' ? ' camera' : ''));
    const name = h('span', { class: 'tn' }, o.name || t(typeNameKey(s.type)));
    if (s.type === 'camera' && ed.activeCamera() === o) name.append(h('span', { style: { color: 'var(--ok)', marginLeft: '6px', fontSize: '10.5px', fontWeight: 700 } }, '● ' + t('ui.active')));
    row.append(tw, tIcon, name);
    if (s.keys && s.keys.length) row.append(h('span', { class: 'tk', title: t('ui.animated') }));
    const eye = h('button', { class: 'tb' + (!o.visible ? ' on' : ''), 'data-tip': t('ui.toggleVisible') });
    eye.append(ic(o.visible ? 'eye' : 'eyeOff'));
    eye.onclick = (e) => { e.stopPropagation(); const before = new Map([[o, captureObject(o)]]); o.visible = !o.visible; ed.autoKey([o], before); ed.commit('visibility'); ed.emit('object', o); };
    const lock = h('button', { class: 'tb' + (s.locked ? ' on' : ''), 'data-tip': t('ui.toggleLock') });
    lock.append(ic(s.locked ? 'lock' : 'unlock'));
    lock.onclick = (e) => { e.stopPropagation(); s.locked = !s.locked; ed.commit('lock'); ed.emit('object', o); ed.emit('select'); };
    row.append(eye, lock);

    row.addEventListener('click', (e) => {
      if (e.shiftKey && ed.primary) {
        // range select in visible order
        const rows = [...this.tree.querySelectorAll('.tree-row')].map(r => ed.find(r.dataset.id));
        const a = rows.indexOf(ed.primary), b = rows.indexOf(o);
        if (a >= 0 && b >= 0) { ed.select(rows.slice(Math.min(a, b), Math.max(a, b) + 1).filter(Boolean)); return; }
      }
      if (e.ctrlKey || e.metaKey) ed.select([o], 'toggle'); else ed.select([o]);
    });
    row.addEventListener('dblclick', (e) => { e.stopPropagation(); this.rename(o, name); });
    row.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!ed.selection.includes(o)) ed.select([o]);
      this.app.contextMenu(e.clientX, e.clientY);
    });

    // drag & drop
    row.addEventListener('dragstart', (e) => { this.drag = o; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', s.id); });
    row.addEventListener('dragend', () => { this.drag = null; this.clearDrop(); });
    row.addEventListener('dragover', (e) => {
      if (!this.drag) return;
      const objs = this.dragObjs();
      if (objs.includes(o) || objs.some(d => ed.isAncestor(d, o))) return;
      e.preventDefault();
      const r = row.getBoundingClientRect(), y = (e.clientY - r.top) / r.height;
      this.clearDrop();
      row.classList.add(y < 0.25 ? 'drop-before' : y > 0.75 ? 'drop-after' : 'drop-in');
    });
    row.addEventListener('dragleave', () => row.classList.remove('drop-before', 'drop-after', 'drop-in'));
    row.addEventListener('drop', (e) => {
      if (!this.drag) return;
      e.preventDefault(); e.stopPropagation();
      const mode = row.classList.contains('drop-in') ? 'in' : row.classList.contains('drop-before') ? 'before' : 'after';
      this.clearDrop();
      const objs = this.dragObjs();
      if (mode === 'in') {
        objs.forEach(d => ed.setParent(d, o));
        this.collapsed.delete(s.id);
      } else {
        const parent = o.parent;
        const sib = parent.children.filter(isS3D);
        let idx = sib.indexOf(o) + (mode === 'after' ? 1 : 0);
        for (const d of objs) {
          const cur = sib.indexOf(d);
          if (d.parent === parent && cur >= 0 && cur < idx) idx--;
          ed.setParent(d, parent === ed.root ? null : parent, idx);
          idx++;
        }
      }
      ed.commit('parent');
      this.drag = null;
    });
    return row;
  }

  clearDrop() { this.tree.querySelectorAll('.drop-before,.drop-after,.drop-in').forEach(r => r.classList.remove('drop-before', 'drop-after', 'drop-in')); }

  rename(o, nameEl) {
    const ed = this.editor;
    const inp = h('input', { value: o.name || '' });
    nameEl.innerHTML = '';
    nameEl.append(inp);
    inp.focus(); inp.select();
    const done = (ok) => {
      if (ok) { o.name = inp.value.trim() || o.name; ed.commit('rename'); }
      ed.emit('hierarchy');
    };
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); if (e.key === 'Escape') { inp.onblur = null; done(false); } });
    inp.onblur = () => done(true);
  }

  renameSelected() {
    const o = this.editor.primary;
    if (!o) return;
    const row = this.tree.querySelector(`[data-id="${o.userData.s3d.id}"] .tn`);
    if (row) this.rename(o, row);
  }
}
