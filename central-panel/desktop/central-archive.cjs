'use strict';
const fs=require('node:fs'),path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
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
function archive(home,central){
 const dir=path.join(home,'central-backups');
 function list(){return fs.existsSync(dir)?fs.readdirSync(dir).filter(x=>pattern.test(x)).sort().reverse():[]}
 function backup(kind='manual'){
  if(!['manual','auto','before'].includes(kind))throw Error('INVALID_KIND');
  const status=central.status(true);
  if(status.failed.length||!status.rows.length)throw Error('INCOMPLETE_DATA');
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const temp=path.join(dir,randomUUID()+'.tmp');
  try{
   central.copy(temp);
   const name=Date.now()+'-'+kind+'-'+checksum(temp)+'.sqlite';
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
   if(!current.failed.length&&current.rows.length)backup('before');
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
    }else{
     const group=['dm-takeoff-library-rebar-v1','dm-grid-rebar-v1','dm-bend-shapes-v1'].includes(id)?'rebar-grid-store':['dm-total-takeoff-v1','dm-detail-v1','dm-concrete-transfer-v1'].includes(id)?'total-takeoff-store':null;
     if(!group)throw Error('UNKNOWN_SOURCE');
     const grid=require('./grid-storage.cjs').createGridStorage(path.join(root,group));
     grid.handle({op:'set',key:id,value:row.payload});
     if(grid.handle({op:'get',key:id})!==row.payload)throw Error('RESTORE_FAILED');
    }
   }
   fs.writeFileSync(path.join(root,'ready'),name,{flush:true});
  }finally{input.close()}
  const tmp=path.join(home,randomUUID()+'.tmp');
  fs.writeFileSync(tmp,JSON.stringify(folder),{flag:'wx',flush:true});
  fs.renameSync(tmp,path.join(home,pointer));
  return true;
 }
 return {list,backup,restore};
}
module.exports={activeRoot,archive};
