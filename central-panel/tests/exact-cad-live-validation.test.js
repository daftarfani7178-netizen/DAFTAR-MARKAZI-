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
test('connection status is bound to its request and does not require a selection',()=>{
 const raw={version:1,requestId:'req',mode:'status',status:'ready',drawing:'test.dwg',cadVersion:'24.3s',insunits:0};
 assert.deepEqual(bridge.validateConnection(raw,'req'),{status:'ready',drawing:'test.dwg',cadVersion:'24.3s',insunits:0});
 assert.equal(bridge.validateConnection(raw,'old').code,'INVALID_RESPONSE');
 assert.equal(bridge.validateConnection({...raw,cadVersion:'24.3\n'},'req').code,'INVALID_RESPONSE');
});
test('length preview converts to meters, deduplicates and validates selection on apply',()=>{
 const line={handle:'A',type:'LINE',length:4000};
 const raw={...base,mode:'length',insunits:4,polygons:[],entities:[line,{...line,handle:'a'},{handle:'B',type:'LINEAR_DIMENSION',length:1500}]};
 const result=bridge.validateLiveResponse(raw,'req','length');
 assert.equal(result.value,5.5);
 assert.deepEqual(result.lines,[{handle:'A',type:'LINE',length:4},{handle:'B',type:'LINEAR_DIMENSION',length:1.5}]);
 assert.throws(()=>bridge.validateLiveResponse({...raw,entities:[line]},'req','length',[],result.selection),/selection changed/);
});
test('on-screen selection revalidation accepts only a document fingerprint and distinct CAD handles',()=>{
 const documentId='A'.repeat(64),selection='b'.repeat(64);
 assert.equal(bridge.lengthSelectionArgument({documentId,handles:['a','10']},selection),`${documentId}:A,10`);
 assert.equal(bridge.lengthSelectionArgument({documentId:'other',handles:['a']},selection),null);
 assert.equal(bridge.lengthSelectionArgument({documentId,handles:['a','A']},selection),null);
 assert.equal(bridge.lengthSelectionArgument({documentId,handles:['a,10']},selection),null);
 assert.equal(bridge.lengthSelectionArgument({documentId,handles:['a']}),null);
});
