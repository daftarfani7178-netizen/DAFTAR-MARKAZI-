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
 const root=name=>path.join(profile,'pilot-data',name,'ledger');
 const ledger=require('../desktop/contract-ledger.cjs').createContractLedger(root('contracts'));
 ledger.handle({op:'save',expected:0,data:JSON.stringify(db)});
 require('../desktop/main.cjs');
 await app.whenReady();
 const win=await wait(()=>BrowserWindow.getAllWindows().find(x=>x.webContents.getURL().endsWith('/dist/index.html')&&!x.webContents.isLoading()));
 const run=code=>win.webContents.executeJavaScript(code);
 const click=sel=>run('document.querySelector('+JSON.stringify(sel)+').click()');
 await wait(()=>run("document.querySelectorAll('.sys-bars button').length===3"));
 await click('.sys-bars button');
 assert.ok(await run("!!document.querySelector('.pp-body details[open]')"));
 assert.equal(await run("document.querySelectorAll('.module-card').length"),0);
 await click('.sys-key:last-child');
 assert.equal(await run("document.querySelector('.page:not([hidden]) .sys-top select').value"),'unknown');
 assert.equal(await run("document.querySelectorAll('.page:not([hidden]) .sys-row').length"),8);
 await run("const filter=document.querySelector('.page:not([hidden]) .sys-top select');filter.value='all';filter.dispatchEvent(new Event('change'))");
 assert.equal(await run("document.querySelectorAll('.page:not([hidden]) .sys-row').length"),9);
 assert.ok(await run("document.getAnimations().some(a=>a.effect.getTiming().duration===600)"));
 await run("let q=document.querySelector('.page:not([hidden]) .sys-top input');q.value='انبار';q.dispatchEvent(new Event('input'))");
 assert.equal(await run("document.querySelectorAll('.page:not([hidden]) .sys-row').length"),1);
 await click('#nav [data-route=correspondence]');
 await wait(()=>run("document.querySelector('.pilot-page:not([hidden]) .pilot-status')?.textContent.includes('مستقل')"));
 await click('.pilot-page:not([hidden]) .pilot-sections button:first-child');
 const child=await wait(()=>require('electron').webContents.getAllWebContents().find(x=>x.getType()==='window'&&x!==win.webContents&&x.getURL().includes('index.html')&&!x.isLoading()&&decodeURI(x.getURL()).includes('7-')));
 await wait(()=>child.executeJavaScript("!!document.querySelector('#dm-discipline')"));
 assert.ok(await child.executeJavaScript("let s=document.querySelector('#dm-discipline');s.selectedIndex=1;s.onchange();document.querySelectorAll('.sec')[24].style.display==='none'"));
 console.log('PASS bars, drilldown, transitions, system filter, correspondence, permit');
}
test().then(()=>app.exit(0)).catch(e=>{console.error(e);app.exit(1)});
setTimeout(()=>app.exit(2),23000);
