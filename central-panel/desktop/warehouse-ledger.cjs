'use strict';
const {createContractLedger}=require('./contract-ledger.cjs');
function validateWarehouse(raw){
 if(typeof raw!=='string'||Buffer.byteLength(raw,'utf8')>32*1024*1024)throw Error('WAREHOUSE_LIMIT');
 const db=JSON.parse(raw);
 if(!db||db.v!==2||!db.settings||typeof db.settings!=='object'||Array.isArray(db.settings)||!['materials','orders','arrivals','usages'].every(k=>Array.isArray(db[k])))throw Error('WAREHOUSE_INVALID');
 for(const k of ['materials','orders','arrivals','usages']){
  const ids=new Set();for(const row of db[k]){
   if(!row||typeof row.id!=='string'||!row.id||ids.has(row.id))throw Error('WAREHOUSE_RECORD');
   ids.add(row.id);
   if(['orders','arrivals'].includes(k)&&!Array.isArray(row.items))throw Error('WAREHOUSE_ITEMS');
  }
 }
 return db;
}
const createWarehouseLedger=(root,options={})=>createContractLedger(root,{...options,validator:validateWarehouse});
module.exports={createWarehouseLedger,validateWarehouse};
