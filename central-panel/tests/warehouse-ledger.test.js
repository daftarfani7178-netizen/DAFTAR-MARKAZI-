import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import warehouse from '../desktop/warehouse-ledger.cjs';
test('warehouse ledger is independent, preserves stock records and rejects stale writes',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'dm-wh-'));
 try{
  const a=warehouse.createWarehouseLedger(root);
  const db={v:2,settings:{},materials:[{id:'m1',name:'میلگرد',unit:'کیلوگرم'}],orders:[{id:'o1',items:[{qty:50}]}],arrivals:[],usages:[]};
  const raw=JSON.stringify(db);assert.deepEqual(a.handle({op:'save',expected:0,data:raw}),{status:'saved',rev:1});
  assert.equal(a.handle({op:'save',expected:0,data:raw}).status,'conflict');
  assert.equal(a.automaticBackup(1797480000000).rev,1);
  assert.deepEqual(JSON.parse(a.handle({op:'automatic-backup'}).data),db);
  assert.throws(()=>a.handle({op:'save',expected:1,data:JSON.stringify({...db,materials:[{id:'m1'},{id:'m1'}]})}));
  assert.equal(a.handle({op:'load'}).rev,1);
 }finally{fs.rmSync(root,{recursive:true,force:true})}
});
