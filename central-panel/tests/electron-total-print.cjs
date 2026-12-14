// Actual Electron application, isolated synthetic project, real Chromium print.
const {app,nativeImage}=require('electron'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),{PDFDocument}=require('pdf-lib');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'dm-print-qa-'));app.setPath('userData',profile);
const draft=Array.from({length:1102},(_,i)=>{
 const id='r'+i,code='G'+String(i%212).padStart(3,'0'),r={id,method:'wall',scale:'m',l:'20',h:'3',n:'1',factor:'1',code,desc:'GROUP '+code,block:'A',floor:'1',unit:'1',space:'P'+String(i).padStart(4,'0')};
 const count=i===0?45:i<=505?1:0;
 r.cuts=Array.from({length:count},(_,j)=>({id:'c'+i+'-'+j,parent:id,scope:'once',desc:'D'+String(i).padStart(4,'0')+'X'+String(j).padStart(2,'0'),method:'wall',scale:'m',l:'.1',h:'.2',n:'1',factor:'1'}));return r;
});
require('../desktop/grid-storage.cjs').createGridStorage(path.join(profile,'total-takeoff-store')).handle({op:'set',key:'dm-detail-v1',value:JSON.stringify({version:1,projects:[{id:'print-qa',name:'QA PRINT',draft,history:[]}]})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),watchdog=setTimeout(()=>app.exit(2),240000);
app.once('browser-window-created',(_,win)=>{
 const wc=win.webContents,violations=[];
 wc.on('console-message',d=>{if(/font-src|Refused to load the font/i.test(d.message||''))violations.push(d.message)});
 wc.once('did-finish-load',async()=>{
  try{
   await sleep(900);
   const setup=await wc.executeJavaScript("(async()=>{await window.centralPanel.fonts('default','Noto Sans Arabic');await document.fonts.ready;const font=document.fonts.check('14px \"Noto Sans Arabic\"');const csp=document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]').content;const skip=document.querySelector('a.skip');skip.focus();const accessible=skip===document.activeElement&&skip.getBoundingClientRect().top>=0;document.querySelector('#nav [data-route=total-takeoff]').click();return {font,csp,accessible}})()");
   assert.ok(setup.font&&setup.accessible);assert.match(setup.csp,/font-src 'self';/);assert.doesNotMatch(setup.csp,/font-src[^;]*data:/);
   await wc.executeJavaScript("(async()=>{const click=label=>{const b=[...document.querySelectorAll('.total-takeoff button')].find(b=>b.textContent.trim()===label);if(!b)throw Error(label);b.click()};click('کتابخانه و احجام');click('آرشیو سوابق قدیمی');click('دفترهای بایگانی‌شده');const b=[...document.querySelectorAll('.total-takeoff button')].find(b=>b.textContent.startsWith('پیش‌نویس بایگانی ·'));if(!b)throw Error('No fixture');b.click();click('گزارش');void 0})()");
   const all=[],deductions=new Set(),parents=new Set(),pdfs=[];
   for(let part=0;part<2;part++){
    if(part)await wc.executeJavaScript("[...document.querySelectorAll('.total-takeoff button')].find(b=>b.textContent==='بخش بعد').click();void 0");
    wc.setZoomFactor(part?1.5:1.25);
    const actual=await wc.executeJavaScript("(async()=>{const src=document.querySelector('.total-print[data-detail-report]');const n=await window.__dmPrepareTotalPrint();const pages=[...document.querySelectorAll('.total-paginated .total-print-page')].map(p=>({rows:[...p.querySelectorAll('tr[data-kind]')].map(r=>({kind:r.dataset.kind,location:r.cells[1].textContent,desc:r.cells[3].textContent})),continued:!!p.querySelector('.total-continuation')}));return {n,pages,source:src.querySelectorAll('tr[data-kind]').length}})()");
    assert.ok(actual.n>0);assert.equal(actual.pages.flatMap(x=>x.rows).length,actual.source);
    for(const page of actual.pages){
     all.push(...page.rows);if(page.rows[0]?.kind==='کسری')assert.ok(page.continued,'Orphaned deduction in planned print page');
     for(const row of page.rows){if(row.kind==='اندازه')parents.add(row.location.match(/P\d{4}/)?.[0]);if(row.kind==='کسری')deductions.add(row.desc)}
    }
    const pdf=await wc.printToPDF({preferCSSPageSize:true,printBackground:true}),doc=await PDFDocument.load(pdf);const file=path.join(profile,'part'+part+'.pdf');fs.writeFileSync(file,pdf);pdfs.push(file);
    const raster=path.join(profile,'rendered-'+part);execFileSync('pdftoppm',['-f','1','-l','1','-r','75','-singlefile','-png',file,raster],{timeout:30000});const image=nativeImage.createFromPath(raster+'.png');assert.ok(!image.isEmpty());const bitmap=image.toBitmap();let dark=0;for(let j=0;j<bitmap.length;j+=4)if(bitmap[j]<180&&bitmap[j+1]<180&&bitmap[j+2]<180)dark++;assert.ok(dark>1000,'Printed raster is not blank');
    console.log('PRINT_PART',part,'planned',actual.n,'actual',doc.getPageCount(),'rows',actual.source,'raster',image.getSize());
    assert.equal(doc.getPageCount(),actual.n,'Physical pages match planned pages');
    const extracted=execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8',maxBuffer:32*1024*1024});
    const pp=extracted.split('\f').filter(s=>s.trim());assert.equal(pp.length,actual.n);
    // English sentinel labels avoid false failures from bidi extraction.
    for(const [i,page] of actual.pages.entries()){
     const content=pp[i].replace(/\s/g,'');
     for(const row of page.rows.filter(r=>r.kind==='اندازه'||r.kind==='کسری')){
      const key=row.kind==='اندازه'?row.location.match(/P\d{4}/)?.[0]:row.desc;
      assert.ok(content.includes(key),'Missing printed row marker '+key+' page '+i);
     }
     assert.ok(!content.includes('رفتنبهفضایکاری'),'Accessibility link leaked into PDF');
    }
    await wc.executeJavaScript("window.__dmClearTotalPrint();void 0");
   }
   assert.equal(all.filter(r=>r.kind==='اندازه').length,1102);assert.equal(all.filter(r=>r.kind==='کسری').length,550);assert.equal(all.filter(r=>r.kind==='جمع').length,212);assert.equal(parents.size,1102);assert.equal(deductions.size,550);
   assert.deepEqual(violations,[]);console.log('PRINT_PAGINATION_FONT_PASS',JSON.stringify({parents:parents.size,deductions:deductions.size,summaries:212,profile,scaling:[125,150]}));clearTimeout(watchdog);win.close();
  }catch(e){console.error(e);app.exit(1)}
 });
});
require('../desktop/main.cjs');
