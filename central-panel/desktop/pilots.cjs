'use strict';
const {WebContentsView,session,dialog,app}=require('electron');
const {readFile}=require('node:fs/promises');
const {createHash}=require('node:crypto');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {lookup,safeBounds,allowedDownload,allowedRequest}=require('./pilot-policy.cjs');
const repoRoot=path.resolve(__dirname,'..','..');
function createPilots(win){
 const entries=new Map();let sequence=0,active=null,disposed=false;
 function hide(){for(const item of entries.values())if(!item.view.webContents.isDestroyed())item.view.setVisible(false)}
 function signal(id,status){if(!disposed&&!win.isDestroyed())win.webContents.send('panel:pilot-status',{id,status})}
 async function init(id){
  const module=lookup(id);if(!module)throw Error('Unknown pilot');
  const existing=entries.get(id);if(existing)return existing;
  const file=path.join(repoRoot,module.path),entry=pathToFileURL(file).href;
  const ses=session.fromPartition(module.partition);
  ses.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  ses.setPermissionCheckHandler(()=>false);
  ses.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!allowedRequest(details.url,entry)}));
  const view=new WebContentsView({webPreferences:{session:ses,contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,webviewTag:false,spellcheck:false}});
  const item={view,ready:null,module,entry,failed:false};
  entries.set(id,item);view.setVisible(false);win.contentView.addChildView(view);
  const wc=view.webContents;
  wc.setWindowOpenHandler(()=>({action:'deny'}));
  for(const name of ['will-navigate','will-redirect','will-attach-webview'])wc.on(name,e=>e.preventDefault());
  wc.on('render-process-gone',()=>{item.failed=true;view.setVisible(false);signal(id,'failed')});
  wc.on('before-input-event',(event,input)=>{
   if(input.type==='keyDown'&&(input.control||input.meta)&&input.key.toLowerCase()==='k'){
    event.preventDefault();hide();win.webContents.focus();win.webContents.send('panel:pilot-search');
   }
  });
  const download=(event,download,source)=>{
   if(source!==wc||!allowedDownload(module,download.getFilename())||!download.getURL().startsWith('blob:')){event.preventDefault();return}
   const name=download.getFilename(),ext=path.extname(name).slice(1).toLowerCase();
   try{
    const target=dialog.showSaveDialogSync(win,{title:id==='checklists-permit'?'ذخیره خروجی اکسل':'ذخیره خروجی',defaultPath:path.join(app.getPath('downloads'),name),filters:[ext==='json'?{name:'پشتیبان JSON',extensions:['json']}:{name:'فایل اکسل',extensions:module.extensions.filter(x=>x!=='json')}]});
    if(target)download.setSavePath(target);else download.cancel();
   }catch{download.cancel();signal(id,'download-error')}
  };
  ses.on('will-download',download);
  item.detach=()=>ses.removeListener('will-download',download);
  item.ready=(async()=>{
   const bytes=await readFile(file);
   const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
   // Git may normalize line endings on checkout. Compare canonical LF only if raw bytes differ.
   let match=hash===module.blob;
   if(!match){const lf=Buffer.from(bytes.toString('utf8').replace(/\r\n/g,'\n'),'utf8');const crlf=Buffer.from(lf.toString('utf8').replace(/\n/g,'\r\n'),'utf8');match=[lf,crlf].some(b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')===module.blob)}
   if(!match)throw Error('Legacy renderer differs from baseline');
   if(disposed)throw Error('Host closed');
   await wc.loadFile(file);
  })();
  return item;
 }
 async function update(payload){
  const ticket=++sequence;hide();active=null;
  if(payload===null)return {status:'hidden'};
  const id=payload?.id;
  if(!lookup(id))return {status:'rejected'};
  const bounds=safeBounds(payload.rect,win.getContentBounds());
  if(!bounds)return {status:'hidden'};
  try{
   const item=await init(id);await item.ready;
   if(disposed||ticket!==sequence)return {status:'stale'};
   if(item.failed||item.view.webContents.isDestroyed())return {status:'failed'};
   item.view.setBounds(bounds);item.view.setVisible(true);active=id;
   return {status:'ready'};
  }catch{
   if(ticket===sequence&&!disposed)signal(id,'failed');
   return {status:'failed'};
  }
 }
 function dispose(){disposed=true;sequence++;for(const item of entries.values()){item.detach?.();if(!item.view.webContents.isDestroyed())item.view.webContents.close()}entries.clear()}
 return {update,hide,dispose};
}
module.exports={createPilots};
