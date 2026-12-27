// Isolated Electron acceptance test; never opens or modifies the user's profile.
const {app}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'dm-unified-library-'));
app.setPath('userData',profile);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const watchdog=setTimeout(()=>app.exit(2),45000);
async function start(){
 const m=await import('../src/modules/total-takeoff-model.js');
 let state=m.empty();
 for(const group of ['wall','finish']){const item=m.CATALOG.find(x=>x.group===group&&x.method==='count');state=m.register(state,{item:item.id,project:'پروژه آزمایشی',inputs:{count:3}},'record-'+group,'2026-01-01')}
 const storage=require('../desktop/grid-storage.cjs');
 storage.createGridStorage(path.join(profile,'total-takeoff-store')).handle({op:'set',key:'dm-total-takeoff-v1',value:JSON.stringify(state)});
 const grid=require('../shared/grid-core.cjs').createGrid(),lib=require('../shared/takeoff-library.cjs').createTakeoffLibrary(grid),w={project:'پروژه آزمایشی',title:'میلگرد نمونه',sheets:[grid.sheet()]},sum={rows:[{diameter:16,kg:100,orderKg:105}],errors:[]};
 const rebar=['exact','quick'].map((kind,i)=>lib.snapshot(w,kind,sum,'fixture-rebar-'+i,1,'2026-01-01'));
 storage.createGridStorage(path.join(profile,'rebar-grid-store')).handle({op:'set',key:'dm-takeoff-library-rebar-v1',value:JSON.stringify(rebar)});
 app.once('browser-window-created',(_,win)=>win.webContents.once('did-finish-load',async()=>{
  try{
   await wait(600);
   const result=await win.webContents.executeJavaScript(`(async()=>{
    const pause=()=>new Promise(r=>setTimeout(r,100));
    const check=(v,m)=>{if(!v)throw Error(m)};
    const click=async s=>{const n=document.querySelector(s);check(n,'missing '+s);n.click();await pause()};
    const textClick=async (root,label)=>{const b=[...document.querySelectorAll(root+' button')].find(x=>x.textContent.trim()===label);check(b,'missing button '+label);b.click();await pause()};
    const select=async (i,value)=>{const x=document.querySelectorAll('.total-library-filters select')[i];check(x,'missing select '+i);x.value=value;x.dispatchEvent(new Event('change',{bubbles:true}));await pause()};
    await click('#nav [data-route=takeoff]');
    for(const id of ['wall','finish','mechanical','electrical']){await click('[data-category=total-'+id+']');check(!!document.querySelector('.dt-family-card'),'group '+id);await click('#shell-back');check(!!document.querySelector('[data-category=total-'+id+']'),'back '+id)}
    await click('[data-takeoff-library]');await new Promise(r=>setTimeout(r,350));
    check(document.querySelectorAll('.total-takeoff .dm-table-box').length===2,'rebar and takeoff tables');
    await select(0,'structure');await select(1,'quick');check(document.querySelector('.total-takeoff .dm-table tbody').textContent.includes('سرانگشتی'),'quick filter');check(!document.querySelector('.total-takeoff .dm-table tbody').textContent.includes('دقیق'),'exact excluded');
    await select(0,'wall');check(document.querySelectorAll('.total-library-filters select')[1].options.length>1,'family options');
    let c=document.querySelector('.total-takeoff tbody input[type=checkbox]');check(c,'row checkbox');c.click();await textClick('.total-takeoff','کپی انتخاب‌شده‌ها');await textClick('dialog[open]','ایجاد کپی');
    check(document.querySelectorAll('.total-takeoff tbody input[type=checkbox]').length===2,'copy created');
    c=document.querySelectorAll('.total-takeoff tbody input[type=checkbox]')[1];c.click();await textClick('.total-takeoff','حذف انتخاب‌شده‌ها');await textClick('dialog[open]','حذف');
    check(document.querySelectorAll('.total-takeoff tbody input[type=checkbox]').length===1,'copy deleted');
    await click('#shell-back');check(!!document.querySelector('[data-category=total-wall]'),'library back');
    return 'four back paths, combined sources, filters, selection, copy and delete';
   })()`);
   console.log('UI PASS',result);clearTimeout(watchdog);app.exit(0);
  }catch(e){console.error('UI FAIL',e);app.exit(1)}
 }));
 require('../desktop/main.cjs');
}
start().catch(e=>{console.error(e);app.exit(1)});
