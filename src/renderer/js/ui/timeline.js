/* Slaxx3D – timeline: playback controls, ruler, keyframe tracks (move, ease, delete).
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import { h, ic, iconBtn, numField, selectField, showMenu, toast } from './dom.js';
import { t } from '../i18n.js';
import { EASES, allKeyFrames } from '../core/animation.js';
import { typeNameKey } from '../core/objects.js';
import { typeIcon } from './outliner.js';

const ROW_H = 24, RULER_H = 26;

export class Timeline {
  constructor(editor, panel, app) {
    this.editor = editor;
    this.app = app;
    this.playing = false;
    this.view = null; // [f0, f1]
    this.scrollY = 0;
    this.selKeys = []; // {track, f}
    this.panel = panel;

    const ed = editor, a = () => ed.anim;
    this.timeEl = h('div', { class: 'tl-time' });
    this.playBtn = iconBtn('play', t('tl.play'), () => this.toggle(), 'play-btn');
    this.playBtn.setAttribute('data-key', t('key.space'));
    this.frameF = numField({ value: 0, axis: 'd', label: 'F', min: 0, int: true, step: 1, onChange: (v, f) => { if (f) ed.setFrame(v); } });
    this.startF = numField({ value: a().start, axis: 'd', label: '⇤', min: 0, int: true, step: 1, onChange: (v, f) => { if (f) { a().start = Math.min(v, a().end - 1); ed.commit('range'); this.fit(); } } });
    this.endF = numField({ value: a().end, axis: 'd', label: '⇥', min: 1, int: true, step: 1, onChange: (v, f) => { if (f) { a().end = Math.max(v, a().start + 1); ed.commit('range'); this.fit(); } } });
    this.fpsSel = selectField({ value: String(a().fps), options: [12, 15, 24, 25, 30, 50, 60].map(v => ({ value: String(v), label: v + ' fps' })), onChange: (v) => { a().fps = +v; ed.commit('fps'); this.draw(); } });
    this.fpsSel.style.flex = '0 0 82px';
    this.loopBtn = iconBtn('loop', t('tl.loop'), () => { a().loop = !a().loop; this.updateBar(); });
    this.autoBtn = iconBtn('autokey', t('tl.autokey'), () => { a().autokey = !a().autokey; this.updateBar(); ed.emit('keys'); });
    this.autoBtn.style.color = 'var(--danger)';
    const keyBtn = h('button', { class: 'btn sm', 'data-tip': t('tip.setKey'), 'data-key': 'K', onclick: () => app.cmd('key') }, h('span', { class: 'kd' }), t('insp.setKey'));
    this.durEl = h('span', { class: 'hex' });
    const bar = h('div', { class: 'tl-bar' },
      iconBtn('first', t('tl.first'), () => ed.setFrame(a().start)),
      iconBtn('prevKey', t('tl.prevKey'), () => this.jumpKey(-1)),
      iconBtn('prev', t('tl.prevFrame'), () => ed.setFrame(Math.max(0, a().frame - 1))),
      this.playBtn,
      iconBtn('next', t('tl.nextFrame'), () => ed.setFrame(a().frame + 1)),
      iconBtn('nextKey', t('tl.nextKey'), () => this.jumpKey(1)),
      iconBtn('last', t('tl.last'), () => ed.setFrame(a().end)),
      this.loopBtn,
      h('div', { class: 'sep' }), this.timeEl, this.frameF,
      h('div', { class: 'sep' }), this.autoBtn, keyBtn,
      h('button', { class: 'btn sm', 'data-tl': 'campath', 'data-tip': t('tip.campath'), onclick: () => app.cmd('campath') }, ic('path'), t('path.button')),
      h('button', { class: 'btn sm', 'data-tl': 'motion', 'data-tip': t('tip.motion'), onclick: () => app.cmd('motion') }, ic('car'), t('mo.button')),
      h('div', { class: 'grow' }),
      h('label', {}, t('tl.range')), this.startF, this.endF, this.durEl, this.fpsSel,
      iconBtn('focus', t('tl.fit'), () => this.fit()));
    this.names = h('div', { class: 'tl-names' });
    this.canvas = h('canvas');
    this.hint = h('div', { class: 'tl-hint' });
    this.tracksEl = h('div', { class: 'tl-tracks', tabindex: '0' }, this.canvas, this.hint);
    panel.append(bar, h('div', { class: 'tl-body' }, this.names, this.tracksEl));

    this.ro = new ResizeObserver(() => this.draw());
    this.ro.observe(this.tracksEl);
    for (const e of ['keys', 'hierarchy', 'select']) ed.on(e, () => { this.rebuildRows(); });
    ed.on('frame', () => { this.updateBar(); this.draw(); this.autoScroll(); });
    ed.on('history', (k) => { if (k !== 'commit') this.selKeys = []; this.rebuildRows(); this.updateBar(); });
    this.setupMouse();
    this.fit();
    this.rebuildRows();
    this.updateBar();
  }

  fmtTime(f) {
    const fps = this.editor.anim.fps, s = f / fps;
    const m = Math.floor(s / 60), sec = Math.floor(s % 60), fr = Math.round(f % fps);
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(fr).padStart(2, '0')}`;
  }

  updateBar() {
    const a = this.editor.anim;
    this.timeEl.textContent = this.fmtTime(a.frame);
    this.frameF.set(a.frame);
    this.startF.set(a.start); this.endF.set(a.end);
    this.fpsSel.set(String(a.fps));
    this.loopBtn.classList.toggle('active', a.loop);
    this.autoBtn.classList.toggle('active', a.autokey);
    if (a.autokey) this.autoBtn.style.color = ''; else this.autoBtn.style.color = 'var(--danger)';
    this.durEl.textContent = ((a.end - a.start) / a.fps).toFixed(1) + ' s';
    // only swap the icon when the state really changes: replacing it on every frame swallowed the click
    // (mouse down and up landed on two different icon elements) → "pause" did not work during playback
    const want = this.playing ? 'pause' : 'play';
    if (this._playIcon !== want) {
      this._playIcon = want;
      this.playBtn.innerHTML = ic(want).outerHTML;
    }
  }

  /* ---------- rows ---------- */
  rebuildRows() {
    const ed = this.editor;
    const rows = [];
    rows.push({ world: true, keys: ed.anim.worldKeys, name: t('tl.world'), icon: 'world' });
    ed.forEachObject(o => {
      const s = o.userData.s3d;
      if (s.keys.length || ed.selection.includes(o)) rows.push({ obj: o, keys: s.keys, name: o.name || t(typeNameKey(s.type)), icon: typeIcon(s.type) });
    });
    this.rows = rows;
    this.selKeys = this.selKeys.filter(k => rows.some(r => r.keys === k.track));
    this.names.innerHTML = '';
    this.names.append(h('div', { style: { height: RULER_H + 'px', borderBottom: '1px solid var(--line)' } }));
    const inner = h('div', { style: { transform: `translateY(${-this.scrollY}px)` } });
    for (const r of rows) {
      const el = h('div', { class: 'tl-row' + (r.world ? ' world' : '') + (r.obj && ed.selection.includes(r.obj) ? ' sel' : ''), style: { height: ROW_H + 'px' } }, ic(r.icon), r.name);
      el.onclick = () => { if (r.obj) ed.select([r.obj]); else this.app.inspector.showTab('world'); };
      inner.append(el);
    }
    this.namesInner = inner;
    this.names.append(inner);
    const any = rows.some(r => r.keys.length);
    this.hint.textContent = any ? '' : t('tl.hint');
    this.draw();
  }

  /* ---------- geometry ---------- */
  fit() {
    const a = this.editor.anim;
    const pad = Math.max(2, Math.round((a.end - a.start) * 0.04));
    this.view = [a.start - pad, a.end + pad];
    this.draw();
  }
  get width() { return this.tracksEl.clientWidth; }
  f2x(f) { const [a, b] = this.view; return (f - a) / (b - a) * this.width; }
  x2f(x) { const [a, b] = this.view; return a + x / this.width * (b - a); }
  autoScroll() {
    const f = this.editor.anim.frame, [a, b] = this.view;
    if (f < a || f > b) { const span = b - a; this.view = [f - span * 0.1, f + span * 0.9]; this.draw(); }
  }

  /* ---------- drawing ---------- */
  draw() {
    const c = this.canvas, el = this.tracksEl;
    const W = el.clientWidth, H = el.clientHeight;
    if (!W || !H || !this.view) return;
    const dpr = window.devicePixelRatio || 1;
    if (c.width !== W * dpr || c.height !== H * dpr) { c.width = W * dpr; c.height = H * dpr; }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cs = getComputedStyle(document.body);
    const col = (v) => cs.getPropertyValue(v).trim();
    const a = this.editor.anim;
    g.clearRect(0, 0, W, H);
    // rows background
    g.save();
    g.beginPath(); g.rect(0, RULER_H, W, H - RULER_H); g.clip();
    (this.rows || []).forEach((r, i) => {
      const y = RULER_H + i * ROW_H - this.scrollY;
      g.fillStyle = i % 2 ? col('--track2') : col('--track');
      g.fillRect(0, y, W, ROW_H);
      if (r.obj && this.editor.selection.includes(r.obj)) { g.fillStyle = 'rgba(59,140,255,.10)'; g.fillRect(0, y, W, ROW_H); }
    });
    // outside range shade
    g.fillStyle = document.documentElement.dataset.theme === 'light' ? 'rgba(20,40,80,.07)' : 'rgba(0,0,0,.22)';
    const xs = this.f2x(a.start), xe = this.f2x(a.end);
    g.fillRect(0, RULER_H, Math.max(0, xs), H); g.fillRect(xe, RULER_H, W - xe, H);
    // grid lines
    const step = this.gridStep();
    g.strokeStyle = col('--line'); g.lineWidth = 1;
    for (let f = Math.ceil(this.view[0] / step) * step; f <= this.view[1]; f += step) {
      const x = Math.round(this.f2x(f)) + 0.5;
      g.beginPath(); g.moveTo(x, RULER_H); g.lineTo(x, H); g.stroke();
    }
    // keys
    (this.rows || []).forEach((r, i) => {
      const y = RULER_H + i * ROW_H - this.scrollY + ROW_H / 2;
      if (y < RULER_H - ROW_H || y > H + ROW_H) return;
      const ks = r.keys;
      for (let k = 0; k < ks.length - 1; k++) {
        const x1 = this.f2x(ks[k].f), x2 = this.f2x(ks[k + 1].f);
        g.strokeStyle = ks[k].e === 'step' ? 'rgba(255,93,108,.6)' : ks[k].e === 'linear' ? 'rgba(127,196,255,.55)' : 'rgba(255,197,49,.45)';
        g.lineWidth = 2;
        if (ks[k].e === 'step') g.setLineDash([3, 3]); else g.setLineDash([]);
        g.beginPath(); g.moveTo(x1, y); g.lineTo(x2, y); g.stroke();
      }
      g.setLineDash([]);
      for (const k of ks) {
        const x = this.f2x(k.f);
        const sel = this.selKeys.some(s => s.track === ks && s.f === k.f);
        g.save(); g.translate(x, y); g.rotate(Math.PI / 4);
        g.fillStyle = sel ? '#ffffff' : col('--key');
        g.strokeStyle = sel ? col('--accent') : 'rgba(0,0,0,.55)'; g.lineWidth = sel ? 2.5 : 1.2;
        g.fillRect(-5, -5, 10, 10); g.strokeRect(-5, -5, 10, 10);
        g.restore();
      }
    });
    g.restore();
    // ruler
    g.fillStyle = col('--bg2'); g.fillRect(0, 0, W, RULER_H);
    g.strokeStyle = col('--line'); g.beginPath(); g.moveTo(0, RULER_H - 0.5); g.lineTo(W, RULER_H - 0.5); g.stroke();
    g.fillStyle = col('--text3'); g.font = '10.5px Inter, sans-serif'; g.textBaseline = 'middle';
    for (let f = Math.ceil(this.view[0] / step) * step; f <= this.view[1]; f += step) {
      const x = Math.round(this.f2x(f)) + 0.5;
      g.strokeStyle = col('--line2'); g.beginPath(); g.moveTo(x, RULER_H - 8); g.lineTo(x, RULER_H); g.stroke();
      const lbl = f % a.fps === 0 ? (f / a.fps) + 's' : String(f);
      g.fillStyle = f % a.fps === 0 ? col('--text2') : col('--text3');
      g.fillText(lbl, x + 3, RULER_H / 2 - 1);
    }
    // all-keys markers on ruler
    g.fillStyle = col('--key');
    for (const f of allKeyFrames(this.editor)) { const x = this.f2x(f); g.fillRect(x - 1, RULER_H - 4, 2, 4); }
    // playhead
    const px = Math.round(this.f2x(a.frame)) + 0.5;
    g.strokeStyle = col('--accent'); g.lineWidth = 2;
    g.beginPath(); g.moveTo(px, 0); g.lineTo(px, H); g.stroke();
    g.fillStyle = col('--accent');
    g.beginPath(); g.moveTo(px - 7, 0); g.lineTo(px + 7, 0); g.lineTo(px + 7, 10); g.lineTo(px, 16); g.lineTo(px - 7, 10); g.closePath(); g.fill();
    if (this.namesInner) this.namesInner.style.transform = `translateY(${-this.scrollY}px)`;
  }
  gridStep() {
    const span = this.view[1] - this.view[0], px = this.width / span;
    const fps = this.editor.anim.fps;
    for (const s of [1, 2, 5, 10, Math.round(fps / 2), fps, fps * 2, fps * 5, fps * 10, fps * 30, fps * 60]) if (s * px >= 46) return s;
    return fps * 120;
  }

  /* ---------- interaction ---------- */
  hitKey(x, y) {
    const i = Math.floor((y - RULER_H + this.scrollY) / ROW_H);
    const r = this.rows && this.rows[i];
    if (!r || y < RULER_H) return null;
    let best = null, bd = 8;
    for (const k of r.keys) { const d = Math.abs(this.f2x(k.f) - x); if (d <= bd) { bd = d; best = k; } }
    return best ? { row: r, key: best } : { row: r, key: null };
  }

  setupMouse() {
    const el = this.tracksEl, ed = this.editor;
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.altKey) {
        if (e.ctrlKey || e.metaKey) {
          const f = this.x2f(e.offsetX), k = Math.exp(e.deltaY * 0.0015);
          this.view = [f - (f - this.view[0]) * k, f + (this.view[1] - f) * k];
        } else {
          const d = (e.deltaX || e.deltaY) / this.width * (this.view[1] - this.view[0]);
          this.view = [this.view[0] + d, this.view[1] + d];
        }
      } else {
        const max = Math.max(0, (this.rows.length) * ROW_H - (el.clientHeight - RULER_H) + 8);
        this.scrollY = Math.max(0, Math.min(max, this.scrollY + e.deltaY * 0.5));
      }
      this.draw();
    }, { passive: false });

    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      el.focus();
      el.setPointerCapture(e.pointerId);
      const x = e.offsetX, y = e.offsetY;
      if (y < RULER_H) { this.scrub(e); return; }
      const hit = this.hitKey(x, y);
      if (hit && hit.key) {
        const ref = { track: hit.row.keys, f: hit.key.f };
        const already = this.selKeys.some(s => s.track === ref.track && s.f === ref.f);
        if (e.shiftKey) { if (already) this.selKeys = this.selKeys.filter(s => !(s.track === ref.track && s.f === ref.f)); else this.selKeys.push(ref); }
        else if (!already) this.selKeys = [ref];
        if (hit.row.obj && !ed.selection.includes(hit.row.obj)) { ed._muted++; ed.selection = [hit.row.obj]; ed._muted--; this.app.viewport.attachGizmo(); this.app.inspector.build(); this.app.outliner.render(); }
        this.dragKeys(e);
      } else {
        this.selKeys = [];
        if (hit && hit.row.obj && !ed.selection.includes(hit.row.obj)) ed.select([hit.row.obj]);
        this.scrub(e);
      }
      this.draw();
    });
    el.addEventListener('dblclick', (e) => {
      const hit = this.hitKey(e.offsetX, e.offsetY);
      if (!hit || hit.key) return;
      ed.setFrame(Math.round(this.x2f(e.offsetX)));
      if (hit.row.world) ed.keyWorld(); else ed.keyObjects([hit.row.obj]);
      ed.commit('key');
    });
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const hit = this.hitKey(e.offsetX, e.offsetY);
      if (hit && hit.key && !this.selKeys.some(s => s.track === hit.row.keys && s.f === hit.key.f)) this.selKeys = [{ track: hit.row.keys, f: hit.key.f }];
      this.draw();
      if (!this.selKeys.length) return;
      const items = [{ title: t('tl.ease') }];
      for (const es of EASES) items.push({ label: t('ease.' + es), icon: 'key', action: () => { this.forSelKeys(k => { k.e = es; }); ed.commit('ease'); this.draw(); } });
      items.push('-', { label: t('tl.copyKey'), icon: 'duplicate', action: () => this.copyToFrame() });
      items.push({ label: t('tl.delKeys'), icon: 'trash', hint: 'Entf', action: () => this.deleteSelKeys() });
      showMenu(e.clientX, e.clientY, items);
    });
    el.addEventListener('keydown', (e) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && this.selKeys.length) { e.preventDefault(); e.stopPropagation(); this.deleteSelKeys(); }
    });
  }

  forSelKeys(fn) {
    for (const s of this.selKeys) { const k = s.track.find(k => k.f === s.f); if (k) fn(k, s); }
  }
  deleteSelKeys() {
    for (const s of this.selKeys) { const i = s.track.findIndex(k => k.f === s.f); if (i >= 0) s.track.splice(i, 1); }
    this.selKeys = [];
    this.editor.emit('keys');
    this.editor.commit('delkeys');
    this.editor.evaluate();
  }
  copyToFrame() {
    const f = this.editor.anim.frame;
    for (const s of this.selKeys) {
      const k = s.track.find(k => k.f === s.f);
      if (!k || k.f === f) continue;
      const i = s.track.findIndex(x => x.f === f);
      const c = { f, e: k.e, p: JSON.parse(JSON.stringify(k.p)) };
      if (i >= 0) s.track[i] = c; else { s.track.push(c); s.track.sort((a, b) => a.f - b.f); }
    }
    this.editor.emit('keys'); this.editor.commit('copykey'); this.editor.evaluate();
    toast(t('msg.keyCopied', { f }));
  }

  scrub(e) {
    const el = this.tracksEl;
    const set = (ev) => { const r = el.getBoundingClientRect(); this.editor.setFrame(Math.max(0, Math.round(this.x2f(ev.clientX - r.left)))); };
    set(e);
    const mv = (ev) => set(ev);
    const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
  }

  dragKeys(e) {
    const el = this.tracksEl, ed = this.editor;
    const x0 = e.clientX;
    const orig = this.selKeys.map(s => ({ s, k: s.track.find(k => k.f === s.f), f0: s.f })).filter(o => o.k);
    const moving = new Set(orig.map(o => o.k));
    let delta = 0, moved = false;
    const mv = (ev) => {
      const d = Math.round((ev.clientX - x0) / this.width * (this.view[1] - this.view[0]));
      if (d === delta) return;
      const ok = orig.every(({ s, f0 }) => f0 + d >= 0 && !s.track.some(k => !moving.has(k) && k.f === f0 + d));
      if (!ok) return;
      for (const o of orig) { o.k.f = o.f0 + d; o.s.f = o.f0 + d; }
      delta = d; moved = true;
      this.draw();
    };
    const up = () => {
      el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up);
      for (const { s } of orig) s.track.sort((a, b) => a.f - b.f);
      if (moved) { ed.emit('keys'); ed.commit('movekeys'); ed.evaluate(); }
      else if (orig.length === 1) ed.setFrame(orig[0].s.f);
    };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
  }

  jumpKey(dir) {
    const ed = this.editor, f = ed.anim.frame;
    let frames = [];
    if (ed.selection.length) ed.selection.forEach(o => o.userData.s3d.keys.forEach(k => frames.push(k.f)));
    if (!frames.length) frames = allKeyFrames(ed);
    frames = [...new Set(frames)].sort((a, b) => a - b);
    const nf = dir > 0 ? frames.find(x => x > f) : frames.reverse().find(x => x < f);
    if (nf !== undefined) ed.setFrame(nf);
  }

  /* ---------- playback ---------- */
  toggle() { if (this.playing) this.stop(); else this.play(); }
  play() {
    const ed = this.editor, a = ed.anim;
    if (this.playing) return;
    if (a.frame >= a.end) ed.setFrame(a.start);
    this.playing = true;
    const t0 = performance.now(), f0 = a.frame;
    const step = () => {
      if (!this.playing) return;
      let f = f0 + Math.floor((performance.now() - t0) / 1000 * a.fps);
      if (f > a.end) {
        if (a.loop) { const len = a.end - a.start + 1; f = a.start + ((f - a.start) % len); }
        else { ed.setFrame(a.end); this.stop(); return; }
      }
      ed.setFrame(f);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    this.updateBar();
  }
  stop() { this.playing = false; this.updateBar(); }
}
