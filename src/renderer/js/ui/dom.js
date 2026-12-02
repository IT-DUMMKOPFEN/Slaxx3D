/* Slaxx3D – small DOM toolkit: elements, widgets, menus, modals, tooltips, toasts.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import { icon } from './icons.js';
import { t } from '../i18n.js';

export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(c));
  return el;
}
export function ic(name, cls) { const d = document.createElement('span'); d.innerHTML = icon(name, cls); return d.firstChild; }

export function iconBtn(name, tip, onclick, cls = '') {
  const b = h('button', { class: 'ibtn ' + cls, 'data-tip': tip || null, onclick, type: 'button' });
  b.innerHTML = icon(name);
  return b;
}

/* ---------------- tooltips ---------------- */
let tipTimer = null, tipEl = null, tipDelay = 900;
export function setTipDelay(ms) { tipDelay = ms; }
export function initTooltips() {
  document.addEventListener('mouseover', (e) => {
    const el = e.target.closest('[data-tip]');
    clearTimeout(tipTimer);
    if (tipEl) { tipEl.remove(); tipEl = null; }
    if (!el) return;
    tipTimer = setTimeout(() => {
      const txt = el.getAttribute('data-tip');
      if (!txt || !document.body.contains(el)) return;
      const key = el.getAttribute('data-key');
      tipEl = h('div', { class: 'tooltip' }, txt, key ? h('span', { class: 'tk' }, key) : null);
      document.body.appendChild(tipEl);
      const r = el.getBoundingClientRect(), tr = tipEl.getBoundingClientRect();
      let x = r.left + r.width / 2 - tr.width / 2, y = r.bottom + 8;
      if (y + tr.height > innerHeight - 4) y = r.top - tr.height - 8;
      x = Math.max(6, Math.min(innerWidth - tr.width - 6, x));
      tipEl.style.left = x + 'px'; tipEl.style.top = y + 'px';
    }, tipDelay);
  });
  document.addEventListener('mousedown', () => { clearTimeout(tipTimer); if (tipEl) { tipEl.remove(); tipEl = null; } }, true);
}

/* ---------------- toast ---------------- */
let toastEl = null, toastTimer = null;
export function toast(msg, kind = 'ok', ms = 2600) {
  if (toastEl) toastEl.remove();
  toastEl = h('div', { class: 'toast ' + kind }, ic(kind === 'err' ? 'warn' : 'check'), msg);
  document.body.appendChild(toastEl);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { if (toastEl) { toastEl.remove(); toastEl = null; } }, ms);
}

/* ---------------- menus ---------------- */
let openMenu = null;
export function closeMenu() { if (openMenu) { openMenu.remove(); openMenu = null; } }
/** items: [{icon, label, hint, action, disabled, pro} | '-' | {title}] */
export function showMenu(x, y, items, anchor) {
  closeMenu();
  const m = h('div', { class: 'menu' });
  for (const it of items) {
    if (!it) continue;
    if (it === '-') { m.append(h('div', { class: 'msep' })); continue; }
    if (it.title) { m.append(h('div', { class: 'mtitle' }, it.title)); continue; }
    const row = h('div', { class: 'mi' + (it.disabled ? ' disabled' : '') + (it.pro ? ' pro' : '') });
    if (it.icon) row.append(ic(it.icon)); else row.append(h('span', { style: { width: '18px' } }));
    row.append(h('span', {}, it.label));
    if (it.hint) row.append(h('span', { class: 'hint' }, it.hint));
    row.onclick = (e) => { e.stopPropagation(); closeMenu(); it.action && it.action(); };
    m.append(row);
  }
  document.body.append(m);
  const r = m.getBoundingClientRect();
  if (anchor) { const a = anchor.getBoundingClientRect(); x = a.left; y = a.bottom + 4; }
  m.style.left = Math.max(4, Math.min(innerWidth - r.width - 4, x)) + 'px';
  m.style.top = Math.max(4, Math.min(innerHeight - r.height - 4, y)) + 'px';
  openMenu = m;
  setTimeout(() => {
    const off = (e) => { if (!m.contains(e.target)) { closeMenu(); document.removeEventListener('mousedown', off, true); } };
    document.addEventListener('mousedown', off, true);
  });
  return m;
}

/* ---------------- modal ---------------- */
export function modal({ title, iconName = 'info', body, buttons = [], cls = '', onClose }) {
  const bg = h('div', { class: 'modal-bg' });
  const foot = h('div', { class: 'modal-foot' });
  const m = h('div', { class: 'modal ' + cls },
    h('div', { class: 'modal-head' }, ic(iconName), h('h2', {}, title), iconBtn('x', t('ui.close'), () => close())),
    h('div', { class: 'modal-body' }, body), foot);
  const close = (v) => { bg.remove(); document.removeEventListener('keydown', onKey, true); onClose && onClose(v); };
  const onKey = (e) => { if (e.key === 'Escape' && !m.dataset.busy) { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  for (const b of buttons) {
    if (b === 'grow') { foot.append(h('div', { class: 'grow' })); continue; }
    if (b instanceof Node) { foot.append(b); continue; }
    const btn = h('button', { class: 'btn ' + (b.cls || ''), type: 'button' }, b.icon ? ic(b.icon) : null, b.label);
    btn.onclick = () => { const r = b.action ? b.action(btn) : undefined; if (r !== false && !b.keep) close(b.value); };
    if (b.id) btn.id = b.id;
    foot.append(btn);
  }
  if (!buttons.length) foot.remove();
  bg.append(m);
  bg.addEventListener('mousedown', (e) => { if (e.target === bg && !m.dataset.busy) close(); });
  document.body.append(bg);
  return { el: m, bg, close, foot };
}

/* ---------------- widgets ---------------- */
function fmt(v, prec) {
  if (!isFinite(v)) return '0';
  const s = v.toFixed(prec);
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
}

/** tiny safe calculator: numbers, + - * / and parentheses (e.g. "2*1.5" or "90/4") */
export function calc(str) {
  const s = String(str).replace(/\s+/g, '');
  let i = 0;
  const num = () => {
    if (s[i] === '(') { i++; const v = expr(); if (s[i] === ')') i++; return v; }
    if (s[i] === '-') { i++; return -num(); }
    if (s[i] === '+') { i++; return num(); }
    const m = /^\d*\.?\d+(e[-+]?\d+)?/i.exec(s.slice(i));
    if (!m) return NaN;
    i += m[0].length; return parseFloat(m[0]);
  };
  const term = () => { let v = num(); while (s[i] === '*' || s[i] === '/') { const op = s[i++]; const r = num(); v = op === '*' ? v * r : v / r; } return v; };
  const expr = () => { let v = term(); while (s[i] === '+' || s[i] === '-') { const op = s[i++]; const r = term(); v = op === '+' ? v + r : v - r; } return v; };
  const v = expr();
  return i === s.length ? v : NaN;
}

/**
 * Number field with scrub-drag on the label.
 * o: {value, min, max, step, prec, label, axis ('x'|'y'|'z'|'d'), unit, onChange(v, final), int}
 */
export function numField(o) {
  const prec = o.prec != null ? o.prec : (o.int ? 0 : 3);
  const inp = h('input', { type: 'text', inputmode: 'decimal', spellcheck: 'false' });
  const ax = o.axis !== null ? h('span', { class: 'ax ' + (o.axis || 'd') }, o.label != null ? o.label : '•') : null;
  const el = h('div', { class: 'num' }, ax, inp, o.unit ? h('span', { class: 'unit' }, o.unit) : null);
  let value = o.value;
  const clamp = (v) => {
    if (o.min != null) v = Math.max(o.min, v);
    if (o.max != null) v = Math.min(o.max, v);
    if (o.int) v = Math.round(v);
    return v;
  };
  const show = () => { if (document.activeElement !== inp) inp.value = fmt(value, prec); };
  el.set = (v) => { value = v; show(); };
  el.get = () => value;
  show();
  const commit = (final) => {
    let txt = inp.value.replace(',', '.').trim();
    let v;
    v = calc(txt);
    if (!isFinite(v)) { show(); return; }
    value = clamp(v);
    o.onChange && o.onChange(value, final);
    if (final) inp.value = fmt(value, prec);
  };
  inp.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { commit(true); inp.blur(); }
    if (e.key === 'Escape') { show(); inp.blur(); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const st = (o.step || 0.1) * (e.shiftKey ? 10 : e.altKey ? 0.1 : 1) * (e.key === 'ArrowUp' ? 1 : -1);
      value = clamp(+(value + st).toFixed(6)); inp.value = fmt(value, prec); o.onChange && o.onChange(value, true);
    }
  });
  inp.addEventListener('focus', () => setTimeout(() => inp.select(), 0));
  inp.addEventListener('blur', () => { commit(true); show(); });
  if (ax) {
    ax.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      ax.setPointerCapture(e.pointerId);
      const x0 = e.clientX, v0 = value;
      let moved = false;
      const mv = (ev) => {
        const dx = ev.clientX - x0;
        if (Math.abs(dx) > 2) moved = true;
        const st = (o.step || 0.1) * (ev.shiftKey ? 10 : ev.altKey ? 0.1 : 1);
        value = clamp(+(v0 + Math.round(dx / 3) * st).toFixed(6));
        inp.value = fmt(value, prec);
        o.onChange && o.onChange(value, false);
      };
      const up = () => {
        ax.removeEventListener('pointermove', mv); ax.removeEventListener('pointerup', up);
        if (moved) o.onChange && o.onChange(value, true); else inp.focus();
      };
      ax.addEventListener('pointermove', mv); ax.addEventListener('pointerup', up);
    });
  }
  return el;
}

export function slider(o) {
  const range = h('input', { type: 'range', min: o.min, max: o.max, step: o.step || 0.01 });
  range.value = o.value;
  const num = numField({ value: o.value, min: o.hardMin != null ? o.hardMin : o.min, max: o.hardMax != null ? o.hardMax : o.max, step: o.step, prec: o.prec != null ? o.prec : 2, axis: null, unit: o.unit, int: o.int,
    onChange: (v, f) => { range.value = v; o.onChange(v, f); } });
  range.addEventListener('input', () => { num.set(+range.value); o.onChange(+range.value, false); });
  range.addEventListener('change', () => o.onChange(+range.value, true));
  range.addEventListener('keydown', e => e.stopPropagation());
  const el = h('div', { class: 'slider' }, range, num);
  el.set = (v) => { range.value = v; num.set(v); };
  return el;
}

export function colorField(o) {
  const inp = h('input', { type: 'color', value: o.value });
  const hex = h('span', { class: 'hex' }, o.value);
  inp.addEventListener('input', () => { hex.textContent = inp.value; o.onChange(inp.value, false); });
  inp.addEventListener('change', () => o.onChange(inp.value, true));
  const el = h('div', { class: 'ctl' }, inp, hex);
  el.set = (v) => { inp.value = v; hex.textContent = v; };
  return el;
}

export function selectField(o) {
  const s = h('select', {});
  for (const opt of o.options) {
    const op = h('option', { value: opt.value }, opt.label);
    if (opt.pro) op.className = 'pro';
    s.append(op);
  }
  s.value = o.value;
  s.addEventListener('change', () => o.onChange(s.value));
  s.addEventListener('keydown', e => e.stopPropagation());
  s.set = (v) => { s.value = v; };
  return s;
}

export function toggle(o) {
  const inp = h('input', { type: 'checkbox' });
  inp.checked = !!o.value;
  inp.addEventListener('change', () => o.onChange(inp.checked));
  const el = h('label', { class: 'check' }, h('span', { class: 'toggle' }, inp, h('span', { class: 'tr' })), o.label ? h('span', {}, o.label) : null);
  el.set = (v) => { inp.checked = !!v; };
  return el;
}

export function textField(o) {
  const inp = h('input', { type: 'text', class: 'txt', value: o.value || '', spellcheck: 'false' });
  inp.addEventListener('input', () => o.onChange(inp.value, false));
  inp.addEventListener('change', () => o.onChange(inp.value, true));
  inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); });
  inp.set = (v) => { if (document.activeElement !== inp) inp.value = v; };
  return inp;
}

export function row(label, ctl, cls = '') {
  return h('div', { class: 'row ' + cls }, h('label', { title: label }, label), ctl instanceof Node && ctl.classList.contains('ctl') ? ctl : h('div', { class: 'ctl' }, ctl));
}
export function section(title, ...kids) {
  return h('div', { class: 'sec' }, h('div', { class: 'sec-title' }, title), ...kids);
}
