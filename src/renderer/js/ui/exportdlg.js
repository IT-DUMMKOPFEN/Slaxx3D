/* Slaxx3D – export dialogs: PNG image (+ sequence), MP4 film, 3D models for Blender.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import { h, ic, modal, numField, selectField, toggle, row, slider, toast } from './dom.js';
import { t } from '../i18n.js';
import { platform } from '../platform.js';
import { FrameRenderer, pixelsToPNG, stereoOutputSize } from '../render/engine.js';
import { evaluate } from '../core/animation.js';
import { exportGLTF, exportOBJ, exportSTL } from '../core/io.js';

export const SIZE_PRESETS = [
  { id: '720', w: 1280, h: 720, l: 'HD 720p' },
  { id: '1080', w: 1920, h: 1080, l: 'Full HD 1080p' },
  { id: '1440', w: 2560, h: 1440, l: 'QHD 1440p' },
  { id: '4k', w: 3840, h: 2160, l: '4K UHD' },
  { id: 'w720', w: 1680, h: 720, l: '21:9 · 720p' },
  { id: 'w1080', w: 2560, h: 1080, l: '21:9 · 1080p' },
  { id: 'w1440', w: 3440, h: 1440, l: '21:9 · 2K' },
  { id: 'w4k', w: 5040, h: 2160, l: '21:9 · 4K' },
  { id: '8k', w: 7680, h: 4320, l: '8K UHD', pro: true, img: true },
  { id: 'v916', w: 1080, h: 1920, l: 'size.portrait' },
  { id: 'sq', w: 1080, h: 1080, l: 'size.square' },
  { id: 'custom', w: 0, h: 0, l: 'size.custom' }
];
export const QUALITY = {
  draft: { crf: 28, preset: 'veryfast' },
  standard: { crf: 23, preset: 'medium' },
  high: { crf: 18, preset: 'slow' },
  max: { crf: 14, preset: 'slow' }
};

const STEREO_SVG = {
  'none': '<rect x="6" y="6" width="44" height="24" rx="2" fill="none" stroke="currentColor" stroke-width="2"/>',
  'anaglyph-rc': '<rect x="4" y="6" width="40" height="24" rx="2" fill="#ff5d6c" fill-opacity=".55"/><rect x="12" y="6" width="40" height="24" rx="2" fill="#33d3e0" fill-opacity=".55"/>',
  'anaglyph-rg': '<rect x="4" y="6" width="40" height="24" rx="2" fill="#ff5d6c" fill-opacity=".55"/><rect x="12" y="6" width="40" height="24" rx="2" fill="#3ad29f" fill-opacity=".55"/>',
  'sbs': '<rect x="4" y="6" width="23" height="24" rx="2" fill="currentColor" fill-opacity=".35" stroke="currentColor"/><rect x="29" y="6" width="23" height="24" rx="2" fill="currentColor" fill-opacity=".2" stroke="currentColor"/><text x="11" y="22" font-size="10" fill="currentColor">L</text><text x="36" y="22" font-size="10" fill="currentColor">R</text>',
  'tb': '<rect x="8" y="3" width="40" height="14" rx="2" fill="currentColor" fill-opacity=".35" stroke="currentColor"/><rect x="8" y="19" width="40" height="14" rx="2" fill="currentColor" fill-opacity=".2" stroke="currentColor"/><text x="24" y="14" font-size="9" fill="currentColor">L</text><text x="24" y="30" font-size="9" fill="currentColor">R</text>'
};

function even(v) { return Math.max(2, Math.round(v / 2) * 2); }

/* ---------- shared UI blocks ---------- */
function sizeBlock(state, forImage, onChange) {
  const wrap = h('div', {});
  const presets = h('div', { class: 'presets' });
  const custom = h('div', { class: 'two', style: { marginTop: '4px' } });
  const wF = numField({ value: state.w, axis: 'd', label: 'B', min: 16, max: 16384, int: true, step: 2, unit: 'px', onChange: (v, f) => { state.w = v; if (state.lock) { state.h = Math.round(v / state.ratio); hF.set(state.h); } onChange(); } });
  const hF = numField({ value: state.h, axis: 'd', label: 'H', min: 16, max: 16384, int: true, step: 2, unit: 'px', onChange: (v, f) => { state.h = v; if (state.lock) { state.w = Math.round(v * state.ratio); wF.set(state.w); } onChange(); } });
  const lock = toggle({ value: state.lock, label: t('exp.lockRatio'), onChange: (v) => { state.lock = v; state.ratio = state.w / state.h; } });
  custom.append(row(t('exp.width'), wF), row(t('exp.height'), hF), h('div', {}, lock));
  const draw = () => {
    presets.innerHTML = '';
    for (const p of SIZE_PRESETS) {
      if (p.img && !forImage) continue;
      const lbl = p.l.startsWith('size.') ? t(p.l) : p.l;
      const isAct = state.preset === p.id;
      const r = p.w ? p.w / p.h : 1.4;
      const bw = r >= 1 ? 30 : 30 * r, bh = r >= 1 ? 30 / r : 30;
      const el = h('div', { class: 'preset' + (isAct ? ' active' : '') + (p.pro ? ' pro' : '') },
        h('div', { class: 'ratio', style: { width: bw + 'px', height: bh + 'px', borderStyle: p.w ? 'solid' : 'dashed' } }),
        h('b', {}, lbl), h('small', {}, p.w ? `${p.w} × ${p.h}` : t('size.customHint')));
      el.onclick = () => {
        state.preset = p.id;
        if (p.w) { state.w = p.w; state.h = p.h; wF.set(p.w); hF.set(p.h); }
        state.ratio = state.w / state.h;
        draw(); onChange();
      };
      presets.append(el);
    }
    custom.classList.toggle('hidden', state.preset !== 'custom');
  };
  draw();
  wrap.append(presets, custom);
  return wrap;
}

function engineBlock(state, ed, onChange) {
  const sec = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, ic('sparkle'), t('exp.engine')));
  const seg = h('div', { class: 'seg' });
  const mk = (k, l) => { const b = h('button', { class: 'opt' + (state.engine === k ? ' active' : ''), type: 'button' }, l); b.onclick = () => { state.engine = k; [...seg.children].forEach(c => c.classList.remove('active')); b.classList.add('active'); ptRows.classList.toggle('hidden', k !== 'pathtracer'); onChange(); }; return b; };
  seg.append(mk('realtime', t('exp.realtime')), mk('pathtracer', t('exp.pathtracer')));
  sec.append(seg);
  const ptRows = h('div', { class: state.engine === 'pathtracer' ? '' : 'hidden' });
  ptRows.append(row(t('exp.samples'), slider({ value: state.samples, min: 8, max: 1024, step: 8, prec: 0, int: true, onChange: (v) => { state.samples = v; onChange(); } })));
  const b = row(t('exp.bounces'), slider({ value: state.bounces, min: 1, max: 12, step: 1, prec: 0, int: true, onChange: (v) => { state.bounces = v; } }));
  b.classList.add('pro');
  ptRows.append(b, h('div', { class: 'note' }, t('exp.ptHint')));
  sec.append(ptRows);
  return sec;
}

function stereoBlock(state, onChange) {
  const sec = h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, ic('glasses'), t('exp.stereo')));
  const opts = h('div', { class: 'stereo-opts' });
  const extra = h('div', {});
  const draw = () => {
    opts.innerHTML = '';
    for (const k of Object.keys(STEREO_SVG)) {
      const el = h('div', { class: 'stereo-opt' + (state.stereo === k ? ' active' : '') });
      el.innerHTML = `<svg viewBox="0 0 56 36">${STEREO_SVG[k]}</svg>`;
      el.append(t('stereo.' + k));
      el.onclick = () => { state.stereo = k; draw(); onChange(); };
      opts.append(el);
    }
    extra.classList.toggle('hidden', state.stereo === 'none');
    fullRow.classList.toggle('hidden', !(state.stereo === 'sbs' || state.stereo === 'tb'));
  };
  const fullRow = row(t('exp.fullRes'), toggle({ value: state.full, onChange: (v) => { state.full = v; onChange(); } }));
  extra.append(row(t('exp.eyeSep'), slider({ value: state.eyeSep, min: 0.01, max: 0.5, step: 0.005, prec: 3, unit: 'm', onChange: (v) => { state.eyeSep = v; } })), fullRow,
    h('div', { class: 'note' }, t('exp.stereoHint')));
  sec.append(opts, extra);
  draw();
  return sec;
}

/* ---------- progress UI ---------- */
function progressUI() {
  const bar = h('div', {});
  const prog = h('div', { class: 'progress' }, bar);
  const txt = h('div', { class: 'note', style: { marginTop: '6px', fontVariantNumeric: 'tabular-nums' } });
  const live = h('canvas');
  const wrap = h('div', { class: 'hidden', style: { marginTop: '14px' } }, prog, txt, h('div', { class: 'render-live' }, live));
  return {
    el: wrap, show() { wrap.classList.remove('hidden'); },
    set(p, msg) { bar.style.width = (p * 100).toFixed(1) + '%'; if (msg != null) txt.textContent = msg; },
    async frame(img) {
      const sc = Math.min(1, 640 / img.width);
      live.width = Math.round(img.width * sc); live.height = Math.round(img.height * sc);
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(img.data.buffer, img.data.byteOffset, img.data.byteLength), img.width, img.height), 0, 0);
      live.getContext('2d').drawImage(c, 0, 0, live.width, live.height);
    }
  };
}
const fmtDur = (ms) => { const s = Math.round(ms / 1000); return s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60) + ' s'; };

/* =================================================================== */
export function imageDialog(app) {
  const ed = app.editor;
  const r = ed.render;
  const st = {
    w: r.png.w, h: r.png.h, preset: (SIZE_PRESETS.find(p => p.w === r.png.w && p.h === r.png.h) || { id: 'custom' }).id, lock: true, ratio: r.png.w / r.png.h,
    engine: r.engine, samples: r.samples, bounces: r.bounces, transparent: !!r.png.transparent, stereo: 'none', eyeSep: 0.065, full: false, seq: false
  };
  const sum = h('div', { class: 'sum', style: { marginTop: '12px' } });
  const upd = () => {
    const [ow, oh] = stereoOutputSize(st.stereo, st.w, st.h, st.full);
    sum.innerHTML = '';
    sum.append(t('exp.output'), ' ', h('b', {}, `${ow} × ${oh} px`), ' · PNG',
      st.transparent ? ' · ' + t('exp.transparent') : '', st.seq ? ' · ' + t('exp.sequenceN', { n: ed.anim.end - ed.anim.start + 1 }) : '');
  };
  const prog = progressUI();
  const body = h('div', {},
    h('div', { class: 'sec-title' }, t('exp.size')), sizeBlock(st, true, upd),
    engineBlock(st, ed, upd),
    h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('exp.options')),
      row(t('exp.transparentBg'), toggle({ value: st.transparent, onChange: (v) => { st.transparent = v; upd(); } })),
      row(t('exp.sequence'), toggle({ value: st.seq, onChange: (v) => { st.seq = v; upd(); } }), 'pro')),
    stereoBlock(st, upd), sum, prog.el);
  upd();
  let job = null;
  const dlg = modal({
    title: t('exp.imageTitle'), iconName: 'image', body, cls: 'wide',
    buttons: [h('span', { class: 'note' }, t('exp.frameNow', { f: ed.anim.frame })), 'grow',
      { label: t('ui.cancel'), action: () => { if (job) { job.cancelled = true; return false; } } },
      { label: t('exp.renderSave'), icon: 'image', cls: 'primary', keep: true, id: 'expGo', action: (btn) => run(btn) }],
    onClose: () => { if (job) job.cancelled = true; }
  });
  async function run(btn) {
    const name = (ed.fileName || 'Slaxx3D').replace(/\.s3d$/i, '');
    const p = await platform.saveDialog({ title: t('exp.imageTitle'), name: name + (st.seq ? '_0000.png' : '.png'), filters: [{ name: 'PNG', extensions: ['png'] }] });
    if (!p) return;
    Object.assign(ed.render.png, { w: even(st.w), h: even(st.h), transparent: st.transparent });
    Object.assign(ed.render, { engine: st.engine, samples: st.samples, bounces: st.bounces });
    btn.disabled = true; dlg.el.dataset.busy = '1';
    prog.show();
    job = { cancelled: false };
    app.busy = true;
    const fr = new FrameRenderer(ed);
    const t0 = performance.now();
    const saved = ed.anim.frame;
    if (st.seq) ed._muted++;
    try {
      const frames = st.seq ? range(ed.anim.start, ed.anim.end) : [ed.anim.frame];
      let lastPath = p;
      for (let i = 0; i < frames.length; i++) {
        if (job.cancelled) break;
        if (st.seq) { evaluate(ed, frames[i]); ed.atmosphere.apply(ed.world, ed.sunLights()); ed.applyLookAt(); ed.forEachObject(o => { if (o.userData.s3d.keys.length) ed.updateObj(o); }); }
        const img = await fr.render({
          width: even(st.w), height: even(st.h), engine: st.engine, samples: st.samples, bounces: st.bounces, transparent: st.transparent,
          stereo: { mode: st.stereo, eyeSep: st.eyeSep, full: st.full },
          onProgress: (q) => prog.set((i + q) / frames.length, t('exp.rendering', { i: i + 1, n: frames.length }) + ' · ' + fmtDur(performance.now() - t0))
        });
        if (!img || job.cancelled) break;
        await prog.frame(img);
        const png = await pixelsToPNG(img);
        lastPath = st.seq ? p.replace(/(_?\d*)?\.png$/i, '') + '_' + String(frames[i]).padStart(4, '0') + '.png' : p;
        await platform.writeFile(lastPath, png);
      }
      if (!job.cancelled) {
        prog.set(1, t('exp.done', { s: fmtDur(performance.now() - t0) }));
        toast(t('exp.saved', { p: lastPath.split(/[\\/]/).pop() }));
        app.status(t('exp.savedTo', { p: lastPath }), 'ok');
        app.emitTutorial && app.emitTutorial('image');
        platform.showItem(lastPath);
        dlg.close();
      } else { toast(t('exp.cancelled'), 'err'); dlg.close(); }
    } catch (e) {
      console.error(e);
      prog.set(0, t('exp.error') + ': ' + (e.message || e));
      toast(t('exp.error'), 'err');
    } finally {
      fr.dispose();
      app.busy = false;
      if (st.seq) { ed._muted--; ed.setFrame(saved, { force: true }); }
      btn.disabled = false; delete dlg.el.dataset.busy;
      job = null;
      app.viewport.needsRender = true;
    }
  }
}

function range(a, b) { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; }

/* =================================================================== */
export function videoDialog(app) {
  const ed = app.editor;
  const r = ed.render, v = r.video;
  const st = {
    w: v.w, h: v.h, preset: (SIZE_PRESETS.find(p => p.w === v.w && p.h === v.h) || { id: 'custom' }).id, lock: true, ratio: v.w / v.h,
    fps: v.fps || ed.anim.fps, quality: v.quality || 'high', crf: null, engine: r.engine, samples: Math.min(r.samples, 128), bounces: r.bounces,
    stereo: 'none', eyeSep: 0.065, full: false, start: ed.anim.start, end: ed.anim.end
  };
  const sum = h('div', { class: 'sum', style: { marginTop: '12px' } });
  const upd = () => {
    const [ow, oh] = stereoOutputSize(st.stereo, even(st.w), even(st.h), st.full);
    const dur = (st.end - st.start + 1) / ed.anim.fps;
    const frames = Math.max(1, Math.round(dur * st.fps));
    sum.innerHTML = '';
    sum.append(t('exp.output'), ' ', h('b', {}, `${even(ow)} × ${even(oh)} px`), ` · H.264 MP4 · ${st.fps} fps · `, h('b', {}, dur.toFixed(2) + ' s'), ` · ${frames} ${t('exp.frames')}`);
    if (st.engine === 'pathtracer') sum.append(h('div', { class: 'note warn' }, t('exp.ptSlow')));
  };
  const prog = progressUI();
  const qual = h('div', { class: 'seg' });
  for (const k of Object.keys(QUALITY)) {
    const b = h('button', { class: 'opt' + (st.quality === k ? ' active' : ''), type: 'button' }, t('q.' + k));
    b.onclick = () => { st.quality = k; [...qual.children].forEach(c => c.classList.remove('active')); b.classList.add('active'); };
    qual.append(b);
  }
  const crfRow = row(t('exp.crf'), slider({ value: QUALITY[st.quality].crf, min: 0, max: 40, step: 1, prec: 0, int: true, onChange: (x) => { st.crf = x; } }), 'pro');
  const body = h('div', {},
    h('div', { class: 'sec-title' }, t('exp.size')), sizeBlock(st, false, upd),
    h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, ic('film'), t('exp.film')),
      row(t('exp.quality'), qual), crfRow,
      row(t('exp.fps'), selectField({ value: String(st.fps), options: [24, 25, 30, 50, 60].map(x => ({ value: String(x), label: x + ' fps' })), onChange: (x) => { st.fps = +x; upd(); } })),
      row(t('exp.range'), h('div', { class: 'vec', style: { gridTemplateColumns: '1fr 1fr' } },
        numField({ value: st.start, axis: 'd', label: '⇤', min: 0, int: true, step: 1, onChange: (x) => { st.start = x; upd(); } }),
        numField({ value: st.end, axis: 'd', label: '⇥', min: 1, int: true, step: 1, onChange: (x) => { st.end = x; upd(); } }))),
      h('div', { class: 'note' }, t('exp.fpsHint'))),
    engineBlock(st, ed, upd), stereoBlock(st, upd), sum, prog.el);
  upd();
  if (!platform.canWriteFiles) body.prepend(h('div', { class: 'note warn', style: { marginBottom: '10px' } }, t('exp.desktopOnly')));
  let job = null;
  const dlg = modal({
    title: t('exp.videoTitle'), iconName: 'film', body, cls: 'wide',
    buttons: ['grow',
      { label: t('ui.cancel'), action: () => { if (job) { job.cancelled = true; return false; } } },
      { label: t('exp.renderSaveVideo'), icon: 'film', cls: 'primary', keep: true, action: (btn) => run(btn) }],
    onClose: () => { if (job) job.cancelled = true; }
  });
  async function run(btn) {
    if (!platform.canWriteFiles) { toast(t('exp.desktopOnly'), 'err'); return; }
    const name = (ed.fileName || 'Slaxx3D').replace(/\.s3d$/i, '');
    const p = await platform.saveDialog({ title: t('exp.videoTitle'), name: name + '.mp4', filters: [{ name: 'MP4', extensions: ['mp4'] }] });
    if (!p) return;
    Object.assign(ed.render.video, { w: even(st.w), h: even(st.h), fps: st.fps, quality: st.quality });
    Object.assign(ed.render, { engine: st.engine, samples: st.samples, bounces: st.bounces });
    app.preview.layout();
    btn.disabled = true; dlg.el.dataset.busy = '1';
    prog.show();
    job = { cancelled: false };
    app.busy = true;
    const fr = new FrameRenderer(ed);
    const [ow, oh] = stereoOutputSize(st.stereo, even(st.w), even(st.h), st.full).map(even);
    const q = QUALITY[st.quality];
    let encId = null;
    const saved = ed.anim.frame;
    const t0 = performance.now();
    ed._muted++;
    try {
      encId = await platform.op('videoStart', { path: p, width: ow, height: oh, fps: st.fps, crf: st.crf != null ? st.crf : q.crf, preset: q.preset });
      const animFps = ed.anim.fps;
      const dur = (st.end - st.start + 1) / animFps;
      const n = Math.max(1, Math.round(dur * st.fps));
      for (let i = 0; i < n; i++) {
        if (job.cancelled) break;
        const f = st.start + (i / st.fps) * animFps;
        evaluate(ed, f);
        ed.atmosphere.apply(ed.world, ed.sunLights());
        ed.applyLookAt();
        ed.forEachObject(o => { if (o.userData.s3d.keys.length) ed.updateObj(o); });
        const img = await fr.render({
          width: even(st.w), height: even(st.h), engine: st.engine, samples: st.samples, bounces: st.bounces,
          stereo: { mode: st.stereo, eyeSep: st.eyeSep, full: st.full },
          onProgress: (qq) => {
            const done = (i + qq) / n, el = performance.now() - t0;
            prog.set(done, t('exp.frameOf', { i: i + 1, n }) + ' · ' + fmtDur(el) + (done > 0.02 ? ' · ' + t('exp.remaining', { s: fmtDur(el / done - el) }) : ''));
          }
        });
        if (!img || job.cancelled) break;
        let data = img.data;
        if (img.width !== ow || img.height !== oh) data = cropTo(img, ow, oh);
        if (i % 3 === 0 || st.engine === 'pathtracer') await prog.frame(img);
        await platform.op('videoFrame', encId, data);
      }
      if (job.cancelled) {
        await platform.op('videoCancel', encId);
        toast(t('exp.cancelled'), 'err');
        dlg.close();
      } else {
        prog.set(1, t('exp.encoding'));
        const res = await platform.op('videoFinish', encId);
        toast(t('exp.saved', { p: p.split(/[\\/]/).pop() }));
        app.status(t('exp.savedTo', { p }) + ` (${(res.size / 1048576).toFixed(1)} MB, ${fmtDur(performance.now() - t0)})`, 'ok');
        platform.showItem(p);
        dlg.close();
      }
    } catch (e) {
      console.error(e);
      if (encId) platform.op('videoCancel', encId).catch(() => {});
      prog.set(0, t('exp.error') + ': ' + (e.message || e));
      toast(t('exp.error'), 'err');
    } finally {
      fr.dispose();
      app.busy = false;
      ed._muted--;
      ed.setFrame(saved, { force: true });
      ed.forEachObject(o => { if (o.userData.s3d.keys.length) ed.updateObj(o); });
      btn.disabled = false; delete dlg.el.dataset.busy;
      job = null;
      app.viewport.needsRender = true;
    }
  }
}

function cropTo(img, w, h) {
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) out.set(img.data.subarray(y * img.width * 4, y * img.width * 4 + w * 4), y * w * 4);
  return out;
}

/* =================================================================== */
export function modelDialog(app) {
  const ed = app.editor;
  const st = { fmt: 'glb', anim: true };
  const fmts = [
    { k: 'glb', l: 'GLB (glTF 2.0, binär)', d: t('mod.glb') },
    { k: 'gltf', l: 'glTF (.gltf, JSON)', d: t('mod.gltf') },
    { k: 'obj', l: 'OBJ (Wavefront)', d: t('mod.obj') },
    { k: 'stl', l: 'STL (3D-Druck)', d: t('mod.stl') }
  ];
  const list = h('div', { class: 'lic-list' });
  const draw = () => {
    list.innerHTML = '';
    for (const f of fmts) {
      const el = h('div', { class: 'lic', style: { cursor: 'pointer', borderColor: st.fmt === f.k ? 'var(--accent)' : '' } }, h('b', {}, f.l), h('span', { class: 'l' }, st.fmt === f.k ? '✓' : ''), h('span', { class: 'd' }, f.d));
      el.onclick = () => { st.fmt = f.k; draw(); animRow.classList.toggle('hidden', !(f.k === 'glb' || f.k === 'gltf')); };
      list.append(el);
    }
  };
  const animRow = row(t('mod.anim'), toggle({ value: st.anim, onChange: (v) => { st.anim = v; } }));
  draw();
  const body = h('div', {}, list, h('div', { class: 'sec' }, animRow), h('div', { class: 'tip note', style: { marginTop: '10px' } }, ic('blender'), ' ', t('mod.blenderHint')));
  modal({
    title: t('mod.title'), iconName: 'blender', body,
    buttons: ['grow', { label: t('ui.cancel') }, { label: t('mod.export'), icon: 'export', cls: 'primary', action: () => { run(); } }]
  });
  async function run() {
    const name = (ed.fileName || 'Slaxx3D').replace(/\.s3d$/i, '');
    const ext = st.fmt;
    const p = await platform.saveDialog({ title: t('mod.title'), name: name + '.' + ext, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
    if (!p) return;
    try {
      app.status(t('mod.exporting'));
      let data;
      if (ext === 'glb' || ext === 'gltf') data = await exportGLTF(ed, { binary: ext === 'glb', animation: st.anim });
      else if (ext === 'obj') data = exportOBJ(ed);
      else data = exportSTL(ed);
      await platform.writeFile(p, data);
      toast(t('exp.saved', { p: p.split(/[\\/]/).pop() }));
      app.status(t('exp.savedTo', { p }), 'ok');
      platform.showItem(p);
    } catch (e) {
      console.error(e);
      toast(t('exp.error') + ': ' + (e.message || e), 'err', 5000);
    }
  }
}
