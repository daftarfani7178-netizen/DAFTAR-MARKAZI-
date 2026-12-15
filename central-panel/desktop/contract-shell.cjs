'use strict';
// Embedded shell only: leave the standalone app and official document templates intact.
function installContractShell(){
 const app=document.getElementById('app'),sidebar=app?.querySelector('.sidebar'),main=app?.querySelector('.main');
 if(!sidebar||!main||document.getElementById('dm-contract-collapse'))return;
 const svg=(body)=>{const n=document.createElementNS('http://www.w3.org/2000/svg','svg');n.setAttribute('viewBox','0 0 24 24');n.setAttribute('fill','none');n.setAttribute('stroke','currentColor');n.setAttribute('stroke-width','1.7');n.setAttribute('stroke-linecap','round');n.setAttribute('stroke-linejoin','round');n.setAttribute('aria-hidden','true');n.innerHTML=body;return n};
 const header=document.createElement('div');header.className='dm-contract-rail-head';
 const title=document.createElement('strong');title.className='dm-contract-rail-title';title.textContent='سامانه قرارداد';
 const toggle=document.createElement('button');toggle.type='button';toggle.id='dm-contract-collapse';
 toggle.append(svg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M15 3v18"/>'));
 header.append(title,toggle);
 // Remove company logo and brand from navigation, not document content or settings.
 sidebar.querySelector('.brand')?.remove();sidebar.prepend(header);
 const nav=sidebar.querySelector('.nav');nav.setAttribute('aria-label','ناوبری سامانه قرارداد');
 for(const b of nav.querySelectorAll('button.nav-item')){const label=b.textContent.trim();b.title=label;b.setAttribute('aria-label',label)}
 const backup=sidebar.querySelector('#btn-backup');
 if(backup){const label=document.createElement('span');label.textContent=backup.textContent.trim();backup.replaceChildren(svg('<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>'),label);backup.title=label.textContent;backup.setAttribute('aria-label',label.textContent)}
 const key='dm-contract-rail-collapsed-v1';let collapsed=false,manual=false;
 try{const saved=localStorage.getItem(key);if(saved!==null){manual=true;collapsed=saved==='1'}}catch{}
 if(!manual)collapsed=innerWidth<850;
 function apply(){app.classList.toggle('dm-contract-collapsed',collapsed);const text=collapsed?'باز کردن منو':'جمع کردن منو';toggle.title=text;toggle.setAttribute('aria-label',text);toggle.setAttribute('aria-expanded',String(!collapsed));toggle.setAttribute('aria-controls','nav')}
 toggle.onclick=()=>{manual=true;collapsed=!collapsed;try{localStorage.setItem(key,collapsed?'1':'0')}catch{}apply()};
 window.addEventListener('resize',()=>{if(!manual){collapsed=innerWidth<850;apply()}});
 apply();
 // Existing application exposes the same navigation commands used by its own controls.
 // Keep a short trail of the previously visited top-level sections.
 const trail=[];let restoring=false;
 const current=()=>window.App?.currentView?.();
 const topLevel=new Set(['dashboard','contracts','new','statements','inquiries','contractors','settings']);
 function remember(next){const prior=current();if(!restoring&&topLevel.has(prior)&&prior!==next&&prior!=='new'&&trail.at(-1)!==prior){trail.push(prior);if(trail.length>40)trail.shift()}}
 if(window.App?.go){const go=window.App.go;window.App.go=function(view,...args){remember(view);return go.call(this,view,...args)}}
 document.addEventListener('click',e=>{const b=e.target.closest?.('#nav button[data-view],#btn-new,#btn-backup');if(b)remember(b.dataset.view|| (b.id==='btn-new'?'new':'settings'))},true);
 // Legacy wizard uses window.scrollTo; after embedding the main panel owns scrolling.
 let prior=current();const view=document.getElementById('view');
 new MutationObserver(()=>{const next=current();if(next!==prior){prior=next;main.scrollTop=0}}).observe(view,{childList:true});
 window.dmContractBack=()=>{
  const native=[...document.querySelectorAll('dialog[open]')].at(-1);
  if(native){const close=native.querySelector('.dm-cf-header button');if(close){if(!close.disabled)close.click()}else native.close('cancel');return true}
  const modal=[...document.querySelectorAll('#modal-host .modal-overlay')].at(-1);
  if(modal){if(modal.dataset.locked!=='1')modal.querySelector('.close-x')?.click();return true}
  const step=document.querySelector('#btn-prev');if(current()==='new'&&step){step.click();main.scrollTop=0;return true}
  const statement=document.querySelector('#st-back');if(statement){statement.click();main.scrollTop=0;return true}
  const now=current();if(now==='dashboard'&&!trail.length)return false;
  if(now==='new'&&!window.confirm('از فرم قرارداد خارج شوید؟ تغییرات ذخیره‌نشده ممکن است از دست بروند.'))return true;
  let next=trail.pop();if(!next||next===now||next==='new')next=now==='inquiry'||now==='inquiry-summary'?'inquiries':'dashboard';
  restoring=true;try{window.App.go(next);main.scrollTop=0}finally{restoring=false}return true;
 };
}
const contractShellScript=()=>'('+installContractShell.toString()+')();';
module.exports={contractShellScript};
