'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {siteFile}=require('../desktop/site-files.cjs');
const {number}=require('../shared/project-progress.cjs');
const {calculate}=require('../shared/exact-geometry.cjs').createExactEngine();
for(const n of ['۳,۵','۱ ۲','0x20','1,000٬123'])assert.throws(()=>number(n));
assert.equal(number('−۲٬۵۰۰٬۳۲۱٫۷'),-2500321.7);
const run=(method,data)=>calculate({method,data,count:1,waste:0});
assert.throws(()=>run('lengthMass',{length:'0b11',mass:2}));
const rib={length:6,width:3,height:.4,topping:.1,nx:2,ny:3,wx:.15,wy:.2,deduct:.2,solidExtra:.05};
assert.throws(()=>run('ribbed',{...rib,wx:0}));
assert(Math.abs(run('ribbed',rib).quantity-2.676)<1e-10);
const bend={straight:4,radius:100,diameter:12,mass:1,extra:.1,angle:270};
assert.throws(()=>run('bent',{...bend,angle:361}));
assert(Math.abs(run('bent',bend).quantity-(4.1+.15*Math.PI))<1e-10);
async function test(){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'office-bound-'));
 try{
  const source=path.join(root,'sample.dwg'),out=path.join(root,'export.dwg');
  await fs.writeFile(source,'AC1032 synthetic');
  const record={id:'x',project:'A',owner:'p',status:'draft',events:[],version:1};
  const actor={id:'p',role:'planner',name:'planner'};
  const ctx={actor,ids:new Set(['A']),state:{siteDocuments:[record]}};
  const dialogs={pick:async()=>source};
  const call=p=>siteFile({root,read:()=>structuredClone(ctx),dialogs,save:s=>ctx.state=s},{scope:'document',id:'x',note:'fixture',...p});
  const dir=path.join(root,'pilot-data','management');
  await fs.mkdir(path.dirname(dir));
  const other=path.join(root,'external');
  await fs.mkdir(other);
  await fs.symlink(other,dir,'junction');
  await assert.rejects(call({action:'attach',version:1}),/مسیر پیوست/);
  assert.deepEqual(await fs.readdir(other),[]);
  await fs.unlink(dir);
  await call({action:'attach',version:1});
  const r=ctx.state.siteDocuments[0],file=r.files[0].id;
  for(const change of [()=>r.version++,()=>actor.id='other',()=>ctx.ids.clear()]){
   dialogs.save=async()=>{change();return out};
   await assert.rejects(call({action:'export',file}));
   await assert.rejects(fs.access(out),{code:'ENOENT'});
  }
  console.log('Numeric boundaries and evidence scope changes OK');
 }finally{await fs.rm(root,{recursive:true,force:true})}
}
test().catch(e=>{console.error(e);process.exitCode=1});
