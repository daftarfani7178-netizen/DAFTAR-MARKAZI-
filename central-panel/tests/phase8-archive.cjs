'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const {archive,activeRoot}=require('../desktop/central-archive.cjs');
const {createCentralStore}=require('../desktop/central-store.cjs');
const {createGridStorage}=require('../desktop/grid-storage.cjs');
const {createTeam}=require('../desktop/team.cjs');
const {keys}=require('../desktop/management-archive.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'dm-roundtrip-'));
const project=randomUUID(),catalog=()=>({version:1,nodes:[{id:project,kind:'project',name:'test',parent:null,archived:false}]});
const dir=r=>path.join(r,'pilot-data','management');
const sha=b=>createHash('sha256').update(b).digest('hex');
const original=path.join(root,'example.dwg');
const bytes=Buffer.alloc(3*1024*1024+127,12);bytes.write('AC1032');bytes[bytes.length-1]=23;
fs.writeFileSync(original,bytes);
function host(){
 const r=activeRoot(root),central=createCentralStore(r),a=archive(root,central);
 const weights=central.watch(createGridStorage(dir(r),new Map([[keys[1],16]])),[keys[1]]);
 const t=createTeam({home:root,root:r,catalog,watchWork:w=>central.watch(w,[keys[0]]),dialogs:{pick:async()=>original}});
 return {r,central,a,weights,t};
}
async function test(){
 let ctx=host();
 const first=ctx.t.handle;
 const pass=randomUUID();
 await first('setup',{name:'test',password:pass});
 const accounts=fs.readFileSync(path.join(dir(root),'office-users-v1.json'));
 const qc=first('quality',{action:'create',project,location:project,area:'east',title:'test',date:'2026-12-01',due:'2026-12-02',
  items:[{criterion:'test',result:'fail',note:'repair'}],assignee:'local'});
 const plan=JSON.stringify([[project,{version:1,values:[['line',37]]}]]);
 ctx.weights.handle({op:'set',key:keys[1],value:plan});
 await first('siteFile',{scope:'inspection',id:qc,action:'attach',note:'site',version:1});
 const rec=first('quality',{action:'list'}).records[0],id=rec.files[0].id;
 const evidence=r=>path.join(dir(r),'evidence',id);
 const legacyStore=createGridStorage(path.join(root,'total-takeoff-store'));
 ctx.central.watch(legacyStore,['dm-total-takeoff-v1']);
 legacyStore.handle({op:'set',key:'dm-total-takeoff-v1',value:'{"version":1,"records":[]}'});
 ctx.a.automatic(ctx.central.status());
 const auto=ctx.a.list()[0],backupDir=path.join(root,'central-backups');
 const db=new DatabaseSync(path.join(backupDir,auto),{readOnly:true});
 assert.equal(db.prepare('SELECT count(*) n FROM site_evidence').get().n,4);
 assert(!db.prepare('SELECT source FROM snapshots').all().some(s=>s.source.includes('user')));
 db.close();
 const workPath=path.join(dir(root),'office-tasks-v1.json');
 const current=fs.readFileSync(workPath);
 fs.renameSync(evidence(root),original+'.held');
 assert.throws(()=>ctx.a.backup(),/MISSING_EVIDENCE/);
 ctx.a.restore(auto);
 ctx.central.close();
 ctx=host();
 assert.notEqual(ctx.r,root);
 assert.deepEqual(fs.readFileSync(evidence(ctx.r)),bytes);
 assert.deepEqual(fs.readFileSync(path.join(dir(ctx.r),'office-tasks-v1.json')),current);
 assert.deepEqual(fs.readFileSync(path.join(dir(root),'office-users-v1.json')),accounts);
 assert.throws(()=>ctx.t.handle('list'));
 await ctx.t.handle('login',{name:'test',password:pass});
 assert.equal(ctx.t.handle('list').tasks[0].inspection,qc);
 assert.equal(ctx.weights.handle({op:'get',key:keys[1]}),plan);
 console.log('Auto snapshot, chunk recovery, QC-task linkage, roles retained and weights OK');
 const copy=path.join(root,'fixture.sqlite');
 function fixture(sql){
  fs.copyFileSync(path.join(backupDir,auto),copy);
  const d=new DatabaseSync(copy);d.exec(sql);d.close();
  const name=Date.now()+'-manual-'+sha(fs.readFileSync(copy))+'.sqlite';
  fs.renameSync(copy,path.join(backupDir,name));return name;
 }
 const bad=fixture('DELETE FROM site_evidence WHERE seq=1');
 assert.throws(()=>ctx.a.restore(bad),/DAMAGED_EVIDENCE/);
 assert.equal(activeRoot(root),ctx.r);
 const old=fixture("DROP TABLE site_evidence; DELETE FROM snapshots WHERE source IN ('office-tasks-v1','project-weights-v1')");
 ctx.a.restore(old);ctx.central.close();
 const restored=activeRoot(root);
 assert.deepEqual(fs.readFileSync(evidence(restored)),bytes);
 assert.deepEqual(fs.readFileSync(path.join(dir(restored),'office-tasks-v1.json')),current);
 assert.equal(fs.readFileSync(path.join(dir(restored),'project-weights-v1.json'),'utf8'),plan);
 console.log('Damaged chunk rejected without activation; old schema retains work and evidence OK');
}
test().catch(e=>{console.error(e);process.exitCode=1});
