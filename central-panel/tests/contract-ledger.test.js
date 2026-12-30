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

test('automatic backup uses five-minute host timer, snapshots committed data and retains 24 copies',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'dm-auto-backup-'));let tick,interval,stopped=false,now=1797480000000;
 try{
  const a=ledger.createContractLedger(root);
  const stop=ledger.startAutomaticBackups(a,{schedule:(f,ms)=>{tick=f;interval=ms;return 42},cancel:id=>{assert.equal(id,42);stopped=true},now:()=>now});
  assert.equal(interval,300000);assert.equal(a.handle({op:'backup-info'}).count,0);
  a.handle({op:'save',expected:0,data:data('first')});
  now+=interval;tick();assert.equal(a.handle({op:'automatic-backup'}).data,data('first'));
  a.handle({op:'save',expected:1,data:data('second')});
  for(let i=0;i<27;i++){now+=interval;tick()}
  assert.deepEqual(a.handle({op:'backup-info'}),{at:now-26*interval,rev:2,count:2,error:false});
  for(let rev=3;rev<=27;rev++){
   a.handle({op:'save',expected:rev-1,data:data('update-'+rev)});
   now+=interval;tick();
  }
  assert.deepEqual(a.handle({op:'backup-info'}),{at:now,rev:27,count:24,error:false});
  assert.equal(a.handle({op:'automatic-backup'}).data,data('update-27'));
  assert.equal(a.handle({op:'load'}).rev,27);
  fs.writeFileSync(path.join(root,'automatic-backups','unrelated.txt'),'keep');
  fs.writeFileSync(path.join(root,'state.json'),'{broken');now+=interval;tick();
  assert.equal(a.handle({op:'backup-info'}).error,true);
  assert.equal(a.handle({op:'automatic-backup'}).data,data('update-27'));
  assert.equal(fs.readFileSync(path.join(root,'automatic-backups','unrelated.txt'),'utf8'),'keep');
  stop();assert.ok(stopped);
 }finally{fs.rmSync(root,{recursive:true,force:true})}
});

test('missing current ledger with existing recovery history fails closed',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'dm-recovery-'));
 try{
  const a=ledger.createContractLedger(root);
  a.handle({op:'save',expected:0,data:data('one')});
  a.automaticBackup(1797480000000);
  fs.unlinkSync(path.join(root,'state.json'));
  assert.throws(()=>a.handle({op:'load'}),/RECOVERY_REQUIRED/);
  assert.throws(()=>a.handle({op:'save',expected:0,data:data('new')}),/RECOVERY_REQUIRED/);
  assert.throws(()=>a.automaticBackup(1797480300000),/RECOVERY_REQUIRED/);
  assert.equal(a.handle({op:'automatic-backup'}).data,data('one'));
  assert.equal(fs.existsSync(path.join(root,'state.json')),false);
 }finally{fs.rmSync(root,{recursive:true,force:true})}
});
