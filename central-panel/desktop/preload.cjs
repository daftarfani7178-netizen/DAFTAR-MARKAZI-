'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('centralPanel',Object.freeze({
 team:async(op,p)=>{const r=await ipcRenderer.invoke('panel:team',op,p);if(r.error)throw Error(r.error);return r.value},
 pilotBack:(id,entry)=>ipcRenderer.invoke('panel:back',id,entry),
 centralArchive:(op,name)=>ipcRenderer.invoke('panel:central-archive',op,name),
 centralStatus:retry=>ipcRenderer.invoke('panel:central-status',retry===true),
 totalStorage:(op,value,detail=false)=>{const r=ipcRenderer.sendSync('panel:total-storage',op,value,detail);if(!r?.ok)throw Error(r?.error||'Storage unavailable');return r.value},
 totalStructure:()=>ipcRenderer.invoke('panel:total-structure'),
 totalEngineering:request=>ipcRenderer.invoke('panel:total-engineering',request),
 totalClipboard:(op,value)=>ipcRenderer.invoke('panel:total-clipboard',op,value),
 totalGrid:request=>ipcRenderer.invoke('panel:total-grid',request),
 totalCad:request=>ipcRenderer.invoke('panel:total-cad',request),
 openNativeCad:(id,theme)=>ipcRenderer.invoke('panel:open-native-cad',id,theme),
 totalExport:rows=>ipcRenderer.invoke('panel:total-export',rows),
 totalPdf:()=>ipcRenderer.invoke('panel:total-pdf'),
 fonts:(operation,value)=>ipcRenderer.invoke('panel:fonts',operation,value),
 outputSetting:value=>ipcRenderer.invoke('panel:output-setting',value),
 workItems:()=>ipcRenderer.invoke('panel:work-items'),
 saveProjectWeights:(id,version,values)=>ipcRenderer.invoke('panel:project-weights',id,version,values),
 projectProgress:()=>ipcRenderer.invoke('panel:project-progress'),
 projectCatalog:()=>ipcRenderer.invoke('panel:project-catalog'),
 info:()=>ipcRenderer.invoke('panel:info'),
 pilot:payload=>ipcRenderer.invoke('panel:pilot',payload),
 onPilotStatus:callback=>{const handler=(_event,value)=>callback(value);ipcRenderer.on('panel:pilot-status',handler);return()=>ipcRenderer.removeListener('panel:pilot-status',handler)},
 onOrderSource:callback=>{const handler=(_event,row)=>callback(row);ipcRenderer.on('panel:order-source',handler);return()=>ipcRenderer.removeListener('panel:order-source',handler)},
 onPilotSearch:callback=>{const handler=()=>callback();ipcRenderer.on('panel:pilot-search',handler);return()=>ipcRenderer.removeListener('panel:pilot-search',handler)}
}));
