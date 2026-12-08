'use strict';
function installGroupedActions(id){
 const sets={
  rebar:[['خروجی',[['dm-rebar-xlsx','Excel'],['btnPrint','پیش‌نمایش / چاپ PDF'],['btnCsv','CSV (پیشرفته)']]]],
  concrete:[['خروجی',[['btnXlsx','Excel'],['btnPrint','پیش‌نمایش / چاپ PDF']]],['مدیریت فایل',[['btnSave','ذخیره'],['btnOpen','باز کردن']]]],
  'checklists-permit':[['خروجی',[['exportBtn','Excel'],['printBtn','چاپ / PDF']]],['قالب‌ها',[['presetBtn','قالب‌های آماده'],['tplBtn','بارگذاری فرمت']]]],
  'checklists-asbuilt-shop':[['خروجی',[['btnExport','Excel'],['btnPrint','چاپ / PDF']]],['پشتیبان و بازیابی',[['btnBackup','پشتیبان‌گیری'],['btnRestore','بازیابی']]]]
 };
 if(!sets[id])return;
 const style=document.createElement('style');style.textContent='@media screen{.dm-action-group{display:inline-flex;position:relative}.dm-action-trigger{background:var(--dm-surface);color:var(--dm-text);border:1px solid var(--dm-control-border);border-radius:6px;padding:7px 11px;min-height:36px;font:inherit;display:flex;align-items:center;gap:6px;cursor:pointer}.dm-action-trigger:focus-visible{outline:2px solid var(--dm-accent)}.dm-action-menu{position:fixed;z-index:2147480000;min-width:190px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto;background:var(--dm-surface);color:var(--dm-text);border:1px solid var(--dm-control-border);border-radius:8px;padding:5px;box-shadow:var(--dm-shadow)}.dm-action-menu:not([hidden]){display:grid;gap:4px}.dm-action-menu[hidden]{display:none!important}.dm-action-menu button{width:100%!important;min-height:34px;display:flex!important;align-items:center;justify-content:flex-start!important;gap:7px;text-align:start;white-space:normal!important}.dm-action-menu svg,.dm-action-trigger svg{width:17px;height:17px;flex:none}}@media print{.dm-action-group{display:none!important}}';document.head.append(style);
 for(const [label,items] of sets[id]){
  const existing=items.map(([key,text])=>[document.getElementById(key),text]).filter(([b])=>b);if(existing.length<2)continue;
  const wrap=document.createElement('div'),trigger=document.createElement('button'),menu=document.createElement('div');wrap.className='dm-action-group no-print';trigger.type='button';trigger.className='dm-action-trigger';trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-label',label);menu.className='dm-action-menu';menu.hidden=true;let timer;
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.7');svg.setAttribute('aria-hidden','true');path.setAttribute('d',label==='خروجی'?'M12 3v13 M7 8l5-5 5 5 M4 13v8h16v-8':'M3 6h7l2 2h9v12H3z');svg.append(path);trigger.append(svg,document.createTextNode(label+' ▾'));
  function place(){const r=trigger.getBoundingClientRect();const width=menu.offsetWidth,height=menu.offsetHeight;menu.style.left=Math.max(8,Math.min(innerWidth-width-8,r.right-width))+'px';menu.style.top=Math.max(8,Math.min(innerHeight-height-8,r.bottom))+'px'}
  const hide=()=>{clearTimeout(timer);menu.hidden=true;trigger.setAttribute('aria-expanded','false')},show=()=>{clearTimeout(timer);menu.hidden=false;trigger.setAttribute('aria-expanded','true');place()};
  existing[0][0].before(wrap);wrap.append(trigger,menu);
  for(const [b,text] of existing){b.title=text;b.setAttribute('aria-label',text);if(!b.textContent.trim()){const t=document.createElement('span');t.textContent=text;b.append(t)}menu.append(b);b.addEventListener('click',hide)}
  wrap.addEventListener('pointerenter',show);wrap.addEventListener('pointerleave',()=>{clearTimeout(timer);timer=setTimeout(hide,220)});menu.addEventListener('pointerenter',()=>clearTimeout(timer));menu.addEventListener('pointerleave',()=>{clearTimeout(timer);timer=setTimeout(hide,220)});
  trigger.addEventListener('click',()=>{if(menu.hidden)show();else if(!wrap.matches(':hover'))hide()});
  trigger.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();show();menu.querySelector('button')?.focus()}});
  wrap.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hide();trigger.focus()}});
  wrap.addEventListener('focusout',e=>{if(!wrap.contains(e.relatedTarget))hide()});document.addEventListener('pointerdown',e=>{if(!wrap.contains(e.target))hide()});window.addEventListener('resize',hide);
 }
}
const groupedActionsScript=id=>'('+installGroupedActions.toString()+')('+JSON.stringify(id)+');';
module.exports={groupedActionsScript};
