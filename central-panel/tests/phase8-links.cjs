'use strict';
const assert=require('node:assert/strict');
const {materials,stockProject}=require('../shared/project-management.cjs');
const {number,round}=require('../shared/project-progress.cjs');
const f=require('../shared/statement-finance.cjs').createStatementFinance({parseNum:number,round});
const c={id:'x',items:[{id:'i',qty:30,price:200}]};
const a={id:'a',contractId:c.id,status:'approved',seq:1,riz:[{itemId:'i',count:2}]};
const b={...a,id:'b',seq:2};
const frozen={...a,dmApprovedPeriod:{version:1,...f.calc(c,a,[a])}};
assert.equal(f.cumulative(c,[frozen,b]).approved,800);
assert.equal(f.calc(c,b,[frozen,b]).prevGross,400);
for(const bad of [{...b,seq:'۱'},{...b,id:'a'}]){
 assert.throws(()=>f.cumulative(c,[a,bad]),/تکراری/);
 assert.throws(()=>f.calc(c,b,[a,bad]),/تکراری/);
}
const row=frozen.dmApprovedPeriod.rows[0];
for(const rows of [[row,row],[{...row,approved:'400'}],[{...row,qty:null}]]){
 const bad={...a,dmApprovedPeriod:{version:1,rows}};
 assert.throws(()=>f.calc(c,b,[bad,b]),/تأییدشده/);
}
const catalog={nodes:[{id:'A',parent:null},{id:'B',parent:null},{id:'floor',parent:'B'}]};
const items=[{code:'1',name:'bar',unit:'kg',qty:2}];
const order={id:'o',items,dmProjectRef:{projectId:'A'}};
const receipt={orderId:'o',items};
const bad={...receipt,dmProjectRef:{projectId:'A',locationId:'floor'}};
const db={orders:[order],arrivals:[bad,receipt],usages:[]};
const resolve=stockProject(db,catalog);
assert.equal(resolve(bad,'arrivals'),false);
assert.equal(resolve(receipt,'arrivals'),'A');
assert.equal(resolve({},'orders'),null);
const report={projects:[{id:'A'},{id:'B'}]};
materials(report,db,catalog);
assert.equal(report.unlinkedStock,1);
assert.equal(report.projects[0].stock[0].arrived,2);
assert.equal(report.projects[1].stock.length,0);
const start=process.cpuUsage(),t=performance.now();
db.arrivals=Array(100000).fill(receipt);
materials(report,db,catalog);
assert.equal(report.projects[0].stock[0].remaining,-199998);
console.log('links OK',performance.now()-t,process.cpuUsage(start),process.resourceUsage().maxRSS);
