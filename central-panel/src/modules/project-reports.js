export function projectReports({p,data,node,button,num,pct,percent,gauge,body,save}){
 const tabs=node('div','pp-switch'),panel=node('div','pp-report');
 const valid=p.contracts.filter(c=>!c.invalid);
 const entries=valid.flatMap(c=>c.rows.filter(r=>r.weightKey).map(r=>({c,r})));
 const metric=(name,v)=>{
  const el=node('div','pp-measure');
  el.append(node('span','',name),node('b','',pct(v)));
  if(v!=null)el.append(gauge(v));
  return el;
 };
 function table(labels){
  const wrap=node('div','pp-table'),el=node('table'),tr=el.createTHead().insertRow();
  wrap.tabIndex=0;
  for(const label of labels)tr.append(node('th','',label));
  const rows=el.createTBody();
  wrap.append(el);panel.append(wrap);
  return (...cells)=>{
   const line=rows.insertRow();
   for(const cell of cells)line.insertCell().append(cell);
  };
 }
 function comparison(){
  const chart=node('div','pp-comparison');
  for(const g of p.parties){
   const card=node('article','pp-party');
   card.append(node('b','',g.name),node('small','muted',num(g.size)+' قرارداد · '+num(g.count)+' صورت‌وضعیت تأییدشده'));
   if(g.invalid)card.append(node('p','pp-alert','مغایرت در دادهٔ قرارداد'));
   else{
    card.append(metric('فیزیکی وزنی',g.physical),metric('مالی',percent(g.gross,g.amount)),
     node('small','muted','کارکرد '+num(g.gross)+' از '+num(g.amount)+' ریال'));
   }
   chart.append(card);
  }
  panel.append(chart);
  if(!p.parties.length)panel.append(node('p','muted','پیمانکار دارای قرارداد در این پروژه ثبت نشده است.'));
  else panel.append(node('small','muted','وزن‌ها در محدودهٔ هر پیمانکار محاسبه می‌شوند. مبنا کارکرد دوره‌های تأییدشده است. عملکرد زمانی و پرداخت نقدی در این نمودار نیست.'));
 }
 function trend(){
  if(!p.trend)return panel.append(node('p','pp-alert','برای نمایش روند، تاریخ صورت‌وضعیت‌ها و مغایرت قراردادها را بررسی کنید.'));
  if(!p.trend.length)return panel.append(node('p','muted','هنوز صورت‌وضعیتی تأیید نشده است.'));
  panel.append(node('p','muted','ماه‌های دارای صورت‌وضعیت تأییدشده به ترتیب تاریخ سند، با مبلغ، مقادیر و وزن‌های فعلی پروژه محاسبه شده‌اند.'));
  const add=table(['ماه','کارکرد تجمعی · ریال','فیزیکی وزنی','مالی']);
  for(const m of p.trend)add(m.month.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]),num(m.gross),metric('',m.physical),metric('',m.financial));
  panel.querySelector('.pp-table').classList.add('pp-trend');
 }
 function inventory(){
  if(data.stockUnavailable||!p.stock)return panel.append(node('p','pp-alert','اطلاعات انبار قابل خواندن نیست.'));
  if(data.unlinkedStock)panel.append(node('p','pp-alert',num(data.unlinkedStock)+' سند انبار در کل دفتر، پیوند معتبر پروژه ندارد و در جمع‌ها نیامده است.'));
  if(p.skipped)panel.append(node('p','pp-alert',num(p.skipped)+' ردیف ناقص انبار در گزارش نیامده است.'));
  if(!p.stock.length)return panel.append(node('p','muted','سند مصالح مرتبط با این پروژه موجود نیست.'));
  panel.append(node('small','muted','پای کار برابر رسید منهای مصرف است. ماندهٔ سفارش منفی، ورود بیش از سفارش را نشان می‌دهد.'));
  const filter=node('input');filter.placeholder='جست‌وجوی نام، مشخصات یا کد کالا';
  filter.setAttribute('aria-label',filter.placeholder);panel.append(filter);
  const info=node('p','muted');panel.append(info);
  function draw(){
   panel.querySelector('.pp-table')?.remove();
   const norm=s=>s.toLowerCase().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)%16)).replace(/ك/g,'ک').replace(/ي/g,'ی');
   const rows=p.stock.filter(r=>norm([r.name,r.spec,r.code].join(' ')).includes(norm(filter.value.trim())));
   info.textContent=num(rows.length)+' ردیف · '+num(rows.filter(r=>r.onSite<0).length)+' کسری پای کار';
   const line=table(['کالا و کد','واحد','سفارش','رسید','مصرف','پای کار','ماندهٔ سفارش','تأمین']);
   const value=v=>node('span',v<0?'pp-alert':'',num(v));
   for(const r of rows)line([r.name,r.spec,r.code].filter(Boolean).join(' · '),r.unit,num(r.ordered),num(r.arrived),num(r.consumed),value(r.onSite),value(r.remaining),metric(r.status,percent(r.arrived,r.ordered)));
  }
  filter.oninput=draw;draw();
 }
 function weights(){
  if(!entries.length||valid.length!==p.contracts.length)return panel.append(node('p','pp-alert','ابتدا ردیف‌های دارای مقدار مثبت و مغایرت قرارداد را بررسی کنید.'));
  panel.append(node('p','muted','وزن نسبی هر ردیف را وارد کنید. سهم هر ردیف از تقسیم وزن آن بر جمع وزن‌ها محاسبه می‌شود. صفر یعنی حذف از محاسبه. پیشرفت هر ردیف در جمع وزنی بین صفر و صد درصد است.'));
  const add=table(['قرارداد','فعالیت','مقدار مبنا','پیشرفت','وزن نسبی','سهم']);
  const controls=entries.map(({c,r})=>{
   const field=node('input'),share=node('span');
   field.inputMode='decimal';field.setAttribute('aria-label','وزن '+c.label+' '+r.label);
   field.value=r.weight??'';field.oninput=preview;
   add(c.label,r.label||'—',num(r.planned)+' '+(r.unit||''),pct(percent(r.done,r.planned)),field,share);
   return {field,share,r};
  });
  const info=node('p'),actions=node('div','pp-bar');
  const submit=button('ذخیرهٔ وزن‌ها','',()=>commit(preview()));
  const reset=button('استفاده از مبلغ ردیف‌ها','',()=>commit(null));
  actions.append(submit,reset);panel.append(info,actions);
  function preview(){
   let total=0,earned=0;
   const values=controls.map(({field,r})=>{
    const s=field.value.trim().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)%16)).replace(/٫/g,'.');
    const n=/^\d+(\.\d+)?$/.test(s)?Number(s):NaN;
    field.setAttribute('aria-invalid',String(!Number.isFinite(n)));
    total+=n;earned+=n*Math.min(1,Math.max(0,r.done/r.planned));
    return [r.weightKey,n];
   });
   submit.disabled=!(total>0&&total<=Number.MAX_SAFE_INTEGER);
   controls.forEach(({share},i)=>share.textContent=submit.disabled?'—':pct(percent(values[i][1],total)));
   info.textContent=submit.disabled?'وزن‌های نامنفی با مجموع مثبت وارد کنید.':'جمع وزن‌ها '+num(total)+' · پیش‌نمایش پیشرفت '+pct(percent(earned,total));
   return values;
  }
  async function commit(values){
   if(values!==null&&submit.disabled)return;
   submit.disabled=reset.disabled=true;
   try{await save(p,values)}
   catch{preview();reset.disabled=false;info.textContent='ذخیره انجام نشد. گزارش را به‌روز و وزن‌ها را بررسی کنید.'}
  }
  preview();
 }
 let current;
 function open(label,render){
  const tab=button(label,'',()=>{
   if(current===tab)return;
   current?.setAttribute('aria-pressed','false');tab.setAttribute('aria-pressed','true');current=tab;
   panel.replaceChildren();render();
  });
  tab.setAttribute('aria-pressed','false');tabs.append(tab);
 }
 open('عملکرد پیمانکاران',comparison);open('گزارش مصالح',inventory);open('تنظیم وزن‌ها',weights);open('روند ماهانه',trend);
 body.append(tabs,panel);
 tabs.children[p.contracts.length?0:1].click();
}
