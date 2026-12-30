'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const invoke=(name,...args)=>ipcRenderer.invoke('panel:legacy-api',name,...args);
const api={
 projectCatalog:()=>invoke('project-catalog'),
 contractFiles:p=>invoke('contract-files',p),
 publishConcrete:p=>invoke('publish-concrete',p),
 orderSources:p=>invoke('order-sources',p),
 orderSource:p=>invoke('order-source',p),
 statementTakeoff:p=>invoke('statement-takeoff',p),
 contractLedger:p=>ipcRenderer.sendSync('panel:contract-ledger',p),
 warehouseLedger:p=>ipcRenderer.sendSync('panel:warehouse-ledger',p),
 warehouseOffice:p=>invoke('warehouse-office',p),
 saveBinary:(name,b64)=>invoke('save-binary',{name,b64}),
 saveText:(name,text)=>invoke('save-text',{name,text}),
 openText:()=>invoke('open-text'),
 exactPdf:project=>invoke('exact-pdf',project),exactPdfPreview:project=>invoke('exact-pdf-preview',project),reportPreview:()=>invoke('report-preview'),
 gridStorage:p=>ipcRenderer.sendSync('panel:grid-storage',p),
 gridPreviewXlsx:p=>invoke('grid-preview-xlsx',p),gridExport:p=>invoke('grid-export',p),gridOutputSetting:v=>invoke('grid-output-setting',v),gridClipboard:p=>invoke('grid-clipboard',p),gridReadJson:()=>invoke('grid-read-json'),gridExcelParts:bytes=>invoke('grid-excel-parts',bytes),
 fontCatalog:()=>invoke('font-catalog'),prepareWorkbook:p=>invoke('prepare-workbook',p),
 gridCadRead:()=>invoke('grid-cad-read'),gridCadShapes:()=>invoke('grid-cad-shapes'),gridCadVerify:scope=>invoke('grid-cad-verify',scope),exactCadRead:request=>invoke('exact-cad-read',request),exactCadProbe:()=>invoke('exact-cad-probe'),exactCadCancel:()=>invoke('exact-cad-cancel'),
 info:()=>invoke('app:info'),getSettings:()=>invoke('settings:get'),saveSettings:patch=>invoke('settings:save',patch),
 archiveList:()=>invoke('archive:list'),archiveRemove:p=>invoke('archive:remove',p),archiveClear:p=>invoke('archive:clear',p),archiveOpen:p=>invoke('archive:open',p),archiveReveal:p=>invoke('archive:reveal',p),
 pickFolder:()=>invoke('dialog:pickFolder'),openPath:p=>invoke('shell:openPath',p),previewHtml:doc=>invoke('preview:html',doc),previewDocument:p=>invoke('preview:document',p),previewPage:p=>invoke('preview:page',p),savePreviewPdf:p=>invoke('preview:savePdf',p),openPreviewPdf:p=>invoke('preview:openPdf',p),tplPage:p=>invoke('tpl:page',p),previewName:p=>invoke('name:preview',p),exportRun:p=>invoke('export:run',p),previewWorkbook:p=>invoke('export:preview-workbook',p),
 managerThumb:p=>invoke('manager:thumb',p),managerStart:p=>invoke('manager:start',p),managerPoll:()=>invoke('manager:poll'),managerFinish:p=>invoke('manager:finish',p),draftList:()=>invoke('draft:list'),draftPreview:p=>invoke('draft:preview',p),draftStart:p=>invoke('draft:start',p),draftOpen:p=>invoke('draft:open',p),draftFinish:p=>invoke('draft:finish',p),draftDiscard:p=>invoke('draft:discard',p),tplSetCategory:p=>invoke('tpl:setCategory',p),tplDuplicate:p=>invoke('tpl:duplicate',p),tplInspect:p=>invoke('tpl:inspect',p),tplSetDesign:p=>invoke('tpl:setDesign',p),tplTrial:p=>invoke('tpl:trial',p),tplList:()=>invoke('tpl:list'),tplPick:p=>invoke('tpl:pick',p),tplAddPaths:p=>invoke('tpl:addPaths',p),tplAddBytes:p=>invoke('tpl:addBytes',p),tplRemove:p=>invoke('tpl:remove',p),tplRename:p=>invoke('tpl:rename',p),tplSetPad:p=>invoke('tpl:setPad',p),tplOpen:p=>invoke('tpl:open',p),tplThumb:p=>invoke('tpl:thumb',p),
 pathForFile:()=>'' // Native picker only; arbitrary renderer paths are never accepted.
};
contextBridge.exposeInMainWorld('api',Object.freeze(api));
