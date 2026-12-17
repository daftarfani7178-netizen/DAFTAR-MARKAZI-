'use strict';
const {app,BrowserWindow,dialog,webContents,ipcMain,nativeImage,shell}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createPilots}=require('../desktop/pilots.cjs');
const {fontLibrary,fontInfo}=require('../desktop/font-library.cjs');
const {createGrid}=require('../shared/grid-core.cjs');
const {readExcelClipboard}=require('../desktop/excel-clipboard.cjs');
const {readOfficeZip}=require('../desktop/office-font.cjs');
const {lookup}=require('../desktop/pilot-policy.cjs');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const officeManager=require('../desktop/correspondence-manager.cjs');
let managerProbeOverride=null;
const root=fs.mkdtempSync(path.join(os.tmpdir(),'dm-rebar-integration-'));
app.setPath('userData',path.join(root,'profile'));
const watchdog=setTimeout(()=>{console.error('Integration timeout');app.exit(1)},100000);
const tick=ms=>new Promise(r=>setTimeout(r,ms));
const wait=async(fn,label)=>{for(let i=0;i<120;i++){const v=await fn();if(v)return v;await tick(100)}throw Error('Timeout: '+label)};
async function quickWorkflow(expectedFont){
 const assert=(v,m)=>{if(!v)throw Error(m)};
 const tick=ms=>new Promise(r=>setTimeout(r,ms||50));
 const wait=async(fn,label)=>{const deadline=Date.now()+12000;while(Date.now()<deadline){const v=fn();if(v)return v;await tick(60)}throw Error('Timeout: '+label+' | '+document.querySelector('#dm-grid-dialog footer')?.textContent)};
 const progress=s=>console.log('INTEGRATION_STAGE '+s);
 const click=(root,label)=>{const b=[...root.querySelectorAll('button')].find(b=>b.textContent.trim()===label||b.getAttribute('aria-label')===label);assert(b,'Button not found: '+label);b.click()};
 const records=()=>JSON.parse(localStorage.getItem('dm-takeoff-library-rebar-v1')||'[]');
 progress('landing');const landing=document.querySelector('#dm-rebar-landing');assert(landing?.open,'Landing unavailable');
 click(landing,'متره سرانگشتی');
 assert(getComputedStyle(document.getElementById('btnCsv')).display==='none','CSV must remain hidden');
 const quick=document.getElementById('dm-quick-library');assert(quick&&quick.getClientRects().length>0,'Quick save missing');
 progress('quick button');quick.click();const modal=await wait(()=>document.querySelector('dialog.dm-grid-question[open]'),'Quick registration');
 const fields=modal.querySelectorAll('input');fields[0].value='CI پروژه';fields[1].value='CI سرانگشتی';modal.querySelector('form').requestSubmit();
 progress('quick form submitted');await wait(()=>records().length===1,'Quick library record');progress('quick registered');
 const q=records()[0];assert(q.kind==='quick'&&q.summary.length&&q.workbook.quickSnapshot.reportRows.length&&q.workbook.quickSnapshot.formState.items.length,'Quick snapshot includes original form');
 progress('quick preview');document.getElementById('dm-rebar-xlsx').click();const preview=await wait(()=>document.querySelector('dialog.dm-grid-export[open]'),'Quick XLSX preview');
 assert(!preview.textContent.includes('خلاصه وزن میلگرد بر اساس قطر'),'Synthetic summary must not appear');
 const titleCell=[...preview.querySelectorAll('td')].find(td=>td.textContent.startsWith('دفتر فنی |'));
 assert(titleCell&&getComputedStyle(titleCell).backgroundColor==='rgb(75, 91, 214)','Preview title fill: '+getComputedStyle(titleCell).backgroundColor);assert(getComputedStyle(titleCell).fontFamily.includes(expectedFont),'Preview selected font');
 click(preview,'بازگشت');await tick();
 document.getElementById('dm-exact-open').click();
 assert(landing.querySelectorAll('.dm-takeoff-action').length===2,'Only two estimator cards');
 assert(landing.querySelector('[data-metric=quick] dd').textContent==='۱'&&landing.textContent.includes('CI سرانگشتی'),'Dashboard shows the registered quick takeoff and its current count');
 landing.querySelector('[data-takeoff-entry=library]').click();
 progress('library');const library=document.querySelector('#dm-library-dialog');assert(library.open,'Library not open');
 assert(library.querySelector('[data-metric=versions] dd').textContent==='۱'&&library.querySelector('[data-metric=exact] dd').textContent==='۰','Library dashboard shows existing records');
 const libraryFilter=library.querySelector('.dm-library-filters input');
 libraryFilter.value='متره ناموجود';libraryFilter.dispatchEvent(new Event('input',{bubbles:true}));
 assert(!library.querySelector('.dm-library-record')&&library.querySelector('[data-metric=versions] dd').textContent==='۱','Search does not reset dashboard totals');
 libraryFilter.value='';libraryFilter.dispatchEvent(new Event('input',{bubbles:true}));click(library,'Excel');
 const saved=await wait(()=>document.querySelector('dialog.dm-grid-export[open]'),'Library report');
 assert(saved.textContent.includes('CI سرانگشتی')&&!saved.textContent.includes('خلاصه وزن میلگرد بر اساس قطر'),'Library report format');click(saved,'بازگشت');await tick();
 window.confirm=()=>true;const storedArea=q.workbook.quickSnapshot.formState.totalArea;document.getElementById('totalArea').value=String(storedArea+50);document.getElementById('totalArea').dispatchEvent(new Event('input',{bubbles:true}));click(library,'بازکردن');await tick();assert(!library.open&&!document.querySelector('#dm-grid-dialog').open&&Number(document.getElementById('totalArea').value)===storedArea,'Quick record restores its original form');document.getElementById('dm-exact-open').click();click(landing,'متره دقیق');
 progress('exact grid');const d=document.querySelector('#dm-grid-dialog');const fontControl=[...d.querySelectorAll('select')].find(q=>[...q.options].some(o=>o.value===expectedFont));assert(fontControl,'Imported family missing from grid');const cell=(r,c)=>d.querySelector('td[data-r="'+r+'"][data-c="'+c+'"]');
 const edit=(r,c,v)=>{cell(r,c).dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,buttons:1}));window.dispatchEvent(new PointerEvent('pointerup'));const f=d.querySelector('[aria-label="فرمول یا محتوای سلول"]');f.value=v;f.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))};
 const setMeta=(i,v)=>{const input=d.querySelectorAll('.dm-grid-meta input')[i];input.value=v;input.dispatchEvent(new Event('change',{bubbles:true}))};
 setMeta(0,'CI پروژه');setMeta(1,'CI دقیق');
 edit(0,0,'پوز');fontControl.value=expectedFont;fontControl.dispatchEvent(new Event('change',{bubbles:true}));assert(getComputedStyle(cell(0,0)).fontFamily.includes(expectedFont),'Imported cell font not applied');edit(0,1,'قطر mm');edit(0,2,'وزن کل kg');edit(1,0,'001');edit(1,1,'16');edit(1,2,'12.5');edit(2,0,'002');edit(2,1,'16');edit(2,2,'7.5');
 const viewport=d.querySelector('.dm-grid-viewport'),header=()=>[...viewport.querySelectorAll('thead th')].slice(0,4).map(th=>th.getBoundingClientRect().x);
 const [gutter,a,b,c]=header();assert(gutter<a&&a<b&&b<c,'LTR sheet geometry');
 click(d,'جهت شیت RTL/LTR');const [rightGutter,ra,rb,rc]=header();
 assert(rightGutter>ra&&ra>rb&&rb>rc,'RTL sheet must mirror headers and gutter');
 assert(cell(1,0).textContent==='001'&&cell(1,1).textContent==='16'&&cell(1,0).getBoundingClientRect().x>cell(1,1).getBoundingClientRect().x,'RTL must mirror the cells at the same addresses');
 click(d,'جهت شیت RTL/LTR');assert(header().every((x,i)=>x===[gutter,a,b,c][i]),'LTR sheet should return to its original geometry');
 click(d,'وزن کل به تفکیک');const summary=document.querySelector('.dm-weight-dialog[open]');assert(summary&&summary.textContent.includes('20'),'Live total incorrect');click(summary,'بازگشت');await tick();
 assert(!d.textContent.includes('روش پیشرفته'),'Advanced JSON not removed');
 progress('exact register');click(d,'ثبت نسخه در کتابخانه');await wait(()=>records().length===2,'Exact library record');
 const ex=records()[1];assert(ex.kind==='exact'&&ex.summary[0].diameter===16&&ex.summary[0].kg===20,'Exact summary not saved');
 progress('sheet context menu');click(d,'+ شیت');const tabs=d.querySelector('.dm-sheet-tabs');assert(tabs.querySelectorAll('[role=tab]').length===2,'Sheet tabs');
 const tab=tabs.querySelector('[aria-selected=true]');tab.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:300,clientY:500}));
 const menu=d.querySelector('.dm-sheet-menu');assert(!menu.hidden,'Context menu unavailable');click(menu,'تغییر نام');
 const rename=await wait(()=>tabs.querySelector('input[aria-label="نام شیت"]'),'Rename');assert(getComputedStyle(rename).outlineStyle==='none'&&getComputedStyle(rename).borderTopWidth==='0px','Sheet rename has no internal focus frame');rename.value='CI شیت';rename.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
 await wait(()=>tabs.textContent.includes('CI شیت'),'Rename persisted');tabs.querySelector('[aria-selected=true]').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));const inline=tabs.querySelector('input[aria-label="نام شیت"]');assert(inline,'Double-click rename');inline.value='CI شیت دو';inline.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));assert(tabs.textContent.includes('CI شیت دو'),'Inline rename persisted');
 assert(!tabs.textContent.includes('شیت قبلی')&&!tabs.textContent.includes('شیت بعدی'),'Legacy navigation visible');
 // Two valid sheets: exact totals for one and combined selections.
 edit(0,0,'پوز');edit(0,1,'قطر mm');edit(0,2,'وزن کل kg');edit(1,0,'001');edit(1,1,'16');edit(1,2,'4.75');edit(2,0,'002');edit(2,1,'12');edit(2,2,'6.25');
 const pickerTotal=async(indices,total)=>{
  click(d,'وزن کل به تفکیک');const picker=await wait(()=>document.querySelector('.dm-summary-select[open]'),'Summary picker');
  [...picker.querySelectorAll('input[type=checkbox]')].forEach((box,i)=>box.checked=indices.includes(i));click(picker,'نمایش خلاصه');
  const result=await wait(()=>document.querySelector('.dm-weight-dialog[open]'),'Selected summary');
  assert(result.querySelector('.dm-summary-hero strong')?.textContent===String(total),'Selected exact total '+total+' actual '+result.textContent);
  const rect=result.getBoundingClientRect();result.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,clientX:Math.round(rect.left+20),clientY:Math.round(rect.top+20)}));assert(result.open,'Inside double-click must not dismiss summary');
  result.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,clientX:0,clientY:0}));await tick();assert(!result.open,'Outside double-click dismisses summary');
 };
 await pickerTotal([0],20);await pickerTotal([1],11);await pickerTotal([0,1],31);
 window.dmRebarBack();assert(landing.open&&!library.open,'Direct exact returns to estimator landing');document.getElementById('dm-rebar-library-open').click();await tick();const exactCard=[...library.querySelectorAll('.dm-library-record')].find(x=>x.textContent.includes('CI دقیق'));assert(exactCard,'Saved exact record');click(exactCard,'بازکردن');await tick();assert(d.open&&!library.open,'Library opens exact record');window.dmRebarBack();await tick();assert(library.open&&!d.open&&!landing.open,'Exact record returns to originating library');window.dmRebarBack();click(landing,'متره دقیق');await tick();d.dispatchEvent(new Event('cancel',{cancelable:true}));await tick();assert(d.open&&!landing.open&&!library.open,'Escape with no active operation keeps the exact workspace');click(d,'واگرد');await tick();assert(d.open&&d.querySelectorAll('.dm-sheet-tabs [role=tab]').length===2,'Restore two-sheet test fixture after library navigation');
 return {quick:q,exact:ex,verified:['real quick registration','hidden CSV','quick preview back','library shared report','manual exact grid','live summary','exact registration','sheet right click rename','selected sheet totals (20, 11, 31)','inside and outside summary double-click']};
}
async function verifyEditor(wc,theme){
 const r=await wc.executeJavaScript(String.raw`(()=>{
  const d=document.querySelector('#dm-grid-dialog'),td=d.querySelector('td[data-r="1"][data-c="1"]');
  td.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,buttons:1}));window.dispatchEvent(new PointerEvent('pointerup'));
  const before=td.getBoundingClientRect(),selected=getComputedStyle(td).backgroundColor,original=td.textContent;
  td.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));const editor=td.querySelector('textarea'),style=getComputedStyle(editor),after=td.getBoundingClientRect(),outline=getComputedStyle(td),frame=getComputedStyle(td,'::after');
  const value={before:[before.width,before.height],after:[after.width,after.height],selected,background:outline.backgroundColor,borders:['Top','Right','Bottom','Left'].map(side=>style['border'+side+'Width']),outline:style.outlineStyle,shadow:style.boxShadow,frame:frame.boxShadow,cellOutline:outline.outlineStyle,focused:document.activeElement===editor,caret:style.caretColor,ink:style.color};
  editor.value='999';editor.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));value.original=original;value.restored=d.querySelector('td[data-r="1"][data-c="1"]').textContent;return value;
 })()`);
 assert.deepEqual(r.before,r.after,theme+' editor dimensions');assert.equal(r.selected,r.background,theme+' selected background');assert.deepEqual(r.borders,['0px','0px','0px','0px'],theme+' internal borders');assert.equal(r.outline,'none',theme+' editor outline');assert.equal(r.shadow,'none',theme+' editor shadow');assert.notEqual(r.frame,'none',theme+' single perimeter frame');assert.equal(r.cellOutline,'none',theme+' no duplicate cell outline');assert.ok(r.focused,theme+' focus');assert.equal(r.caret,r.ink,theme+' caret color');assert.equal(r.restored,r.original);console.log('INTEGRATION_STAGE editor '+theme+' geometry and caret verified');
}
async function verifyTakeoffShell(win,host){
 const wc=win.webContents,entry=pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
 const ledger=require('../desktop/contract-ledger.cjs').createContractLedger(path.join(root,'profile','pilot-data','contracts','ledger'));
 const projectId=crypto.randomUUID(),blockId=crypto.randomUUID();
 assert.equal(ledger.handle({op:'save',expected:0,data:JSON.stringify({contracts:[],contractors:[],statements:[],inquiries:[],settings:{},dmProjects:{version:1,nodes:[{id:projectId,kind:'project',parent:null,name:'پروژه آزمایشی',archived:false},{id:blockId,kind:'block',parent:projectId,name:'A',archived:false}]}})}).status,'saved');
 async function projectShot(contents,name){if(!process.env.DM_TOTAL_FIX_ARTIFACT)return;await contents.executeJavaScript('document.fonts.ready.then(()=>true)');await tick(250);const img=await contents.capturePage();assert.ok(!img.isEmpty());fs.mkdirSync(process.env.DM_TOTAL_FIX_ARTIFACT,{recursive:true});fs.writeFileSync(path.join(process.env.DM_TOTAL_FIX_ARTIFACT,name+'.png'),img.toPNG())}
 const calls=[];ipcMain.handle('panel:pilot',(e,payload)=>{assert.equal(e.sender,wc);assert.equal(e.senderFrame,wc.mainFrame);assert.equal(e.senderFrame.url,entry);calls.push(payload);return host.update(payload)});
 ipcMain.handle('panel:info',()=>({version:'0.3.1',platform:process.platform,phase:3}));
 ipcMain.handle('panel:back',(e,id,entry)=>host.back(id,entry));
 ipcMain.handle('panel:work-items',()=>[]);
 ipcMain.on('panel:total-storage',(event,op)=>{
  assert.equal(op,'get');
  event.returnValue={ok:true,value:null};
 });
 try{
  await win.loadURL(entry);win.show();
  const run=js=>wc.executeJavaScript(js);
  await wait(()=>run("!!document.querySelector('#nav [data-route=takeoff]')"),'Takeoff group nav');
  await run("document.querySelector('#nav [data-route=total-takeoff]').click();void 0");
  assert.ok(await run("document.querySelector('.total-takeoff:not([hidden])')?.innerText.includes('بانک مصالح')"),'Independent total takeoff alongside restored dashboards');
  assert.ok(await run("document.querySelectorAll('#nav [data-route=takeoff]').length===1&&!document.querySelector('#nav [data-route=rebar]')&&!document.querySelector('#nav [data-route=concrete]')"),'One takeoff entry before opening');
  await run("document.querySelector('#nav [data-route=takeoff]').click();void 0");
  assert.ok(await run("document.querySelector('.takeoff-page:not([hidden]) .takeoff-overview-grid').children.length===3&&document.querySelector('.takeoff-page:not([hidden]) [data-takeoff-library]')&&document.querySelector('#nav [data-route=takeoff-saze]')&&document.querySelector('#nav [data-route=takeoff-saft]')&&document.querySelector('#nav [data-route=takeoff-nazok]')&&document.querySelector('#nav [data-route=takeoff-library]')"),'Takeoff dashboard and expandable navigation');
  assert.ok(await run("(()=>{const [a,b,c]=[...document.querySelectorAll('.takeoff-page:not([hidden]) .takeoff-category-card')].map(n=>n.getBoundingClientRect());return [a,b,c].every(x=>x.width>0&&x.height>0)&&[a,b,c].every((x,i,all)=>all.slice(i+1).every(y=>Math.abs(x.top-y.top)>1||Math.abs(x.bottom-y.bottom)<1))})()"),'Category cards align within each responsive row');
  assert.equal(calls.filter(x=>x).length,0,'Overview must not load either legacy renderer');await wait(()=>run("document.querySelector('#nav .nav-subgroup').classList.contains('expanded')"),'Expanded group');await run("document.querySelector('#nav [data-route=takeoff]').click();void 0");assert.ok(await run("document.querySelector('#nav .nav-subgroup').inert&&!document.querySelector('#nav .nav-subgroup').classList.contains('expanded')"),'Collapse on second click');await run("document.querySelector('#nav [data-route=takeoff]').click();void 0");assert.ok(await run("!document.querySelector('#nav .nav-subgroup').inert"),'Expand on third click');
  await run("document.querySelector('[data-category=takeoff-saze]').click();void 0");
  assert.ok(await run("document.querySelectorAll('.takeoff-category-page:not([hidden]) [data-takeoff-entry]').length===3"),'Structural tools');
  await run("document.querySelector('[data-takeoff-entry=volume]').click();void 0");
  assert.ok(await run("document.querySelector('.pilot-page:not([hidden]) .pilot-bar').textContent.includes('حجم بتن')&&document.querySelector('#nav [data-route=takeoff]').classList.contains('active-parent')"),'Existing concrete route');
  await wait(()=>run("document.querySelector('.pilot-page:not([hidden]) .pilot-status').textContent.includes('نسخه آزمایشی')"),'Concrete opens on selection');
  const concreteUrl=pathToFileURL(path.resolve(__dirname,'../..',lookup('concrete').path)).href;
  const concrete=webContents.getAllWebContents().find(c=>c.getURL()===concreteUrl);
  assert.ok(concrete,'Concrete renderer reached');
  assert.ok(await concrete.executeJavaScript("Boolean(document.getElementById('dm-concrete-project-picker'))"));
  await wait(()=>concrete.executeJavaScript("!!document.querySelector('#subTabs [data-module=vol].active')&&!document.querySelector('#dm-concrete-landing[open]')"),'Volume entry targets existing concrete calculation');
  await concrete.executeJavaScript("document.querySelector('#dm-concrete-dashboard-open').click();document.querySelector('#dm-concrete-landing [data-takeoff-entry=exact]').click();document.getElementById('dm-concrete-project-picker').click();void 0");
  await wait(()=>concrete.executeJavaScript("!!document.querySelector('.dm-project-choice[open]')"),'Concrete shared project picker');
  assert.equal(await concrete.executeJavaScript("document.querySelector('[data-shared-location]').options.length"),2);
  await projectShot(concrete,'concrete-shared-project');
  assert.equal(await host.back('concrete','home'),true);
  await wait(()=>concrete.executeJavaScript("!document.querySelector('.dm-project-choice[open]')&&document.querySelector('#dm-exact-dialog').open"),'Back closes only picker');
  await concrete.executeJavaScript("[...document.querySelectorAll('#dm-exact-dialog button')].find(b=>b.textContent==='بستن').click();void 0");
  await wait(()=>concrete.executeJavaScript("!!document.querySelector('#dm-concrete-landing[open]')&&!document.querySelector('#dm-exact-dialog[open]')"),'Wait for asynchronous exact close and dashboard restoration');
  const concreteFlow=await concrete.executeJavaScript(`(()=>{
   const landing=document.querySelector('#dm-concrete-landing'),exact=document.querySelector('#dm-exact-dialog');
   const initial=landing.open&&landing.querySelector('[data-metric=volume] dd').textContent==='—';
   landing.querySelector('[data-takeoff-entry=quick]').click();
   const quick=!landing.open&&!exact.open;
   document.querySelector('#dm-concrete-dashboard-open').click();
   landing.querySelector('[data-takeoff-entry=exact]').click();
   const inExact=exact.open&&!landing.open;
   const field=key=>exact.querySelector('[data-exact-control='+key+']');
   const click=label=>[...exact.querySelectorAll('button')].find(b=>b.textContent===label).click();
   field('name').value='پروژه داشبورد';
   for(const [label,unit,value] of [['بتن کف','m³','6.25'],['بدنه','m²','12.5'],['بتن تیر','m³','1.5']]){
    field('label').value=label;field('reference').value='QA-01';
    const method=field('method');method.value='manual';method.dispatchEvent(new Event('change'));
    field('unit').value=unit;field('waste').value='10';
    exact.querySelector('[data-exact-field=quantity]').value=value;click('افزودن قلم');
   }
   click('بستن');
   return {initial,quick,inExact}
  })()`);
  assert.deepEqual(concreteFlow,{initial:true,quick:true,inExact:true},'Dashboard hands off to the existing quick and exact tools');
  const concreteMetrics=await wait(()=>concrete.executeJavaScript("(()=>{const p=document.querySelector('#dm-concrete-landing[open]');return p&&{values:[...p.querySelectorAll('.dm-takeoff-metric dd')].map(n=>n.firstChild.textContent),recent:p.querySelector('.dm-takeoff-recent li bdi')?.textContent,project:p.querySelector('.dm-takeoff-context').textContent}})()"),'Concrete dashboard returns after exact editing');
  assert.deepEqual(concreteMetrics,{values:['۳','۷٫۷۵','۱۲٫۵'],recent:'بتن تیر',project:'پروژه داشبورد'},'Dashboard separates net surface and volume using the saved project');
  await run("document.querySelector('#nav [data-route=takeoff]').click();void 0");
  assert.ok(await run("!!document.querySelector('.takeoff-page:not([hidden]) [data-resume=concrete]')"),'Parent route returns to the overview and remembers the open tool');
  await run("document.querySelector('[data-resume=concrete]').click();void 0");
  await wait(()=>run("document.querySelector('.pilot-page:not([hidden]) .pilot-status').textContent.includes('نسخه آزمایشی')"),'Resume returns to concrete');
  await run("document.querySelector('.pilot-page:not([hidden]) [data-takeoff-overview]').click();void 0");
  assert.ok(await run("!!document.querySelector('.takeoff-page:not([hidden]) h1')"),'Tool toolbar returns to the overview');
  await run("document.querySelector('#nav [data-route=takeoff-library]').click();void 0");
  assert.ok(await run("document.querySelectorAll('.takeoff-library-page:not([hidden]) .takeoff-category-card').length===3"),'Library categories');
  await run("document.querySelector('[data-category=takeoff-library-saze]').click();void 0");
  assert.ok(await run("document.querySelector('.takeoff-library-page:not([hidden]) [data-open-rebar-library]').textContent.includes('کتابخانه متره میلگرد')"),'Existing rebar library gateway');
  await run("document.querySelector('#nav [data-route=takeoff]').click();void 0");
  await run("document.querySelector('.takeoff-page:not([hidden]) [data-takeoff-library]').click();void 0");
  await run("document.querySelector('.takeoff-library-page:not([hidden]) [data-category=takeoff-library-saze]').click();void 0");
  await run("document.querySelector('.takeoff-library-page:not([hidden]) [data-open-rebar-library]').click();void 0");
  await wait(()=>run("document.querySelector('.pilot-page:not([hidden]) .pilot-status').textContent.includes('نسخه آزمایشی')"),'Direct shell library ready');
  const rebar=webContents.getAllWebContents().find(c=>c!==wc&&c.getURL().includes('app.asar')&&c.getURL().endsWith('index.html'));
  assert.ok(rebar&&await rebar.executeJavaScript("!!document.querySelector('#dm-library-dialog[open]')"),'Actual library reached from shell');
  assert.ok(await rebar.executeJavaScript("Boolean(document.getElementById('dm-grid-project-picker'))"));
  assert.ok(await rebar.executeJavaScript("document.querySelector('#dm-library-dialog').textContent.includes('CI پروژه')"),'Existing records preserved through group entry');
  assert.ok(calls.some(x=>x?.id==='rebar'&&x.entry==='library'),'Bounded library entry requested');
  await run("document.querySelector('#shell-back').click();void 0");
  await wait(()=>run("!!document.querySelector('.takeoff-library-page:not([hidden]) [data-open-rebar-library]')"),'Back returns to actual library origin');
  await run("document.querySelector('#nav [data-route=takeoff-saze]').click();void 0");
  await run("document.querySelector('.takeoff-category-page:not([hidden]) [data-open-takeoff=rebar]').click();void 0");
  await wait(()=>rebar.executeJavaScript("!!document.querySelector('#dm-rebar-landing[open]')&&!document.querySelector('#dm-library-dialog[open]')"),'Normal entry resets dashboard after library');
  await rebar.executeJavaScript("document.querySelector('#dm-rebar-landing [data-takeoff-entry=exact]').click();document.getElementById('dm-grid-project-picker').click();void 0");
  await wait(()=>rebar.executeJavaScript("!!document.querySelector('.dm-project-choice[open]')"),'Rebar shared location picker');
  assert.equal(await rebar.executeJavaScript("document.querySelector('[data-shared-location]').options.length"),3);
  await projectShot(rebar,'rebar-shared-location');
  assert.equal(await host.back('rebar','home'),true);
  await wait(()=>rebar.executeJavaScript("!document.querySelector('.dm-project-choice[open]')&&document.querySelector('#dm-grid-dialog').open"),'Back keeps exact workbook open');
  await host.back('rebar','home');
  await wait(()=>rebar.executeJavaScript("!!document.querySelector('#dm-rebar-landing[open]')"),'Return to rebar dashboard');
  await rebar.executeJavaScript("document.querySelector('#dm-rebar-landing [data-takeoff-entry=quick]').click();document.getElementById('dm-quick-library').click();void 0");
  await wait(()=>rebar.executeJavaScript("!!document.querySelector('.dm-grid-question[open] [data-quick-project]')"),'Quick catalog action');
  await rebar.executeJavaScript("document.querySelector('.dm-grid-question [data-quick-project]').click();void 0");
  await wait(()=>rebar.executeJavaScript("!!document.querySelector('.dm-project-choice[open]')"),'Quick catalog picker');
  await rebar.executeJavaScript("document.querySelector('[data-shared-location]').selectedIndex=2;document.querySelector('[data-shared-location]').dispatchEvent(new Event('change'));document.querySelector('.dm-project-choice [data-apply]').click();void 0");
  await wait(()=>rebar.executeJavaScript("!document.querySelector('.dm-project-choice[open]')&&document.querySelector('.dm-grid-question[open] input').value==='پروژه آزمایشی'"),'Quick location selected');
  const layoutCheck=()=>rebar.executeJavaScript("(()=>{const p=document.querySelector('.dm-grid-question[open]'),f=[...p.querySelectorAll('.dm-question-field')],a=f.map(x=>x.querySelector('input').getBoundingClientRect()),labels=f.map(x=>x.querySelector('.dm-question-label').getBoundingClientRect()),b=p.querySelector('[data-quick-project]').getBoundingClientRect(),r=p.getBoundingClientRect();return f.length===2&&Math.abs(a[0].right-a[1].right)<2&&Math.abs(a[0].height-a[1].height)<1&&labels.every((x,i)=>x.bottom<=a[i].top)&&Math.abs(a[0].top-b.top)<1&&Math.abs(a[0].height-b.height)<1&&b.left>=r.left&&a.every(x=>x.right<=r.right&&x.left>=r.left)&&p.scrollWidth<=p.clientWidth+1})()");
  assert.equal(await layoutCheck(),true,'Aligned registration field labels, inputs and picker without overflow');
  await projectShot(rebar,'quick-shared-project-aligned');
  win.setSize(900,720);
  await tick(300);
  assert.equal(await layoutCheck(),true,'Aligned registration on narrower window');
  await projectShot(rebar,'quick-shared-project-narrow');
  win.setSize(1440,900);await tick(200);
  await rebar.executeJavaScript("document.querySelector('.dm-grid-question[open]').close();void 0");
  await run("document.querySelector('#nav [data-route=dashboard]').click();void 0");
  await wait(()=>run("!!document.querySelector('.page:not([hidden]) .metrics')"),'Return dashboard');
  assert.ok(await run("document.querySelector('#nav [data-route=takeoff]')&&!document.querySelector('#nav .nav-subgroup')"),'Group collapses outside takeoff');
  await run("const q=document.getElementById('query');q.value='متره و برآورد';q.dispatchEvent(new Event('input',{bubbles:true}));void 0");
  assert.ok(await run("!!document.querySelector('#results [data-route=takeoff]')"),'Group searchable');
  console.log('INTEGRATION_STAGE actual shell takeoff navigation, lazy loading and existing library PASS');
 }finally{ipcMain.removeHandler('panel:pilot');ipcMain.removeHandler('panel:info')}
}
(async()=>{
 let win,pilots;
 try{
  await app.whenReady();win=new BrowserWindow({show:false,width:1440,height:900,webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true}});
  await win.loadURL('about:blank');win.show();console.log('INTEGRATION_STAGE window ready');pilots=createPilots(win,{correspondence:{launch:async file=>shell.openPath(file),probe:async file=>managerProbeOverride?managerProbeOverride(file):officeManager.probe(file),watch:false}});
  const excelXml='<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="s1"><Interior ss:Color="#113355" ss:Pattern="Solid"/><Borders><Border ss:Position="Left" ss:LineStyle="Continuous"/></Borders></Style></Styles><Worksheet><Table ss:ExpandedColumnCount="2" ss:ExpandedRowCount="2"><Column ss:Width="75"/><Row ss:Height="30"><Cell ss:StyleID="s1"><Data ss:Type="Number">0.7512345678901234</Data></Cell><Cell ss:Formula="=RC[-1]*2"><Data ss:Type="Number">1.5024691357802468</Data></Cell></Row><Row><Cell ss:MergeAcross="1"><Data ss:Type="String">001</Data></Cell></Row></Table></Worksheet></Workbook>';
  const pasted=await win.webContents.executeJavaScript('('+readExcelClipboard.toString()+')('+JSON.stringify(excelXml)+',('+createGrid.toString()+')(),4,3)');
  assert.deepEqual(pasted.cells,[['0.7512345678901234','=D5*2'],['001','']]);
  assert.deepEqual(pasted.merges,[[1,0,1,1]]);
  assert.deepEqual(pasted.styles['0,0'],{fill:'#113355',borders:['left'],numeric:true});
  assert.equal(pasted.styles['1,0'].format,'text');
  assert.equal(pasted.widths[0],100);
  assert.equal(pasted.heights[0],40);
  const grid=createGrid(),sheet=grid.validateSheet({...grid.sheet(),cells:[[pasted.cells[0][0]]],styles:{'0,0':pasted.styles['0,0']}});
  assert.equal(grid.evaluate(sheet)(0,0),0.7512345678901234);
  const values=await win.webContents.executeJavaScript('('+readExcelClipboard.toString()+')('+JSON.stringify(excelXml)+',('+createGrid.toString()+')(),4,3,true)');
  assert.deepEqual(values.cells,[['0.7512345678901234',String(1.5024691357802468)],['001','']]);
  const legacy=lookup('correspondence').path,folder=path.resolve(__dirname,'../..',path.dirname(legacy),'fonts'),fontPath=path.join(folder,'BNazanin.ttf'),chosen=fontInfo(fs.readFileSync(fontPath)).family;
  const oldPicker=dialog.showOpenDialog;dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fontPath]});try{assert.equal((await fontLibrary().importFont()).status,'done');await fontLibrary().setDefault(chosen)}finally{dialog.showOpenDialog=oldPicker}
  console.log('INTEGRATION_STAGE uploaded font selected '+chosen);
  const result=await pilots.update({id:'rebar',rect:{x:0,y:0,width:1400,height:860},theme:'light'});console.log('INTEGRATION_STAGE pilot update '+JSON.stringify(result));assert.equal(result.status,'ready','Real rebar pilot failed to load');
  const wc=webContents.getAllWebContents().find(c=>c!==win.webContents&&c.getURL().includes('app.asar')&&c.getURL().endsWith('index.html'));assert.ok(wc,'Missing rebar webContents');
  wc.on('console-message',(_e,details)=>{const msg=typeof details==='object'?details.message:String(details);if(msg?.includes('INTEGRATION_STAGE'))console.log(msg)});
  await wc.executeJavaScript("window.alert=(s)=>{console.log('INTEGRATION_STAGE alert: '+s);throw Error(String(s))};window.confirm=(s)=>{console.log('INTEGRATION_STAGE confirm: '+s);return true};void 0;");
  const report=await wc.executeJavaScript('('+quickWorkflow.toString()+')('+JSON.stringify(chosen)+')');
  await verifyEditor(wc,'light');
  console.log('INTEGRATION_STAGE renderer workflow complete');const raw={unified:true,workbook:report.exact.workbook,summary:report.exact.summary,paper:'A4',orientation:'landscape'};
  const target=path.join(root,'actual-report.xlsx');dialog.showSaveDialog=async()=>({canceled:false,filePath:target});
  const saved=await wc.executeJavaScript('window.api.gridExport('+JSON.stringify({...raw,type:'xlsx'})+')');
  assert.equal(saved.status,'done');const xlsx=fs.readFileSync(target);assert.equal(xlsx.readUInt32LE(0),0x04034b50);assert.ok(!xlsx.includes(Buffer.from('خلاصه وزن میلگرد بر اساس قطر')));const styles=readOfficeZip(xlsx).find(x=>x.name==='xl/styles.xml').data.toString('utf8');assert.ok(styles.includes('name val="'+chosen+'"'),'Rebar XLSX font');
  console.log('INTEGRATION_STAGE xlsx saved');const pending=wc.executeJavaScript('window.api.gridExport('+JSON.stringify({...raw,type:'pdf'})+')');
  const preview=await wait(()=>BrowserWindow.getAllWindows().find(w=>w!==win&&w.getTitle().includes('پیش‌نمایش PDF')),'Real PDF preview');
  await pending;console.log('INTEGRATION_STAGE PDF shown');const pdfView=preview.contentView.children.find(v=>v.webContents&&v.webContents!==preview.webContents&&v.webContents.getURL().startsWith('file:'));assert.ok(pdfView,'Actual PDF preview child');const pdfURL=pdfView.webContents.getURL(),pdfFilePath=require('node:url').fileURLToPath(pdfURL);assert.equal(fs.readFileSync(pdfFilePath).subarray(0,4).toString(),'%PDF');assert.ok(await preview.webContents.executeJavaScript('!!document.getElementById("save")&&!!document.getElementById("back")'),'Fixed PDF action toolbar')
  assert.equal(pdfView.getBounds().x,24,'PDF has an outside-click margin');await preview.webContents.executeJavaScript('document.body.dispatchEvent(new MouseEvent("dblclick",{bubbles:true,clientX:5,clientY:5}));true').catch(()=>{});await wait(()=>preview.isDestroyed(),'PDF backdrop double click closes preview');
  assert.equal((await pilots.update({id:'rebar',rect:{x:0,y:0,width:1400,height:860},theme:'dark'})).status,'ready');
  const dark=await wc.executeJavaScript(`(()=>{
   const grid=document.querySelector('#dm-grid-dialog');grid.querySelector('.dm-sheet-tabs [role=tab]').click();
   const td=grid.querySelector('td[data-r="1"][data-c="1"]');
   const background=getComputedStyle(td).backgroundColor;
   [...grid.querySelectorAll('button')].find(b=>b.textContent==='وزن کل به تفکیک').click();
   const chooser=document.querySelector('.dm-summary-select[open]');if(!chooser)throw Error('Multiple sheets must prompt for summary selection');const choices=[...chooser.querySelectorAll('input[type=checkbox]')];choices.forEach((x,i)=>x.checked=i===0);[...chooser.querySelectorAll('button')].find(b=>b.textContent==='نمایش خلاصه').click();
   const summary=document.querySelector('.dm-weight-dialog[open]');if(!summary||!summary.textContent.includes('20'))throw Error('Selected sheet summary incorrect');
   const summaryColor=getComputedStyle(summary.querySelector('td')).backgroundColor;
   summary.close();return {background,summaryColor};
  })()`);
  const darkRgb=/rgb\(32, 34, 38\)|color\(srgb 0\.125/;
  assert.match(dark.background,darkRgb);assert.match(dark.summaryColor,darkRgb);await verifyEditor(wc,'dark');
  const direct={id:'rebar',rect:{x:0,y:0,width:1400,height:860},theme:'dark',entry:'library',entryToken:1};
  assert.equal((await pilots.update(direct)).status,'ready');assert.ok(await wc.executeJavaScript("!!document.querySelector('#dm-library-dialog[open]')"),'Direct library entry');
  await wc.executeJavaScript("window.dmRebarBack();void 0");
  assert.equal((await pilots.update(direct)).status,'ready');assert.ok(await wc.executeJavaScript("!document.querySelector('#dm-library-dialog[open]')"),'Resize must not reopen library');
  assert.equal((await pilots.update({...direct,entryToken:2})).status,'ready');assert.ok(await wc.executeJavaScript("!!document.querySelector('#dm-library-dialog[open]')"),'New explicit entry opens library');
  assert.equal((await pilots.update({...direct,id:'concrete'})).status,'rejected','Library entry restricted to rebar');
  console.log('INTEGRATION_STAGE takeoff library entry and replay protection verified');
  for(const id of ['concrete','checklists-permit','checklists-asbuilt-shop','correspondence']){
   console.log('INTEGRATION_STAGE pilot '+id);const r=await pilots.update({id,rect:{x:0,y:0,width:1400,height:860},theme:'dark'});assert.equal(r.status,'ready','Pilot startup: '+id);
  }
  if(process.env.DM_TOTAL_FIX_ARTIFACT){
   await pilots.update({id:'concrete',rect:{x:0,y:0,width:1400,height:860},theme:'dark',entry:'surface',entryToken:991});
   const url=pathToFileURL(path.resolve(__dirname,'../..',lookup('concrete').path)).href;
   const concrete=webContents.getAllWebContents().find(c=>c.getURL().split('#')[0]===url);
   assert.ok(concrete,'Concrete renderer');
   const result=await concrete.executeJavaScript(`(()=>{document.getElementById('dm-concrete-landing')?.close();goSection('saze');goModule('sf');state.items.sf=[{...newItem('sf'),name:'دیوار برشی ۴۰ سانتی‌متر',a:12,b:.4,c:4,count:1,mode:'two'},{...newItem('sf'),name:'دیوار برشی ۸۰ سانتی‌متر',a:18,b:.8,c:4,count:1,mode:'two'}];renderAll();document.getElementById('chart').scrollIntoView({block:'center'});return {rows:document.querySelectorAll('.dm-chart-share').length,donuts:document.querySelectorAll('.dm-concrete-chart-pair>svg').length}})()`);
   assert.equal(result.rows,2);assert.equal(result.donuts,1);
   fs.mkdirSync(process.env.DM_TOTAL_FIX_ARTIFACT,{recursive:true});await tick(400);try{const image=await concrete.capturePage(undefined,{stayHidden:true});assert.ok(!image.isEmpty());fs.writeFileSync(path.join(process.env.DM_TOTAL_FIX_ARTIFACT,'concrete-results.png'),image.toPNG())}catch(e){console.log('Concrete capture retry: '+e);try{const image=await win.capturePage();assert.ok(!image.isEmpty());fs.writeFileSync(path.join(process.env.DM_TOTAL_FIX_ARTIFACT,'concrete-results.png'),image.toPNG())}catch(error){console.log('Concrete screenshot unavailable: '+error)}}
  }
  for(const [id,selector,cell,textSelector] of [
   ['checklists-permit','tr.item:not(.checked)','td','.txt'],
   ['checklists-asbuilt-shop','.item',null,'.itop h3']
  ]){
   const url=pathToFileURL(path.resolve(__dirname,'../..',lookup(id).path)).href;
   const surface=webContents.getAllWebContents().find(c=>c.getURL().split('#')[0]===url);
   assert.ok(surface,'Checklist renderer: '+id);
   for(const theme of ['light','dark']){
    assert.equal((await pilots.update({id,rect:{x:0,y:0,width:1400,height:860},theme})).status,'ready');
    const point=await surface.executeJavaScript(`(()=>{
     const row=document.querySelector(${JSON.stringify(selector)});
     row.scrollIntoView({block:'center'});
     const r=row.getBoundingClientRect();
     return {x:r.left+r.width/2,y:r.top+Math.min(16,r.height/2)}
    })()`);
    surface.debugger.attach();
    try{
     await surface.debugger.sendCommand('Input.dispatchMouseEvent',{type:'mouseMoved',...point});
     const state=await wait(()=>surface.executeJavaScript(`(()=>{
      const row=document.querySelector(${JSON.stringify(selector)});
      if(!row.matches(':hover'))return null;
      const cell=${JSON.stringify(cell)}?row.querySelector(${JSON.stringify(cell)}):row;
      const css=getComputedStyle(cell);
      return {bg:css.backgroundColor,border:css.borderBottomColor,color:getComputedStyle(row.querySelector(${JSON.stringify(textSelector)})).color};
     })()`),'Mouse hover on '+id+' in '+theme);
     assert.equal(state.bg,theme==='dark'?'rgb(41, 43, 48)':'rgb(238, 237, 233)');
     assert.equal(state.color,theme==='dark'?'rgb(232, 234, 237)':'rgb(29, 28, 26)');
     assert.notEqual(state.border,'rgb(240, 243, 249)','Checklist separators use the active theme')
    }finally{surface.debugger.detach()}
   }
  }
  assert.equal((await pilots.update({id:'correspondence',rect:{x:0,y:0,width:1400,height:860},theme:'dark'})).status,'ready');
  const correspondent=webContents.getAllWebContents().find(c=>c!==win.webContents&&c.getURL().endsWith('/renderer/index.html')&&decodeURIComponent(c.getURL()).includes('مکاتبه گر'));assert.ok(correspondent,'Correspondence renderer');
  const doc={kind:'letter',subKind:'internal',fields:{org:'دفتر فنی',subject:'CI فونت',number:'CI-01',recipient:'مهندس پروژه',sender:'آزمایش'},blocks:[{t:'p',runs:[{text:'آزمایش متن فارسی و English 123',b:true}]}]};
  const call=(name,p)=>correspondent.executeJavaScript('window.api.'+name+'('+JSON.stringify(p)+')');
  const html=await call('previewHtml',doc);assert.ok(html.includes('font-family:'+JSON.stringify(chosen)),'Correspondence preview font CSS');
  const previewXlsx=Buffer.from(await call('previewWorkbook',{doc}));const xlsxFile=path.join(root,'letter.xlsx');
  dialog.showSaveDialog=async()=>({canceled:false,filePath:xlsxFile});assert.ok((await call('exportRun',{doc,format:'xlsx',forceDialog:true})).ok);
  assert.deepEqual(fs.readFileSync(xlsxFile),previewXlsx,'Preview and saved correspondence XLSX differ');
  assert.ok(readOfficeZip(previewXlsx).find(x=>x.name==='xl/styles.xml').data.toString().includes('name val="'+chosen+'"'));
  const wordFile=path.join(root,'letter.docx');dialog.showSaveDialog=async()=>({canceled:false,filePath:wordFile});assert.ok((await call('exportRun',{doc,format:'docx',forceDialog:true})).ok);
  const word=readOfficeZip(fs.readFileSync(wordFile)).find(x=>x.name==='word/document.xml').data.toString('utf8');assert.ok(word.includes('w:cs="'+chosen+'"')&&word.includes('آزمایش متن فارسی و English 123'),'Real DOCX text and font');
  const pdfFile=path.join(root,'letter.pdf');dialog.showSaveDialog=async()=>({canceled:false,filePath:pdfFile});assert.ok((await call('exportRun',{doc,format:'pdf',forceDialog:true})).ok);assert.equal(fs.readFileSync(pdfFile).subarray(0,4).toString(),'%PDF');
  // Real DOCX/XLSX template packages with body and metadata placeholders.
  const docRoot=path.resolve(__dirname,'../..',path.dirname(path.dirname(legacy))),legacyLib=name=>require(path.join(docRoot,'lib',name));
  const templateDoc={...doc,fields:{...doc.fields,subject:'{{موضوع}}',number:'{{شماره}}'},blocks:[{t:'p',runs:[{text:'{{متن}}'}]}]};
  const wordTemplate=Buffer.from(legacyLib('docx').buildDocx(templateDoc)),excelTemplate=Buffer.from(legacyLib('xlsx').buildXlsx(templateDoc));
  const wordTemplateFile=path.join(root,'letter-template.docx');fs.writeFileSync(wordTemplateFile,wordTemplate);
  dialog.showOpenDialog=async()=>({canceled:false,filePaths:[wordTemplateFile]});
  const addedWord=await call('tplPick',{kind:'docx'});assert.equal(addedWord.added.length,1,JSON.stringify(addedWord.errors));assert.equal(addedWord.added[0].hasBody,true);
  const wordId=addedWord.added[0].id;
  const addBytes=(kind,name,bytes,category='shared')=>correspondent.executeJavaScript('window.api.tplAddBytes({kind:'+JSON.stringify(kind)+',category:'+JSON.stringify(category)+',files:[{name:'+JSON.stringify(name)+',bytes:new Uint8Array('+JSON.stringify([...bytes])+')}]})');
  const makeTemplate=(bytes,format)=>{const e=readOfficeZip(bytes),manifest=e.find(x=>x.name==='[Content_Types].xml'),before=format==='docx'?'wordprocessingml.document.main+xml':'spreadsheetml.sheet.main+xml',after=format==='docx'?'wordprocessingml.template.main+xml':'spreadsheetml.template.main+xml';assert.ok(manifest.data.toString().includes(before));manifest.data=Buffer.from(manifest.data.toString().replace(before,after));return Buffer.from(legacyLib('zip').zip(e))};
  const dotx=makeTemplate(wordTemplate,'docx'),xltx=makeTemplate(excelTemplate,'xlsx');
  const dotxFile=path.join(root,'layout.DOTX');fs.writeFileSync(dotxFile,dotx);
  dialog.showOpenDialog=async(_win,options)=>{assert.ok(options.filters[0].extensions.includes('dotx'));assert.ok(options.filters[1].extensions.includes('xlsb'));return {canceled:false,filePaths:[dotxFile]}};
  const wordLayout=await call('tplPick',{kind:'docx'});assert.equal(wordLayout.added.length,1,JSON.stringify(wordLayout.errors));assert.equal(wordLayout.added[0].ext,'dotx');
  const sheetLayout=await addBytes(null,'layout.XLTX',xltx);assert.equal(sheetLayout.added.length,1,JSON.stringify(sheetLayout.errors));assert.equal(sheetLayout.added[0].ext,'xltx');
  const normalizedWord=path.join(root,'normalized-dotx.docx');dialog.showSaveDialog=async()=>({canceled:false,filePath:normalizedWord});
  assert.ok((await call('exportRun',{doc,format:'docx',templateId:wordLayout.added[0].id,forceDialog:true})).ok);
  const wordParts=readOfficeZip(fs.readFileSync(normalizedWord));assert.match(wordParts.find(e=>e.name==='[Content_Types].xml').data.toString(),/wordprocessingml.document.main\+xml/);assert.match(wordParts.find(e=>e.name==='word/document.xml').data.toString(),/آزمایش متن فارسی/);
  const normalizedXlsx=Buffer.from(await call('previewWorkbook',{doc,templateId:sheetLayout.added[0].id}));assert.match(readOfficeZip(normalizedXlsx).find(e=>e.name==='[Content_Types].xml').data.toString(),/spreadsheetml.sheet.main\+xml/);
  assert.deepEqual(fs.readFileSync(dotxFile),dotx,'Original DOTX unchanged');
  const rtf=Buffer.from('{\\rtf1\\ansi Original layout}'),native=await addBytes(null,'old-layout.RTF',rtf);assert.equal(native.added.length,1);const nativeId=native.added[0].id;assert.equal(native.added[0].nativeOnly,true);
  await assert.rejects(()=>call('exportRun',{doc,format:'docx',templateId:nativeId,forceDialog:true}),/برنامه اصلی/);
  const oldNativeOpen=shell.openPath;let nativePath;
  shell.openPath=async file=>{nativePath=file;return ''};
  try{const d=await call('draftStart',{doc,format:'docx',templateId:nativeId,original:true});assert.ok(d.ok&&nativePath.endsWith('.rtf'));assert.deepEqual(fs.readFileSync(nativePath),rtf);
   const edited=Buffer.from('{\\rtf1\\ansi Edited layout}');fs.writeFileSync(nativePath,edited);
   const review=await call('draftPreview',{id:d.draft.id});assert.equal(review.ok,false);assert.ok(review.reviewHash);
   const finalRtf=path.join(root,'native-final.rtf');dialog.showSaveDialog=async()=>({canceled:false,filePath:finalRtf});const fin=await call('draftFinish',{id:d.draft.id,reviewHash:review.reviewHash});assert.ok(fin.ok&&fin.entry.ext==='rtf');assert.deepEqual(fs.readFileSync(finalRtf),edited);assert.ok((await call('archiveOpen',{id:fin.entry.id})).ok);
  }finally{shell.openPath=oldNativeOpen}
  console.log('INTEGRATION_STAGE expanded Office template formats PASS');
  const bad=await addBytes('xlsx','wrong.xlsx',Buffer.from('not an Excel file'));assert.equal(bad.added.length,0);assert.equal(bad.errors.length,1);
  const noTokens=await addBytes('xlsx','without-tokens.xlsx',previewXlsx);assert.equal(noTokens.added.length,1,'Static workbook can be configured');const staticId=noTokens.added[0].id;
  await assert.rejects(()=>call('previewWorkbook',{doc,templateId:staticId}),/محل حداقل یک فیلد/);
  const inspected=await call('tplInspect',{id:staticId});assert.equal(inspected.ok,true);assert.ok(inspected.source.sheets.length);
  const part=inspected.source.sheets[0].part,cell=inspected.source.sheets[0].cells.find(c=>c.text.includes('آزمایش متن فارسی')&&!c.formula)?.address||inspected.source.sheets[0].cells.find(c=>c.text&&!c.formula)?.address;assert.ok(cell);
  assert.ok((await call('tplSetDesign',{id:staticId,design:{preserveFont:true,mappings:[{field:'متن',part,cell}]}})).ok);
  const staticPreview=Buffer.from(await call('previewWorkbook',{doc,templateId:staticId}));
  assert.ok(readOfficeZip(staticPreview).some(e=>e.name===part&&e.data.toString('utf8').includes('آزمایش متن فارسی')));
  const customConfigured=await call('tplSetDesign',{id:staticId,design:{preserveFont:true,customFields:['کد کنترل'],mappings:[{field:'متن',part,cell}]}});assert.ok(customConfigured.ok);assert.ok((await call('tplInspect',{id:staticId})).fields.includes('کد کنترل'));
  const staticSource=await call('tplInspect',{id:staticId});assert.deepEqual(staticSource.source,inspected.source,'Saved mapping never mutates original template');
  const staticWord=await addBytes('docx','without-tokens.docx',fs.readFileSync(wordFile));assert.equal(staticWord.added.length,1);
  const sourceWord=await call('tplInspect',{id:staticWord.added[0].id}),paragraph=sourceWord.source.paragraphs.find(p=>p.selectable&&p.text.includes('آزمایش متن فارسی'));assert.ok(paragraph,'Selectable original paragraph');
  assert.ok((await call('tplSetDesign',{id:staticWord.added[0].id,design:{preserveFont:true,mappings:[{field:'متن',paragraph:paragraph.index}]}})).ok);
  const trialWord=path.join(root,'trial.docx'),archiveBefore=(await call('archiveList')).length;dialog.showSaveDialog=async()=>({canceled:false,filePath:trialWord});
  assert.ok((await call('tplTrial',{id:staticWord.added[0].id})).trial);
  assert.equal((await call('archiveList')).length,archiveBefore,'Trial is never archived as correspondence');
  assert.ok(readOfficeZip(fs.readFileSync(trialWord)).find(e=>e.name==='word/document.xml').data.toString('utf8').includes('این متن آزمایشی'));
  assert.deepEqual((await call('tplInspect',{id:staticWord.added[0].id})).source,sourceWord.source);
  const managerRoot='#dm-correspondence-manager';
  const openDashboard=()=>correspondent.executeJavaScript("document.querySelector('#dm-correspondence-manager [data-view=home]').click();void 0");
  const clickDestination=key=>correspondent.executeJavaScript("document.querySelector("+JSON.stringify(managerRoot+' [data-destination='+key+']')+").click();void 0");
  const openMinutesLibrary=async()=>{
   await correspondent.executeJavaScript("document.querySelector('#dm-correspondence-manager [data-view=minutes]').click();void 0");
   await clickDestination('library');
  };
  await wait(()=>correspondent.executeJavaScript("!!document.querySelector('#dm-correspondence-manager .dmc-dashboard')"),'Correspondence dashboard');
  assert.ok(await correspondent.executeJavaScript("document.querySelector('[data-dashboard=home]')&&document.querySelectorAll('[data-dashboard=home] [data-section-link]').length===3&&!document.querySelector('[data-dashboard=home] [data-destination]')"),'Manager dashboard shows all sections without opening the library');
  assert.ok(await correspondent.executeJavaScript("(()=>{const nodes=[...document.querySelectorAll('.dmc-dashboard-summary .dmc-card')];const bounds=nodes.map(node=>node.getBoundingClientRect());return bounds.length===3&&bounds.every(r=>r.top===bounds[0].top&&r.bottom===bounds[0].bottom)})()"),'All correspondence KPIs have the same horizontal boundaries');
  // Real drag/drop in a category, no PDF or body editor in the new surface.
  await openMinutesLibrary();
  await correspondent.executeJavaScript("(()=>{const dt=new DataTransfer();dt.items.add(new File([new Uint8Array("+JSON.stringify([...excelTemplate])+ ")],'ci-template.xlsx'));document.getElementById('dmc-drop').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));return true})()");
  const uploadedExcel=await wait(async()=>{const result=await call('tplList');return result.list.find(t=>t.fileName==='ci-template.xlsx')},'Actual Excel template drag and drop');
  assert.equal(uploadedExcel.hasBody,true);assert.equal(uploadedExcel.category,'minutes');
  const categorized=await call('tplSetCategory',{id:wordId,category:'letter'});assert.ok(categorized.ok);
  const tq=await call('tplSetCategory',{id:staticWord.added[0].id,category:'tq'});assert.ok(tq.ok);
  assert.equal((await call('tplSetCategory',{id:wordId,category:'invalid'})).ok,false);
  const wrongKind=await call('exportRun',{doc:{...doc,kind:'tq'},format:'docx',templateId:wordId});assert.equal(wrongKind.ok,false);
  await correspondent.executeJavaScript("document.querySelector('#dm-correspondence-manager [data-view=library]').click();void 0");
  await correspondent.executeJavaScript("document.querySelector('#dm-correspondence-manager [data-key=tq]').click();void 0");
  await correspondent.executeJavaScript("[...document.querySelectorAll('#dm-correspondence-manager button')].find(b=>b.textContent==='بازخوانی کتابخانه').click();void 0");
  await wait(()=>correspondent.executeJavaScript("document.querySelector('#dm-correspondence-manager .dmc-grid')?.textContent.includes('without-tokens')&&!document.querySelector('#dm-correspondence-manager .dmc-grid')?.textContent.includes('letter-template')"),'Separate TQ raw templates');
  await correspondent.executeJavaScript("document.querySelector('#dm-correspondence-manager [data-template="+JSON.stringify(staticWord.added[0].id)+"]').click();void 0");
  await wait(()=>correspondent.executeJavaScript("!!document.querySelector('#dm-correspondence-manager .dmc-detail')&&!![...document.querySelectorAll('#dm-correspondence-manager button')].find(b=>b.textContent==='ویرایش و صدور جدید')"),'Raw template selected in main workspace');
  assert.ok(await correspondent.executeJavaScript("!document.querySelector('#dm-correspondence-manager [contenteditable]')&&!document.querySelector('#dm-correspondence-manager textarea')"));
  await openMinutesLibrary();
  assert.ok(await correspondent.executeJavaScript("(()=>{const el=document.getElementById('dmc-drop');return el.textContent.includes('فرمت خودت را در اینجا بنداز')&&getComputedStyle(el).borderTopStyle==='dashed'&&el.getBoundingClientRect().height>=150})()"),'Raw template upload drop area');
  // Manager issuance uses exactly the raw template, no field injection.
  const savedOpen=shell.openPath;let managerPath;
  shell.openPath=async file=>{managerPath=file;return ''};
  // This fixture stubs Office launch and edits bytes directly: use the actual file hash with a deterministic free lock. Native lock behavior has separate probe tests and desktop acceptance.
  managerProbeOverride=async file=>({state:'free',hash:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')});
  try{
   const start=await call('managerStart',{templateId:wordId,doc:{...doc,fields:{...doc.fields,subject:'موضوع صدور خام'},blocks:[]}});
   assert.ok(start.ok&&start.draft.managed&&managerPath.endsWith('.docx'),JSON.stringify(start));assert.deepEqual(fs.readFileSync(managerPath),wordTemplate);
   await openDashboard();
   await wait(()=>correspondent.executeJavaScript("document.querySelector('#dm-correspondence-manager [data-overview=pending] li bdi')?.textContent==='موضوع صدور خام'"),'Draft letter appears on the dashboard');
   assert.ok(await correspondent.executeJavaScript("document.querySelector('[data-metric=drafts] .dmc-dashboard-count').textContent===new Intl.NumberFormat('fa-IR').format(1)"));
   assert.ok(await correspondent.executeJavaScript("document.querySelector('[data-overview=templates]').textContent.includes('ci-template')"),'Newly registered template appears on the dashboard');
   await correspondent.executeJavaScript("document.querySelector('[data-section-link=letter]').click();void 0");
   assert.ok(await correspondent.executeJavaScript("document.querySelectorAll('[data-dashboard=section] [data-section-link]').length===5"),'Letters dashboard covers the five delivery routes');
   await correspondent.executeJavaScript("document.querySelector('[data-section-link=contractor]').click();void 0");
   assert.equal(await correspondent.executeJavaScript("document.querySelector('[data-metric=drafts] .dmc-dashboard-count').textContent"),'۰','Contractor dashboard excludes the internal draft');
   await correspondent.executeJavaScript("document.querySelector('[data-letter-kind=internal]').click();void 0");
   assert.ok(await correspondent.executeJavaScript("document.querySelector('[data-dashboard=section] [data-overview=pending] li bdi').textContent==='موضوع صدور خام'"),'Internal dashboard shows only the matching draft');
   const modified=Buffer.from(legacyLib('docx').buildDocx({...doc,blocks:[{t:'p',runs:[{text:'Native editor changed raw copy'}]}]}));fs.writeFileSync(managerPath,modified);
   const issue=async(id,fields)=>{const review=await call('managerFinish',{id,review:true});assert.ok(review.ok,JSON.stringify(review));const metadata=Object.fromEntries(['subject','number','date','project','recipient'].map(k=>[k,String(fields[k]||'')]));return call('managerFinish',{id,token:review.token,metadata,allowUnchanged:review.unchanged})};
   const out=await issue(start.draft.id,{...doc.fields,subject:'موضوع صدور خام',number:'002'});assert.ok(out.ok,JSON.stringify(out));assert.equal(out.entry.title,'موضوع صدور خام');assert.equal(out.entry.number,'002');assert.deepEqual(fs.readFileSync(out.path),modified);assert.deepEqual(fs.readFileSync(wordTemplateFile),wordTemplate);
   assert.ok((await call('archiveList')).some(x=>x.id===out.entry.id));
   await openDashboard();
   await wait(()=>correspondent.executeJavaScript("document.querySelector('[data-overview=issued]')?.textContent.includes('موضوع صدور خام')&&!document.querySelector('[data-overview=pending] li')"),'Issued letter replaces its draft on the dashboard');
   const second=await call('managerStart',{templateId:wordId,doc:{...doc,fields:{...doc.fields,subject:'موضوع صدور خام'},blocks:[]}});assert.ok(second.ok);
   fs.writeFileSync(managerPath,modified);const next=await issue(second.draft.id,{...doc.fields,subject:'موضوع صدور خام',number:'002'});assert.ok(next.ok&&next.path!==out.path);assert.deepEqual(fs.readFileSync(out.path),modified);
   // Simulate the index write being interrupted after the archive commit. The
   // recovered copy must survive, while the stale index is reconciled once.
   const indexPath=path.join(app.getPath('userData'),'pilot-data','correspondence','external-drafts','index.json');
   fs.mkdirSync(path.dirname(managerPath),{recursive:true});fs.writeFileSync(managerPath,modified);
   fs.writeFileSync(indexPath,JSON.stringify([second.draft,...JSON.parse(fs.readFileSync(indexPath,'utf8'))]));
   const before=(await call('archiveList')).length;const recovered=await call('managerPoll');
   assert.ok(recovered.ok);assert.equal(recovered.issued.length,0);assert.equal((await call('archiveList')).length,before);
   assert.ok(!JSON.parse(fs.readFileSync(indexPath,'utf8')).some(d=>d.id===second.draft.id));assert.deepEqual(fs.readFileSync(managerPath),modified);
   // Excel issuance is tested end to end with deterministic simulated Office locks.
   const excelStart=await call('managerStart',{templateId:uploadedExcel.id,doc:{...doc,kind:'minutes',subKind:null,fields:{...doc.fields,subject:'آزمون صدور خودکار اکسل'},blocks:[]}});
   assert.ok(excelStart.ok,JSON.stringify(excelStart));const excelPath=managerPath;assert.ok(excelPath.endsWith('.xlsx'));assert.deepEqual(fs.readFileSync(excelPath),excelTemplate);
   const edited=Buffer.from(legacyLib('xlsx').buildXlsx({...doc,fields:{...doc.fields,subject:'Edited in Excel'},blocks:[{t:'p',runs:[{text:'Native Excel edit'}]}]}));
   assert.notDeepEqual(edited,excelTemplate);fs.writeFileSync(excelPath,edited);
   const hash=crypto.createHash('sha256').update(edited).digest('hex');let state={state:'busy'};
   // A held Office probe must not block unrelated library reads or create a second probe.
   let releaseProbe,enteredProbe,probeCalls=0;const entered=new Promise(resolve=>enteredProbe=resolve),held=new Promise(resolve=>releaseProbe=resolve);
   managerProbeOverride=file=>{if(file!==excelPath)return officeManager.probe(file);probeCalls++;enteredProbe();return held};
   const pendingPoll=call('managerPoll');await entered;const secondPoll=call('managerPoll');
   try{const archive=await Promise.race([call('archiveList'),new Promise((_,reject)=>setTimeout(()=>reject(Error('Office probe blocked archive read')),3000))]);assert.ok(Array.isArray(archive));assert.equal(probeCalls,1)}
   finally{releaseProbe({state:'busy'});await Promise.all([pendingPoll,secondPoll])}
   managerProbeOverride=file=>file===excelPath?state:officeManager.probe(file);
   const blocked=await call('managerFinish',{id:excelStart.draft.id,review:true});assert.equal(blocked.ok,false);
   assert.equal((await call('managerPoll')).issued.length,0);
   state={state:'free',hash};assert.equal((await call('managerPoll')).issued.length,0);
   state={state:'unknown'};assert.equal((await call('managerPoll')).issued.length,0);
   state={state:'free',hash};assert.equal((await call('managerPoll')).issued.length,0);
   const automatic=await call('managerPoll');assert.equal(automatic.issued.length,0);assert.ok(automatic.status.some(x=>x.id===excelStart.draft.id&&x.state==='ready'));const issued=await issue(excelStart.draft.id,{...doc.fields,subject:'موضوع نهایی اکسل',number:'002'});assert.ok(issued.ok,JSON.stringify(issued));const auto=issued.entry;
   assert.equal(auto.draftId,excelStart.draft.id);assert.equal(auto.format,'xlsx');assert.equal(auto.title,'موضوع نهایی اکسل');assert.equal(auto.number,'002');assert.deepEqual(fs.readFileSync(auto.path),edited);
   const templatePath=path.join(app.getPath('userData'),'pilot-data','correspondence','templates',uploadedExcel.id+'.xlsx');assert.deepEqual(fs.readFileSync(templatePath),excelTemplate);
   assert.equal((await call('managerPoll')).issued.length,0);assert.ok(!(await call('draftList')).some(d=>d.id===excelStart.draft.id));
   console.log('INTEGRATION_STAGE managed Excel reviewed issuance with simulated Office locks and interrupted index recovery PASS');
  }finally{managerProbeOverride=null;shell.openPath=savedOpen}
  console.log('INTEGRATION_STAGE Office-first raw copy issuance and archive PASS');
  const templateWordOutput=path.join(root,'filled.docx');dialog.showSaveDialog=async()=>({canceled:false,filePath:templateWordOutput});
  assert.ok((await call('exportRun',{doc,format:'docx',templateId:wordId,forceDialog:true})).ok);
  const filledWord=readOfficeZip(fs.readFileSync(templateWordOutput)).find(e=>e.name==='word/document.xml').data.toString('utf8');
  assert.ok(filledWord.includes('آزمایش متن فارسی و English 123')&&!filledWord.includes('{{متن}}')&&!filledWord.includes('{{موضوع}}'),'Word template fills actual text and metadata');
  const excelDoc={...doc,kind:'minutes',subKind:null};const templatedPreview=Buffer.from(await call('previewWorkbook',{doc:excelDoc,templateId:uploadedExcel.id})),templateExcelOutput=path.join(root,'filled.xlsx');
  dialog.showSaveDialog=async()=>({canceled:false,filePath:templateExcelOutput});assert.ok((await call('exportRun',{doc:excelDoc,format:'xlsx',templateId:uploadedExcel.id,forceDialog:true})).ok);
  assert.deepEqual(fs.readFileSync(templateExcelOutput),templatedPreview);
  const textXml=readOfficeZip(templatedPreview).filter(e=>e.name==='xl/sharedStrings.xml'||e.name.startsWith('xl/worksheets/')).map(e=>e.data.toString('utf8')).join('');
  assert.ok(textXml.includes('آزمایش متن فارسی و English 123')&&!textXml.includes('{{متن}}'),'Excel template body filled');
  const pixels=Buffer.alloc(124*175*4,255);for(let y=0;y<30;y++)for(let x=0;x<124;x++){const i=(y*124+x)*4;pixels[i]=120;pixels[i+1]=60;pixels[i+2]=40;}
  const png=nativeImage.createFromBitmap(pixels,{width:124,height:175}).toPNG(),imageTemplate=await addBytes('pdf','letterhead.png',png);
  assert.equal(imageTemplate.added.length,1,JSON.stringify(imageTemplate.errors));
  let pdfTemplate=imageTemplate.added[0];
  if(process.platform==='win32'){
   const addedPdf=await addBytes('pdf','letterhead.pdf',fs.readFileSync(pdfFile));
   assert.equal(addedPdf.added.length,1,'Windows native PDF template raster: '+JSON.stringify(addedPdf.errors));pdfTemplate=addedPdf.added[0];console.log('INTEGRATION_STAGE native Windows PDF template first page rendered');
  }else{
   const unsupported=await addBytes('pdf','letterhead.pdf',fs.readFileSync(pdfFile));assert.equal(unsupported.added.length,0,'Direct PDF is explicitly unsupported outside Windows');
  }
  assert.ok((await call('tplSetDesign',{id:pdfTemplate.id,design:{margins:{top:1.4,right:.6,bottom:1.2,left:.7}}})).ok);
  const pdfDesign=await call('tplInspect',{id:pdfTemplate.id});assert.equal(pdfDesign.template.design.margins.top,1.4);
  // External editing: actual file bytes, simulated shell launch (no installed Office).
  const openedDrafts=[],oldDraftOpen=shell.openPath;shell.openPath=async p=>{openedDrafts.push(p);return ''};
  try{
   const beforeExternal=(await call('archiveList')).length,created=await call('draftStart',{doc,format:'xlsx',templateId:staticId,original:true});
   assert.ok(created.ok&&created.draft.id);assert.equal((await call('archiveList')).length,beforeExternal);
   const draftFile=openedDrafts.at(-1);assert.deepEqual(fs.readFileSync(draftFile),previewXlsx,'External original starts as exact source copy');
   assert.equal((await call('draftFinish',{id:created.draft.id})).unchanged,true);
   const changedBytes=Buffer.from(legacyLib('xlsx').buildXlsx({...doc,blocks:[{t:'p',runs:[{text:'edited externally'}]}]}));fs.writeFileSync(draftFile,changedBytes);
   const finalFile=path.join(root,'external-final.xlsx');dialog.showSaveDialog=async()=>({canceled:false,filePath:finalFile});
   const final=await call('draftFinish',{id:created.draft.id});assert.ok(final.ok&&final.entry.externalEdited);assert.deepEqual(fs.readFileSync(finalFile),changedBytes,'Final preserves external edit bytes exactly');
   assert.equal((await call('draftList')).length,0);assert.equal((await call('archiveList')).length,beforeExternal+1);assert.ok(!fs.existsSync(draftFile));
   assert.deepEqual((await call('tplInspect',{id:staticId})).source,inspected.source);
  }finally{shell.openPath=oldDraftOpen}
  const thumb=await call('tplThumb',{id:pdfTemplate.id});assert.ok(thumb.ok&&thumb.dataUrl.startsWith('data:image/png;base64,'));
  const templatedHtml=await call('previewHtml',{...doc,previewTemplateId:pdfTemplate.id});assert.ok(templatedHtml.includes(thumb.dataUrl)&&templatedHtml.includes('tpl-content')&&templatedHtml.includes('padding:1.4in 0.6in 1.2in 0.7in!important'),'Preview uses same selected letterhead and margins');
  const templatePdfOutput=path.join(root,'filled.pdf');dialog.showSaveDialog=async()=>({canceled:false,filePath:templatePdfOutput});
  const pdfIssued=await call('exportRun',{doc,format:'pdf',templateId:pdfTemplate.id,forceDialog:true});assert.ok(pdfIssued.ok&&pdfIssued.entry?.id&&pdfIssued.entry.templateId===pdfTemplate.id,JSON.stringify(pdfIssued));
  assert.equal(fs.readFileSync(templatePdfOutput).subarray(0,4).toString(),'%PDF');
  if(pdfTemplate.ext==='pdf'){
   const {PDFDocument}=require('pdf-lib'),original=await PDFDocument.load(fs.readFileSync(pdfFile)),filled=await PDFDocument.load(fs.readFileSync(templatePdfOutput));
   assert.deepEqual(filled.getPages().map(p=>p.getSize()),original.getPages().map(p=>p.getSize()),'Original PDF pages and dimensions preserved');
  }else assert.ok(/\/Subtype\s*\/Image\b/.test(fs.readFileSync(templatePdfOutput).toString('latin1')),'Image letterhead includes raster');
  const archiveItems=await call('archiveList');const archived=archiveItems.find(it=>it.id===pdfIssued.entry.id);assert.ok(archived&&archived.templateId===pdfTemplate.id,JSON.stringify({issued:pdfIssued.entry.id,archive:archiveItems.map(it=>({id:it.id,fileName:it.fileName,templateId:it.templateId}))}));assert.deepEqual(fs.readFileSync(archived.path),fs.readFileSync(templatePdfOutput),'Archived PDF identifies the actual saved file');
  const pdoc=await call('previewDocument',{doc,format:'pdf',templateId:pdfTemplate.id});assert.ok(pdoc.ok&&pdoc.pages>=1&&!pdoc.sourceOnly);
  const copyPdf=path.join(root,'exact-preview.pdf');dialog.showSaveDialog=async()=>({canceled:false,filePath:copyPdf});assert.ok((await call('savePreviewPdf',{id:pdoc.id})).ok);
  const finalPdf=path.join(root,'exact-final.pdf');dialog.showSaveDialog=async()=>({canceled:false,filePath:finalPdf});assert.ok((await call('exportRun',{doc,format:'pdf',templateId:pdfTemplate.id,forceDialog:true})).ok);
  assert.deepEqual(fs.readFileSync(copyPdf),fs.readFileSync(finalPdf),'Actual PDF preview bytes are the exact exported bytes');
  await assert.rejects(()=>call('exportRun',{doc,format:'pdf',templateId:pdfTemplate.id,forceDialog:true}),/آرشیو/);
  assert.deepEqual(fs.readFileSync(copyPdf),fs.readFileSync(finalPdf),'Existing archived version unchanged');
  if(process.platform==='win32'){const page=await call('previewPage',{id:pdoc.id,page:0});assert.ok(page.ok&&page.dataUrl.startsWith('data:image/png;base64,'));const repeat=await call('previewPage',{id:pdoc.id,page:0});assert.equal(repeat.dataUrl,page.dataUrl);console.log('INTEGRATION_STAGE real PDF preview and exact export PASS');

  }
  // Round-trip a real PDF byte stream through the external-draft review protocol;
  // shell launch is mocked, but actual PDF bytes and stale-review checks are not.
  const prevOpen=shell.openPath;let draftPath;
  shell.openPath=async file=>{draftPath=file;return ''};
  try{
   const start=await call('draftStart',{doc,format:'pdf',templateId:pdfTemplate.id});assert.ok(start.ok&&draftPath);
   const draftId=start.draft.id,review=await call('draftPreview',{id:draftId});assert.ok(review.ok&&review.pages>=1&&review.unchanged);
   const {PDFDocument,rgb}=require('pdf-lib');const altered=await PDFDocument.load(fs.readFileSync(draftPath));altered.getPages()[0].drawRectangle({x:4,y:4,width:12,height:12,color:rgb(1,0,0)});const edited=Buffer.from(await altered.save());fs.writeFileSync(draftPath,edited);
   const stale=await call('draftFinish',{id:draftId,reviewHash:review.reviewHash,allowUnchanged:true});assert.equal(stale.ok,false);assert.match(stale.error,/پس از پیش‌نمایش/);assert.ok(fs.existsSync(draftPath));
   const fresh=await call('draftPreview',{id:draftId});assert.ok(fresh.ok&&!fresh.unchanged);assert.notEqual(fresh.reviewHash,review.reviewHash);
   const reviewedOutput=path.join(root,'reviewed-draft.pdf');dialog.showSaveDialog=async()=>({canceled:false,filePath:reviewedOutput});
   const result=await call('draftFinish',{id:draftId,reviewHash:fresh.reviewHash,metadata:{number:'REVIEW-17',subject:'بازبینی نهایی'}});assert.ok(result.ok);assert.equal(result.entry.number,'REVIEW-17');assert.equal(result.entry.doc.fields.subject,'بازبینی نهایی');assert.deepEqual(fs.readFileSync(reviewedOutput),edited);assert.ok(!fs.existsSync(draftPath));console.log('INTEGRATION_STAGE PDF draft review hash and exact return PASS');
  }finally{shell.openPath=prevOpen}
  if(process.platform==='win32'){
   const {PDFDocument,degrees,rgb}=require('pdf-lib'),engine=require('../desktop/correspondence-document-engine.cjs'),design=require('../desktop/correspondence-template-design.cjs');
   const original=await PDFDocument.create();
   for(const angle of [0,90,180,270]){const p=original.addPage([400,600]);p.setCropBox(20,30,300,450);p.setRotation(degrees(angle));p.drawRectangle({x:20,y:30,width:300,height:450,color:rgb(1,1,1)})}
   const regions=[0,1,2,3].map(page=>({field:'متن',page,x:.12,y:.17,w:.22,h:.24}));
   const result=await engine.overlayPdf(Buffer.from(await original.save()),design.settings('pdf',{regions}),{'متن':'visual test'},async r=>{const p=await PDFDocument.create();p.addPage([r.width,r.height]).drawRectangle({x:0,y:0,width:r.width,height:r.height,color:rgb(1,0,0)});return Buffer.from(await p.save())});
   for(let i=0;i<4;i++){const rendered=await engine.pageImage(result,i),img=nativeImage.createFromDataURL(rendered.dataUrl),{width,height}=img.getSize(),pix=img.toBitmap();const pixel=(x,y)=>{const o=(Math.floor(y*height)*width+Math.floor(x*width))*4;return [...pix.subarray(o,o+3)]};const inside=pixel(.23,.29),outside=pixel(.75,.75);assert.ok(Math.max(...inside)>200&&Math.min(...inside)<40&&inside.filter(v=>v<40).length>=2,'Red overlay at correct visual location, rotation '+i*90+': '+inside);assert.ok(outside.every(v=>v>210),'Original white area retained, rotation '+i*90+': '+outside)}
   console.log('INTEGRATION_STAGE actual Windows PDF renderer crop/rotation pixel check PASS');
  }
  const duplicate=await call('tplDuplicate',{id:wordId});assert.ok(duplicate.ok&&duplicate.list.some(t=>t.id!==wordId&&t.category==='letter'&&t.name.includes('کپی')));
  await correspondent.executeJavaScript("document.querySelector('#dm-correspondence-manager [data-view=ai]').click();void 0");
  assert.ok(await correspondent.executeJavaScript("(()=>{const r=document.querySelector('#dm-correspondence-manager');const a=r.querySelectorAll('.dmc-ai textarea');return a.length===2&&a[1].readOnly&&[...r.querySelectorAll('button')].find(b=>b.textContent==='اصلاح متن').disabled&&!r.querySelector('[data-view=pdf]')})()"),'Separate AI panes with no configured engine and no PDF nav');
  await correspondent.executeJavaScript("document.querySelector('#dm-correspondence-manager [data-view=files]').click();void 0");
  await wait(()=>correspondent.executeJavaScript("document.querySelector('#dm-correspondence-manager').textContent.includes('موضوع صدور خام')"),'Issued files grouped by subject');

  const opened=[],revealed=[],originalOpen=shell.openPath,originalReveal=shell.showItemInFolder;shell.openPath=async p=>{opened.push(p);return ''};shell.showItemInFolder=p=>revealed.push(p);
  try{assert.ok((await call('archiveOpen',{id:archived.id})).ok);assert.ok((await call('archiveReveal',{id:archived.id})).ok);assert.equal((await call('openPath',path.join(root,'unregistered.pdf'))).ok,false);assert.equal(opened.length,1);assert.equal(revealed.length,1)}finally{shell.openPath=originalOpen;shell.showItemInFolder=originalReveal}
  const checkTheme=async mode=>{assert.equal((await pilots.update({id:'correspondence',rect:{x:0,y:0,width:1400,height:860},theme:mode})).status,'ready');return correspondent.executeJavaScript("(()=>{const r=document.querySelector('#dm-correspondence-manager');return {background:getComputedStyle(r).backgroundColor,card:getComputedStyle(r.querySelector('.dmc-card')).backgroundColor,theme:document.documentElement.dataset.theme}})()")};
  const lightCorrespondence=await checkTheme('light'),darkCorrespondence=await checkTheme('dark');assert.notEqual(lightCorrespondence.background,darkCorrespondence.background);assert.notEqual(lightCorrespondence.card,darkCorrespondence.card);
  const thumbUploads=await Promise.all([
   addBytes('docx','short-card.docx',wordTemplate,'minutes'),
   addBytes('xlsx','a-template-with-a-long-title-'.repeat(5)+'.xlsx',excelTemplate,'minutes')
  ]);assert.ok(thumbUploads.every(r=>r.ok&&r.added.length===1));
  const thumbTemplates=thumbUploads.flatMap(r=>r.added);
  const engine=require('../desktop/correspondence-document-engine.cjs');
  const originalPdf=engine.officeTemplatePdf,originalPageImage=engine.pageImage;
  const thumbImage=nativeImage.createFromBitmap(Buffer.from([20,40,60,255]),{width:1,height:1}).toDataURL();
  try{
   engine.officeTemplatePdf=async()=>Buffer.from('fixture');
   engine.pageImage=async()=>({dataUrl:thumbImage});
   for(const template of thumbTemplates){
    const first=await call('managerThumb',{id:template.id});
    assert.deepEqual(first,{ok:true,dataUrl:thumbImage,cached:false});
    const next=await call('managerThumb',{id:template.id});
    assert.deepEqual(next,{ok:true,dataUrl:thumbImage,cached:true});
   }
  }finally{engine.officeTemplatePdf=originalPdf;engine.pageImage=originalPageImage}
  await openMinutesLibrary();
  await correspondent.executeJavaScript("[...document.querySelectorAll('#dm-correspondence-manager button')].find(b=>b.textContent==='بازخوانی کتابخانه').click();void 0");
  const previewFrames=JSON.stringify(thumbTemplates.map(template=>template.id));
  const aligned=await wait(()=>correspondent.executeJavaScript("(()=>{const cards="+previewFrames+".map(id=>document.querySelector('#dm-correspondence-manager [data-template=\"'+id+'\"]')); if(cards.some(el=>!el?.querySelector('img')))return null;return cards.map(el=>{const bounds=el.getBoundingClientRect();return {offset:bounds.top-el.closest('article').getBoundingClientRect().top,height:bounds.height}})})()"),'First-page images on both template types');
  assert.deepEqual(aligned[0],aligned[1],'Long and short names keep thumbnail frames aligned');
  const removeUpload="document.querySelector('#dm-correspondence-manager button[aria-label=\"حذف قالب ci-template\"]')";
  await wait(()=>correspondent.executeJavaScript("!!"+removeUpload),'Delete on uploaded template card in the category view');
  const savedIssuedFiles=await call('archiveList');
  await correspondent.executeJavaScript("(()=>{const confirm=window.confirm;try{window.confirm=()=>true;"+removeUpload+".click()}finally{window.confirm=confirm}})()");
  await wait(async()=>!(await call('tplList')).list.some(t=>t.id===uploadedExcel.id),'Uploaded template removed from library');
  assert.deepEqual(await call('archiveList'),savedIssuedFiles);
  assert.ok(savedIssuedFiles.every(item=>fs.existsSync(item.path)));
  console.log('INTEGRATION_STAGE fresh thumbnails, aligned cards and template deletion PASS');
  const js=async fn=>{const result=await correspondent.executeJavaScript('(()=>{try{return {ok:true,value:('+fn.toString()+')()}}catch(e){return {ok:false,error:String(e.stack||e)}}})()');assert.ok(result.ok,result.error+' | '+fn.toString());return result.value};
  await js(()=>{document.querySelector('#dm-correspondence-manager [data-view=home]').click()});
  assert.ok(await js(()=>{
   const root=document.querySelector('#dm-correspondence-manager [data-dashboard=home]');
   const templates=[...root.querySelectorAll('[data-overview=templates] li bdi')];
   const longTitle=templates.find(node=>node.textContent.length>80),template=templates[0];
   const issued=root.querySelector('[data-overview=issued] li bdi');
   return !!longTitle&&longTitle.title===longTitle.textContent&&longTitle.getBoundingClientRect().height===template.getBoundingClientRect().height&&
    template.getBoundingClientRect().top===issued.getBoundingClientRect().top&&
    template.getBoundingClientRect().bottom===issued.getBoundingClientRect().bottom
  }),'Long template names do not shift the dashboard row and retain their titles');
  assert.ok(await js(()=>{const root=document.querySelector('#dm-correspondence-manager'),parent=root.querySelector('[data-view=correspondence]'),minutes=root.querySelector('[data-view=minutes]'),tq=root.querySelector('[data-view=tq]'),letter=root.querySelector('[data-view=letter]');return [minutes,tq,letter].every(b=>b.closest('.dmc-nav-group')===parent.nextElementSibling)}));
  await js(()=>{const parent=document.querySelector('#dm-correspondence-manager [data-view=correspondence]');if(parent.getAttribute('aria-expanded')==='false')parent.click()});
  await js(()=>{document.querySelector('#dm-correspondence-manager [data-view=correspondence]').click()});
  assert.equal(await js(()=>document.querySelector('#dm-correspondence-manager [data-view=correspondence]').getAttribute('aria-expanded')),'false');assert.ok(await js(()=>!!document.querySelector('[data-dashboard=home]')),'Toggling correspondence does not navigate');
  await js(()=>{document.querySelector('#dm-correspondence-manager [data-view=correspondence]').click();const letter=document.querySelector('#dm-correspondence-manager [data-view=letter]');if(letter.getAttribute('aria-expanded')==='false')letter.click();document.querySelector('#dm-correspondence-manager [data-letter-kind=contractor]').click()});
  assert.deepEqual(await js(()=>[...document.querySelectorAll('#dm-correspondence-manager [data-destination]')].map(b=>b.dataset.destination)),['library','files']);
  assert.ok(await js(()=>!document.querySelector('#dm-correspondence-manager #dmc-drop')));
  await clickDestination('files');
  assert.ok(await js(()=>{const active=[...document.querySelectorAll('#dm-correspondence-manager .dmc-tabs button.on')];return active.map(b=>b.dataset.key).join('/')==='letter/contractor'}),'Archive opens with the selected letter category');
  await js(()=>{document.querySelector('#dm-correspondence-manager [data-letter-kind=contractor]').click()});
  await clickDestination('library');
  await wait(()=>correspondent.executeJavaScript("!!document.querySelector('#dm-correspondence-manager [data-template="+JSON.stringify(wordId)+"]')"),'Contractor template visible');
  await correspondent.executeJavaScript("document.querySelector('#dm-correspondence-manager [data-template="+JSON.stringify(wordId)+"]').click();void 0");
  assert.ok(await js(()=>{const root=document.querySelector('#dm-correspondence-manager');return root.querySelector('[data-field=subKind]').value==='contractor'&&root.querySelector('[data-field=recipient]').placeholder==='نام شرکت پیمانکار'&&root.querySelector('[data-field=subject]').placeholder.includes('موضوع نامه')&&!root.querySelector('[data-field=chairman]')}));
  await js(()=>{const n=document.querySelector('#dm-correspondence-manager [data-field=subKind]');n.value='consultant';n.dispatchEvent(new Event('change'))});
  assert.equal(await js(()=>document.querySelector('#dm-correspondence-manager [data-field=recipient]').placeholder),'نام مهندسین مشاور');
  await openMinutesLibrary();
  await correspondent.executeJavaScript("document.querySelector('#dm-correspondence-manager [data-template="+JSON.stringify(thumbTemplates[0].id)+"]').click();void 0");
  assert.ok(await js(()=>{const r=document.querySelector('#dm-correspondence-manager');return !!r.querySelector('[data-field=chairman]')&&!!r.querySelector('[data-field=timeStart]')&&!r.querySelector('[data-field=subKind]')}));
  await js(()=>{document.querySelector('#dm-correspondence-manager [data-view=tq]').click()});
  await clickDestination('library');
  await correspondent.executeJavaScript("document.querySelector('#dm-correspondence-manager [data-template="+JSON.stringify(staticWord.added[0].id)+"]').click();void 0");
  assert.ok(await js(()=>{const r=document.querySelector('#dm-correspondence-manager');return !!r.querySelector('[data-field=drawingRef]')&&!!r.querySelector('[data-field=discipline]')&&!r.querySelector('[data-field=chairman]')}));
  console.log('INTEGRATION_STAGE contextual metadata fields PASS');
  const originalSettings=await call('getSettings');
  await openDashboard();await wait(()=>js(()=>!!document.querySelector('#dm-correspondence-manager [data-view=settings]')),'Dashboard management action');
  await js(()=>{document.querySelector('#dm-correspondence-manager [data-view=settings]').click()});
  const patternBounds=await js(()=>{
   const p=document.querySelector('#dm-correspondence-manager [data-pattern=tq]');
   p.scrollIntoView({block:'center'});
   const point=(el,fx=.5)=>{const r=el.getBoundingClientRect();return {x:r.left+r.width*fx,y:r.top+r.height/2}};
   const first=p.querySelector('.dmc-pattern-item');
   return {source:point(p.querySelector('[data-palette-token="مرجع نقشه"]')),end:point(p.querySelector('.dmc-pattern-row'),.03),first:point(first,.9),firstOffset:first.offsetLeft};
  });
  correspondent.debugger.attach();
  const pointer=(type,point)=>correspondent.debugger.sendCommand('Input.dispatchMouseEvent',{type,...point,button:type==='mouseMoved'?'none':'left',buttons:type==='mouseReleased'?0:1,clickCount:type==='mouseMoved'?0:1});
  try{
   await pointer('mousePressed',patternBounds.source);
   await pointer('mouseMoved',patternBounds.first);
   const hover=await wait(()=>js(()=>{
    const ghost=document.querySelector('.dmc-pattern-ghost'),slot=document.querySelector('[data-pattern=tq] .dmc-pattern-slot:first-child');
    return ghost&&slot?{x:ghost.getBoundingClientRect().left,y:ghost.getBoundingClientRect().top,next:slot.nextElementSibling?.dataset.index,offset:slot.nextElementSibling?.offsetLeft}:null
   }),'Pointer-driven drag ghost and a gap before the first button');
   assert.equal(hover.next,'0');
   assert.ok(hover.offset<patternBounds.firstOffset,'Existing buttons make room before release');
   await pointer('mouseMoved',patternBounds.end);
   await wait(()=>js(()=>document.querySelector('[data-pattern=tq] .dmc-pattern-slot:last-child')&&document.querySelector('.dmc-pattern-ghost').getBoundingClientRect().left!==0),'Gap follows the mouse to the end');
   const moved=await js(()=>{const r=document.querySelector('.dmc-pattern-ghost').getBoundingClientRect();return {x:r.left,y:r.top}});
   assert.notDeepEqual(moved,{x:hover.x,y:hover.y});
   await pointer('mouseReleased',patternBounds.end);
   const reorder=await wait(()=>js(()=>{
    const el=document.querySelector('[data-pattern=tq] [data-token="مرجع نقشه"]');
    if(!el)return null;
    const r=el.getBoundingClientRect();
    return {x:r.left+r.width/2,y:r.top+r.height/2}
   }),'Metadata button added to the naming row');
   await pointer('mousePressed',reorder);
   await pointer('mouseMoved',patternBounds.first);
   await pointer('mouseReleased',patternBounds.first);
   await pointer('mousePressed',patternBounds.source);
   await pointer('mouseMoved',patternBounds.end);
   await pointer('mouseMoved',patternBounds.source);
   await pointer('mouseReleased',patternBounds.source);
   assert.equal(await js(()=>document.querySelectorAll('[data-pattern=tq] .dmc-pattern-row [data-token="مرجع نقشه"]').length),1,'Dropping back outside the row adds no duplicate');
   assert.ok(await js(()=>!document.querySelector('.dmc-pattern-ghost, .dmc-pattern-slot')));
  }finally{correspondent.debugger.detach()}
  assert.equal(await js(()=>document.querySelector('#dm-correspondence-manager [data-pattern=tq] .dmc-pattern-row [data-token]').dataset.token),'مرجع نقشه');
  await js(()=>{[...document.querySelectorAll('#dm-correspondence-manager button')].find(b=>b.textContent==='ذخیره تنظیمات').click()});
  await wait(async()=> (await call('getSettings')).namePatterns.tq.startsWith('{مرجع نقشه}'),'Reordered naming fields persisted');
  const example=await call('previewName',{doc:{kind:'tq',subKind:null,fields:{subject:'آزمایش',number:'12',date:'۱۴۰۵',drawingRef:'S-102'},blocks:[]}});
  assert.ok(example.name.startsWith('S-102'),'Filename uses reordered metadata');
  assert.ok(await js(()=>![...document.querySelectorAll('#dm-correspondence-manager .dmc-pattern-item button')].some(b=>['→','←'].includes(b.textContent))),'No reorder arrows');
  await js(()=>{const select=document.querySelector('[data-separator-kind=tq]');select.value='underscore';select.dispatchEvent(new Event('change'));});
  await wait(()=>js(()=>document.querySelector('[data-pattern=tq] .dmc-pattern-preview').textContent.includes('S-102_')),'Live underscore preview');
  await js(()=>{[...document.querySelectorAll('#dm-correspondence-manager button')].find(b=>b.textContent==='ذخیره تنظیمات').click()});
  await wait(async()=> (await call('getSettings')).nameSeparators.tq==='_','Separator persisted');
  const changedName=await call('previewName',{doc:{kind:'tq',fields:{drawingRef:'S-102',number:'12',date:'1405'},blocks:[]}});
  assert.ok(changedName.name.startsWith('S-102_')&&!changedName.name.includes('__'));
  await call('saveSettings',{namePatterns:originalSettings.namePatterns,nameSeparators:{minutes:originalSettings.nameSeparators?.minutes??null,letter:originalSettings.nameSeparators?.letter??null,tq:originalSettings.nameSeparators?.tq??null}});
  // Destination metadata is optional for legacy templates; reject cross-destination issuance.
  const uploadedDedicated=await correspondent.executeJavaScript("window.api.tplAddBytes({kind:'docx',category:'letter',subKind:'consultant',files:[{name:'consultant-only.docx',bytes:new Uint8Array("+JSON.stringify([...wordTemplate])+")}]}).then(r=>r.added[0])");
  assert.equal(uploadedDedicated.subKind,'consultant');
  assert.equal((await call('managerStart',{templateId:uploadedDedicated.id,doc:{...doc,kind:'letter',subKind:'contractor'}})).ok,false);
  await js(()=>{document.querySelector('#dm-correspondence-manager [data-view=library]').click()});
  assert.equal(await js(()=>document.querySelector('#dm-correspondence-manager [data-key=letter]').getAttribute('aria-expanded')),'false');
  await js(()=>{document.querySelector('#dm-correspondence-manager [data-key=letter]').click();document.querySelector('#dm-correspondence-manager [data-library-letter-kind=consultant]').click()});
  await js(()=>{[...document.querySelectorAll('#dm-correspondence-manager button')].find(b=>b.textContent==='بازخوانی کتابخانه').click()});
  await wait(()=>correspondent.executeJavaScript("!!document.querySelector('[data-template="+JSON.stringify(uploadedDedicated.id)+"]')"),'Destination-specific template visible');
  assert.equal(await correspondent.executeJavaScript("!!document.querySelector('[data-template="+JSON.stringify(wordId)+"]')"),false);
  await js(()=>{document.querySelector('#dm-correspondence-manager [data-letter-kind=consultant]').click()});await clickDestination('library');
  await wait(()=>correspondent.executeJavaScript("!!document.querySelector('[data-template="+JSON.stringify(uploadedDedicated.id)+"]')&&!!document.querySelector('[data-template="+JSON.stringify(wordId)+"]')"),'Issuance includes destination and common letter templates');
  const archiveBeforeRemoval=await call('archiveList'),removal=archiveBeforeRemoval.find(a=>a.managed);
  assert.ok(removal&&fs.existsSync(removal.path));
  await openDashboard();await js(()=>{document.querySelector('#dm-correspondence-manager [data-view=files]').click()});
  const removeLabel='حذف '+removal.fileName;
  await wait(()=>correspondent.executeJavaScript("!![...document.querySelectorAll('#dm-correspondence-manager button')].find(b=>b.getAttribute('aria-label')==="+JSON.stringify(removeLabel)+")"),'Archive delete button visible');
  await correspondent.executeJavaScript("[...document.querySelectorAll('#dm-correspondence-manager button')].find(b=>b.getAttribute('aria-label')==="+JSON.stringify(removeLabel)+").click();void 0");
  await js(()=>{[...document.querySelectorAll('.dmc-delete-dialog button')].find(b=>b.textContent==='انصراف').click()});
  assert.equal((await call('archiveList')).length,archiveBeforeRemoval.length);
  assert.ok((await call('archiveRemove',{id:removal.id,deleteFile:false})).ok);
  assert.ok(fs.existsSync(removal.path));assert.equal((await call('archiveList')).length,archiveBeforeRemoval.length-1);
  console.log('INTEGRATION_STAGE destination templates, filename separator and archive history removal PASS');
  console.log('INTEGRATION_STAGE nested correspondence navigation, contextual fields and draggable naming PASS');

  console.log('INTEGRATION_STAGE correspondence Office-first UI, archive, AI workspace and themes PASS');
  console.log('Real font Office export PASS '+JSON.stringify({font:chosen,correspondenceXlsx:previewXlsx.length,word:fs.statSync(wordFile).size,pdf:fs.statSync(pdfFile).size}));
  console.log('Real Electron integration PASS '+JSON.stringify({verified:report.verified,actualXlsxBytes:xlsx.length,pdfPreview:true,pilotStartup:5}));
  // Simulate a failed correspondence renderer; retry recreates only that view and preserves archive files.
  const beforeRecovery=(await call('archiveList')).map(x=>x.id);const oldUrl=correspondent.getURL(),retryPayload={id:'correspondence',rect:{x:0,y:0,width:1400,height:860},theme:'dark'};
  correspondent.emit('render-process-gone',{}, {reason:'crashed'});assert.equal((await pilots.update(retryPayload)).status,'failed');
  assert.equal((await pilots.update({...retryPayload,retry:true})).status,'ready');const recoveredView=webContents.getAllWebContents().find(c=>c!==correspondent&&!c.isDestroyed()&&c.getURL()===oldUrl);assert.ok(recoveredView);assert.deepEqual((await recoveredView.executeJavaScript('window.api.archiveList()')).map(x=>x.id),beforeRecovery);console.log('INTEGRATION_STAGE isolated failed pilot retry PASS');
  const previousWindow=win;win=new BrowserWindow({show:false,width:1440,height:900,webPreferences:{preload:path.resolve(__dirname,'../desktop/preload.cjs'),sandbox:true,nodeIntegration:false,contextIsolation:true}});pilots.dispose();previousWindow.destroy();pilots=createPilots(win);await verifyTakeoffShell(win,pilots);
  clearTimeout(watchdog);pilots.dispose();win.destroy();app.exit(0);
 }catch(e){console.error(e);clearTimeout(watchdog);try{pilots?.dispose()}catch{}if(win&&!win.isDestroyed())win.destroy();app.exit(1)}
})();
