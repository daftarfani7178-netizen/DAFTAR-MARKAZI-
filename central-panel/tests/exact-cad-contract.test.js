import test from 'node:test';
import assert from 'node:assert/strict';
import cad from '../shared/exact-cad-contract.cjs';
const {measure}=cad.createCadContract();
const base={version:1,requestId:'r1',documentId:'test-dwg',status:'done',mode:'area',insunits:4,entities:[{handle:'A',type:'LWPOLYLINE',closed:true,area:12000000}]};
test('CAD converts mm squared and deduplicates matching handles',()=>{
 const r=measure({...base,entities:[...base.entities,{...base.entities[0],handle:'a'}]},{requestId:'r1',documentId:'test-dwg',mode:'area'});
 assert.ok(Math.abs(r.value-12)<1e-9);assert.equal(r.uniqueCount,1);assert.equal(r.duplicateCount,1);
});
test('CAD requires explicit net area for overlapping or nested surfaces',()=>{
 const raw={...base,insunits:6,entities:[{handle:'A',type:'REGION',closed:true,area:16},{handle:'B',type:'REGION',closed:true,area:16}]};
 assert.throws(()=>measure(raw));assert.equal(measure({...raw,areaResult:{method:'cad-boolean-net',handles:['A','B'],netArea:24}}).value,24);
 assert.throws(()=>measure({...raw,areaResult:{method:'verified-disjoint',handles:['A','B'],netArea:24}}));
 assert.throws(()=>measure({...raw,areaResult:{method:'cad-boolean-net',handles:['A','C'],netArea:24}}));
});
test('CAD rejects stale responses, open curves, angles and ambiguous units',()=>{
 assert.throws(()=>measure(base,{requestId:'old',documentId:'test-dwg',mode:'area'}));
 assert.throws(()=>measure({...base,entities:[{...base.entities[0],closed:false}]}));
 assert.throws(()=>measure({...base,insunits:0}));assert.ok(Math.abs(measure({...base,insunits:0,confirmedMetersPerUnit:.001}).value-12)<1e-9);
 assert.throws(()=>measure({...base,mode:'length',entities:[{handle:'A',type:'ANGULAR_DIMENSION',length:90}]}));
 assert.throws(()=>measure({...base,entities:[...base.entities,{...base.entities[0],area:2}]}));
});
test('CAD length units and empty/cancelled selection',()=>{
 assert.equal(measure({...base,mode:'length',insunits:5,entities:[{handle:'B',type:'LINE',length:700}]}).value,7);
 assert.equal(measure({...base,status:'cancelled',entities:[]}).status,'cancelled');
 assert.throws(()=>measure({...base,status:'cancelled'}));
});
