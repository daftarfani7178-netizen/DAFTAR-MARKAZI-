'use strict';
const {app,BrowserWindow,dialog}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'dm-site-ui-'));
app.setPath('userData',profile);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(check){
 for(let i=0;i<90;i++){const v=await check();if(v)return v;await sleep(80)}
 throw Error(String(check));
}
async function test(){
 const id=randomUUID(),catalog={version:1,nodes:[{id,name:'پروژهٔ آزمایشی',kind:'project',archived:false,parent:null}]};
 const ledger=require('../desktop/contract-ledger.cjs').createContractLedger(path.join(profile,'pilot-data','contracts','ledger'));
 ledger.handle({op:'save',expected:0,data:JSON.stringify({dmProjects:catalog,settings:{},contracts:[],contractors:[],inquiries:[],statements:[]})});
 const inbox=process.argv.includes('--inbox'),templates=process.argv.includes('--templates');
 if(inbox){
  const team=require('../desktop/team.cjs').createTeam({root:profile,home:profile,catalog:()=>catalog});
  await team.handle('setup',{name:'مدیر',password:randomUUID()});
  await team.handle('user',{role:'planner',name:'ناظر',password:'reviewer-test-only',projects:[id],active:true});
  const rid=team.handle('documents',{action:'create',kind:'permit',project:id,location:id,title:'عملیات آزمایشی',number:'P-041',description:'درخواست بازبینی',completed:'ثبت مدارک',start:'2026-01-01',until:'2099-01-01'});
  team.handle('documents',{action:'submit',id:rid,version:1,note:'بررسی شود',reviewers:[team.handle('list').users[1].id]});
 }
 const image=path.join(profile,'test.png'),file=path.join(profile,'record.xlsx');
 fs.writeFileSync(image,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'));
 dialog.showOpenDialog=async()=>({filePaths:[image]});
 dialog.showSaveDialog=async()=>({filePath:file});
 require('../desktop/main.cjs');
 await app.whenReady();
 const win=await wait(()=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/dist/index.html')&&!w.webContents.isLoading()));
 const run=code=>win.webContents.executeJavaScript(code);
 const ready=selector=>wait(()=>run('!!document.querySelector('+JSON.stringify(selector)+')'));
 const press=async text=>{
  try{await wait(()=>run('(()=>{const b=[...document.querySelectorAll(".tm button")].find(x=>x.textContent.startsWith('+JSON.stringify(text)+'));if(b){b.click();return true}})()'))}
  catch{throw Error(text+' '+await run('document.querySelector(".tm")?.innerText.slice(-400)'))}
 };
 async function shot(name){
  if(!process.env.SITE_DIR)return;
  await sleep(250);
  const rect=await run(`(()=>{const el=document.querySelector('.tm'),r=el.getBoundingClientRect();if(el.scrollWidth>el.clientWidth+1)throw Error('overflow');return {x:Math.ceil(r.x),y:Math.ceil(r.y),width:Math.floor(r.width),height:Math.min(610,Math.floor(r.height))}})()`);
  fs.writeFileSync(path.join(process.env.SITE_DIR,name+'.png'),(await win.webContents.capturePage(rect)).toPNG());
 }
 if(inbox){
  await ready('.tm-login');
  await run("document.querySelector('.tm-login input').value='ناظر';document.querySelector('[type=password]').value='reviewer-test-only';document.querySelector('.tm-login').requestSubmit()");
  await press('اعلان‌ها');await press('بررسی درخواست');await ready('.qc form');
  await run("document.querySelector('.qc form select').value='approve';document.querySelector('.qc form textarea').value='بررسی انجام شد'");
  await press('ثبت اقدام');
  await wait(()=>run("document.querySelector('.qc-state')?.textContent==='در بازهٔ اعتبار'"));
  assert.equal(await run("window.centralPanel.team('list').then(v=>v.decisions.length)"),0);
  console.log('Independent reviewer inbox and approval OK');return;
 }
 await press('کنترل کیفیت');
 if(templates){
  await press('قالب‌های تخصصی');await ready('.qc label select');
  await run("const pick=document.querySelector('.qc label select');pick.value=[...pick.options].find(o=>o.textContent.includes('آرماتوربندی')).value");
  await press('ساخت بازرسی');
  assert(await run("document.querySelectorAll('.qc-item textarea[readonly]').length>1"));
  await shot('site-template');console.log('Specialized form OK');return;
 }
 await press('پرمیت،');await press('＋ ثبت مدرک');
 await run(`(()=>{const f=document.querySelector('.qc form'),fields=f.querySelectorAll('input[type=text]');fields[0].value='P-100';fields[1].value='بازرسی پیش از بتن‌ریزی';const a=f.querySelectorAll('textarea');a[0].value='تکمیل قالب‌بندی و آرماتوربندی';a[1].value='بازدید محدوده محور ۳ تا ۵'})()`);
 await shot('site-permit');await press('ثبت پیش‌نویس');await ready('.qc-files input');
 await run("document.querySelector('.qc-files input').value='تصویر آزمایشی'");
 await press('انتخاب و پیوست');await press('نمایش تصویر');
 await wait(()=>run('document.querySelector(".qc-files img")?.naturalWidth===1'));
 await press('خروجی Excel');await wait(()=>fs.existsSync(file));
 console.log('PERMIT '+file);
}
setTimeout(()=>app.exit(2),30000);
test().then(()=>app.exit(0)).catch(e=>{console.error(e);app.exit(1)});
