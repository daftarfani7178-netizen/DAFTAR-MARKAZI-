'use strict';
const path=require('node:path');
const stages={open:'باز',doing:'در حال انجام',done:'تکمیل‌شده',cancelled:'لغوشده'};
const columns=['پروژه','بخش','عنوان','شرح','مسئول / پیمانکار','تاریخ','وضعیت','مقدار','واحد','مبلغ پایه (ریال)','کارکرد (ریال)','فیزیکی ٪','مالی ٪','سفارش','رسید','مصرف','پای کار','مانده سفارش'];
const norm=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)%16)).replace(/ك/g,'ک').replace(/[يى]/g,'ی').replace(/[\s‌]+/g,' ').trim();
const date=v=>v?.jy?[v.jy,v.jm,v.jd].join('/'):typeof v==='string'?v:'';
const percent=(n,d)=>d>0?Math.round(10000*n/d)/100:'';
const value=n=>n==null?'':Math.round(n*100)/100;
const calendar=new Intl.DateTimeFormat('fa-IR',{dateStyle:'short',timeZone:'UTC'});
const jalali=d=>calendar.format(new Date(d));
async function report(team,filter={},mode='full'){
 const state=team.handle('list'),projects=team.handle('reports');
 const page=mode==='page',offset=Math.max(0,Number.isSafeInteger(filter.offset)?filter.offset:0);
 let total=0;
 const rows=[],types=new Set(),terms=norm(filter.query).split(' '),names=new Map(state.projects.map(p=>[p.id,p.name]));
 const selected=filter.columns??columns.map((_,i)=>i);
 if(!Array.isArray(selected)||!selected.length||selected.length>columns.length||!selected.every(i=>Number.isInteger(i)&&i>=0&&i<columns.length))throw Error('ستون نامعتبر');
 function add(id,type,...cells){
  types.add(type);
  if(filter.project&&filter.project!==id||filter.type&&filter.type!==type)return;
  if(page&&!terms[0]&&(total<offset||rows.length>=100)){total++;return}
  const all=[names.get(id)||'عمومی',type,...cells];
  if(terms[0]){
   const s=norm(all.join(' '));
   if(!terms.every(t=>s.includes(t)))return;
  }
  const position=total++;
  if(page&&(position<offset||rows.length>=100))return;
  if(mode==='export'&&position>=100000)return;
  rows.push(selected.map(i=>all[i]??''));
 }
 for(const p of projects.projects){
  const sum=k=>p.contracts.reduce((v,c)=>v+c[k],0);
  const valid=!p.contracts.some(c=>c.invalid)&&Number.isSafeInteger(sum('amount'))&&Number.isSafeInteger(sum('gross'));
  add(p.id,'پروژه',p.name,'','','',valid?'':'مغایرت','', '',valid?sum('amount'):'',valid?sum('gross'):'',value(p.physical),valid?percent(sum('gross'),sum('amount')):'');
  for(const c of p.contracts){
   add(p.id,'قرارداد',c.label,c.location,c.party,'',c.invalid?'مغایرت':'',c.count,'صورت‌وضعیت',c.amount,c.gross,'',percent(c.gross,c.amount));
   for(const r of c.rows||[])add(p.id,'فعالیت',r.label,c.label,c.party,'','',r.done,r.unit,r.cost,'',percent(r.done,r.planned));
  }
  for(const a of p.parties)add(p.id,'پیمانکار',a.name,'',a.name,'',a.invalid?'مغایرت':'',a.size,'قرارداد',a.invalid?'':a.amount,a.invalid?'':a.gross,value(a.physical),a.invalid?'':percent(a.gross,a.amount));
  for(const m of p.trend||[])add(p.id,'روند ماهانه',m.month,'','',m.month,'','','','',m.gross,value(m.physical),value(m.financial));
  for(const r of p.stock||[])add(p.id,'مصالح',r.name,[r.code,r.spec].join(' '),'','',r.status,'',r.unit,'','','','',r.ordered,r.arrived,r.consumed,r.onSite,r.remaining);
 }
 const docs=team.handle('documents',{action:'list'});
 const kinds=require('./site-documents.cjs').kinds;
 const labels={pending:'در انتظار تأیید',approved:'تأییدشده',draft:'پیش‌نویس',closed:'بسته',revoked:'لغوشده',expired:'منقضی',scheduled:'در انتظار شروع',active:'معتبر',superseded:'جایگزین‌شده',cancelled:'باطل'};
 const files=(r,title)=>{for(const f of r.files||[])add(r.project,'مستند کارگاهی',f.name,[title,f.note].join(' · '),f.by,jalali(f.at),f.ext)};
 for(const d of docs){
  const title=[d.number,d.rev&&'Rev '+d.rev,d.title].filter(Boolean).join(' · ');
  add(d.project,kinds[d.kind],title,[d.site,d.completed,d.description].filter(Boolean).join(' · '),d.events[0].by,d.start?jalali(d.start)+' تا '+jalali(d.until):jalali(d.events[0].at),labels[d.display]);
  for(const e of d.events.filter(e=>['approve','reject'].includes(e.action)))add(d.project,'تصمیم تأییدکننده',title,e.note,e.by,jalali(e.at),e.action==='approve'?'تأیید':'رد');
  files(d,title);
 }
 const qc=team.handle('quality',{action:'list',skipLocations:true});
 for(const r of qc.records){
  files(r,r.number);
  const status={passed:'بدون نقص',open:'در انتظار اصلاح',review:'در انتظار بازبینی',closed:'بسته'}[r.status];
  const location=[r.site,r.area,r.reference].filter(Boolean).join(' · ');
  add(r.project,'بازرسی',r.number+' · '+r.title,location,r.events[0].by,jalali(r.date),status,r.items.length,'بند');
  for(const i of r.items.filter(i=>i.result==='fail'))add(r.project,r.ncr?'NCR':'نقص اجرایی',
   [r.number,r.ncr,i.criterion].filter(Boolean).join(' · '),[location,i.note].join(' · '),r.assignedName,jalali(r.due),status);
 }
 const userNames=new Map(state.users.map(u=>[u.id,u.name]));
 for(const t of state.tasks)add(t.project,'وظیفه',t.title,t.note,userNames.get(t.assignee)||t.assignedName,jalali(t.due),stages[t.status]);
 const consume=r=>add(r.id,r.type,r.title,r.note,'',date(r.date),r.status,r.qty,r.unit);
 const extra=await team.handle('extra',consume);
 for(const r of extra.rows)consume(r);
 if(mode==='export'&&total>100000)throw Error('خروجی بیش از ۱۰۰ هزار ردیف است. فیلتر را محدود کنید.');
 const warnings=extra.warnings;
 if(projects.stockUnavailable||projects.projects.some(p=>!p.stock))warnings.push('انبار');
 return {columns,header:selected.map(i=>columns[i]),types:[...types],total,rows:page?rows:rows.slice(offset,offset+100),warnings,all:page?undefined:rows};
}
function workbook(result,fontFamily){
 if(!result.total||result.total>100000||result.warnings.length)throw Error('گزارش خالی، ناقص یا بزرگ‌تر از حد مجاز است');
 return require('../shared/exact-xlsx.cjs').buildExactXlsx([{name:'گزارش مدیریت',report:true,centerReport:true,
  title:'گزارش مدیریت پروژه‌ها',subtitle:'دفتر مرکزی · داده‌های ثبت‌شده',rows:[result.header,...result.all],fitReport:true}],{fontFamily});
}
async function exportReport(win,result){
 const {dialog,app}=require('electron');
 const out=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),'project-report.xlsx'),filters:[{name:'Excel',extensions:['xlsx']}]});
 if(out.canceled)return false;
 if(path.extname(out.filePath).toLowerCase()!=='.xlsx')throw Error('پسوند فایل باید xlsx باشد');
 const bytes=workbook(result,await require('./office-font.cjs').currentFamily());
 await require('./atomic-output.cjs').writeAtomic(out.filePath,bytes);return true;
}
module.exports={report,workbook,exportReport};
