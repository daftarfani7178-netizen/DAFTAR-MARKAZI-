// Dedicated synthetic profile; actual Electron report rendering, simulated CAD transport.
const {app,ipcMain,dialog,nativeImage}=require('electron'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),{PDFDocument}=require('pdf-lib');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'dm-total-fix-'));app.setPath('userData',profile);
const out=process.env.DM_TOTAL_FIX_ARTIFACT||path.join(profile,'outputs');fs.mkdirSync(out,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),watchdog=setTimeout(()=>app.exit(2),180000);
let pdfIndex=0,previews=[];
require('../desktop/pdf-preview.cjs').showPdfPreview=async(_win,bytes)=>{const file=path.join(out,'report-'+(++pdfIndex)+'.pdf');fs.writeFileSync(file,bytes);previews.push(file);return {status:'preview'}};
dialog.showSaveDialog=async()=>({canceled:false,filePath:path.join(out,'report.xlsx')});
require('../desktop/output-preferences.cjs').openProduced=async()=>null;
function checkRaster(file,pages){
 for(let p=1;p<=pages;p++){
  const prefix=path.join(profile,'page-'+path.basename(file)+'-'+p);execFileSync('pdftoppm',['-f',String(p),'-l',String(p),'-r','144','-singlefile','-png',file,prefix],{timeout:30000});
  const image=nativeImage.createFromPath(prefix+'.png');const {width,height}=image.getSize(),b=image.toBitmap();
  let lowestInk=-1,lastRule=-1;
  for(let y=0;y<height;y++){let count=0;for(let x=0;x<width;x++){const i=(y*width+x)*4;if(b[i]<185&&b[i+1]<185&&b[i+2]<185)count++}if(count>=8)lowestInk=y;if(count>width*.75)lastRule=y}
  assert.ok(lastRule>0&&lowestInk-lastRule<=4,'Open bottom border: page '+p+' last horizontal='+lastRule+' bottom='+lowestInk);
  if(p===1)fs.copyFileSync(prefix+'.png',path.join(out,path.basename(file,'.pdf')+'-page1.png'));
 }
}
app.once('browser-window-created',(_,win)=>{const wc=win.webContents;wc.once('did-finish-load',async()=>{try{
 await sleep(650);
 let release,settled=false,previewCalls=0,settleCalls=0,disconnect=false,verified=0,tokenCount=0;
 let areaMode=false;const areaSource={kind:'cad',mode:'area',documentId:'A'.repeat(64),drawing:'QA.dwg',selection:'a'.repeat(64),handles:['AC'],parts:[{handle:'AC',type:'HATCH',area:20}],unit:'m²',value:20};
 const source={kind:'cad',mode:'length',documentId:'A'.repeat(64),drawing:'QA.dwg',selection:'a'.repeat(64),handles:['AB'],parts:[{handle:'AB',type:'LINE',length:5}],unit:'m',value:5};
 ipcMain.removeHandler('panel:total-cad');
 ipcMain.handle('panel:total-cad',(_e,r)=>{
  if(r.op==='preview'&&r.mode==='area'){areaMode=true;return {status:'preview',token:'f'.repeat(32),source:areaSource}}
  if(r.op==='preview'){areaMode=false;assert.ok(r.types.includes('HATCH')&&r.types.includes('LINE'));previewCalls++;if(previewCalls===1)return new Promise(resolve=>release=()=>{settled=true;resolve({status:'preview',token:'1'.repeat(32),source})});if(disconnect)return {status:'error',code:'NOT_CONNECTED'};return {status:'preview',token:String(++tokenCount+1).repeat(32),source}}
  if(r.op==='cancel')return {status:settled?'cancelled':'cancelling'};
  if(r.op==='settle'){settleCalls++;return new Promise(resolve=>{const t=setInterval(()=>{if(settled){clearInterval(t);resolve({status:'cancelled'})}},10)})}
  if(r.op==='verify'&&areaMode)return {status:'ready',source:areaSource};
  if(r.op==='verify'){verified++;return disconnect?{status:'error',code:'READ_FAILED'}:{status:'ready',source}}
  throw Error('Unexpected CAD request');
 });
 const js=async code=>{try{return await wc.executeJavaScript(code)}catch(e){console.error('Renderer script failed:',code);throw e}};
 const click=async label=>{await js('(()=>{const b=[...document.querySelectorAll("dialog[open] button,.total-takeoff button")].find(b=>b.textContent.trim()==='+JSON.stringify(label)+'&&b.getClientRects().length);if(!b)throw Error("Missing "+'+JSON.stringify(label)+');b.click()})()');await sleep(120)};
 const set=async(q,v)=>js('(()=>{const n=document.querySelector('+JSON.stringify(q)+');if(!n)throw Error("Missing field");n.value='+JSON.stringify(v)+';n.dispatchEvent(new Event("input",{bubbles:true}))})()');
 const setLocation=async project=>{await click('پروژه و محل اجرا');await set('[data-form-field="project"] input',project);await set('[data-form-field="floor"] input','۳');await set('[data-form-field="unit"] input','۲');fs.writeFileSync(path.join(out,'total-location.png'),(await wc.capturePage()).toPNG());await click('ثبت محل اجرا')};
 const value=()=>js('document.querySelector(\'[data-cad-target="length"] input\').value');
 const cad=()=>js('document.querySelector(\'[data-cad-target="length"] button\').click();void 0');
 await js("document.querySelector('#nav [data-route=total-takeoff]').click();void 0");await set('.dt-search','هبلکس');await js("document.querySelector('.dt-calculator-card').click();void 0");await sleep(100);
 await setLocation('QA SAMPLE');await click('تعریف تیپ جدید');await set('[data-new-type-name] input','بلوک ۲۰ سانتی‌متر');await set('[data-new-type-dimension=thickness] input','.2');await click('افزودن تیپ');assert.equal(await js("document.querySelectorAll('.total-type-card').length"),1);for(const [k,v] of Object.entries({length:'7',height:'4',thickness:'.2',blockLength:'.6',blockHeight:'.2',deduct:'2',waste:'0'}))await set('[data-cad-target="'+k+'"] input',v);
 await js("document.querySelector('[data-cad-target=length] .dm-icon-button').click();void 0");await sleep(100);assert.ok(await js("!!document.querySelector('.total-cad-options input[value=HATCH]')"));await js("document.querySelector('.total-cad-options input[value=HATCH]').click();void 0");fs.writeFileSync(path.join(out,'cad-settings.png'),(await wc.capturePage()).toPNG());await click('ذخیره تنظیمات');
 assert.equal(await js("[...document.querySelectorAll('.total-takeoff button')].some(b=>b.textContent.trim()==='لغو برداشت CAD')"),false);await cad();await sleep(100);await click('لغو برداشت CAD');assert.ok(await js("document.querySelector('.total-cad-status').innerText.includes('Escape')"));assert.equal(settleCalls,1);assert.equal(await value(),'7');
 await cad();await sleep(80);assert.equal(previewCalls,1,'No new pick before release');
 release();await sleep(180);assert.equal(await value(),'7');assert.equal(await js("!!document.querySelector('dialog[open]')"),false);assert.equal(await js("!!document.querySelector('.total-cad-status')"),false);
 await cad();await sleep(120);assert.ok(await js("!!document.querySelector('dialog[open]')"));disconnect=true;await click('تأیید');assert.equal(await value(),'7');
 await cad();await sleep(100);assert.equal(await value(),'7');disconnect=false;await cad();await sleep(100);await click('تأیید');assert.equal(await value(),'5');assert.equal(verified,2);
 await js("(()=>{const a=document.querySelector('[data-cad-target=length] .dm-button').getBoundingClientRect(),b=document.querySelector('[data-cad-target=length] .dm-icon-button').getBoundingClientRect(),c=document.querySelector('[data-cad-target=length] input').getBoundingClientRect();if(Math.abs(a.top-b.top)>1||Math.abs(a.bottom-b.bottom)>1||Math.abs(a.top-c.top)>1||Math.abs(a.bottom-c.bottom)>1)throw Error('CAD/input alignment')})()");
 await click('تنظیم واحدها');
 await set('[data-unit-kind=length] select','cm');await set('[data-unit-kind=area] select','cm²');
 fs.writeFileSync(path.join(out,'total-units.png'),(await wc.capturePage()).toPNG());
 await click('ذخیره واحدها');
 assert.equal(Number(await value()),500);assert.equal(Number(await js("document.querySelector('[data-cad-target=deduct] input').value")),20000);
 assert.ok(await js("document.querySelector('.total-live-results').textContent.includes('cm²')"));
 await set('[data-cad-target=length] input','500');await click('تنظیم واحدها');await set('[data-unit-kind=length] select','m');await set('[data-unit-kind=area] select','m²');await click('ذخیره واحدها');assert.equal(Number(await value()),5);
 await js("document.querySelector('.total-result').scrollIntoView({block:'start'});void 0");await sleep(100);fs.writeFileSync(path.join(out,'total-results.png'),(await wc.capturePage()).toPNG());
 await click('ثبت در احجام متره');await click('کتابخانه و احجام');await click('پیش‌نمایش گزارش');
 assert.ok(await js("document.querySelector('.total-print[data-total-report=normal]').innerText.includes('۱۵۰')"));assert.ok(await js("document.querySelector('.total-print tbody tr td:nth-child(5)').textContent.includes('0.2 m')"));assert.ok(await js("[...document.querySelectorAll('.total-print td,.total-print th')].every(c=>getComputedStyle(c).textAlign==='center'&&getComputedStyle(c).verticalAlign==='middle')"));assert.ok(await js("[...document.querySelectorAll('.total-print th')].every(c=>getComputedStyle(c).whiteSpace==='nowrap'&&c.scrollWidth<=c.clientWidth+1)"),'Report headers fit in preview');
 await click('ذخیره Excel');await sleep(350);assert.ok(fs.statSync(path.join(out,'report.xlsx')).size>1000);
 await click('پیش‌نمایش PDF');for(let i=0;i<50&&!previews.length;i++)await sleep(100);assert.equal(previews.length,1);
 const single=await PDFDocument.load(fs.readFileSync(previews[0]));assert.equal(single.getPageCount(),1);checkRaster(previews[0],1);
 // Repeat synthetic rows to exercise Chromium fragmentation of the same ordinary report.
 await js("(()=>{const body=document.querySelector('.total-print[data-total-report=normal] tbody');const rows=[...body.rows];for(let i=0;i<7;i++)for(const row of rows)body.append(row.cloneNode(true))})()");
 await click('پیش‌نمایش PDF');for(let i=0;i<60&&previews.length<2;i++)await sleep(100);assert.equal(previews.length,2);
 const multiple=await PDFDocument.load(fs.readFileSync(previews[1])),pages=multiple.getPageCount();assert.ok(pages>1);checkRaster(previews[1],pages);
 const text=execFileSync('pdftotext',['-layout',previews[1],'-'],{encoding:'utf8'}).split('\f').filter(p=>p.trim());assert.equal(text.length,pages);
 for(const p of text)assert.ok(p.includes('شرح مقدار'),'Missing repeated report header');
 // Create another independent item after the original PDF/XLSX fixture has been verified.
 await js("document.getElementById('shell-back').click();void 0");await sleep(100);await js("document.getElementById('shell-back').click();void 0");await sleep(100);
 await set('.dt-search','هبلکس');await js("document.querySelector('.dt-calculator-card').click();void 0");await sleep(100);await setLocation('QA SAMPLE');
 for(const [k,v] of Object.entries({length:'8',height:'4',thickness:'.1',blockLength:'.6',blockHeight:'.2',deduct:'0',waste:'0'}))await set('[data-cad-target="'+k+'"] input',v);
 win.setSize(1430,960);await sleep(120);assert.ok(await js("(()=>{const a=document.querySelector('.total-form').getBoundingClientRect(),b=document.querySelector('.total-result').getBoundingClientRect();return b.right<=a.left+1&&Math.abs(a.top-b.top)<=1&&b.width<=340})()"),'Result sidebar left of form');assert.equal(await js("document.querySelectorAll('.total-bar-row').length"),2);
 await click('تعریف تیپ جدید');await set('[data-new-type-name] input','بلوک ۳۰ سانتی‌متر');await set('[data-new-type-dimension=thickness] input','.3');await click('افزودن تیپ');
 const cardValue=(i,key)=>js("document.querySelector('[data-type-index=\""+i+"\"] [data-cad-target="+key+"] input').value");
 assert.equal(await js("document.querySelectorAll('.total-type-card').length"),2);assert.equal(await cardValue(0,'length'),'8');assert.equal(await cardValue(1,'length'),'');assert.equal(Number(await cardValue(1,'thickness')),.3);
 assert.equal(await js("document.querySelector('.total-location-summary strong').textContent"),'QA SAMPLE');
 assert.ok(await js("(()=>{const a=document.querySelector('[data-type-index=\"0\"]').getBoundingClientRect(),b=document.querySelector('[data-type-index=\"1\"]').getBoundingClientRect();return b.top>=a.bottom})()"),'Second type below first');
 for(const [k,v] of Object.entries({length:'4',height:'4',blockLength:'.6',blockHeight:'.2',deduct:'0',waste:'0'}))await set('[data-type-index="1"] [data-cad-target="'+k+'"] input',v);
 await set('[data-type-index="0"] [data-cad-target=length] input','9');assert.equal(await cardValue(0,'length'),'9');assert.equal(await cardValue(1,'length'),'4');assert.equal(await js("document.querySelectorAll('.total-bar-row').length"),3);
 assert.equal(await js("document.querySelectorAll('.total-analysis-table tbody tr').length"),3);assert.equal(await js("[...document.querySelectorAll('.total-type-card h2,.total-type-card h3')].some(e=>e.textContent==='برداشت هندسی')"),false);
 assert.ok(await js("(()=>{const card=document.querySelector('[data-active-type]'),cad=[...card.querySelectorAll('.total-cad-measurements>.dm-field')],plain=[...card.querySelectorAll('.total-measurements>.dm-field')];return cad.every(e=>Math.abs(e.getBoundingClientRect().right-cad[0].getBoundingClientRect().right)<1)&&plain.every(e=>e.getBoundingClientRect().right<=cad[0].getBoundingClientRect().left+1)&&[...cad,...plain].every(e=>getComputedStyle(e.querySelector('label')).whiteSpace==='nowrap')})()"),'Right aligned CAD column and single-line labels');
 await click('ذخیره پیش‌نویس');await js("document.getElementById('shell-back').click();void 0");await sleep(120);await click('ادامه کار');assert.equal(await js("document.querySelectorAll('.total-type-card').length"),2);assert.equal(await cardValue(0,'length'),'9');assert.equal(await cardValue(1,'length'),'4');
 // Pick from the first card while the second is active; verify only the selected card changes.
 await js("document.querySelector('[data-type-index=\"0\"] [data-cad-target=length] .total-auto-measure').click();void 0");await sleep(120);await click('تأیید');assert.equal(await cardValue(0,'length'),'5');assert.equal(await cardValue(1,'length'),'4');assert.equal(await js("document.querySelector('[data-active-type]').dataset.typeIndex"),'0');
 await js("document.querySelector('.total-form-top').scrollIntoView({block:'start'});void 0");await sleep(150);fs.writeFileSync(path.join(out,'total-top.png'),(await wc.capturePage()).toPNG());
 await js("document.querySelector('.total-type-stack').scrollIntoView({block:'start'});void 0");await sleep(100);fs.writeFileSync(path.join(out,'total-inputs.png'),(await wc.capturePage()).toPNG());await js("document.getElementById('theme').click();void 0");await sleep(150);fs.writeFileSync(path.join(out,'total-sidebar-other-theme.png'),(await wc.capturePage()).toPNG());
 await js("document.querySelector('.total-analysis').scrollIntoView({block:'start'});void 0");await sleep(100);fs.writeFileSync(path.join(out,'total-charts.png'),(await wc.capturePage()).toPNG());
 await click('ثبت در احجام متره');await click('کتابخانه و احجام');await click('پیش‌نمایش گزارش');assert.ok(await js("document.querySelector('.total-print').textContent.includes('بلوک ۳۰ سانتی‌متر')"));assert.ok(await js("document.querySelector('.total-print').textContent.includes('0.3 m')"));
 await js("document.getElementById('shell-back').click();void 0");await sleep(100);await js("document.getElementById('shell-back').click();void 0");await sleep(100);
 await set('.dt-search','دیوار نامنظم');await js("document.querySelector('.dt-calculator-card').click();void 0");await sleep(100);await setLocation('AREA QA');
 for(const [k,v] of Object.entries({area:'25',deduct:'3.6',thickness:'.2'}))await set('[data-cad-target="'+k+'"] input',v);
 const areaPick=async()=>{await js("document.querySelector('[data-cad-target=area] .total-auto-measure').click();void 0");await sleep(100);assert.ok(await js("document.querySelector('dialog .dm-overlay-actions button:last-child').disabled"))};
 const areaValue=key=>js("document.querySelector('[data-cad-target="+key+"] input').value");
 await areaPick();await set('[data-cad-area-basis] select','gross');assert.ok(await js("document.querySelector('.total-cad-area-preview').textContent.includes('۱۶٫۴')"));fs.writeFileSync(path.join(out,'area-gross.png'),(await wc.capturePage()).toPNG());await click('انصراف');assert.equal(await areaValue('area'),'25');assert.equal(await areaValue('deduct'),'3.6');
 await areaPick();await set('[data-cad-area-basis] select','gross');await click('تأیید');assert.equal(await areaValue('area'),'20');assert.equal(await areaValue('deduct'),'3.6');
 await areaPick();await set('[data-cad-area-basis] select','net');assert.ok(await js("document.querySelector('.total-cad-area-preview').textContent.includes('۲۰')"));fs.writeFileSync(path.join(out,'area-net.png'),(await wc.capturePage()).toPNG());await click('تأیید');assert.equal(await areaValue('deduct'),'0');assert.ok(await js("document.querySelector('.total-live-results').textContent.includes('سطح برداشت خالص')"));
 await areaPick();await set('[data-cad-area-basis] select','gross');await js("document.querySelector('[data-restore-covered]').click();void 0");await click('تأیید');assert.equal(await areaValue('deduct'),'3.6');
 console.log('TOTAL_AREA_BASIS_UI_PASS');
 console.log('TOTAL_ACCEPTANCE_FIX_PASS',JSON.stringify({singlePages:1,multiplePages:pages,previewCalls,verified,settleCalls,simulatedCad:true}));clearTimeout(watchdog);win.close();
 }catch(e){console.error(e);app.exit(1)}})});
require('../desktop/main.cjs');
