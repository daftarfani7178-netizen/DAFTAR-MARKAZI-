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
 const work=require('../desktop/team.cjs').createTeam({home:profile,root:profile,catalog:()=>db.dmProjects});
 await work.handle('setup',{name:'مدیر نمونه',password:'fixture-142536'});
 for(const status of ['open','doing','done','open']){
 await work.handle('task',{title:'گزارش '+status,due:'2027-03-02',project:p,status,remind:3,priority:'normal',assignee:work.status().user.id});
 }
 require('../desktop/main.cjs');
 await app.whenReady();
 const win=await wait(()=>BrowserWindow.getAllWindows().find(x=>x.webContents.getURL().endsWith('/dist/index.html')&&!x.webContents.isLoading()));
 const run=code=>win.webContents.executeJavaScript(code);

 win.setContentSize(1460,955);
 await wait(()=>run("!!document.querySelector('.tm-login')"));
 await run("(()=>{const form=document.querySelector('.tm-login');const fields=form.querySelectorAll('input');fields[0].value='مدیر نمونه';fields[1].value='fixture-142536';form.requestSubmit()})()");
 await wait(()=>run("!!document.querySelector('[data-team=tasks]')"));
 await run("document.querySelector('[data-team=tasks]').click()");
 await wait(()=>run("!!document.querySelector('[data-task-state=open]')"));
 const count=()=>run("document.querySelectorAll('.tm-list article').length");
 assert.equal(await count(),4);
 await run("document.querySelector('[data-task-state=open]').click()");
 assert.equal(await count(),2);
 await run("(()=>{let q=document.querySelector('.tm-bar input[type=search]');q.value='doing';q.dispatchEvent(new Event('input'))})()");
 assert.equal(await count(),0);
 await run("document.querySelector('[data-task-state=doing]').click()");
 assert.equal(await count(),1);
 await run("document.querySelector('[data-team=tasks]').click()");
 await run("document.getElementById('theme').click()");
 await run("document.getElementById('theme').click()");
 await run("document.querySelector('[data-route=settings]').click()");
 await wait(()=>run("!!document.querySelector('.office-options select')"));
 await run("(()=>{const x=document.querySelector('.office-options input');x.value='#aa3784';x.dispatchEvent(new Event('change'))})()");
 await run("(()=>{const x=document.querySelector('.office-options select');x.value='minimal';x.dispatchEvent(new Event('change'))})()");
 await sleep(850);
 await win.webContents.reloadIgnoringCache();
 await wait(()=>run("document.documentElement.dataset.tint==='minimal' && document.documentElement.style.getPropertyValue('--office-color')==='#aa3784'"));
 console.log('Task status, search intersection and preference reload passed');
}
test().then(()=>app.exit(0)).catch(e=>{console.error(e);app.exit(1)});
setTimeout(()=>app.exit(2),23000);
