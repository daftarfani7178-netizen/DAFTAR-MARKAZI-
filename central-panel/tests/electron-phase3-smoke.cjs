const {app,BrowserWindow}=require('electron');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {gridRendererScript}=require('../desktop/rebar-grid.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'dm-phase3-ui-'));
app.setPath('userData',path.join(root,'profile'));
const fixture=path.join(root,'fixture.html');
fs.writeFileSync(fixture,'<!doctype html><html lang="fa"><meta charset="utf-8"><body><header></header></body></html>');
const watchdog=setTimeout(()=>{console.error('UI smoke timeout');app.exit(1)},60000);
async function exercise(){
 const assert=(ok,detail)=>{if(!ok)throw Error(detail)};
 const tick=()=>new Promise(r=>setTimeout(r,30));
 const d=document.querySelector('#dm-grid-dialog');
 const click=(scope,label)=>{const b=[...scope.querySelectorAll('button')].find(b=>b.textContent.trim()===label||b.getAttribute('aria-label')===label);assert(b,'Button not found: '+label);b.click()};
 const book=()=>JSON.parse(localStorage.getItem('dm-grid-rebar-v1'));
 const cell=(r,c)=>d.querySelector('td[data-r="'+r+'"][data-c="'+c+'"]');
 const select=(r,c)=>{const td=cell(r,c);assert(td,'Missing cell');td.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,buttons:1}));window.dispatchEvent(new PointerEvent('pointerup'))};
 const edit=(r,c,v)=>{select(r,c);const f=d.querySelector('[aria-label="فرمول یا محتوای سلول"]');f.value=v;f.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))};
 click(document.querySelector('#dm-rebar-landing'),'متره دقیق');await tick();
 assert(d.open,'Exact grid did not open');
 const icons=[...d.querySelectorAll('.dm-ribbon-icon')];
 assert(icons.length>=40&&icons.every(b=>b.title&&b.getAttribute('aria-label')&&b.querySelector('svg')),'Ribbon icon inventory');
 edit(0,0,'123');assert(book().sheets[0].cells[0][0]==='123','Edit persists');
 click(d.querySelector('nav'),'ویرایش');click(d,'کپی');await tick();
 select(0,1);click(d,'چسباندن');await tick();assert(book().sheets[0].cells[0][1]==='123','Copy/paste persists');
 click(d,'واگرد');assert(book().sheets[0].cells[0][1]==='','Undo paste');
 click(d,'بازانجام');assert(book().sheets[0].cells[0][1]==='123','Redo paste');
 select(4,3);click(d.querySelector('nav'),'فایل و برداشت');click(d,'خواندن جدول از AutoCAD');await tick();
 const p=document.querySelector('dialog.dm-grid-export[open]');assert(p&&p.querySelector('svg.dm-cad-shape polyline'),'CAD preview geometry missing');
 click(p,'ورود در سلول D5');await tick();
 const sh=book().sheets[0];assert(sh.cells[4][3]==='001'&&sh.figures['4,4'][0].geometry.paths.length===1,'CAD import persisted');
 assert(cell(4,4).querySelector('svg.dm-cad-shape polyline'),'CAD geometry not rendered in cell');
 assert(window.verified===1,'CAD scope not verified exactly once');
 return {icons:icons.length,passed:['open exact grid','ribbon inventory','edit','copy/paste','undo','redo','mock CAD preview','mock CAD verified insertion','CAD shape persistence and render']};
}
(async()=>{
 let win;
 try{
  await app.whenReady();
  win=new BrowserWindow({show:false,width:1160,height:735,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
  await win.loadFile(fixture);
  await win.webContents.executeJavaScript(`let clip='';window.verified=0;window.confirm=()=>true;window.api={gridOutputSetting:async()=>false,gridClipboard:async p=>{if('write' in p){clip=p.write;return true}return {text:clip,html:''}},gridCadRead:async()=>({status:'done',drawing:'fixture.dwg',cadScope:{fixture:true},cells:[['001','']],merges:[],figures:{'0,1':[{name:'Bar',handle:'A',geometry:{aspect:2,paths:[[[0.1,0.2],[0.8,0.9]]]}}]}}),gridCadVerify:async()=>{window.verified++;return {status:'ready'}}}; void 0;`);
  await win.webContents.executeJavaScript(gridRendererScript()+';void 0;');
  const result=await win.webContents.executeJavaScript('('+exercise.toString()+')()');
  console.log('Electron UI smoke PASS '+JSON.stringify(result));
  clearTimeout(watchdog);win.destroy();app.exit(0);
 }catch(e){console.error(e);clearTimeout(watchdog);if(win&&!win.isDestroyed())win.destroy();app.exit(1)}
})();
