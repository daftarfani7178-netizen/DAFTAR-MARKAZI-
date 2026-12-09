'use strict';
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
// Preview the actual PDF bytes, not a second independently rendered report.
async function showPdfPreview(parent,pdf,name){
 const {BrowserWindow,WebContentsView,dialog,app,ipcMain}=require('electron');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'dm-pdf-')),file=path.join(dir,'preview.pdf');
 let win,view,listener,saving=false;
 const cleanup=()=>fs.rm(dir,{recursive:true,force:true}).catch(()=>{});
 try{
  await fs.writeFile(file,pdf,{flag:'wx'});
  const url=pathToFileURL(file).href,preferences=require('./output-preferences.cjs'),openAfter=await preferences.setting();
  const dark=await parent.webContents.executeJavaScript("document.documentElement.dataset.theme==='dark'").catch(()=>false);
  win=new BrowserWindow({parent,modal:true,width:1200,height:850,minWidth:680,minHeight:500,title:'پیش‌نمایش PDF | دفتر فنی',show:false,autoHideMenuBar:true,webPreferences:{partition:'dm-pdf-toolbar',sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,preload:path.join(__dirname,'pdf-preview-preload.cjs')}});
  win.setMenu(null);
  view=new WebContentsView({webPreferences:{partition:'dm-pdf-preview',plugins:true,sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}});
  const toolbar=win.webContents,wc=view.webContents,barHeight=88,margin=24;
  const html='<!doctype html><html lang="fa" dir="rtl"'+(dark?' data-theme="dark"':'')+'><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#34363a;color:#1d1c1a;font:14px Tahoma,Arial,sans-serif;padding:24px}header{background:#fbfaf8;border-radius:10px 10px 0 0;height:88px;border-bottom:1px solid #c2c5cc;display:flex;align-items:center;gap:12px;padding:14px 18px}h2{font-size:16px;margin:0 0 5px}p{margin:0;color:#6d6963;font-size:12px}.grow{flex:1}button{border:1px solid #858078;border-radius:6px;background:white;color:#1d1c1a;font:inherit;padding:9px 14px;cursor:pointer}button#save{background:#4b5bd6;color:#fff;border-color:#4b5bd6}button:disabled{opacity:.6}label{display:flex;align-items:center;gap:5px}button:focus-visible,input:focus-visible{outline:2px solid #4b5bd6;outline-offset:2px}:root[data-theme=dark]{color-scheme:dark}:root[data-theme=dark] body{background:#0c0d0f;color:#e8eaed}:root[data-theme=dark] header{background:#111214;border-color:#383b42}:root[data-theme=dark] p{color:#a0a5af}:root[data-theme=dark] button:not(#save){background:#202226;color:#e8eaed;border-color:#757b86}</style><header><div class="grow"><h2>پیش‌نمایش PDF</h2><p>صفحات واقعی فایل خروجی · نوار ابزار ثابت</p></div><label><input id="open" type="checkbox" '+(openAfter?'checked':'')+'>بازکردن فایل پس از ذخیره</label><button id="save">ذخیره PDF</button><button id="back">بازگشت</button></header></html>';
  const page='data:text/html;base64,'+Buffer.from(html).toString('base64');
  for(const contents of [toolbar,wc]){contents.session.setPermissionCheckHandler(()=>false);contents.session.setPermissionRequestHandler((_wc,_permission,reply)=>reply(false));contents.setWindowOpenHandler(()=>({action:'deny'}));contents.on('will-redirect',event=>event.preventDefault())}
  toolbar.on('will-navigate',event=>event.preventDefault());
  wc.on('will-navigate',(event,target)=>{if(target!==url)event.preventDefault()});
  const resize=()=>{if(!win.isDestroyed()){const [width,height]=win.getContentSize();view.setBounds({x:margin,y:margin+barHeight,width:Math.max(1,width-2*margin),height:Math.max(1,height-barHeight-2*margin)})}};
  win.contentView.addChildView(view);resize();win.on('resize',resize);
  listener=async(event,request)=>{
   if(event.sender!==toolbar||event.senderFrame!==toolbar.mainFrame||toolbar.getURL()!==page||!request)return;
   if(request.action==='back'){if(!saving)win.close();return}
   if(request.action==='open'&&typeof request.value==='boolean'){try{await preferences.setting(request.value)}catch(e){if(!win.isDestroyed())dialog.showErrorBox('تنظیم ذخیره نشد',e.message)}return}
   if(request.action!=='save'||saving)return;saving=true;toolbar.send('panel:pdf-preview-state',true);
   try{const r=await dialog.showSaveDialog(win,{title:'ذخیره گزارش PDF',defaultPath:path.join(app.getPath('documents'),name),filters:[{name:'PDF',extensions:['pdf']}]});if(!r.canceled&&r.filePath){if(path.extname(r.filePath).toLowerCase()!=='.pdf')throw Error('پسوند PDF لازم است.');await fs.writeFile(r.filePath,pdf);const error=await preferences.openProduced(r.filePath);if(error)dialog.showErrorBox('فایل ذخیره شد',error)}}catch(e){if(!win.isDestroyed())dialog.showErrorBox('ذخیره ناموفق',e.message)}finally{saving=false;if(!toolbar.isDestroyed())toolbar.send('panel:pdf-preview-state',false)}
  };
  ipcMain.on('panel:pdf-preview-action',listener);
  win.on('closed',()=>{ipcMain.removeListener('panel:pdf-preview-action',listener);if(!wc.isDestroyed())wc.close();void cleanup()});
  await toolbar.loadURL(page);await wc.loadURL(url);win.show();return {status:'preview'};
 }catch(e){if(listener)ipcMain.removeListener('panel:pdf-preview-action',listener);if(view&&!view.webContents.isDestroyed())view.webContents.close();if(win&&!win.isDestroyed())win.destroy();await cleanup();throw e}
}
const printFix='@media print{#auxPanel,#spacerPanel{break-inside:auto!important;min-width:0!important;max-width:100%!important;overflow:visible!important}#auxPanel .table-wrap,#spacerPanel .table-wrap{width:100%!important;max-width:100%!important;min-width:0!important;overflow:visible!important}#auxTable,#spacerTable{width:100%!important;max-width:100%!important;min-width:0!important;table-layout:fixed!important}#auxTable th,#auxTable td,#spacerTable th,#spacerTable td{white-space:normal!important;overflow-wrap:anywhere!important;word-break:break-word!important;padding:3px 2px!important;font-size:7.5pt!important}#auxTable td small,#spacerTable td small{white-space:normal!important;overflow-wrap:anywhere!important}#auxTable td input,#spacerTable td input{width:100%!important;max-width:100%!important;min-width:0!important;padding:0!important;box-sizing:border-box!important}#auxTable thead,#spacerTable thead{display:table-header-group}#auxTable tr,#spacerTable tr{break-inside:avoid}#auxTable th:first-child{width:29%!important}#spacerTable th:first-child{width:22%!important}}';
function createLegacyPreview(win,wc){
 let busy=false;
 return async()=>{if(busy)return {status:'busy'};busy=true;let key;try{const {currentFamily,documentFontCss}=require('./office-font.cjs');key=await wc.insertCSS(printFix+await documentFontCss(await currentFamily()),{cssOrigin:'user'});await wc.executeJavaScript('document.fonts.ready.then(()=>true)').catch(()=>{});const pdf=await wc.printToPDF({preferCSSPageSize:true,printBackground:true,pageSize:'A4'});return await showPdfPreview(win,pdf,'takeoff-report.pdf')}finally{if(key&&!wc.isDestroyed())await wc.removeInsertedCSS(key);busy=false}};
}
function printPreviewScript(rename=true){return "(()=>{const b=document.getElementById('btnPrint');if(b&&"+JSON.stringify(rename)+"){b.textContent='پیش‌نمایش و چاپ PDF';}window.print=async()=>{try{await window.api.reportPreview()}catch(e){alert('پیش‌نمایش ناموفق: '+e.message)}};})();"}
module.exports={showPdfPreview,createLegacyPreview,printPreviewScript,printFix};
