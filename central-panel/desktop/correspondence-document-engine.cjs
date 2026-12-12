'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),{execFile}=require('node:child_process');
const {readOfficeZip}=require('./office-font.cjs');
const {PDFDocument,PDFName}=require('pdf-lib');
const {rasterizePdf}=require('./correspondence-templates.cjs');
const MAX=32*1024*1024,MAX_PAGES=200;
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
$proc=if($kind -eq 'docx'){'WINWORD'}else{'EXCEL'}
$sid=[Diagnostics.Process]::GetCurrentProcess().SessionId
if(@(Get-Process -Name $proc -ErrorAction SilentlyContinue | Where-Object {$_.SessionId -eq $sid}).Count -gt 0){throw 'OFFICE_BUSY: close the application before automatic preview'}
$a=$null;$d=$null;$owned=$false
try {
 if($kind -eq 'docx'){
  $a=New-Object -ComObject Word.Application
  if($a.Documents.Count -ne 0){throw 'OFFICE_BUSY: existing documents'}
  $owned=$true
  $a.AutomationSecurity=3;$a.DisplayAlerts=0;$a.Visible=$false
  $d=$a.Documents.Open($env:DM_OFFICE_INPUT,$false,$true,$false)
  $d.ExportAsFixedFormat($env:DM_OFFICE_OUTPUT,17,$false,0)
 }else{
  $a=New-Object -ComObject Excel.Application
  if($a.Workbooks.Count -ne 0){throw 'OFFICE_BUSY: existing workbooks'}
  $owned=$true
  $a.AutomationSecurity=3;$a.DisplayAlerts=$false;$a.EnableEvents=$false;$a.Visible=$false
  $d=$a.Workbooks.Open($env:DM_OFFICE_INPUT,0,$true)
  $d.ExportAsFixedFormat(0,$env:DM_OFFICE_OUTPUT,0,$true,$false)
 }
}finally{
 if($d){try{if($kind -eq 'docx'){$d.Close(0)}else{$d.Close($false)}}catch{};try{[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($d)}catch{}}
 if($a){if($owned){try{$a.Quit()}catch{}};try{[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($a)}catch{}}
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
async function officePdf(bytes,format,{platform=process.platform,execute=run}={}){
 if(!['docx','xlsx'].includes(format))throw Error('نوع سند نامعتبر.');
 if(platform!=='win32')throw Error('پیش‌نمایش واقعی Office به Word یا Excel نصب‌شده در ویندوز نیاز دارد.');
 officeSafety(bytes);
 return withTemp(async dir=>{
  const input=path.join(dir,'document.'+format),output=path.join(dir,'preview.pdf');await fs.writeFile(input,bytes,{flag:'wx'});
  const exe=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
  try{await execute(exe,['-NoLogo','-NoProfile','-NonInteractive','-STA','-EncodedCommand',Buffer.from(ps,'utf16le').toString('base64')],{windowsHide:true,timeout:60000,maxBuffer:128*1024,env:{...process.env,DM_OFFICE_KIND:format,DM_OFFICE_INPUT:input,DM_OFFICE_OUTPUT:output}})}
  catch(e){throw Error(/OFFICE_BUSY/.test(e.message)?'برای پیش‌نمایش واقعی، ابتدا برنامه Word یا Excel مربوطه را ببندید.':'تولید پیش‌نمایش توسط Office ناموفق بود. نصب، فعال بودن و دسترسی برنامه را بررسی کنید. ('+e.message.slice(0,160)+')')}
  const stat=await fs.stat(output);if(!stat.isFile()||stat.size>MAX)throw Error('حجم پیش‌نمایش بیش از حد مجاز است.');
  const pdf=await fs.readFile(output);await loadPdf(pdf);return pdf;
 });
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
module.exports={officeSafety,officePdf,loadPdf,pageImage,overlayPdf,regionBoxes,pageBox,MAX_PAGES};
