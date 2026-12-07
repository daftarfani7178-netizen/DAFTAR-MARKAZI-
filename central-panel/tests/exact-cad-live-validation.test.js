import test from 'node:test';
import assert from 'node:assert/strict';
import bridge from '../desktop/exact-cad.cjs';
const rect=(handle,x,y,w,h)=>({handle,elevation:0,points:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]});
const base={version:1,requestId:'req',mode:'area',documentId:'doc',drawing:'test.dwg',insunits:6,status:'done',entities:[{handle:'A',type:'LWPOLYLINE',closed:true,area:20},{handle:'B',type:'LWPOLYLINE',closed:true,area:2}],polygons:[rect('A',0,0,5,4),rect('B',1,1,2,1)]};
test('live validated opening preview has outer, deducted and net areas',()=>{
 const r=bridge.validateLiveResponse(base,'req','area',['B']);assert.ok(Math.abs(r.value-18)<1e-9);assert.ok(Math.abs(r.outerArea-20)<1e-9);assert.ok(Math.abs(r.openingArea-2)<1e-9);assert.deepEqual(r.openingHandles,['B']);
});
test('live compound validation rejects stale requests, wrong handles and CAD area mismatch',()=>{
 assert.throws(()=>bridge.validateLiveResponse(base,'old','area',['B']));
 assert.throws(()=>bridge.validateLiveResponse({...base,polygons:[base.polygons[0],rect('C',1,1,2,1)]},'req','area',['B']));
 assert.throws(()=>bridge.validateLiveResponse({...base,entities:[base.entities[0],{...base.entities[1],area:3}]},'req','area',['B']));
 assert.throws(()=>bridge.validateLiveResponse(base,'req','area',['C']));
});
test('native region measurements bind opening roles, geometry and document identity',()=>{
 const raw={...base,entities:[base.entities[0],{...base.entities[1],type:'CIRCLE'}],polygons:[],
  areaResult:{method:'cad-boolean-net',handles:['A','B'],openingHandles:['B'],outerArea:20,openingArea:2,netArea:18}};
 const r=bridge.validateLiveResponse(raw,'req','area',['B']);
 assert.equal(r.value,18);assert.equal(r.candidates[1].type,'CIRCLE');
 assert.equal(bridge.validateLiveResponse(raw,'req','area',['B'],r.selection).value,18);
 assert.throws(()=>bridge.validateLiveResponse({...raw,documentId:'different'},'req','area',['B'],r.selection),/selection changed/);
 assert.throws(()=>bridge.validateLiveResponse(raw,'req','area',['A']),/native area/);
 assert.throws(()=>bridge.validateLiveResponse({...raw,areaResult:{...raw.areaResult,netArea:19}},'req','area',['B']),/native area/);
});
test('a single native surface with no Boolean result still yields its local area',()=>{
 const raw={...base,entities:[base.entities[0]],polygons:[],areaResult:null};
 assert.equal(bridge.validateLiveResponse(raw,'req','area').value,20);
});
