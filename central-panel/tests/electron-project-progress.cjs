'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {randomUUID:id}=require('node:crypto'),assert=require('node:assert/strict');
const {projectProgress}=require('../shared/project-progress.cjs');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'dm-progress-'));
app.setPath('userData',profile);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function test(){
 const [p,q,b,z]=[id(),id(),id(),id()];
 const project=(id,name)=>({id,name,parent:null,kind:'project',archived:false});
 const nodes=[project(p,'پروژه نمونه • ساختمان اداری'),project(q,'پروژه دوم'),{...project(z,'قدیمی'),archived:true},
  {...project(b,'بلوک شرقی'),kind:'block',parent:p}];
 const item={id:'A',desc:'آرماتوربندی دیوار برشی',qty:'۱۰۰',price:10000,unit:'کیلوگرم'};
 const contract={id:'C',subject:'اجرای اسکلت بتنی',status:'signed',amount:'۱٬۵۰۰٬۰۰۰',
  items:[item,{id:'B',desc:'قالب‌بندی',qty:50,price:10000,unit:'مترمربع'}],
  addenda:[{amountDelta:100000,dmQuantity:{itemId:'A',delta:10,fromSeq:2}}],
  dmProjectRef:{projectId:p,locationId:b}};
 const approved={id:'s1',contractId:'C',status:'approved',seq:1,
  riz:[{itemId:'A',count:44,dmTakeoffRef:{quantity:44}}],
  dmApprovedPeriod:{version:1,rows:[{item,qty:44,approved:400000,cumApproved:999999}]}};
 const db={dmProjects:{version:1,nodes},settings:{},contractors:[],inquiries:[],
  contracts:[contract,{...contract,id:'D',status:'canceled'},{...contract,id:'E',status:'draft'},
   {...contract,id:'F',dmProjectRef:null},{...contract,id:'G',dmProjectRef:{projectId:q,locationId:q},amount:0,addenda:[],items:[],subject:'دوم'}],
  statements:[approved,{id:'s2',contractId:'C',status:'approved',seq:2,riz:[{itemId:'B',count:50}],overrides:{B:{approved:480000}}},
   {id:'s3',contractId:'C',status:'draft',seq:3,riz:[{itemId:'A',count:80}]}]};
 const original=JSON.stringify(db);
 const result=projectProgress(db),r=result.projects[0].contracts[0];
 assert.equal(JSON.stringify(db),original);
 assert.equal(result.unlinked,1);
 assert.equal(result.projects.length,2);
 assert.equal(result.projects[0].contracts.length,1);
 assert.deepEqual([r.amount,r.gross,r.count,r.location],[1600000,880000,2,'بلوک شرقی']);
 assert.deepEqual(r.rows.map(x=>[x.planned,x.done,x.takeoff]),[[110,44,44],[50,50,null]]);
 const wrong=structuredClone(db);
 wrong.contracts[0].dmProjectRef.locationId=q;
 assert.equal(projectProgress(wrong).projects[0].contracts[0].invalid,true);
 assert.deepEqual(projectProgress({contracts:[],statements:[]}).projects,[]);
 console.log('Project scope, revisions, Persian amounts, approved periods and missing references OK');
 const ledger=require('../desktop/contract-ledger.cjs').createContractLedger(path.join(profile,'pilot-data','contracts','ledger'));
 ledger.handle({op:'save',expected:0,data:original});
 require('../desktop/main.cjs');
 await app.whenReady();
 let w;
 for(let i=0;i<100;i++){
  w=BrowserWindow.getAllWindows().find(x=>x.webContents.getURL().endsWith('/dist/index.html'));
  if(w&&!w.webContents.isLoading()&&await w.webContents.executeJavaScript("!!document.querySelector('.pp-cards')"))break;
  await sleep(100);
 }
 assert(w);
 const run=code=>w.webContents.executeJavaScript(code);
 const info=await run("document.querySelector('.project-progress').innerText");
 assert.match(info,/۵۵٪/);
 await run("document.querySelector('.project-progress summary').click()");
 assert.match(await run("document.querySelector('.pp-table').innerText"),/۴۰٪/);
 for(const width of [850,1366]){
  w.setSize(width,820);await sleep(260);
  const bounds=await run(`(()=>{const el=document.querySelector('.project-progress'),r=el.getBoundingClientRect();return {overflow:el.scrollWidth-el.clientWidth,rect:{x:Math.ceil(r.left),y:Math.ceil(r.top),width:Math.floor(r.width),height:Math.floor(r.height)}}})()`);
  assert(bounds.overflow<=1);
  if(width===1366&&process.env.DM_PROGRESS_IMAGE)fs.writeFileSync(process.env.DM_PROGRESS_IMAGE,(await w.webContents.capturePage(bounds.rect)).toPNG());
 }
 const second=await run(`(()=>{const s=document.querySelector('.pp-bar select');s.selectedIndex=1;s.dispatchEvent(new Event('change'));return document.querySelector('.pp-body').innerText})()`);
 assert(!second.includes('اسکلت')&&second.includes('مبلغ مبنا مثبت نیست'));
 assert.equal(ledger.handle({op:'load'}).data,original);
 console.log('Electron dashboard, isolated selection, widths 850/1366 and unchanged ledger OK');
}
setTimeout(()=>app.exit(2),30000);
test().then(()=>app.exit(0)).catch(e=>{console.error(e);app.exit(1)});
