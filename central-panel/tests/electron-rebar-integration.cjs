'use strict';
const {app,BrowserWindow,dialog,webContents,ipcMain}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createPilots}=require('../desktop/pilots.cjs');
const {fontLibrary,fontInfo}=require('../desktop/font-library.cjs');
const {createGrid}=require('../shared/grid-core.cjs');
const {readExcelClipboard}=require('../desktop/excel-clipboard.cjs');
const {readOfficeZip}=require('../desktop/office-font.cjs');
const {lookup}=require('../desktop/pilot-policy.cjs');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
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
 document.getElementById('dm-exact-open').click();assert(landing.querySelectorAll('.dm-rebar-card').length===2,'Only two estimator cards');document.getElementById('dm-rebar-library-open').click();
 progress('library');const library=document.querySelector('#dm-library-dialog');assert(library.open,'Library not open');click(library,'Excel');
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
 const calls=[];ipcMain.handle('panel:pilot',(e,payload)=>{assert.equal(e.sender,wc);assert.equal(e.senderFrame,wc.mainFrame);assert.equal(e.senderFrame.url,entry);calls.push(payload);return host.update(payload)});
 ipcMain.handle('panel:info',()=>({version:'0.3.1',platform:process.platform,phase:3}));
 try{
  await win.loadURL(entry);win.show();
  const run=js=>wc.executeJavaScript(js);
  await wait(()=>run("!!document.querySelector('#nav [data-route=takeoff]')"),'Takeoff group nav');
  assert.ok(await run("document.querySelectorAll('#nav [data-route=takeoff]').length===1&&!document.querySelector('#nav [data-route=rebar]')&&!document.querySelector('#nav [data-route=concrete]')"),'One takeoff entry before opening');
  await run("document.querySelector('#nav [data-route=takeoff]').click();void 0");
  assert.ok(await run("document.querySelector('.takeoff-page:not([hidden]) .takeoff-grid').children.length===2&&document.querySelector('#nav [data-route=rebar]')&&document.querySelector('#nav [data-route=concrete]')&&document.querySelector('#nav [data-route=takeoff-library]')"),'Expandable takeoff navigation');
  assert.equal(calls.filter(x=>x).length,0,'Overview must not load either legacy renderer');await wait(()=>run("document.querySelector('#nav .nav-subgroup').classList.contains('expanded')"),'Expanded group');await run("document.querySelector('#nav [data-route=takeoff]').click();void 0");assert.ok(await run("document.querySelector('#nav .nav-subgroup').inert&&!document.querySelector('#nav .nav-subgroup').classList.contains('expanded')"),'Collapse on second click');await run("document.querySelector('#nav [data-route=takeoff]').click();void 0");assert.ok(await run("!document.querySelector('#nav .nav-subgroup').inert"),'Expand on third click');
  await run("document.querySelector('#nav [data-route=concrete]').click();void 0");
  assert.ok(await run("document.querySelector('.pilot-page:not([hidden]) .pilot-bar').textContent.includes('حجم بتن')&&document.querySelector('#nav [data-route=takeoff]').classList.contains('active-parent')"),'Existing concrete route');
  assert.equal(calls.filter(x=>x).length,0,'Concrete stays lazy until user opens it');
  await run("document.querySelector('#nav [data-route=takeoff-library]').click();void 0");
  assert.ok(await run("document.querySelector('.takeoff-library-page:not([hidden]) .open-module').textContent.includes('کتابخانه متره میلگرد')"),'Library gateway');
  await run("document.querySelector('.takeoff-library-page:not([hidden]) .open-module').click();void 0");
  await wait(()=>run("document.querySelector('.pilot-page:not([hidden]) .pilot-status').textContent.includes('نسخه آزمایشی')"),'Direct shell library ready');
  const rebar=webContents.getAllWebContents().find(c=>c!==wc&&c.getURL().includes('app.asar')&&c.getURL().endsWith('index.html'));
  assert.ok(rebar&&await rebar.executeJavaScript("!!document.querySelector('#dm-library-dialog[open]')"),'Actual library reached from shell');
  assert.ok(await rebar.executeJavaScript("document.querySelector('#dm-library-dialog').textContent.includes('CI پروژه')"),'Existing records preserved through group entry');
  assert.ok(calls.some(x=>x?.id==='rebar'&&x.entry==='library'),'Bounded library entry requested');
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
  await win.loadURL('about:blank');win.show();console.log('INTEGRATION_STAGE window ready');pilots=createPilots(win);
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
  await wc.executeJavaScript("[...document.querySelectorAll('#dm-library-dialog header button')].find(b=>b.textContent==='بازگشت').click();void 0");
  assert.equal((await pilots.update(direct)).status,'ready');assert.ok(await wc.executeJavaScript("!document.querySelector('#dm-library-dialog[open]')"),'Resize must not reopen library');
  assert.equal((await pilots.update({...direct,entryToken:2})).status,'ready');assert.ok(await wc.executeJavaScript("!!document.querySelector('#dm-library-dialog[open]')"),'New explicit entry opens library');
  assert.equal((await pilots.update({...direct,id:'concrete'})).status,'rejected','Library entry restricted to rebar');
  console.log('INTEGRATION_STAGE takeoff library entry and replay protection verified');
  for(const id of ['concrete','checklists-permit','checklists-asbuilt-shop','correspondence']){
   console.log('INTEGRATION_STAGE pilot '+id);const r=await pilots.update({id,rect:{x:0,y:0,width:1400,height:860},theme:'dark'});assert.equal(r.status,'ready','Pilot startup: '+id);
  }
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
  console.log('Real font Office export PASS '+JSON.stringify({font:chosen,correspondenceXlsx:previewXlsx.length,word:fs.statSync(wordFile).size,pdf:fs.statSync(pdfFile).size}));
  console.log('Real Electron integration PASS '+JSON.stringify({verified:report.verified,actualXlsxBytes:xlsx.length,pdfPreview:true,pilotStartup:5}));
  const previousWindow=win;win=new BrowserWindow({show:false,width:1440,height:900,webPreferences:{preload:path.resolve(__dirname,'../desktop/preload.cjs'),sandbox:true,nodeIntegration:false,contextIsolation:true}});pilots.dispose();previousWindow.destroy();pilots=createPilots(win);await verifyTakeoffShell(win,pilots);
  clearTimeout(watchdog);pilots.dispose();win.destroy();app.exit(0);
 }catch(e){console.error(e);clearTimeout(watchdog);try{pilots?.dispose()}catch{}if(win&&!win.isDestroyed())win.destroy();app.exit(1)}
})();
