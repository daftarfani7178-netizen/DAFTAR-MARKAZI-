import test from 'node:test';
import assert from 'node:assert/strict';
import rebar from '../shared/statement-rebar.cjs';
import transfer from '../shared/statement-takeoff.cjs';

const model = transfer.createStatementTakeoff();
const ref = {projectId:'p',locationId:'p'};
const record = {id:'source-12345',kind:'exact',revision:2,
 workbook:{project:'QA',title:'QA',dmProjectRef:ref},
 summary:[{diameter:16,kg:100,orderKg:105},{diameter:20,kg:0,orderKg:0}]};

test('only the current linked exact revision can be proposed',()=>{
 const sources = rebar.exactRebarSources;
 assert.deepEqual(sources([{...record,revision:3,summaryPending:true},record]),[]);
 assert.deepEqual(sources([{...record,kind:'quick'}]),[]);
 assert.deepEqual(sources([{...record,workbook:{}}]),[]);
 assert.equal(sources([record,{...record,revision:1}])[0].revision,2);
});

test('net bar mass follows contract location, unit and duplicate guards',()=>{
 const records = rebar.exactRebarSources([record]);
 const c={id:'c',dmProjectRef:ref,items:[{id:'i',unit:'کیلوگرم'}]};
 const st={id:'s',contractId:'c',status:'draft',riz:[]};
 const db={contracts:[c],statements:[st],dmProjects:{version:1,nodes:[{id:'p',parent:null,archived:false}]}};
 const choices=model.candidates(records,c,db.dmProjects);
 assert.equal(choices.length,1);
 const req={...choices[0],statementId:'s',itemId:'i'};
 assert.throws(()=>model.prepare(db,records,{...req,revision:1},'old'),/مرجع/);
 const row=model.prepare(db,records,req,'row');
 assert.equal(row.count,100);
 assert.equal(row.dmTakeoffRef.recordId,'rebar:source-12345');
 assert.equal(row.dmTakeoffRef.revision,2);
 assert.deepEqual(model.candidates(records,{...c,dmProjectRef:{projectId:'other'}},db.dmProjects),[]);
 c.items[0].unit='تن';
 assert.throws(()=>model.prepare(db,records,req,'row'),/واحد/);
 c.items[0].unit='kg';
 st.riz.push(row);
 assert.throws(()=>model.prepare(db,records,req,'copy'),/قبلاً/);
});
