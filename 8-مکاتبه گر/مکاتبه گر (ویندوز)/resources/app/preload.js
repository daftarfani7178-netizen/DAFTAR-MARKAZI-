'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  info: () => ipcRenderer.invoke('app:info'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (patch) => ipcRenderer.invoke('settings:save', patch),
  archiveList: () => ipcRenderer.invoke('archive:list'),
  archiveRemove: (payload) => ipcRenderer.invoke('archive:remove', payload),
  archiveClear: (payload) => ipcRenderer.invoke('archive:clear', payload),
  archiveOpen: (payload) => ipcRenderer.invoke('archive:open', payload),
  archiveReveal: (payload) => ipcRenderer.invoke('archive:reveal', payload),
  pickFolder: () => ipcRenderer.invoke('dialog:pickFolder'),
  openPath: (p) => ipcRenderer.invoke('shell:openPath', p),
  previewHtml: (doc) => ipcRenderer.invoke('preview:html', doc),
  previewName: (payload) => ipcRenderer.invoke('name:preview', payload),
  exportRun: (payload) => ipcRenderer.invoke('export:run', payload),
  tplList: () => ipcRenderer.invoke('tpl:list'),
  tplPick: (payload) => ipcRenderer.invoke('tpl:pick', payload),
  tplAddPaths: (payload) => ipcRenderer.invoke('tpl:addPaths', payload),
  tplRemove: (payload) => ipcRenderer.invoke('tpl:remove', payload),
  tplRename: (payload) => ipcRenderer.invoke('tpl:rename', payload),
  tplSetPad: (payload) => ipcRenderer.invoke('tpl:setPad', payload),
  tplOpen: (payload) => ipcRenderer.invoke('tpl:open', payload),
  tplThumb: (payload) => ipcRenderer.invoke('tpl:thumb', payload),
  pathForFile: (file) => {
    try {
      return require('electron').webUtils.getPathForFile(file);
    } catch (_) {
      return '';
    }
  },
});
