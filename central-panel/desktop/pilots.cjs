'use strict';
const {WebContentsView,session,dialog,app,ipcMain}=require('electron');
const {readFile}=require('node:fs/promises');
const {createHash}=require('node:crypto');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {lookup,safeBounds,allowedDownload,allowedRequest}=require('./pilot-policy.cjs');
const {concreteHandlers,concreteRendererScript}=require('./concrete-pilot.cjs');
const {correspondenceHandlers}=require('./correspondence-pilot.cjs');
const originalFs=require('original-fs');
const {pilotTheme}=require('./pilot-theme.cjs');
const {contractFileHandler}=require('./contract-files.cjs');
const {contractFilesScript}=require('./contract-files-ui.cjs');
const {contractShellScript}=require('./contract-shell.cjs');
const {createContractLedger,startAutomaticBackups}=require('./contract-ledger.cjs');
const {contractLedgerScript}=require('./contract-ledger-ui.cjs');
const {contractProjectsScript}=require('./contract-projects-ui.cjs');
const {statementTakeoffScript}=require('./statement-takeoff-ui.cjs');
const {contractPriceScript}=require('./contract-price-ui.cjs');
const {statementFinanceScript}=require('./statement-finance-ui.cjs');
const statementTakeoff=require('../shared/statement-takeoff.cjs').createStatementTakeoff();
const {createWarehouseLedger}=require('./warehouse-ledger.cjs');
const {warehouseScript}=require('./warehouse-ui.cjs');
const {officeHandler:warehouseOffice}=require('./warehouse-office.cjs');
const {numericFitScript}=require('../shared/numeric-fit.cjs');
const {fontLibrary}=require('./font-library.cjs');
const {selectedOfficeFont}=require('./office-font.cjs');
const {centralThemeScript}=require('./central-theme.cjs');
const {rendererScript}=require('./rebar-parameter-links.cjs');
const {quickAuditScript}=require('./rebar-quick-audit.cjs');
const {exactRendererScript}=require('./exact-workspace.cjs');
const {gridRendererScript}=require('./rebar-grid.cjs');
const {gridHandlers}=require('./grid-export.cjs');
const {createGridStorage}=require('./grid-storage.cjs');
const {openProduced,setting:outputSetting}=require('./output-preferences.cjs');
const {reportExportScript}=require('./report-exports.cjs');
const {modalLockScript}=require('./modal-scroll-lock.cjs');
const {groupedActionsScript}=require('./grouped-actions.cjs');
const {workbookPreviewScript}=require('./workbook-preview.cjs');
const {correspondenceRendererScript}=require('./correspondence-manager-ui.cjs');
const {createLegacyPreview,printPreviewScript}=require('./pdf-preview.cjs');
const {createExactReportHandler}=require('./exact-report.cjs');
const {createExactCad}=require('./exact-cad.cjs');
const {createTotalCadSession}=require('./total-cad-session.cjs');
function gitHash(bytes){return createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')}
async function verifyFile(file,expected,archive=false){const bytes=archive?await originalFs.promises.readFile(file):await readFile(file);if(gitHash(bytes)===expected)return;if(!archive){const lf=Buffer.from(bytes.toString('utf8').replace(/\r\n/g,'\n'),'utf8'),crlf=Buffer.from(lf.toString('utf8').replace(/\n/g,'\r\n'),'utf8');if([lf,crlf].some(b=>gitHash(b)===expected))return}throw Error('Legacy source differs from baseline')}
const repoRoot=path.resolve(__dirname,'..','..');
function createPilots(win,options={}){
 async function notifyOpen(file){const error=await openProduced(file);if(error&&!win.isDestroyed())await dialog.showMessageBox(win,{type:'warning',title:'فایل ذخیره شد',message:'فایل ذخیره شد؛ باز شدن خودکار ناموفق بود.',detail:error,buttons:['تأیید']}).catch(()=>{});}
 const entries=new Map(), exactCad=createExactCad(),totalCad=createTotalCadSession(exactCad);let sequence=0,active=null,requestedId=null,cadEpoch=0,disposed=false;
 const home=app.getPath('userData'),dataRoot=require('./central-archive.cjs').activeRoot(home);
 const central=require('./central-store.cjs').createCentralStore(dataRoot);
 const storage=createGridStorage(path.join(dataRoot,'rebar-grid-store'));
 const takeoffStorage=createGridStorage(path.join(dataRoot,'total-takeoff-store'));
 function statementSource(request){
  const committed=ledger.handle({op:'load'});if(!committed)throw Error('قرارداد ثبت‌شده یافت نشد');const db=JSON.parse(committed.data);
  const records=transfers.records(request?.source||'total');
  if(typeof request==='string'||request?.op==='list'){
   const st=db.statements.find(x=>x.id===(request.statementId||request)),c=st&&db.contracts.find(x=>x.id===st.contractId);
   return st?.status==='draft'&&c&&c.status!=='canceled'?statementTakeoff.candidates(records,c,db.dmProjects):[];
  }
  return statementTakeoff.prepare(db,records,request,require('node:crypto').randomUUID());
 }
 const gridStorageListener=(e,p)=>{try{const item=entries.get('rebar');if(!item||item.view.webContents!==e.sender||e.senderFrame!==e.sender.mainFrame||e.senderFrame.url!==item.entry)throw Error('Untrusted grid storage');e.returnValue={ok:true,value:storage.handle(p)}}catch(error){e.returnValue={ok:false,error:error.message}}};
 ipcMain.on('panel:grid-storage',gridStorageListener);
 const ledger=createContractLedger(path.join(dataRoot,'pilot-data','contracts','ledger'));
 central.watch(storage,['dm-takeoff-library-rebar-v1','dm-grid-rebar-v1','dm-bend-shapes-v1']);
 central.watch(takeoffStorage,['dm-total-takeoff-v1','dm-detail-v1','dm-concrete-transfer-v1']);
 central.watch(ledger,'contracts');
 const transfers=require('./engineering-transfers.cjs').createTransfers(storage,takeoffStorage,ledger);
 const stopBackups=startAutomaticBackups(ledger,{onError:()=>console.warn('Contract automatic backup failed'),...options.contractBackupClock});
 const ledgerListener=(e,p)=>{try{const item=entries.get('contracts');if(!item||item.view.webContents!==e.sender||e.senderFrame!==e.sender.mainFrame||e.senderFrame.url!==item.entry)throw Error('Untrusted ledger sender');e.returnValue={ok:true,value:ledger.handle(p)}}catch(error){e.returnValue={ok:false,error:error.message}}};
 ipcMain.on('panel:contract-ledger',ledgerListener);
 const warehouse=createWarehouseLedger(path.join(dataRoot,'pilot-data','warehouse','ledger'));
 central.watch(warehouse,'warehouse');
 const archive=require('./central-archive.cjs').archive(home,central);
 const automatic=(options.centralSchedule||setInterval)(()=>{
  try{
   const state=central.status();
   if(state.rows.length&&!state.failed.length)archive.automatic(state);
  }catch{console.warn('Central backup unavailable')}
 },300000);
 automatic.unref();
 const stopWarehouseBackups=startAutomaticBackups(warehouse,{onError:()=>console.warn('Warehouse automatic backup failed'),...options.warehouseBackupClock});
 const isEntry=(e,item)=>e.senderFrame?.url===item.entry||item.module.id==='warehouse'&&e.senderFrame?.url.split('#')[0]===item.entry;
 function findOrderSource({orderId,index,open}={}){
  if(active!=='warehouse'||typeof orderId!=='string')throw Error('صفحهٔ سفارش فعال نیست');
  const saved=warehouse.handle({op:'load'});
  const order=saved&&JSON.parse(saved.data).orders.find(o=>o.id===orderId);
  const row=transfers.orderSource(order,index);
  if(open===true){
   if(row.source!=='total')throw Error('این مرجع مربوط به مترهٔ تخصصی است');
   win.webContents.send('panel:order-source',{recordId:row.recordId,revision:row.revision,index:row.index});
  }
  return row;
 }
 const warehouseListener=(e,p)=>{try{const item=entries.get('warehouse');if(!item||item.view.webContents!==e.sender||e.senderFrame!==e.sender.mainFrame||!isEntry(e,item))throw Error('Untrusted warehouse sender');e.returnValue={ok:true,value:warehouse.handle(p)}}catch(error){e.returnValue={ok:false,error:error.message}}};
 ipcMain.on('panel:warehouse-ledger',warehouseListener);
 ipcMain.handle('panel:legacy-api',async(e,name,payload)=>{
  const item=[...entries.values()].find(x=>x.view.webContents===e.sender);
  if(!item||e.senderFrame!==e.sender.mainFrame||!isEntry(e,item)||!item.handlers?.has(name))throw Error('Untrusted legacy IPC');
  if(['contract-files','warehouse-office'].includes(name)&&active!==item.module.id)throw Error('Contract view is not active');
  const cadRequest=name==='exact-cad-read'||name==='exact-cad-probe'||name==='exact-cad-attributes'||name==='grid-cad-read'||name==='grid-cad-shapes'||name==='grid-cad-verify'||name==='exact-cad-cancel';
  if(cadRequest&&active!==item.module.id)return {status:'cancelled'};
  const epoch=cadEpoch;
  const result=await item.handlers.get(name)(payload);
  if(name==='save-binary'||name==='save-text'){if(typeof result==='string')void notifyOpen(result)}
  if(name==='export:run'&&result?.ok&&typeof result.path==='string')void notifyOpen(result.path);
  if(cadRequest&&(active!==item.module.id||epoch!==cadEpoch))return {status:'cancelled'};
  if((name==='grid-cad-read'||name==='grid-cad-shapes'||(name==='exact-cad-read'&&payload?.pick===true))&&['done','empty','cancelled'].includes(result.status)&&!win.isDestroyed())win.focus();
  return result;
 });
 function hideViews(){for(const item of entries.values())if(!item.view.webContents.isDestroyed())item.view.setVisible(false)}
 function hide(){sequence++;cadEpoch++;if(active!==null||requestedId!==null||!totalCad.engaged)exactCad.cancel();requestedId=null;active=null;hideViews()}
 function signal(id,status){if(!disposed&&!win.isDestroyed())win.webContents.send('panel:pilot-status',{id,status})}
 function releaseItem(id,item){item.handlers?.dispose?.();item.detach?.();win.contentView.removeChildView(item.view);if(!item.view.webContents.isDestroyed())item.view.webContents.close();entries.delete(id);if(active===id)active=null}
 async function init(id,retry=false){
  const module=lookup(id);if(!module)throw Error('Unknown pilot');
  const existing=entries.get(id);if(existing){if(retry&&id!=='checklists-permit'&&(existing.failed||existing.view.webContents.isDestroyed()))releaseItem(id,existing);else return existing}
  const file=path.join(repoRoot,module.path),entry=pathToFileURL(file).href;
  const ses=session.fromPartition(module.partition);
  const resources=(module.resources||[]).map(p=>pathToFileURL(path.join(repoRoot,p)).href);
  ses.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  ses.setPermissionCheckHandler(()=>false);
  ses.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!allowedRequest(details.url,entry,resources)}));
  const exact=id==='rebar'||id==='concrete',checklists=id==='checklists-permit';
  const view=new WebContentsView({webPreferences:{session:ses,contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,webviewTag:false,spellcheck:false,...(module.bridge||exact||checklists||['contracts','warehouse'].includes(id)?{preload:path.join(__dirname,'legacy-api-preload.cjs')}:{})}});
  const item={view,ready:null,module,entry,failed:false,handlers:null,theme:null,themeKey:null,themeQueue:Promise.resolve()};
  entries.set(id,item);view.setVisible(false);win.contentView.addChildView(view);
  const wc=view.webContents;
  wc.setWindowOpenHandler(()=>({action:'deny'}));
  for(const name of ['will-navigate','will-redirect','will-attach-webview'])wc.on(name,e=>e.preventDefault());
  wc.on('render-process-gone',()=>{if(exact){cadEpoch++;exactCad.cancel()}item.failed=true;view.setVisible(false);signal(id,'failed')});
  wc.on('before-input-event',(event,input)=>{
   if(input.type==='keyDown'&&(input.control||input.meta)&&input.key.toLowerCase()==='k'){
    if(id==='contracts')return; // In-view guarded contract search handles this key.
    event.preventDefault();if(id==='warehouse'){void warehouseLeave().then(ok=>{if(ok&&active===id){hide();win.webContents.focus();win.webContents.send('panel:pilot-search')}}).catch(()=>{});return}
    hide();win.webContents.focus();win.webContents.send('panel:pilot-search');
   }
  });
  const download=(event,download,source)=>{
   if(source!==wc||!allowedDownload(module,download.getFilename())||!download.getURL().startsWith('blob:')){event.preventDefault();return}
   const name=download.getFilename(),ext=path.extname(name).slice(1).toLowerCase();
   try{
    const target=dialog.showSaveDialogSync(win,{title:ext==='csv'?'ذخیره خروجی CSV':id==='checklists-permit'?'ذخیره خروجی اکسل':'ذخیره خروجی',defaultPath:path.join(app.getPath('downloads'),name),filters:[ext==='docx'?{name:'فایل Word',extensions:['docx']}:ext==='csv'?{name:'CSV',extensions:['csv']}:ext==='json'?{name:'پشتیبان JSON',extensions:['json']}:{name:'فایل اکسل',extensions:module.extensions.filter(x=>x!=='json'&&x!=='docx')}]});
    if(target){download.setSavePath(target);download.once('done',(_event,state)=>{if(state==='completed')void notifyOpen(target)})}else download.cancel();
   }catch{download.cancel();signal(id,'download-error')}
  };
  ses.on('will-download',download);
  item.detach=()=>ses.removeListener('will-download',download);
  item.ready=(async()=>{
   await verifyFile(module.archive?path.join(repoRoot,module.archive):file,module.blob,!!module.archive);
   for(const resource of module.verified||[])await verifyFile(path.join(repoRoot,resource.path),resource.blob);
   if(module.bridge==='concrete')item.handlers=concreteHandlers(win);
   if(module.bridge==='correspondence')item.handlers=correspondenceHandlers(win,path.dirname(path.dirname(file)),options.correspondence);
   if(checklists||id==='correspondence'){item.handlers??=new Map();item.handlers.set('grid-output-setting',outputSetting);}
   if(checklists)item.handlers.set('report-preview',createLegacyPreview(win,wc));
   if(exact){item.handlers??=new Map();item.handlers.set('project-catalog',()=>ledger.projectCatalog());item.handlers.set('grid-output-setting',outputSetting);item.handlers.set('exact-pdf',createExactReportHandler(win));item.handlers.set('exact-pdf-preview',createExactReportHandler(win,true));item.handlers.set('report-preview',createLegacyPreview(win,wc));if(id==='rebar'){for(const [k,v] of gridHandlers(win))item.handlers.set(k,v);item.handlers.set('font-catalog',()=>fontLibrary().get());item.handlers.set('grid-cad-read',exactCad.table);item.handlers.set('grid-cad-shapes',exactCad.shapes);item.handlers.set('grid-cad-verify',exactCad.tableVerify);item.handlers.set('exact-cad-cancel',exactCad.cancel);}}
   if(id==='concrete'){item.handlers.set('publish-concrete',transfers.publish);item.handlers.set('exact-cad-read',exactCad.read);item.handlers.set('exact-cad-probe',exactCad.probe);item.handlers.set('exact-cad-cancel',exactCad.cancel);}
   item.handlers??=new Map();if(id==='contracts')item.handlers.set('statement-takeoff',statementSource);if(id==='contracts')item.handlers.set('contract-files',contractFileHandler(win,path.join(dataRoot,'pilot-data','contracts','attachments'),options.contractFiles));item.handlers.set('font-catalog',()=>fontLibrary().get());
   item.handlers.set('prepare-workbook',async bytes=>{if(!(bytes instanceof Uint8Array)||bytes.byteLength>32*1024*1024)throw Error('Workbook limit');return new Uint8Array(await selectedOfficeFont(bytes,'xlsx'))});
   if(disposed)throw Error('Host closed');
   await wc.loadFile(file);
   if(id==='warehouse'){item.handlers.set('order-sources',transfers.choices);item.handlers.set('order-source',findOrderSource);item.handlers.set('warehouse-office',warehouseOffice(win,options.warehouseOffice));item.handlers.set('project-catalog',()=>ledger.projectCatalog());await wc.executeJavaScript(`new Promise((resolve,reject)=>{let count=0;const tick=()=>{if(window.Store?.get()&&document.querySelector('.nav-item.active'))resolve(true);else if(++count>100)reject(Error('Warehouse initialization timeout'));else setTimeout(tick,100)};tick()})`);await wc.executeJavaScript(warehouseScript());}
   if(id==='contracts'){await wc.executeJavaScript(`new Promise((resolve,reject)=>{let count=0;const tick=()=>{if(window.Store?.get()&&document.querySelector('.nav-item.active'))resolve(true);else if(++count>100)reject(Error('Contract initialization timeout'));else setTimeout(tick,100)};tick()})`);const ledgerResult=await wc.executeJavaScript(`(()=>{try{${contractLedgerScript()}return {ok:true}}catch(e){return {ok:false,error:String(e.message)}}})()`);if(!ledgerResult.ok)throw Error('Contract ledger initialization: '+ledgerResult.error);await wc.executeJavaScript(contractFilesScript());await wc.executeJavaScript(contractShellScript());await wc.executeJavaScript(contractProjectsScript());await wc.executeJavaScript(statementTakeoffScript());await wc.executeJavaScript(contractPriceScript());await wc.executeJavaScript(statementFinanceScript());}
   if(id==='rebar'){await wc.executeJavaScript(rendererScript());await wc.executeJavaScript(quickAuditScript());}
   if(id==='concrete')await wc.executeJavaScript(concreteRendererScript());
   await wc.executeJavaScript(modalLockScript(id));
   if(id==='rebar'||id==='concrete'){await wc.executeJavaScript(id==='rebar'?gridRendererScript():exactRendererScript(id));await wc.executeJavaScript(reportExportScript(id));await wc.executeJavaScript(printPreviewScript());}
   if(checklists)await wc.executeJavaScript(printPreviewScript(false));
   if(id==='checklists-permit'){
    await wc.executeJavaScript(workbookPreviewScript(id));
    await wc.executeJavaScript('('+permitFilter.toString()+')()');
   }
   await wc.executeJavaScript(groupedActionsScript(id));
   if(id==='correspondence')await wc.executeJavaScript(correspondenceRendererScript());
   if(!checklists)await wc.executeJavaScript(numericFitScript());
   if(['warehouse','contracts'].includes(id))await wc.executeJavaScript(require('./overview-motion.cjs')(id));
  })();
  return item;
 }
 async function applyFonts(item){
  const wc=item.view.webContents;if(wc.isDestroyed())return;
  const lib=fontLibrary(),catalog=await lib.get(),families=item.module.id==='rebar'?catalog.fonts.map(f=>f.family):[];
  wc.setZoomFactor((catalog.size||100)/100);const key=await wc.insertCSS(await lib.css(families,true),{cssOrigin:'user'});
  if(item.fontKey)await wc.removeInsertedCSS(item.fontKey);item.fontKey=key;
  await wc.executeJavaScript('window.dispatchEvent(new CustomEvent("dm-font-catalog-change",{detail:'+JSON.stringify(catalog)+'}));void 0;').catch(()=>{});
 }
 async function refreshFonts(){for(const item of entries.values()){await item.ready;await applyFonts(item)}}
 function syncTheme(item,theme,tint,accent){
  const mode=theme==='dark'?'dark':'light';
  item.themeQueue=item.themeQueue.catch(()=>{}).then(async()=>{
   const material=['frost','satin','minimal'].includes(tint)?tint:'ambient';
   const color=typeof accent==='string'&&/^#[a-f0-9]{6}$/i.test(accent)?accent:'#0a84ff';
   if(item.theme===mode&&item.tint===material&&item.accent===color)return;
   const wc=item.view.webContents;
   if(wc.isDestroyed())throw Error('Pilot closed');
   const key=await wc.insertCSS(pilotTheme(item.module.id,mode,material,color),{cssOrigin:'user'});
   try{await wc.executeJavaScript(centralThemeScript(item.module.id,mode));}catch(error){await wc.removeInsertedCSS(key);throw error;}
   if(item.themeKey)await wc.removeInsertedCSS(item.themeKey);
   item.themeKey=key;item.theme=mode;item.tint=material;item.accent=color;await applyFonts(item);
  });
  return item.themeQueue;
 }
 async function update(payload){
  const nextId=payload?.id??null;
  if(nextId!==null)totalCad.cancel();
  if(requestedId!==nextId){cadEpoch++;exactCad.cancel();requestedId=nextId;}
  if(payload===null){hide();return {status:'hidden'};}
  const ticket=++sequence;
  if(active!==nextId){hideViews();active=null;}
  const id=payload?.id;
  if(!lookup(id))return {status:'rejected'};
  const allowedEntries=id==='rebar'?['home','library','resume','exact']:id==='concrete'?['home','surface','volume','saft','tigh','nazok','resume']:id==='correspondence'?['home','resume','drafts']:['home','resume'];
  const draftEntry=id==='correspondence'&&typeof payload.entry==='string'&&/^drafts:[a-f0-9-]{36}$/.test(payload.entry);
  if(payload.entry!==undefined&&(!allowedEntries.includes(payload.entry)&&!draftEntry||!Number.isSafeInteger(payload.entryToken)||payload.entryToken<1))return {status:'rejected'};
  const zoom=win.webContents.getZoomFactor();
  const bounds=safeBounds(payload.rect&&Object.fromEntries(['x','y','width','height'].map(k=>[k,typeof payload.rect[k]==='number'?payload.rect[k]*zoom:NaN])),win.getContentBounds());
  if(!bounds){hide();return {status:'hidden'};}
  try{
   const item=await init(id,payload.retry===true);await item.ready;if(item.failed||item.view.webContents.isDestroyed())return {status:'failed'};await syncTheme(item,payload.theme,payload.tint,payload.accent);
   if(disposed||ticket!==sequence)return {status:'stale'};
   if(item.failed||item.view.webContents.isDestroyed())return {status:'failed'};
   let entryBlocked=false;
   if(payload.entry!==undefined&&item.entryTokens?.get(payload.entry)!==payload.entryToken){
    // All entry scripts are fixed and allowlisted; no renderer-supplied code or path.
    let script=null;
    if(id==='rebar'&&payload.entry==='library')script=`(()=>{const target=document.getElementById('dm-rebar-library-open');if(!target)return false;if(document.querySelector('#dm-library-dialog[open]'))return true;if(document.querySelector('.dm-grid-export[open],.dm-report-preview[open]'))return false;document.getElementById('dm-exact-open')?.click();target.click();return !!document.querySelector('#dm-library-dialog[open]')})()`;
    if(id==='rebar'&&payload.entry==='exact')script=`(()=>{if(document.querySelector('.dm-grid-export[open],.dm-report-preview[open]'))return false;if(document.querySelector('#dm-grid-dialog[open]'))return true;document.getElementById('dm-exact-open')?.click();document.querySelector('#dm-rebar-landing [data-takeoff-entry=exact]')?.click();return !!document.querySelector('#dm-grid-dialog[open]')})()`;
    if(draftEntry)script=`(()=>{const root=document.querySelector('#dm-correspondence-manager');if(!root||root.querySelector('dialog[open]'))return false;root.dispatchEvent(new CustomEvent('dm:focus-draft',{detail:${JSON.stringify(payload.entry.slice(7))}}));return true})()`;
    if(id==='correspondence'&&payload.entry==='drafts')script=`(()=>{if(document.querySelector('#dm-correspondence-manager dialog[open]'))return false;document.querySelector('#dm-correspondence-manager [data-view=home]')?.click();document.querySelector('#dm-correspondence-manager [data-view=drafts]')?.click();return true})()`;
    if(id==='rebar'&&payload.entry==='home')script=`(()=>{if(document.querySelector('.dm-grid-export[open],.dm-report-preview[open]'))return false;document.getElementById('dm-exact-open')?.click();return !!document.querySelector('#dm-rebar-landing[open]')})()`;
    if(id==='correspondence'&&payload.entry==='home')script=`(()=>{if(document.querySelector('#dm-correspondence-manager dialog[open]'))return false;document.querySelector('#dm-correspondence-manager [data-view=home]')?.click();return !!document.querySelector('#dm-correspondence-manager [data-dashboard=home]')})()`;
    if(id==='concrete'&&payload.entry==='home')script=`(()=>{if(document.querySelector('#overlay:not(.hidden),dialog:not(#dm-concrete-landing):not(#dm-exact-dialog)[open]'))return false;document.getElementById('dm-exact-dialog')?.close();if(typeof goHome==='function')goHome();document.getElementById('dm-concrete-dashboard-open')?.click();return !!document.querySelector('#dm-concrete-landing[open]')})()`;
    if(id==='concrete'&&['surface','volume','saft','tigh','nazok'].includes(payload.entry)){
     const route={surface:['saze','sf'],volume:['saze','vol'],saft:['saft','saft'],tigh:['saft','tigh'],nazok:['nazok','nazok']}[payload.entry];
     script=`(()=>{if(document.querySelector('#overlay:not(.hidden),dialog:not(#dm-concrete-landing):not(#dm-exact-dialog)[open]'))return false;document.getElementById('dm-exact-dialog')?.close();document.getElementById('dm-concrete-landing')?.close();goSection(${JSON.stringify(route[0])});goModule(${JSON.stringify(route[1])});return true})()`;
    }
    const opened=script?await item.view.webContents.executeJavaScript(script):true;
    if(!opened)entryBlocked=true;else{item.entryTokens??=new Map();item.entryTokens.set(payload.entry,payload.entryToken)}
    if(disposed||ticket!==sequence)return {status:'stale'};
   }
   if(!item.bounds||Object.keys(bounds).some(k=>item.bounds[k]!==bounds[k])){item.view.setBounds(bounds);item.bounds=bounds;}
   if(active!==id){item.view.webContents.executeJavaScript("document.dispatchEvent(new Event('dm-panel-entry'));if(!matchMedia('(prefers-reduced-motion: reduce)').matches){document.body.animate([{opacity:0},{opacity:1}],{duration:300,easing:'cubic-bezier(.2,0,0,1)'})};void 0").catch(()=>{});item.view.setVisible(true);active=id;}
   return {status:'ready',...(entryBlocked?{entryBlocked:true}:{})};
  }catch(error){
   if(id==='contracts')console.error('Contract pilot initialization failed:',error.message);
   if(ticket===sequence&&!disposed){const item=entries.get(id);if(item){item.failed=true;if(!item.view.webContents.isDestroyed())item.view.setVisible(false)}signal(id,'failed')}
   return {status:'failed'};
  }
 }
 function dispose(){clearInterval(automatic);central.close();stopBackups();stopWarehouseBackups();ipcMain.removeListener('panel:warehouse-ledger',warehouseListener);ipcMain.removeListener('panel:contract-ledger',ledgerListener);ipcMain.removeListener('panel:grid-storage',gridStorageListener);ipcMain.removeHandler('panel:legacy-api');disposed=true;sequence++;exactCad.cancel();for(const item of entries.values()){item.handlers?.dispose?.();item.detach?.();if(!item.view.webContents.isDestroyed())item.view.webContents.close()}entries.clear()}
 async function flushContract(wc){
  if(await wc.executeJavaScript('window.dmContractFlush?.()!==false'))return true;
  const {response}=await dialog.showMessageBox(win,{type:'warning',title:'قرارداد',message:'تغییرات روی دیسک ثبت نشده‌اند',detail:'برای حفظ تغییرات، از نشان ذخیره گزینه خروجی تغییرات را انتخاب کنید.',buttons:['ماندن','خروج بدون ذخیره'],defaultId:0,cancelId:0,noLink:true});
  if(response!==1)return false;
  // Discard only after explicit confirmation; reloading the committed data also clears pending legacy writes.
  return !!await wc.executeJavaScript('window.dmContractReloadCommitted?.()');
 }
 async function contractLeave(){
  const wc=entries.get('contracts')?.view.webContents;if(!wc||wc.isDestroyed())return true;
  if(!await wc.executeJavaScript('Boolean(window.dmContractDirty?.())'))return flushContract(wc);
  const {response}=await dialog.showMessageBox(win,{type:'warning',title:'قرارداد',message:'تغییرات ذخیره نشده',buttons:['ماندن','ذخیره پیش‌نویس','خروج بدون ذخیره'],defaultId:0,cancelId:0,noLink:true});
  if(response===0)return false;if(response===1&&!await wc.executeJavaScript('window.dmContractSaveDraft?.()'))return false;
  if(response===2)await wc.executeJavaScript('window.dmContractDiscard?.()');return flushContract(wc);
 }
 async function warehouseLeave(){const item=entries.get('warehouse');if(!item||item.failed||item.view.webContents.isDestroyed())return true;const wc=item.view.webContents;
  const state=await wc.executeJavaScript("({saved:window.dmWarehouseSaved?.()!==false,modal:!!document.querySelector(' #modal-host .modal-overlay,.dm-project-choice[open],#dm-warehouse-import[open]')})");
  if(!state.saved){await dialog.showMessageBox(win,{type:'warning',title:'انبار',message:'اطلاعات انبار ذخیره نشده است. ابتدا ذخیره را دوباره انجام دهید.',buttons:['ماندن']});return false}
  if(state.modal){const r=await dialog.showMessageBox(win,{type:'warning',title:'انبار',message:'فرم باز است. بدون ثبت خارج شوید؟',buttons:['ماندن','خروج'],defaultId:0,cancelId:0});if(r.response!==1)return false;await wc.executeJavaScript("document.querySelector('.dm-project-choice[open],#dm-warehouse-import[open]')?.close();document.querySelector('#modal-host .modal-overlay .close-x')?.click();void 0")}
  return true;
 }
 async function back(id,entry){
  if(id==='warehouse'&&entry==='leave')return !(await warehouseLeave());
  if(id==='warehouse'&&active===id){const wc=entries.get(id)?.view.webContents;return !!(wc&&!wc.isDestroyed()&&await wc.executeJavaScript('window.dmWarehouseBack?.()'))}
  if(id==='contracts'&&entry==='leave')return !(await contractLeave());
  if(!active||active!==id||!['correspondence','rebar','concrete','contracts'].includes(id))return false;
  const wc=entries.get(id)?.view.webContents;
  if(!wc||wc.isDestroyed())return false;
  if(['rebar','concrete'].includes(id)&&await wc.executeJavaScript("(()=>{const d=document.querySelector('.dm-project-choice[open]');if(!d)return false;d.close();return true})()"))return true;
  const code=id==='contracts'?'window.dmContractBack?.()':id==='correspondence'?'window.dmCorrespondenceBack?.()':id==='rebar'?
    (entry==='library'?'window.dmRebarBack?.(true)':'window.dmRebarBack?.(false)'):
    "(()=>{const d=document.querySelector('#dm-exact-dialog[open]');if(!d)return false;d.close();document.getElementById('dm-concrete-dashboard-open')?.click();return true})()";
  return !!await wc.executeJavaScript(code);
 }
 const weightKey='project-weights-v1';
 const weights=createGridStorage(path.join(dataRoot,'pilot-data','management'),new Map([[weightKey,16]]));
 central.watch(weights,[weightKey]);
 function projectProgress(change){
  const {materials,management,validateWeights}=require('../shared/project-management.cjs');
  const saved=ledger.handle({op:'load'});
  const db=saved?JSON.parse(saved.data):{contracts:[],statements:[]};
  const report=require('../shared/project-progress.cjs').projectProgress(db);
  const raw=weights.handle({op:'get',key:weightKey});
  const plans=new Map(raw===null?[]:JSON.parse(raw));
  if(change){
   const p=report.projects.find(p=>p.id===change.id);
   if(!p||!Number.isSafeInteger(change.version)||change.version!==(plans.get(p.id)?.version??0))
    throw Error('گزارش تغییر کرده است');
   if(change.values!==null)validateWeights(p,change.values);
   plans.set(p.id,{version:change.version+1,values:change.values});
   weights.handle({op:'set',key:weightKey,value:JSON.stringify([...plans])});
  }
  for(const p of report.projects){
   p.version=plans.get(p.id)?.version??0;
   management(p,plans.get(p.id)?.values);
  }
  try{
   const stock=warehouse.handle({op:'load'});
   materials(report,stock?JSON.parse(stock.data):{orders:[],arrivals:[],usages:[]},db.dmProjects);
  }catch{report.stockUnavailable=true}
  return report;
 }
 function reportSources(ids,admin,consume){
  const rows=[],warnings=[],emit=consume||((row)=>rows.push(row));
  const include=id=>ids.has(id)||(admin&&!id);
  for(const [source,type] of [['total','متره'],['concrete','بتن'],['exact-rebar','میلگرد دقیق']]){
   try{
    for(const r of transfers.records(source)){
     const id=r.dmProjectRef?.projectId;
     if(!include(id))continue;
     for(const line of r.rows||[])emit({id,type,title:line.label,note:[r.description,r.space].filter(Boolean).join(' · '),qty:line.value,unit:line.unit});
    }
   }catch{warnings.push(type)}
  }
  const saved=ledger.handle({op:'load'}),catalogDb=saved&&JSON.parse(saved.data);
  if(saved){
   const db=catalogDb,contracts=new Map(db.contracts.map(c=>[c.id,c]));
   const ambiguous=require('../shared/project-progress.cjs').ambiguousContracts(db);
   for(const c of db.contracts){
    const id=c.dmProjectRef?.projectId;
    if(include(id)&&(!id||!['approved','signed'].includes(c.status)))emit({id,type:'قرارداد',title:[c.no,c.subject].filter(Boolean).join(' · '),status:({draft:'پیش‌نویس',canceled:'ملغی',signed:'امضاشده',approved:'تأییدشده'})[c.status]||c.status});
   }
   for(const s of db.statements){
    const c=contracts.get(s.contractId),id=c?.dmProjectRef?.projectId;
    if(!c||!include(id)||ambiguous.has(c.id))continue;
    emit({id,type:'صورت‌وضعیت',title:String(s.no||s.seq||''),note:c.subject,date:s.date,status:({approved:'تأییدشده',draft:'پیش‌نویس'})[s.status]||s.status});
   }
  }
  try{
   const stock=warehouse.handle({op:'load'});
   if(stock){
    const db=JSON.parse(stock.data),resolve=require('../shared/project-management.cjs').stockProject(db,catalogDb?.dmProjects);
    for(const [key,type] of [['orders','سفارش'],['arrivals','رسید'],['usages','مصرف']]){
     for(const doc of db[key]){
      const id=resolve(doc,key);
      if(id===false){if(admin&&!warnings.includes('مغایرت محل انبار'))warnings.push('مغایرت محل انبار');continue}
      if(!include(id))continue;
      for(const it of key==='usages'?[doc]:doc.items)emit({id,type,title:[doc.no,doc.refNo,doc.orderNo,it.name].filter(Boolean).join(' · '),note:[it.code,it.spec].filter(Boolean).join(' · '),qty:it.qty,unit:it.unit,date:doc.date});
     }
    }
   }
  }catch{warnings.push('اسناد انبار')}
  return {rows,warnings};
 }
 return {watchWork:store=>central.watch(store,['office-tasks-v1']),reportSources,projectProgress,archive,dataRoot,readStructure:()=>require('./total-structure.cjs').readStructure(app.getPath('userData'),storage),centralStatus:central.status,totalStorage:takeoffStorage,update,hide,dispose,refreshFonts,back,contractLeave,warehouseLeave,projectCatalog:()=>ledger.projectCatalog(),
  totalCadPreview:request=>disposed||active!==null||requestedId!==null?{status:'error',code:'BUSY'}:totalCad.preview(request),
  totalCadVerify:(token,handles)=>disposed||active!==null||requestedId!==null?{status:'error',code:'BUSY'}:totalCad.verify(token,handles),
  totalCadCancel:()=>totalCad.cancel(),totalCadSettle:()=>totalCad.settle()
 };
}
module.exports={createPilots};

function permitFilter(){
 const list=document.getElementById('list');
 if(!list||document.getElementById('dm-discipline'))return;
 const select=document.createElement('select');
 select.id='dm-discipline';select.setAttribute('aria-label','رشتهٔ چک‌لیست اجرایی و پرمیت');
 select.style.cssText='margin:6px 12px;padding:8px;border:1px solid var(--line);border-radius:10px;font:inherit;color:inherit;background:var(--panel)';
 const groups={'همهٔ رشته‌ها':null,'سازه':[3,4,5,6,7,8,12,13,14,15,16,17,31],'سفت‌کاری':[9,10,11,18,19,20,21,24],'نازک‌کاری':[22,23,25,26,27,28,29],'تأسیسات برقی':[],'تأسیسات مکانیکی':[]};
 for(const [name,ids] of Object.entries(groups)){
  const option=new Option(name+(ids?.length===0?' · در انتظار فایل':''),name);
  option.disabled=ids?.length===0;select.add(option);
 }
 function apply(){
  const ids=groups[select.value];
  for(const item of list.querySelectorAll('.sec[data-id]')){
   const id=Number(item.dataset.id);
   item.style.display=!ids||[1,2,30,32].includes(id)||ids.includes(id)?'':'none';
  }
 }
 list.before(select);select.onchange=apply;
 new MutationObserver(apply).observe(list,{childList:true});
}
