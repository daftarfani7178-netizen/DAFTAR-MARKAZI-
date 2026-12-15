'use strict';
// Local pilot archive only: no original shared-folder access or renderer paths.
const fs=require('node:fs/promises'),path=require('node:path'),{createHash,randomUUID}=require('node:crypto');
const {writeAtomic}=require('./atomic-output.cjs');
const MAX=20*1024*1024,MAX_FILES=100;
const types=['pdf','jpg','jpeg','png','webp','tif','tiff'];
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
function scopeKey(scope){
 if(!scope||!['contract','statement','inquiry'].includes(scope.entity)||typeof scope.id!=='string'||!scope.id.trim()||scope.id.length>128||/[\x00-\x1f]/.test(scope.id))throw Error('Invalid record');
 return createHash('sha256').update(JSON.stringify([scope.entity,scope.id])).digest('hex');
}
function fileName(name){
 if(typeof name!=='string'||!name.trim()||name.length>180||name!==path.win32.basename(name)||name!==path.posix.basename(name)||/[\x00-\x1f<>:"|?*]/.test(name)||/[. ]$/.test(name)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name))throw Error('Invalid file name');
 const ext=path.extname(name).slice(1).toLowerCase();if(!types.includes(ext))throw Error('Unsupported attachment');
 return ext;
}
function signature(bytes,ext){
 if(!Buffer.isBuffer(bytes)||bytes.length<8||bytes.length>MAX)return false;
 if(ext==='pdf')return bytes.subarray(0,5).toString()==='%PDF-';
 if(ext==='jpg'||ext==='jpeg')return bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(ext==='png')return bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(ext==='webp')return bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP';
 return bytes.subarray(0,4).equals(Buffer.from([73,73,42,0]))||bytes.subarray(0,4).equals(Buffer.from([77,77,0,42]));
}
async function boundedRead(file,max){
 const stat=await fs.lstat(file);
 if(!stat.isFile()||stat.size>max)throw Error('Invalid or oversized file');
 const fd=await fs.open(file,'r');try{
  const actual=await fd.stat();if(!actual.isFile()||actual.size>max)throw Error('File limit');
  const out=Buffer.alloc(actual.size+1);let offset=0;
  while(offset<out.length){const {bytesRead}=await fd.read(out,offset,out.length-offset,offset);if(!bytesRead)break;offset+=bytesRead;}
  if(offset!==actual.size)throw Error('File changed during read');
  return out.subarray(0,offset);
 }finally{await fd.close()}
}
function createContractFiles(root){
 const dir=scope=>path.join(root,scopeKey(scope));
 const locate=(scope,id)=>{if(typeof id!=='string'||!uuid.test(id))throw Error('Invalid attachment ID');return path.join(dir(scope),id)};
 async function metadata(folder,id){
  const info=await fs.lstat(folder);if(!info.isDirectory())throw Error('Invalid archive entry');
  const m=JSON.parse((await boundedRead(path.join(folder,'meta.json'),8192)).toString('utf8'));
  if(m.id!==id||fileName(m.name)!==m.ext||!Number.isSafeInteger(m.size)||m.size<8||m.size>MAX||typeof m.at!=='string')throw Error('Invalid attachment metadata');
  return {id,name:m.name,ext:m.ext,size:m.size,at:m.at};
 }
 async function list(scope){
  let names;try{names=await fs.readdir(dir(scope))}catch(e){if(e.code==='ENOENT')return [];throw e}
  const found=names.filter(n=>uuid.test(n));if(found.length>MAX_FILES)throw Error('Archive limit');
  return (await Promise.all(found.map(id=>metadata(locate(scope,id),id)))).sort((a,b)=>b.at.localeCompare(a.at)||a.id.localeCompare(b.id));
 }
 let queue=Promise.resolve();function serial(fn){const p=queue.then(fn,fn);queue=p.catch(()=>{});return p}
 function add(scope,source){return serial(async()=>{
  const parent=dir(scope),name=path.basename(source),ext=fileName(name);
  if((await list(scope)).length>=MAX_FILES)throw Error('Archive limit');
  const bytes=await boundedRead(source,MAX);if(!signature(bytes,ext))throw Error('Invalid file signature');
  const id=randomUUID(),m={id,name,ext,size:bytes.length,at:new Date().toISOString()};
  await fs.mkdir(parent,{recursive:true});
  const temp=path.join(parent,'.pending-'+id);await fs.mkdir(temp);
  try{
   await writeAtomic(path.join(temp,'document.'+ext),bytes);
   await writeAtomic(path.join(temp,'meta.json'),Buffer.from(JSON.stringify(m)));
   await fs.rename(temp,locate(scope,id));
  }finally{await fs.rm(temp,{recursive:true,force:true}).catch(()=>{})}
  return m;
 })}
 async function read(scope,id){
  const folder=locate(scope,id),m=await metadata(folder,id),bytes=await boundedRead(path.join(folder,'document.'+m.ext),MAX);
  if(bytes.length!==m.size||!signature(bytes,m.ext))throw Error('Invalid archived bytes');
  return {m,bytes};
 }
 // Explicit UI confirmation precedes this soft-delete. Keep local recovery copy.
 function remove(scope,id){return serial(async()=>{const folder=locate(scope,id);await metadata(folder,id);await fs.rename(folder,path.join(dir(scope),'.deleted-'+id));return true})}
 return {list,add,read,remove};
}
function contractFileHandler(win,root,overrides={}){
 const {dialog}=require('electron'),store=createContractFiles(root);
 const filters=[{name:'PDF / Image',extensions:types}];
 const pick=overrides.pick||(()=>dialog.showOpenDialog(win,{title:'افزودن مدارک قرارداد',properties:['openFile','multiSelections'],filters}));
 const save=overrides.save||((m)=>dialog.showSaveDialog(win,{title:'ذخیره نسخه‌ای از مدرک',defaultPath:m.name,filters:[{name:m.ext.toUpperCase(),extensions:[m.ext]}]}));
 return async p=>{
  scopeKey(p?.scope);
  if(p.op==='list')return {items:await store.list(p.scope)};
  if(p.op==='add'){
   const chosen=await pick();if(chosen.canceled)return {items:await store.list(p.scope),cancelled:true};
   if(!Array.isArray(chosen.filePaths)||chosen.filePaths.length>20)throw Error('حداکثر ۲۰ فایل در هر بار');
   const errors=[];let added=0;
   for(const source of chosen.filePaths)try{await store.add(p.scope,source);added++}catch(e){errors.push(path.basename(source)+': '+e.message)}
   return {items:await store.list(p.scope),added,errors};
  }
  if(p.op==='remove'){await store.remove(p.scope,p.id);return {items:await store.list(p.scope)}}
  if(p.op==='export'){const {m,bytes}=await store.read(p.scope,p.id),target=await save(m);if(target.canceled||!target.filePath)return {cancelled:true};
   if(path.extname(target.filePath).slice(1).toLowerCase()!==m.ext)throw Error('پسوند فایل باید حفظ شود');
   await writeAtomic(target.filePath,bytes);return {saved:true};
  }
  throw Error('Invalid attachment operation');
 };
}
module.exports={createContractFiles,contractFileHandler,scopeKey,fileName,signature};
