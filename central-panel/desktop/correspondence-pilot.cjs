'use strict';
const {app,dialog,WebContentsView,session,nativeImage,shell}=require('electron');
const path=require('node:path'),fs=require('node:fs/promises'),crypto=require('node:crypto');
const {DEFAULT_SETTINGS,DEFAULT_NAME_PATTERNS,buildBaseName}=require('./correspondence-naming.cjs');
const {patchOfficeFont,currentFamily,styledHtml,documentFontCss}=require('./office-font.cjs');
const {MAX,extensions:kinds,kindOf,validateTemplate,rasterizePdf}=require('./correspondence-templates.cjs');
const design=require('./correspondence-template-design.cjs');
const categories=['shared','letter','minutes','tq'];
const categoryOf=t=>categories.includes(t?.category)?t.category:'shared';
const usable=(t,doc)=>categoryOf(t)==='shared'||categoryOf(t)===doc.kind;
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const error=message=>({ok:false,error:message});
const id=()=>crypto.randomUUID();
function docOk(doc){return doc&&['minutes','letter','tq'].includes(doc.kind)&&doc.fields&&typeof doc.fields==='object'&&Array.isArray(doc.blocks)&&Buffer.byteLength(JSON.stringify(doc),'utf8')<=MAX}
function correspondenceHandlers(win,root){
 const lib=name=>require(path.join(root,'lib',name));
 const base=path.join(app.getPath('userData'),'pilot-data','correspondence'),templates=path.join(base,'templates'),output=path.join(base,'exports');
 const settingsFile=path.join(base,'settings.json'),archiveFile=path.join(base,'archive.json'),tplFile=path.join(templates,'index.json'),draftRoot=path.join(base,'external-drafts'),draftIndex=path.join(draftRoot,'index.json');
 let chosenFolder=null,queue=Promise.resolve(),preparedWorkbook=null;
 async function read(file,fallback){try{const v=JSON.parse(await fs.readFile(file,'utf8'));return v??fallback}catch(e){if(e.code==='ENOENT')return fallback;throw e}}
 async function write(file,value){await fs.mkdir(path.dirname(file),{recursive:true});const tmp=file+'.'+id()+'.tmp';try{await fs.writeFile(tmp,JSON.stringify(value,null,2),'utf8');await fs.rename(tmp,file)}finally{await fs.rm(tmp,{force:true}).catch(()=>{})}}
 async function list(file){const v=await read(file,[]);if(!Array.isArray(v))throw Error('Invalid pilot data');return v}
 async function settings(){const v=await read(settingsFile,{});return {...DEFAULT_SETTINGS,...v,namePatterns:{...DEFAULT_NAME_PATTERNS,...v.namePatterns}}}
 async function folder(){await fs.mkdir(output,{recursive:true});return chosenFolder||output}
 async function saveSettings(patch={}){
  const next=await settings();for(const k of ['org','orgSub','sender','senderTitle'])if(typeof patch[k]==='string')next[k]=patch[k].slice(0,1000);
  if(typeof patch.askEveryTime==='boolean')next.askEveryTime=patch.askEveryTime;
  for(const k of Object.keys(DEFAULT_NAME_PATTERNS))if(typeof patch.namePatterns?.[k]==='string')next.namePatterns[k]=patch.namePatterns[k].slice(0,1000);
  // Only folders explicitly granted by the native picker in this session may be used.
  next.outputDir=chosenFolder||'';await write(settingsFile,next);return next;
 }
 function tplPath(t){if(!/^[a-f0-9-]{36}$/.test(t.id)||!Object.values(kinds).flat().includes(t.ext))throw Error('Invalid template identity');return path.join(templates,t.id+'.'+t.ext)}
 async function findTemplate(key){return (await list(tplFile)).find(t=>t.id===key)}
 const capabilities={nativePdf:process.platform==='win32',fileDrop:true,maxBytes:MAX,templateDesign:true};
 const templateExtensions=kind=>kinds[kind].filter(ext=>ext!=='pdf'||capabilities.nativePdf);
 async function readLimited(file){const stat=await fs.stat(file);if(!stat.isFile()||!stat.size||stat.size>MAX)throw Error('حداکثر حجم قالب ۱۶ مگابایت است.');const bytes=await fs.readFile(file);if(!bytes.length||bytes.length>MAX)throw Error('حجم قالب نامعتبر است.');return bytes}
 const pngPath=t=>{tplPath(t);return path.join(templates,t.id+'.bg.png')};
 async function addTemplates(inputs,requestedKind,category='shared'){
  if(!categories.includes(category))return error('دسته کتابخانه معتبر نیست.');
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
    const details=validateTemplate(bytes,kind,ext,nativeImage);
    entry={id:id(),kind,category,name:path.basename(file,path.extname(file)),fileName:file,ext,size:bytes.length,createdAt:new Date().toISOString(),padTop:kind==='pdf'?1:.72,...details};
    await fs.writeFile(tplPath(entry),bytes,{flag:'wx'});
    if(ext==='pdf')await rasterizePdf(tplPath(entry),pngPath(entry));
    items.unshift(entry);added.push(entry);
   }catch(e){if(entry){await fs.rm(tplPath(entry),{force:true}).catch(()=>{});await fs.rm(pngPath(entry),{force:true}).catch(()=>{})}errors.push({file,error:String(e.message)})}
  }
  try{if(added.length)await write(tplFile,items)}catch(e){for(const entry of added){await fs.rm(tplPath(entry),{force:true}).catch(()=>{});await fs.rm(pngPath(entry),{force:true}).catch(()=>{})}throw e}
  return {ok:true,added,errors,list:items,capabilities};
 }
 async function pickTemplates({kind,category='shared'}={}){
  if(!has(kinds,kind))return error('نوع قالب معتبر نیست.');
  const res=await dialog.showOpenDialog(win,{title:'انتخاب فایل قالب',properties:['openFile','multiSelections'],filters:[{name:'قالب',extensions:templateExtensions(kind)}]});
  if(res.canceled||!res.filePaths.length)return {ok:false,canceled:true};
  if(res.filePaths.length>10)return error('در هر بار حداکثر ۱۰ فایل وارد کنید.');
  return addTemplates(res.filePaths.map(source=>({name:path.basename(source),read:()=>readLimited(source)})),kind,category);
 }
 async function addTemplateBytes({kind,files,category='shared'}={}){
  if(!Array.isArray(files)||!files.length||files.length>10||files.some(f=>!f||typeof f.name!=='string'||!(f.bytes instanceof Uint8Array)||!f.bytes.byteLength||f.bytes.byteLength>MAX)||files.reduce((a,f)=>a+f.bytes.byteLength,0)>32*1024*1024)return error('در هر بار حداکثر ۱۰ فایل، هر فایل ۱۶ مگابایت و مجموعاً ۳۲ مگابایت وارد کنید.');
  return addTemplates(files.map(f=>({name:f.name,read:async()=>Buffer.from(f.bytes)})),kind,category);
 }
 async function mutateTemplate(payload,action){const items=await list(tplFile),i=items.findIndex(t=>t.id===payload?.id);if(i<0)return {ok:false,list:items};const item=items[i];if(action==='remove'){items.splice(i,1);await write(tplFile,items);await fs.rm(tplPath(item),{force:true});if(item.ext==='pdf')await fs.rm(pngPath(item),{force:true});return {ok:true,list:items}}
 if(action==='category'){if(!categories.includes(payload.category))return error('دسته کتابخانه معتبر نیست.');item.category=payload.category}
 if(action==='rename')item.name=String(payload.name||'').trim().slice(0,80)||item.name;
 if(action==='pad'){const v=Number(payload.padTop);item.padTop=Number.isFinite(v)?Math.min(3,Math.max(.3,v)):1;if(item.design?.margins)item.design.margins.top=item.padTop}
 if(action==='design'){const config=design.settings(item.kind,payload.design,item.padTop||1);if(item.kind!=='pdf')design.applyMappings(await readLimited(tplPath(item)),item.kind,config,lib('zip').zip);item.design=config;if(config.margins)item.padTop=config.margins.top;}
 preparedWorkbook=null;await write(tplFile,items);return {ok:true,list:items}}
 async function background(t){if(!t)return null;if(t.kind!=='pdf')throw Error('نوع سربرگ PDF معتبر نیست.');let b,ext=t.ext;if(ext==='pdf'){const target=pngPath(t);try{b=await readLimited(target)}catch(e){if(e.code!=='ENOENT')throw e;validateTemplate(await readLimited(tplPath(t)),'pdf','pdf',nativeImage);b=await rasterizePdf(tplPath(t),target)}ext='png'}else b=await readLimited(tplPath(t));validateTemplate(b,'pdf',ext,nativeImage);return 'data:image/'+(ext==='png'?'png':'jpeg')+';base64,'+b.toString('base64')}
 function pdfMarkup(doc,preview,bg,t){const config=design.settings('pdf',t?.design||{},t?.padTop||1);const html=lib('pdf').buildHtml(doc,preview,bg?{bg,pad:config.margins.top}:{});return bg?html.replace('</head>',design.pdfCss(config.margins)+'</head>'):html}
 async function printPdf(doc,bg,t){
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
 async function mappedSource(t){const bytes=await readLimited(tplPath(t));validateTemplate(bytes,t.kind,t.ext,nativeImage);const mapped=design.applyMappings(bytes,t.kind,t.design||{},lib('zip').zip);const details=validateTemplate(mapped,t.kind,t.ext,nativeImage);if(t.kind==='xlsx'&&!details.hasTokens)throw Error('ابتدا محل حداقل یک فیلد را در تنظیم قالب Excel مشخص کنید.');return mapped}
 function officeFont(bytes,t,family,kind){return t?.design?.preserveFont===true?bytes:patchOfficeFont(bytes,family,kind)}
 async function buildWorkbook(doc,template,meta,family){
  const source=template?await mappedSource(template):null;const bytes=template?lib('template').applyXlsxTemplate(source,doc,meta):lib('xlsx').buildXlsx(doc);
  return officeFont(bytes,template,family,'xlsx');
 }
 async function previewWorkbook({doc,templateId}={}){
  if(!docOk(doc))throw Error('نامه برای پیش‌نمایش معتبر نیست.');
  const template=templateId?await findTemplate(templateId):null;
  if(templateId&&(template?.kind!=='xlsx'||!usable(template,doc)))throw Error('قالب Excel معتبر نیست.');
  const family=await currentFamily(),bytes=await buildWorkbook(doc,template,lib('compose').compose(doc),family);
  preparedWorkbook={key:JSON.stringify([doc,templateId||null,family]),bytes};
  return new Uint8Array(bytes);
 }
 async function exportRun(payload={}){
  const {doc,format,forceDialog,templateId}=payload;if(!docOk(doc)||!has(kinds,format))return error('bad-request');
  const s=await settings(),meta=lib('compose').compose(doc),name=buildBaseName(doc,meta,s.namePatterns),t=templateId?await findTemplate(templateId):null;
  if(templateId&&(!t||t.kind!==format||!usable(t,doc)))return error('قالب معتبر نیست');
  // Validate and render the selected template before presenting a save dialog.
  let templateSource,bg;if(t){if(format==='pdf')bg=await background(t);else templateSource=await mappedSource(t)}
  let target=path.join(await folder(),(payload.trial===true?'TEST - ': '')+name+'.'+format);
  if(payload.trial===true||forceDialog||s.askEveryTime!==false||chosenFolder){
   const res=await dialog.showSaveDialog(win,{title:'ذخیره خروجی',defaultPath:target,filters:[{name:format.toUpperCase(),extensions:[format]}]});if(res.canceled||!res.filePath)return {ok:false,canceled:true};target=res.filePath;if(!path.extname(target))target+='.'+format;
  }else{let n=1;while(await fs.stat(target).then(()=>true).catch(e=>{if(e.code==='ENOENT')return false;throw e})){n++;target=path.join(output,name+' ('+n+').'+format)}}
  if(path.extname(target).toLowerCase()!=='.'+format)return error('پسوند فایل نامعتبر است.');
  let buf;
  if(format==='docx')buf=officeFont(t?lib('template').applyDocxTemplate(templateSource,doc,meta):lib('docx').buildDocx(doc),t,await currentFamily(),'docx');
  else if(format==='xlsx'){
   const prepared=preparedWorkbook;preparedWorkbook=null;
   const family=await currentFamily();buf=prepared?.key===JSON.stringify([doc,templateId||null,family])?prepared.bytes:await buildWorkbook(doc,t,meta,family);
  }
  else buf=await printPdf(doc,bg,t);
  await fs.writeFile(target,buf);
  if(payload.trial===true)return {ok:true,path:target,trial:true};
  const stat=await fs.stat(target),entry={id:id(),kind:doc.kind,subKind:doc.subKind||null,kindLabel:meta.kindLabel,title:meta.title||'بدون عنوان',subtitle:meta.subtitle||'',number:doc.fields.number||'',date:doc.fields.date||'',format,path:target,fileName:path.basename(target),size:stat.size,createdAt:new Date().toISOString(),templateId:t?.id||null,templateName:t?.name||null,doc};
  const items=await list(archiveFile);items.unshift(entry);await write(archiveFile,items);return {ok:true,path:target,entry,list:items};
 }
 // External editing is a copy-based session, not Office automation. The final
 // saved bytes are the editor's output; never regenerate them on return.
 const draftPath=d=>{if(!/^[a-f0-9-]{36}$/.test(d.id)||!has(kinds,d.format))throw Error('پیش‌نویس نامعتبر');return path.join(draftRoot,d.id+'.'+d.format)};
 const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
 async function readDraft(d){
  const file=draftPath(d),stat=await fs.lstat(file);if(!stat.isFile()||stat.isSymbolicLink())throw Error('فایل پیش‌نویس معتبر نیست.');
  const real=await fs.realpath(file);if(path.dirname(real)!==await fs.realpath(draftRoot))throw Error('مسیر پیش‌نویس نامعتبر است.');
  const bytes=await readLimited(real);validateTemplate(bytes,d.format,d.format,nativeImage);return bytes;
 }
 async function openDraft(d){await readDraft(d);const result=await shell.openPath(draftPath(d));return result?error(result):{ok:true,draft:d}}
 async function startDraft({doc,format,templateId,original=false}={}){
  if(!docOk(doc)||!has(kinds,format))return error('سند نامعتبر');
  const t=templateId?await findTemplate(templateId):null;if(templateId&&(t?.kind!==format||!usable(t,doc)))return error('قالب نامعتبر یا متعلق به بخش دیگری است.');
  const drafts=await list(draftIndex);if(drafts.length>=20)return error('حداکثر ۲۰ پیش‌نویس خارجی؛ ابتدا یکی را نهایی کنید.');
  const meta=lib('compose').compose(doc),family=await currentFamily();let bytes;
  if(original){if(!t||t.ext!==format)return error('قالب اصلی این نوع فایل در دسترس نیست.');bytes=await readLimited(tplPath(t));}
  else if(format==='docx'){const source=t?await mappedSource(t):null;bytes=officeFont(source?lib('template').applyDocxTemplate(source,doc,meta):lib('docx').buildDocx(doc),t,family,'docx')}
  else if(format==='xlsx')bytes=await buildWorkbook(doc,t,meta,family);
  else bytes=await printPdf(doc,await background(t),t);
  validateTemplate(bytes,format,format,nativeImage);
  const d={id:id(),format,doc,templateId:t?.id||null,templateName:t?.name||null,initialHash:digest(bytes),createdAt:new Date().toISOString(),original:original===true};
  await fs.mkdir(draftRoot,{recursive:true});await fs.writeFile(draftPath(d),bytes,{flag:'wx'});
  try{await write(draftIndex,[d,...drafts])}catch(e){await fs.rm(draftPath(d),{force:true});throw e}
  const opened=await openDraft(d);return {...opened,draft:d};
 }
 async function finishDraft({id:key,allowUnchanged=false}={}){
  const drafts=await list(draftIndex),d=drafts.find(x=>x.id===key);if(!d)return error('پیش‌نویس یافت نشد.');
  const bytes=await readDraft(d),hash=digest(bytes);
  if(hash===d.initialHash&&!allowUnchanged)return {ok:false,unchanged:true};
  const doc=d.doc,meta=lib('compose').compose(doc),prefs=await settings(),name=buildBaseName(doc,meta,prefs.namePatterns);
  const save=await dialog.showSaveDialog(win,{title:'ثبت نهایی نسخه ویرایش‌شده',defaultPath:path.join(await folder(),name+'.'+d.format),filters:[{name:d.format.toUpperCase(),extensions:[d.format]}]});
  if(save.canceled||!save.filePath)return {ok:false,canceled:true};
  let target=save.filePath;if(!path.extname(target))target+='.'+d.format;
  if(path.extname(target).toLowerCase()!=='.'+d.format)return error('پسوند فایل نامعتبر است.');
  const actual=path.resolve(target),root=await fs.realpath(draftRoot),rel=path.relative(root,actual);
  if(rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel)))return error('خروجی را خارج از پوشه پیش‌نویس ذخیره کنید.');
  const existing=await fs.lstat(actual).catch(e=>{if(e.code==='ENOENT')return null;throw e});if(existing?.isSymbolicLink()||existing&&!existing.isFile())return error('مسیر خروجی معتبر نیست.');
  if(digest(await readDraft(d))!==hash)return error('فایل در حال تغییر است؛ ذخیره و بسته شدن برنامه اصلی را کنترل کنید و دوباره ثبت کنید.');
  const items=await list(archiveFile),entry={id:id(),kind:doc.kind,subKind:doc.subKind||null,kindLabel:meta.kindLabel,title:meta.title||'بدون عنوان',subtitle:meta.subtitle||'',number:doc.fields.number||'',date:doc.fields.date||'',format:d.format,path:actual,fileName:path.basename(actual),size:bytes.length,createdAt:new Date().toISOString(),templateId:d.templateId,templateName:d.templateName,doc,externalEdited:true,draftId:d.id};
  if(items.some(x=>x.draftId===d.id))return error('این پیش‌نویس قبلاً ثبت شده است.');
  await fs.writeFile(actual,bytes);await write(archiveFile,[entry,...items]);
  // If cleanup fails, the archived draftId prevents duplicate registration.
  await write(draftIndex,drafts.filter(x=>x.id!==d.id));await fs.rm(draftPath(d),{force:true}).catch(()=>{});
  return {ok:true,path:actual,entry,list:[entry,...items]};
 }
 async function archiveRemove({id:entryId,deleteFile}={}){
  const items=await list(archiveFile),index=items.findIndex(t=>t.id===entryId);if(index<0)return {ok:false,list:items};const item=items[index];
  if(deleteFile){const p=path.resolve(item.path||''),rel=path.relative(output,p);if(!rel||rel.startsWith('..')||path.isAbsolute(rel))return error('حذف فایل بیرون پوشه آزمایشی غیرفعال است.');
   const actual=await fs.realpath(p).catch(()=>null),actualOutput=await fs.realpath(output);if(actual&&path.dirname(actual)!==actualOutput)return error('مسیر فایل نامعتبر است.');
   await fs.rm(p,{force:true})}
  items.splice(index,1);await write(archiveFile,items);return {ok:true,list:items}
 }
 async function archiveAction(payload,mode){
  const items=await list(archiveFile),item=mode==='path'?items.find(t=>t.path===payload):items.find(t=>t.id===payload?.id);
  if(!item||!['docx','xlsx','pdf'].includes(item.format)||typeof item.path!=='string'||!path.isAbsolute(item.path)||path.extname(item.path).toLowerCase()!=='.'+item.format)return error('فایل در آرشیو معتبر نیست.');
  const stat=await fs.lstat(item.path).catch(()=>null);if(!stat?.isFile()||stat.isSymbolicLink())return error('missing');
  try{const actual=await fs.realpath(item.path);if(path.extname(actual).toLowerCase()!=='.'+item.format)return error('مسیر خروجی معتبر نیست.');if(mode==='reveal'){shell.showItemInFolder(actual);return {ok:true}}const result=await shell.openPath(actual);return result?error(result):{ok:true}}catch(e){return error(e.message)}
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
 const handlers=new Map([
 ['app:info',async()=>({version:'1.0.0',dataDir:base,defaultOutputDir:await folder()})],
 ['settings:get',settings],['settings:save',saveSettings],['archive:list',()=>list(archiveFile)],['archive:remove',archiveRemove],
 ['archive:clear',async p=>{if(p?.deleteFiles)return unavailable();await write(archiveFile,[]);return {ok:true,list:[]}}],
 ['archive:open',p=>archiveAction(p,'open')],['archive:reveal',p=>archiveAction(p,'reveal')],['shell:openPath',p=>archiveAction(p,'path')],
 ['dialog:pickFolder',async()=>{const r=await dialog.showOpenDialog(win,{title:'انتخاب پوشه ذخیره خروجی‌ها',properties:['openDirectory','createDirectory'],defaultPath:await folder()});if(r.canceled||!r.filePaths.length)return null;chosenFolder=r.filePaths[0];return chosenFolder}],
 ['preview:html',previewHtml],
 ['name:preview',async ({doc,patterns}={})=>{if(!docOk(doc))return error('bad-request');return {ok:true,name:buildBaseName(doc,lib('compose').compose(doc),patterns|| (await settings()).namePatterns)}}],
 ['tpl:inspect',async ({id:key}={})=>{const t=await findTemplate(key);if(!t)return error('قالب یافت نشد.');return {ok:true,template:t,fields:design.FIELDS,source:t.kind==='pdf'?{kind:'pdf',dataUrl:await background(t)}:design.inspect(await readLimited(tplPath(t)),t.kind)}}],
 ['tpl:setDesign',p=>mutateTemplate(p,'design')],['tpl:setCategory',p=>mutateTemplate(p,'category')],
 ['draft:list',async()=>{const items=await list(archiveFile);return (await list(draftIndex)).filter(d=>!items.some(e=>e.draftId===d.id)).map(({doc,...d})=>({...d,subject:doc.fields.subject||''}))}],
 ['draft:start',startDraft],['draft:open',async ({id:key}={})=>{const d=(await list(draftIndex)).find(x=>x.id===key);return d?openDraft(d):error('پیش‌نویس یافت نشد.') }],['draft:finish',finishDraft],
 ['draft:discard',async ({id:key}={})=>{const ds=await list(draftIndex),d=ds.find(x=>x.id===key);if(!d)return error('پیش‌نویس یافت نشد.');await fs.rm(draftPath(d),{force:true});await write(draftIndex,ds.filter(x=>x.id!==key));return {ok:true}}],

 ['tpl:trial',async ({id:key}={})=>{const t=await findTemplate(key);if(!t)return error('قالب یافت نشد.');const doc={kind:categoryOf(t)==='shared'?'letter':categoryOf(t),subKind:categoryOf(t)==='shared'||categoryOf(t)==='letter'?'internal':null,fields:{org:'شرکت نمونه',subject:'آزمایش قالب',number:'TEST-01',date:'۱۴۰۵/۰۹/۱۹',recipient:'گیرنده نمونه',sender:'امضا نمونه',project:'پروژه نمونه'},blocks:[{t:'p',runs:[{text:'این متن آزمایشی برای کنترل محل اطلاعات و چیدمان قالب است.'}]}]};return exportRun({doc,format:t.kind,templateId:t.id,forceDialog:true,trial:true})}],
 ['export:run',exportRun],['export:preview-workbook',previewWorkbook],['tpl:list',async()=>({list:await list(tplFile),limit:100,capabilities})],['tpl:pick',pickTemplates],['tpl:addBytes',addTemplateBytes],['tpl:addPaths',unavailable],['tpl:remove',p=>mutateTemplate(p,'remove')],['tpl:rename',p=>mutateTemplate(p,'rename')],['tpl:setPad',p=>mutateTemplate(p,'pad')],['tpl:open',unavailable],['tpl:thumb',async ({id:key}={})=>{try{const t=await findTemplate(key),dataUrl=t?.kind==='pdf'?await background(t):null;return dataUrl?{ok:true,dataUrl}:{ok:false}}catch(e){return error(e.message)}}]
 ]);
 // Serialize mutating operations; no parallel JSON writes or multiple PDF workers.
 return new Map([...handlers].map(([key,fn])=>[key,payload=>{const job=queue.then(()=>fn(payload));queue=job.catch(()=>{});return job}]));
}
module.exports={correspondenceHandlers,docOk};
