'use strict';
const path=require('node:path');
const fs=require('node:fs/promises');
const {spawn,execFile}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const {promisify}=require('node:util');
const run=promisify(execFile);
const tools={
 'attribute-maker':['3-att maker','source','bin','Release','AttributeMaker.exe'],
 coupler:['6-کوپلر','FUD-CuplerThread-src','main.py']
};
function createNativeCadTools({win,profileRoot,scaleFactor=()=>1}){
 const entries=new Map(), opening=new Set();
 let syncing=false,disposed=false;
 const handle=win.getNativeWindowHandle();
 const parent=handle.length===8?handle.readBigUInt64LE().toString():handle.readUInt32LE().toString();
 const helper=path.join(__dirname,'.exact-cad-bin','native-window.exe');
 async function command(entry,action,rect=[]){
  await run(helper,[action,entry.hwnd,parent,entry.pid,...rect.map(String)],{windowsHide:true,shell:false,timeout:5000});
 }
 async function sync(){
  if(syncing||disposed||win.isDestroyed()||!entries.size)return;
  syncing=true;
  try{
   const active=await win.webContents.executeJavaScript(`(()=>{const target=document.querySelector('[data-native-cad]:not([hidden]) [data-native-viewport]');if(!target||document.querySelector('dialog[open],#results:not([hidden])'))return null;const r=target.getBoundingClientRect();return {id:target.closest('[data-native-cad]').dataset.nativeCad,x:r.x,y:r.y,width:r.width,height:r.height}})()`);
   for(const [id,entry] of entries){
    if(!entry.hwnd)continue;
    const visible=active?.id===id&&!win.isMinimized()&&active.width>0&&active.height>0;
    const rect=visible?[active.x,active.y,active.width,active.height].map(n=>Math.round(n*scaleFactor()*win.webContents.getZoomFactor())):[];
    const key=visible?rect.join(','):'hidden';
    if(key===entry.geometry)continue;
    try{await command(entry,visible?(entry.attached?'move':'attach'):'hide',[...rect,id]);
     if(visible)entry.attached=true;entry.geometry=key;
    }catch{entry.geometry=null}
   }
  }finally{syncing=false}
 }
 const timer=setInterval(()=>sync().catch(()=>{}),150);
 // Chromium raises its input surface on reactivation, above native children.
 function restoreOrder(){
  for(const entry of entries.values())if(entry.attached)entry.geometry=null;
 }
 win.on('focus',restoreOrder);
 win.webContents.on('focus',restoreOrder);
 timer.unref();
 async function open(id,theme){
  if(!Object.hasOwn(tools,id)||!['light','dark'].includes(theme))throw Error('Invalid native tool');
  if(process.platform!=='win32')return {status:'windows-only'};
  if(entries.has(id)||opening.has(id)){await sync();return {status:'running'}}
  opening.add(id);
  const source=path.resolve(__dirname,'../..',...tools[id]);
  const executable=id==='attribute-maker'?source:process.env.DM_COUPLER_PYTHON||path.join(process.env.LOCALAPPDATA||'','DaftarMarkazi','phase5-python','Scripts','pythonw.exe');
  const folder=path.join(profileRoot,id),ready=path.join(folder,'host-'+randomUUID()+'.txt');
  try{
   await fs.access(source);await fs.access(executable);await fs.access(helper);
   await fs.mkdir(folder,{recursive:true});
   const env={...process.env,DM_NATIVE_HWND_FILE:ready};
   env[id==='attribute-maker'?'DM_ATT_PROFILE':'DM_COUPLER_PROFILE']=folder;
   const args=id==='attribute-maker'?['--office-theme',theme]:[source,'--office-theme',theme];
   const child=spawn(executable,args,{cwd:path.dirname(source),env,shell:false,windowsHide:false,stdio:'ignore'});
   const entry={child,ready,geometry:null,attached:false};
   entries.set(id,entry);
   child.once('error',()=>{if(entries.get(id)===entry)entries.delete(id)});
   child.once('exit',()=>{if(entries.get(id)===entry)entries.delete(id)});
   for(let i=0;i<200&&entries.get(id)===entry;i++){
    if(entry.hwnd){
     await sync();
     if(entry.attached||entry.geometry==='hidden')return {status:'opened'};
    }else try{
     const value=(await fs.readFile(ready,'utf8')).trim().match(/^(\d+)\|(\d+)$/);
     if(value){entry.hwnd=value[1];entry.pid=value[2];await fs.unlink(ready).catch(()=>{});}
    }catch{}
    await new Promise(resolve=>setTimeout(resolve,100));
   }
   if(entry.hwnd&&entry.attached)return {status:'opened'};
   if(entries.get(id)===entry&&entry.hwnd)await command(entry,'close').catch(()=>{});
   return {status:'failed'};
  }catch(error){return {status:error.code==='ENOENT'?'missing':'failed'}}
  finally{opening.delete(id)}
 }
 async function closeAll(){
  if(opening.size)return false;
  for(const entry of entries.values())if(entry.hwnd)await command(entry,'close').catch(()=>{});
  for(let i=0;i<40&&entries.size;i++)await new Promise(resolve=>setTimeout(resolve,100));
  return entries.size===0;
 }
 function dispose(){
  disposed=true;clearInterval(timer);
  win.off('focus',restoreOrder);
  win.webContents.off('focus',restoreOrder);
 }
 return {open,sync,closeAll,dispose};
}
module.exports={createNativeCadTools};
