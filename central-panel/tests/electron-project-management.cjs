'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {randomUUID:id}=require('node:crypto'),assert=require('node:assert/strict');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'dm-management-'));
app.setPath('userData',profile);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(read){
 for(let i=0;i<120;i++){const v=await read();if(v)return v;await sleep(80)}
 throw Error('Expected dashboard state did not appear');
}
async function test(){
 const p=id(),q=id(),ref={projectId:p,locationId:p},other={projectId:q,locationId:q};
 const nodes=[p,q].map((id,i)=>({id,name:i?'کارگاه دوم':'پروژهٔ نمونه • برج اداری',parent:null,kind:'project',archived:false}));
 const db={settings:{},dmProjects:{version:1,nodes},inquiries:[],contractors:[{id:'a',name:'اجرای سازه'},{id:'b',name:'تأسیسات'}],
 contracts:[],statements:[]};
 for(const [i,name] of ['آرماتوربندی','قالب‌بندی','لوله‌کشی'].entries()){
  const price=[300,100,100][i],contractId='c'+i;
  db.contracts.push({id:contractId,status:'signed',contractorId:i===2?'b':'a',dmProjectRef:ref,amount:100*price,subject:name,
   items:[{id:'same',desc:name,qty:100,price,unit:['کیلوگرم','مترمربع','متر'][i]}]});
  db.statements.push({id:'s'+i,seq:1,status:'approved',contractId,riz:[{itemId:'same',count:[50,120,20][i]}]});
 }
 const mat=(qty,unit='کیلوگرم')=>({name:'میلگرد',code:'۰۱',qty,unit});
 const stock={v:2,settings:{},materials:[],orders:[{id:'order',items:[mat(200),mat(1,'تن')],dmProjectRef:ref},{id:'other',items:[mat(25)],dmProjectRef:other}],
 arrivals:[{id:'linked',orderId:'order',items:[mat(120)]},{id:'no-link',orderNo:'order',items:[mat(12)]}],
 usages:[{...mat(40),id:'u',dmProjectRef:ref},{...mat(10),id:'uq',dmProjectRef:other}]};
 const trendOnly=process.argv.includes('--trend');
 if(trendOnly){
  db.statements[0].date='۱۴۰۵/۰۹/۱۲';
  db.statements[1].date={jy:1405,jm:8,jd:4};
  db.statements[2].date='1405/09/15';
  db.statements.push({id:'adjust',contractId:'c1',seq:2,status:'approved',date:'1405/10/04',riz:[{itemId:'same',count:-30}]});
 }
 const root=name=>path.join(profile,'pilot-data',name,'ledger');
 const ledger=require('../desktop/contract-ledger.cjs').createContractLedger(root('contracts'));
 const inv=require('../desktop/warehouse-ledger.cjs').createWarehouseLedger(root('warehouse'));
 for(const [target,fixture] of [[ledger,db],[inv,stock]])target.handle({op:'save',expected:0,data:JSON.stringify(fixture)});
 require('../desktop/main.cjs');
 await app.whenReady();
 const win=await wait(()=>BrowserWindow.getAllWindows().find(x=>x.webContents.getURL().endsWith('/dist/index.html')&&!x.webContents.isLoading()));
 const run=code=>win.webContents.executeJavaScript(code);
 await wait(()=>run("document.querySelectorAll('.pp-party').length===2"));
 const read=()=>run('window.centralPanel.projectProgress()');
 if(trendOnly){
  const report=(await read()).projects[0];
  assert.deepEqual(report.trend.map(m=>[m.month,m.gross,m.physical,m.financial]),[['1405/08',12000,20,24],['1405/09',29000,54,58],['1405/10',26000,52,52]]);
  assert.equal(report.physical,report.trend.at(-1).physical);
  await run("document.querySelector('.pp-switch button:last-child').click()");
  assert.equal(await run("document.querySelectorAll('.pp-trend tbody tr').length"),3);
  assert.match(await run("document.querySelector('.pp-trend').innerText"),/۱۴۰۵[/]۱۰/);
  await capture('trend');
  const change=ledger.handle({op:'load'});
  delete db.statements[0].date;
  ledger.handle({op:'save',expected:change.rev,data:JSON.stringify(db)});
  assert.equal((await read()).projects[0].trend,null);
  console.log('Monthly chart: mixed date formats, out-of-order periods, grouped month, corrections and missing date OK');
  return;
 }
 const onlyWeights=process.argv.includes('--weights');
 if(!onlyWeights){
 const result=await read(),first=result.projects[0];
 assert.equal(first.physical,54);
 assert.deepEqual(first.parties.map(g=>[g.size,g.gross,g.physical]),[[2,27000,62.5],[1,2000,20]]);
 assert.equal(result.unlinkedStock,1);
 assert.equal(first.stock.length,2);
 const kg=first.stock.find(r=>r.unit==='کیلوگرم');
 assert.deepEqual([kg.ordered,kg.arrived,kg.consumed,kg.onSite,kg.remaining],[200,120,40,80,80]);
 assert.equal(result.projects[1].stock[0].onSite,-10);
 console.log('Weighted cost, overrun cap, contractor grouping, stock origin and per-unit balance OK');
 }
 const tab=i=>run("document.querySelectorAll('.pp-switch button')["+i+"].click()");
 async function capture(name){
  if(!process.env.DM_REPORT_DIR)return;
  await sleep(240);
  const rect=await run(`(()=>{const r=document.querySelector('.project-progress').getBoundingClientRect();return {x:Math.ceil(r.x),y:Math.ceil(r.y),width:Math.floor(r.width),height:Math.floor(r.height)}})()`);
  fs.writeFileSync(path.join(process.env.DM_REPORT_DIR,name+'.png'),(await win.webContents.capturePage(rect)).toPNG());
 }
 if(!onlyWeights){
 await capture('contractors');
 await tab(1);
 assert.match(await run("document.querySelector('.pp-table').innerText"),/۸۰/);
 await capture('materials');
 }
 await tab(2);
 const input=items=>run(`(()=>{const a=[...document.querySelectorAll('.pp-table input')];a.forEach((f,i)=>f.value=${JSON.stringify(items)}[i]);a[0].dispatchEvent(new Event('input'));return document.querySelector('.pp-report button').disabled})()`);
 if(!onlyWeights)assert.equal(await input([0,0,0]),true);
 assert.equal(await input(['۲','۱','۷']),false);
 if(!onlyWeights)await capture('weights');
 await run("document.querySelector('.pp-report button').click()");
 await wait(()=>run("document.querySelector('.pp-card:last-child strong')?.textContent==='۳۴٪'"));
 const saved=(await read()).projects[0];
 assert.equal(saved.version,1);
 assert.equal(saved.mode,'manual');
 assert.equal(saved.physical,34);
 assert.equal(saved.parties[0].physical.toFixed(2),'66.67');
 const save=(version,values)=>run('window.centralPanel.saveProjectWeights('+JSON.stringify(p)+','+version+','+JSON.stringify(values)+')');
 await assert.rejects(save(0,null));
 await assert.rejects(save(1,[['wrong',-1]]));
 assert.equal((await read()).projects[0].physical,34);
 console.log('Manual Persian weights, rejected invalid and stale writes, readback OK');
 const current=ledger.handle({op:'load'});
 db.contracts[0].items.push({id:'new',qty:10,price:500,desc:'ردیف جدید'});
 ledger.handle({op:'save',expected:current.rev,data:JSON.stringify(db)});
 const changed=(await read()).projects[0];
 assert.equal(changed.mode,'stale');
 assert.equal(changed.physical,null);
 assert.equal((await save(1,null)).projects[0].mode,'cost');
 assert.equal(inv.handle({op:'load'}).data,JSON.stringify(stock));
 console.log('Stale manual plan after item addition, reset and warehouse preservation OK');
}
setTimeout(()=>app.exit(2),30000);
test().then(()=>app.exit(0)).catch(e=>{console.error(e);app.exit(1)});
