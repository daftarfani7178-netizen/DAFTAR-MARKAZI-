'use strict';
// Synthetic, read-only comparison of the previous repeated parse path and cached status path.
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const {createWorkItems}=require('../desktop/work-items.cjs');
(async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'dm-work-benchmark-'));
 try{
  const dir=path.join(root,'rebar-grid-store');await fs.mkdir(dir);
  const book={recordId:'a',title:'Benchmark',sheets:[{cells:Array.from({length:2000},()=>Array(40).fill('1234.56'))}]};
  const records=Array.from({length:48},(_,i)=>({id:i===0?'a':'r'+i,kind:'exact',workbook:book}));
  const bp=path.join(dir,'dm-grid-rebar-v1.json'),lp=path.join(dir,'dm-takeoff-library-rebar-v1.json');
  await fs.writeFile(bp,JSON.stringify(book));await fs.writeFile(lp,JSON.stringify(records));
  const baseline=async()=>{const b=JSON.parse(await fs.readFile(bp,'utf8')),l=JSON.parse(await fs.readFile(lp,'utf8'));return l.filter(x=>x.kind==='exact'&&x.id===b.recordId).some(x=>JSON.stringify(x.workbook)===JSON.stringify(b))?[]:['rebar:current']};
  const service=createWorkItems(root);
  const run=async(fn,n)=>{const times=[];for(let i=0;i<n;i++){const start=performance.now();assert.deepEqual(await fn(),[]);times.push(performance.now()-start)}return times.sort((a,b)=>a-b)};
  const before=await run(baseline,7),cold=await run(()=>service.list(),1),warm=await run(()=>service.list(),20);
  console.log('WORK_ITEMS_BENCH '+JSON.stringify({platform:process.platform,libraryMiB:+((await fs.stat(lp)).size/1048576).toFixed(2),beforeMedianMs:+before[3].toFixed(2),afterColdMs:+cold[0].toFixed(2),afterWarmMedianMs:+warm[10].toFixed(2),afterWarmP95Ms:+warm[18].toFixed(2)}));
 }finally{await fs.rm(root,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
