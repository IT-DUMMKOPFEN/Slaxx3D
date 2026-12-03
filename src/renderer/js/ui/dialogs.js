/* Slaxx3D – help (with 3D history), about (author, licenses, sources), settings.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import { h, ic, modal, row, toggle, selectField, slider, setTipDelay } from './dom.js';
import { t, getLang } from '../i18n.js';
import { platform } from '../platform.js';
import { HELP } from '../help.js';

export const REPO = 'https://github.com/IT-DUMMKOPFEN/Slaxx3D';

export function helpDialog(app, start = 'start') {
  const lang = getLang();
  const pages = HELP[lang] || HELP.de;
  const nav = h('nav', {});
  const art = h('article', {});
  const show = (id) => {
    const p = pages.find(x => x.id === id) || pages[0];
    art.innerHTML = p.html;
    art.scrollTop = 0;
    nav.querySelectorAll('a').forEach(a => a.classList.toggle('active', a.dataset.id === p.id));
    art.querySelectorAll('[data-link]').forEach(a => { a.style.cursor = 'pointer'; a.style.color = 'var(--accent2)'; a.onclick = () => platform.openExternal(a.dataset.link); });
  };
  for (const p of pages) {
    const a = h('a', { 'data-id': p.id }, ic(p.icon), p.title);
    a.onclick = () => show(p.id);
    nav.append(a);
  }
  const tut = h('a', { class: 'tut-link' }, ic('graduation'), t('cmd.tutorial'));
  nav.prepend(tut);
  const dlg = modal({ title: t('help.title'), iconName: 'help', body: h('div', { class: 'help' }, nav, art), cls: 'xwide' });
  dlg.el.querySelector('.modal-body').style.padding = '0';
  tut.onclick = () => { dlg.close(); app.tutorialChooser(); };
  show(start);
}

const COMPONENTS = [
  { n: 'three.js', v: 'r187', l: 'MIT', a: '© three.js authors', u: 'https://github.com/mrdoob/three.js', f: 'MIT-three.js.txt', d: 'comp.three' },
  { n: 'three-mesh-bvh', v: '0.10.0', l: 'MIT', a: '© Garrett Johnson', u: 'https://github.com/gkjohnson/three-mesh-bvh', f: 'MIT-three-mesh-bvh.txt', d: 'comp.bvh' },
  { n: 'three-bvh-csg', v: '0.0.19', l: 'MIT', a: '© Garrett Johnson', u: 'https://github.com/gkjohnson/three-bvh-csg', f: 'MIT-three-bvh-csg.txt', d: 'comp.csg' },
  { n: 'three-gpu-pathtracer', v: '0.0.28', l: 'MIT', a: '© Garrett Johnson', u: 'https://github.com/gkjohnson/three-gpu-pathtracer', f: 'MIT-three-gpu-pathtracer.txt', d: 'comp.pt' },
  { n: 'opentype.js', v: '1.3.4', l: 'MIT', a: '© Frederik De Bleser', u: 'https://github.com/opentypejs/opentype.js', f: 'MIT-opentype.js.txt', d: 'comp.opentype' },
  { n: 'Electron', v: '', l: 'MIT', a: '© GitHub Inc. / OpenJS Foundation', u: 'https://github.com/electron/electron', d: 'comp.electron' },
  { n: 'FFmpeg', v: '', l: 'GPL-3.0 (Build)', a: '© FFmpeg developers', u: 'https://ffmpeg.org', d: 'comp.ffmpeg' },
  { n: 'ffmpeg-static', v: '', l: 'GPL-3.0', a: '© Eugene Ware, Jannis R. (derhuerst)', u: 'https://github.com/eugeneware/ffmpeg-static', d: 'comp.ffstatic' },
  { n: 'electron-builder', v: '', l: 'MIT', a: '© Loopline Systems', u: 'https://github.com/electron-userland/electron-builder', d: 'comp.builder' },
  { n: 'CMU Motion Capture Database (13 Clips)', v: '', l: 'frei', a: 'Carnegie Mellon University · BVH: Bruce Hahne', u: 'https://github.com/meshula/cmu-mocap', f: 'CMU-Mocap.txt', d: 'comp.cmu' },
  { n: 'KayKit (10 Pakete, 903 Modelle)', v: '', l: 'CC0', a: '© Kay Lousberg (kaylousberg.com)', u: 'https://github.com/KayKit-Game-Assets', f: 'CC0-KayKit.txt', d: 'comp.kaykit' },
  { n: 'Kenney Starter Kits (75 Modelle)', v: '', l: 'MIT / CC0', a: '© Kenney (kenney.nl)', u: 'https://github.com/KenneyNL', f: 'MIT-Kenney-Starter-Kits.txt', d: 'comp.kenney' },
  { n: 'Inter (Font)', v: '', l: 'SIL OFL 1.1', a: '© The Inter Project Authors (Rasmus Andersson)', u: 'https://github.com/rsms/inter', f: 'OFL-inter.txt', d: 'comp.inter' },
  { n: 'Droid Sans (3D-Text)', v: '', l: 'Apache-2.0', a: '© The Android Open Source Project', u: 'https://github.com/mrdoob/three.js/tree/dev/examples/fonts/droid', f: 'Apache-2.0-droid-fonts-NOTICE.txt', d: 'comp.droid' }
];

async function showLicense(file, title) {
  let txt = '';
  try { txt = await (await fetch((platform.electron ? 'app://slaxx3d/licenses/' : '/licenses/') + file)).text(); } catch (e) { txt = String(e); }
  modal({ title, iconName: 'info', body: h('div', { class: 'lictext' }, txt), cls: 'wide' });
}

export function aboutDialog(app) {
  const info = app.info || {};
  const comps = h('div', { class: 'lic-list' });
  for (const c of COMPONENTS) {
    const link = h('a', {}, t('about.source'));
    link.onclick = () => platform.openExternal(c.u);
    const lic = c.f ? h('a', {}, t('about.licenseText')) : h('span', {});
    if (c.f) lic.onclick = () => showLicense(c.f, c.n + ' – ' + c.l);
    comps.append(h('div', { class: 'lic' }, h('b', {}, c.n + (c.v ? ' ' + c.v : '')), h('span', { class: 'l' }, c.l), h('span', { class: 'd' }, t(c.d) + ' · ' + c.a), link, h('span', {}), lic));
  }
  const gh = h('a', { style: { color: 'var(--accent2)', cursor: 'pointer' } }, REPO.replace('https://', ''));
  gh.onclick = () => platform.openExternal(REPO);
  const gpl = h('a', { style: { color: 'var(--accent2)', cursor: 'pointer' } }, 'GNU GPL v3.0');
  gpl.onclick = () => showLicense('../LICENSE', 'Slaxx3D – GNU GPL v3.0');
  const body = h('div', {},
    h('div', { class: 'about-hero' }, h('img', { src: 'assets/logo-512.png', alt: '' }),
      h('div', {}, h('h1', { html: 'Slaxx<b>3D</b>' }), h('div', { class: 'by', html: 'Done by <b>IT-DUMMKOPFEN</b>' }),
        h('div', { class: 'note' }, t('about.version', { v: info.version || 'dev' }) + (info.electron && info.electron !== '-' ? ` · Electron ${info.electron} · Chromium ${info.chrome}` : '')),
        h('div', { class: 'note' }, t('about.tagline')))),
    h('div', { class: 'sum' }, h('div', {}, t('about.free'), ' ', gpl, '.'), h('div', {}, t('about.repo'), ' ', gh), h('div', {}, t('about.author'), ' ', h('b', {}, 'IT-DUMMKOPFEN'), ' – ', t('about.withAI'))),
    h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('about.components')), comps),
    h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, t('about.sources')), h('div', { class: 'note', html: t('about.sourcesText') })));
  modal({ title: t('about.title'), iconName: 'info', body, cls: 'wide', buttons: ['grow', { label: t('ui.close'), cls: 'primary' }] });
}

export function settingsDialog(app) {
  const s = app.settings;
  const body = h('div', {},
    row(t('set.lang'), selectField({ value: (s.lang || 'de'), options: [{ value: 'de', label: 'Deutsch' }, { value: 'en', label: 'English' }], onChange: (v) => app.setLanguage(v) })),
    row(t('set.theme'), selectField({ value: s.theme, options: [{ value: 'dark', label: t('set.night') }, { value: 'light', label: t('set.day') }], onChange: (v) => { app.applyTheme(v); app.saveSettings(); app.updateToolbar(); app.timeline.draw(); } })),
    row(t('set.mode'), selectField({ value: s.mode, options: [{ value: 'beginner', label: t('mode.beginner') }, { value: 'pro', label: t('mode.pro') }], onChange: (v) => app.setMode(v) })),
    row(t('set.tipDelay'), slider({ value: s.tipDelay / 1000, min: 0.2, max: 3, step: 0.1, prec: 1, unit: 's', onChange: (v) => { s.tipDelay = Math.round(v * 1000); setTipDelay(s.tipDelay); app.saveSettings(); } })),
    row(t('set.autosave'), toggle({ value: s.autosave, onChange: (v) => { s.autosave = v; app.saveSettings(); } })),
    h('div', { class: 'note' }, t('set.autosaveHint')),
    row(t('set.vpQuality'), selectField({ value: String(s.pixelRatio || 'auto'), options: [{ value: 'auto', label: t('set.auto') }, { value: '1', label: '100 %' }, { value: '0.75', label: '75 % (' + t('set.faster') + ')' }, { value: '0.5', label: '50 % (' + t('set.fastest') + ')' }],
      onChange: (v) => { s.pixelRatio = v; app.saveSettings(); app.viewport.renderer.setPixelRatio(v === 'auto' ? Math.min(2, devicePixelRatio || 1) : +v); app.viewport.resize(); } })));
  modal({ title: t('cmd.settings'), iconName: 'settings', body, buttons: ['grow', { label: t('ui.close'), cls: 'primary' }] });
}

export function shortcutsDialog(app) { helpDialog(app, 'keys'); }
