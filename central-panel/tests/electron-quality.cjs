'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'qc-panel-'));
app.setPath('userData',profile);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(fn){
 for(let i=0;i<80;i++){const v=await fn();if(v)return v;await sleep(90)}
 throw Error('Timeout '+fn);
}
async function test(){
 const id=randomUUID();
 const db={dmProjects:{version:1,nodes:[{id,name:'پروژهٔ نمونه',parent:null,kind:'project',archived:false},
  {id:randomUUID(),name:'شرقی',parent:id,kind:'block',archived:false}]},contracts:[],statements:[],contractors:[],settings:{},inquiries:[]};
 const ledger=require('../desktop/contract-ledger.cjs').createContractLedger(path.join(profile,'pilot-data','contracts','ledger'));
 ledger.handle({op:'save',expected:0,data:JSON.stringify(db)});
 require('../desktop/main.cjs');
 await app.whenReady();
 const w=await wait(()=>BrowserWindow.getAllWindows().find(x=>x.webContents.getURL().endsWith('/dist/index.html')&&!x.webContents.isLoading()));
 const run=js=>w.webContents.executeJavaScript(js);
 const click=async s=>wait(()=>run('(()=>{const b=document.querySelector('+JSON.stringify(s)+');if(!b)return false;b.click();return true})()'));
 await click('[data-team=quality]');await click('.qc .tm-bar button');
 await run(`(()=>{
  const f=document.querySelector('.qc form'),meta=f.querySelector('.qc-grid');
  meta.querySelectorAll('select')[1].selectedIndex=1;
  const [area,title,ref]=meta.querySelectorAll('input[type=text]');
  area.value='محور ۳ تا ۵';title.value='بازرسی آرماتوربندی دیوار';ref.value='SH-15 / Rev 03';
  f.querySelector(':scope >button').click();
  f.querySelectorAll('.qc-item').forEach((r,i)=>{
   r.querySelector('input').value=i?'تطبیق فاصلهٔ میلگردها با نقشه':'تطبیق قطر میلگرد با نقشه';
   const sel=r.querySelector('select');sel.value=i?'fail':'pass';sel.dispatchEvent(new Event('change'));
   r.querySelector('textarea').value=i?'مغایرت در محور ۴؛ بازبینی پس از اصلاح':'مطابق نقشه';
  });
  f.querySelector('fieldset select').selectedIndex=1;
  f.querySelector('fieldset input[type=text]').value='NCR-024';
  if(!f.checkValidity())throw Error('Invalid form');
 })()`);
 for(const width of [850,1366]){
  w.setSize(width,900);await sleep(240);
  const rect=await run(`(()=>{const q=document.querySelector('.tm'),r=q.getBoundingClientRect();if(q.scrollWidth>q.clientWidth+1)throw Error('Overflow');return {x:Math.ceil(r.left),y:Math.ceil(r.top),width:Math.floor(r.width),height:Math.ceil(r.height)}})()`);
  if(width===1366&&process.env.QC_IMAGE)fs.writeFileSync(process.env.QC_IMAGE,(await w.webContents.capturePage(rect)).toPNG());
 }
 await click('.qc .tm-primary');await click('.qc article button');
 assert.match(await run("document.querySelector('.qc').innerText"),/NCR-024/);
 await click('[data-team=tasks]');await click('.tm-list article button');
 await wait(()=>run("!!document.querySelector('.qc form')"));
 assert.match(await run("document.querySelector('.qc').innerText"),/محور ۳ تا ۵/);
 await click('.qc .tm-bar button:last-child');
 const values=await run("Array.from(document.querySelectorAll('.qc-item')).map(r=>[r.querySelector('input').value,r.querySelector('select').value,r.querySelector('textarea').value])");
 assert.equal(values.length,2);assert(values.every(([name,result,note])=>name&&!result&&!note));
 assert.equal(ledger.handle({op:'load'}).data,JSON.stringify(db));
 console.log('Inspection UI, two widths, task link, reuse of criteria only and untouched contract ledger OK');
}
setTimeout(()=>app.exit(2),25000);
test().then(()=>app.exit(0)).catch(e=>{console.error(e);app.exit(1)});
