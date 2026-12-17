'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  info: () => ipcRenderer.invoke('app:info'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (p) => ipcRenderer.invoke('settings:set', p),
  choose: () => ipcRenderer.invoke('exe:choose'),
  describe: (exe) => ipcRenderer.invoke('exe:describe', exe),
  openFolder: (exe) => ipcRenderer.invoke('exe:openFolder', exe),
  apply: (p) => ipcRenderer.invoke('exe:apply', p),
  restoreBackup: (exe) => ipcRenderer.invoke('exe:restoreBackup', exe),
  onMenu: (fn) => ipcRenderer.on('menu', (_e, a) => fn(a)),
  onAsk: (fn) => ipcRenderer.on('ask', (_e, q) => fn(q)),
  answer: (id, r) => ipcRenderer.send('ask:answer:' + id, r),
  onProgress: (fn) => ipcRenderer.on('progress', (_e, t) => fn(t)),
});
