const {app,dialog,BrowserWindow}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const profile=process.env.DM_TEST_DETAIL||fs.mkdtempSync(path.join(os.tmpdir(),'dm-detail-test-'));
if(!path.resolve(profile).startsWith(os.tmpdir()+path.sep+'dm-detail-test-'))throw Error('Expected dedicated fixture profile');
app.setPath('userData',profile);
const phase=process.argv.at(-1);
if(phase==='performance'){
 const draft=Array.from({length:50000},(_,i)=>{
  const id='r'+i;
  return {id,method:'wall',scale:'m',l:'6',h:'3',n:'1',factor:'1',code:'F1',desc:'اندود',block:String(i%5),floor:String(i%30),unit:String(i%7),cuts:i%2?[]:[{id:'c'+i,parent:id,scope:'once',desc:'در',method:'wall',scale:'m',l:'1',h:'2',n:'2',factor:'1'}]};
 });
 const dir=path.join(profile,'total-takeoff-store');
 require('../desktop/grid-storage.cjs').createGridStorage(dir).handle({op:'set',key:'dm-detail-v1',value:JSON.stringify({version:1,projects:[{id:'qa',name:'QA',draft,history:[]}]})});
}
if(phase==='reopen')dialog.showSaveDialog=async()=>({canceled:false,filePath:path.join(profile,'detail.xlsx')});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const watchdog=setTimeout(()=>app.exit(2),240000);
async function run(phase){
 const t0=performance.now(),$=s=>document.querySelector(s),wait=ms=>new Promise(r=>setTimeout(r,ms));
 const check=(yes,msg)=>{if(!yes)throw Error(msg+' '+($('#toast')?.innerText||'')+' '+$('.total-takeoff')?.innerText.slice(0,115))};
 const click=async label=>{
  const b=[...document.querySelectorAll('dialog[open] button,.total-takeoff button')].find(b=>b.textContent.trim()===label&&b.getClientRects().length);
  check(b,'Missing '+label);b.click();await wait(100);
 };
 const set=(s,v)=>{const x=$(s);check(x,'Missing '+s);x.focus();x.value=v;x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}))};
 const field=(i,k)=>'.dt-table tbody tr:nth-child('+i+') [data-key="'+k+'"]';
 const edit=(i,data)=>{for(const [k,v] of Object.entries(data))set(field(i,k),v)};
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
 if(phase==='performance'){
  const frame=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
  const start=performance.now();
  document.querySelector('.dt-hero button:last-child').click();await frame();
  const rendered=performance.now(),sc=$('.dt-scroll');check(sc,'Open');
  sc.scrollTop=500;await frame();const scrolled=performance.now();
  edit(1,{l:'8'});await frame();const edited=performance.now();
  return {initial:Math.round(start-t0-200),render:Math.round(rendered-start),scroll:Math.round(scrolled-rendered),edit:Math.round(edited-scrolled)};
 }
 set('.dt-search','هبلکس');check($('.dt-tool')?.textContent.includes('هبلکس'),'Search');
 $('.dt-disciplines [data-group=finish] button').click();check($('.dt-family-card'),'Families');$('.dt-family-card').click();check($('.dt-tool'),'Models only after family selection');await back();check($('.dt-family-card'),'Family back');await back();
 await click('دفترهای ریزمتره');
 if(phase==='reopen'){
  const history=[...document.querySelectorAll('.total-takeoff .dm-panel button')];check(history.length===2,'Two revisions');
  history[0].click();check($(field(1,'desc')).disabled&&$(field(1,'desc')).value==='اندود جدید'&&$('.dt-table').innerText.includes('۵۹٫۳۲'),'Approved R2');
  await back();document.querySelectorAll('.total-takeoff .dm-panel button')[1].click();
  check($(field(1,'desc')).value==='اندود'&&$('.dt-table').innerText.includes('۵۳٫۳۲')&&$(field(5,'desc')).value==='لوله','Preserved R1');
  await click('گزارش');check($('.total-print').innerText.includes('پنجره'),'Report');
  await click('ذخیره Excel');await wait(500);
  await click('پیش‌نمایش PDF');await wait(1800);
  return 'Restarted with R1 53.32, R2 59.32';
 }
 set('[aria-label="نام پروژه و دفتر متره"]','QA');await click('ایجاد پروژه');
 edit(1,{block:'A',floor:'1',unit:'101',code:'F1',desc:'اندود',l:'20',h:'3'});
 if(phase==='cad'||phase==='cut'){
  if(phase==='cut')await click('کسری +');
  const i=phase==='cut'?2:1;
  edit(i,{method:'area',desc:phase==='cut'?'بازشو':'سطح'});
  $(field(i,'a')).focus();await click('برداشت AutoCAD');
  for(let n=0;n<1800;n++){
   await wait(100);
   if($('dialog[open]'))break;
   if(!$('#toast').hidden&&$('#toast').innerText)throw Error($('#toast').innerText);
  }
  const text=$('dialog[open]')?.innerText;check(text,'CAD dialog');await click('تأیید');await wait(900);
  const value=$(field(i,'a')).value;check(value&&+value===+window.__qaExpected,'area '+value+' / '+text);
  await click('ذخیره پیش‌نویس');
  return [phase,value,text];
 }
 await click('کسری +');edit(2,{desc:'در',l:'.90',h:'2.10',n:'2'});
 check($('.dt-table').innerText.includes('۵۶٫۲۲'),'Door');
 await click('کسری +');edit(3,{desc:'پنجره',l:'2',h:'1.2'});
 await click('کسری +');edit(4,{desc:'منفذ',l:'.5',h:'.5',n:'2'});
 await click('افزودن ردیف');edit(5,{method:'line',code:'M1',desc:'لوله',l:'5'});
 await click('ذخیره پیش‌نویس');
 $('.dt-table tbody tr input[type=checkbox]').click();await click('تکثیر گروه');
 set('dialog[open] [aria-label="طبقه"]','2');await click('تأیید');check($(field(6,'floor')).value==='2','Duplicated group');
 edit(6,{l:'10'});check($(field(1,'l')).value==='20','Independent copy');await click('واگرد');await click('واگرد');
 await back();await click('ادامه کار · ۲ ردیف');
 check($('.dt-table').innerText.includes('۵۳٫۳۲'),'Recovered');
 await click('بررسی و تأیید نسخه');await click('تأیید');check($(field(1,'l')).disabled,'Locked');
 await click('ایجاد نسخه جدید');edit(1,{desc:'اندود جدید',l:'22'});
 await click('افزودن ردیف');edit(6,{method:'count',code:'E1',desc:'کلید',n:'4'});
 $('.dt-table tbody tr:nth-child(5) td button:last-child').click();await wait(100);await click('تأیید');
 check($(field(5,'desc')).value==='کلید','Deleted expected row');
 await click('بررسی و تأیید نسخه');await click('تأیید');check($(field(1,'desc')).disabled,'Approved R2');
 await click('تجمیع');check($('.total-takeoff').innerText.includes('۵۹٫۳۲'),'Summary');
 return 'Approved R1 and R2';
}
app.once('browser-window-created',(_,win)=>{
 const wc=win.webContents;
 wc.on('console-message',(details)=>{if(details.level==='error')console.error(details.message.slice(0,55))});
 wc.once('did-finish-load',async()=>{
  try{
   await delay(550);
   const result=await wc.executeJavaScript('window.__qaExpected='+JSON.stringify(process.env.DM_EXPECTED)+';('+run.toString()+')('+JSON.stringify(phase)+')');
   if(phase==='reopen'){
    const bytes=fs.readFileSync(path.join(profile,'detail.xlsx'));
    if(bytes.toString('ascii',0,2)!=='PK')throw Error('Missing workbook');
    const preview=BrowserWindow.getAllWindows().find(w=>w!==win&&w.isVisible());
    if(!preview)throw Error('Missing PDF preview');
    fs.writeFileSync(path.join(profile,'pdf.png'),(await preview.webContents.capturePage()).toPNG());
    preview.close();console.log('Excel',bytes.length,'PDF preview OK');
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
