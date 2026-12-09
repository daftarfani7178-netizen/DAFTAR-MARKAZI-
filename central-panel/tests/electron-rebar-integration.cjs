'use strict';
const {app,BrowserWindow,dialog,webContents}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createPilots}=require('../desktop/pilots.cjs');
const {fontLibrary,fontInfo}=require('../desktop/font-library.cjs');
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
 const q=records()[0];assert(q.kind==='quick'&&q.summary.length&&q.workbook.quickSnapshot.reportRows.length,'Quick snapshot');
 progress('quick preview');document.getElementById('dm-rebar-xlsx').click();const preview=await wait(()=>document.querySelector('dialog.dm-grid-export[open]'),'Quick XLSX preview');
 assert(!preview.textContent.includes('خلاصه وزن میلگرد بر اساس قطر'),'Synthetic summary must not appear');
 const titleCell=[...preview.querySelectorAll('td')].find(td=>td.textContent.startsWith('دفتر فنی |'));
 assert(titleCell&&getComputedStyle(titleCell).backgroundColor==='rgb(75, 91, 214)','Preview title fill: '+getComputedStyle(titleCell).backgroundColor);assert(getComputedStyle(titleCell).fontFamily.includes(expectedFont),'Preview selected font');
 click(preview,'بازگشت');await tick();
 document.getElementById('dm-exact-open').click();click(landing,'کتابخانه میلگرد');
 progress('library');const library=document.querySelector('#dm-library-dialog');assert(library.open,'Library not open');click(library,'نمایش ریز متره');
 const saved=await wait(()=>document.querySelector('dialog.dm-grid-export[open]'),'Library report');
 assert(saved.textContent.includes('CI سرانگشتی')&&!saved.textContent.includes('خلاصه وزن میلگرد بر اساس قطر'),'Library report format');click(saved,'بازگشت');await tick();
 click(library,'بازگشت');click(landing,'متره دقیق');
 progress('exact grid');const d=document.querySelector('#dm-grid-dialog');const fontControl=[...d.querySelectorAll('select')].find(q=>[...q.options].some(o=>o.value===expectedFont));assert(fontControl,'Imported family missing from grid');const cell=(r,c)=>d.querySelector('td[data-r="'+r+'"][data-c="'+c+'"]');
 const edit=(r,c,v)=>{cell(r,c).dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,buttons:1}));window.dispatchEvent(new PointerEvent('pointerup'));const f=d.querySelector('[aria-label="فرمول یا محتوای سلول"]');f.value=v;f.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))};
 const setMeta=(i,v)=>{const input=d.querySelectorAll('.dm-grid-meta input')[i];input.value=v;input.dispatchEvent(new Event('change',{bubbles:true}))};
 setMeta(0,'CI پروژه');setMeta(1,'CI دقیق');
 edit(0,0,'پوز');fontControl.value=expectedFont;fontControl.dispatchEvent(new Event('change',{bubbles:true}));assert(getComputedStyle(cell(0,0)).fontFamily.includes(expectedFont),'Imported cell font not applied');edit(0,1,'قطر mm');edit(0,2,'وزن کل kg');edit(1,0,'001');edit(1,1,'16');edit(1,2,'12.5');edit(2,0,'002');edit(2,1,'16');edit(2,2,'7.5');
 click(d,'خلاصه وزن میلگرد به تفکیک سایز');const summary=document.querySelector('.dm-weight-dialog[open]');assert(summary&&summary.textContent.includes('20'),'Live total incorrect');click(summary,'بازگشت');await tick();
 assert(!d.textContent.includes('روش پیشرفته'),'Advanced JSON not removed');
 progress('exact register');click(d,'ثبت نسخه در کتابخانه');await wait(()=>records().length===2,'Exact library record');
 const ex=records()[1];assert(ex.kind==='exact'&&ex.summary[0].diameter===16&&ex.summary[0].kg===20,'Exact summary not saved');
 progress('sheet context menu');click(d,'+ شیت');const tabs=d.querySelector('.dm-sheet-tabs');assert(tabs.querySelectorAll('[role=tab]').length===2,'Sheet tabs');
 const tab=tabs.querySelector('[aria-selected=true]');tab.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:300,clientY:500}));
 const menu=d.querySelector('.dm-sheet-menu');assert(!menu.hidden,'Context menu unavailable');click(menu,'تغییر نام');
 const rename=await wait(()=>document.querySelector('dialog.dm-grid-question[open]'),'Rename');rename.querySelector('input').value='CI شیت';rename.querySelector('form').requestSubmit();
 await wait(()=>tabs.textContent.includes('CI شیت'),'Rename persisted');tabs.querySelector('[aria-selected=true]').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));const inline=tabs.querySelector('input[aria-label="نام شیت"]');assert(inline,'Double-click rename');inline.value='CI شیت دو';inline.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));assert(tabs.textContent.includes('CI شیت دو'),'Inline rename persisted');
 assert(!tabs.textContent.includes('شیت قبلی')&&!tabs.textContent.includes('شیت بعدی'),'Legacy navigation visible');
 return {quick:q,exact:ex,verified:['real quick registration','hidden CSV','quick preview back','library shared report','manual exact grid','live summary','exact registration','sheet right click rename']};
}
(async()=>{
 let win,pilots;
 try{
  await app.whenReady();win=new BrowserWindow({show:false,width:1440,height:900,webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true}});
  await win.loadURL('about:blank');win.show();console.log('INTEGRATION_STAGE window ready');pilots=createPilots(win);
  const legacy=lookup('correspondence').path,folder=path.resolve(__dirname,'../..',path.dirname(legacy),'fonts'),fontPath=path.join(folder,'BNazanin.ttf'),chosen=fontInfo(fs.readFileSync(fontPath)).family;
  const oldPicker=dialog.showOpenDialog;dialog.showOpenDialog=async()=>({canceled:false,filePaths:[fontPath]});try{assert.equal((await fontLibrary().importFont()).status,'done');await fontLibrary().setDefault(chosen)}finally{dialog.showOpenDialog=oldPicker}
  console.log('INTEGRATION_STAGE uploaded font selected '+chosen);
  const result=await pilots.update({id:'rebar',rect:{x:0,y:0,width:1400,height:860},theme:'light'});console.log('INTEGRATION_STAGE pilot update '+JSON.stringify(result));assert.equal(result.status,'ready','Real rebar pilot failed to load');
  const wc=webContents.getAllWebContents().find(c=>c!==win.webContents&&c.getURL().includes('app.asar')&&c.getURL().endsWith('index.html'));assert.ok(wc,'Missing rebar webContents');
  wc.on('console-message',(_e,details)=>{const msg=typeof details==='object'?details.message:String(details);if(msg?.includes('INTEGRATION_STAGE'))console.log(msg)});
  await wc.executeJavaScript("window.alert=(s)=>{console.log('INTEGRATION_STAGE alert: '+s);throw Error(String(s))};window.confirm=(s)=>{console.log('INTEGRATION_STAGE confirm: '+s);return true};void 0;");
  const report=await wc.executeJavaScript('('+quickWorkflow.toString()+')('+JSON.stringify(chosen)+')');
  console.log('INTEGRATION_STAGE renderer workflow complete');const raw={unified:true,workbook:report.exact.workbook,summary:report.exact.summary,paper:'A4',orientation:'landscape'};
  const target=path.join(root,'actual-report.xlsx');dialog.showSaveDialog=async()=>({canceled:false,filePath:target});
  const saved=await wc.executeJavaScript('window.api.gridExport('+JSON.stringify({...raw,type:'xlsx'})+')');
  assert.equal(saved.status,'done');const xlsx=fs.readFileSync(target);assert.equal(xlsx.readUInt32LE(0),0x04034b50);assert.ok(!xlsx.includes(Buffer.from('خلاصه وزن میلگرد بر اساس قطر')));const styles=readOfficeZip(xlsx).find(x=>x.name==='xl/styles.xml').data.toString('utf8');assert.ok(styles.includes('name val="'+chosen+'"'),'Rebar XLSX font');
  console.log('INTEGRATION_STAGE xlsx saved');const pending=wc.executeJavaScript('window.api.gridExport('+JSON.stringify({...raw,type:'pdf'})+')');
  const preview=await wait(()=>BrowserWindow.getAllWindows().find(w=>w!==win&&w.getTitle().includes('پیش‌نمایش PDF')),'Real PDF preview');
  await pending;console.log('INTEGRATION_STAGE PDF shown');const pdfURL=preview.webContents.getURL();if(pdfURL.startsWith('file:')){const file=require('node:url').fileURLToPath(pdfURL);assert.equal(fs.readFileSync(file).subarray(0,4).toString(),'%PDF')}
  preview.destroy();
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
  clearTimeout(watchdog);pilots.dispose();win.destroy();app.exit(0);
 }catch(e){console.error(e);clearTimeout(watchdog);try{pilots?.dispose()}catch{}if(win&&!win.isDestroyed())win.destroy();app.exit(1)}
})();
