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
 const p=id(),ref={projectId:p,locationId:p};
 const s={id:'s',status:'approved',seq:3,contractId:'c',riz:[{itemId:'i',count:2}]};
 const db={settings:{},dmProjects:{version:1,nodes:[{id:p,name:'QA',parent:null,kind:'project',archived:false}]},inquiries:[],contractors:[],
 contracts:[{id:'c',status:'signed',dmProjectRef:ref,amount:500,items:[{id:'i',unit:'m',qty:5,price:100}]}],
 statements:[s,{...s,id:'other',seq:'۳'}]};
 const stock={v:2,settings:{},materials:[],arrivals:[],usages:[],orders:[{id:'o',dmProjectRef:ref,
 items:Array.from({length:5000},(_,i)=>({name:'X',code:'A',unit:'kg',qty:i+1}))}]};
 const root=name=>path.join(profile,'pilot-data',name,'ledger');
 const ledger=require('../desktop/contract-ledger.cjs').createContractLedger(root('contracts'));
 const inv=require('../desktop/warehouse-ledger.cjs').createWarehouseLedger(root('warehouse'));
 for(const [target,fixture] of [[ledger,db],[inv,stock]])target.handle({op:'save',expected:0,data:JSON.stringify(fixture)});
 require('../desktop/main.cjs');
 await app.whenReady();
 const win=await wait(()=>BrowserWindow.getAllWindows().find(x=>x.webContents.getURL().endsWith('/dist/index.html')&&!x.webContents.isLoading()));
 const run=code=>win.webContents.executeJavaScript(code);
 const result=await run('window.centralPanel.projectProgress()');
 assert(result.projects[0].contracts[0].invalid);
 const out=await run("window.centralPanel.team('report',{type:'سفارش',offset:4999})");
 assert.equal(out.total,5000);assert.equal(out.rows.length,1);assert(!out.all);
 console.log('Localized sequence conflict and warehouse report IPC OK');
 const status=await run('window.centralPanel.centralStatus(true)');
 assert.equal(status.sources,10);assert.equal(status.failed.length,0);
 console.log('All ten sources registered without sync errors');
}
setTimeout(()=>app.exit(2),30000);
test().then(()=>app.exit(0)).catch(e=>{console.error(e);app.exit(1)});
