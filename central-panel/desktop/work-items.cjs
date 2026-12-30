'use strict';
// Read existing working records; never manufacture drafts from navigation history.
const fs=require('node:fs/promises'),path=require('node:path');
const files={drafts:'pilot-data/correspondence/external-drafts/index.json',archive:'pilot-data/correspondence/archive.json',book:'rebar-grid-store/dm-grid-rebar-v1.json',library:'rebar-grid-store/dm-takeoff-library-rebar-v1.json'};
const {createHash}=require('node:crypto');
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
function createWorkItems(root,{io=fs,dataRoot=root}={}){
 // Store only the small derived status, never an entire workbook or library.
 const cache=new Map();let pending;
 async function stamp(relative){
  try{const s=await io.stat(path.join(relative.startsWith('rebar-grid-store/')?dataRoot:root,relative),{bigint:true});return s.isFile()?[s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].join(':'):undefined}
  catch(e){return e.code==='ENOENT'?null:undefined}
 }
 async function readSummary(relative,max,key,derive){
  const before=await stamp(relative),slot=cache.get(relative);
  if(before===null){cache.delete(relative);return null}
  if(before!==undefined&&slot?.stamp===before&&slot.key===key)return slot.value;
  cache.delete(relative);
  try{
   if(before===undefined)throw Error('Invalid work file');
   const size=BigInt(before.split(':')[2]);if(size>BigInt(max))throw Error('Invalid work file');
   const value=derive(JSON.parse(await io.readFile(path.join(relative.startsWith('rebar-grid-store/')?dataRoot:root,relative),'utf8')));
   if(await stamp(relative)===before){cache.set(relative,{stamp:before,key,value});return value}
  }catch{}
  return undefined;
 }
 async function collect(){
  const [drafts,archive,book]=await Promise.all([
   readSummary(files.drafts,32*1024*1024,'drafts',rows=>Array.isArray(rows)?rows.filter(d=>d&&typeof d.id==='string'&&/^[a-f0-9-]{36}$/.test(d.id)).map(d=>({id:d.id,title:String(d.baseName||d.doc?.fields?.subject||d.templateName||'پیش‌نویس مکاتبه').slice(0,200),updatedAt:d.createdAt||null})):undefined),
   readSummary(files.archive,32*1024*1024,'archive',rows=>Array.isArray(rows)?new Set(rows.map(x=>x?.draftId).filter(x=>typeof x==='string')):undefined),
   readSummary(files.book,128*1024*1024,'book',b=>b&&Array.isArray(b.sheets)&&b.sheets.some(s=>Array.isArray(s?.cells)&&s.cells.some(row=>Array.isArray(row)&&row.some(v=>v!==''&&v!=null))||Object.keys(s?.figures||{}).length)?{id:typeof b.recordId==='string'?b.recordId:null,title:String(b.title||b.project||'جدول متره دقیق فعال').slice(0,200),hash:digest(b)}:null)
  ]);
  const result=[];
  if(Array.isArray(drafts)&&(archive===null||archive instanceof Set))for(const d of drafts)if(!archive?.has(d.id))result.push({id:'correspondence:'+d.id,module:'correspondence',entry:'drafts',title:d.title,kind:'پیش‌نویس Office',updatedAt:d.updatedAt});
  if(archive===undefined)result.push({id:'correspondence:archive-error',module:'correspondence',entry:'drafts',title:'خواندن بایگانی مکاتبات ناموفق بود',kind:'نیاز به بررسی',updatedAt:null});
  if(book){
   const hashes=book.id?await readSummary(files.library,256*1024*1024,book.id,rows=>Array.isArray(rows)?rows.filter(x=>x?.kind==='exact'&&x.id===book.id&&x.workbook!==undefined).map(x=>digest(x.workbook)):[]):null;
   if(!hashes?.includes(book.hash))result.push({id:'rebar:current',module:'rebar',entry:'exact',title:book.title,kind:'جدول کاری',updatedAt:null});
  }
  return result;
 }
 async function archiveRows(){
  const rows=await readSummary(files.archive,32*1024*1024,'search-archive',items=>items.map(x=>({
   type:'بایگانی مکاتبات',title:String(x.title||x.fileName||''),note:[x.number,x.subtitle,x.kindLabel].filter(Boolean).join(' · '),date:x.date
  })));
  if(rows===undefined)throw Error('Archive unavailable');
  return rows||[];
 }
 return {archiveRows,list(){if(!pending)pending=collect().finally(()=>{pending=null});return pending.then(items=>items.map(x=>({...x})))}};
}
// Stateless entry for one-off callers; the desktop host owns a reusable service.
async function listWork(root){return createWorkItems(root).list()}
module.exports={listWork,createWorkItems};

