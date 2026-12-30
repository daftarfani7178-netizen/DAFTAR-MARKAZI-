'use strict';
const assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {projectProgress}=require('../shared/project-progress.cjs');
const {management}=require('../shared/project-management.cjs');
const [a,b]=[randomUUID(),randomUUID()];
const dmProjects={version:1,nodes:[a,b].map((id,i)=>({id,name:'office'+i,kind:'project',parent:null,archived:false}))};
const item={id:'i',unit:'m',price:100,qty:100};
const c={id:'c',amount:10000,items:[item],status:'signed',dmProjectRef:{projectId:a}};
const s={id:'s',status:'approved',seq:1,date:'1405/08/09',contractId:'c',riz:[{itemId:'i',count:10}]};
const line={item,qty:10,approved:1000};
const clean={...c,id:'clean',dmProjectRef:{projectId:b}};
for(const [contracts,statements] of [
 [[c,c],[s]],[[c],[s,s]],[[c],[s,{...s,id:'s2',seq:'۱'}]],
 [[c],[{...s,dmApprovedPeriod:{version:1,rows:[line,line]}}]],
 [[c],[{...s,dmApprovedPeriod:{version:1,rows:[{...line,approved:' '}]}}]]
]){
 const db={dmProjects,contracts:[...contracts,clean],statements:[...statements,{...s,contractId:'clean',id:'separate'}]};
 const [x,y]=projectProgress(db).projects;management(x);management(y);
 assert(x.contracts.every(k=>k.invalid&&k.gross===undefined));
 assert.equal(x.physical,null);assert.equal(x.trend,null);
 assert.equal(y.contracts[0].gross,1000);
}
const sharedId=projectProgress({dmProjects,contracts:[c,{...clean,id:'c'}],statements:[s]});
assert(sharedId.projects.every(p=>p.contracts[0].invalid));
console.log('Duplicate IDs across and within projects, localized period conflicts, frozen rows and isolation OK');
