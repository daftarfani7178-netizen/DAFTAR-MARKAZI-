const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  saveBinary: (name, b64) => ipcRenderer.invoke('save-binary', { name, b64 }),
  saveText: (name, text) => ipcRenderer.invoke('save-text', { name, text }),
  openText: () => ipcRenderer.invoke('open-text'),
  readCad: () => ipcRenderer.invoke('read-cad'),
  savePlugin: () => ipcRenderer.invoke('save-plugin'),
  cadConnect: (modes, selectMode) => ipcRenderer.invoke('cad-connect', { modes, selectMode }),
  cadStatus: () => ipcRenderer.invoke('cad-status'),
  cadTest: () => ipcRenderer.invoke('cad-test')
});
