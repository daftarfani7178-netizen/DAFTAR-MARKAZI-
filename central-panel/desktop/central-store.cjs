'use strict';
const path=require('node:path');
const {createHash}=require('node:crypto');
// A derived local database. No writes to source stores, even during recovery.
function createCentralStore(root){
 const sources=new Map(),pending=new Set(),failed=new Set();
 let db,timer,closed=false;
 const verified=new Map(),reads=new Map();
 function stamp(store,id){
  try{
   const st=store.sourceStat(id);
   if(st.isFile())return [st.dev,st.ino,st.size,st.ctimeNs,st.mtimeNs].join('/');
  }catch{}
  return null;
 }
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
   verified.delete(id);
   const {store,load,ledger}=sources.get(id);
   const token=stamp(store,id),entry=load(),raw=ledger?entry?.data:entry,conn=open();
   const previous=conn.prepare('SELECT digest,payload FROM snapshots WHERE source=?').get(id);
   if(raw==null){
    if(previous)throw Error('SOURCE_MISSING');
   }else{
    const value=JSON.parse(raw);
    if(!value||typeof value!=='object')throw Error('INVALID_SOURCE');
    if(['office-tasks-v1','project-weights-v1'].includes(id))require('./management-archive.cjs').validate(id,value);
    if(id==='dm-total-takeoff-v1'&&(value.version!==1||!Array.isArray(value.records)))throw Error('INVALID_TOTAL');
    if(['dm-concrete-transfer-v1','dm-takeoff-library-rebar-v1'].includes(id)&&!Array.isArray(value))throw Error('INVALID_LIBRARY');
    const digest=createHash('sha256').update(raw).digest('hex');
    if(previous?.digest!==digest||previous.payload!==raw)conn.prepare('INSERT INTO snapshots VALUES (?,1,?,?,?) ON CONFLICT(source) DO UPDATE SET revision=revision+1,digest=excluded.digest,payload=excluded.payload,updated=excluded.updated').run(id,digest,raw,Date.now());
    if(token&&token===stamp(store,id)){
     const meta=ledger?{...entry}:null;if(meta)delete meta.data;
     verified.set(id,{token,digest,meta});
    }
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
   sources.set(id,{store,ledger,load:()=>ledger?original({op:'load'}):original({op:'get',key:id})});
   schedule(id);
  }
  store.handle=p=>{
   const id=ledger?keys:p?.key;
   if(sources.get(id)?.store===store&&p?.op===(ledger?'load':'get')){
    let state=verified.get(id);
    if(pending.has(id)||!state||state.token!==stamp(store,id)){
     pending.delete(id);sync(id);state=verified.get(id);
    }
    if(state){
     try{
      const row=db.prepare('SELECT payload FROM snapshots WHERE source=?').get(id);
      if(row&&createHash('sha256').update(row.payload).digest('hex')===state.digest&&state.token===stamp(store,id)){
       reads.set(id,(reads.get(id)||0)+1);
       return ledger?{...state.meta,data:row.payload}:row.payload;
      }
     }catch{}
     verified.delete(id);failed.add(id);schedule(id);
    }
   }
   const result=original(p);
   if(sources.get(id)?.store===store&&(ledger?p?.op==='save'&&result.status==='saved':p?.op==='set')){
    pending.delete(id);sync(id);
    if(failed.has(id))schedule(id);
   }else if(!ledger&&p?.op==='remove'&&sources.get(id)?.store===store){
    verified.delete(id);pending.delete(id);
    try{open().prepare('DELETE FROM snapshots WHERE source=?').run(id);failed.delete(id)}catch{failed.add(id)}
   }
   return result;
  };
  return store;
 }
 function status(retry=false){
  if(closed)throw Error('CLOSED');
  if(retry)for(const id of sources.keys())pending.add(id);
  flush();
  return {reads:Object.fromEntries(reads),failed:[...failed],sources:sources.size,rows:db?db.prepare('SELECT source,revision,updated FROM snapshots ORDER BY source').all():[]};
 }
 function close(){if(!closed){closed=true;flush();db?.close()}}
 function copy(file){open().prepare('VACUUM INTO ?').run(file)}
 function snapshot(id){return open().prepare('SELECT digest,payload FROM snapshots WHERE source=?').get(id)}
 return {watch,status,close,copy,snapshot};
}
module.exports={createCentralStore};
