'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {createTeam}=require('../desktop/team.cjs');
const {report,workbook}=require('../desktop/management-reports.cjs');
const home=fs.mkdtempSync(path.join(os.tmpdir(),'dm-team-'));
const nodes=['a','b'].map(id=>({id,name:'پروژه '+id,kind:'project'}));
const open=()=>createTeam({home,root:home,catalog:()=>({nodes}),progress:()=>({projects:nodes.map(p=>({...p,contracts:[],parties:[],stock:[]}))}),extra:async()=>({rows:[],warnings:[]})});
const password='qa password 1405';
async function test(){
 const root=open(),admin=root.handle;
 const task={project:'a',title:'کنترل ۱۲۳',priority:'normal',due:'2027-02-12',remind:1,status:'open',assignee:'local'};
 admin('task',task);
 await admin('setup',{name:'مدیر',password});
 assert.equal(admin('list').tasks[0].assignee,admin('status').user.id);
 const users={};
 for(const role of ['planner','member','viewer']){
  await admin('user',{name:role,password,projects:['a'],active:true,role});
  users[role]=admin('list').users.find(x=>x.role===role);
 }
 assert(!JSON.stringify(admin('list')).includes('hash'));
 const first=admin('list').users[0];
 await assert.rejects(admin('user',{...first,active:false}));
 admin('task',{...task,project:'b',title:'محرمانه'});
 const login=async name=>{
  const team=open();
  assert(!team.admin());assert.throws(()=>team.handle('list'));
  await team.handle('login',{name,password});return team.handle;
 };
 const plan=await login('planner');
 assert.throws(()=>plan('task',{...task,project:'b'}));
 await assert.rejects(plan('user',{...users.planner,role:'admin'}));
 plan('task',{...task,assignee:users.member.id});
 const member=await login('member');
 const list=member('list');assert.equal(list.tasks.length,1);
 const t=list.tasks[0];assert.throws(()=>member('reports'));assert.throws(()=>member('task',task));
 member('read',{...t,reason:'soon'});assert.equal(member('list').read.length,1);
 member('task',{...t,title:'attempt',status:'doing'});
 assert.equal(member('list').tasks[0].title,task.title);
 assert.equal(member('list').read.length,0);
 assert.throws(()=>plan('task',t));
 const view=await login('viewer');
 assert.throws(()=>view('task',task));
 assert.equal(view('list').projects.length,1);
 const query=await report({handle:view},{query:'123',columns:[0,1,2]});
 assert.equal(query.total,2);assert.equal(query.header.length,3);
 assert.equal((await report({handle:view},{query:'محرمانه'})).total,0);
 const bytes=workbook(query,'Tahoma');
 assert.equal(Buffer.from(bytes.slice(0,2)).toString(),'PK');
 if(process.env.DM_TEAM_OUTPUT)fs.writeFileSync(process.env.DM_TEAM_OUTPUT,bytes);
 await admin('user',{...users.member,active:false});
 await assert.rejects(open().handle('login',{name:'member',password}));
 console.log('Role boundaries, stale edits, local migration, alert receipts, normalized search, filtered Excel, disabled login OK');
}
test().catch(e=>{console.error(e);process.exitCode=1});
