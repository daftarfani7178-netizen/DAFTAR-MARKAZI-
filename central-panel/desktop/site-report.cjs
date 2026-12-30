'use strict';
const {kinds}=require('./site-documents.cjs');
const {check}=require('./quality.cjs');
const actions={create:'ثبت',edit:'اصلاح پیش‌نویس',attach:'پیوست',submit:'ارسال برای تأیید',withdraw:'پس‌گرفتن',approve:'تأیید',reject:'رد',close:'بستن',revoke:'لغو مجوز',cancel:'ابطال',superseded:'جایگزینی',assign:'ارجاع',return:'برگشت',correct:'اصلاح'};
const labels={pending:'منتظر تأیید',approved:'تأییدشده',draft:'پیش‌نویس',closed:'بسته',revoked:'لغو مجوز',expired:'منقضی',scheduled:'در انتظار شروع',active:'در بازهٔ اعتبار',superseded:'جایگزین‌شده',cancelled:'باطل',open:'در انتظار اصلاح',review:'در انتظار بازبینی',passed:'بدون نقص'};
const date=x=>new Date(x.length===10?x+'T12:00:00':x).toLocaleDateString('fa-IR');
function build(team,p,fontFamily){
 const qc=p.scope==='inspection';
 const state=team.handle('list');
 const records=team.handle('quality',{action:'list'}).records;
 const docs=qc?[]:team.handle('documents',{action:'list'});
 const r=(qc?records:docs).find(x=>x.id===p.id);
 check(r&&r.version===p.version,'پرونده در دسترس نیست یا تغییر کرده است.');
 const title=(qc?'بازرسی':kinds[r.kind])+' · '+r.number+' · '+r.title;
 const subtitle=state.projects.find(x=>x.id===r.project).name+' · '+r.site+' · '+labels[r.display||r.status];
 const rows=[['موضوع','شرح','مرجع','نتیجه / توضیح']];
 if(qc){
  rows.push(['بازرسی',r.area,r.reference,date(r.date)],['قالب',r.templateName,'NCR',r.ncr]);
  if(r.due)rows.push(['مسئول اصلاح',r.assignedName,'مهلت',date(r.due)]);
  rows.push(['ردیف','معیار','نتیجه','مشاهده']);
  r.items.forEach((i,n)=>rows.push([n+1,i.criterion,({pass:'مطابق',fail:'دارای نقص',na:'نامرتبط'})[i.result],i.note]));
 }else{
  const ref=id=>{const d=docs.find(x=>x.id===id);return d?d.number+' · Rev '+d.rev:''};
  if(r.rev)rows.push(['ویرایش',r.rev,'نسخهٔ قبلی',ref(r.previous)],['شاپ مرجع',ref(r.source)]);
  if(r.inspection)rows.push(['بازرسی مرتبط',records.find(x=>x.id===r.inspection)?.number]);
  if(r.start)rows.push(['شروع اعتبار',date(r.start),'پایان اعتبار',date(r.until)],['عملیات انجام‌شده',r.completed]);
  rows.push([r.start?'عملیات درخواستی':'شرح',r.description]);
  if(r.start)rows.push(['یادآوری','ثبت داخلی دفتر جایگزین مجوز و امضای مجاز کارگاه نیست.']);
 }
 const history=[['تاریخ و ساعت','اقدام','نام ثبت‌کننده','توضیح و ارجاع']];
 for(const e of r.events)history.push([new Date(e.at).toLocaleString('fa-IR'),actions[e.action]||e.action,e.by,[e.note,e.reviewers?.join('، '),e.assignedName,e.due&&date(e.due)].filter(Boolean).join(' · ')]);
 const files=[['نام مستند','شرح','ثبت‌کننده','شناسهٔ محتوای SHA-256'],...(r.files||[]).map(f=>[f.name,f.note,f.by,f.hash])];
 return require('../shared/exact-xlsx.cjs').buildExactXlsx([['پرونده',rows],['گردش',history],['مستندات',files]].map(([name,lines])=>({
  name,title,subtitle,report:true,fitReport:true,rows:lines.map(row=>Array.from({length:4},(_,i)=>row[i]??''))
 })),{fontFamily});
}
async function save(win,team,p){
 const {dialog}=require('electron');
 const bytes=build(team,p,await require('./office-font.cjs').currentFamily());
 const result=await dialog.showSaveDialog(win,{defaultPath:'quality-record.xlsx',filters:[{name:'Excel',extensions:['xlsx']}]});
 if(result.canceled)return false;
 check(require('node:path').extname(result.filePath).toLowerCase()==='.xlsx','پسوند xlsx لازم است.');
 await require('./atomic-output.cjs').writeAtomic(result.filePath,bytes);return true;
}
module.exports={build,save};
