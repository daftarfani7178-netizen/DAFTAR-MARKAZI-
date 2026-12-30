'use strict';
const {randomUUID}=require('node:crypto');
const {reference}=require('../shared/contract-projects.cjs').createProjectModel();
const {check,text,day}=require('./quality.cjs');
const kinds={shop:'شاپ',asbuilt:'ازبیلت',permit:'پرمیت',approval:'تأییدیهٔ بازرسی'};
const key=s=>s.normalize('NFKC').toLowerCase().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)%16)).replace(/\s+/g,' ');
const drawing=r=>['shop','asbuilt'].includes(r.kind);
function status(r,today){
 if(r.status==='approved'&&r.kind==='permit')return today>r.until?'expired':today<r.start?'scheduled':'active';
 return r.status;
}
function localDay(){const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
function documents(ctx,p){
 const {state,actor,ids,users,catalog}=ctx;
 check(actor.role!=='member');
 const list=state.siteDocuments??=[];
 const today=localDay();
 if(p.action==='list')return list.filter(x=>ids.has(x.project)).map(x=>({...x,display:status(x,today)}));
 check(['admin','planner'].includes(actor.role));
 const event={at:new Date().toISOString(),by:actor.name,byId:actor.id,action:p.action};
 const create=p.action==='create';
 const r=create?{id:randomUUID(),owner:actor.id,version:0,events:[],files:[]}:list.find(x=>x.id===p.id&&ids.has(x.project));
 check(r&&r.version===(create?0:p.version),'نسخهٔ پرونده تغییر کرده یا در دسترس نیست.');
 const family=x=>x.project===r.project&&x.kind===r.kind&&key(x.number)===key(r.number);
 function validateLinks(){
  if(r.inspection){
   const qc=state.inspections?.find(x=>x.id===r.inspection&&x.project===r.project);
   check(qc&&['closed','passed'].includes(qc.status),'ابتدا نواقص بازرسی پیوست را تعیین تکلیف کنید.');
   if(qc.drawing)check(list.some(x=>x.id===qc.drawing&&x.status==='approved'),'نقشهٔ بازرسی جایگزین شده است. بازرسی را با نسخهٔ جاری بررسی کنید.');
  }
  if(r.kind==='approval')check(state.inspections.find(x=>x.id===r.inspection)?.location===r.location,'محل بازرسی با تأییدیه تطابق ندارد.');
  if(r.source)check(list.some(x=>x.id===r.source&&x.project===r.project&&x.kind==='shop'&&x.status==='approved'),'نسخهٔ شاپ مرجع دیگر جاری نیست.');
  if(r.kind==='permit')check(today<=r.until,'مهلت پرمیت به پایان رسیده است.');
 }
 const edit=p.action==='edit';
 if(create||edit){
  if(edit){
   check(r.owner===actor.id&&r.status==='draft'&&r.kind===p.kind&&r.number===p.number&&r.project===p.project&&(!drawing(r)||p.rev===r.rev));
   delete r.source;delete r.inspection;delete r.reviewers;
  }
  check(ids.has(p.project)&&Object.hasOwn(kinds,p.kind));
  const loc=reference(catalog,p.project,text(p.location,36));
  Object.assign(r,{kind:p.kind,project:p.project,location:loc.locationId,site:loc.site||'کل پروژه',title:text(p.title,160),
   number:text(p.number,80),description:text(p.description,2500),status:'draft'});
  const siblings=list.filter(x=>x.id!==r.id&&family(x));
  if(drawing(r)){
   r.rev=text(p.rev,40);
   check(!siblings.some(x=>key(x.rev)===key(r.rev)),'شمارهٔ ویرایش تکراری است.');
   check(!siblings.some(x=>['draft','pending'].includes(x.status)),'ابتدا تکلیف ویرایش باز این نقشه را مشخص کنید.');
   r.previous=siblings.find(x=>x.status==='approved')?.id||null;
   if(r.kind==='asbuilt'&&p.source)r.source=text(p.source,36);
  }else{
   check(!siblings.length,'شمارهٔ سند در پروژه تکراری است.');
   if(r.kind==='permit'){
    r.start=day(p.start);r.until=day(p.until);r.completed=text(p.completed,2000);
    check(r.start<=r.until,'بازهٔ اعتبار پرمیت نادرست است.');
   }
  }
  if(p.inspection||r.kind==='approval')r.inspection=text(p.inspection,36);
  validateLinks();
  const {events,files,...snapshot}=r;
  event.snapshot=snapshot;
  event.note=[r.title,r.completed,r.description].filter(Boolean).join(' · ');
  if(create)list.push(r);
 }else{
  event.note=text(p.note,1500);
  if(p.action==='submit'){
   check(r.status==='draft'&&actor.id===r.owner);
   validateLinks();
   if(drawing(r))check(r.files.some(x=>['dwg','pdf'].includes(x.ext)),'فایل نقشهٔ DWG یا PDF را پیوست کنید.');
   check(Array.isArray(p.reviewers)&&p.reviewers.length&&new Set(p.reviewers).size===p.reviewers.length,'تأییدکننده را انتخاب کنید.');
   r.reviewers=p.reviewers.map(id=>{
    const u=users.find(x=>x.id===id&&x.active&&x.id!==r.owner&&(x.role==='admin'||x.role==='planner'&&x.projects.includes(r.project)));
    check(u,'تأییدکننده باید شخص دیگری با دسترسی به پروژه باشد.');
    return {id:u.id,name:u.name,approved:false};
   });
   event.reviewers=r.reviewers.map(u=>u.name);event.files=r.files.map(f=>f.id);
   r.status='pending';
  }else if(['approve','reject'].includes(p.action)){
   const user=r.reviewers?.find(x=>x.id===actor.id&&!x.approved);
   check(r.status==='pending'&&user&&actor.id!==r.owner);
   if(p.action==='reject')r.status='draft';
   else{
    validateLinks();user.approved=true;
    if(r.reviewers.every(x=>x.approved)){
     if(r.previous){
      const old=list.find(x=>x.id===r.previous&&family(x)&&x.status==='approved');
      check(old,'مرجع ویرایش قبلی تغییر کرده است.');
      old.status='superseded';old.version++;
      old.events.push({...event,action:'superseded',note:'ویرایش '+r.rev});
     }
     r.status='approved';
    }
   }
  }else if(p.action==='withdraw'){
   check((actor.id===r.owner||actor.role==='admin')&&r.status==='pending');r.status='draft';
  }else if(p.action==='cancel'){
   check((actor.id===r.owner||actor.role==='admin')&&r.status==='draft');r.status='cancelled';
  }else if(p.action==='close'||p.action==='revoke'){
   check(r.kind==='permit'&&r.status==='approved'&&(actor.role==='admin'||r.reviewers.some(u=>u.id===actor.id)));
   r.status=p.action==='close'?'closed':'revoked';
  }else throw Error('اقدام نامعتبر است.');
 }
 r.events.push(event);r.version++;return r.id;
}
module.exports={documents,kinds,status,localDay};
