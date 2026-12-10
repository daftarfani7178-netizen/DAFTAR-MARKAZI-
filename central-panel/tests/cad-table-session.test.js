import test from 'node:test';
import assert from 'node:assert/strict';
import {createTableSession} from '../desktop/cad-table-session.cjs';
const documentId='A'.repeat(64);
const data={native:{cells:[['001',''],['2','3']],merges:[[0,0,0,1]]}};
const base={version:1,mode:'table',status:'done',requestId:'req',documentId,drawing:'sample.dwg',insunits:4,secureLoad:2,tableHandles:['a','B'],table:data};
function setup(change=raw=>raw){
 const calls=[];
 const session=createTableSession(async (op,arg)=>{
  calls.push([op,arg]);
  return {requestId:'req',raw:op==='table-pick'?structuredClone(base):change(structuredClone(base))};
 });
 return {session,calls};
}
test('table verification re-reads the same main-process handle list and preserves preview',async()=>{
 const {session,calls}=setup(),p=await session.read();
 assert.equal(p.status,'done');assert.deepEqual(p.cells,data.native.cells);
 assert.equal(p.cadScope.token.length,32);
 assert.deepEqual(await session.verify(p.cadScope),{status:'ready'});
 assert.deepEqual(calls,[['table-pick',undefined],['table-verify',documentId+':A,B']]);
 assert.equal((await session.verify(p.cadScope)).code,'STALE_TABLE');
});
test('same drawing changed text, shape or object order rejects previous preview',async()=>{
 for(const change of [r=>{r.table.native.cells[1][1]='8';return r},r=>({...r,tableHandles:['A','C']}),r=>({...r,tableHandles:['B','A']})]){
  const {session}=setup(change),p=await session.read();
  assert.equal((await session.verify(p.cadScope)).code,'SELECTION_CHANGED');
 }
});
test('drawing identity, units, response ID and trust settings must remain unchanged',async()=>{
 for(const patch of [{documentId:'B'.repeat(64)},{insunits:6},{secureLoad:1},{requestId:'stale'},{tableHandles:['A','a']}]){
  const {session}=setup(r=>({...r,...patch})),p=await session.read();
  assert.equal((await session.verify(p.cadScope)).status,'error');
 }
});
test('fabricated token, cancellation and overlapping picks cannot insert stale data',async()=>{
 const {session,calls}=setup(),p=await session.read();
 assert.equal((await session.verify({...p.cadScope,token:'f'.repeat(32)})).code,'STALE_TABLE');
 assert.equal(calls.length,1);
 session.cancel();assert.equal((await session.verify(p.cadScope)).code,'STALE_TABLE');
 const q=await session.read(),r=await session.read();
 assert.equal((await session.verify(q.cadScope)).code,'STALE_TABLE');
 assert.equal((await session.verify(r.cadScope)).status,'ready');
});
test('cancellation during re-read invalidates in-flight verification',async()=>{
 let release;
 const session=createTableSession(async op=>op==='table-pick'?{raw:structuredClone(base),requestId:'req'}:new Promise(resolve=>{release=()=>resolve({raw:structuredClone(base),requestId:'req'})}));
 const p=await session.read(),verification=session.verify(p.cadScope);
 session.cancel();release();
 assert.deepEqual(await verification,{status:'cancelled'});
});

test('read-only CAD table import works at existing security setting 0 and still verifies identity and content',async()=>{
 const raw={...base,secureLoad:0};const session=createTableSession(async()=>({requestId:'req',raw:structuredClone(raw)}));
 const p=await session.read();assert.equal(p.status,'done');assert.equal(p.cadScope.secureLoad,0);assert.deepEqual(await session.verify(p.cadScope),{status:'ready'});
});

test('legacy table preview verifies explicit unavailable security capability and rejects changed active drawing',async()=>{
 const raw={...base,secureLoad:null};let drawing=documentId;
 const session=createTableSession(async()=>({requestId:'req',raw:{...structuredClone(raw),documentId:drawing}}));
 const p=await session.read();assert.equal(p.status,'done');assert.equal(p.cadScope.secureLoad,null);
 drawing='B'.repeat(64);assert.equal((await session.verify(p.cadScope)).code,'DRAWING_CHANGED');
});
test('a disconnected or timed-out verification consumes the ticket without inserting data',async()=>{
 for(const code of ['READ_FAILED','TIMEOUT','NOT_CONNECTED']){
  const session=createTableSession(async op=>op==='table-pick'?{requestId:'req',raw:structuredClone(base)}:{error:{status:'error',code}});
  const p=await session.read();assert.equal((await session.verify(p.cadScope)).code,code);
  assert.equal((await session.verify(p.cadScope)).code,'STALE_TABLE');
 }
});
