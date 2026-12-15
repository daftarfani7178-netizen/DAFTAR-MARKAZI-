'use strict';
const {app,BrowserWindow,webContents}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {createPilots}=require('../desktop/pilots.cjs');
const {lookup}=require('../desktop/pilot-policy.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'dm-contract-pilot-'));
app.setPath('userData',path.join(root,'profile'));
const fixture=path.join(root,'نمونه-آزمایشی.pdf'),exported=path.join(root,'exported.pdf');
fs.writeFileSync(fixture,'%PDF-1.4\nSynthetic pilot fixture\n%%EOF');
const shots=process.env.DM_CONTRACT_SCREENSHOTS;
async function screenshot(wc,name){if(!shots)return;fs.mkdirSync(shots,{recursive:true});await wc.executeJavaScript('document.fonts.ready.then(()=>true)');await new Promise(r=>setTimeout(r,250));const img=await wc.capturePage();assert.ok(!img.isEmpty());fs.writeFileSync(path.join(shots,name+'.png'),img.toPNG())}
const watchdog=setTimeout(()=>app.exit(1),45000);
const wait=async(fn)=>{for(let i=0;i<100;i++){const r=await fn();if(r)return r;await new Promise(r=>setTimeout(r,100))}throw Error('Contract pilot readiness timeout')};
(async()=>{let win,pilots;
 try{
  await app.whenReady();
  win=new BrowserWindow({show:false,width:1300,height:850,webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true}});
  await win.loadURL('about:blank');
  win.show();pilots=createPilots(win,{contractFiles:{pick:async()=>({canceled:false,filePaths:[fixture]}),save:async()=>({canceled:false,filePath:exported})}});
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
   assert.deepEqual(state,{theme:mode,bg,picker:false,notice:true,server:false,nav:'column'});
   await screenshot(wc,'01-dashboard-'+mode);
  }
  assert.equal(await run("document.querySelector('#app>.sidebar .brand')===null&&document.querySelector('#app>.sidebar .brand-logo')===null"),true);
  assert.equal(await run("document.getElementById('dm-contract-collapse').getAttribute('aria-expanded')"),'true');
  await run("document.getElementById('dm-contract-collapse').click();void 0");
  assert.equal(await run("getComputedStyle(document.querySelector('#app')).gridTemplateColumns.split(' ')[0]"),'64px');
  assert.equal(await run("getComputedStyle(document.querySelector('#nav .nav-item span')).display"),'none');
  await screenshot(wc,'05-collapsed-dark');
  await run("document.getElementById('dm-contract-collapse').click();void 0");
  await run("document.querySelector('[data-view=contracts]').click();document.querySelector('[data-view=statements]').click();void 0");
  assert.equal(await pilots.back('contracts','home'),true);
  assert.equal(await run('App.currentView()'),'contracts');
  assert.equal(await pilots.back('contracts','home'),true);
  assert.equal(await run('App.currentView()'),'dashboard');
  assert.equal(await pilots.back('contracts','home'),false);
  console.log('PHASE4_CONTRACT_NAV_PASS');
  for(const view of ['contracts','statements','inquiries','contractors','settings','new','dashboard']){
   assert.equal(await run("document.querySelector('[data-view="+view+"]')?.click();App.currentView()"),view);
   if(['contracts','statements','new'].includes(view))await screenshot(wc,'02-'+view+'-dark');
  }
  assert.ok(await run("(()=>{Store.get().settings.city='CI-only';Store.save(true);return JSON.parse(localStorage.getItem('bsc_contracts_v1')).settings.city==='CI-only'})()"));
  await pilots.update(null);
  assert.equal((await pilots.update({...payload,theme:'light'})).status,'ready');
  assert.equal(await run("Store.get().settings.city"),'CI-only');
  await run("document.getElementById('dm-contract-files-open').click();void 0");
  await wait(()=>run("document.querySelector('#dm-contract-files[open] .dm-cf-list .empty')!==null"));
  assert.ok(await run("Boolean(document.querySelector('#dm-contract-files select.select:nth-of-type(1)')||document.querySelector('#dm-contract-files select'))"));
  await run("document.querySelector('#dm-contract-files .btn-primary').click();void 0");
  await wait(()=>run("document.querySelector('#dm-contract-files .dm-cf-list').innerText.includes('نمونه-آزمایشی.pdf')"));
  await screenshot(wc,'03-local-archive-light');
  assert.equal((await pilots.update({...payload,theme:'dark'})).status,'ready');
  await screenshot(wc,'04-local-archive-dark');
  await run("document.querySelector('#dm-contract-files .dm-cf-list tbody button').click();void 0");
  await wait(()=>Promise.resolve(fs.existsSync(exported)));
  assert.deepEqual(fs.readFileSync(exported),fs.readFileSync(fixture));
  await wait(()=>run("!document.querySelector('#dm-contract-files .dm-cf-header button').disabled"));
  assert.equal(await pilots.back('contracts','home'),true);
  assert.equal(await run("Boolean(document.querySelector('#dm-contract-files[open]'))"),false);
  console.log('PHASE4_CONTRACT_FILES_PASS');
  console.log('PHASE4_CONTRACT_PILOT_PASS');
  app.exit(0);
 }catch(e){console.error(e);app.exit(1)}finally{clearTimeout(watchdog);pilots?.dispose();win?.destroy()}
})();
