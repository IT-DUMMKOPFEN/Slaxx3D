/* Slaxx3D – platform layer: Electron bridge, dev server or plain browser fallback.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */

const E = window.slaxx || null;
let dev = false;

export const platform = {
  electron: !!E,
  get dev() { return dev; },
  async init() {
    if (E) return;
    try { const r = await fetch('/api/ping'); dev = r.ok; } catch (e) { dev = false; }
  },
  /** true if real file paths + video export are available */
  get canWriteFiles() { return !!E || dev; },

  async op(name, ...args) {
    if (E) return E.op(name, ...args);
    if (!dev) throw new Error('no backend');
    const last = args[args.length - 1];
    let res;
    if (last instanceof Uint8Array) {
      const a = encodeURIComponent(JSON.stringify(args.slice(0, -1)));
      res = await fetch(`/api/op/${name}?a=${a}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: last });
    } else {
      res = await fetch(`/api/op/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    }
    if (res.headers.get('content-type') === 'application/octet-stream') return new Uint8Array(await res.arrayBuffer());
    const j = await res.json();
    if (j.error) throw new Error(j.error);
    return j.r;
  },

  /** returns a path (electron/dev) or null if cancelled */
  async saveDialog({ title, name, filters }) {
    if (E) return E.saveDialog({ title, name, filters });
    if (dev) { const r = await fetch('/api/dialog/save?name=' + encodeURIComponent(name)); return (await r.json()).r; }
    return 'browser:' + name;
  },
  /** returns {path, name, data} or null */
  async openFile({ title, filters, accept }) {
    if (E) {
      const p = await E.openDialog({ title, filters });
      if (!p) return null;
      const data = await E.op('readFile', p);
      return { path: p, name: p.split(/[\\/]/).pop(), data };
    }
    return new Promise((resolve) => {
      const inp = document.createElement('input');
      inp.type = 'file';
      if (accept) inp.accept = accept;
      inp.onchange = async () => {
        const f = inp.files[0];
        if (!f) return resolve(null);
        resolve({ path: null, name: f.name, data: new Uint8Array(await f.arrayBuffer()) });
      };
      inp.click();
    });
  },
  async readPath(p) { return this.op('readFile', p); },
  async writeFile(p, data) {
    if (p && p.startsWith('browser:')) {
      const blob = new Blob([data]);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = p.slice(8).split(/[\\/]/).pop();
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return { path: p, size: blob.size };
    }
    return this.op('writeFile', p, data);
  },
  async confirm(o) {
    if (E) return E.confirm(o);
    // fallback: simple confirm → button 0 or last
    const ok = window.confirm((o.message || '') + (o.detail ? '\n\n' + o.detail : ''));
    return ok ? 0 : (o.buttons ? o.buttons.length - 1 : 1);
  },
  openExternal(url) { if (E) E.openExternal(url); else window.open(url, '_blank'); },
  showItem(p) { if (E && p) E.showItem(p); },
  setTitle(t) { document.title = t; if (E) E.setTitle(t); },
  async appInfo() { return E ? E.appInfo() : { version: 'dev', platform: navigator.platform, electron: '-', chrome: (navigator.userAgent.match(/Chrome\/([\d.]+)/) || [])[1] || '-' }; },
  pathForFile(f) { return E ? E.pathForFile(f) : ''; },
  onRequestClose(cb) { if (E) E.onRequestClose(cb); },
  closeNow() { if (E) E.closeNow(); },
  onOpenFile(cb) { if (E) E.onOpenFile(cb); },
  async pendingOpen() { return E ? E.pendingOpen() : null; },
  onMenu(cb) { if (E) E.onMenu(cb); },
  async autosave(action, data) { return E ? E.autosave(action, data) : null; }
};
