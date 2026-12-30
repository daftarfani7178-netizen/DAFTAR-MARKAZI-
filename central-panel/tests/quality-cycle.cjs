'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {randomUUID:id}=require('node:crypto');
const {createTeam}=require('../desktop/team.cjs');
const {report}=require('../desktop/management-reports.cjs');
const home=fs.mkdtempSync(path.join(os.tmpdir(),'dm-qc-'));
const [project,location,other]=[id(),id(),id()];
const catalog=()=>({version:1,nodes:[{id:project,kind:'project',name:'یک',parent:null,archived:false},
 {id:location,kind:'block',parent:project,archived:false,name:'شرقی'},{id:other,kind:'project',name:'دو',parent:null,archived:false}]});
const open=()=>createTeam({home,root:home,catalog,progress:()=>({projects:[]})});
const password='test-phase-seven';
async function test(){
 const admin=open(),run=admin.handle;
 await run('setup',{name:'مدیر',password});
 const roles={};
 for(const role of ['planner','member','viewer']){
  await run('user',{role,projects:[project],active:true,name:role,password});
 }
 for(const role of ['planner','member','viewer']){
  const session=open();await session.handle('login',{name:role,password});roles[role]=session.handle;
 }
 const {planner,member,viewer}=roles;
 const payload={action:'create',project,location,title:'کنترل اجرا',date:'2026-11-01',due:'2026-11-02',ncr:'N-1',assignee:member('status').user.id,
  items:[{criterion:'الف',result:'fail',note:'مشاهده اول'},{criterion:'ب',result:'pass'}]};
 const qc=(h,p={action:'list'})=>h('quality',p);
 for(const change of [{location:other},{project:other},{due:'2026-02-30'},{due:'2026-10-30'},{items:[{criterion:'الف',result:'fail'}]},{items:[{criterion:'الف',result:'na',note:'نامرتبط'}]}])
  assert.throws(()=>qc(planner,{...payload,...change}));
 assert.throws(()=>qc(viewer,payload));assert.throws(()=>qc(member,payload));
 assert.equal(run('list').tasks.length,0);
 qc(run,{...payload,project:other,location:other,items:[{criterion:'تست',result:'pass'}]});
 assert.equal(qc(planner).records.length,0);
 const rid=qc(planner,payload);
 assert.throws(()=>qc(planner,payload));
 const task=planner('list').tasks[0];assert.equal(task.inspection,rid);
 assert.throws(()=>planner('task',{...task,status:'done'}));
 const change=(h,action,version)=>qc(h,{id:rid,version,action,note:'شرح اقدام',assignee:payload.assignee,due:payload.due});
 assert.throws(()=>change(planner,'approve',1));
 change(member,'correct',1);
 assert.throws(()=>change(planner,'approve',1));
 assert.throws(()=>change(member,'approve',2));
 assert.throws(()=>change(viewer,'approve',2));
 change(planner,'return',2);
 assert.equal(member('list').tasks[0].status,'open');
 change(member,'correct',3);change(planner,'approve',4);
 assert.equal(member('list').tasks[0].status,'done');
 assert.throws(()=>change(planner,'assign',5));
 const again=open();await again.handle('login',{name:'planner',password});
 const [r]=qc(again.handle).records;
 assert.equal(r.status,'closed');assert.equal(r.events.length,5);assert.match(r.site,/شرقی/);
 const rows=await report(again,{type:'NCR',query:'N-1'});
 assert.equal(rows.total,1);assert.equal(rows.rows[0][6],'بسته');
 console.log('QC scope, rejected inputs, task lock, rework, permissions, reopen and NCR report OK');
}
test().catch(e=>{console.error(e);process.exitCode=1});
