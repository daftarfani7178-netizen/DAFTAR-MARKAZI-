import '../styles/project-progress.css';
const fmt=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:3});
const num=v=>v==null?'—':fmt.format(v);
const percent=(a,b)=>b>0?a/b*100:null;
const pct=v=>v==null?'—':new Intl.NumberFormat('fa-IR',{maximumFractionDigits:1}).format(v)+'٪';
let selectedProject='';
export function projectProgress({node,button,go}){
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
 function draw(){
  const p=data.projects.find(x=>x.id===select.value);
  body.replaceChildren();
  if(data.unlinked)body.append(node('p','pp-alert',num(data.unlinked)+' قرارداد بدون پیوند معتبر پروژه در گزارش نیامده است.'));
  if(!p||!p.contracts.length){
   body.append(node('p','muted',p?'برای این پروژه قرارداد امضاشده یا تأییدشده‌ای ثبت نشده است.':'برای شروع، در بخش قراردادها پروژه بسازید و قرارداد را به آن پیوند دهید.'));
   return;
  }
  const bad=p.contracts.filter(c=>c.invalid),good=p.contracts.filter(c=>!c.invalid);
  const total=k=>good.reduce((sum,c)=>sum+c[k],0);
  const gross=total('gross'),amount=total('amount');
  if(bad.length)body.append(node('p','pp-alert','جمع پروژه به دلیل مغایرت داده نمایش داده نشد. بررسی کنید‌ '+bad.map(c=>c.label).join('، ')));
  else if(!Number.isSafeInteger(amount)||!Number.isSafeInteger(gross))body.append(node('p','pp-alert','مبالغ پروژه خارج از محدودهٔ محاسبهٔ دقیق ریالی هستند.'));
  else{
   const cards=node('div','pp-cards'),rate=percent(gross,amount);
   const items=good.flatMap(c=>c.rows).filter(r=>r.planned>0);
   const done=items.filter(r=>r.done>=r.planned).length;
   for(const [name,value,note] of [
    ['پیشرفت مالی',pct(rate),rate==null?'مبلغ مبنا مثبت نیست':'ناخالص تأییدشده نسبت به مبلغ پیمان'],
    ['کارکرد تأییدشده · ریال',num(gross),num(total('count'))+' صورت‌وضعیت تأییدشده'],
    ['مبلغ پیمان · ریال',num(amount),num(good.length)+' قرارداد با احتساب الحاقیه‌ها'],
    ['پیشرفت فیزیکی',items.length?num(done)+' از '+num(items.length):'—','ردیف‌های رسیده به مقدار قرارداد از ردیف‌های با مقدار مثبت']
   ]){
    const card=node('div','pp-card');
    card.append(node('span','muted',name),node('strong','',value),node('small','muted',note));
    if(!cards.children.length&&rate!=null)card.append(gauge(rate));
    cards.append(card);
   }
   body.append(cards);
  }
  if(good.length){
   body.append(node('p','muted','هر قرارداد را برای مشاهدهٔ پیشرفت ردیف‌ها باز کنید. مبنای گزارش، صورت‌وضعیت‌های تأییدشدهٔ دفتر آزمایشی است.'));
   for(const c of good)body.append(contract(c));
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
  }catch{body.textContent='خواندن گزارش انجام نشد. دفتر قراردادها را بررسی و دوباره تلاش کنید.'}
  finally{reload.disabled=false}
 }
 select.onchange=()=>{selectedProject=select.value;draw()};
 if(window.centralPanel?.projectProgress)load();
 else{select.hidden=reload.hidden=true;body.textContent='گزارش پروژه‌ها در نسخهٔ دسکتاپ در دسترس است.'}
 return box;
}
