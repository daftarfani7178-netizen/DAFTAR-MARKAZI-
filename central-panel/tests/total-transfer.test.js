import test from 'node:test';
import assert from 'node:assert/strict';
import {createTotalCadSession} from '../desktop/total-cad-session.cjs';
import {cadAmount,cadTransfer,preciseCad} from '../src/modules/cad-transfer.js';
import {CATALOG,cleanDraft} from '../src/modules/total-takeoff-model.js';
import {displayUnit,fieldUnits,inputFromCanonical,inputToCanonical,cadUnits} from '../src/modules/takeoff-units.js';
import {measurementGroups} from '../src/modules/total-form-groups.js';

test('every calculator field occurs once in its type groups',()=>{
 for(const item of CATALOG){
  const actual=measurementGroups(item).flatMap(g=>g.fields);
  assert.deepEqual(actual.sort(),[...item.fields.map(f=>f.key),'identical','coefficient'].sort(),item.id);
 }
 const fields=method=>measurementGroups(CATALOG.find(x=>x.method===method)).map(g=>g.fields);
 assert.deepEqual(fields('wire')[0],['length','vertical']);
 assert.deepEqual(fields('wall')[1],['deduct','blockLength','blockHeight']);
});

test('raw 2x2 hatch and explicit area conversion use distinct input scales',()=>{
 const s={mode:'area',handles:['AB'],metersPerUnit:.001,value:.000004};
 const n=cadAmount(s,s.handles),m=displayUnit('m²',{});
 assert.equal(n,4);
 assert.equal(cadTransfer('area',n,m).canonical,4);
 assert.equal(preciseCad(cadTransfer('area',n,m,'mm²','m²').shown),'0.000004');
 assert.equal(cadTransfer('area',4,displayUnit('m²',{area:'cm²'})).canonical,.0004);
 assert.throws(()=>cadTransfer('area',1,m,'ft','m²'));
});
test('length, area and field-specific units round trip without changing sibling fields',()=>{
 const item=CATALOG.find(i=>i.method==='wall');
 const d=cleanDraft({item:item.id,cadUnits:{length:'ft'}});
 assert.equal(displayUnit('m',fieldUnits(d,item.fields[0],{})).unit,'ft');
 assert.equal(displayUnit('m',fieldUnits(d,item.fields[1],{})).unit,'m');
 for(const mode of ['area','length']){
  const base=mode==='area'?'m²':'m';
  for(const [unit] of cadUnits(mode)){
   const prefs=fieldUnits({cadUnits:{v:unit}},{key:'v',unit:base},{});
   const converted=cadTransfer(mode,13,displayUnit(base,{}),unit,base);
   assert.ok(Math.abs(Number(inputFromCanonical(converted.canonical,base,prefs))-13)<1e-10,unit);
   assert.equal(Number(inputToCanonical('13',base,prefs)),converted.canonical);
  }
 }
});
test('overlapping polygon subset uses union both in preview and at verification',async()=>{
 const polygons=['A','B','C'].map((handle,x)=>({handle,elevation:0,points:[[x,0],[x+2,0],[x+2,2],[x,2]]}));
 const cad=createTotalCadSession({read:async()=>({status:'done',selection:'b'.repeat(64),documentId:'A'.repeat(64),drawing:'QA.dwg',unit:'m²',value:8,metersPerUnit:1,polygons,candidates:polygons.map(({handle})=>({handle,area:4,type:'LWPOLYLINE'}))})});
 const p=await cad.preview({mode:'area'});
 assert.equal(cadAmount(p.source,['A','B']),6);
 assert.equal((await cad.verify(p.token,['A','B'])).source.value,6);
 assert.equal((await cad.verify(p.token,['A'])).code,'STALE_SELECTION');
});

test('interactive length selection recovers from BUSY and verifies both real geometry types',async()=>{
 const {createExactCad}=await import('../desktop/exact-cad.cjs');
 const {PassThrough}=await import('node:stream');
 const operations=[];
 let entity;
 const session=createTotalCadSession(createExactCad({platform:'win32',runReader(_file,[requestId,operation,scope]){
  operations.push([operation,scope]);
  const reply=entity?{version:1,requestId,mode:'length',status:'done',drawing:'QA.dwg',
   documentId:'A'.repeat(64),drawingKey:'B'.repeat(64),insunits:4,preselected:false,
   entities:[{...entity,length:5000}],polygons:[],blocks:[],areaResult:null}:{code:'BUSY'};
  const task=Promise.resolve({stdout:JSON.stringify(reply)});
  task.child={stderr:new PassThrough()};
  return task;
 }}));
 const request={mode:'length',types:['LWPOLYLINE','LINEAR_DIMENSION']};
 assert.equal((await session.preview(request)).code,'BUSY');
 assert.equal(session.engaged,false);
 for(const [type,handle,paths] of [
  ['LWPOLYLINE','82',[[[0,0],[3000,0]],[[3000,0],[3000,2000]]]],
  ['LINEAR_DIMENSION','83',[[[5000,0],[8000,4000]]]]
 ]){
  entity={type,handle,preview:{layer:'0',paths}};
  const p=await session.preview(request);
  assert.equal(p.status,'preview',p.code);
  assert.equal(operations.at(-1)[0],'length-pick');
  assert.deepEqual(p.source.parts[0].paths,paths);
  const raw=cadAmount(p.source,[handle]);
  assert.equal(raw,5000);
  assert.equal(cadTransfer('length',raw,displayUnit('m',{}),'mm','m').shown,5);
  assert.equal((await session.verify(p.token)).status,'ready');
  assert.deepEqual(operations.at(-1),['length-verify','A'.repeat(64)+':'+handle]);
 }
});
