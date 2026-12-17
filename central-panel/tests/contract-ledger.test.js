import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ledger from '../desktop/contract-ledger.cjs';
const data=n=>JSON.stringify({contracts:[{id:'ci',subject:n}],contractors:[],statements:[],inquiries:[],settings:{}});
test('contract ledger survives reopen, detects stale revision and preserves previous committed state',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'dm-ledger-'));
 try{
  const a=ledger.createContractLedger(root),b=ledger.createContractLedger(root);
  assert.equal(a.handle({op:'load'}),null);
  assert.deepEqual(a.handle({op:'save',expected:0,data:data('a')}),{status:'saved',rev:1});
  assert.deepEqual(b.handle({op:'save',expected:1,data:data('b')}),{status:'saved',rev:2});
  assert.deepEqual(a.handle({op:'save',expected:1,data:data('stale')}),{status:'conflict',rev:2});
  assert.equal(a.handle({op:'load'}).data,data('b'));assert.equal(a.handle({op:'previous'}).data,data('a'));
  assert.deepEqual(a.handle({op:'save',expected:2,data:data('b')}),{status:'saved',rev:2});
  assert.throws(()=>a.handle({op:'save',expected:2,data:'{}'}));
  fs.writeFileSync(path.join(root,'write.lock'),'');assert.deepEqual(a.handle({op:'save',expected:2,data:data('c')}),{status:'busy'});fs.unlinkSync(path.join(root,'write.lock'));
  const broken=ledger.createContractLedger(root,{io:{...fs,renameSync(from,to){if(to.endsWith('state.json'))throw Error('Injected failure');fs.renameSync(from,to)}}});
  assert.throws(()=>broken.handle({op:'save',expected:2,data:data('c')}),/Injected/);
  assert.equal(b.handle({op:'load'}).data,data('b'));assert.equal(fs.existsSync(path.join(root,'write.lock')),false);
  fs.writeFileSync(path.join(root,'state.json'),'{broken');
  assert.throws(()=>a.handle({op:'save',expected:0,data:data('new')}));assert.equal(fs.readFileSync(path.join(root,'state.json'),'utf8'),'{broken');
 }finally{fs.rmSync(root,{recursive:true,force:true})}
});
