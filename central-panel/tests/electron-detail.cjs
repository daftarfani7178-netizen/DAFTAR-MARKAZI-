const {app,dialog}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const profile=process.env.DM_TEST_DETAIL||fs.mkdtempSync(path.join(os.tmpdir(),'dm-detail-test-'));
if(!path.resolve(profile).startsWith(os.tmpdir()+path.sep+'dm-detail-test-'))throw Error('Expected dedicated fixture profile');
app.setPath('userData',profile);
const phase=process.argv.at(-1);let expectedArchive,expectedBatch;
if(phase==='archive'){
 const draft=Array.from({length:2},(_,i)=>{
  const id='r'+i;
  return {id,method:'wall',scale:'m',l:'6',h:'3',n:'1',factor:'1',code:'F1',desc:'اندود',block:String(i%5),floor:String(i%30),unit:String(i%7),cuts:i%2?[]:[{id:'c'+i,parent:id,scope:'once',desc:'در',method:'wall',scale:'m',l:'1',h:'2',n:'2',factor:'1'}]};
 });
 const dir=path.join(profile,'total-takeoff-store');
 const store=require('../desktop/grid-storage.cjs').createGridStorage(dir);expectedArchive=JSON.stringify({version:1,projects:[{id:'qa',name:'QA',draft,history:[{id:'r1',revision:1,time:'2026-12-14T00:00:00Z',rows:structuredClone(draft)}]}]});store.handle({op:'set',key:'dm-detail-v1',value:expectedArchive});expectedBatch={item:'item-21',project:'OLD-QA',cells:[['1','A','','','','=2+3']],rtl:true};store.handle({op:'set',key:'dm-total-takeoff-v1',value:JSON.stringify({version:1,records:[],draft:null,batchDraft:expectedBatch,profiles:[],advancedDraft:null,advancedJobs:[]})});
}
if(phase==='archive')dialog.showSaveDialog=async()=>({canceled:false,filePath:path.join(profile,'detail.xlsx')});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const watchdog=setTimeout(()=>app.exit(2),240000);
async function run(phase){
 const $=s=>document.querySelector(s),wait=ms=>new Promise(r=>setTimeout(r,ms));
 const check=(yes,msg)=>{if(!yes)throw Error(msg+' '+($('#toast')?.innerText||'')+' '+$('.total-takeoff')?.innerText.slice(0,115))};
 const click=async label=>{
  const b=[...document.querySelectorAll('dialog[open] button,.total-takeoff button')].find(b=>b.textContent.trim()===label&&b.getClientRects().length);
  check(b,'Missing '+label);b.click();await wait(100);
 };
 const set=(s,v)=>{const x=$(s);check(x,'Missing '+s);x.focus();x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}))};
 const back=async()=>{$('#shell-back').click();await wait(100)};
 $('#nav [data-route=total-takeoff]').click();await wait(200);
 check($('.dt-hero'),'Dashboard');
 if(phase==='home')return 'Dashboard';
 if(phase==='navigation'){
  set('.dt-search','قرنیز و آب‌چکان');check($('.dt-calculator-card'),'Search result');$('.dt-calculator-card').click();await wait(100);check($('.total-form'),'Calculator');
  const project=[...document.querySelectorAll('.total-form label')].find(l=>l.innerText.trim().startsWith('پروژه'));const input=project?.querySelector('input')||document.getElementById(project?.htmlFor);check(input,'Project input');input.value='NAV-QA';input.dispatchEvent(new Event('input',{bubbles:true}));set('[data-cad-target="length"] input','5');
  await back();check($('.dt-hero'),'Home search origin');await click('ادامه کار');check($('.total-form')&&$('[data-cad-target="length"] input').value==='5','Draft preserved');await click('ثبت در احجام متره');check($('.dt-hero'),'Saved return');
  await click('کتابخانه و احجام');await click('مشاهده');await click('ویرایش');check($('.total-form'),'Library edit');set('[data-cad-target="length"] input','7');await back();check($('.dm-table-box'),'Library origin preserved');await back();check($('.dt-hero'),'Library back home');await click('ادامه کار');check($('[data-cad-target="length"] input').value==='7','Edited draft preserved');return 'Calculator/library Back and Continue Work';
 }
 check(!$('.dt-hero').innerText.includes('ریزمتره'),'No detailed editor in dashboard');
 set('.dt-search','هبلکس');check($('.dt-tool')?.textContent.includes('هبلکس'),'Search');$('.dt-tool button').click();await wait(100);check($('.total-form')&&$('.total-result'),'Item-specific calculator');check(!$('.total-takeoff').innerText.includes('ورود گروهی پیشرفته')&&!$('.total-takeoff').innerText.includes('انتقال به ریزمتره')&&!$('.total-grid'),'No spreadsheet actions');
 set('[data-form-field="project"] input','FORM-QA');for(const [key,value] of Object.entries({length:'6',height:'3',thickness:'.2',blockLength:'.6',blockHeight:'.2'}))set('[data-cad-target="'+key+'"] input',value);await click('افزودن کسری مستقل');const cut=[...document.querySelectorAll('.dt-components .dt-component')][0];check(cut,'Independent opening');const desc=cut.querySelector('input');desc.value='در';desc.dispatchEvent(new Event('input',{bubbles:true}));const area=[...cut.querySelectorAll('input')][1];area.value='2';area.dispatchEvent(new Event('input',{bubbles:true}));check($('.total-result').innerText.includes('۱۶'),'Net wall area');await click('ثبت در احجام متره');check($('.dt-hero'),'Return after registration');await click('کتابخانه و احجام');await click('آرشیو سوابق قدیمی');check($('.total-takeoff details').textContent.includes('=2+3'),'Grouped formula preserved');await click('دفترهای بایگانی‌شده');await click('پیش‌نویس بایگانی · ۲ ردیف');check(!$('.dt-table')&&!$('.total-takeoff').innerText.includes('بررسی و تأیید نسخه'),'Archived draft read-only');check($('.total-takeoff details pre')?.textContent.includes('اندود'),'Preserved raw row');
 await click('گزارش');check($('.total-print[data-detail-report]'),'Archived report');await click('ذخیره Excel');await wait(500);await back();await back();const rev=[...document.querySelectorAll('.total-takeoff button')].find(b=>b.textContent.startsWith('R1'));check(rev,'Archived revision');rev.click();check(!$('.dt-table')&&!$('.total-takeoff').innerText.includes('ایجاد نسخه جدید'),'Archived revision read-only');await back();await back();check($('.total-takeoff').innerText.includes('آرشیو سوابق قدیمی'),'Archive back');await back();check($('.total-takeoff').innerText.includes('کتابخانه و احجام متره'),'Library back');return 'Form-only workflow, preserved read-only draft and revision';
}
app.once('browser-window-created',(_,win)=>{
 const wc=win.webContents;
 wc.on('console-message',(details)=>{if(details.level==='error')console.error(details.message.slice(0,55))});
 wc.once('did-finish-load',async()=>{
  try{
   await delay(550);
   const result=await wc.executeJavaScript('window.__qaExpected='+JSON.stringify(process.env.DM_EXPECTED)+';('+run.toString()+')('+JSON.stringify(phase)+')');
   if(phase==='archive'){
    const store=require('../desktop/grid-storage.cjs').createGridStorage(path.join(profile,'total-takeoff-store'));
    const assert=require('node:assert/strict');assert.equal(store.handle({op:'get',key:'dm-detail-v1'}),expectedArchive,'Archive bytes changed');
    const state=JSON.parse(store.handle({op:'get',key:'dm-total-takeoff-v1'}));assert.deepEqual(state.batchDraft,expectedBatch);assert.equal(state.records.length,1);assert.ok(state.records[0].rows.some(r=>r.label==='سطح خالص دیوار'&&r.value===16));assert.equal(fs.readFileSync(path.join(profile,'detail.xlsx')).toString('ascii',0,2),'PK');
   }
   console.log('UI PASS',result);
   for(const w of [1100,1430]){
    win.setSize(w,850);await wc.executeJavaScript("document.getElementById('theme').click()");await delay(250);
    fs.writeFileSync(path.join(profile,phase+'-'+w+'.png'),(await wc.capturePage()).toPNG());
   }
   clearTimeout(watchdog);win.close();
  }catch(e){console.error(e);app.exit(1)}
 });
});
require('../desktop/main.cjs');
