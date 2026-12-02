/* Slaxx3D – floating render preview: the final image through the scene camera (realtime or progressive pathtracer).
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import { h, ic, iconBtn } from './dom.js';
import { t } from '../i18n.js';
import { createRenderer, renderCamera, hideEditorStuff, PathTraceSession } from '../render/engine.js';

export class Preview {
  constructor(editor, viewportEl, app) {
    this.editor = editor;
    this.app = app;
    this.visible = true;
    this.mode = 'realtime';
    this.width = 340;
    this.canvas = h('canvas');
    this.stat = h('div', { class: 'pstat' });
    this.ptBtn = h('button', { class: 'opt', type: 'button', 'data-tip': t('prev.ptTip'), onclick: () => this.setMode(this.mode === 'path' ? 'realtime' : 'path') }, ic('sparkle'), ' ', t('prev.path'));
    this.ptBtn.style.display = 'inline-flex'; this.ptBtn.style.alignItems = 'center'; this.ptBtn.style.gap = '4px';
    const seg = h('div', { class: 'seg', style: { padding: '1px' } }, this.ptBtn);
    this.minBtn = iconBtn('min', t('prev.minimize'), () => { this.el.classList.toggle('min'); this.dirty = true; }, 'sm');
    const head = h('div', { class: 'ph' }, ic('preview'), h('span', {}, t('prev.title')), h('span', { class: 'grow' }), seg, this.minBtn, iconBtn('x', t('ui.close'), () => this.show(false), 'sm'));
    this.resizeEl = h('div', { class: 'resize' });
    this.el = h('div', { class: 'preview' }, this.resizeEl, head, h('div', { class: 'pc' }, this.canvas, this.stat));
    viewportEl.append(this.el);
    this.renderer = createRenderer(this.canvas, { preserve: false });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.dirty = true;
    this.session = null;
    for (const ev of ['hierarchy', 'object', 'world', 'frame', 'animated', 'keys', 'transform', 'history']) editor.on(ev, () => { this.dirty = true; });
    this._drag(head);
    this._resize();
    this.layout();
    this._loop = this._loop.bind(this);
    this._last = 0;
    requestAnimationFrame(this._loop);
  }

  get aspect() { const v = this.editor.render.video; return v.w / v.h; }

  layout() {
    const w = this.width, hgt = Math.round(w / this.aspect);
    this.canvas.style.height = hgt + 'px';
    this.renderer.setSize(w, hgt, false);
    this.el.style.width = w + 'px';
    this.dirty = true;
  }

  show(v) {
    this.visible = v;
    this.el.classList.toggle('hidden', !v);
    this.dirty = true;
    this.app.updateToolbar && this.app.updateToolbar();
    if (!v) this.setMode('realtime');
  }

  setMode(m) {
    this.mode = m;
    this.ptBtn.classList.toggle('active', m === 'path');
    if (m !== 'path' && this.session) { this.session.dispose(); this.session = null; }
    this.dirty = true;
  }

  _drag(head) {
    head.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      const vp = this.el.parentElement.getBoundingClientRect();
      const r = this.el.getBoundingClientRect();
      const ox = e.clientX - r.left, oy = e.clientY - r.top;
      head.setPointerCapture(e.pointerId);
      const mv = (ev) => {
        const x = Math.max(0, Math.min(vp.width - r.width, ev.clientX - vp.left - ox));
        const y = Math.max(0, Math.min(vp.height - 30, ev.clientY - vp.top - oy));
        this.el.style.left = x + 'px'; this.el.style.top = y + 'px'; this.el.style.right = 'auto'; this.el.style.bottom = 'auto';
      };
      const up = () => { head.removeEventListener('pointermove', mv); head.removeEventListener('pointerup', up); };
      head.addEventListener('pointermove', mv); head.addEventListener('pointerup', up);
    });
  }
  _resize() {
    this.resizeEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.resizeEl.setPointerCapture(e.pointerId);
      const x0 = e.clientX, w0 = this.width;
      const r = this.el.getBoundingClientRect();
      const right = r.right;
      const mv = (ev) => {
        this.width = Math.max(220, Math.min(1100, w0 - (ev.clientX - x0)));
        if (this.el.style.left) this.el.style.left = (right - this.width - this.el.parentElement.getBoundingClientRect().left) + 'px';
        this.layout();
      };
      const up = () => { this.resizeEl.removeEventListener('pointermove', mv); this.resizeEl.removeEventListener('pointerup', up); };
      this.resizeEl.addEventListener('pointermove', mv); this.resizeEl.addEventListener('pointerup', up);
    });
  }

  _loop(now) {
    requestAnimationFrame(this._loop);
    if (!this.visible || this.el.classList.contains('min') || this.app.busy) return;
    const ed = this.editor;
    const W = Math.round(this.width), H = Math.round(this.width / this.aspect);
    if (this.mode === 'path') {
      if (this.dirty) {
        this.dirty = false;
        if (!this.session) { this.session = new PathTraceSession(this.renderer, ed); this.session.bounces = ed.render.bounces || 5; }
        const restore = hideEditorStuff(ed, { pathtracer: true });
        try { this.session.setup(renderCamera(ed, W / H)); } finally { restore(); }
        this.session.teardown();
        this._ptStart = performance.now();
      }
      if (this.session.samples < (ed.render.samples || 64) * 4) {
        const restore = hideEditorStuff(ed, { pathtracer: true });
        try { this.session.sample(); } finally { restore(); }
        this.stat.textContent = t('prev.samples', { n: Math.floor(this.session.samples) });
      } else this.stat.textContent = t('prev.done', { n: Math.floor(this.session.samples), s: ((performance.now() - this._ptStart) / 1000).toFixed(1) });
      return;
    }
    if (!this.dirty || now - this._last < 33) return;
    this.dirty = false;
    this._last = now;
    const cam = renderCamera(ed, W / H);
    const restore = hideEditorStuff(ed);
    try {
      ed.atmosphere.prepare(this.renderer);
      this.renderer.render(ed.scene, cam);
    } finally { restore(); }
    const c = ed.activeCamera();
    this.stat.textContent = (c ? (c.name || t('n.camera')) : t('prev.noCam')) + ' · ' + this.app.timeline.fmtTime(ed.anim.frame);
  }
}
