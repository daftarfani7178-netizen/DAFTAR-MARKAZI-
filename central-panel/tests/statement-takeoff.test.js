import test from 'node:test';
import assert from 'node:assert/strict';
import model from '../shared/statement-takeoff.cjs';
const m=model.createStatementTakeoff();
const dmProjects={version:1,nodes:[{id:'p',parent:null,archived:false},{id:'b',parent:'p',archived:false},{id:'f',parent:'b',archived:false},{id:'x',parent:null,archived:false}]};
const c={id:'c',dmProjectRef:{projectId:'p',locationId:'b'},items:[{id:'i',unit:'متر مربع',price:10},{id:'kg',unit:'کیلوگرم'}]};
const s={id:'s',contractId:'c',status:'draft',riz:[]};
const db={dmProjects,contracts:[c],statements:[s]};
const record={id:'r',revision:2,dmProjectRef:{projectId:'p',locationId:'f'},rows:[{label:'سطح خالص',kind:'net',unit:'m²',value:12.3456},{label:'پرت',kind:'waste',unit:'m²',value:1}]};
const q=m.candidates([record],c,dmProjects)[0],request={statementId:'s',itemId:'i',recordId:'r',revision:2,index:0,key:q.key};
test('explicit linked takeoff import uses matching unit and fixed revision snapshot',()=>{
 const row=m.prepare(db,[record],request,'new');assert.equal(row.count,12.346);assert.equal(row.unit,'متر مربع');assert.equal(row.dmTakeoffRef.value,12.3456);assert.equal(row.dmTakeoffRef.revision,2);
 assert.equal(m.candidates([record],c,dmProjects).length,1);assert.equal(s.riz.length,0);
});
test('reject wrong units, changed revision, wrong project, archived location, duplicates and approved statements',()=>{
 assert.throws(()=>m.prepare(db,[record],{...request,itemId:'kg'},'new'),/واحد/);
 assert.throws(()=>m.prepare(db,[{...record,revision:3}],request,'new'),/مرجع/);
 assert.equal(m.candidates([{...record,dmProjectRef:{projectId:'x',locationId:'x'}}],c,dmProjects).length,0);
 assert.equal(m.candidates([record],c,{nodes:dmProjects.nodes.map(n=>n.id==='f'?{...n,archived:true}:n)}).length,0);
 assert.throws(()=>m.prepare({...db,statements:[s,{...s,id:'prior',riz:[m.prepare(db,[record],request,'old')]}]},[record],request,'new'),/قبلاً/);
 assert.throws(()=>m.prepare({...db,statements:[{...s,status:'approved'}]},[record],request,'new'),/در جریان/);
});
