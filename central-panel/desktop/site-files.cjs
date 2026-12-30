'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const {randomUUID,createHash}=require('node:crypto');
const {signature}=require('./contract-files.cjs');
const {check,text}=require('./quality.cjs');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const types=['jpg','jpeg','png','webp','pdf','dwg'];
function scope({state,actor,ids},p,write){
 check(['inspection','document'].includes(p.scope));
 const qc=p.scope==='inspection';
 const r=(qc?state.inspections:state.siteDocuments)?.find(x=>x.id===p.id&&ids.has(x.project));
 check(r&&(actor.role!=='member'||qc&&r.assignee===actor.id));
 if(write){
  check(r.version===p.version,'محتوای پرونده تغییر کرده است.');
  check(actor.role!=='viewer'&&(qc?(['open','review'].includes(r.status)||actor.role!=='member'&&!(state.siteDocuments||[]).some(x=>x.inspection===r.id&&['pending','approved'].includes(x.status))):r.status==='draft'&&r.owner===actor.id),
   'افزودن فایل فقط در پروندهٔ باز یا پیش‌نویس خودتان ممکن است.');
 }
 return r;
}
async function bytesOf(file,max){
 const st=await fs.lstat(file);
 check(st.isFile()&&st.size>0&&st.size<=max,'فایل خالی، نامعتبر یا بزرگ‌تر از حد مجاز است.');
 const data=await fs.readFile(file);
 check(data.length===st.size,'حجم فایل تغییر کرده است.');
 return data;
}
async function evidenceDir(root,create=false){
 let dir=root;
 for(const segment of ['pilot-data','management','evidence']){
  dir=path.join(dir,segment);
  if(create)await fs.mkdir(dir).catch(e=>{if(e.code!=='EEXIST')throw e});
  const stat=await fs.lstat(dir);
  check(stat.isDirectory()&&!stat.isSymbolicLink(),'مسیر پیوست معتبر نیست.');
 }
 return dir;
}
async function verified(root,meta){
 const dir=await evidenceDir(root);
 check(meta&&/^[a-f0-9-]{36}$/.test(meta.id)&&types.includes(meta.ext));
 const bytes=await bytesOf(path.join(dir,meta.id),128*1024*1024);
 check(bytes.length===meta.size&&digest(bytes)===meta.hash,'فایل ذخیره‌شده با نسخهٔ ثبت‌شده یکسان نیست.');
 return bytes;
}
async function verifyDecision(root,team,p){
 const docs=team.handle('documents',{action:'list'});
 const r=docs.find(d=>d.id===p.id);
 const actor=team.status().user;
 check(r&&r.version===p.version,'نسخهٔ پرونده تغییر کرده یا در دسترس نیست.');
 check(p.action==='submit'?r.owner===actor.id&&r.status==='draft':
  r.status==='pending'&&r.reviewers.some(x=>x.id===actor.id&&!x.approved));
 const sources=[r];
 if(r.inspection)sources.push(team.handle('quality',{action:'list'}).records.find(i=>i.id===r.inspection));
 if(r.source)sources.push(docs.find(x=>x.id===r.source));
 for(const record of sources){
  check(record,'پروندهٔ مرجع در دسترس نیست.');
  for(const file of record.files||[])await verified(root,file);
 }
}
async function siteFile({root,read,save,dialogs},p){
 const initial=read(),actorId=initial.actor.id;
 const add=p.action==='attach',record=scope(initial,p,add);
 function current(){
  const ctx=read();
  check(ctx.actor?.id===actorId,'کاربر فعال تغییر کرده است.');
  const r=scope(ctx,p,add);
  check(r.project===record.project&&r.version===record.version,'پرونده تغییر کرده است.');
  return {ctx,r};
 }
 if(add){
  const note=text(p.note,300);
  const file=await dialogs.pick(types);
  if(!file)return false;
  const name=path.basename(file),ext=path.extname(file).slice(1).toLowerCase();
  check(types.includes(ext)&&!/[<>:"|?*\\/\x00-\x1f]/.test(name),'نوع یا نام فایل مجاز نیست.');
  const bytes=await bytesOf(file,(ext==='dwg'?128:20)*1024*1024);
  check(ext==='dwg'?/^AC10\d{2}/.test(bytes.subarray(0,6).toString()):signature(bytes,ext),'محتوای فایل با پسوند آن سازگار نیست.');
  const id=randomUUID(),hash=digest(bytes);
  current();
  const dir=await evidenceDir(root,true);
  const dest=path.join(dir,id);
  await fs.writeFile(dest,bytes,{flag:'wx'});
  try{
   const {ctx,r}=current();
   r.files??=[];
   check(!r.files.some(f=>f.hash===hash),'فایل قبلاً پیوست شده است.');
   const event={at:new Date().toISOString(),by:ctx.actor.name,byId:ctx.actor.id,note};
   r.files.push({id,hash,name,ext,size:bytes.length,...event});
   r.events.push({...event,action:'attach',file:id});r.version++;
   save(ctx.state);return true;
  }catch(e){await fs.unlink(dest).catch(()=>{});throw e}
 }
 const meta=record.files?.find(f=>f.id===p.file);
 const bytes=await verified(root,meta);
 current();
 if(p.action==='preview'){
  check(['png','jpeg','jpg','webp'].includes(meta.ext));
  return 'data:image/'+(meta.ext==='jpg'?'jpeg':meta.ext)+';base64,'+bytes.toString('base64');
 }
 check(p.action==='export');
 const target=await dialogs.save(meta);
 if(!target)return false;
 current();
 check(path.extname(target).toLowerCase()==='.'+meta.ext,'پسوند فایل اصلی را حفظ کنید.');
 await require('./atomic-output.cjs').writeAtomic(target,bytes);
 return true;
}
function nativeDialogs(win){
 const {dialog}=require('electron');
 return {
  async pick(extensions){
   const r=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'مستند کارگاهی',extensions}]});
   return r.canceled?null:r.filePaths[0];
  },
  async save(m){
   const r=await dialog.showSaveDialog(win,{defaultPath:path.basename(m.name),filters:[{name:'اصل مستند',extensions:[m.ext]}]});
   return r.canceled?null:r.filePath;
  }
 };
}
module.exports={siteFile,nativeDialogs,verifyDecision};
