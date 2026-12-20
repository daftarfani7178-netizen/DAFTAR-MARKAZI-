'use strict';
const path=require('node:path');
const {createHash}=require('node:crypto');
// A derived local database. No writes to source stores, even during recovery.
function createCentralStore(root){
 const sources=new Map(),pending=new Set(),failed=new Set();
 let db,timer,closed=false;
 function open(){
  if(db)return db;
  const {DatabaseSync}=require('node:sqlite');
  const conn=new DatabaseSync(path.join(root,'central-v1.sqlite'));
  try{
   conn.exec('PRAGMA synchronous=FULL; PRAGMA busy_timeout=250; CREATE TABLE IF NOT EXISTS snapshots(source TEXT PRIMARY KEY, revision INTEGER NOT NULL, digest TEXT NOT NULL, payload TEXT NOT NULL, updated INTEGER NOT NULL) STRICT');
   db=conn;return db;
  }catch(e){conn.close();throw e}
 }
 function sync(id){
  try{
   const raw=sources.get(id)(),conn=open();
   const previous=conn.prepare('SELECT digest FROM snapshots WHERE source=?').get(id);
   if(raw==null){
    if(previous)throw Error('SOURCE_MISSING');
   }else{
    const value=JSON.parse(raw);
    if(!value||typeof value!=='object')throw Error('INVALID_SOURCE');
    if(id==='dm-total-takeoff-v1'&&(value.version!==1||!Array.isArray(value.records)))throw Error('INVALID_TOTAL');
    if(['dm-concrete-transfer-v1','dm-takeoff-library-rebar-v1'].includes(id)&&!Array.isArray(value))throw Error('INVALID_LIBRARY');
    const digest=createHash('sha256').update(raw).digest('hex');
    if(previous?.digest!==digest)conn.prepare('INSERT INTO snapshots VALUES (?,1,?,?,?) ON CONFLICT(source) DO UPDATE SET revision=revision+1,digest=excluded.digest,payload=excluded.payload,updated=excluded.updated').run(id,digest,raw,Date.now());
   }
   failed.delete(id);
  }catch{failed.add(id)}
 }
 function flush(){
  clearTimeout(timer);timer=null;
  for(const id of pending)sync(id);
  pending.clear();
 }
 function schedule(id){
  if(closed||!sources.has(id))return;
  pending.add(id);
  timer??=setTimeout(flush,400);
 }
 function watch(store,keys){
  const original=store.handle.bind(store);
  const ledger=typeof keys==='string';
  for(const id of ledger?[keys]:keys){
   sources.set(id,()=>ledger?original({op:'load'})?.data:original({op:'get',key:id}));
   schedule(id);
  }
  store.handle=p=>{
   const result=original(p);
   if(ledger?p?.op==='save':['set','remove'].includes(p?.op))schedule(ledger?keys:p.key);
   return result;
  };
  return store;
 }
 function status(retry=false){
  if(closed)throw Error('CLOSED');
  if(retry)for(const id of sources.keys())pending.add(id);
  flush();
  return {failed:[...failed],sources:sources.size,rows:db?db.prepare('SELECT source,revision,updated FROM snapshots ORDER BY source').all():[]};
 }
 function close(){if(!closed){closed=true;flush();db?.close()}}
 return {watch,status,close};
}
module.exports={createCentralStore};
