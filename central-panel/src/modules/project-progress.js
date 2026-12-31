import {progressHistory,progressDial} from './progress-visuals.js';
import '../styles/project-progress.css';
import {projectReports} from './project-reports.js';
const fmt=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:3});
const num=v=>v==null?'—':fmt.format(v);
const percent=(a,b)=>b>0?a/b*100:null;
const pct=v=>v==null?'—':new Intl.NumberFormat('fa-IR',{maximumFractionDigits:1}).format(v)+'٪';
let selectedProject='';
export function projectProgress({node,button,go,report}){
 const box=node('section','project-progress'),bar=node('div','pp-bar'),body=node('div','pp-body');
 const select=node('select'),reload=button('به‌روزرسانی','',load);
 select.setAttribute('aria-label','انتخاب پروژه');
 bar.append(node('h2','','پیشرفت پروژه‌ها'),select,reload,button('قراردادها','',()=>go('contracts')));
 body.setAttribute('aria-live','polite');
 box.append(bar,body);
 let data;
 function gauge(v){
  const g=node('progress');g.max=100;g.value=Math.min(100,Math.max(0,v));
  g.setAttribute('aria-hidden','true');
  if(v>100||v<0)g.classList.add('excess');
  return g;
 }
 function contract(c){
  const details=node('details'),head=node('summary'),label=node('span','',c.label);
  if(c.location)label.append(node('small','muted',c.location));
  const rate=percent(c.gross,c.amount);
  head.append(label,node('span','muted',num(c.count)+' صورت‌وضعیت'),node('b','','مالی '+pct(rate)));
  details.append(head,node('p','muted','ناخالص تأییدشده '+num(c.gross)+' از '+num(c.amount)+' ریال'));
  if(!c.rows.length){details.append(node('p','','ردیف مقداری ثبت نشده است.'));return details}
  const wrap=node('div','pp-table'),table=node('table'),tr=table.createTHead().insertRow();
  wrap.tabIndex=0;
  for(const text of ['شرح ردیف','واحد','قرارداد با الحاقیه','مترهٔ پیوست','کارکرد دوره‌های تأییدشده','پیشرفت فیزیکی'])tr.append(node('th','',text));
  const rows=table.createTBody();
  for(const r of c.rows){
   const line=rows.insertRow(),v=percent(r.done,r.planned);
   for(const text of [r.label||'—',r.unit||'—',num(r.planned),num(r.takeoff),num(r.done)])line.insertCell().textContent=text;
   const cell=line.insertCell();cell.append(pct(v));if(v!=null)cell.append(gauge(v));
  }
  wrap.append(table);details.append(wrap,node('small','muted','مترهٔ پیوست فقط مقادیر منتقل‌شده به دوره‌های تأییدشده است. خط تیره یعنی مرجع یا مبنای محاسبه موجود نیست.'));
  return details;
 }
 function countUp(target,value,format){
  if(!Number.isFinite(value)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const start=performance.now(),final=target.textContent;
  target.setAttribute('aria-label',final);
  function tick(now){
   if(!target.isConnected||target.closest('[hidden]')){target.textContent=final;return}
   const t=Math.min(1,Math.max(0,(now-start)/850));
   if(t===1){target.textContent=final;return}
   const current=value*(1-(1-t)**3);
   target.textContent=format===num?num(Math.round(current)):format(current);
   requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
 }
 function draw(){
  const details=new Map();
  const p=data.projects.find(x=>x.id===select.value);
  body.replaceChildren();
  if(data.unlinked)body.append(node('p','pp-alert',num(data.unlinked)+' قرارداد بدون پیوند معتبر پروژه در گزارش نیامده است.'));
  function reports(){
   projectReports({p,data,node,button,num,pct,percent,gauge,body,save:async(project,values)=>{
    const report=await window.centralPanel.saveProjectWeights(project.id,project.version,values);
    if(data.projects.includes(project)){data=report;draw()}
   }});
  }
  if(!p||!p.contracts.length){
   body.append(node('p','muted',p?'برای این پروژه قرارداد امضاشده یا تأییدشده‌ای ثبت نشده است.':'برای شروع، در بخش قراردادها پروژه بسازید و قرارداد را به آن پیوند دهید.'));
   if(p)reports();
   return;
  }
  const bad=p.contracts.filter(c=>c.invalid),good=p.contracts.filter(c=>!c.invalid);
  const total=k=>good.reduce((sum,c)=>sum+c[k],0);
  const gross=total('gross'),amount=total('amount');
  if(bad.length)body.append(node('p','pp-alert','جمع پروژه به دلیل مغایرت داده نمایش داده نشد. بررسی کنید‌ '+bad.map(c=>c.label).join('، ')));
  else if(!Number.isSafeInteger(amount)||!Number.isSafeInteger(gross))body.append(node('p','pp-alert','مبالغ پروژه خارج از محدودهٔ محاسبهٔ دقیق ریالی هستند.'));
  else{
   const cards=node('div','pp-cards'),rate=percent(gross,amount);
   const basis=p.mode==='manual'?'وزن نسبی دستی':'وزن بر پایهٔ مبلغ ردیف‌ها';
   for(const [name,value,note] of [
    ['پیشرفت مالی',pct(rate),rate==null?'مبلغ مبنا مثبت نیست':'ناخالص تأییدشده نسبت به مبلغ پیمان'],
    ['کارکرد تأییدشده · ریال',num(gross),num(total('count'))+' صورت‌وضعیت تأییدشده'],
    ['مبلغ پیمان · ریال',num(amount),num(good.length)+' قرارداد با احتساب الحاقیه‌ها'],
    ['پیشرفت فیزیکی وزنی',pct(p.physical),p.physical==null?'نیازمند بررسی مقدار و وزن فعالیت‌ها':basis]
   ]){
    const card=node('div','pp-card');
    card.append(node('span','muted',name),node('strong','',value),node('small','muted',note));
    if(!cards.children.length&&rate!=null)card.append(progressDial(rate));
    if(cards.children.length===3&&p.physical!=null)card.append(progressDial(p.physical));
    const index=cards.children.length;
    countUp(card.querySelector('strong'),[rate,gross,amount,p.physical][index],index===0||index===3?pct:num);
    cards.append(card);
   }
   body.append(cards);
   const overview=node('div','project-snapshot');
   const stock=data.stockUnavailable||!Array.isArray(p.stock)?null:p.stock;
   const groups=[
    ['قراردادها',good.length,p.contracts.length,'معتبر'],
    ['پیمانکاران',p.parties.filter(g=>!g.invalid&&g.count>0).length,p.parties.length,'دارای کارکرد تأییدشده'],
    ['فعالیت‌ها',good.reduce((n,c)=>n+c.rows.filter(r=>r.planned>0&&r.done>=r.planned).length,0),good.reduce((n,c)=>n+c.rows.filter(r=>r.planned>0).length,0),'ردیف تکمیل‌شده با مبنای مثبت'],
    ['انبار',stock?.filter(r=>r.onSite<0).length,stock?.length,'ردیف دارای کسری پای کار']
   ];
   const table=node('table'),header=table.createTHead().insertRow(),rows=table.createTBody();
   for(const label of ['بخش','شاخص','تعداد','سهم از کل'])header.append(node('th','',label));
   for(const [name,count,size,label] of groups){
    const row=rows.insertRow();
    row.insertCell().textContent=name;row.insertCell().textContent=label;
    const value=node('strong','',size?num(count)+' از '+num(size):'—');
    row.insertCell().append(value);
    const cell=row.insertCell();
    if(size){
     const share=percent(count,size);
     cell.append(node('span','',pct(share)),gauge(share));
     countUp(cell.firstChild,share,pct);
    }else cell.textContent='—';
   }
   overview.append(table);body.append(overview);
   if(good.length){
    const bars=node('div','sys-bars');
    bars.append(node('strong','','کارکرد تأییدشده نسبت به مبلغ هر قرارداد'));
    for(const c of good){
     const rate=percent(c.gross,c.amount);
     const row=button('','',()=>{const target=details.get(c);if(target){target.open=true;target.scrollIntoView({block:'nearest'});target.querySelector('summary')?.focus()}});
     const track=node('i'),fill=node('b');
     fill.style.width=Math.min(100,Math.max(0,rate??0))+'%';track.append(fill);
     row.title=num(c.gross)+' از '+num(c.amount)+' ریال';
     row.append(node('span','',c.label),track,node('strong','',pct(rate)));bars.append(row);
    }
    body.append(bars);
   }
   if(p.trend?.length)body.append(progressHistory({trend:p.trend,node,pct,num}));
  }
  if(p.mode==='stale')body.append(node('p','pp-alert','فهرست فعالیت‌ها تغییر کرده است. وزن‌های پروژه را دوباره تعیین کنید.'));
  if(p.contracts.some(c=>!c.invalid&&!c.rows.some(r=>r.planned>0)))body.append(node('p','pp-alert','برای محاسبهٔ فیزیکی کل پروژه، هر قرارداد باید ردیف با مقدار مثبت داشته باشد.'));
  reports();
  if(good.length){
   body.append(node('p','muted','هر قرارداد را برای مشاهدهٔ پیشرفت ردیف‌ها باز کنید. مبنای گزارش، صورت‌وضعیت‌های تأییدشدهٔ دفتر آزمایشی است.'));
   for(const c of good){const detail=contract(c);details.set(c,detail);body.append(detail)}
  }
 }
 async function load(){
  reload.disabled=true;select.hidden=true;
  body.textContent='در حال خواندن دفتر قراردادها…';
  try{
   data=await window.centralPanel.projectProgress();
   select.replaceChildren();
   for(const p of data.projects)select.add(new Option(p.name,p.id));
   if(data.projects.some(p=>p.id===selectedProject))select.value=selectedProject;
   select.hidden=!select.length;draw();
   if(box.isConnected){
    const invalid=data.projects.reduce((n,p)=>n+p.contracts.filter(c=>c.invalid).length,0);
    report?.('contracts','ready',[data.unlinked?num(data.unlinked)+' قرارداد بدون پیوند':'',invalid?num(invalid)+' قرارداد دارای مغایرت':''].filter(Boolean).join(' · '));
   }
  }catch{if(box.isConnected)report?.('contracts','failed','خطا در خواندن گزارش قراردادها');body.textContent='خواندن گزارش انجام نشد. دفتر قراردادها را بررسی و دوباره تلاش کنید.'}
  finally{reload.disabled=false}
 }
 select.onchange=()=>{selectedProject=select.value;draw()};
 if(window.centralPanel?.projectProgress)load();
 else{select.hidden=reload.hidden=true;body.textContent='گزارش پروژه‌ها در نسخهٔ دسکتاپ در دسترس است.'}
 return box;
}
