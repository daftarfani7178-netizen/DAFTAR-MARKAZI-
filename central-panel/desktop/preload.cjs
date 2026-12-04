'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('centralPanel',Object.freeze({info:()=>ipcRenderer.invoke('panel:info')}));
