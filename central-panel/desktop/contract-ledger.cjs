'use strict';
// Isolated local contract pilot only. No renderer paths, network shares or automatic production migration.
const fs=require('node:fs'),path=require('node:path'),{createHash,randomUUID}=require('node:crypto');
const projectModel=require('../shared/contract-projects.cjs').createProjectModel();
const LIMIT=32*1024*1024,ENVELOPE_LIMIT=LIMIT*2+1024;
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
function validateData(raw){
 if(typeof raw!=='string'||Buffer.byteLength(raw,'utf8')>LIMIT)throw Error('LEDGER_LIMIT');
 const db=JSON.parse(raw);
 if(!db||typeof db!=='object'||Array.isArray(db)||!db.settings||typeof db.settings!=='object'||Array.isArray(db.settings)||!['contracts','contractors','statements','inquiries'].every(k=>Array.isArray(db[k])))throw Error('LEDGER_INVALID');
 projectModel.validate(db.dmProjects);
 return db;
}
function atomic(file,raw,io){
 const temp=file+'.'+randomUUID()+'.tmp';let fd;
 try{fd=io.openSync(temp,'wx',0o600);io.writeFileSync(fd,raw,'utf8');io.fsyncSync(fd);io.closeSync(fd);fd=undefined;io.renameSync(temp,file)}
 finally{if(fd!==undefined)io.closeSync(fd);try{io.unlinkSync(temp)}catch{}}
}
function createContractLedger(root,{io=fs}={}){
 const current=path.join(root,'state.json'),previous=path.join(root,'previous.json'),lock=path.join(root,'write.lock');
 function read(file){
  let fd;
  try{
   const stat=io.lstatSync(file);if(!stat.isFile()||stat.size>ENVELOPE_LIMIT)throw Error('LEDGER_INVALID');
   fd=io.openSync(file,'r');const opened=io.fstatSync(fd);
   if(!opened.isFile()||opened.size>ENVELOPE_LIMIT)throw Error('LEDGER_INVALID');
   const bytes=Buffer.alloc(opened.size+1);let n=0;
   while(n<bytes.length){const got=io.readSync(fd,bytes,n,bytes.length-n,n);if(!got)break;n+=got}
   if(n!==opened.size)throw Error('LEDGER_CHANGED');
   const entry=JSON.parse(bytes.subarray(0,n).toString('utf8'));
   if(entry?.version!==1||!Number.isSafeInteger(entry.rev)||entry.rev<1||typeof entry.data!=='string'||entry.hash!==sha(entry.data))throw Error('LEDGER_INVALID');
   validateData(entry.data);return entry;
  }catch(e){if(e.code==='ENOENT'&&fd===undefined)return null;throw e}
  finally{if(fd!==undefined)io.closeSync(fd)}
 }
 function commit(expected,data){
  if(!Number.isSafeInteger(expected)||expected<0)throw Error('LEDGER_REVISION');
  validateData(data);
  io.mkdirSync(root,{recursive:true,mode:0o700});
  let fd;
  try{fd=io.openSync(lock,'wx',0o600)}catch(e){if(e.code==='EEXIST')return {status:'busy'};throw e}
  try{
   const old=read(current),rev=old?.rev??0;
   if(expected!==rev)return {status:'conflict',rev};
   if(old?.data===data)return {status:'saved',rev};
   if(rev>=Number.MAX_SAFE_INTEGER)throw Error('LEDGER_REVISION');
   const next={version:1,rev:rev+1,at:new Date().toISOString(),hash:sha(data),data};
   // Keep the last committed version before replacing the current state. A failed write never discards current state.
   if(old)atomic(previous,JSON.stringify(old),io);
   atomic(current,JSON.stringify(next),io);
   return {status:'saved',rev:next.rev};
  }finally{io.closeSync(fd);io.unlinkSync(lock)}
 }
 function handle(p){
  if(p?.op==='load')return read(current);
  if(p?.op==='previous')return read(previous);
  if(p?.op==='save')return commit(p.expected,p.data);
  throw Error('LEDGER_OPERATION');
 }
 return {handle};
}
module.exports={createContractLedger,validateData};
