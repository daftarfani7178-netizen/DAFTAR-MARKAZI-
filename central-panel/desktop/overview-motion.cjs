'use strict';
// Animate only visible dashboard text, never the underlying records.
function installOverview(id){
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const seen=new WeakMap();
 function count(value,replay){
  if(reduced()||!value.getClientRects().length)return;
  const node=value.firstChild;
  if(node?.nodeType!==3)return;
  const original=seen.get(node)?.original??node.data;
  const raw=original.trim();
  if(!/^[۰-۹0-9,٬]+$/.test(raw))return;
  const total=Number(raw.replace(/[,٬]/g,'').replace(/[۰-۹]/g,c=>c.charCodeAt(0)-1776));
  if(!Number.isSafeInteger(total)||!total||(!replay&&seen.has(node)))return;
  const token={original};seen.set(node,token);
  const format=new Intl.NumberFormat('fa-IR');
  const start=performance.now();
  // Only the first numeric text node changes; the suffix and exact formatting survive.
  function step(now){
   if(seen.get(node)!==token)return;
   const t=Math.min(1,Math.max(0,(now-start)/1550));
   node.data=t===1||!node.isConnected?original:original.replace(raw,format.format(Math.round(total*(1-(1-t)**3))));
   if(t<1&&node.isConnected)requestAnimationFrame(step);
  }
  step(start);
 }
 function draw(replay=false){
  document.querySelectorAll('.tight tr[data-goto] td').forEach(td=>{if(!td.title)td.title=td.textContent.trim()});
  const filters=id==='warehouse'&&document.querySelector('[data-act="arrival-manual"]')?.closest('.filters');
  if(filters&&!filters.previousElementSibling?.matches('.dm-receipts')){
   const receipts=window.Store.getColl('arrivals'),materials=window.Store.getColl('materials');
   const orders=new Set(window.Store.getColl('orders').map(o=>o.id));
   const linked=receipts.filter(r=>r.orderId&&orders.has(r.orderId)).length;
   const cards=document.createElement('section');cards.className='grid g-4 dm-receipts';
   cards.setAttribute('aria-label','خلاصه ورودی متریال');
   const fa=n=>n.toLocaleString('fa-IR');
   const active=materials.filter(m=>m.active!==false).length;
   const rows=receipts.reduce((n,r)=>n+(r.items?.length||0),0);
   for(const [label,n,hint,tone] of [
    ['اقلام تعریف‌شده',materials.length,fa(active)+' قلم فعال',''],
    ['رسیدهای ثبت‌شده',receipts.length,fa(rows)+' ردیف ورود',''],
    ['رسید مرتبط با سفارش',linked,'دارای شناسه سفارش موجود','ok'],
    ['بدون ارتباط با سفارش',receipts.length-linked,'مستقل یا مرجع ناموجود','warn']
   ]){
    const card=document.createElement('div');card.className='kpi '+tone;
    for(const [name,value] of [['lbl',label],['val',fa(n)],['hint',hint]]){
     const node=document.createElement('div');node.className=name;node.textContent=value;card.append(node)
    }
    cards.append(card)
   }
   filters.before(cards);
  }
  const grid=document.querySelector('.grid.g-4:has(> .kpi .val)');
  if(!grid)return;
  if(id==='warehouse'&&!filters&&!grid.nextElementSibling?.matches('.dm-stock-summary')){
   const rows=window.Store.balanceRows({}).filter(r=>r.ordered||r.arrived||r.consumed);
   const box=document.createElement('section');box.className='dm-stock-summary';
   const heading=document.createElement('strong');
   heading.textContent='وضعیت تأمین اقلام سفارش‌دار';
   box.append(heading);
   const ordered=rows.filter(r=>r.ordered>0);
   for(const [label,tone] of [['تکمیل','success'],['در جریان','warning'],['در انتظار','info']]){
    const n=ordered.filter(r=>r.status===label).length;
    const item=document.createElement('div'),track=document.createElement('div'),bar=document.createElement('i');
    item.textContent=label+' · ';const value=document.createElement('b');value.textContent=n.toLocaleString('fa-IR');item.append(value);
    bar.style.width=(ordered.length?n*100/ordered.length:0)+'%';
    bar.style.background='var(--dm-'+tone+')';track.append(bar);item.append(track);box.append(item);
   }
   const docs=document.createElement('small');
   docs.textContent='سند سفارش · '+window.Store.getColl('orders').length.toLocaleString('fa-IR')+'    |    سند ورود · '+window.Store.getColl('arrivals').length.toLocaleString('fa-IR');
   box.append(docs);
   const note=document.createElement('small');
   note.textContent=(ordered.length?'مبنای نمودار '+ordered.length.toLocaleString('fa-IR')+' قلم سفارش‌دار':'قلم سفارش‌داری ثبت نشده')+' · ابلاغ به مراجع بالادستی هنوز ثبت نمی‌شود';
   box.append(note);grid.after(box);
  }
  grid.nextElementSibling?.querySelectorAll('.dm-stock-summary b').forEach(v=>count(v,replay));
  grid.querySelectorAll('.kpi .val').forEach(v=>count(v,replay));
 }
 let scheduled=false;
 new MutationObserver(events=>{
  if(scheduled||!events.some(e=>[...e.addedNodes].some(n=>n.nodeType===1&&(n.matches('.kpi,.grid.g-4,[data-act=arrival-manual]')||n.querySelector('.kpi,[data-act=arrival-manual]')))))return;
  scheduled=true;requestAnimationFrame(()=>{scheduled=false;draw()});
 }).observe(document.body,{subtree:true,childList:true});
 document.addEventListener('dm-panel-entry',()=>draw(true));
 requestAnimationFrame(()=>draw());
}
module.exports=id=>'('+installOverview.toString()+')('+JSON.stringify(id)+')';
