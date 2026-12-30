'use strict';
const fs=require('node:fs'),path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
const management=require('./management-archive.cjs');
const pointer='central-active.json';
const pattern=/^(\d{13})-(manual|auto|before)-([a-f0-9]{64})\.sqlite$/;
function activeRoot(home){
 const file=path.join(home,pointer);
 if(!fs.existsSync(file))return home;
 const name=JSON.parse(fs.readFileSync(file,'utf8'));
 if(!/^central-[a-f0-9-]{36}$/.test(name))throw Error('INVALID_PROFILE');
 const root=path.join(home,name);
 if(!fs.existsSync(path.join(root,'ready')))throw Error('INCOMPLETE_PROFILE');
 return root;
}
function checksum(file){
 const h=createHash('sha256'),buf=Buffer.alloc(1024*1024),fd=fs.openSync(file,'r');
 try{let n;while((n=fs.readSync(fd,buf,0,buf.length,null)))h.update(buf.subarray(0,n));return h.digest('hex')}
 finally{fs.closeSync(fd)}
}
// Store validated contract attachments inside the same checksummed SQLite file.
// Ignore pending writes and soft-deleted entries, never follow links.
function* documents(root){
 const base=path.join(root,'pilot-data','contracts','attachments');
 if(!fs.existsSync(base))return;
 for(const dir of [path.join(root,'pilot-data'),path.join(root,'pilot-data','contracts')])
  if(!fs.lstatSync(dir).isDirectory())throw Error('INVALID_ATTACHMENT_PARENT');
 if(!fs.lstatSync(base).isDirectory())throw Error('INVALID_ATTACHMENT_ROOT');
 for(const scope of fs.readdirSync(base)){
  if(!/^[0-9a-f]{64}$/.test(scope))continue;
  const group=path.join(base,scope);
  if(!fs.lstatSync(group).isDirectory())throw Error('INVALID_ATTACHMENT_GROUP');
  for(const id of fs.readdirSync(group)){
   if(id.startsWith('.'))continue;
   if(!/^[a-f0-9-]{36}$/.test(id))throw Error('INVALID_ATTACHMENT_ID');
   const dir=path.join(group,id);
   if(!fs.lstatSync(dir).isDirectory())throw Error('INVALID_ATTACHMENT_DIR');
   const read=(file,max)=>{
    const source=path.join(dir,file),stat=fs.lstatSync(source);
    if(!stat.isFile()||stat.size>max)throw Error('INVALID_ATTACHMENT_SIZE');
    return fs.readFileSync(source);
   };
   const meta=read('meta.json',8192),info=JSON.parse(meta.toString('utf8'));
   if(!/^[a-z]+$/.test(info.ext))throw Error('INVALID_EXTENSION');
   yield {scope,id,meta,bytes:read('document.'+info.ext,20*1024*1024)};
  }
 }
}
function verifyDocument({scope,id,meta,bytes}){
 const {fileName,signature}=require('./contract-files.cjs');
 const info=JSON.parse(Buffer.from(meta).toString('utf8'));
 if(!/^[a-f0-9]{64}$/.test(scope)||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)||
    info.id!==id||fileName(info.name)!==info.ext||typeof info.at!=='string'||meta.length>8192||
    info.size!==bytes.length||!signature(Buffer.from(bytes),info.ext))throw Error('INVALID_ATTACHMENT');
 return info.ext;
}
function packDocuments(file,root){
 const {DatabaseSync}=require('node:sqlite');
 const db=new DatabaseSync(file);
 try{
  db.exec('BEGIN; CREATE TABLE contract_documents(scope TEXT, id TEXT, meta BLOB, bytes BLOB, PRIMARY KEY(scope,id))');
  const insert=db.prepare('INSERT INTO contract_documents VALUES(?,?,?,?)');
  for(const doc of documents(root)){
   verifyDocument(doc);
   insert.run(doc.scope,doc.id,doc.meta,doc.bytes);
  }
  management.pack(db,root);
  db.exec('COMMIT');
 }finally{db.close()}
}
function unpackDocuments(input,root,currentRoot){
 const stored=input.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='contract_documents'").get();
 const rows=stored?input.prepare('SELECT scope,id,meta,bytes FROM contract_documents').iterate():documents(currentRoot);
 for(const doc of rows){
  const ext=verifyDocument(doc);
  const folder=path.join(root,'pilot-data','contracts','attachments',doc.scope,doc.id);
  fs.mkdirSync(folder,{recursive:true,mode:0o700});
  fs.writeFileSync(path.join(folder,'meta.json'),doc.meta,{flag:'wx',flush:true});
  fs.writeFileSync(path.join(folder,'document.'+ext),doc.bytes,{flag:'wx',flush:true});
 }
}
function documentSignature(home){
 const h=createHash('sha256');
 for(const doc of documents(activeRoot(home))){
  verifyDocument(doc);
  h.update(doc.scope).update(doc.id).update(checksumBytes(doc.meta)).update(checksumBytes(doc.bytes));
 }
 return h.digest('hex');
}
function checksumBytes(bytes){return createHash('sha256').update(bytes).digest('hex')}
function archive(home,central){
 const dir=path.join(home,'central-backups');
 let lastAuto=null, lastAutoFile='';
 function automatic(status){
  const signature=JSON.stringify([status.rows,documentSignature(home)]);
  if(lastAutoFile && lastAuto===signature && fs.existsSync(path.join(dir,lastAutoFile)) &&
     checksum(path.join(dir,lastAutoFile))===pattern.exec(lastAutoFile)[3])return;
  lastAutoFile=backup('auto');
  lastAuto=signature;
 }
 function list(){return fs.existsSync(dir)?fs.readdirSync(dir).filter(x=>pattern.test(x)).sort().reverse():[]}
 function backup(kind='manual'){
  if(!['manual','auto','before'].includes(kind))throw Error('INVALID_KIND');
  const status=central.status(true);
  if(status.failed.length||!status.rows.length)throw Error('INCOMPLETE_DATA');
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const temp=path.join(dir,randomUUID()+'.tmp');
  try{
   central.copy(temp);
   packDocuments(temp,activeRoot(home));
   const hash=checksum(temp);
   if(kind==='auto'){
    const newest=list().find(x=>x.includes('-auto-'));
    if(newest && pattern.exec(newest)[3]===hash && checksum(path.join(dir,newest))===hash)return newest;
   }
   const name=Date.now()+'-'+kind+'-'+hash+'.sqlite';
   fs.renameSync(temp,path.join(dir,name));
   if(kind==='auto')for(const old of list().filter(x=>x.includes('-auto-')).slice(6))fs.unlinkSync(path.join(dir,old));
   return name;
  }finally{if(fs.existsSync(temp))fs.unlinkSync(temp)}
 }
 function restore(name){
  if(!list().includes(name))throw Error('UNKNOWN_BACKUP');
  const file=path.join(dir,name);
  if(checksum(file)!==pattern.exec(name)[3])throw Error('DAMAGED_BACKUP');
  const {DatabaseSync}=require('node:sqlite');
  const input=new DatabaseSync(file,{readOnly:true});
  const folder='central-'+randomUUID(),root=path.join(home,folder);
  try{
   input.exec('PRAGMA trusted_schema=OFF');
   if(input.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('INVALID_BACKUP');
   const ids=input.prepare('SELECT source FROM snapshots').all().map(r=>r.source);
   if(!ids.length)throw Error('EMPTY_BACKUP');
   const current=central.status(true);
   if(!current.failed.length&&current.rows.length){
    try{backup('before')}catch(e){
     // A verified older copy can recover lost evidence. Keep the old profile intact.
     if(!ids.includes(management.keys[0])||!['MISSING_EVIDENCE','DAMAGED_EVIDENCE'].includes(e.message))throw e;
    }
   }
   let work;
   fs.mkdirSync(root,{mode:0o700});
   // Keep sources introduced after this backup. Never reset a missing module to an empty ledger.
   for(const id of new Set([...ids,...current.rows.map(x=>x.source),...current.failed])){
    const row=ids.includes(id)?input.prepare('SELECT digest,payload FROM snapshots WHERE source=?').get(id):central.snapshot(id);
    if(!row||createHash('sha256').update(row.payload).digest('hex')!==row.digest)throw Error('INVALID_DATA');
    const value=JSON.parse(row.payload);
    if(!value||typeof value!=='object')throw Error('INVALID_FORMAT');
    if(['contracts','warehouse'].includes(id)){
     const factory=id==='contracts'?require('./contract-ledger.cjs').createContractLedger:require('./warehouse-ledger.cjs').createWarehouseLedger;
     const store=factory(path.join(root,'pilot-data',id,'ledger'));
     if(store.handle({op:'save',expected:0,data:row.payload}).status!=='saved'||store.handle({op:'load'}).data!==row.payload)throw Error('RESTORE_FAILED');
    }else if(management.keys.includes(id)){
     management.validate(id,value);
     const store=require('./grid-storage.cjs').createGridStorage(path.join(root,'pilot-data','management'),new Map([[id,16]]));
     store.handle({op:'set',key:id,value:row.payload});
     if(store.handle({op:'get',key:id})!==row.payload)throw Error('RESTORE_FAILED');
     if(id===management.keys[0])work=value;
    }else{
     const group=['dm-takeoff-library-rebar-v1','dm-grid-rebar-v1','dm-bend-shapes-v1'].includes(id)?'rebar-grid-store':['dm-total-takeoff-v1','dm-detail-v1','dm-concrete-transfer-v1'].includes(id)?'total-takeoff-store':null;
     if(!group)throw Error('UNKNOWN_SOURCE');
     const grid=require('./grid-storage.cjs').createGridStorage(path.join(root,group));
     grid.handle({op:'set',key:id,value:row.payload});
     if(grid.handle({op:'get',key:id})!==row.payload)throw Error('RESTORE_FAILED');
    }
   }
   management.restore(input,root,activeRoot(home),work,ids.includes(management.keys[0]));
   unpackDocuments(input,root,activeRoot(home));
   fs.writeFileSync(path.join(root,'ready'),name,{flush:true});
  }finally{input.close()}
  const tmp=path.join(home,randomUUID()+'.tmp');
  fs.writeFileSync(tmp,JSON.stringify(folder),{flag:'wx',flush:true});
  fs.renameSync(tmp,path.join(home,pointer));
  return true;
 }
 return {list,backup,restore,automatic};
}
module.exports={activeRoot,archive};
