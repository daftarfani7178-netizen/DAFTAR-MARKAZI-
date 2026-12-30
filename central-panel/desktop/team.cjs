'use strict';
const path=require('node:path');
const {randomUUID,randomBytes,scrypt,timingSafeEqual}=require('node:crypto');
const derive=require('node:util').promisify(scrypt);
const {createGridStorage}=require('./grid-storage.cjs');
const check=(ok,message='دسترسی مجاز نیست')=>{if(!ok)throw Error(message)};
const clean=(v,max,empty=false)=>{
 check(typeof v==='string'&&v.trim().length<=max&&(empty||v.trim()),'متن یا طول فیلد نامعتبر است');
 return v.trim();
};
const loginKey=s=>s.normalize('NFKC').toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک');
function store(root,key,initial,watch){
 const file=createGridStorage(path.join(root,'pilot-data','management'),new Map([[key,16]]));
 watch?.(file);
 return {
  read(){
   const raw=file.handle({op:'get',key});
   if(raw===null)return structuredClone(initial);
   const data=JSON.parse(raw);check(data?.schema===1,'پروندهٔ مدیریت نامعتبر است');return data;
  },
  write(data){file.handle({op:'set',key,value:JSON.stringify(data)})}
 };
}
async function secret(password,salt=randomBytes(16).toString('hex')){
 check(typeof password==='string'&&password.trim().length>=10&&password.length<=256,'رمز باید بین ۱۰ و ۲۵۶ نویسه باشد');
 const hash=await derive(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
 return {salt,hash:hash.toString('hex')};
}
function createTeam({home,root,catalog,progress,dialogs,watchWork,extra=async()=>({rows:[],warnings:[]})}){
 // Authentication is local to the desktop profile and independent of restored project data.
 const accounts=store(home,'office-users-v1',null);
 const work=store(root,'office-tasks-v1',{schema:1,tasks:[],read:[]},watchWork);
 let directory=accounts.read(),actor=directory?null:{id:'local',name:'مدیر محلی',role:'admin',projects:[]};
 if(directory)check(directory.users?.some(u=>u.active&&u.role==='admin'),'پروندهٔ کاربران ناقص است');
 let busy=false,attempts=0,nextLogin=0;
 const admin=()=>actor?.role==='admin';
 const status=()=>({enabled:!!directory,user:actor&&{id:actor.id,name:actor.name,role:actor.role}});
 const projects=()=>catalog().nodes.filter(n=>n.kind==='project'&&!n.archived&&(admin()||actor.projects.includes(n.id))).map(({name,id})=>({name,id}));
 const visible=(task,ids)=>ids.has(task.project)&&(actor.role!=='member'||task.assignee===actor.id);
 function users(ids){
  if(actor.role==='member')return [status().user];
  return (directory?.users||[actor]).filter(u=>admin()||u.active&&(u.id===actor.id||u.role==='admin'||u.projects.some(id=>ids.has(id))))
   .map(({id,name,active=true,role,projects=[],version})=>({id,name,active,role,version,projects:projects.filter(p=>ids.has(p))}));
 }
 async function access(op,p){
  check(!busy,'درخواست قبلی در حال پردازش است');busy=true;
  try{
   if(op==='login'){
    check(!actor&&directory);
    check(Date.now()>=nextLogin,'کمی صبر کنید و دوباره تلاش کنید');
    const name=loginKey(clean(p.name,70)),found=directory.users.find(u=>loginKey(u.name)===name&&u.active);
    const result=await secret(p.password,found?.salt);
    if(!found||!timingSafeEqual(Buffer.from(result.hash,'hex'),Buffer.from(found.hash,'hex'))){
     if(++attempts>=5)nextLogin=Date.now()+30000;
     throw Error('نام کاربری یا رمز صحیح نیست');
    }
    attempts=0;actor=found;return status();
   }
   check(admin()&&((op==='setup'&&!directory)||(op==='user'&&directory)));
   const db=structuredClone(directory||{schema:1,users:[]});
   const old=p.id&&db.users.find(u=>u.id===p.id);
   check(!p.id||old&&old.version===p.version,'اطلاعات کاربر تغییر کرده است');
   const name=clean(p.name,70);
   check(!db.users.some(u=>u.id!==p.id&&loginKey(u.name)===loginKey(name)),'نام کاربری تکراری است');
   const role=directory?p.role:'admin',active=directory?p.active:true;
   check(['admin','planner','member','viewer'].includes(role)&&typeof active==='boolean');
   check(p.id!==actor.id||(role==='admin'&&active),'تغییر سطح دسترسی یا غیرفعال کردن مدیر جاری مجاز نیست');
   const ids=role==='admin'?[]:p.projects;
   const allowed=new Set(projects().map(x=>x.id));
   check(Array.isArray(ids)&&ids.every(id=>allowed.has(id)),'پروژهٔ نامعتبر');
   const credentials=old&&!p.password?{}:await secret(p.password);
   const user={...old,...credentials,id:old?.id||(directory?randomUUID():'local'),name,role,active,projects:[...new Set(ids)],version:(old?.version||0)+1};
   if(old)Object.assign(old,user);else db.users.push(user);
   accounts.write(db);
   actor=db.users.find(u=>u.id===actor.id)||user;directory=db;
   return status();
  }finally{busy=false}
 }
 function handle(op,p={}){
  if(op==='status')return status();
  if(['login','setup','user'].includes(op))return access(op,p);
  check(actor);
  const list=projects(),ids=new Set(list.map(x=>x.id)),state=work.read();
  const tasks=state.tasks.filter(t=>visible(t,ids));
  if(op==='templates'){
   check(['admin','planner'].includes(actor.role));return require('./quality-templates.cjs').library();
  }
  if(op==='documents'){
   check(!busy);
   const result=require('./site-documents.cjs').documents({state,actor,ids,users:users(ids),catalog:catalog()},p);
   if(p.action!=='list')work.write(state);
   return result;
  }
  if(op==='siteFile'){
   const read=()=>{check(!busy);return {state:work.read(),actor,ids:new Set(projects().map(x=>x.id))}};
   return require('./site-files.cjs').siteFile({root,read,save:work.write,dialogs},p);
  }
  if(op==='quality'){
   check(!busy);
   const result=require('./quality.cjs').quality({state,actor,ids,users:users(ids),catalog:catalog()},p);
   if(p.action!=='list')work.write(state);
   return result;
  }
  const taskIds=op==='list'?new Set(tasks.map(t=>t.id)):null;
  if(op==='list')return {...status(),projects:list,tasks,decisions:(state.siteDocuments||[]).filter(r=>ids.has(r.project)&&['admin','planner'].includes(actor.role)&&r.status==='pending'&&r.reviewers.some(u=>u.id===actor.id&&!u.approved)).map(({id,number,title,project})=>({id,number,title,project})),users:users(ids),read:state.read.filter(r=>r.user===actor.id&&taskIds.has(r.id))};
  if(actor.role==='member'&&['reports','extra'].includes(op))throw Error('دسترسی به گزارش مجاز نیست');
  if(op==='reports'){
   const report=progress();
   return {projects:report.projects.filter(x=>ids.has(x.id)),stockUnavailable:report.stockUnavailable};
  }
  if(op==='extra')return extra(ids,admin(),typeof p==='function'?p:null);
  const t=tasks.find(t=>t.id===p.id);
  if(op==='read'){
   check(t&&t.version===p.version&&['due','late','soon','changed','finished','cancelled'].includes(p.reason));
   state.read=state.read.filter(r=>r.user!==actor.id||r.id!==t.id);
   state.read.push({user:actor.id,id:t.id,version:t.version,reason:p.reason});
  }else{
   check(!busy&&op==='task'&&actor.role!=='viewer');
   check(!p.id||t&&t.version===p.version,'وظیفه تغییر کرده است. فهرست را تازه کنید');
   check(!t?.inspection,'وظیفهٔ اصلاحی را از کنترل کیفیت پیگیری کنید.');
   check(['open','doing','done','cancelled'].includes(p.status));
   const update={status:p.status,version:(t?.version||0)+1,byId:actor.id,by:actor.name,updated:new Date().toISOString()};
   if(actor.role==='member'){
    check(t&&t.status!=='cancelled'&&p.status!=='cancelled');
   }else{
    check(ids.has(p.project));
    const u=users(ids).find(u=>u.id===p.assignee);
    check(u?.active&&u.role!=='viewer'&&(u.role==='admin'||u.projects.includes(p.project)),'مسئول مجاز برای پروژه انتخاب کنید');
    check(/^\d{4}-\d\d-\d\d$/.test(p.due)&&Number.isFinite(Date.parse(p.due))&&new Date(p.due).toISOString().slice(0,10)===p.due,'سررسید نامعتبر است');
    check(Number.isInteger(p.remind)&&p.remind>=0&&p.remind<=365&&['normal','high'].includes(p.priority));
    Object.assign(update,{project:p.project,title:clean(p.title,160),note:clean(p.note||'',1500,true),due:p.due,priority:p.priority,remind:p.remind,assignee:u.id,assignedName:u.name});
   }
   if(t)Object.assign(t,update);else state.tasks.push({id:randomUUID(),...update});
   state.read=state.read.filter(r=>r.id!==t?.id);
  }
  work.write(state);return true;
 }
 return {handle,admin,status};
}
module.exports={createTeam};
