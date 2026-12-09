'use strict';
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
// Preview the actual PDF bytes, not a second independently rendered report.
async function showPdfPreview(parent,pdf,name){
 const {BrowserWindow,Menu,dialog,app}=require('electron');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'dm-pdf-'));
 const file=path.join(dir,'preview.pdf');let win;
 const cleanup=()=>fs.rm(dir,{recursive:true,force:true}).catch(()=>{});
 try{
  await fs.writeFile(file,pdf,{flag:'wx'});
  const url=pathToFileURL(file).href;
  win=new BrowserWindow({parent,modal:true,width:1100,height:850,minWidth:640,minHeight:500,title:'پیش‌نمایش PDF | دفتر فنی',show:false,webPreferences:{partition:'dm-pdf-preview',plugins:true,sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}});
  const wc=win.webContents;
  const preferences=require('./output-preferences.cjs');
  const openAfter=await preferences.setting();
  wc.session.setPermissionCheckHandler(()=>false);wc.session.setPermissionRequestHandler((_wc,_permission,reply)=>reply(false));
  wc.setWindowOpenHandler(()=>({action:'deny'}));
  wc.on('will-navigate',(event,target)=>{if(target!==url)event.preventDefault()});
  wc.on('will-redirect',(event)=>event.preventDefault());
  win.on('closed',cleanup);
  win.setMenu(Menu.buildFromTemplate([{label:'گزارش',submenu:[{label:'ذخیره PDF…',click:async()=>{try{const r=await dialog.showSaveDialog(win,{title:'ذخیره گزارش PDF',defaultPath:path.join(app.getPath('documents'),name),filters:[{name:'PDF',extensions:['pdf']}]});if(!r.canceled&&r.filePath){if(path.extname(r.filePath).toLowerCase()!=='.pdf')throw Error('پسوند PDF لازم است.');await fs.writeFile(r.filePath,pdf);const error=await preferences.openProduced(r.filePath);if(error)dialog.showErrorBox('فایل ذخیره شد',error)}}catch(e){dialog.showErrorBox('ذخیره ناموفق',e.message)}}},{label:'پس از ساخت فایل خروجی، آن را باز کن',type:'checkbox',checked:openAfter,click:async item=>{try{await preferences.setting(item.checked)}catch(e){item.checked=!item.checked;dialog.showErrorBox('تنظیم ذخیره نشد',e.message)}}},{label:'بازگشت',role:'close'}]}]));
  await win.loadURL(url);win.show();return {status:'preview'};
 }catch(e){if(win&&!win.isDestroyed())win.destroy();await cleanup();throw e}
}
const printFix='@media print{#auxPanel,#spacerPanel{break-inside:auto!important;min-width:0!important;max-width:100%!important;overflow:visible!important}#auxPanel .table-wrap,#spacerPanel .table-wrap{width:100%!important;max-width:100%!important;min-width:0!important;overflow:visible!important}#auxTable,#spacerTable{width:100%!important;max-width:100%!important;min-width:0!important;table-layout:fixed!important}#auxTable th,#auxTable td,#spacerTable th,#spacerTable td{white-space:normal!important;overflow-wrap:anywhere!important;word-break:break-word!important;padding:3px 2px!important;font-size:7.5pt!important}#auxTable td small,#spacerTable td small{white-space:normal!important;overflow-wrap:anywhere!important}#auxTable td input,#spacerTable td input{width:100%!important;max-width:100%!important;min-width:0!important;padding:0!important;box-sizing:border-box!important}#auxTable thead,#spacerTable thead{display:table-header-group}#auxTable tr,#spacerTable tr{break-inside:avoid}#auxTable th:first-child{width:29%!important}#spacerTable th:first-child{width:22%!important}}';
function createLegacyPreview(win,wc){
 let busy=false;
 return async()=>{if(busy)return {status:'busy'};busy=true;let key;try{const {currentFamily,documentFontCss}=require('./office-font.cjs');key=await wc.insertCSS(printFix+await documentFontCss(await currentFamily()),{cssOrigin:'user'});await wc.executeJavaScript('document.fonts.ready.then(()=>true)').catch(()=>{});const pdf=await wc.printToPDF({preferCSSPageSize:true,printBackground:true,pageSize:'A4'});return await showPdfPreview(win,pdf,'takeoff-report.pdf')}finally{if(key&&!wc.isDestroyed())await wc.removeInsertedCSS(key);busy=false}};
}
function printPreviewScript(rename=true){return "(()=>{const b=document.getElementById('btnPrint');if(b&&"+JSON.stringify(rename)+"){b.textContent='پیش‌نمایش و چاپ PDF';}window.print=async()=>{try{await window.api.reportPreview()}catch(e){alert('پیش‌نمایش ناموفق: '+e.message)}};})();"}
module.exports={showPdfPreview,createLegacyPreview,printPreviewScript,printFix};
