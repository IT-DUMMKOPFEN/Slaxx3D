/* Slaxx3D – model library: free CC0/MIT models (KayKit by Kay Lousberg, Kenney) with preview images.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import { h, ic, modal, toast } from './dom.js';
import { t, getLang } from '../i18n.js';
import { platform } from '../platform.js';
import { importModelURL } from '../core/io.js';
import { deserializeObject } from '../core/objects.js';

let catalog = null;
const enc = (p) => p.split('/').map(encodeURIComponent).join('/');
export async function loadCatalog() {
  if (!catalog) catalog = await (await fetch('library/catalog.json')).json();
  return catalog;
}
const PACK_ICON = { furniture: 'group', restaurant: 'palette', city: 'layers', space: 'rocket', halloween: 'moon', prototype: 'box', dungeon: 'lock', medieval: 'globe',
  adventurers: 'heart', skeletons: 'joint', kplatformer: 'stairs', kfps: 'target', kcity: 'layers', kracing: 'film', karena: 'grid' };

export async function libraryDialog(app) {
  const ed = app.editor, de = getLang() === 'de';
  const cat = await loadCatalog();
  const st = { pack: '', cat: '', q: '' };
  const nav = h('nav', { class: 'lib-nav' });
  const grid = h('div', { class: 'lib-grid' });
  const info = h('div', { class: 'lib-info' });
  const search = h('input', { type: 'text', class: 'txt', placeholder: t('lib.search', { n: cat.items.length }), spellcheck: 'false' });
  search.addEventListener('keydown', e => e.stopPropagation());
  const label = (it) => de ? it.de : it.name;
  const packName = (p) => t('lib.pack.' + p.id) !== 'lib.pack.' + p.id ? t('lib.pack.' + p.id) : p.name;

  const drawNav = () => {
    nav.innerHTML = '';
    const a = (txt, n, active, onclick, cls = '', icon = null) => { const el = h('a', { class: (active ? 'active ' : '') + cls }, icon ? ic(icon) : null, h('span', {}, txt), h('small', {}, String(n))); el.onclick = onclick; nav.append(el); };
    a(t('lib.all'), cat.items.length, !st.pack, () => { st.pack = ''; st.cat = ''; draw(); }, '', 'layers');
    for (const p of cat.packs) {
      a(packName(p), p.count, st.pack === p.id && !st.cat, () => { st.pack = p.id; st.cat = ''; draw(); }, '', PACK_ICON[p.id] || 'box');
      if (st.pack === p.id) {
        const cats = [...new Set(cat.items.filter(i => i.pack === p.id && i.cat).map(i => i.cat))];
        for (const c of cats) a(c.replace(/ \/ /g, ' › '), cat.items.filter(i => i.pack === p.id && i.cat === c).length, st.cat === c, () => { st.cat = c; draw(); }, 'sub');
      }
    }
  };
  const draw = () => {
    drawNav();
    const q = st.q.trim().toLowerCase();
    let items = cat.items.filter(i => (!st.pack || i.pack === st.pack) && (!st.cat || i.cat === st.cat) && (!q || (i.name + ' ' + i.de + ' ' + i.pack + ' ' + i.cat).toLowerCase().includes(q)));
    if (q) {
      // best matches first: name starts with the search, then a word starts with it, then anywhere
      const score = (i) => { const a = label(i).toLowerCase(), b = (i.name + ' ' + i.de).toLowerCase(); return a.startsWith(q) ? 0 : (' ' + b).includes(' ' + q) ? 1 : 2; };
      items = items.map((i, k) => [score(i), k, i]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[2]);
    }
    grid.innerHTML = '';
    const frag = document.createDocumentFragment();
    for (const it of items.slice(0, 1200)) {
      const img = h('img', { loading: 'lazy', alt: '', src: 'library/thumbs/' + enc(it.file.replace(/\.[^/]+$/, '')) + '.webp' });
      const card = h('div', { class: 'lib-card', 'data-tip': label(it) + ' · ' + packName(cat.packs.find(p => p.id === it.pack)) }, img, h('span', {}, label(it)));
      card.onclick = () => add(it, card);
      frag.append(card);
    }
    grid.append(frag);
    if (!items.length) grid.append(h('div', { class: 'note' }, t('lib.none')));
    const p = st.pack ? cat.packs.find(x => x.id === st.pack) : null;
    info.innerHTML = '';
    if (p) {
      const link = h('a', {}, t('about.source'));
      link.onclick = () => platform.openExternal(p.repo);
      info.append(h('b', {}, packName(p)), ` · ${p.author} · ${t('lib.license')}: `, h('b', {}, p.license), ' · ', link);
    } else info.append(t('lib.free'));
    grid.scrollTop = 0;
  };
  search.addEventListener('input', () => { st.q = search.value; draw(); });

  let busy = false;
  async function add(it, card) {
    if (busy) return;
    busy = true;
    card.classList.add('loading');
    try {
      const d = await importModelURL('library/' + enc(it.file), label(it), ed);
      d.name = ed.uniqueName(label(it));
      const obj = deserializeObject(d, ed.assets);
      const tg = app.viewport.orbit.target;
      obj.position.x += Math.round(tg.x * 2) / 2; obj.position.z += Math.round(tg.z * 2) / 2;
      ed.add(obj);
      ed.select([obj]);
      ed.commit('library');
      app.viewport.needsRender = true;
      toast(t('lib.added', { n: d.name }));
      app.status(t('lib.added', { n: d.name }), 'ok');
    } catch (e) {
      console.error(e);
      toast(t('msg.importFail') + ' ' + (e.message || ''), 'err', 4000);
    } finally {
      busy = false;
      card.classList.remove('loading');
    }
  }

  const body = h('div', { class: 'lib' }, nav, h('div', { class: 'lib-main' }, h('div', { class: 'lib-top' }, ic('select'), search), grid, info));
  const dlg = modal({ title: t('lib.title'), iconName: 'layers', body, cls: 'lib-modal', buttons: [h('span', { class: 'note' }, t('lib.hint')), 'grow', { label: t('ui.close'), cls: 'primary' }] });
  dlg.el.querySelector('.modal-body').style.padding = '0';
  draw();
  setTimeout(() => search.focus(), 60);
}
