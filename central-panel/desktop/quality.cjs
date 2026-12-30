'use strict';
const {randomUUID}=require('node:crypto');
const projectModel=require('../shared/contract-projects.cjs').createProjectModel();
function check(ok,message='دسترسی به این عملیات مجاز نیست'){
 if(!ok)throw Error(message);
}
function text(s,max=500,optional=false){
 check(typeof s==='string'&&s.trim().length<=max&&(optional||s.trim()),'متن الزامی خالی است یا طول متن بیش از حد مجاز است.');
 return s.trim();
}
function day(d){
 check(typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d,'تاریخ معتبر وارد کنید.');
 return d;
}
function locations(catalog,ids){
 const out=[],indexed=new Map(catalog.nodes.map(n=>[n.id,n]));
 for(const node of catalog.nodes){
  const chain=[];
  for(let n=node;n;n=indexed.get(n.parent))chain.unshift(n);
  if(ids.has(chain[0].id)&&chain.every(n=>!n.archived))
   out.push({project:chain[0].id,id:node.id,name:chain.slice(1).map(n=>n.name).join(' / ')||'کل پروژه'});
 }
 return out;
}
function quality({state,actor,ids,users,catalog},p){
 const manager=['admin','planner'].includes(actor.role);
 const records=state.inspections??=[];
 const allowed=r=>ids.has(r.project)&&(actor.role!=='member'||r.assignee===actor.id);
 if(p.action==='list')return {records:records.filter(allowed),locations:manager&&!p.skipLocations?locations(catalog,ids):[]};
 const now=new Date().toISOString();
 const event={at:now,by:actor.name,byId:actor.id,action:p.action};
 const stamp={updated:now,by:actor.name,byId:actor.id};
 const assignee=(project,id)=>{
  const user=users.find(u=>u.id===id&&u.active&&u.role!=='viewer'&&(u.role==='admin'||u.projects.includes(project)));
  check(user,'مسئول فعال و مجاز پروژه را انتخاب کنید.');
  return user;
 };
 if(p.action==='create'){
  check(manager&&ids.has(p.project));
  const ref=projectModel.reference(catalog,p.project,text(p.location,36));
  const title=text(p.title,140),date=day(p.date);
  check(Array.isArray(p.items)&&p.items.length>0&&p.items.length<=100,'یک تا صد بند بازرسی وارد کنید.');
  const items=p.items.map(i=>{
   check(['pass','fail','na'].includes(i.result),'نتیجهٔ هر بند را انتخاب کنید.');
   return {criterion:text(i.criterion),result:i.result,note:text(i.note||'',1000,i.result==='pass')};
  });
  check(items.some(i=>i.result!=='na'),'حداقل یک بند باید بازرسی شود.');
  const failed=items.filter(i=>i.result==='fail');
  const r={id:randomUUID(),number:'QC-'+String(records.length+1).padStart(5,'0'),project:p.project,
   location:ref.locationId,site:ref.site||'کل پروژه',area:text(p.area||'',160,true),reference:text(p.reference||'',160,true),
   title,date,items,status:failed.length?'open':'passed',version:1,events:[event]};
  if(p.template){
   const tpl=require('./quality-templates.cjs').library().find(x=>x.id===p.template);
   check(tpl&&tpl.items.every((s,i)=>items[i]?.criterion===s),'معیارهای قالب باید به همان ترتیب حفظ شوند.');
   r.template=tpl.id;r.templateName=tpl.name;
  }
  if(p.drawing){
   const doc=state.siteDocuments?.find(x=>x.project===r.project&&x.id===p.drawing&&['shop','asbuilt'].includes(x.kind)&&x.status==='approved');
   check(doc,'ویرایش نقشه تأییدشده و جاری نیست.');
   r.drawing=doc.id;r.reference=doc.number+' · Rev '+doc.rev;
  }
  if(failed.length){
   const person=assignee(p.project,p.assignee);
   const ncr=text(p.ncr||'',80,true);
   check(!ncr||!records.some(x=>x.project===p.project&&x.ncr&&x.ncr.normalize('NFKC').toLowerCase()===ncr.normalize('NFKC').toLowerCase()),'شماره NCR در این پروژه تکراری است.');
   check(day(p.due)>=date,'موعد اصلاح پیش از تاریخ بازرسی است.');
   Object.assign(r,{ncr,assignee:person.id,assignedName:person.name,due:p.due,taskId:randomUUID()});
   Object.assign(event,{assignedName:person.name,due:r.due});
   state.tasks.push({id:r.taskId,inspection:r.id,project:r.project,title:r.number+' · '+title,
    note:failed.map(i=>i.criterion+' — '+i.note).join('\n').slice(0,1500),assignee:r.assignee,assignedName:person.name,due:r.due,
    priority:'normal',remind:1,status:'open',version:1,...stamp});
  }
  records.push(r);return r.id;
 }
 const r=records.find(x=>x.id===p.id&&allowed(x));
 check(r&&r.version===p.version,'سابقه تغییر کرده یا در دسترس نیست. فهرست را تازه کنید.');
 const task=state.tasks.find(t=>t.inspection===r.id&&t.id===r.taskId);
 check(task&&['open','review'].includes(r.status),'این بازرسی بسته است.');
 event.note=text(p.note,1500);
 if(p.action==='correct'){
  check(r.status==='open'&&(manager||actor.role==='member'&&actor.id===r.assignee));
  r.status='review';task.status='doing';
 }else if(p.action==='approve'){
  check(manager&&r.status==='review');
  r.status='closed';task.status='done';
 }else if(p.action==='return'||p.action==='assign'){
  check(manager&&r.status===(p.action==='return'?'review':'open'));
  const person=assignee(r.project,p.assignee);
  check(day(p.due)>=r.date,'موعد اصلاح پیش از تاریخ بازرسی است.');
  const assignment={assignedName:person.name,assignee:person.id,due:p.due};
  for(const target of [r,task,event])Object.assign(target,assignment);
  r.status='open';task.status='open';
 }else throw Error('عملیات نامعتبر است.');
 r.events.push(event);r.version++;
 Object.assign(task,stamp,{version:task.version+1});
 state.read=state.read.filter(a=>a.id!==task.id);
 return r.id;
}
module.exports={quality,check,text,day};
