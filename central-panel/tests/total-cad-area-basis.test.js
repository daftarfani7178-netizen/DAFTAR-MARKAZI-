import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,hasAreaBasis,cadFieldMode,applyCadSource,previewCadArea,calculateDraft,withTypeDrafts,typeDrafts,registerTypeDrafts,empty,persist,load,reportRows} from '../src/modules/total-takeoff-model.js';
const source=(value=20,type='HATCH')=>({kind:'cad',mode:'area',documentId:'A'.repeat(64),drawing:'QA.dwg',selection:'a'.repeat(64),handles:['A1'],parts:[{type,handle:'A1',area:value}],unit:'m²',value});
const fixture=item=>({item:item.id,project:'QA',inputs:Object.fromEntries(item.fields.map(f=>[f.key,f.key==='area'?20:f.key==='deduct'?3.6:f.key==='wallDeduct'?1:f.key==='doorWidth'?1:f.key==='perimeter'?10:f.key==='height'?3:f.optional?0:1]))});
const affected=CATALOG.filter(i=>hasAreaBasis(i,'area'));
const wall=()=>({...fixture(CATALOG.find(i=>i.method==='measuredWall')),inputs:{area:20,deduct:3.6,thickness:.2}});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,JSON.stringify([a,b]));
test('all catalog entries classified; only direct area plus deduction fields require an area basis',()=>{
 assert.equal(CATALOG.filter(i=>i.method!=='manualMass').length,104);assert.equal(affected.length,34);
 for(const i of CATALOG)for(const f of i.fields)assert.equal(hasAreaBasis(i,f.key),f.key==='area'&&i.fields.some(x=>x.key==='deduct'));
});
for(const item of affected)test(item.id+' '+item.label+' gross/net CAD, all downstream rows and original inputs',()=>{
 const raw=fixture(item),snapshot=JSON.stringify(raw);
 assert.throws(()=>applyCadSource(raw,'area',source()),/ناخالص یا خالص/);
 for(const areaBasis of ['gross','net']){
  const p=previewCadArea(raw,'area',source(),{areaBasis}),d=applyCadSource(raw,'area',source(),{areaBasis});
  const expected=calculateDraft({...raw,inputs:{...raw.inputs,deduct:areaBasis==='gross'?3.6:0}}).rows;
  if(areaBasis==='net'){expected[0]={...expected[0],label:'سطح برداشت خالص'};expected[1]={...expected[1],label:'کسورات اضافی'};assert.equal(d.sources[0].covered.direct,'3.6')}
  assert.deepEqual(calculateDraft(d).rows,expected);
  close(p.net,areaBasis==='gross'?16.4:20);assert.equal(d.sources[0].areaBasis,areaBasis);
  assert.equal(d.inputs.wallDeduct,raw.inputs.wallDeduct===undefined?undefined:String(raw.inputs.wallDeduct));
 }
 assert.equal(JSON.stringify(raw),snapshot);
});
test('measured wall precise values, invalid gross, different CAD entity and net larger prior cut',()=>{
 const d=wall(),g=applyCadSource(d,'area',source(),{areaBasis:'gross'}),n=applyCadSource(d,'area',source(20,'LWPOLYLINE'),{areaBasis:'net'});
 close(calculateDraft(g).rows[2].value,16.4);close(calculateDraft(g).rows[3].value,3.28);
 close(calculateDraft(n).rows[2].value,20);close(calculateDraft(n).rows[3].value,4);
 assert.throws(()=>applyCadSource(d,'area',source(3),{areaBasis:'gross'}),/کسورات/);
 close(calculateDraft(applyCadSource(d,'area',source(3),{areaBasis:'net'})).rows[2].value,3);
});
test('scoped cuts, repetitions and coefficient use same preview and registration calculation',()=>{
 const d={...wall(),identical:'3',coefficient:'2',inputs:{...wall().inputs,deduct:0},scopedCuts:[{id:'a',desc:'door',area:'3.6',n:'1',factor:'1',scope:'each'}]};
 for(const areaBasis of ['gross','net']){
  const p=previewCadArea(d,'area',source(),{areaBasis}),applied=applyCadSource(d,'area',source(),{areaBasis});
  close(p.totalNet,areaBasis==='gross'?109.2:120);close(calculateDraft(applied).rows[2].value,p.totalNet);
  assert.equal(applied.scopedCuts.length,areaBasis==='gross'?1:0);
  if(areaBasis==='net')assert.equal(applied.sources[0].covered.cuts[0].desc,'door');
 }
 assert.throws(()=>applyCadSource({...d,inputs:{...d.inputs,deduct:1}},'area',source(),{areaBasis:'net'}),/کسورات/);
});
test('deduction-only picks never clear parent area or other deductions',()=>{
 for(const item of CATALOG.filter(i=>cadFieldMode(i,'deduct')==='area')){
  const d=fixture(item),a=applyCadSource(d,'deduct',source(2));assert.equal(a.inputs.deduct,'2');assert.equal(a.inputs.area,d.inputs.area===undefined?undefined:String(d.inputs.area));assert.equal(a.sources[0].areaBasis,undefined);
 }
 const room=fixture(CATALOG.find(i=>i.method==='measuredRoom')),a=applyCadSource(room,'wallDeduct',source(2));assert.equal(a.inputs.deduct,'3.6');assert.equal(a.inputs.wallDeduct,'2');
});
test('net audit roundtrip, repeat pick, explicit restore, independent type and report',()=>{
 const raw=wall(),n=applyCadSource(raw,'area',source(),{areaBasis:'net'}),repeat=applyCadSource(n,'area',source(22),{areaBasis:'net'});
 assert.equal(repeat.sources[0].covered.direct,'3.6');
 const restored=applyCadSource(repeat,'area',source(),{areaBasis:'gross',restoreCovered:true});close(calculateDraft(restored).rows[2].value,16.4);
 assert.equal(restored.sources[0].covered,undefined);
 const added={...repeat,inputs:{...repeat.inputs,deduct:'1'}};close(calculateDraft(added).rows[2].value,21);
 assert.throws(()=>applyCadSource(added,'area',source(),{areaBasis:'net'}),/سابقه/);
 assert.throws(()=>applyCadSource(added,'area',source(),{areaBasis:'gross',restoreCovered:true}),/کسورات فعال/);
 let state=withTypeDrafts(empty(),[restored,n],1),serialized;const storage={getItem:()=>serialized,setItem:(_,v)=>serialized=v};persist(storage,state);state=load(storage);
 assert.equal(typeDrafts(state)[0].inputs.deduct,'3.6');assert.equal(typeDrafts(state)[1].sources[0].covered.direct,'3.6');
 state=registerTypeDrafts(state,state.draft,['a','b'],'t');assert.equal(state.records[0].sources[0].areaBasis,'gross');assert.equal(state.records[1].sources[0].areaBasis,'net');assert.ok(reportRows(state.records).some(r=>String(r[11]).includes('برداشت خالص')));
});
