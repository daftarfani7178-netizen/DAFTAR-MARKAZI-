'use strict';
const {app,BrowserWindow,ipcMain,session,screen}=require('electron');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createPilots}=require('./pilots.cjs');
const {fontLibrary}=require('./font-library.cjs');
const indexFile=require('node:fs').realpathSync.native(path.join(__dirname,'..','dist','index.html'));
const allowedURL=pathToFileURL(indexFile).href;
let win=null,pilots=null;
if(!app.requestSingleInstanceLock())app.quit();
else{
 app.on('second-instance',()=>{if(win&&!win.isDestroyed()){if(win.isMinimized())win.restore();win.focus();}});
 app.whenReady().then(async()=>{
  session.defaultSession.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  session.defaultSession.setPermissionCheckHandler(()=>false);
  win=new BrowserWindow({width:1440,height:900,minWidth:850,minHeight:600,show:false,title:'دفتر مرکزی',backgroundColor:'#fbfaf8',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,webviewTag:false,spellcheck:false}});
  win.setMenuBarVisibility(false);
  pilots=createPilots(win);
  const shellSender=e=>win&&!win.isDestroyed()&&e.sender===win.webContents&&e.senderFrame===win.webContents.mainFrame&&e.senderFrame.url===allowedURL;
  const workItems=require('./work-items.cjs').createWorkItems(app.getPath('userData'),{dataRoot:pilots.dataRoot});
  const team=require('./team.cjs').createTeam({
   dialogs:require('./site-files.cjs').nativeDialogs(win),watchWork:pilots.watchWork,
   home:app.getPath('userData'),root:pilots.dataRoot,catalog:pilots.projectCatalog,progress:pilots.projectProgress,
   extra:async(ids,admin,consume)=>{
    const result=pilots.reportSources(ids,admin,consume);
    if(admin)for(const item of await workItems.list())result.rows.push({type:item.kind,title:item.title,date:item.updatedAt});
    if(admin)try{for(const row of await workItems.archiveRows())result.rows.push(row)}catch{result.warnings.push('بایگانی مکاتبات')}
    return result;
   }
  });
  const trusted=e=>shellSender(e)&&team.admin();
  ipcMain.handle('panel:team',async(e,op,p)=>{
   if(!shellSender(e))throw Error('Untrusted IPC sender');
   try{
    if(op==='documents'&&['submit','approve'].includes(p?.action))await require('./site-files.cjs').verifyDecision(pilots.dataRoot,team,p);
    if(op==='siteReport')return {value:await require('./site-report.cjs').save(win,team,p)};
    if(op==='report'||op==='export'){
     const api=require('./management-reports.cjs');
     const {all,...view}=await api.report(team,p,op==='export'?'export':'page');
     if(op==='export')return {value:await api.exportReport(win,{...view,all})};
     return {value:view};
    }
    if(!['status','login','setup','user','task','list','read','quality','templates','documents','siteFile'].includes(op))throw Error('درخواست نامعتبر');
    return {value:await team.handle(op,p)};
   }catch(err){return {error:/^[\u0600-\u06ff]/.test(err.message)?err.message:'عملیات مدیریت انجام نشد'}}
  });
  ipcMain.handle('panel:work-items',e=>{if(!trusted(e))throw Error('Untrusted IPC sender');return workItems.list()});
  ipcMain.handle('panel:project-weights',(e,id,version,values)=>{if(!trusted(e))throw Error('Untrusted IPC sender');return pilots.projectProgress({id,version,values})});
  ipcMain.handle('panel:project-progress',e=>{if(!trusted(e))throw Error('Untrusted IPC sender');return pilots.projectProgress()});
  ipcMain.handle('panel:project-catalog',e=>{if(!trusted(e))throw Error('Untrusted IPC sender');return pilots.projectCatalog()});
  ipcMain.handle('panel:back',(e,id,entry)=>{if(!trusted(e))throw Error('Untrusted IPC sender');return pilots.back(id,entry)});
  ipcMain.handle('panel:pilot', (e,payload)=>{if(!trusted(e))throw Error('Untrusted IPC sender');return pilots.update(payload)});
  async function refreshFonts(){const {size,defaultFont}=await fontLibrary().get();win.webContents.setZoomFactor(size/100);win.officeType=[require('./font-library.cjs').builtins.find(([f])=>f===defaultFont)[1],size].join('|');await require('./font-library.cjs').installPanelFonts(win.webContents,fontLibrary());await pilots.refreshFonts();}
  ipcMain.handle('panel:fonts',async(e,operation,value)=>{if(!trusted(e))throw Error('Untrusted IPC sender');const lib=fontLibrary();if(operation==='list')return lib.get();if(operation==='size'){const r=await lib.setSize(value);await refreshFonts();return r}if(operation==='default'){const r=await lib.setDefault(value);await refreshFonts();return r}throw Error('Invalid font operation')});
  ipcMain.handle('panel:output-setting',(e,value)=>{if(!trusted(e))throw Error('Untrusted IPC sender');return require('./output-preferences.cjs').setting(value)});
  const totalStorage=pilots.totalStorage;
  ipcMain.handle('panel:central-status',(e,retry)=>{if(!trusted(e))throw Error('Untrusted sender');return pilots.centralStatus(retry===true)});
  ipcMain.on('panel:total-storage',(e,operation,value,detail)=>{try{if(!trusted(e)||!['get','set'].includes(operation))throw Error('Invalid storage request');e.returnValue={ok:true,value:totalStorage.handle({op:operation,key:detail===true?'dm-detail-v1':'dm-total-takeoff-v1',value})}}catch(error){e.returnValue={ok:false,error:error.message}}});
  ipcMain.handle('panel:total-structure',e=>{if(!trusted(e))throw Error('Untrusted IPC sender');return pilots.readStructure()});
  ipcMain.handle('panel:total-engineering',(e,request)=>{if(!trusted(e))throw Error('Untrusted IPC sender');if(!request||JSON.stringify(request).length>2000000)throw Error('Invalid engineering input');return require('../shared/total-engineering.cjs').calculateGeometry(request)});
  ipcMain.handle('panel:total-clipboard',async(e,op,value)=>{if(!trusted(e)||!await win.webContents.executeJavaScript("!!document.querySelector('.total-takeoff:not([hidden]) .total-batch')"))throw Error('Grid not active');const {clipboard}=require('electron');if(op==='read'){const s=clipboard.readText();if(s.length>1000000)throw Error('Clipboard limit');return s}if(op==='write'&&typeof value==='string'&&value.length<=1000000){clipboard.writeText(value);return true}throw Error('Invalid clipboard operation')});
  ipcMain.handle('panel:total-grid',async(e,request)=>{if(!trusted(e))throw Error('Untrusted IPC sender');if(!await win.webContents.executeJavaScript("!!document.querySelector('.total-takeoff:not([hidden]) .total-batch')"))throw Error('Grid not active');return require('./total-grid.cjs').totalGrid(request)});
  let totalCadRequestEpoch=0;
  const nativeCad=require('./native-cad-tools.cjs').createNativeCadTools({win,profileRoot:path.join(app.getPath('userData'),'pilot-data'),scaleFactor:()=>screen.getDisplayMatching(win.getBounds()).scaleFactor});
  ipcMain.handle('panel:open-native-cad',async(e,id,theme)=>{
   if(!trusted(e)||!['attribute-maker','coupler'].includes(id))throw Error('Invalid native tool');
   if(!await win.webContents.executeJavaScript(`!!document.querySelector('[data-native-cad="${id}"]:not([hidden])')`))return {status:'failed'};
   return nativeCad.open(id,theme);
  });
  ipcMain.handle('panel:total-cad',async(e,request)=>{
   if(!trusted(e))throw Error('Untrusted IPC sender');
   if(request?.op==='cancel'){totalCadRequestEpoch++;return pilots.totalCadCancel()}
   if(request?.op==='settle')return pilots.totalCadSettle();
   const epoch=totalCadRequestEpoch;
   if(!await win.webContents.executeJavaScript("!!document.querySelector('.total-takeoff:not([hidden]) :is(.total-form,.total-advanced,.dt-table)')"))return {status:'error',code:'NOT_ACTIVE'};
   if(epoch!==totalCadRequestEpoch)return {status:'cancelled'};
   if(request?.op==='preview'){const r=await pilots.totalCadPreview({mode:request.mode,unitless:request.unitless,types:request.types});if(win&&!win.isDestroyed()&&['length','area'].includes(request.mode))win.focus();return r}
   if(request?.op==='verify'&&typeof request.token==='string'&&/^[a-f0-9]{32}$/.test(request.token))return pilots.totalCadVerify(request.token,request.handles);
   return {status:'error',code:'INVALID_REQUEST'};
  });
  let totalPdfBusy=false;
  ipcMain.handle('panel:total-export',async(e,rows)=>{if(!trusted(e))throw Error('Untrusted IPC sender');const exporter=require('../shared/total-report-xlsx.cjs');exporter.validateRows(rows);const {dialog}=require('electron');const r=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),'total-takeoff.xlsx'),filters:[{name:'Excel',extensions:['xlsx']}]});if(r.canceled||!r.filePath)return {status:'cancelled'};if(path.extname(r.filePath).toLowerCase()!=='.xlsx')throw Error('XLSX required');const bytes=exporter.buildTotalReport(rows,await require('./office-font.cjs').currentFamily());await require('./atomic-output.cjs').writeAtomic(r.filePath,bytes);const error=await require('./output-preferences.cjs').openProduced(r.filePath);if(error)dialog.showErrorBox('فایل ذخیره شد',error);return {status:'saved'}});
  ipcMain.handle('panel:total-pdf',async e=>{if(!trusted(e))throw Error('Untrusted IPC sender');if(totalPdfBusy)throw Error('Preview busy');totalPdfBusy=true;try{if(!await win.webContents.executeJavaScript("!!document.querySelector('.total-takeoff:not([hidden]) .total-print')"))throw Error('Report not visible');await win.webContents.executeJavaScript('document.fonts.ready.then(async()=>{await window.__dmPrepareTotalPrint?.();return true})');const bytes=await win.webContents.printToPDF({preferCSSPageSize:true,printBackground:true});return await require('./pdf-preview.cjs').showPdfPreview(win,bytes,'total-takeoff.pdf')}finally{try{await win.webContents.executeJavaScript('window.__dmClearTotalPrint?.();void 0')}finally{totalPdfBusy=false}}});
  let closing=false,closePending=false;
  ipcMain.handle('panel:central-archive',async(e,op,name)=>{
   if(!trusted(e)||closing||closePending)throw Error('BUSY');
   if(op==='list')return pilots.archive.list();
   if(!['backup','restore'].includes(op))throw Error('INVALID_OPERATION');
   closePending=true;
   try{
    if(!await pilots.contractLeave()||!await pilots.warehouseLeave())throw Error('UNSAVED');
    if(op==='backup')return pilots.archive.backup();
    if(!await nativeCad.closeAll())throw Error('UNSAVED');
    pilots.archive.restore(name);
    closing=true;app.relaunch();win.close();return true;
   }finally{closePending=false}
  });
  win.on('close',e=>{if(closing){nativeCad.dispose();pilots?.dispose();return}e.preventDefault();if(closePending)return;closePending=true;Promise.resolve(pilots?.contractLeave()??true).then(ok=>ok&&(pilots?.warehouseLeave()??true)).then(ok=>ok&&nativeCad.closeAll()).then(ok=>{if(ok&&win&&!win.isDestroyed()){closing=true;win.close()}}).catch(()=>{}).finally(()=>{closePending=false})});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  for(const name of ['will-navigate','will-redirect','will-attach-webview'])win.webContents.on(name,e=>e.preventDefault());
  ipcMain.handle('panel:info',e=>{if(!win||e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==allowedURL)throw Error('Untrusted IPC sender');return {version:require('../package.json').version,platform:process.platform,phase:10};});
  win.once('ready-to-show',()=>win?.show());
  win.on('closed',()=>{win=null;});
  await win.loadFile(indexFile);await refreshFonts();
 }).catch(e=>{console.error('Panel startup failed:',e.message);app.exit(1);});
 app.on('window-all-closed',()=>app.quit());
}
