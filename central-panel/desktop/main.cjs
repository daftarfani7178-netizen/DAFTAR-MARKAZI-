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
  ipcMain.handle('panel:pilot', (e,payload)=>{if(!trusted(e))throw Error('Untrusted IPC sender');return pilots.update(payload)});
  let fontKey;async function refreshFonts(){const lib=fontLibrary(),key=await win.webContents.insertCSS(await lib.css([],true),{cssOrigin:'user'});if(fontKey)await win.webContents.removeInsertedCSS(fontKey);fontKey=key;await pilots.refreshFonts();}
  ipcMain.handle('panel:fonts',async(e,operation,value)=>{if(!trusted(e))throw Error('Untrusted IPC sender');const lib=fontLibrary();if(operation==='list')return lib.get();if(operation==='import'){const r=await lib.importFont();if(r.status==='done')await refreshFonts();return r}if(operation==='default'){const r=await lib.setDefault(value);await refreshFonts();return r}throw Error('Invalid font operation')});
  ipcMain.handle('panel:output-setting',(e,value)=>{if(!trusted(e))throw Error('Untrusted IPC sender');return require('./output-preferences.cjs').setting(value)});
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
