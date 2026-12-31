'use strict';
const {app,dialog,WebContentsView,session,nativeImage,shell}=require('electron');
const path=require('node:path'),fs=require('node:fs/promises'),crypto=require('node:crypto');
const {DEFAULT_SETTINGS,DEFAULT_NAME_PATTERNS,buildBaseName,validSeparator}=require('./correspondence-naming.cjs');
const {patchOfficeFont,currentFamily,styledHtml,documentFontCss}=require('./office-font.cjs');
const {MAX,extensions:kinds,documentExtensions,nativeOnlyMessage,kindOf,validateTemplate,normalizeOfficeTemplate,rasterizePdf}=require('./correspondence-templates.cjs');
const design=require('./correspondence-template-design.cjs');
const {fillOfficeTemplate}=require('./correspondence-template-fill.cjs');
const documentEngine=require('./correspondence-document-engine.cjs');
const manager=require('./correspondence-manager.cjs');
const categories=['shared','letter','minutes','tq','checklist','permit'];
const categoryOf=t=>categories.includes(t?.category)?t.category:'shared';
const letterKinds=['contractor','employer','consultant','internal','external'];
const destinationOf=(category,subKind)=>category==='letter'&&letterKinds.includes(subKind)?subKind:null;
const validDestination=(category,subKind)=>subKind==null||subKind===''||destinationOf(category,subKind)!==null;
const usable=(t,doc)=>categoryOf(t)==='shared'||categoryOf(t)===doc.kind&&(!t.subKind||doc.kind==='letter'&&t.subKind===doc.subKind);
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const error=message=>({ok:false,error:message});
const id=()=>crypto.randomUUID();
function docOk(doc){return doc&&['minutes','letter','tq','checklist','permit'].includes(doc.kind)&&doc.fields&&typeof doc.fields==='object'&&Array.isArray(doc.blocks)&&Buffer.byteLength(JSON.stringify(doc),'utf8')<=MAX}
function correspondenceHandlers(win,root,{launch=manager.launchOffice,probe=manager.probe,watch=true}={}){
 const lib=name=>require(path.join(root,'lib',name));
 const base=path.join(app.getPath('userData'),'pilot-data','correspondence'),templates=path.join(base,'templates'),output=path.join(base,'exports');
 const settingsFile=path.join(base,'settings.json'),archiveFile=path.join(base,'archive.json'),tplFile=path.join(templates,'index.json'),draftRoot=path.join(base,'external-drafts'),draftIndex=path.join(draftRoot,'index.json');
 let chosenFolder=null,queue=Promise.resolve(),thumbnailQueue=Promise.resolve(),preparedWorkbook=null,preparedDocument=null;const observations=new Map();
 function enqueue(fn){const job=queue.then(fn);queue=job.catch(()=>{});return job}
 // Exclusive Office file probes must not contend with each other. A foreground
 // check waits only for the actual probe of that file, not for publication of
 // the polling result (which needs the document mutation queue).
 const probeJobs=new Map();
 function probeFile(file){const key=path.resolve(file).toLowerCase(),prior=probeJobs.get(key)||Promise.resolve();const job=prior.catch(()=>{}).then(()=>probe(file));probeJobs.set(key,job);const clear=()=>{if(probeJobs.get(key)===job)probeJobs.delete(key)};job.then(clear,clear);return job}

 async function read(file,fallback){try{const v=JSON.parse(await fs.readFile(file,'utf8'));return v??fallback}catch(e){if(e.code==='ENOENT')return fallback;throw e}}
 async function write(file,value){await fs.mkdir(path.dirname(file),{recursive:true});const tmp=file+'.'+id()+'.tmp';try{await fs.writeFile(tmp,JSON.stringify(value,null,2),'utf8');for(let attempt=0;;attempt++){try{await fs.rename(tmp,file);break}catch(e){if(attempt>=7||!['EPERM','EBUSY','EACCES'].includes(e.code))throw e;await new Promise(resolve=>setTimeout(resolve,25*(attempt+1)))}}}finally{await fs.rm(tmp,{force:true}).catch(()=>{})}}
 async function list(file){const v=await read(file,[]);if(!Array.isArray(v))throw Error('Invalid pilot data');return v}
 async function settings(){const v=await read(settingsFile,{});return {...DEFAULT_SETTINGS,...v,namePatterns:{...DEFAULT_NAME_PATTERNS,...v.namePatterns},nameSeparators:Object.fromEntries(Object.entries(v.nameSeparators||{}).filter(([k,v])=>has(DEFAULT_NAME_PATTERNS,k)&&validSeparator(v))) }}
 async function folder(){await fs.mkdir(output,{recursive:true});return chosenFolder||output}
 async function saveSettings(patch={}){
  const next=await settings();for(const k of ['org','orgSub','sender','senderTitle'])if(typeof patch[k]==='string')next[k]=patch[k].slice(0,1000);
  if(typeof patch.askEveryTime==='boolean')next.askEveryTime=patch.askEveryTime;
  for(const k of Object.keys(DEFAULT_NAME_PATTERNS))if(typeof patch.namePatterns?.[k]==='string')next.namePatterns[k]=patch.namePatterns[k].slice(0,1000);
  for(const k of Object.keys(DEFAULT_NAME_PATTERNS))if(has(patch.nameSeparators||{},k)){const sep=patch.nameSeparators[k];if(!validSeparator(sep))throw Error('جداکننده نام فایل معتبر نیست.');next.nameSeparators[k]=sep;}
  // Only folders explicitly granted by the native picker in this session may be used.
  next.outputDir=chosenFolder||'';await write(settingsFile,next);return next;
 }
 function tplPath(t){if(!/^[a-f0-9-]{36}$/.test(t.id)||!Object.values(kinds).flat().includes(t.ext))throw Error('Invalid template identity');return path.join(templates,t.id+'.'+t.ext)}
 async function findTemplate(key){return (await list(tplFile)).find(t=>t.id===key)}
 const capabilities={nativePdf:process.platform==='win32',nativeOffice:process.platform==='win32',fileDrop:true,maxBytes:MAX,templateDesign:true,extensions:kinds};
 const templateExtensions=kind=>kinds[kind].filter(ext=>ext!=='pdf'||capabilities.nativePdf);
 async function readLimited(file){const stat=await fs.stat(file);if(!stat.isFile()||!stat.size||stat.size>MAX)throw Error('حداکثر حجم قالب ۱۶ مگابایت است.');const bytes=await fs.readFile(file);if(!bytes.length||bytes.length>MAX)throw Error('حجم قالب نامعتبر است.');return bytes}
 const pngPath=t=>{tplPath(t);return path.join(templates,t.id+'.bg.png')};
 async function addTemplates(inputs,requestedKind,category='shared',subKind=null){
  if(!categories.includes(category)||!validDestination(category,subKind))return error('دسته یا مقصد کتابخانه معتبر نیست.');
  if(requestedKind!=null&&!has(kinds,requestedKind))return error('نوع قالب معتبر نیست.');
  const items=await list(tplFile),added=[],errors=[];let total=0;await fs.mkdir(templates,{recursive:true});
  for(const input of inputs){
   let entry;const file=String(input.name||'');
   try{
    if(!file||file.length>240||file.includes('/')||file.includes('\\')||/[\x00-\x1f]/.test(file)||file==='.'||file==='..')throw Error('نام قالب معتبر نیست.');
    const ext=path.extname(file).slice(1).toLowerCase(),kind=kindOf(ext);
    if(!kind||requestedKind&&requestedKind!==kind||!templateExtensions(kind).includes(ext))throw Error(ext==='pdf'?'در این سیستم، تصویر سربرگ PDF را وارد کنید.':'پسوند با نوع قالب انتخاب‌شده سازگار نیست.');
    if(items.filter(t=>t.kind===kind).length>=100)throw Error('limit');
    const bytes=await input.read();total+=bytes.length;if(total>32*1024*1024)throw Error('حجم مجموع فایل‌ها در هر بار ورود حداکثر ۳۲ مگابایت است.');
    const details=validateTemplate(bytes,kind,ext,nativeImage);if(['dotx','xltx'].includes(ext)&&!details.nativeOnly)normalizeOfficeTemplate(bytes,kind,ext,lib('zip').zip);
    entry={id:id(),kind,category,subKind:destinationOf(category,subKind),name:path.basename(file,path.extname(file)),fileName:file,ext,size:bytes.length,createdAt:new Date().toISOString(),padTop:kind==='pdf'?1:.72,...details};
    await fs.writeFile(tplPath(entry),bytes,{flag:'wx'});
    if(ext==='pdf')await rasterizePdf(tplPath(entry),pngPath(entry));
    items.unshift(entry);added.push(entry);
   }catch(e){if(entry){await fs.rm(tplPath(entry),{force:true}).catch(()=>{});await fs.rm(pngPath(entry),{force:true}).catch(()=>{})}errors.push({file,error:String(e.message)})}
  }
  try{if(added.length)await write(tplFile,items)}catch(e){for(const entry of added){await fs.rm(tplPath(entry),{force:true}).catch(()=>{});await fs.rm(pngPath(entry),{force:true}).catch(()=>{})}throw e}
  return {ok:true,added,errors,list:items,capabilities};
 }
 async function pickTemplates({kind,category='shared',subKind=null,officeOnly=false}={}){
  if(!has(kinds,kind))return error('نوع قالب معتبر نیست.');
  const res=await dialog.showOpenDialog(win,{title:'انتخاب فایل قالب',properties:['openFile','multiSelections'],filters:[{name:'قالب '+kind.toUpperCase(),extensions:templateExtensions(kind)},{name:'همه قالب‌های پشتیبانی‌شده',extensions:(officeOnly?manager.allowed:Object.keys(kinds)).flatMap(templateExtensions)}]});
  if(res.canceled||!res.filePaths.length)return {ok:false,canceled:true};
  if(res.filePaths.length>10)return error('در هر بار حداکثر ۱۰ فایل وارد کنید.');
  if(officeOnly&&res.filePaths.some(f=>!manager.allowed.includes(kindOf(path.extname(f).slice(1).toLowerCase()))))return error('فقط قالب Word و Excel مجاز است.');
  return addTemplates(res.filePaths.map(source=>({name:path.basename(source),read:()=>readLimited(source)})),null,category,subKind);
 }
 async function addTemplateBytes({kind,files,category='shared',subKind=null}={}){
  if(!Array.isArray(files)||!files.length||files.length>10||files.some(f=>!f||typeof f.name!=='string'||!(f.bytes instanceof Uint8Array)||!f.bytes.byteLength||f.bytes.byteLength>MAX)||files.reduce((a,f)=>a+f.bytes.byteLength,0)>32*1024*1024)return error('در هر بار حداکثر ۱۰ فایل، هر فایل ۱۶ مگابایت و مجموعاً ۳۲ مگابایت وارد کنید.');
  return addTemplates(files.map(f=>({name:f.name,read:async()=>Buffer.from(f.bytes)})),kind,category,subKind);
 }
 async function mutateTemplate(payload,action){const items=await list(tplFile),i=items.findIndex(t=>t.id===payload?.id);if(i<0)return {ok:false,list:items};const item=items[i];if(action==='remove'){items.splice(i,1);await write(tplFile,items);await fs.rm(tplPath(item),{force:true});if(item.ext==='pdf')await fs.rm(pngPath(item),{force:true});for(const f of await fs.readdir(templates))if(f.startsWith(item.id+'-')&&f.endsWith('.thumb.png'))await fs.rm(path.join(templates,f),{force:true}).catch(()=>{});return {ok:true,list:items}}
 if(action==='duplicate'){if(items.filter(t=>t.kind===item.kind).length>=100)return error('سقف قالب‌ها پر شده است.');const copy={...item,id:id(),name:(item.name+' - کپی').slice(0,80),createdAt:new Date().toISOString()};try{await fs.copyFile(tplPath(item),tplPath(copy),require('node:fs').constants.COPYFILE_EXCL);if(copy.ext==='pdf')await fs.copyFile(pngPath(item),pngPath(copy),require('node:fs').constants.COPYFILE_EXCL);items.unshift(copy);await write(tplFile,items);return {ok:true,list:items}}catch(e){await fs.rm(tplPath(copy),{force:true}).catch(()=>{});await fs.rm(pngPath(copy),{force:true}).catch(()=>{});throw e}}
 if(action==='category'){if(!categories.includes(payload.category)||!validDestination(payload.category,payload.subKind))return error('دسته یا مقصد کتابخانه معتبر نیست.');item.category=payload.category;item.subKind=destinationOf(item.category,payload.subKind)}
 if(action==='rename')item.name=String(payload.name||'').trim().slice(0,80)||item.name;
 if(action==='pad'){const v=Number(payload.padTop);item.padTop=Number.isFinite(v)?Math.min(3,Math.max(.3,v)):1;if(item.design?.margins)item.design.margins.top=item.padTop}
 if(action==='design'){if(item.nativeOnly)return error(nativeOnlyMessage);const config=design.settings(item.kind,payload.design,item.padTop||1);if(item.ext==='pdf')documentEngine.regionBoxes(await documentEngine.loadPdf(await readLimited(tplPath(item))),config);if(item.kind!=='pdf')design.applyMappings(await officeSource(item),item.kind,config,lib('zip').zip);item.design=config;if(config.margins)item.padTop=config.margins.top;}
 preparedWorkbook=null;preparedDocument=null;await write(tplFile,items);return {ok:true,list:items}}
 async function background(t){if(!t)return null;if(t.kind!=='pdf')throw Error('نوع سربرگ PDF معتبر نیست.');let b,ext=t.ext;if(ext==='pdf'){const target=pngPath(t);try{b=await readLimited(target)}catch(e){if(e.code!=='ENOENT')throw e;validateTemplate(await readLimited(tplPath(t)),'pdf','pdf',nativeImage);b=await rasterizePdf(tplPath(t),target)}ext='png'}else b=await readLimited(tplPath(t));validateTemplate(b,'pdf',ext,nativeImage);return 'data:image/'+(ext==='png'?'png':'jpeg')+';base64,'+b.toString('base64')}
 function pdfMarkup(doc,preview,bg,t){const config=design.settings('pdf',t?.design||{},t?.padTop||1);const html=lib('pdf').buildHtml(doc,preview,bg?{bg,pad:config.margins.top}:{});return bg?html.replace('</head>',design.pdfCss(config.margins)+'</head>'):html}
 async function printPdf(doc,bg,t){
  if(t?.ext==='pdf')return documentEngine.overlayPdf(await readLimited(tplPath(t)),design.settings('pdf',t.design||{},t.padTop||1),templateValues(doc,t,composeOffice(doc)),(box,text)=>renderPdfRegion(box,text,doc));
  const family=await currentFamily(),html=await styledHtml(pdfMarkup(doc,false,bg,t),family);
  // No second BrowserWindow: an unattached sandboxed view renders the original HTML.
  const ses=session.fromPartition('dm-pilot-pdf');
  ses.setPermissionRequestHandler((_w,_p,cb)=>cb(false));ses.setPermissionCheckHandler(()=>false);
  ses.webRequest.onBeforeRequest((d,cb)=>cb({cancel:!d.url.startsWith('data:')&&d.url!=='about:blank'}));
  const view=new WebContentsView({webPreferences:{session:ses,sandbox:true,contextIsolation:true,nodeIntegration:false,javascript:false,backgroundThrottling:false}});
  const wc=view.webContents;wc.setWindowOpenHandler(()=>({action:'deny'}));view.setBounds({x:0,y:0,width:900,height:1200});
  try{await wc.loadURL('data:text/html;base64,'+Buffer.from(html).toString('base64'));
   const fontCss=await documentFontCss(family);
   const footer='<style>'+fontCss+'</style><div style="width:100%;font-size:9pt;color:#808080;text-align:center;direction:rtl;">صفحه <span class="pageNumber"></span> از <span class="totalPages"></span></div>';
   return await wc.printToPDF({pageSize:'A4',printBackground:true,displayHeaderFooter:!bg,headerTemplate:'<div></div>',footerTemplate:footer,margins:bg?{top:0,bottom:0,left:0,right:0}:{top:.72,bottom:.78,left:.72,right:.72},preferCSSPageSize:false,generateDocumentOutline:false});
  }finally{if(!wc.isDestroyed())wc.close()}
 }
 function richPdfBody(blocks,safe){
  const runs=items=>(items||[]).map(r=>{let text=safe(r?.text||'');if(r?.b)text='<b>'+text+'</b>';if(r?.i)text='<i>'+text+'</i>';if(r?.u)text='<u>'+text+'</u>';if(r?.st)text='<s>'+text+'</s>';return text}).join('');
  return (blocks||[]).map(b=>{if(!b)return '';if(b.t==='p'||b.t==='h'){const tag=b.t==='h'?'h3':'p';const align=['left','right','center','justify'].includes(b.align)?b.align:'right';return '<'+tag+' style="text-align:'+align+'">'+runs(b.runs)+'</'+tag+'>'}if(b.t==='ol'||b.t==='ul')return '<'+b.t+'>'+(b.items||[]).map(i=>'<li>'+runs(i.runs)+'</li>').join('')+'</'+b.t+'>';if(b.t==='table')return '<table>'+(b.rows||[]).map(r=>'<tr>'+r.map(c=>'<td>'+safe(c?.text||'')+'</td>').join('')+'</tr>').join('')+'</table>';return ''}).join('');
 }
 async function renderPdfRegion(box,text,doc){
  const ses=session.fromPartition('dm-pilot-pdf-region');ses.setPermissionRequestHandler((_w,_p,cb)=>cb(false));ses.setPermissionCheckHandler(()=>false);ses.webRequest.onBeforeRequest((d,cb)=>cb({cancel:!d.url.startsWith('data:')&&d.url!=='about:blank'}));
  const view=new WebContentsView({webPreferences:{session:ses,sandbox:true,contextIsolation:true,nodeIntegration:false,javascript:false,backgroundThrottling:false}}),wc=view.webContents;wc.setWindowOpenHandler(()=>({action:'deny'}));
  const safe=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const family=await currentFamily(),font=await documentFontCss(family);
  const body=box.field==='متن'?richPdfBody(doc.blocks,safe):safe(text);
  const html='<!doctype html><html dir="rtl"><head><meta charset="utf-8"><style>'+font+'@page{size:'+box.width+'pt '+box.height+'pt;margin:0}html,body{margin:0;padding:0;background:transparent;color:#111;font-family:'+JSON.stringify(family)+',sans-serif;font-size:'+box.fontSize+'pt;line-height:1.35;overflow-wrap:anywhere}body{white-space:pre-wrap}*{box-sizing:border-box}p,h3{margin:0 0 4pt}table{border-collapse:collapse;width:100%}td,th{border:.5pt solid #777;padding:2pt;overflow-wrap:anywhere}ul,ol{margin:0;padding-inline-start:14pt}</style></head><body>'+body+'</body></html>';
  try{await wc.loadURL('data:text/html;base64,'+Buffer.from(html).toString('base64'));const bytes=await wc.printToPDF({pageSize:{width:box.width/72,height:box.height/72},preferCSSPageSize:true,printBackground:false,displayHeaderFooter:false,margins:{top:0,bottom:0,left:0,right:0}});return bytes}finally{if(!wc.isDestroyed())wc.close()}
 }
 async function officeSource(t){if(t.nativeOnly)throw Error(nativeOnlyMessage);return normalizeOfficeTemplate(await readLimited(tplPath(t)),t.kind,t.ext,lib('zip').zip)}
 async function mappedSource(t){const bytes=await officeSource(t);const mapped=design.applyMappings(bytes,t.kind,t.design||{},lib('zip').zip);validateTemplate(mapped,t.kind,t.kind,nativeImage);return mapped}
 function officeFont(bytes,t,family,kind){return t&&t.design?.preserveFont!==false?bytes:patchOfficeFont(bytes,family,kind)}
 async function buildWorkbook(doc,template,meta,family){
  return documentBytes(doc,'xlsx',template,family);
 }
 async function previewWorkbook({doc,templateId}={}){
  if(!docOk(doc))throw Error('نامه برای پیش‌نمایش معتبر نیست.');
  const template=templateId?await findTemplate(templateId):null;
  if(templateId&&(template?.kind!=='xlsx'||!usable(template,doc)))throw Error('قالب Excel معتبر نیست.');
  const family=await currentFamily(),bytes=await buildWorkbook(doc,template,composeOffice(doc),family);
  preparedWorkbook={key:JSON.stringify([doc,templateId||null,family]),bytes};
  return new Uint8Array(bytes);
 }
 function templateValues(doc,t,meta){const values=lib('tokens').buildTokens(doc,meta),custom=doc.fields?.customFields?.[t?.id];for(const name of t?.design?.customFields||[])if(typeof name==='string'&&!Object.hasOwn(values,name))Object.defineProperty(values,name,{value:typeof custom?.[name]==='string'?custom[name].slice(0,20000):'',enumerable:true});return values}
 function documentKey(doc,format,t,family){return JSON.stringify([doc,format,t?.id||null,t?.design||null,t?.padTop||null,family])}
 async function documentBytes(doc,format,t,family){
  const meta=composeOffice(doc);
  if(format==='pdf')return printPdf(doc,t?.ext==='pdf'?null:await background(t),t);
  const source=t?await mappedSource(t):null;
  const bytes=source?fillOfficeTemplate(source,format,doc,templateValues(doc,t,meta),lib('zip').zip):(format==='docx'?lib('docx').buildDocx(doc):lib('xlsx').buildXlsx(doc));
  return officeFont(bytes,t,family,format);
 }
 async function prepareDocument({doc,format,templateId,sourceOnly=false}={}){
  if(!docOk(doc)||!documentExtensions.includes(format))return error('سند معتبر نیست.');
  const t=templateId?await findTemplate(templateId):null;if(templateId&&(!t||t.kind!==format||!usable(t,doc)))return error('قالب معتبر نیست.');
  const family=await currentFamily(),key=documentKey(doc,format,t,family);
  if(!sourceOnly&&preparedDocument?.key===key)return {ok:true,id:preparedDocument.id,pages:preparedDocument.pages,sourceOnly:false};
  let bytes,pdf,original=sourceOnly===true;
  if(original){if(!t||t.kind!==format||format==='pdf'&&t.ext!=='pdf')return error('پیش‌نمایش اصل فایل برای این قالب موجود نیست.');bytes=format==='pdf'?await readLimited(tplPath(t)):await officeSource(t)}
  else bytes=await documentBytes(doc,format,t,family);
  pdf=format==='pdf'?bytes:await documentEngine.officePdf(bytes,format);
  const loaded=await documentEngine.loadPdf(pdf),count=loaded.getPageCount();
  preparedDocument={id:id(),key:original?null:key,bytes:original?null:bytes,pdf,pages:count,sourceOnly:original,doc,format,templateId:t?.id||null,cache:new Map()};
  return {ok:true,id:preparedDocument.id,pages:count,sourceOnly:original};
 }
 async function previewPage({id:key,page}={}){
  const p=preparedDocument;if(!p||p.id!==key)return error('پیش‌نمایش منقضی شده است.');
  if(!Number.isInteger(page)||page<0||page>=p.pages)return error('صفحه نامعتبر.');
  if(p.cache.has(page))return p.cache.get(page);
  const data=await documentEngine.pageImage(p.pdf,page);const result={ok:true,...data};if(p.cache.size>=3)p.cache.delete(p.cache.keys().next().value);p.cache.set(page,result);return result;
 }
 async function checkOutputTarget(target){
  const absolute=path.resolve(target),parent=await fs.realpath(path.dirname(absolute)),actual=path.join(parent,path.basename(absolute)),normalize=p=>process.platform==='win32'?path.win32.normalize(p.replace(/^\\\\\?\\UNC\\/i,'\\\\').replace(/^\\\\\?\\/,'')).toLowerCase():path.normalize(p);
  for(const managed of [templates,draftRoot]){const root=await fs.realpath(managed).catch(()=>path.resolve(managed)),rel=path.relative(normalize(root),normalize(actual));if(!rel||(!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep)))throw Error('مسیر فایل اصلی قالب یا پیش‌نویس قابل بازنویسی نیست.');}
  const existing=await fs.lstat(actual).catch(e=>{if(e.code==='ENOENT')return null;throw e});if(existing?.isSymbolicLink()||existing&&!existing.isFile())throw Error('مسیر خروجی معتبر نیست.');
  for(const old of await list(archiveFile)){if(typeof old.path!=='string')continue;const resolved=await fs.realpath(old.path).catch(()=>path.resolve(old.path));if(normalize(resolved)===normalize(await fs.realpath(actual).catch(()=>actual)))throw Error('این نام قبلاً در آرشیو ثبت شده است؛ برای حفظ نسخه پیشین نام دیگری انتخاب کنید.')}
  return actual;
 }
 async function openPreviewPdf({id:key}={}){
  const p=preparedDocument;if(!p||p.id!==key)return error('پیش‌نمایش منقضی شده است.');
  const dir=path.join(base,'preview-files');await fs.mkdir(dir,{recursive:true});const file=path.join(dir,p.id+'.pdf');await fs.writeFile(file,p.pdf);
  const entries=(await fs.readdir(dir,{withFileTypes:true})).filter(e=>e.isFile()&&/^[a-f0-9-]{36}\.pdf$/.test(e.name)&&e.name!==path.basename(file));
  for(const e of entries.slice(0,Math.max(0,entries.length-4)))await fs.rm(path.join(dir,e.name),{force:true}).catch(()=>{});
  const result=await shell.openPath(file);return result?error(result):{ok:true};
 }
 async function savePreviewPdf({id:key}={}){
  const p=preparedDocument;if(!p||p.id!==key||p.sourceOnly)return error('ابتدا پیش‌نمایش سند تکمیل‌شده را بسازید.');
  const prefs=await settings(),name=buildBaseName(p.doc,composeOffice(p.doc),prefs.namePatterns,prefs.nameSeparators);
  const res=await dialog.showSaveDialog(win,{title:'ذخیره PDF همان پیش‌نمایش',defaultPath:path.join(await folder(),name+'.pdf'),filters:[{name:'PDF',extensions:['pdf']}]});if(res.canceled||!res.filePath)return {ok:false,canceled:true};
  const target=path.extname(res.filePath)?res.filePath:res.filePath+'.pdf';if(path.extname(target).toLowerCase()!=='.pdf')return error('پسوند نامعتبر.');
  const actual=await checkOutputTarget(target);await fs.writeFile(actual,p.pdf);return {ok:true,path:actual};
 }
 async function exportRun(payload={}){
  const {doc,format,forceDialog,templateId}=payload;if(!docOk(doc)||!documentExtensions.includes(format))return error('bad-request');
  const s=await settings(),meta=composeOffice(doc),name=buildBaseName(doc,meta,s.namePatterns,s.nameSeparators),t=templateId?await findTemplate(templateId):null;
  if(templateId&&(!t||t.kind!==format||!usable(t,doc)))return error('قالب معتبر نیست');
  const family=await currentFamily(),key=documentKey(doc,format,t,family);
  // The exact bytes inspected by the preview are used for saving when the document is unchanged.
  const cached=preparedDocument?.key===key?preparedDocument.bytes:null;
  const workbook=preparedWorkbook;preparedWorkbook=null;
  const buf=cached||(format==='xlsx'&&workbook?.key===JSON.stringify([doc,templateId||null,family])?workbook.bytes:await documentBytes(doc,format,t,family));
  let target=path.join(await folder(),(payload.trial===true?'TEST - ': '')+name+'.'+format);
  if(payload.trial===true||forceDialog||s.askEveryTime!==false||chosenFolder){
   const res=await dialog.showSaveDialog(win,{title:'ذخیره خروجی',defaultPath:target,filters:[{name:format.toUpperCase(),extensions:[format]}]});if(res.canceled||!res.filePath)return {ok:false,canceled:true};target=res.filePath;if(!path.extname(target))target+='.'+format;
  }else{let n=1;while(await fs.stat(target).then(()=>true).catch(e=>{if(e.code==='ENOENT')return false;throw e})){n++;target=path.join(output,name+' ('+n+').'+format)}}
  if(path.extname(target).toLowerCase()!=='.'+format)return error('پسوند فایل نامعتبر است.');
  target=await checkOutputTarget(target);await fs.writeFile(target,buf);
  if(payload.trial===true)return {ok:true,path:target,trial:true};
  const stat=await fs.stat(target),entry={id:id(),kind:doc.kind,subKind:doc.subKind||null,kindLabel:meta.kindLabel,title:meta.title||'بدون عنوان',subtitle:meta.subtitle||'',number:doc.fields.number||'',date:doc.fields.date||'',format,path:target,fileName:path.basename(target),size:stat.size,createdAt:new Date().toISOString(),templateId:t?.id||null,templateName:t?.name||null,doc};
  const items=await list(archiveFile);items.unshift(entry);await write(archiveFile,items);return {ok:true,path:target,entry,list:items};
 }
 // External editing is a copy-based session, not Office automation. The final
 // saved bytes are the editor's output; never regenerate them on return.
 const draftExt=d=>d.ext||d.format;
 const draftPath=d=>{if(!/^[a-f0-9-]{36}$/.test(d.id)||!documentExtensions.includes(d.format)||kindOf(draftExt(d))!==d.format||d.format==='pdf'&&draftExt(d)!=='pdf')throw Error('پیش‌نویس نامعتبر');return d.managed?path.join(draftRoot,d.id,manager.cleanBase(d.baseName)+'.'+draftExt(d)):path.join(draftRoot,d.id+'.'+draftExt(d))};
 const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
 async function readDraft(d){
  const file=draftPath(d),stat=await fs.lstat(file);if(!stat.isFile()||stat.isSymbolicLink())throw Error('فایل پیش‌نویس معتبر نیست.');
  const real=await fs.realpath(file);const parent=await fs.realpath(draftRoot),expected=d.managed?path.join(parent,d.id):parent;if(path.dirname(real)!==expected)throw Error('مسیر پیش‌نویس نامعتبر است.');
  const bytes=await readLimited(real);validateTemplate(bytes,d.format,draftExt(d),nativeImage);return bytes;
 }
 async function openDraft(d){await readDraft(d);const file=draftPath(d);if(d.nativeOnly&&process.platform==='win32')await fs.writeFile(file+':Zone.Identifier','[ZoneTransfer]\r\nZoneId=3\r\n');const result=d.managed?await launch(file,d.format):await shell.openPath(file);return result?error(result):{ok:true,draft:d,path:file}}
 async function startDraft({doc,format,templateId,original=false}={}){
  if(!docOk(doc)||!documentExtensions.includes(format))return error('سند نامعتبر');
  const t=templateId?await findTemplate(templateId):null;if(templateId&&(t?.kind!==format||!usable(t,doc)))return error('قالب نامعتبر یا متعلق به بخش دیگری است.');
  const drafts=await list(draftIndex);if(drafts.length>=20)return error('حداکثر ۲۰ پیش‌نویس خارجی؛ ابتدا یکی را نهایی کنید.');
  const meta=composeOffice(doc),family=await currentFamily();let bytes,ext=format,nativeOnly=false;
  if(original){if(!t||t.kind!==format||format==='pdf'&&t.ext!=='pdf')return error('قالب اصلی این نوع فایل در دسترس نیست.');if(t.nativeOnly){bytes=await readLimited(tplPath(t));ext=t.ext;nativeOnly=true}else bytes=format==='pdf'?await readLimited(tplPath(t)):await officeSource(t);}
  else bytes=await documentBytes(doc,format,t,family);
  validateTemplate(bytes,format,ext,nativeImage);
  const d={id:id(),format,ext,nativeOnly,doc,templateId:t?.id||null,templateName:t?.name||null,initialHash:digest(bytes),createdAt:new Date().toISOString(),original:original===true};
  await fs.mkdir(draftRoot,{recursive:true});await fs.writeFile(draftPath(d),bytes,{flag:'wx'});
  try{await write(draftIndex,[d,...drafts])}catch(e){await fs.rm(draftPath(d),{force:true});throw e}
  const opened=await openDraft(d);return {...opened,draft:d};
 }
 // Manager path: metadata is exclusively for naming/indexing, never merged into source content.
 async function managerThumb({id:key}={}){
  const t=await findTemplate(key);if(!t||!manager.allowed.includes(t.kind))return error('قالب Office یافت نشد.');
  const bytes=await readLimited(tplPath(t));
  const hash=digest(bytes),cache=path.join(templates,t.id+'-'+hash+'.thumb.png');
  try{const saved=await readLimited(cache);validateTemplate(saved,'pdf','png',nativeImage);return {ok:true,dataUrl:'data:image/png;base64,'+saved.toString('base64'),cached:true}}catch(e){if(e.code!=='ENOENT')await fs.rm(cache,{force:true}).catch(()=>{})}
  try{
   let png;
   try{
    const pdf=await documentEngine.officeTemplatePdf(bytes,t.kind,t.ext,{zip:lib('zip').zip});
    const page=await documentEngine.pageImage(pdf,0);
    png=Buffer.from(page.dataUrl.split(',')[1],'base64');
   }catch(e){
    const embedded=documentEngine.embeddedTemplateImage(bytes,t.ext);
    if(!embedded)throw e;
    validateTemplate(embedded.bytes,'pdf',embedded.ext,nativeImage);
    png=nativeImage.createFromBuffer(embedded.bytes).toPNG();
   }
   validateTemplate(png,'pdf','png',nativeImage);
   return await enqueue(async()=>{
    if(!await findTemplate(key))return error('قالب Office یافت نشد.');
    await fs.writeFile(cache,png,{flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e});
    return {ok:true,dataUrl:'data:image/png;base64,'+png.toString('base64'),cached:false};
   });
  }catch(e){return {...error(e.message),retryable:e.code==='OFFICE_BUSY'}}
 }
 function composeOffice(doc){
  if(!['checklist','permit'].includes(doc.kind))return lib('compose').compose(doc);
  const kindLabel=doc.kind==='permit'?'پرمیت':'چک‌لیست';
  return {kindLabel,fileLabel:kindLabel,title:doc.fields.subject||kindLabel,subtitle:[doc.fields.project,doc.fields.discipline,doc.fields.place].filter(Boolean).join(' · ')};
 }
 async function managerStart({templateId,doc}={}){
  if(!docOk(doc)||!String(doc.fields.subject||'').trim())return error('موضوع مکاتبه را برای نام‌گذاری و دسته‌بندی وارد کنید.');
  const t=await findTemplate(templateId);if(!t||!manager.allowed.includes(t.kind)||!usable(t,doc))return error('قالب Office معتبر نیست.');
  const ds=await activeDrafts();if(ds.length>=20)return error('ابتدا یکی از پیش‌نویس‌ها را نهایی کنید.');
  if(t.nativeOnly&&['dot','dotm','xlt','xltm','ott','ots'].includes(t.ext))return error('برای صدور از این قالب قدیمی یا ماکرودار، ابتدا آن را در Office به‌صورت DOCX/XLSX بدون ماکرو ذخیره و وارد کنید.');
  const cleanDoc={kind:doc.kind,subKind:doc.subKind||null,fields:{...doc.fields},blocks:[]};
  const bytes=t.nativeOnly?await readLimited(tplPath(t)):await officeSource(t),ext=t.nativeOnly?t.ext:t.kind;
  const prefs=await settings(),meta=composeOffice(cleanDoc),baseName=manager.cleanBase(buildBaseName(cleanDoc,meta,prefs.namePatterns,prefs.nameSeparators));
  const d={id:id(),managed:true,format:t.kind,ext,nativeOnly:t.nativeOnly===true,baseName,doc:cleanDoc,templateId:t.id,templateName:t.name,initialHash:digest(bytes),createdAt:new Date().toISOString(),original:true};
  await fs.mkdir(path.dirname(draftPath(d)),{recursive:true});await fs.writeFile(draftPath(d),bytes,{flag:'wx'});
  try{await write(draftIndex,[d,...ds])}catch(e){await fs.rm(path.dirname(draftPath(d)),{recursive:true,force:true});throw e}
  let opened;try{opened=await openDraft(d)}catch(e){opened=error(e.message)}return {...opened,draft:d,path:draftPath(d),fileName:path.basename(draftPath(d))};
 }
 // An interruption after committing the archive but before updating the draft index
 // must not leave hidden drafts consuming the limit or trigger repeat issuance.
 // Only reconcile index metadata; never delete recovered working files.
 async function activeDrafts(){
  const ds=await list(draftIndex),archived=new Set((await list(archiveFile)).map(e=>e.draftId).filter(Boolean));
  const active=ds.filter(d=>!d.managed||!archived.has(d.id));
  if(active.length!==ds.length){await write(draftIndex,active);for(const d of ds)if(d.managed&&archived.has(d.id))observations.delete(d.id)}
  return active;
 }
 async function managerFinish(d,{hash,allowUnchanged=false,manual=false,metadata,externalFile}={}){
  if(!d.managed)return error('این پیش‌نویس به مسیر مدیریت جدید تعلق ندارد.');
  const items=await list(archiveFile),existing=items.find(e=>e.draftId===d.id);if(existing){await activeDrafts();return {ok:true,entry:existing,path:existing.path}}
  const file=externalFile||draftPath(d),observed=await probeFile(file);if(observed.state==='busy')return error('فایل هنوز در Word یا Excel باز است.');
  if(observed.state!=='free'&&!(manual&&process.platform!=='win32'))return error('بسته بودن فایل قابل تأیید نیست؛ Office را ببندید و دوباره تلاش کنید.');
  const bytes=externalFile?await readExternal(d,file):await readDraft(d),actualHash=digest(bytes);if(observed.hash&&observed.hash!==actualHash||hash&&hash!==actualHash)return error('فایل تغییر کرده است؛ دوباره بررسی کنید.');
  if(actualHash===d.initialHash&&!allowUnchanged)return {ok:false,unchanged:true};
  const doc={...d.doc,fields:{...d.doc.fields}};if(!metadata||typeof metadata!=='object'||Array.isArray(metadata))return error('مشخصات نهایی سند را تأیید کنید.');for(const k of ['subject','number','date','project','recipient']){if(typeof metadata[k]!=='string'||metadata[k].length>1000)return error('مشخصات نام‌گذاری نامعتبر است.');doc.fields[k]=metadata[k]}if(!doc.fields.subject.trim())return error('موضوع الزامی است.');const meta=composeOffice(doc),prefs=await settings(),name=manager.cleanBase(buildBaseName(doc,meta,prefs.namePatterns,prefs.nameSeparators)),ext=draftExt(d),dir=await folder();
  await checkOutputTarget(path.join(dir,'dm-output-check-'+id()+'.'+ext));
  const target=await manager.uniqueWrite(dir,name,ext,bytes);
  try{if(d.nativeOnly&&process.platform==='win32')await fs.writeFile(target+':Zone.Identifier','[ZoneTransfer]\r\nZoneId=3\r\n');const entry={id:id(),kind:doc.kind,subKind:doc.subKind,kindLabel:meta.kindLabel,title:doc.fields.subject,subtitle:meta.subtitle||'',number:doc.fields.number||'',date:doc.fields.date||'',format:d.format,ext,nativeOnly:d.nativeOnly===true,path:target,fileName:path.basename(target),size:bytes.length,createdAt:new Date().toISOString(),templateId:d.templateId,templateName:d.templateName,doc,externalEdited:true,managed:true,draftId:d.id};
   await write(archiveFile,[entry,...items]);await write(draftIndex,(await list(draftIndex)).filter(x=>x.id!==d.id));observations.delete(d.id);const finalProbe=externalFile?{state:'unknown'}:await probeFile(draftPath(d));if(!externalFile&&(finalProbe.state==='free'&&finalProbe.hash===actualHash||process.platform!=='win32'&&manual)){await fs.rm(draftPath(d),{force:true}).catch(()=>{});await fs.rmdir(path.dirname(draftPath(d))).catch(()=>{})}return {ok:true,entry,path:target};
  }catch(e){if(!(await list(archiveFile)).some(x=>x.draftId===d.id))await fs.rm(target,{force:true}).catch(()=>{});throw e}
 }
 let pollIndex=0;const reviews=new Map();
 async function readExternal(d,file){const stat=await fs.lstat(file);if(!stat.isFile()||stat.isSymbolicLink()||path.extname(file).toLowerCase()!=='.'+draftExt(d))throw Error('نوع فایل انتخاب‌شده با پیش‌نویس سازگار نیست.');const bytes=await readLimited(file);validateTemplate(bytes,d.format,draftExt(d),nativeImage);return bytes}
 async function reviewManaged(d,pickExternal){let file=draftPath(d),external=false;if(pickExternal){const r=await dialog.showOpenDialog(win,{title:'انتخاب نسخه ذخیره‌شده در Office',properties:['openFile'],filters:[{name:d.format.toUpperCase(),extensions:[draftExt(d)]}]});if(r.canceled||!r.filePaths.length)return {ok:false,cancelled:true};file=r.filePaths[0];external=path.resolve(file)!==path.resolve(draftPath(d))}const observation=await probeFile(file);if(observation.state==='busy'||process.platform==='win32'&&observation.state!=='free')return error('ابتدا فایل را در Office ببندید.');const bytes=external?await readExternal(d,file):await readDraft(d),hash=digest(bytes);if(observation.hash&&observation.hash!==hash)return error('فایل تغییر کرده؛ دوباره بررسی کنید.');let dataUrl=null;try{if(!d.nativeOnly){const pdf=await documentEngine.officePdf(bytes,d.format);dataUrl=(await documentEngine.pageImage(pdf,0)).dataUrl}}catch{}const token=id();reviews.set(d.id,{token,hash,file:external?file:null});return {ok:true,token,unchanged:hash===d.initialHash,dataUrl,fileName:path.basename(file)}}
 let pollJob=null;
 function managerPoll(){
  if(pollJob)return pollJob;
  // Serialize index reads/reconciliation and publication, but never keep the
  // mutation queue occupied while the external Office lock probe is pending.
  const job=(async()=>{
   const d=await enqueue(async()=>{const all=(await activeDrafts()).filter(d=>d.managed);return all.length?all[pollIndex++%all.length]:null});
   if(!d)return {ok:true,issued:[],status:[]};
   let observation,probeError;try{observation=await probeFile(draftPath(d))}catch(e){probeError=e.message}
   return enqueue(async()=>{
    const current=(await activeDrafts()).find(x=>x.id===d.id&&x.managed);
    if(stopped||!current||draftPath(current)!==draftPath(d)||current.initialHash!==d.initialHash)return {ok:true,issued:[],status:[]};
    if(probeError)return {ok:true,issued:[],status:[{id:d.id,state:'pending',error:probeError}]};
    const next=manager.nextObservation(observations.get(d.id),observation,d.initialHash);observations.set(d.id,next);
    return {ok:true,issued:[],status:[next.ready?{id:d.id,state:'ready',changed:true}:{id:d.id,state:observation.state,changed:observation.hash&&observation.hash!==d.initialHash}]};
   });
  })();
  pollJob=job;job.then(()=>{if(pollJob===job)pollJob=null},()=>{if(pollJob===job)pollJob=null});return job;
 }
 async function previewDraft({id:key}={}){
  const d=(await list(draftIndex)).find(x=>x.id===key);if(!d)return error('پیش‌نویس یافت نشد.');
  const bytes=await readDraft(d),hash=digest(bytes);if(d.nativeOnly)return {...error(nativeOnlyMessage),reviewHash:hash};let pdf;try{pdf=d.format==='pdf'?bytes:await documentEngine.officePdf(bytes,d.format)}catch(e){return {...error(e.message),reviewHash:hash}}
  const count=(await documentEngine.loadPdf(pdf)).getPageCount();
  if(digest(await readDraft(d))!==hash)return error('فایل هنگام تولید پیش‌نمایش تغییر کرد. ابتدا آن را ذخیره و ببندید.');
  preparedDocument={id:id(),key:null,bytes:null,pdf,pages:count,sourceOnly:true,doc:d.doc,format:d.format,templateId:d.templateId,cache:new Map(),draftId:d.id};
  return {ok:true,id:preparedDocument.id,pages:count,reviewHash:hash,unchanged:hash===d.initialHash,metadata:Object.fromEntries(['subject','number','date','project','recipient'].map(k=>[k,String(d.doc.fields[k]||'')]))};
 }
 async function finishDraft({id:key,allowUnchanged=false,reviewHash,metadata}={}){
  const drafts=await list(draftIndex),d=drafts.find(x=>x.id===key);if(!d)return error('پیش‌نویس یافت نشد.');
  if(d.managed)return error('برای این کپی کاری از ثبت نسخه ذخیره‌شده در مکاتبه‌گر استفاده کنید.');
  const bytes=await readDraft(d),hash=digest(bytes);
  if(reviewHash!==undefined&&reviewHash!==hash)return error('فایل پس از پیش‌نمایش تغییر کرده است؛ پیش‌نمایش را دوباره بررسی کنید.');
  if(hash===d.initialHash&&!allowUnchanged)return {ok:false,unchanged:true};
  const doc={...d.doc,fields:{...d.doc.fields}};if(metadata!==undefined){if(!metadata||typeof metadata!=='object'||Array.isArray(metadata))return error('مشخصات نام‌گذاری نامعتبر است.');for(const k of ['subject','number','date','project','recipient'])if(Object.hasOwn(metadata,k)){if(typeof metadata[k]!=='string'||metadata[k].length>1000)return error('مشخصات نام‌گذاری نامعتبر است.');doc.fields[k]=metadata[k]}}
  const meta=composeOffice(doc),prefs=await settings(),name=buildBaseName(doc,meta,prefs.namePatterns,prefs.nameSeparators);
  const save=await dialog.showSaveDialog(win,{title:'ثبت نهایی نسخه ویرایش‌شده',defaultPath:path.join(await folder(),name+'.'+draftExt(d)),filters:[{name:draftExt(d).toUpperCase(),extensions:[draftExt(d)]}]});
  if(save.canceled||!save.filePath)return {ok:false,canceled:true};
  let target=save.filePath;if(!path.extname(target))target+='.'+draftExt(d);
  if(path.extname(target).toLowerCase()!=='.'+draftExt(d))return error('پسوند فایل نامعتبر است.');
  const actual=await checkOutputTarget(target),root=await fs.realpath(draftRoot),rel=path.relative(root,actual);
  if(rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel)))return error('خروجی را خارج از پوشه پیش‌نویس ذخیره کنید.');
  const existing=await fs.lstat(actual).catch(e=>{if(e.code==='ENOENT')return null;throw e});if(existing?.isSymbolicLink()||existing&&!existing.isFile())return error('مسیر خروجی معتبر نیست.');
  if(digest(await readDraft(d))!==hash)return error('فایل در حال تغییر است؛ ذخیره و بسته شدن برنامه اصلی را کنترل کنید و دوباره ثبت کنید.');
  const items=await list(archiveFile),entry={id:id(),kind:doc.kind,subKind:doc.subKind||null,kindLabel:meta.kindLabel,title:meta.title||'بدون عنوان',subtitle:meta.subtitle||'',number:doc.fields.number||'',date:doc.fields.date||'',format:d.format,ext:draftExt(d),nativeOnly:d.nativeOnly===true,path:actual,fileName:path.basename(actual),size:bytes.length,createdAt:new Date().toISOString(),templateId:d.templateId,templateName:d.templateName,doc,externalEdited:true,draftId:d.id};
  if(items.some(x=>x.draftId===d.id))return error('این پیش‌نویس قبلاً ثبت شده است.');
  await fs.writeFile(actual,bytes);if(d.nativeOnly&&process.platform==='win32')await fs.writeFile(actual+':Zone.Identifier','[ZoneTransfer]\r\nZoneId=3\r\n');await write(archiveFile,[entry,...items]);
  // If cleanup fails, the archived draftId prevents duplicate registration.
  await write(draftIndex,drafts.filter(x=>x.id!==d.id));await fs.rm(draftPath(d),{force:true}).catch(()=>{});
  return {ok:true,path:actual,entry,list:[entry,...items]};
 }
 async function archiveRemove({id:entryId,deleteFile=false}={}){
  await activeDrafts(); // reconcile previously issued drafts before removing their archive entries
  const items=await list(archiveFile),index=items.findIndex(t=>t.id===entryId);if(index<0)return error('سابقه فایل یافت نشد.');const item=items[index];
  if(deleteFile===true){
   if(typeof item.path!=='string'||!path.isAbsolute(item.path))return error('مسیر فایل معتبر نیست.');
   const p=path.resolve(item.path),rel=path.relative(output,p);
   if(!rel||rel.startsWith('..')||path.isAbsolute(rel)||path.dirname(p)!==path.resolve(output))return error('حذف فیزیکی فقط در پوشه خروجی تحت مدیریت دفتر مرکزی مجاز است؛ برای مسیر دیگر فقط سابقه را حذف کنید.');
   if(items.some((x,i)=>i!==index&&typeof x.path==='string'&&path.resolve(x.path).toLowerCase()===p.toLowerCase()))return error('این فایل به سابقه دیگری نیز وابسته است.');
   try{
    const stat=await fs.lstat(p);if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1)return error('فایل مستقل و معتبر نیست.');
    const actual=await fs.realpath(p),actualOutput=await fs.realpath(output);if(path.dirname(actual)!==actualOutput||path.extname(actual).toLowerCase()!=='.'+(item.ext||item.format))return error('مسیر فایل نامعتبر است.');
    if(process.platform==='win32'&&manager.allowed.includes(item.format)){const state=await probeFile(p);if(state.state!=='free')return error('ابتدا فایل را در Office ببندید و دوباره تلاش کنید.');}
    await shell.trashItem(p);
   }catch(e){return error(e.code==='ENOENT'?'فایل پیدا نشد؛ فقط سابقه را حذف کنید.':'انتقال فایل به سطل بازیافت ناموفق بود: '+e.message)}
  }
  items.splice(index,1);await write(archiveFile,items);return {ok:true,list:items,deletedFile:deleteFile===true}
 }
 async function archiveAction(payload,mode){
  const items=await list(archiveFile),item=mode==='path'?items.find(t=>t.path===payload):items.find(t=>t.id===payload?.id);
  if(!item||!documentExtensions.includes(item.format)||kindOf(item.ext||item.format)!==item.format||typeof item.path!=='string'||!path.isAbsolute(item.path)||path.extname(item.path).toLowerCase()!=='.'+(item.ext||item.format))return error('فایل در آرشیو معتبر نیست.');
  const stat=await fs.lstat(item.path).catch(()=>null);if(!stat?.isFile()||stat.isSymbolicLink())return error('missing');
  try{const actual=await fs.realpath(item.path);if(path.extname(actual).toLowerCase()!=='.'+(item.ext||item.format))return error('مسیر خروجی معتبر نیست.');if(mode==='reveal'){shell.showItemInFolder(actual);return {ok:true}}const result=await shell.openPath(actual);return result?error(result):{ok:true}}catch(e){return error(e.message)}
 }
 async function previewHtml(doc){
  if(!docOk(doc))throw Error('سند برای پیش‌نمایش معتبر نیست.');
  const t=doc.previewTemplateId?await findTemplate(doc.previewTemplateId):null;
  if(doc.previewTemplateId&&(t?.kind!=='pdf'||!usable(t,doc)))throw Error('سربرگ PDF معتبر نیست.');
  const bg=await background(t),html=pdfMarkup(doc,true,bg,t);
  const styled=await styledHtml(html,await currentFamily());
  return bg?styled.replace('</head>','<style>@media screen{body{position:relative;padding:0!important}.tpl-bg{display:block!important;position:absolute;inset:0 auto auto 0}.tpl-content{position:relative}}</style></head>'):styled;
 }
 const unavailable=()=>error('این عملیات در پایلوت غیرفعال است؛ از نسخه اصلی استفاده کنید.');
 const notices=[];
 async function managerStatus(){const r=await managerPoll();r.issued=[...notices.splice(0),...r.issued];return r}
 const handlers=new Map([
 ['manager:thumb',managerThumb],['manager:start',managerStart],['manager:poll',managerStatus],['manager:finish',async ({id:key,allowUnchanged=false,review=false,pickExternal=false,token,metadata}={})=>{const d=(await list(draftIndex)).find(x=>x.id===key);if(!d?.managed)return error('پیش‌نویس یافت نشد.');if(review)return reviewManaged(d,pickExternal);const r=reviews.get(d.id);if(!r||r.token!==token)return error('ابتدا نسخه ذخیره‌شده و مشخصات را بررسی کنید.');const result=await managerFinish(d,{allowUnchanged,manual:true,hash:r.hash,metadata,externalFile:r.file});if(result.ok)reviews.delete(d.id);return result}],
 ['app:info',async()=>({version:'1.0.0',dataDir:base,defaultOutputDir:await folder()})],
 ['settings:get',settings],['settings:save',saveSettings],['archive:list',()=>list(archiveFile)],['archive:remove',archiveRemove],
 ['archive:clear',async p=>{if(p?.deleteFiles)return unavailable();await write(archiveFile,[]);return {ok:true,list:[]}}],
 ['archive:open',p=>archiveAction(p,'open')],['archive:reveal',p=>archiveAction(p,'reveal')],['shell:openPath',p=>archiveAction(p,'path')],
 ['dialog:pickFolder',async()=>{const r=await dialog.showOpenDialog(win,{title:'انتخاب پوشه ذخیره خروجی‌ها',properties:['openDirectory','createDirectory'],defaultPath:await folder()});if(r.canceled||!r.filePaths.length)return null;chosenFolder=r.filePaths[0];return chosenFolder}],
 ['preview:html',previewHtml],['preview:document',prepareDocument],['preview:page',previewPage],['preview:savePdf',savePreviewPdf],['preview:openPdf',openPreviewPdf],
 ['name:preview',async ({doc,patterns,separators}={})=>{if(!docOk(doc))return error('bad-request');const prefs=await settings();return {ok:true,name:buildBaseName(doc,composeOffice(doc),patterns||prefs.namePatterns,separators||prefs.nameSeparators)}}],
 ['tpl:inspect',async ({id:key}={})=>{const t=await findTemplate(key);if(!t)return error('قالب یافت نشد.');return {ok:true,template:t,fields:[...design.FIELDS,...(t.design?.customFields||[])],source:t.kind==='pdf'?{kind:'pdf',dataUrl:await background(t),pages:t.ext==='pdf'?(await documentEngine.loadPdf(await readLimited(tplPath(t)))).getPages().map(p=>({width:p.getWidth(),height:p.getHeight(),rotation:p.getRotation().angle})):null}:design.inspect(await officeSource(t),t.kind,t.design||{})}}],
 ['tpl:setDesign',p=>mutateTemplate(p,'design')],['tpl:page',async ({id:key,page}={})=>{const t=await findTemplate(key);if(!t||t.ext!=='pdf')return error('قالب PDF معتبر نیست.');return {ok:true,...await documentEngine.pageImage(await readLimited(tplPath(t)),page)}}],['tpl:setCategory',p=>mutateTemplate(p,'category')],['tpl:duplicate',p=>mutateTemplate(p,'duplicate')],
 ['draft:list',async()=>{
  const items=await list(archiveFile);
  return (await list(draftIndex)).filter(d=>!items.some(e=>e.draftId===d.id)).map(({doc,...d})=>({
   ...d,kind:doc.kind,subKind:doc.subKind||null,subject:doc.fields.subject||'',
   metadata:Object.fromEntries(['subject','number','date','project','recipient'].map(k=>[k,String(doc.fields[k]||'').slice(0,1000)]))
  }))
 }],
 ['draft:preview',previewDraft],['draft:start',startDraft],['draft:open',async ({id:key}={})=>{const d=(await list(draftIndex)).find(x=>x.id===key);return d?openDraft(d):error('پیش‌نویس یافت نشد.') }],['draft:finish',finishDraft],
 ['draft:discard',async ({id:key}={})=>{const ds=await list(draftIndex),d=ds.find(x=>x.id===key);if(!d)return error('پیش‌نویس یافت نشد.');if(d.managed){const observation=await probeFile(draftPath(d));if(observation.state!=='free'&&process.platform==='win32')return error('ابتدا فایل Office را ببندید.');await fs.rm(draftPath(d),{force:true});await fs.rmdir(path.dirname(draftPath(d))).catch(()=>{});observations.delete(d.id);reviews.delete(d.id)}else await fs.rm(draftPath(d),{force:true});await write(draftIndex,ds.filter(x=>x.id!==key));return {ok:true}}],

 ['tpl:trial',async ({id:key}={})=>{const t=await findTemplate(key);if(!t)return error('قالب یافت نشد.');const doc={kind:categoryOf(t)==='shared'?'letter':categoryOf(t),subKind:categoryOf(t)==='shared'||categoryOf(t)==='letter'?'internal':null,fields:{org:'شرکت نمونه',subject:'آزمایش قالب',number:'TEST-01',date:'۱۴۰۵/۰۹/۱۹',recipient:'گیرنده نمونه',sender:'امضا نمونه',project:'پروژه نمونه'},blocks:[{t:'p',runs:[{text:'این متن آزمایشی برای کنترل محل اطلاعات و چیدمان قالب است.'}]}]};return exportRun({doc,format:t.kind,templateId:t.id,forceDialog:true,trial:true})}],
 ['export:run',exportRun],['export:preview-workbook',previewWorkbook],['tpl:list',async()=>({list:await list(tplFile),limit:100,capabilities})],['tpl:pick',pickTemplates],['tpl:addBytes',addTemplateBytes],['tpl:addPaths',unavailable],['tpl:remove',p=>mutateTemplate(p,'remove')],['tpl:rename',p=>mutateTemplate(p,'rename')],['tpl:setPad',p=>mutateTemplate(p,'pad')],['tpl:open',unavailable],['tpl:thumb',async ({id:key}={})=>{try{const t=await findTemplate(key),dataUrl=t?.kind==='pdf'?await background(t):null;return dataUrl?{ok:true,dataUrl}:{ok:false}}catch(e){return error(e.message)}}]
 ]);
 // Slow previews must not hold up the library or mutate it after deletion.
 const wrapped=new Map([...handlers].map(([key,fn])=>[key,payload=>{
  if(key==='manager:poll')return fn(payload);
  if(key!=='manager:thumb')return enqueue(()=>fn(payload));
  const job=thumbnailQueue.then(()=>fn(payload));
  thumbnailQueue=job.catch(()=>{});
  return job;
 }]));
 let pending=false,stopped=false;const timer=watch&&process.platform==='win32'?setInterval(()=>{if(stopped||pending||win.isDestroyed())return;pending=true;const job=managerPoll().then(r=>{if(stopped)return;notices.push(...r.issued);if(notices.length>100)notices.splice(0,notices.length-100)});job.catch(()=>{}).finally(()=>{pending=false})},3000):null;timer?.unref();wrapped.dispose=()=>{stopped=true;if(timer)clearInterval(timer)};return wrapped;
}
module.exports={correspondenceHandlers,docOk};
