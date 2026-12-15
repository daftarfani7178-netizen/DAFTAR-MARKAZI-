'use strict';
const {app,BrowserWindow,webContents}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {createPilots}=require('../desktop/pilots.cjs');
const {lookup}=require('../desktop/pilot-policy.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'dm-contract-pilot-'));
app.setPath('userData',path.join(root,'profile'));
const watchdog=setTimeout(()=>app.exit(1),45000);
const wait=async(fn)=>{for(let i=0;i<100;i++){const r=await fn();if(r)return r;await new Promise(r=>setTimeout(r,100))}throw Error('Contract pilot readiness timeout')};
(async()=>{let win,pilots;
 try{
  await app.whenReady();
  win=new BrowserWindow({show:false,width:1300,height:850,webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true}});
  await win.loadURL('about:blank');
  pilots=createPilots(win);
  const payload={id:'contracts',rect:{x:0,y:0,width:1100,height:780}};
  assert.equal((await pilots.update({...payload,theme:'light'})).status,'ready');
  const url=pathToFileURL(path.resolve(__dirname,'../..',lookup('contracts').path)).href;
  const wc=webContents.getAllWebContents().find(x=>x.getURL()===url);
  assert.ok(wc);
  const run=code=>wc.executeJavaScript(code);
  await wait(()=>run("Boolean(window.Store?.get()&&document.querySelector('.nav-item.active'))"));
  for(const [mode,bg] of [['light','rgb(251, 250, 248)'],['dark','rgb(17, 18, 20)']]){
   assert.equal((await pilots.update({...payload,theme:mode})).status,'ready');
   const state=await run("({theme:document.documentElement.dataset.theme,bg:getComputedStyle(document.body).backgroundColor,picker:!!document.getElementById('officeTheme'),notice:!!document.getElementById('dm-contract-pilot-notice'),server:Store.isServer(),nav:getComputedStyle(document.querySelector('.nav')).flexDirection})");
   assert.deepEqual(state,{theme:mode,bg,picker:false,notice:true,server:false,nav:'row'});
  }
  for(const view of ['contracts','statements','inquiries','contractors','settings','new','dashboard']){
   assert.equal(await run("document.querySelector('[data-view="+view+"]')?.click();App.currentView()"),view);
  }
  assert.ok(await run("(()=>{Store.get().settings.city='CI-only';Store.save(true);return JSON.parse(localStorage.getItem('bsc_contracts_v1')).settings.city==='CI-only'})()"));
  await pilots.update(null);
  assert.equal((await pilots.update({...payload,theme:'light'})).status,'ready');
  assert.equal(await run("Store.get().settings.city"),'CI-only');
  console.log('PHASE4_CONTRACT_PILOT_PASS');
  app.exit(0);
 }catch(e){console.error(e);app.exit(1)}finally{clearTimeout(watchdog);pilots?.dispose();win?.destroy()}
})();
