'use strict';
const {app,BrowserWindow,ipcMain,session}=require('electron');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createPilots}=require('./pilots.cjs');
const {fontLibrary}=require('./font-library.cjs');
const indexFile=path.join(__dirname,'..','dist','index.html');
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
  const trusted=e=>win&&!win.isDestroyed()&&e.sender===win.webContents&&e.senderFrame===win.webContents.mainFrame&&e.senderFrame.url===allowedURL;
  ipcMain.handle('panel:work-items',e=>{if(!trusted(e))throw Error('Untrusted IPC sender');return require('./work-items.cjs').listWork(app.getPath('userData'))});
  ipcMain.handle('panel:back',(e,id,entry)=>{if(!trusted(e))throw Error('Untrusted IPC sender');return pilots.back(id,entry)});
  ipcMain.handle('panel:pilot', (e,payload)=>{if(!trusted(e))throw Error('Untrusted IPC sender');return pilots.update(payload)});
  let fontKey;async function refreshFonts(){const lib=fontLibrary(),key=await win.webContents.insertCSS(await lib.css([],true),{cssOrigin:'user'});if(fontKey)await win.webContents.removeInsertedCSS(fontKey);fontKey=key;await pilots.refreshFonts();}
  ipcMain.handle('panel:fonts',async(e,operation,value)=>{if(!trusted(e))throw Error('Untrusted IPC sender');const lib=fontLibrary();if(operation==='list')return lib.get();if(operation==='import'){const r=await lib.importFont();if(r.status==='done')await refreshFonts();return r}if(operation==='default'){const r=await lib.setDefault(value);await refreshFonts();return r}throw Error('Invalid font operation')});
  ipcMain.handle('panel:output-setting',(e,value)=>{if(!trusted(e))throw Error('Untrusted IPC sender');return require('./output-preferences.cjs').setting(value)});
  const totalStorage=require('./grid-storage.cjs').createGridStorage(path.join(app.getPath('userData'),'total-takeoff-store'));
  ipcMain.on('panel:total-storage',(e,operation,value,detail)=>{try{if(!trusted(e)||!['get','set'].includes(operation))throw Error('Invalid storage request');e.returnValue={ok:true,value:totalStorage.handle({op:operation,key:detail===true?'dm-detail-v1':'dm-total-takeoff-v1',value})}}catch(error){e.returnValue={ok:false,error:error.message}}});
  ipcMain.handle('panel:total-structure',e=>{if(!trusted(e))throw Error('Untrusted IPC sender');return require('./total-structure.cjs').readStructure(app.getPath('userData'))});
  ipcMain.handle('panel:total-engineering',(e,request)=>{if(!trusted(e))throw Error('Untrusted IPC sender');if(!request||JSON.stringify(request).length>2000000)throw Error('Invalid engineering input');return require('../shared/total-engineering.cjs').calculateGeometry(request)});
  ipcMain.handle('panel:total-clipboard',async(e,op,value)=>{if(!trusted(e)||!await win.webContents.executeJavaScript("!!document.querySelector('.total-takeoff:not([hidden]) .total-batch')"))throw Error('Grid not active');const {clipboard}=require('electron');if(op==='read'){const s=clipboard.readText();if(s.length>1000000)throw Error('Clipboard limit');return s}if(op==='write'&&typeof value==='string'&&value.length<=1000000){clipboard.writeText(value);return true}throw Error('Invalid clipboard operation')});
  ipcMain.handle('panel:total-grid',async(e,request)=>{if(!trusted(e))throw Error('Untrusted IPC sender');if(!await win.webContents.executeJavaScript("!!document.querySelector('.total-takeoff:not([hidden]) .total-batch')"))throw Error('Grid not active');return require('./total-grid.cjs').totalGrid(request)});
  ipcMain.handle('panel:total-cad',async(e,request)=>{
   if(!trusted(e))throw Error('Untrusted IPC sender');
   if(request?.op==='cancel')return pilots.totalCadCancel();
   if(!await win.webContents.executeJavaScript("!!document.querySelector('.total-takeoff:not([hidden]) :is(.total-form,.total-advanced,.dt-table)')"))return {status:'error',code:'NOT_ACTIVE'};
   if(request?.op==='preview'){const r=await pilots.totalCadPreview({mode:request.mode,unitless:request.unitless});if(win&&!win.isDestroyed()&&['length','area'].includes(request.mode))win.focus();return r}
   if(request?.op==='verify'&&typeof request.token==='string'&&/^[a-f0-9]{32}$/.test(request.token))return pilots.totalCadVerify(request.token);
   return {status:'error',code:'INVALID_REQUEST'};
  });
  let totalPdfBusy=false;
  ipcMain.handle('panel:total-export',async(e,rows)=>{if(!trusted(e))throw Error('Untrusted IPC sender');if(!Array.isArray(rows)||rows.length<1||rows.length>160000||rows.some(r=>!Array.isArray(r)||![12,33].includes(rows[0]?.length)||r.length!==rows[0].length||r.some(v=>typeof v==='number'?!Number.isFinite(v):typeof v!=='string'||v.length>(rows[0].length===33?18000:1000))))throw Error('Invalid report rows');const {dialog}=require('electron');const r=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),'total-takeoff.xlsx'),filters:[{name:'Excel',extensions:['xlsx']}]});if(r.canceled||!r.filePath)return {status:'cancelled'};if(path.extname(r.filePath).toLowerCase()!=='.xlsx')throw Error('XLSX required');const bytes=require('../shared/exact-xlsx.cjs').buildExactXlsx([{name:'متره کل',report:true,title:'متره کل',rows,widths:rows[0].length===33?rows[0].map((_,i)=>[9,12,13,30,32].includes(i)?38:15):[20,12,18,30,23,24,10,16,32,10,16,38]}]);await require('node:fs/promises').writeFile(r.filePath,await require('./office-font.cjs').selectedOfficeFont(bytes,'xlsx'));const error=await require('./output-preferences.cjs').openProduced(r.filePath);if(error)dialog.showErrorBox('فایل ذخیره شد',error);return {status:'saved'}});
  ipcMain.handle('panel:total-pdf',async e=>{if(!trusted(e))throw Error('Untrusted IPC sender');if(totalPdfBusy)throw Error('Preview busy');totalPdfBusy=true;try{if(!await win.webContents.executeJavaScript("!!document.querySelector('.total-takeoff:not([hidden]) .total-print')"))throw Error('Report not visible');await win.webContents.executeJavaScript('document.fonts.ready.then(()=>true)');const bytes=await win.webContents.printToPDF({preferCSSPageSize:true,printBackground:true});return await require('./pdf-preview.cjs').showPdfPreview(win,bytes,'total-takeoff.pdf')}finally{totalPdfBusy=false}});
  win.on('close',()=>pilots?.dispose());
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  for(const name of ['will-navigate','will-redirect','will-attach-webview'])win.webContents.on(name,e=>e.preventDefault());
  ipcMain.handle('panel:info',e=>{if(!win||e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==allowedURL)throw Error('Untrusted IPC sender');return {version:app.getVersion(),platform:process.platform,phase:3};});
  win.once('ready-to-show',()=>win?.show());
  win.on('closed',()=>{win=null;});
  await win.loadFile(indexFile);await refreshFonts();
 }).catch(e=>{console.error('Panel startup failed:',e.message);app.exit(1);});
 app.on('window-all-closed',()=>app.quit());
}
