'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {createTeam}=require('../desktop/team.cjs');
const {verifyDecision}=require('../desktop/site-files.cjs');
async function run(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'qc-check-')),project=randomUUID(),password=randomUUID();
 const source=path.join(root,'shop.dwg');
 // Header fixture exercises storage, not geometric DWG parsing.
 fs.writeFileSync(source,'AC1032 synthetic storage fixture');
 const open=()=>createTeam({root,home:root,dialogs:{pick:async()=>source},catalog:()=>({version:1,nodes:[
  {id:project,name:'نمونه',kind:'project',parent:null,archived:false}
 ]})});
 const owner=open(),send=p=>owner.handle('documents',p);
 await owner.handle('setup',{name:'owner',password});
 await owner.handle('user',{name:'approver',password,active:true,role:'planner',projects:[project]});
 const reviewer=open();await reviewer.handle('login',{name:'approver',password});
 const id=send({action:'create',project,location:project,kind:'shop',rev:'A',title:'shop',number:'S-1',description:'first issue'});
 await owner.handle('siteFile',{scope:'document',id,action:'attach',version:1,note:'drawing'});
 const submission={id,action:'submit',version:2,note:'review',reviewers:[reviewer.status().user.id]};
 await verifyDecision(root,owner,submission);send(submission);
 const read=()=>send({action:'list'})[0];
 const dest=path.join(root,'pilot-data','management','evidence',read().files[0].id);
 const decision={id,action:'approve',note:'ok',version:3};
 fs.writeFileSync(dest,'AC1032 synthetic storage fixturE');
 await assert.rejects(verifyDecision(root,reviewer,decision),/یکسان نیست/);
 fs.renameSync(dest,dest+'.hold');
 await assert.rejects(verifyDecision(root,reviewer,decision),{code:'ENOENT'});
 assert.equal(read().status,'pending');
 fs.copyFileSync(source,dest);
 await verifyDecision(root,reviewer,decision);
 reviewer.handle('documents',decision);
 assert.equal(read().status,'approved');
 console.log('Submit and approval verification, same-size tampering, missing and restored drawing OK');
}
run().catch(e=>{console.error(e);process.exitCode=1});
