'use strict';
const assert=require('node:assert/strict');
const engine=require('../shared/exact-geometry.cjs').createExactEngine();
const errors=[];
for(const [method,fields] of Object.entries(engine.fields)){
 const data=Object.fromEntries(fields.map(([key])=>[key,1]));
 Object.assign(data,{length:7,width:4,height:2,diameter:16,angle:90,bends:'40:90',deduct:0.125,solidExtra:0,extent:0.7,spacing:0.1});
 const run=(count,waste)=>engine.calculate({method,count,waste,data,unit:'m'});
 try{
  const a=run(1,0),b=run(17,7.25);
  assert(a.quantity>0);
  assert.equal(b.quantity,a.quantity*17);
  assert(Math.abs(b.withWaste-b.quantity*1.0725)<1e-8);
  if(a.pieces!==null)assert.equal(b.pieces,17*a.pieces);
  if(method==='lineCount')assert.equal(a.pieces,8);
  assert.throws(()=>run(1.3,0));
 }catch(e){errors.push([method,e.message])}
}
assert.deepEqual(errors,[]);
console.log(Object.keys(engine.fields).length,'methods OK');
