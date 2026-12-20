function installOrderTransfer(store,model){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
 const same=(a,b)=>a?.projectId===b?.projectId&&a?.locationId===b?.locationId;
 const round=n=>Math.round(n*1000)/1000;
 function report(){
  const db=store.get(),groups=new Map();
  const key=(ref,item)=>JSON.stringify([ref.projectId,ref.locationId,item.code,model.unit(item.unit)]);
  for(const o of db.orders)for(const item of o.items||[]){
   if(!item.dmSource||!o.dmProjectRef)continue;
   const k=key(o.dmProjectRef,item),r=groups.get(k)||{label:[o.destination,item.code,item.name].join(' / '),unit:item.unit,plan:0,actual:0};
   r.plan+=item.dmSource.theoretical??item.dmSource.value;groups.set(k,r);
  }
  for(const u of db.usages)if(u.dmProjectRef){
   const r=groups.get(key(u.dmProjectRef,u));if(r)r.actual+=U.parseNum(u.qty);
  }
  return [...groups.values()];
 }
 return function open(){
  if(document.querySelector('dialog[open]'))return;
  document.getElementById('dm-order-transfer')?.remove();
  const d=el('dialog');d.id='dm-order-transfer';d.className='dm-contract-files';
  const head=el('header'),close=el('button','بازگشت');head.className='dm-cf-header';close.onclick=()=>d.close();
  head.append(el('h2','درخواست مستقیم از متره'),close);d.append(head);
  const controls=el('div');controls.className='dm-warehouse-import-fields';d.append(controls);
  function select(label,id){
   const l=el('label'),s=el('select');l.className='field';s.className='select';s.id=id;s.style.maxWidth='100%';l.append(el('span',label),s);controls.append(l);return s;
  }
  const kind=select('مبدأ','dm-order-kind'),source=select('مقدار ثبت‌شده','dm-order-source'),material=select('کالا و واحد','dm-order-material');
  for(const [v,t] of [['total','متره کل'],['concrete','بتن و سطوح'],['exact-rebar','میلگرد دقیق']])kind.add(new Option(t,v));
  const status=el('p'),save=el('button','ثبت سفارش بدون افزایش موجودی');save.className='btn btn-primary';save.id='dm-order-save';
  d.append(status,save,el('h3','مصرف واقعی در برابر مقدار نظری سفارش‌های متصل'));
  const table=el('table');table.className='tbl';const tr=table.insertRow();
  for(const h of ['محل و کالا','واحد','نظری','مصرف ثبت‌شده','مصرف منهای نظری'])tr.append(el('th',h));
  for(const r of report()){const line=table.insertRow();for(const x of [r.label,r.unit,round(r.plan),round(r.actual),round(r.actual-r.plan)])line.insertCell().textContent=x}
  d.append(table,el('p','مقایسه بر اساس کد کالا، واحد و محل یکسان است. مصرف‌های بدون شناسه محل لحاظ نشده‌اند.'));
  let rows=[],seq=0;
  source.onchange=()=>{
   material.replaceChildren(new Option('انتخاب کنید',''));save.disabled=true;
   if(!source.value)return;
   const row=rows[Number(source.value)];
   for(const m of store.get().materials)if(m.active!==false&&m.code&&m.unit&&model.unit(m.unit)===model.unit(row.unit))material.add(new Option([m.code,m.name,m.spec,m.unit].filter(Boolean).join(' · '),m.id));
   status.textContent=material.options.length===1?'کالای هم‌واحد در بانک مصالح پیدا نشد':'مقدار بدون تبدیل واحد ثبت می‌شود.';
  };
  material.onchange=()=>{save.disabled=!material.value};
  kind.onchange=async()=>{
   const id=++seq;source.replaceChildren(new Option('انتخاب کنید',''));source.onchange();status.textContent='';
   try{
    const result=await window.api.orderSources(kind.value);if(seq!==id)return;rows=result;
    for(const [i,r] of rows.entries())source.add(new Option([r.project,r.location,r.description,r.label,round(r.value)+' '+r.unit,'v'+r.revision].filter(Boolean).join(' · '),String(i)));
    if(!rows.length)status.textContent='مقدار ثبت‌شده دارای محل معتبر یافت نشد';
   }catch(e){status.textContent=e.message}
  };
  save.onclick=async()=>{
   const row=rows[Number(source.value)],mid=material.value;
   if(!source.value||!row||!mid)return;
   save.disabled=kind.disabled=source.disabled=material.disabled=true;
   try{
    const fresh=await window.api.orderSources(kind.value);
    if(!d.open)return;
    if(!fresh.some(x=>JSON.stringify(x)===JSON.stringify(row)))throw Error('مرجع تغییر کرده است. دوباره انتخاب کنید');
    if(!window.dmWarehouseSaved())throw Error('ذخیره قبلی کامل نشده است');
    const db=store.get(),m=db.materials.find(x=>x.id===mid&&x.active!==false);
    if(!m||model.unit(m.unit)!==model.unit(row.unit)||!(round(row.value)>0))throw Error('کالا، مقدار یا واحد نامعتبر است');
    const old=db.orders.find(o=>o.items?.some(i=>i.dmSource?.recordId===row.recordId&&i.dmSource.key===row.key));
    if(old){
     const prev=old.items[0];
     if(old.items.length!==1||prev.dmSource?.revision>=row.revision)throw Error('برای این مقدار قبلاً سفارش ثبت شده است');
     if(!same(old.dmProjectRef,row.dmProjectRef))throw Error("محل سفارش تغییر کرده است");
     if(prev.materialId!==mid||prev.unit!==m.unit||prev.code!==m.code)throw Error('برای اصلاح نسخه همان کالای قبلی را انتخاب کنید');
     if(db.arrivals.some(a=>a.orderId===old.id))throw Error('سفارش رسید دارد و جایگزینی مجاز نیست');
     if(!confirm('سفارش '+old.no+' از '+prev.qty+' به '+round(row.value)+' '+m.unit+' تغییر کند؟'))return;
     const next={...old,items:[{...prev,qty:round(row.value),dmSource:row}],dmHistory:[...(old.dmHistory||[]),prev.dmSource],updatedAt:new Date().toISOString()};
     const i=db.orders.indexOf(old);db.orders[i]=next;
     try{if(!store.save(true))throw Error('ذخیره ناموفق')}catch(e){db.orders[i]=old;throw e}
     d.close();App.render();UI.toast('نسخه سفارش به‌روز شد','ok');return;
    }
    const destination=[row.project,row.location].filter(Boolean).join(' / ');
    if(!confirm([destination,m.code,m.name,round(row.value),m.unit,'ثبت سفارش؟'].join(' · ')))return;
    const now=new Date().toISOString();
    const item={code:m.code,name:m.name,spec:m.spec||'',qty:round(row.value),unit:m.unit,materialId:m.id,dest:destination,category:m.category||'',dmSource:row};
    const order={id:crypto.randomUUID(),no:store.nextOrderNo(),date:U.jStr(U.todayJ()),destination,dmProjectRef:row.dmProjectRef,requester:'',unitName:'',status:'ثبت‌شده',items:[item],createdAt:now,updatedAt:now};
    db.orders.push(order);
    try{if(!store.save(true))throw Error('ذخیره سفارش ناموفق بود')}catch(e){db.orders.pop();throw e}
    d.close();App.render();UI.toast('سفارش ثبت شد','ok');
   }catch(e){status.textContent=e.message}finally{save.disabled=kind.disabled=source.disabled=material.disabled=false}
  };
  document.body.append(d);d.onclose=()=>d.remove();d.showModal();kind.onchange();
 };
}
module.exports={installOrderTransfer};
