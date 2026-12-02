/* Slaxx3D – Electron main process. Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
'use strict';
const { app, BrowserWindow, ipcMain, dialog, protocol, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { Readable } = require('stream');
const { ops, cancelAll } = require('./backend.js');
const enc = require('./encoder.js');

const ROOT = path.join(__dirname, '..');           // src/
const SCHEME = 'app';
const HOST = 'slaxx3d';
const EXT = '.s3d';

// software WebGL fallback for PCs/VMs without a usable GPU
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
app.commandLine.appendSwitch('ignore-gpu-blocklist');

protocol.registerSchemesAsPrivileged([{
  scheme: SCHEME,
  privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true }
}]);

let win = null;
let forceClose = false;
let pendingOpen = null;

const MIME = {
  html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', json: 'application/json', ttf: 'font/ttf', otf: 'font/otf',
  woff2: 'font/woff2', txt: 'text/plain', md: 'text/plain', hdr: 'application/octet-stream', glb: 'model/gltf-binary', gltf: 'model/gltf+json', bin: 'application/octet-stream'
};
function fileResponse(file) {
  let st;
  try { st = fs.statSync(file); } catch (e) { return new Response('Not found', { status: 404 }); }
  if (!st.isFile()) return new Response('Not found', { status: 404 });
  const type = MIME[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream';
  return new Response(Readable.toWeb(fs.createReadStream(file)), {
    status: 200, headers: { 'Content-Type': type, 'Content-Length': String(st.size), 'Cache-Control': 'no-cache' }
  });
}
function setupProtocol() {
  protocol.handle(SCHEME, (request) => {
    const url = new URL(request.url);
    if (url.host !== HOST) return new Response('Forbidden', { status: 403 });
    let p = decodeURIComponent(url.pathname);
    if (p === '/' || p === '') p = '/ui/index.html';
    if (p === '/LICENSE') return fileResponse(path.join(ROOT, '..', 'LICENSE'));
    let base, rel;
    if (p.startsWith('/ui/')) { base = path.join(ROOT, 'renderer'); rel = p.slice(4); }
    else if (p.startsWith('/licenses/')) { base = path.join(ROOT, '..', 'licenses'); rel = p.slice(10); }
    else return new Response('Not found', { status: 404 });
    const file = path.normalize(path.join(base, rel));
    if (!file.startsWith(path.normalize(base))) return new Response('Forbidden', { status: 403 });
    return fileResponse(file);
  });
}

function fileFromArgs(argv) {
  return (argv || []).slice(1).find(a => a && a.toLowerCase().endsWith(EXT) && fs.existsSync(a)) || null;
}

function createWindow() {
  win = new BrowserWindow({
    width: 1600, height: 960, minWidth: 1100, minHeight: 680,
    backgroundColor: '#060e1c',
    title: 'Slaxx3D',
    icon: path.join(ROOT, 'renderer', 'assets', 'logo-512.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false
    }
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  if (process.env.SLAXX3D_SMOKE) win.webContents.once('did-finish-load', () => runSmoke(win, process.env.SLAXX3D_SMOKE));
  win.loadURL(`${SCHEME}://${HOST}/ui/index.html`);
  win.on('close', (e) => {
    if (forceClose) return;
    e.preventDefault();
    win.webContents.send('app:request-close');
  });
  win.on('closed', () => { win = null; cancelAll(); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(SCHEME + '://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
}

function buildMenu() {
  if (process.platform !== 'darwin') { Menu.setApplicationMenu(null); return; }
  const cmd = (name) => () => { if (win) win.webContents.send('menu:cmd', name); };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu' },
    {
      label: 'File', submenu: [
        { label: 'New', accelerator: 'Cmd+N', click: cmd('new') },
        { label: 'Open…', accelerator: 'Cmd+O', click: cmd('open') },
        { label: 'Save', accelerator: 'Cmd+S', click: cmd('save') },
        { label: 'Save As…', accelerator: 'Shift+Cmd+S', click: cmd('saveAs') }
      ]
    },
    {
      label: 'Edit', submenu: [
        { label: 'Undo', accelerator: 'Cmd+Z', click: cmd('undo') },
        { label: 'Redo', accelerator: 'Shift+Cmd+Z', click: cmd('redo') },
        { type: 'separator' },
        { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }
      ]
    },
    { role: 'viewMenu' },
    { role: 'windowMenu' }
  ]));
}

/* ---------------- IPC ---------------- */
ipcMain.handle('app:info', () => ({
  version: app.getVersion(), platform: process.platform, arch: process.arch,
  electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node,
  ffmpeg: enc.ffmpegPath()
}));
ipcMain.handle('app:pending-open', () => { const p = pendingOpen; pendingOpen = null; return p; });
ipcMain.on('app:close-now', () => { forceClose = true; if (win) win.close(); });
ipcMain.on('app:title', (e, t) => { if (win) win.setTitle(String(t)); });

ipcMain.handle('dialog:open', async (e, o = {}) => {
  const r = await dialog.showOpenDialog(win, {
    title: o.title, defaultPath: o.defaultPath, filters: o.filters,
    properties: ['openFile'].concat(o.multi ? ['multiSelections'] : [])
  });
  if (r.canceled || !r.filePaths.length) return null;
  return o.multi ? r.filePaths : r.filePaths[0];
});
ipcMain.handle('dialog:save', async (e, o = {}) => {
  const r = await dialog.showSaveDialog(win, {
    title: o.title, defaultPath: o.defaultPath || path.join(app.getPath('documents'), o.name || 'Slaxx3D'), filters: o.filters
  });
  return r.canceled ? null : r.filePath;
});
ipcMain.handle('dialog:confirm', async (e, o = {}) => {
  const r = await dialog.showMessageBox(win, {
    type: o.type || 'question', title: o.title || 'Slaxx3D', message: o.message || '', detail: o.detail || '',
    buttons: o.buttons || ['OK', 'Cancel'], defaultId: 0, cancelId: (o.buttons || []).length - 1
  });
  return r.response;
});

ipcMain.handle('backend:op', async (e, name, ...args) => {
  if (!Object.prototype.hasOwnProperty.call(ops, name)) throw new Error('unknown op ' + name);
  return ops[name](...args);
});

const autosaveFile = () => path.join(app.getPath('userData'), 'autosave' + EXT);
ipcMain.handle('autosave', async (e, action, data) => {
  const f = autosaveFile();
  if (action === 'write') { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(data)); return true; }
  if (action === 'read') { try { return new Uint8Array(fs.readFileSync(f)); } catch (err) { return null; } }
  if (action === 'clear') { try { fs.unlinkSync(f); } catch (err) { /* */ } return true; }
  return null;
});

ipcMain.handle('shell:openExternal', (e, url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); });
ipcMain.handle('shell:showItem', (e, p) => { if (p) shell.showItemInFolder(p); });

/* ---------------- app lifecycle ---------------- */
const gotLock = app.requestSingleInstanceLock();
if (!gotLock && !process.env.SLAXX3D_SMOKE) {
  app.quit();
} else {
  app.on('second-instance', (e, argv) => {
    const f = fileFromArgs(argv);
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); if (f) win.webContents.send('app:open-file', f); }
  });
  app.on('open-file', (e, f) => {
    e.preventDefault();
    if (win && win.webContents) win.webContents.send('app:open-file', f); else pendingOpen = f;
  });
  pendingOpen = fileFromArgs(process.argv);
  app.whenReady().then(() => {
    setupProtocol();
    buildMenu();
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}

/* ---------------- automated smoke test (CI, SLAXX3D_SMOKE=<result.json>) ---------------- */
function runSmoke(w, outFile) {
  const result = { ok: false };
  const finish = () => {
    try { fs.writeFileSync(outFile, JSON.stringify(result, null, 2)); } catch (e) { /* */ }
    forceClose = true; app.exit(result.ok ? 0 : 1);
  };
  const timer = setTimeout(() => { result.error = 'timeout'; finish(); }, 180000);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slaxx3d-smoke-'));
  w.webContents.executeJavaScript(`(async () => {
    for (let i = 0; i < 200 && !(window.Slaxx3D && window.Slaxx3D.ready); i++) await new Promise(r => setTimeout(r, 100));
    return window.Slaxx3D.smoke(${JSON.stringify(dir)});
  })()`).then(r => {
    Object.assign(result, r);
    try {
      const mp4 = path.join(dir, 'smoke.mp4');
      result.mp4Size = fs.statSync(mp4).size;
      result.s3dSize = fs.statSync(path.join(dir, 'smoke.s3d')).size;
      result.pngSize = fs.statSync(path.join(dir, 'smoke.png')).size;
      result.ok = !!r.ok && result.mp4Size > 1000 && result.s3dSize > 100 && result.pngSize > 1000;
    } catch (e) { result.error = String(e); }
  }).catch(e => { result.error = String(e && e.message || e); })
    .finally(() => { clearTimeout(timer); finish(); });
}
