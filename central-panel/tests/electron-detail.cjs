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
const watchdog=setTimeout(()=>app.exit(2),phase==='visual'?480000:240000);
async function run(phase){
 const $=s=>document.querySelector(s),wait=ms=>new Promise(r=>setTimeout(r,ms));
 const check=(yes,msg)=>{if(!yes)throw Error(msg+' '+($('#toast')?.innerText||'')+' '+$('.total-takeoff')?.innerText.slice(0,115))};
 const click=async label=>{
  const b=[...document.querySelectorAll('dialog[open] button,.total-takeoff button')].find(b=>b.textContent.trim()===label&&b.getClientRects().length);
  check(b,'Missing '+label);b.click();await wait(100);
 };
 const set=(s,v)=>{const x=$(s);check(x,'Missing '+s);x.focus();x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}))};
 const setLocation=async project=>{await click('پروژه و محل اجرا');set('[data-form-field="project"] input',project);await click('ثبت محل اجرا')};
 const back=async()=>{$('#shell-back').click();await wait(100)};
 $('#nav [data-route=total-takeoff]').click();await wait(200);
 check($('.dt-hero'),'Dashboard');
 if(phase==='home')return 'Dashboard';
 if(phase==='navigation'){
  set('.dt-search','قرنیز و آب‌چکان');check($('.dt-calculator-card'),'Search result');$('.dt-calculator-card').click();await wait(100);check($('.total-form'),'Calculator');
  await setLocation('NAV-QA');set('[data-cad-target="length"] input','5');
  await back();check($('.dt-hero'),'Home search origin');await click('ادامه کار');check($('.total-form')&&$('[data-cad-target="length"] input').value==='5','Draft preserved');await click('ثبت در احجام متره');check($('.dt-hero'),'Saved return');
  await click('کتابخانه و احجام');await click('مشاهده');await click('ویرایش');check($('.total-form'),'Library edit');set('[data-cad-target="length"] input','7');await back();check($('.dm-table-box'),'Library origin preserved');await back();check($('.dt-hero'),'Library back home');await click('ادامه کار');check($('[data-cad-target="length"] input').value==='7','Edited draft preserved');return 'Calculator/library Back and Continue Work';
 }
 check(!$('.dt-hero').innerText.includes('ریزمتره'),'No detailed editor in dashboard');
 set('.dt-search','هبلکس');check($('.dt-tool')?.textContent.includes('هبلکس'),'Search');$('.dt-tool button').click();await wait(100);check($('.total-form')&&$('.total-result'),'Item-specific calculator');check(!$('.total-takeoff').innerText.includes('ورود گروهی پیشرفته')&&!$('.total-takeoff').innerText.includes('انتقال به ریزمتره')&&!$('.total-grid'),'No spreadsheet actions');
 await setLocation('FORM-QA');for(const [key,value] of Object.entries({length:'6',height:'3',thickness:'.2',blockLength:'.6',blockHeight:'.2'}))set('[data-cad-target="'+key+'"] input',value);await click('افزودن کسری مستقل');const cut=[...document.querySelectorAll('.dt-components .dt-component')][0];check(cut,'Independent opening');const desc=cut.querySelector('input');desc.value='در';desc.dispatchEvent(new Event('input',{bubbles:true}));const area=[...cut.querySelectorAll('input')][1];area.value='2';area.dispatchEvent(new Event('input',{bubbles:true}));check($('.total-result').innerText.includes('۱۶'),'Net wall area');await click('ثبت در احجام متره');check($('.dt-hero'),'Return after registration');await click('کتابخانه و احجام');await click('آرشیو سوابق قدیمی');check($('.total-takeoff details').textContent.includes('=2+3'),'Grouped formula preserved');await click('دفترهای بایگانی‌شده');await click('پیش‌نویس بایگانی · ۲ ردیف');check(!$('.dt-table')&&!$('.total-takeoff').innerText.includes('بررسی و تأیید نسخه'),'Archived draft read-only');check($('.total-takeoff details pre')?.textContent.includes('اندود'),'Preserved raw row');
 await click('گزارش');check($('.total-print[data-detail-report]'),'Archived report');await click('ذخیره Excel');await wait(500);await back();await back();const rev=[...document.querySelectorAll('.total-takeoff button')].find(b=>b.textContent.startsWith('R1'));check(rev,'Archived revision');rev.click();check(!$('.dt-table')&&!$('.total-takeoff').innerText.includes('ایجاد نسخه جدید'),'Archived revision read-only');await back();await back();check($('.total-takeoff').innerText.includes('آرشیو سوابق قدیمی'),'Archive back');await back();check($('.total-takeoff').innerText.includes('کتابخانه و احجام متره'),'Library back');return 'Form-only workflow, preserved read-only draft and revision';
}
app.once('browser-window-created',(_,win)=>{
 const wc=win.webContents;
 wc.on('console-message',(details)=>{if(details.level==='error')console.error(details.message.slice(0,55))});
 wc.once('did-finish-load',async()=>{
  try{
   await delay(550);
   if(phase==='visual'){
    const assert=require('node:assert/strict'),out=path.resolve(process.env.DM_SCREENSHOT_DIR||path.join(profile,'screenshots'));
    fs.mkdirSync(out,{recursive:true});win.setSize(1430,960);
    const js=code=>wc.executeJavaScript(code);
    const act=async fn=>{await js('('+fn.toString()+')()');await delay(200)};
    const shot=async name=>{await js('document.fonts.ready.then(()=>void 0)');await delay(80);const dest=path.join(out,name+'.png');fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,(await wc.capturePage()).toPNG())};
    const aligned=()=>{const grids=[...document.querySelectorAll('.total-takeoff .total-fields')].filter(g=>g.getClientRects().length);let count=0;for(const g of grids){const rows=new Map();for(const f of g.querySelectorAll(':scope > .dm-field')){const input=f.querySelector(':scope > input,:scope > select');if(!input||!input.getClientRects().length)continue;const key=Math.round(f.getBoundingClientRect().top),r=input.getBoundingClientRect(),prev=rows.get(key);if(prev&&(Math.abs(prev.top-r.top)>1||Math.abs(prev.height-r.height)>1))throw Error('Misaligned inputs '+f.innerText+' '+JSON.stringify([prev,{top:r.top,height:r.height}]));rows.set(key,{top:r.top,height:r.height});count++}}return count};
    await act(()=>{document.querySelector('#nav [data-route=total-takeoff]').click()});
    assert.ok(await js("!!document.querySelector('.dt-hero')"));
    assert.equal(await js("/مدل محاسباتی|عملیات قابل محاسبه/.test(document.querySelector('.dt-disciplines').innerText)"),false);await shot('01-dashboard');
    await act(()=>{document.getElementById('theme').click()});await shot('02-dashboard-other-theme');
    await act(()=>{document.getElementById('theme').click()});
    await act(()=>{document.querySelector('.dt-disciplines [data-group=wall] button').click()});assert.ok(await js("!!document.querySelector('.dt-family-card')"));assert.equal(await js("/\\d+ مدل محاسباتی/.test(document.querySelector('.dt-catalog').innerText)"),false);await shot('03-construction-families');
    await act(()=>{const card=[...document.querySelectorAll('.dt-family-card')].find(b=>b.textContent.includes('بلوک‌چینی'));if(!card)throw Error('Block family missing');card.click()});await shot('04-block-models');
    await act(()=>{document.getElementById('shell-back').click()});await act(()=>{document.getElementById('shell-back').click()});
    const cases=[
     {label:'بلوک AAC / هبلکس',search:'هبلکس',fields:{length:'6',height:'3',thickness:'.2',blockLength:'.6',blockHeight:'.2',deduct:'2'},expect:'سطح خالص دیوار',value:16,shot:'05-wall-calculator'},
     {label:'کاشی، سرامیک، سنگ و موزاییک',search:'کاشی، سرامیک، سنگ و موزاییک',fields:{area:'20',deduct:'2',pieceArea:'.25',waste:'5'},expect:'سطح خالص',value:18,shot:'06-finishes-calculator'},
     {label:'لوله آب سرد، گرم و برگشت',search:'لوله آب سرد، گرم و برگشت',fields:{length:'20',diameter:'.05',insulation:'.02'},expect:'طول لوله',value:20,shot:'07-mechanical-calculator'},
     {label:'سیم روشنایی، پریز و ارت',search:'سیم روشنایی، پریز و ارت',fields:{length:'10',vertical:'2',conductors:'3',extra:'.5',waste:'5'},expect:'طول مسیر',value:12,shot:'08-electrical-calculator'}
    ];
    const fill=async c=>{
     const set=(q,v)=>{const el=document.querySelector(q);if(!el)throw Error('Missing '+q);el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))};
     set('.dt-search',c.search);
     const card=[...document.querySelectorAll('.dt-calculator-card')].find(b=>b.querySelector('strong')?.textContent===c.label);if(!card)throw Error('Missing calculator '+c.label);card.click();
     document.querySelector('[data-action=location]').click();set('[data-form-field="project"] input','پروژه آزمایشی');const dlg=document.querySelector('dialog[open]');await new Promise(resolve=>{dlg.addEventListener('close',()=>setTimeout(resolve,0),{once:true});[...dlg.querySelectorAll('button')].find(b=>b.textContent.trim()==='ثبت محل اجرا').click()});
     for(const [k,v] of Object.entries(c.fields))set('[data-cad-target="'+k+'"] input',v);
     if(!document.querySelector('.total-result')||document.querySelector('.total-grid,.dt-table'))throw Error('Expected non-grid calculator');
     document.querySelector('#workspace')?.scrollTo(0,0);
    };
    for(const c of cases){
     await js('('+fill.toString()+')('+JSON.stringify(c)+')');assert.ok(await js('('+aligned.toString()+')()')>0);await shot(c.shot);win.setSize(1100,850);await delay(100);assert.ok(await js('('+aligned.toString()+')()')>0);win.setSize(1430,960);await delay(100);
     await act(()=>{const b=[...document.querySelectorAll('.total-takeoff button')].find(b=>b.textContent.trim()==='ثبت در احجام متره');if(!b)throw Error('Missing register');b.click()});
     assert.ok(await js("!!document.querySelector('.dt-hero')"),'Return after registration');
    }
    const store=require('../desktop/grid-storage.cjs').createGridStorage(path.join(profile,'total-takeoff-store'));
    const records=JSON.parse(store.handle({op:'get',key:'dm-total-takeoff-v1'})).records;
    assert.equal(records.length,cases.length);for(const [i,c] of cases.entries())assert.ok(records[i].rows.some(r=>r.label===c.expect&&Math.abs(r.value-c.value)<1e-9),c.label);
    await act(()=>{[...document.querySelectorAll('.total-takeoff button')].find(b=>b.textContent.trim()==='کتابخانه و احجام').click()});await shot('09-library');
    await act(()=>{[...document.querySelectorAll('.total-takeoff button')].find(b=>b.textContent.trim()==='پیش‌نمایش گزارش').click()});await shot('10-report');
    await act(()=>{document.getElementById('shell-back').click()});await act(()=>{[...document.querySelectorAll('.total-takeoff button')].find(b=>b.textContent.trim()==='تجمیع مقادیر').click()});await shot('11-summary');
    await act(()=>{document.getElementById('shell-back').click()});await act(()=>{document.getElementById('shell-back').click()});
    for(const group of ['finish','mechanical','electrical']){
     await js("document.querySelector('.dt-disciplines [data-group="+group+"] button').click();void 0");await shot('families/'+group);await act(()=>{document.getElementById('shell-back').click()});
    }
    await act(()=>{[...document.querySelectorAll('.total-takeoff button')].find(b=>b.textContent.trim()==='بانک مصالح و سیستم‌ها').click()});await shot('12-material-bank');await act(()=>{document.getElementById('shell-back').click()});
    await act(()=>{[...document.querySelectorAll('.total-takeoff button')].find(b=>b.textContent.trim()==='هندسه و شبکه تخصصی').click()});await shot('13-engineering');await act(()=>{document.getElementById('shell-back').click()});
    const {CATALOG}=await import('../src/modules/total-takeoff-model.js');
    const items=CATALOG.filter(x=>x.method!=='manualMass');
    const openItem=async item=>{
     const search=document.querySelector('.dt-search');search.value=item.label;search.dispatchEvent(new Event('input',{bubbles:true}));
     const card=document.querySelector('[data-item="'+item.id+'"]');if(!card)throw Error('Missing '+item.id);card.click();
     const dialog=document.querySelector('dialog[open]');if(dialog){const confirm=[...dialog.querySelectorAll('button')].find(b=>b.textContent.trim()==='شروع جدید');if(!confirm)throw Error('Missing draft confirmation');await new Promise(resolve=>{dialog.addEventListener('close',()=>setTimeout(resolve,0),{once:true});confirm.click()})}
     document.querySelector('[data-action=location]').click();const project=document.querySelector('[data-form-field="project"] input');if(!project)throw Error('No calculator for '+item.id);project.value='پروژه آزمایشی';project.dispatchEvent(new Event('input',{bubbles:true}));const locationDialog=document.querySelector('dialog[open]');await new Promise(resolve=>{locationDialog.addEventListener('close',()=>setTimeout(resolve,0),{once:true});[...locationDialog.querySelectorAll('button')].find(b=>b.textContent.trim()==='ثبت محل اجرا').click()});
     for(const f of item.fields){const input=document.querySelector('[data-cad-target="'+f.key+'"] input');if(!input)throw Error('Missing '+f.key);input.value=String(f.optional?0:2);if(item.method==='slope'&&f.key==='endThickness')input.value='.1';if(item.method==='roundElbow'&&f.key==='radius')input.value='3';input.dispatchEvent(new Event('input',{bubbles:true}))}
     document.querySelector('.total-takeoff').scrollTop=0;
    };
    const index=[];
    for(const item of items){
     await js('('+openItem.toString()+')('+JSON.stringify(item)+')');assert.ok(await js('('+aligned.toString()+')()')>0,item.id);
     const file='all-calculators/'+item.group+'/'+item.id;await shot(file);index.push({file:file+'.png',title:item.label,group:item.group});
     await js("document.getElementById('shell-back').click();void 0");
    }
    fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(index,null,2));
    console.log('TOTAL_VISUAL_PASS',cases.length,'validated examples,',items.length,'calculator screenshots, aligned inputs at 1100 and 1430');clearTimeout(watchdog);win.close();return;
   }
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
