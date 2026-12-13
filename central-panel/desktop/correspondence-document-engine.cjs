'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),{execFile}=require('node:child_process');
const {readOfficeZip}=require('./office-font.cjs');
const {PDFDocument,PDFName}=require('pdf-lib');
const {rasterizePdf,validateTemplate,normalizeOfficeTemplate}=require('./correspondence-templates.cjs');
const {locateOffice}=require('./correspondence-manager.cjs');
const {previewCopy,checkPassiveOffice,legacyWordTemplateCopy}=require('./correspondence-preview-copy.cjs');
const MAX=32*1024*1024,MAX_PAGES=200;
const packageExtensions=new Set(['docx','dotx','docm','dotm','xlsx','xltx','xlsm','xltm']);
const passiveExtensions=new Set(['rtf','odt','ott','ods','ots']);
const officeJobs=new Map();
function officeSafety(bytes){
 const entries=readOfficeZip(bytes);
 for(const e of entries){
  if(/(?:vbaProject|activeX|embeddings\/|externalLinks\/|queryTables\/|connections\.xml|customUI\/|webextensions\/)/i.test(e.name))throw Error('پیش‌نمایش خودکار این فایل دارای محتوای فعال یا اتصال خارجی مجاز نیست؛ در برنامه اصلی بررسی کنید.');
  if(/\.rels$/i.test(e.name)){const xml=e.data.toString('utf8');for(const m of xml.matchAll(/<Relationship\b[^>]*>/gi))if(/TargetMode\s*=\s*["']External["']/i.test(m[0])&&!/Type\s*=\s*["'][^"']*\/hyperlink["']/i.test(m[0]))throw Error('قالب دارای ارجاع خارجی است؛ پیش‌نمایش خودکار متوقف شد.')}
  if(/\.xml$/i.test(e.name)&&/(?:\bDDEAUTO\b|\bINCLUDETEXT\b|\bINCLUDEPICTURE\b|\bWEBSERVICE\s*\(|\bRTD\s*\(|\bDDE\s*\(|\bCALL\s*\(|\bREGISTER\.ID\s*\()/i.test(e.data.toString('utf8')))throw Error('قالب دارای فیلد یا فرمول خارجی است؛ پیش‌نمایش خودکار متوقف شد.');
 }
}
const ps=String.raw`
$ErrorActionPreference='Stop'
$kind=$env:DM_OFFICE_KIND
$firstPage=$env:DM_OFFICE_FIRST_PAGE -eq '1'
$proc=if($kind -eq 'docx'){'WINWORD'}else{'EXCEL'}
$sid=[Diagnostics.Process]::GetCurrentProcess().SessionId
function SessionOfficeIds {
 Get-Process -Name $proc -ErrorAction SilentlyContinue | Where-Object {$_.SessionId -eq $sid} | Select-Object -ExpandProperty Id
}
$before=@(SessionOfficeIds)
if($before.Count){
 Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class PreviewOfficeWindow {
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint processId);
}
'@
}
function ConfirmNewOffice([int[]]$fresh,[int]$handle){
 [uint32]$owner=0
 [void][PreviewOfficeWindow]::GetWindowThreadProcessId([IntPtr]$handle,[ref]$owner)
 if(!$owner -or $owner -notin $fresh){throw 'OFFICE_BUSY: cannot verify separate preview process'}
}
$a=$null;$d=$null;$seed=$null;$owned=$false
try {
 $a=if($kind -eq 'docx'){New-Object -ComObject Word.Application}else{New-Object -ComObject Excel.Application}
 $count=if($kind -eq 'docx'){$a.Documents.Count}else{$a.Workbooks.Count}
 if($a.Visible -or $a.UserControl -or $count -ne 0 -or $a.ProtectedViewWindows.Count -ne 0){throw 'OFFICE_BUSY: existing Office session'}
 $fresh=@(SessionOfficeIds | Where-Object {$_ -notin $before})
 if($fresh.Count -ne 1){throw 'OFFICE_BUSY: cannot identify a new preview process'}
 if($before.Count -and $kind -eq 'docx'){
  # Word exposes a document window handle rather than Application.Hwnd.
  # Open only an application-owned, plain RTF to identify the COM instance.
  $seedPath=[IO.Path]::Combine([IO.Path]::GetDirectoryName($env:DM_OFFICE_INPUT),'owner-check.rtf')
  [IO.File]::WriteAllText($seedPath,'{\rtf1\ansi Preview}')
  $seed=$a.Documents.Open($seedPath,$false,$true,$false)
  ConfirmNewOffice $fresh $seed.ActiveWindow.Hwnd
  $seed.Close(0)
  [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($seed)
  $seed=$null
 }elseif($before.Count){
  ConfirmNewOffice $fresh $a.Hwnd
 }
 $owned=$true
 if($kind -eq 'docx'){
  $a.AutomationSecurity=3;$a.DisplayAlerts=0;$a.Visible=$false
  $d=$a.Documents.Open($env:DM_OFFICE_INPUT,$false,$true,$false)
  if($firstPage){$d.ExportAsFixedFormat($env:DM_OFFICE_OUTPUT,17,$false,0,3,1,1)}
  else{$d.ExportAsFixedFormat($env:DM_OFFICE_OUTPUT,17,$false,0)}
 }else{
  $a.AutomationSecurity=3;$a.DisplayAlerts=$false;$a.EnableEvents=$false;$a.Visible=$false
  $d=$a.Workbooks.Open($env:DM_OFFICE_INPUT,0,$true)
  if($firstPage){$d.ExportAsFixedFormat(0,$env:DM_OFFICE_OUTPUT,0,$true,$false,1,1,$false)}
  else{$d.ExportAsFixedFormat(0,$env:DM_OFFICE_OUTPUT,0,$true,$false)}
 }
}finally{
 if($seed){try{$seed.Close(0)}catch{};try{[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($seed)}catch{}}
 if($d){try{if($kind -eq 'docx'){$d.Close(0)}else{$d.Close($false)}}catch{};try{[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($d)}catch{}}
 if($a){
  if($owned){try{
   $remaining=if($kind -eq 'docx'){$a.Documents.Count}else{$a.Workbooks.Count}
   if($remaining -eq 0 -and !$a.Visible -and !$a.UserControl -and $a.ProtectedViewWindows.Count -eq 0){$a.Quit()}
  }catch{}}
  try{[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($a)}catch{}
 }
 [GC]::Collect();[GC]::WaitForPendingFinalizers()
}
`;
function run(exe,args,options){return new Promise((resolve,reject)=>execFile(exe,args,options,(e,stdout,stderr)=>e?reject(Error((stderr||e.message).slice(0,1800))):resolve(stdout)))}
async function withTemp(fn){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'dm-document-'));try{return await fn(dir)}finally{await fs.rm(dir,{recursive:true,force:true}).catch(()=>{})}}
async function loadPdf(bytes){
 if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>MAX)throw Error('حجم سند PDF معتبر نیست.');
 const doc=await PDFDocument.load(bytes,{updateMetadata:false,throwOnInvalidObject:true});if(doc.getPageCount()<1||doc.getPageCount()>MAX_PAGES)throw Error('پیش‌نمایش حداکثر ۲۰۰ صفحه را پشتیبانی می‌کند.');
 return doc;
}
async function officePdf(bytes,format,{platform=process.platform,execute=run,firstPage=false}={}){
 if(!['docx','xlsx'].includes(format))throw Error('نوع سند نامعتبر.');
 if(platform!=='win32')throw Error('پیش‌نمایش واقعی Office به Word یا Excel نصب‌شده در ویندوز نیاز دارد.');
 officeSafety(bytes);
 return nativePdf(bytes,format,format,execute,firstPage);
}
function nativePdf(bytes,format,ext,execute,firstPage){
 const render=()=>renderNativePdf(bytes,format,ext,execute,firstPage);
 const job=(officeJobs.get(format)||Promise.resolve()).then(render);
 const settled=job.catch(()=>{});
 officeJobs.set(format,settled);
 void settled.then(()=>{if(officeJobs.get(format)===settled)officeJobs.delete(format)});
 return job;
}
async function renderNativePdf(bytes,format,ext,execute,firstPage){
 return withTemp(async dir=>{
  const input=path.join(dir,'document.'+ext),output=path.join(dir,'preview.pdf');await fs.writeFile(input,bytes,{flag:'wx'});
  const exe=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
  try{await execute(exe,['-NoLogo','-NoProfile','-NonInteractive','-STA','-EncodedCommand',Buffer.from(ps,'utf16le').toString('base64')],{windowsHide:true,timeout:60000,maxBuffer:128*1024,env:{...process.env,DM_OFFICE_KIND:format,DM_OFFICE_INPUT:input,DM_OFFICE_OUTPUT:output,DM_OFFICE_FIRST_PAGE:firstPage?'1':'0'}})}
  catch(e){
   if(/OFFICE_BUSY/.test(e.message))throw Object.assign(Error('نمونهٔ جداگانهٔ Office برای ساخت تصویر آماده نشد. دوباره تلاش کنید.'),{code:'OFFICE_BUSY'});
   throw Error('تولید پیش‌نمایش توسط Office ناموفق بود. نصب، فعال بودن و دسترسی برنامه را بررسی کنید. ('+e.message.slice(0,160)+')');
  }
  const stat=await fs.stat(output);if(!stat.isFile()||stat.size>MAX)throw Error('حجم پیش‌نمایش بیش از حد مجاز است.');
  const pdf=await fs.readFile(output);await loadPdf(pdf);return pdf;
 });
}
async function convertOffice(bytes,kind,ext,{locate,execute}){
 const office=await locate(kind);
 const word=kind==='docx';
 const converter=path.join(path.dirname(office),word?'Wordconv.exe':'excelcnv.exe');
 const flags=word?['-oice','-nme']:['-nme','-oice'];
 const binaryDocument=ext==='dot'?legacyWordTemplateCopy(bytes):null;
 return withTemp(async dir=>{
  const input=path.join(dir,'template.'+(binaryDocument?'doc':ext)),converted=path.join(dir,'converted.'+kind);
  await fs.writeFile(input,binaryDocument||bytes,{flag:'wx'});
  try{
   await execute(converter,[...flags,input,converted],{windowsHide:true,timeout:30000,maxBuffer:64*1024});
   const stat=await fs.stat(converted);
   if(!stat.isFile()||!stat.size||stat.size>MAX)throw Error('Invalid converted package');
   const copy=await fs.readFile(converted);
   validateTemplate(copy,kind,kind);
   return copy;
  }catch{
   throw Error('نسخه نصب‌شده Office نتوانست برای '+ext.toUpperCase()+' تصویر صفحهٔ اول بسازد.');
  }
 });
}
async function officeTemplatePdf(bytes,kind,ext,{zip,platform=process.platform,locate=locateOffice,execute=run}={}){
 if(!['docx','xlsx'].includes(kind))throw Error('نوع قالب Office نامعتبر است.');
 if(platform!=='win32')throw Error('پیش‌نمایش واقعی Office به Word یا Excel نصب‌شده در ویندوز نیاز دارد.');
 const template=validateTemplate(bytes,kind,ext);
 if(passiveExtensions.has(ext)){
  checkPassiveOffice(bytes,ext);
  return nativePdf(bytes,kind,ext,execute,true);
 }
 const isPackage=packageExtensions.has(ext);
 let copy=isPackage?bytes:await convertOffice(bytes,kind,ext,{locate,execute});
 let requiresSnapshot=isPackage&&ext!==kind;
 if(requiresSnapshot&&!template.nativeOnly&&['dotx','xltx'].includes(ext)){
  copy=normalizeOfficeTemplate(bytes,kind,ext,zip);
  requiresSnapshot=false;
 }
 if(!requiresSnapshot){try{officeSafety(copy)}catch{requiresSnapshot=true}}
 if(requiresSnapshot)copy=previewCopy(copy,kind,zip);
 return officePdf(copy,kind,{platform,execute,firstPage:true});
}
function embeddedTemplateImage(bytes,ext){
 try{
  const openDocument=['odt','ott','ods','ots'].includes(ext);
  const entries=readOfficeZip(bytes,{opaque:true,openDocument});
  const part=entries.find(entry=>/^(?:docProps\/thumbnail|Thumbnails\/thumbnail)\.(?:png|jpe?g)$/i.test(entry.name));
  if(part)return {bytes:part.data,ext:part.name.toLowerCase().endsWith('.png')?'png':'jpeg'};
 }catch{}
 return null;
}
async function pageImage(bytes,index){
 const pdf=await loadPdf(bytes);if(!Number.isInteger(index)||index<0||index>=pdf.getPageCount())throw Error('صفحه نامعتبر.');
 return withTemp(async dir=>{
  const input=path.join(dir,'document.pdf'),output=path.join(dir,'page.png');await fs.writeFile(input,bytes,{flag:'wx'});
  const data=await rasterizePdf(input,output,index);
  return {dataUrl:'data:image/png;base64,'+data.toString('base64'),pages:pdf.getPageCount(),page:index};
 });
}
function pageBox(page){
 const m=page.getMediaBox(),c=page.getCropBox(),angle=((page.getRotation().angle%360)+360)%360;
 if(![0,90,180,270].includes(angle))throw Error('چرخش صفحه PDF نامعتبر است.');
 const x=Math.max(m.x,c.x),y=Math.max(m.y,c.y),w=Math.min(m.x+m.width,c.x+c.width)-x,h=Math.min(m.y+m.height,c.y+c.height)-y;
 if(![x,y,w,h].every(Number.isFinite)||w<72||h<72||w>3000||h>3000)throw Error('ابعاد صفحه خارج از محدوده تکمیل داخلی است.');
 return {x,y,w,h,angle,width:angle%180?h:w,height:angle%180?w:h};
}
function placement(box,r){
 // Convert bottom-left of visible (rotated crop) region to default PDF user space.
 // Rotation of the drawn text cancels the clockwise page rotation.
 const u=r.left,v=box.height-r.top-r.height;
 switch(box.angle){
  case 0:return {x:box.x+u,y:box.y+v,angle:0};
  case 90:return {x:box.x+box.w-v,y:box.y+u,angle:90};
  case 180:return {x:box.x+box.w-u,y:box.y+box.h-v,angle:180};
  case 270:return {x:box.x+v,y:box.y+box.h-u,angle:270};
 }
}
function regionBoxes(pdf,config){
 if(config.regions?.length){return config.regions.map(r=>{const page=pdf.getPages()[r.page];if(!page)throw Error('صفحه انتخاب‌شده در PDF وجود ندارد.');const box=pageBox(page),region={...r,left:r.x*box.width,top:r.y*box.height,width:r.w*box.width,height:r.h*box.height};return {...region,placement:placement(box,region)}})}
 const box=pageBox(pdf.getPages()[0]),{width,height}=box,m=config.margins;
 const w=width-72*(m.left+m.right),h=height-72*(m.top+m.bottom);
 if(w<36||h<24)throw Error('حاشیه‌ها برای ابعاد واقعی این صفحه بیش از حد بزرگ‌اند.');
 const region={field:'متن',page:0,left:m.left*72,top:m.top*72,width:w,height:h,fontSize:12};return [{...region,placement:placement(box,region)}];
}
function ensurePdfSafe(pdf){
 // The original is preserved, not re-created. Signed/encrypted or active files
 // cannot be treated as writable stationery without explicit native editing.
 const form=pdf.catalog.lookupMaybe(PDFName.of('AcroForm'),require('pdf-lib').PDFDict);
 if(form){if(form.has(PDFName.of('XFA'))||form.has(PDFName.of('SigFlags')))throw Error('PDF امضاشده یا فرم پویا را در برنامه اصلی ویرایش کنید.');let f;try{f=pdf.getForm().getFields()}catch{throw Error('ساختار فرم PDF برای تکمیل داخلی مناسب نیست.')}if(f.some(x=>x.constructor.name==='PDFSignature'))throw Error('PDF امضاشده را در برنامه اصلی ویرایش کنید.')}
 for(const key of ['OpenAction','AA','Perms'])if(pdf.catalog.get(PDFName.of(key)))throw Error('PDF دارای عمل خودکار است؛ در برنامه اصلی بررسی کنید.');
 const names=pdf.catalog.lookupMaybe(PDFName.of('Names'),require('pdf-lib').PDFDict);
 if(names?.has(PDFName.of('JavaScript'))||names?.has(PDFName.of('EmbeddedFiles')))throw Error('PDF دارای محتوای فعال یا پیوست جاسازی‌شده است.');
}
async function overlayPdf(source,config,values,renderRegion){
 const pdf=await loadPdf(source);ensurePdfSafe(pdf);
 const boxes=regionBoxes(pdf,config);if(String(values['متن']??'').trim()&&!boxes.some(r=>r.field==='متن'))throw Error('محل متن اصلی در قالب تعیین نشده است.');
 for(const r of boxes){
  const value=String(values[r.field]??'');if(!value.trim())continue;
  const overlay=await loadPdf(await renderRegion(r,value));if(overlay.getPageCount()!==1)throw Error('متن در محدوده '+r.field+' جا نمی‌شود.');
  const p=pdf.getPages()[r.page],emb=await pdf.embedPage(overlay.getPages()[0]);
  p.drawPage(emb,{x:r.placement.x,y:r.placement.y,rotate:require('pdf-lib').degrees(r.placement.angle),width:r.width,height:r.height});
 }
 const bytes=Buffer.from(await pdf.save({updateFieldAppearances:false}));if(bytes.length>MAX)throw Error('حجم PDF خروجی بیش از حد مجاز است.');return bytes;
}
module.exports={officeSafety,officePdf,officeTemplatePdf,embeddedTemplateImage,loadPdf,pageImage,overlayPdf,regionBoxes,pageBox,MAX_PAGES};
