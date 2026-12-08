'use strict';
// Keep the verified legacy markup and all event handlers; replace only repeated counting.
function groupItems(list){
 const groups=new Map();
 for(const it of list){if(!groups.has(it.s))groups.set(it.s,[]);groups.get(it.s).push(it)}
 return groups;
}
function installAsbuiltPerformance(groupItems,fastRenderList){
 const originalSidebar=renderSidebar;
 renderSidebar=function(){
  const box=document.getElementById('secList'),list=items(),groups=groupItems(list);
  const expected=['all',...sections().filter(s=>groups.has(s.key)).map(s=>s.key)];
  const buttons=[...box.querySelectorAll('[data-sec]')];
  if(buttons.length!==expected.length||buttons.some((b,i)=>b.dataset.sec!==expected[i])){originalSidebar();return}
  for(const b of buttons){
   const key=b.dataset.sec,c=counts(key==='all'?list:groups.get(key));
   b.classList.toggle('on',ui.sec===key);
   const n=b.querySelector('.sec-n'),bar=b.querySelector('.bar>i');
   const text=key==='all'?String(c.total):c.ok+'/'+(c.total-c.na);
   if(n.textContent!==text)n.textContent=text;
   const width=c.pct+'%';if(bar.style.width!==width)bar.style.width=width;
  }
 };
 renderList=fastRenderList;
 // Cancel a pending search from the previous tab before the legacy tab handler runs.
 document.querySelector('.tabs').addEventListener('click',e=>{if(e.target.closest('[data-tab]'))clearTimeout(qT)},true);
 // Retain debounced saves; commit pending edits if the page closes before the timer.
 window.addEventListener('pagehide',()=>{if(saveT!==null){clearTimeout(saveT);saveT=null;store.set(KEY,JSON.stringify(state))}});
 renderSidebar();
}
function fastRenderList(){
  const list = visible();
  const box = document.getElementById('list');
  if(!list.length){
    box.innerHTML = `<div class="empty">
      <svg viewBox="0 0 24 24"><path d="M9 11h6M9 15h6"/><path d="M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z"/></svg>
      <p>آیتمی با این شرایط پیدا نشد.</p></div>`;
    return;
  }
  const sm = secMap(), groupSizes = new Map();
  for(const item of items())groupSizes.set(item.s,(groupSizes.get(item.s)||0)+1);
  const sts = STATUS[ui.tab];
  let h = '', lastSec = null;

  for(const it of list){
    if(it.s !== lastSec){
      lastSec = it.s;
      const s = sm[it.s];
      const n = groupSizes.get(it.s)||0;
      h += `<div class="group-h"><span>${s.icon||'•'} ${esc(s.title)}</span><span class="cnt">${n} آیتم</span><span class="ln"></span></div>`;
    }
    const meta = sts.find(x=>x.k===it.st) || sts[0];
    const isOpen = !!ui.open[it.id];
    let chips = '';
    if(it.a) chips += `<span class="chip"><b>${ui.tab==='shop'?'مرجع':'ابزار'}</b> ${esc(it.a)}</span>`;
    if(it.b) chips += `<span class="chip ${ui.tab==='asbuilt'?'tol':''}"><b>${ui.tab==='shop'?'روش':'رواداری'}</b> ${esc(it.b)}</span>`;
    if(it.custom) chips += `<span class="chip" style="color:var(--gold);border-color:rgba(201,162,39,.35)">آیتم من</span>`;

    h += `<div class="item ${meta.cls} ${isOpen?'open':''}" data-id="${it.id}">
      <div class="accent"></div>
      <div class="ihead">
        <div class="ititle" data-act="toggle">
          <div class="itop">
            <span class="code">${it.id.toUpperCase()}</span>
            <h3>${esc(it.t)}</h3>
            ${it.note.trim()?`<span class="hasnote">✎ یادداشت</span>`:''}
          </div>
          <div class="idesc">${esc(it.d)}</div>
          ${chips?`<div class="chips">${chips}</div>`:''}
        </div>
        <div class="stwrap">
          ${sts.map(s=>`<button class="st ${it.st===s.k?'on':''}" data-k="${s.k}" title="${s.label}">${s.g}</button>`).join('')}
        </div>
      </div>
      <div class="note">
        <label>یادداشت / شرح برداشت</label>
        <textarea data-act="note" placeholder="مقدار واقعی، شماره نقشه، نام مسئول، تاریخ…">${esc(it.note)}</textarea>
        <div class="note-row">
          <button class="mini" data-act="edit">ویرایش آیتم</button>
          ${it.custom?`<button class="mini del" data-act="del">حذف</button>`:''}
        </div>
      </div>
    </div>`;
  }
  box.innerHTML = h;
}

function asbuiltPerformanceScript(){return '('+installAsbuiltPerformance.toString()+')('+groupItems.toString()+','+fastRenderList.toString()+');'}
module.exports={groupItems,fastRenderList,asbuiltPerformanceScript};
