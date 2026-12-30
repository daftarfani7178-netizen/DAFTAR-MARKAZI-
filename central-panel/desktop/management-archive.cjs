'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const keys=['office-tasks-v1','project-weights-v1'];
const chunk=1024*1024;
function validate(key,value){
 if(key===keys[1]){
  if(!Array.isArray(value)||value.some(pair=>!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='string'||
   !Number.isSafeInteger(pair[1]?.version)||!(pair[1].values===null||Array.isArray(pair[1].values))))throw Error('INVALID_WEIGHTS');
  return;
 }
 if(key!==keys[0]||value?.schema!==1||!Array.isArray(value.tasks)||!Array.isArray(value.read)||
  !Array.isArray(value.inspections??[])||!Array.isArray(value.siteDocuments??[]))throw Error('INVALID_WORK');
}
function* files(value){
 if(!value)return;
 validate(keys[0],value);
 const seen=new Set();
 for(const records of [value.inspections||[],value.siteDocuments||[]])for(const r of records)for(const f of r.files||[]){
  if(typeof f.id!=='string'||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(f.id)||seen.has(f.id)||
     !/^[a-f0-9]{64}$/.test(f.hash)||!Number.isSafeInteger(f.size)||f.size<=0||f.size>128*chunk)throw Error('INVALID_EVIDENCE');
  seen.add(f.id);yield f;
 }
}
function folder(root){return path.join(root,'pilot-data','management','evidence')}
function* read(root,file){
 let dir=root;
 try{
  for(const part of ['pilot-data','management','evidence']){
   dir=path.join(dir,part);
   if(!fs.lstatSync(dir).isDirectory())throw Error('INVALID_EVIDENCE_DIRECTORY');
  }
  const src=path.join(dir,file.id),st=fs.lstatSync(src);
  if(!st.isFile()||st.size!==file.size)throw Error('DAMAGED_EVIDENCE');
  const fd=fs.openSync(src,'r'),buffer=Buffer.allocUnsafe(chunk);
  try{
   for(let left=file.size;left>0;){
    const n=fs.readSync(fd,buffer,0,Math.min(left,chunk),null);
    if(!n)throw Error('DAMAGED_EVIDENCE');
    yield buffer.subarray(0,n);left-=n;
   }
  }finally{fs.closeSync(fd)}
 }catch(e){if(e.code==='ENOENT')throw Error('MISSING_EVIDENCE');throw e}
}
function transfer(f,parts,put){
 const hash=createHash('sha256');
 let size=0,index=0;
 for(const bytes of parts){
  size+=bytes.length;
  if(!bytes.length||bytes.length>chunk||size>f.size)throw Error('DAMAGED_EVIDENCE');
  hash.update(bytes);put(bytes,index++);
 }
 if(size!==f.size||hash.digest('hex')!==f.hash)throw Error('DAMAGED_EVIDENCE');
}
function pack(db,root){
 const record=db.prepare('SELECT payload FROM snapshots WHERE source=?').get(keys[0]);
 db.exec('CREATE TABLE site_evidence(id TEXT, seq INTEGER, bytes BLOB NOT NULL, PRIMARY KEY(id,seq)) WITHOUT ROWID');
 const insert=db.prepare('INSERT INTO site_evidence VALUES(?,?,?)');
 for(const f of files(record&&JSON.parse(record.payload)))transfer(f,read(root,f), (bytes,i)=>insert.run(f.id,i,bytes));
}
function restore(db,root,current,value,archived){
 const rows=archived?db.prepare('SELECT seq,bytes FROM site_evidence WHERE id=? ORDER BY seq'):null;
 function* stored(f){
  let i=0;
  for(const row of rows.iterate(f.id)){
   if(row.seq!==i++)throw Error('DAMAGED_EVIDENCE');
   yield row.bytes;
  }
 }
 for(const f of files(value)){
  fs.mkdirSync(folder(root),{recursive:true,mode:0o700});
  const fd=fs.openSync(path.join(folder(root),f.id),'wx',0o600);
  try{
   transfer(f,archived?stored(f):read(current,f),bytes=>fs.writeFileSync(fd,bytes));
   fs.fsyncSync(fd);
  }finally{fs.closeSync(fd)}
 }
}
module.exports={keys,pack,restore,validate};
