'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const invoke=(name,...args)=>ipcRenderer.invoke('panel:legacy-api',name,...args);
const api={
 saveBinary:(name,b64)=>invoke('save-binary',{name,b64}),
 saveText:(name,text)=>invoke('save-text',{name,text}),
 openText:()=>invoke('open-text'),readCad:()=>invoke('read-cad'),savePlugin:()=>invoke('save-plugin'),cadConnect:(modes,selectMode)=>invoke('cad-connect',{modes,selectMode}),cadStatus:()=>invoke('cad-status'),cadTest:()=>invoke('cad-test'),
 exactPdf:project=>invoke('exact-pdf',project),
 exactCadRead:request=>invoke('exact-cad-read',request),exactCadCancel:()=>invoke('exact-cad-cancel'),
 info:()=>invoke('app:info'),getSettings:()=>invoke('settings:get'),saveSettings:patch=>invoke('settings:save',patch),
 archiveList:()=>invoke('archive:list'),archiveRemove:p=>invoke('archive:remove',p),archiveClear:p=>invoke('archive:clear',p),archiveOpen:p=>invoke('archive:open',p),archiveReveal:p=>invoke('archive:reveal',p),
 pickFolder:()=>invoke('dialog:pickFolder'),openPath:p=>invoke('shell:openPath',p),previewHtml:doc=>invoke('preview:html',doc),previewName:p=>invoke('name:preview',p),exportRun:p=>invoke('export:run',p),
 tplList:()=>invoke('tpl:list'),tplPick:p=>invoke('tpl:pick',p),tplAddPaths:p=>invoke('tpl:addPaths',p),tplRemove:p=>invoke('tpl:remove',p),tplRename:p=>invoke('tpl:rename',p),tplSetPad:p=>invoke('tpl:setPad',p),tplOpen:p=>invoke('tpl:open',p),tplThumb:p=>invoke('tpl:thumb',p),
 pathForFile:()=>'' // Native picker only; arbitrary renderer paths are never accepted.
};
contextBridge.exposeInMainWorld('api',Object.freeze(api));
