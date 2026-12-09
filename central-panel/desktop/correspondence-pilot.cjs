'use strict';
const {app,dialog,WebContentsView,session}=require('electron');
const path=require('node:path'),fs=require('node:fs/promises'),crypto=require('node:crypto');
const {DEFAULT_SETTINGS,DEFAULT_NAME_PATTERNS,buildBaseName}=require('./correspondence-naming.cjs');
const {patchOfficeFont,currentFamily,styledHtml,documentFontCss}=require('./office-font.cjs');
const MAX=16*1024*1024;
const kinds={docx:['docx'],xlsx:['xlsx'],pdf:['pdf','png','jpg','jpeg']};
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const error=message=>({ok:false,error:message});
const id=()=>crypto.randomUUID();
function docOk(doc){return doc&&['minutes','letter','tq'].includes(doc.kind)&&doc.fields&&typeof doc.fields==='object'&&Array.isArray(doc.blocks)&&Buffer.byteLength(JSON.stringify(doc),'utf8')<=MAX}
function correspondenceHandlers(win,root){
 const lib=name=>require(path.join(root,'lib',name));
 const base=path.join(app.getPath('userData'),'pilot-data','correspondence'),templates=path.join(base,'templates'),output=path.join(base,'exports');
 const settingsFile=path.join(base,'settings.json'),archiveFile=path.join(base,'archive.json'),tplFile=path.join(templates,'index.json');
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
 async function pickTemplates({kind}={}){
  if(!has(kinds,kind))return error('unsupported');
  const res=await dialog.showOpenDialog(win,{title:'انتخاب فایل قالب',properties:['openFile','multiSelections'],filters:[{name:'قالب',extensions:kinds[kind]}]});
  if(res.canceled||!res.filePaths.length)return {ok:false,canceled:true};
  const items=await list(tplFile),added=[],errors=[];await fs.mkdir(templates,{recursive:true});
  for(const source of res.filePaths){const file=path.basename(source),ext=path.extname(file).slice(1).toLowerCase();try{
   if(!kinds[kind].includes(ext))throw Error('unsupported');
   if(items.filter(t=>t.kind===kind).length>=100)throw Error('limit');
   const stat=await fs.stat(source);if(!stat.isFile()||!stat.size||stat.size>MAX)throw Error('size');
   const entry={id:id(),kind,name:path.basename(file,path.extname(file)),fileName:file,ext,size:stat.size,createdAt:new Date().toISOString(),padTop:kind==='pdf'?1:.72};
   await fs.copyFile(source,tplPath(entry));items.unshift(entry);added.push(entry);
  }catch(e){errors.push({file,error:String(e.message)})}}
  await write(tplFile,items);return {ok:true,added,errors,list:items};
 }
 async function mutateTemplate(payload,action){const items=await list(tplFile),i=items.findIndex(t=>t.id===payload?.id);if(i<0)return {ok:false,list:items};const item=items[i];if(action==='remove'){items.splice(i,1);await write(tplFile,items);await fs.rm(tplPath(item),{force:true});return {ok:true,list:items}}
 if(action==='rename')item.name=String(payload.name||'').trim().slice(0,80)||item.name;
 if(action==='pad'){const v=Number(payload.padTop);item.padTop=Number.isFinite(v)?Math.min(3,Math.max(.3,v)):1}
 await write(tplFile,items);return {ok:true,list:items}}
 async function background(t){if(!t||!['png','jpg','jpeg'].includes(t.ext))return null;const b=await fs.readFile(tplPath(t));return 'data:image/'+(t.ext==='png'?'png':'jpeg')+';base64,'+b.toString('base64')}
 async function printPdf(doc,bg,pad){
  const family=await currentFamily(),html=await styledHtml(lib('pdf').buildHtml(doc,false,bg?{bg,pad}:{}),family);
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
 async function buildWorkbook(doc,template,meta,family){
  const bytes=template?lib('template').applyXlsxTemplate(await fs.readFile(tplPath(template)),doc,meta):lib('xlsx').buildXlsx(doc);
  return patchOfficeFont(bytes,family,'xlsx');
 }
 async function previewWorkbook({doc,templateId}={}){
  if(!docOk(doc))throw Error('نامه برای پیش‌نمایش معتبر نیست.');
  const template=templateId?await findTemplate(templateId):null;
  if(templateId&&template?.kind!=='xlsx')throw Error('قالب Excel معتبر نیست.');
  const family=await currentFamily(),bytes=await buildWorkbook(doc,template,lib('compose').compose(doc),family);
  preparedWorkbook={key:JSON.stringify([doc,templateId||null,family]),bytes};
  return new Uint8Array(bytes);
 }
 async function exportRun(payload={}){
  const {doc,format,forceDialog,templateId}=payload;if(!docOk(doc)||!has(kinds,format))return error('bad-request');
  const s=await settings(),meta=lib('compose').compose(doc),name=buildBaseName(doc,meta,s.namePatterns),t=templateId?await findTemplate(templateId):null;
  if(templateId&&(!t||t.kind!==format))return error('قالب معتبر نیست');
  if(t?.ext==='pdf')return error('قالب PDF در پایلوت هنوز تأیید نشده است؛ از تصویر سربرگ یا نسخه اصلی استفاده کنید.');
  let target=path.join(await folder(),name+'.'+format);
  if(forceDialog||s.askEveryTime!==false||chosenFolder){
   const res=await dialog.showSaveDialog(win,{title:'ذخیره خروجی',defaultPath:target,filters:[{name:format.toUpperCase(),extensions:[format]}]});if(res.canceled||!res.filePath)return {ok:false,canceled:true};target=res.filePath;if(!path.extname(target))target+='.'+format;
  }else{let n=1;while(await fs.stat(target).then(()=>true).catch(e=>{if(e.code==='ENOENT')return false;throw e})){n++;target=path.join(output,name+' ('+n+').'+format)}}
  if(path.extname(target).toLowerCase()!=='.'+format)return error('پسوند فایل نامعتبر است.');
  let buf;
  if(format==='docx')buf=patchOfficeFont(t?lib('template').applyDocxTemplate(await fs.readFile(tplPath(t)),doc,meta):lib('docx').buildDocx(doc),await currentFamily(),'docx');
  else if(format==='xlsx'){
   const prepared=preparedWorkbook;preparedWorkbook=null;
   const family=await currentFamily();buf=prepared?.key===JSON.stringify([doc,templateId||null,family])?prepared.bytes:await buildWorkbook(doc,t,meta,family);
  }
  else buf=await printPdf(doc,await background(t),t?.padTop||1);
  await fs.writeFile(target,buf);
  const stat=await fs.stat(target),entry={id:id(),kind:doc.kind,subKind:doc.subKind||null,kindLabel:meta.kindLabel,title:meta.title||'بدون عنوان',subtitle:meta.subtitle||'',number:doc.fields.number||'',date:doc.fields.date||'',format,path:target,fileName:path.basename(target),size:stat.size,createdAt:new Date().toISOString(),templateId:t?.id||null,templateName:t?.name||null,doc};
  const items=await list(archiveFile);items.unshift(entry);await write(archiveFile,items);return {ok:true,path:target,entry,list:items};
 }
 async function archiveRemove({id:entryId,deleteFile}={}){
  const items=await list(archiveFile),index=items.findIndex(t=>t.id===entryId);if(index<0)return {ok:false,list:items};const item=items[index];
  if(deleteFile){const p=path.resolve(item.path||''),rel=path.relative(output,p);if(!rel||rel.startsWith('..')||path.isAbsolute(rel))return error('حذف فایل بیرون پوشه آزمایشی غیرفعال است.');
   const actual=await fs.realpath(p).catch(()=>null),actualOutput=await fs.realpath(output);if(actual&&path.dirname(actual)!==actualOutput)return error('مسیر فایل نامعتبر است.');
   await fs.rm(p,{force:true})}
  items.splice(index,1);await write(archiveFile,items);return {ok:true,list:items}
 }
 const unavailable=()=>error('این عملیات در پایلوت غیرفعال است؛ از نسخه اصلی استفاده کنید.');
 const handlers=new Map([
 ['app:info',async()=>({version:'1.0.0',dataDir:base,defaultOutputDir:await folder()})],
 ['settings:get',settings],['settings:save',saveSettings],['archive:list',()=>list(archiveFile)],['archive:remove',archiveRemove],
 ['archive:clear',async p=>{if(p?.deleteFiles)return unavailable();await write(archiveFile,[]);return {ok:true,list:[]}}],
 ['archive:open',unavailable],['archive:reveal',unavailable],['shell:openPath',unavailable],
 ['dialog:pickFolder',async()=>{const r=await dialog.showOpenDialog(win,{title:'انتخاب پوشه ذخیره خروجی‌ها',properties:['openDirectory','createDirectory'],defaultPath:await folder()});if(r.canceled||!r.filePaths.length)return null;chosenFolder=r.filePaths[0];return chosenFolder}],
 ['preview:html',async doc=>{if(!docOk(doc))throw Error('bad-request');return styledHtml(lib('pdf').buildHtml(doc,true),await currentFamily())}],
 ['name:preview',async ({doc,patterns}={})=>{if(!docOk(doc))return error('bad-request');return {ok:true,name:buildBaseName(doc,lib('compose').compose(doc),patterns|| (await settings()).namePatterns)}}],
 ['export:run',exportRun],['export:preview-workbook',previewWorkbook],['tpl:list',async()=>({list:await list(tplFile),limit:100})],['tpl:pick',pickTemplates],['tpl:addPaths',unavailable],['tpl:remove',p=>mutateTemplate(p,'remove')],['tpl:rename',p=>mutateTemplate(p,'rename')],['tpl:setPad',p=>mutateTemplate(p,'pad')],['tpl:open',unavailable],['tpl:thumb',async ({id:key}={})=>{const dataUrl=await background(await findTemplate(key));return dataUrl?{ok:true,dataUrl}:{ok:false}}]
 ]);
 // Serialize mutating operations; no parallel JSON writes or multiple PDF workers.
 return new Map([...handlers].map(([key,fn])=>[key,payload=>{const job=queue.then(()=>fn(payload));queue=job.catch(()=>{});return job}]));
}
module.exports={correspondenceHandlers,docOk};
