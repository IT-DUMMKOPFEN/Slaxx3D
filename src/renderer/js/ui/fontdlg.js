/* Slaxx3D – font picker for 3D text (built-in + system fonts + font files).
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import { h, ic, modal, toast } from './dom.js';
import { t } from '../i18n.js';
import { platform } from '../platform.js';
import { listSystemFonts, ensureFont, registerFromBytes } from '../core/fonts.js';

export async function fontDialog(app, current, onPick) {
  const ed = app.editor;
  const search = h('input', { type: 'text', class: 'txt', placeholder: t('font.search'), spellcheck: 'false' });
  const list = h('div', { class: 'font-list' }, h('div', { class: 'note' }, t('font.loading')));
  const status = h('div', { class: 'note' });
  const pick = async (meta) => {
    if (!meta) { onPick(''); dlg.close(); return; }
    const id = ed.addFont(meta);
    status.textContent = t('font.loadingOne', { n: meta.family });
    try {
      if (meta.bytes) registerFromBytes(id, meta.bytes);
      else await ensureFont(id, ed.assets.fonts[id]);
      onPick(id);
      dlg.close();
    } catch (e) {
      console.error(e);
      toast(t('font.fail') + ' ' + (e.message || ''), 'err', 5000);
      status.textContent = '';
    }
  };
  const loadFile = async () => {
    const f = await platform.openFile({ title: t('font.file'), filters: [{ name: 'Fonts', extensions: ['ttf', 'otf'] }], accept: '.ttf,.otf' });
    if (!f) return;
    pick({ family: f.name.replace(/\.[^.]+$/, ''), style: 'Regular', path: f.path || null, bytes: f.path ? null : f.data });
  };
  const dlg = modal({
    title: t('font.title'), iconName: 'text', cls: '',
    body: h('div', {}, search, list, status),
    buttons: [h('button', { class: 'btn', type: 'button', onclick: loadFile }, ic('upload'), t('font.file')), 'grow', { label: t('ui.cancel') }]
  });
  setTimeout(() => search.focus(), 50);
  search.addEventListener('keydown', e => e.stopPropagation());
  const fonts = await listSystemFonts();
  const curFam = current && ed.assets.fonts[current] ? ed.assets.fonts[current] : null;
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    list.innerHTML = '';
    const item = (label, sub, meta, active) => {
      const el = h('div', { class: 'font-item' + (active ? ' active' : '') }, h('b', {}, label), h('span', {}, sub));
      el.onclick = () => pick(meta);
      list.append(el);
    };
    if (!q || 'droid sans'.includes(q) || t('font.builtin').toLowerCase().includes(q)) item(t('font.builtin'), 'Droid Sans', null, !curFam);
    let n = 0;
    for (const f of fonts) {
      if (q && !(f.family + ' ' + f.style).toLowerCase().includes(q)) continue;
      if (++n > 400) break;
      item(f.family, f.style, f, curFam && curFam.path === f.path);
    }
    if (!fonts.length) list.append(h('div', { class: 'note' }, platform.canWriteFiles ? t('font.none') : t('font.desktopOnly')));
  };
  search.addEventListener('input', draw);
  draw();
}
