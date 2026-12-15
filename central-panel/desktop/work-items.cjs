'use strict';
// Read existing working records; never manufacture drafts from navigation history.
const fs=require('node:fs/promises'),path=require('node:path');
async function listWork(root){
 async function read(relative,max=32*1024*1024,strict=false){
  try{const p=path.join(root,relative),stat=await fs.stat(p);if(!stat.isFile()||stat.size>max)throw Error('Invalid work file');return JSON.parse(await fs.readFile(p,'utf8'))}catch(e){if(strict&&e.code!=='ENOENT')return undefined;return null}
 }
 const result=[];
 const base='pilot-data/correspondence',drafts=await read(base+'/external-drafts/index.json'),archive=await read(base+'/archive.json',32*1024*1024,true);
 if(Array.isArray(drafts)&&(archive===null||Array.isArray(archive))){
  const issued=new Set((archive||[]).map(x=>x?.draftId));
  for(const d of drafts){if(!d||typeof d.id!=='string'||!/^[a-f0-9-]{36}$/.test(d.id)||issued.has(d.id))continue;
   result.push({id:'correspondence:'+d.id,module:'correspondence',entry:'drafts',title:String(d.baseName||d.doc?.fields?.subject||d.templateName||'پیش‌نویس مکاتبه').slice(0,200),kind:'پیش‌نویس Office',updatedAt:d.createdAt||null});
  }
 }
 if(archive===undefined||archive!==null&&!Array.isArray(archive))result.push({id:'correspondence:archive-error',module:'correspondence',entry:'drafts',title:'خواندن بایگانی مکاتبات ناموفق بود',kind:'نیاز به بررسی',updatedAt:null});
 const book=await read('rebar-grid-store/dm-grid-rebar-v1.json',128*1024*1024);
 const library=await read('rebar-grid-store/dm-takeoff-library-rebar-v1.json',256*1024*1024);
 if(book&&Array.isArray(book.sheets)&&book.sheets.some(s=>Array.isArray(s?.cells)&&s.cells.some(row=>Array.isArray(row)&&row.some(v=>v!==''&&v!=null))||Object.keys(s?.figures||{}).length)){
  const matching=Array.isArray(library)?library.filter(x=>x?.kind==='exact'&&x.id===book.recordId):[];
  const unchanged=matching.some(x=>JSON.stringify(x.workbook)===JSON.stringify(book));
  if(!unchanged)result.push({id:'rebar:current',module:'rebar',entry:'exact',title:String(book.title||book.project||'جدول متره دقیق فعال').slice(0,200),kind:'جدول کاری',updatedAt:null});
 }
 return result;
}
module.exports={listWork};
