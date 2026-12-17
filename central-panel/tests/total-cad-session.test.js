import test from 'node:test';
import assert from 'node:assert/strict';
import service from '../desktop/total-cad-session.cjs';
const {createTotalCadSession}=service;
const raw={status:'done',mode:'length',documentId:'A'.repeat(64),drawing:'sample.dwg',selection:'a'.repeat(64),unit:'m',value:12,lines:[{handle:'AB'}]};
test('CAD preview is one use; verification uses internal handles, not renderer data',async()=>{const calls=[];const s=createTotalCadSession({read:async x=>{calls.push(x);return raw},cancel(){}});const p=await s.preview({mode:'length'});assert.equal(p.status,'preview');assert.equal(s.engaged,true);assert.equal(calls[0].pick,true);const v=await s.verify(p.token);assert.equal(v.status,'ready');assert.deepEqual(calls[1].selected,{documentId:raw.documentId,handles:['AB']});assert.equal(calls[1].selection,raw.selection);assert.equal(s.engaged,false);assert.equal((await s.verify(p.token)).code,'STALE_SELECTION')});
test('changed CAD selection and unsupported requests cannot be committed',async()=>{let n=0;const s=createTotalCadSession({read:async()=>({...raw,value:++n===1?12:13}),cancel(){}});assert.equal((await s.preview({mode:'bad'})).code,'INVALID_REQUEST');const p=await s.preview({mode:'length'});assert.equal((await s.verify(p.token)).code,'SELECTION_CHANGED')});
test('cancel invalidates pending asynchronous read',async()=>{let finish,cancels=0;const s=createTotalCadSession({read:()=>new Promise(resolve=>{finish=resolve}),cancel(){cancels++}});const p=s.preview({mode:'length'});assert.equal((await s.preview({mode:'length'})).code,'BUSY');s.cancel();finish(raw);assert.equal((await p).status,'cancelled');assert.equal(cancels,1);assert.equal(s.engaged,false)});

test('cancel remains pending until the owned reader exits; stale success discarded and next pick allowed',async()=>{
 let release,calls=0,cancelled=0;
 const s=createTotalCadSession({read:request=>{assert.equal(request.safePick,true);calls++;return calls===1?new Promise(r=>release=r):Promise.resolve(raw)},cancel(){cancelled++}});
 const first=s.preview({mode:'length'});assert.deepEqual(s.cancel(),{status:'cancelling'});
 let settled=false;const wait=s.settle().then(v=>{settled=true;return v});await Promise.resolve();
 assert.equal(settled,false);assert.equal(s.engaged,true);assert.equal((await s.preview({mode:'length'})).code,'BUSY');assert.equal(calls,1);
 release(raw);assert.equal((await first).status,'cancelled');assert.equal((await wait).status,'cancelled');assert.equal(cancelled,1);assert.equal(s.engaged,false);
 assert.equal((await s.preview({mode:'length'})).status,'preview');assert.equal(s.cancel().status,'cancelled');
});
test('disconnect consumes old confirmation; failed new pick and reconnect do not resurrect it',async()=>{
 let calls=0;const s=createTotalCadSession({read:async()=>[raw,{status:'error',code:'READ_FAILED'},{status:'error',code:'NOT_CONNECTED'},raw,raw][calls++],cancel(){}});
 const old=await s.preview({mode:'length'});assert.equal((await s.verify(old.token)).code,'READ_FAILED');assert.equal((await s.verify(old.token)).code,'STALE_SELECTION');assert.equal((await s.preview({mode:'length'})).code,'NOT_CONNECTED');assert.equal(s.engaged,false);
 const fresh=await s.preview({mode:'length'});assert.notEqual(fresh.token,old.token);assert.equal((await s.verify(fresh.token)).status,'ready');assert.equal((await s.verify(fresh.token)).code,'STALE_SELECTION');
});

test('AutoMetre-style subset is calculated only after complete original selection verification',async()=>{
 const input={...raw,value:12,lines:[{handle:'AB',length:5,type:'LINE'},{handle:'AC',length:7,type:'LWPOLYLINE'}]};const calls=[];
 const s=createTotalCadSession({read:async r=>{calls.push(r);return input},cancel(){}});
 const p=await s.preview({mode:'length'});const v=await s.verify(p.token,['AC']);assert.equal(v.status,'ready');assert.equal(v.source.value,7);assert.deepEqual(v.source.handles,['AC']);assert.deepEqual(calls[1].selected.handles,['AB','AC']);
 const q=await s.preview({mode:'length'});assert.equal((await s.verify(q.token,['FF'])).code,'INVALID_REQUEST');assert.equal((await s.verify(q.token,['AB'])).code,'STALE_SELECTION');
});

test('ambiguous empty native selection does not fabricate cancellation or a commit token; next pick works',async()=>{
 let calls=0;const s=createTotalCadSession({read:async()=>++calls===1?{status:'empty'}:raw,cancel(){}});
 const r=await s.preview({mode:'length'});assert.deepEqual(r,{status:'empty'});assert.equal(s.engaged,false);
 assert.equal((await s.verify('old')).code,'STALE_SELECTION');assert.equal((await s.preview({mode:'length'})).status,'preview');
});
