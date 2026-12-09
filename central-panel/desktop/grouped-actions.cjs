'use strict';
function bindFlyout(wrap,trigger,menu){
 let timer,clicked=false;
 const buttons=()=>[...menu.querySelectorAll('button:not(:disabled)')];
 function place(){
  if(trigger.getClientRects().length===0){hide();return}
  const margin=8,r=trigger.getBoundingClientRect();
  const above=Math.max(0,r.top-margin),below=Math.max(0,innerHeight-r.bottom-margin);
  menu.style.maxHeight='';const height=menu.offsetHeight,up=height>below&&above>below;
  menu.style.maxHeight=(up?above:below)+'px';
  const width=menu.offsetWidth;
  menu.style.left=Math.max(margin,Math.min(innerWidth-width-margin,r.right-width))+'px';
  menu.style.top=(up?r.top-menu.offsetHeight:r.bottom)+'px';
 }
 function show(){document.dispatchEvent(new CustomEvent('dm-flyout-open',{detail:wrap}));clearTimeout(timer);menu.hidden=false;trigger.setAttribute('aria-expanded','true');place()}
 function hide(){clearTimeout(timer);clicked=false;menu.hidden=true;trigger.setAttribute('aria-expanded','false')}
 document.addEventListener('dm-flyout-open',e=>{if(e.detail!==wrap)hide()});
 wrap.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')show()});
 wrap.addEventListener('pointerleave',()=>{clearTimeout(timer);timer=setTimeout(hide,220)});
 menu.addEventListener('pointerenter',()=>clearTimeout(timer));
 trigger.addEventListener('click',()=>{if(clicked&&!menu.hidden)hide();else{show();clicked=!menu.hidden}});
 wrap.addEventListener('keydown',event=>{
  const key=event.key;
  if(key==='Escape'&&!menu.hidden){event.preventDefault();event.stopPropagation();hide();trigger.focus();return}
  if(!['ArrowDown','ArrowUp','Home','End'].includes(key))return;
  if(menu.hidden&&(!key.startsWith('Arrow')||event.target!==trigger))return;
  event.preventDefault();show();
  const items=buttons(),i=items.indexOf(document.activeElement);
  const next=key==='Home'?0:key==='End'?items.length-1:key==='ArrowDown'?(i+1)%items.length:(i<0?items.length-1:(i+items.length-1)%items.length);
  items[next]?.focus({preventScroll:true});
  const focused=items[next];if(focused){const r=focused.getBoundingClientRect(),m=menu.getBoundingClientRect();if(r.top<m.top)menu.scrollTop-=m.top-r.top;else if(r.bottom>m.bottom)menu.scrollTop+=r.bottom-m.bottom;}
 });
 wrap.addEventListener('focusout',event=>{if(!wrap.contains(event.relatedTarget))hide()});
 document.addEventListener('pointerdown',event=>{if(!wrap.contains(event.target))hide()});
 window.addEventListener('resize',()=>{if(!menu.hidden)place()});
 document.addEventListener('scroll',event=>{if(!menu.hidden&&!menu.contains(event.target))place()},true);
 window.addEventListener('blur',hide);
 menu.addEventListener('click',event=>{if(event.target.closest('button'))queueMicrotask(hide)},true);
}
function installGroupedActions(id,bind){
 const sets={
  rebar:[['خروجی',[['dm-rebar-xlsx','Excel'],['btnPrint','پیش‌نمایش / چاپ PDF']]]],
  concrete:[['خروجی',[['btnXlsx','Excel'],['btnPrint','پیش‌نمایش / چاپ PDF']]],['مدیریت فایل',[['btnSave','ذخیره'],['btnOpen','باز کردن']]]],
  'checklists-permit':[['خروجی',[['exportBtn','Excel'],['printBtn','چاپ / PDF']]],['قالب‌ها',[['presetBtn','قالب‌های آماده'],['tplBtn','بارگذاری فرمت']]]],
  'checklists-asbuilt-shop':[['خروجی',[['btnExport','Excel'],['btnPrint','چاپ / PDF']]],['پشتیبان و بازیابی',[['btnBackup','پشتیبان‌گیری'],['btnRestore','بازیابی']]]]
 };
 if(!sets[id])return;
 const style=document.createElement('style');style.textContent='@media screen{.dm-action-group{display:inline-flex;position:relative}.dm-action-trigger{background:var(--dm-surface);color:var(--dm-text);border:1px solid var(--dm-control-border);border-radius:6px;padding:7px 11px;min-height:36px;font:inherit;display:flex;align-items:center;gap:6px;cursor:pointer}.dm-action-trigger:focus-visible{outline:2px solid var(--dm-accent)}.dm-action-menu{position:fixed;z-index:2147480000;min-width:190px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto;background:var(--dm-surface);color:var(--dm-text);border:1px solid var(--dm-control-border);border-radius:8px;padding:5px;box-shadow:var(--dm-shadow)}.dm-action-menu:not([hidden]){display:grid;gap:4px}.dm-action-menu[hidden]{display:none!important}.dm-action-menu button{width:100%!important;min-height:34px;display:flex!important;align-items:center;justify-content:flex-start!important;gap:7px;text-align:start;white-space:normal!important}.dm-action-menu svg,.dm-action-trigger svg{width:17px;height:17px;flex:none}}@media print{.dm-action-group{display:none!important}}';document.head.append(style);
 for(const [label,items] of sets[id]){
  const existing=items.map(([key,text])=>[document.getElementById(key),text]).filter(([b])=>b);if(existing.length<2)continue;
  const wrap=document.createElement('div'),trigger=document.createElement('button'),menu=document.createElement('div');wrap.className='dm-action-group no-print';trigger.type='button';trigger.className='dm-action-trigger';trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-label',label);menu.className='dm-action-menu';menu.hidden=true;
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.7');svg.setAttribute('aria-hidden','true');path.setAttribute('d',label==='خروجی'?'M12 3v13 M7 8l5-5 5 5 M4 13v8h16v-8':'M3 6h7l2 2h9v12H3z');svg.append(path);trigger.append(svg,document.createTextNode(label+' ▾'));
  existing[0][0].before(wrap);wrap.append(trigger,menu);
  for(const [b,text] of existing){b.title=text;b.setAttribute('aria-label',text);if(!b.textContent.trim()){const t=document.createElement('span');t.textContent=text;b.append(t)}menu.append(b)}
  bind(wrap,trigger,menu);
 }
}
const groupedActionsScript=id=>'('+installGroupedActions.toString()+')('+JSON.stringify(id)+','+bindFlyout.toString()+');';
module.exports={groupedActionsScript,bindFlyout};
