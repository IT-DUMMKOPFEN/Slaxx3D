/* Slaxx3D – preload bridge. Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const inv = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);
const on = (ch) => (cb) => {
  const h = (e, ...a) => cb(...a);
  ipcRenderer.on(ch, h);
  return () => ipcRenderer.removeListener(ch, h);
};

contextBridge.exposeInMainWorld('slaxx', {
  isElectron: true,
  platform: process.platform,
  appInfo: inv('app:info'),
  pendingOpen: inv('app:pending-open'),
  closeNow: () => ipcRenderer.send('app:close-now'),
  setTitle: (t) => ipcRenderer.send('app:title', t),
  onRequestClose: on('app:request-close'),
  onOpenFile: on('app:open-file'),
  onMenu: on('menu:cmd'),

  openDialog: inv('dialog:open'),
  saveDialog: inv('dialog:save'),
  confirm: inv('dialog:confirm'),

  op: inv('backend:op'),
  autosave: inv('autosave'),

  openExternal: inv('shell:openExternal'),
  showItem: inv('shell:showItem'),
  pathForFile: (file) => { try { return webUtils.getPathForFile(file); } catch (e) { return ''; } }
});
