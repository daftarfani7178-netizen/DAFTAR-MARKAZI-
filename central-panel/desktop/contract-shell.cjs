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
 // Automatic backups are owned by the desktop host; settings and recovery remain accessible.
 sidebar.querySelector('#btn-backup')?.remove();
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
 // Compare the actual wizard draft, not just the focused field. Keep the last saved record detached from the editable draft.
 const wizard=window.Wizard,store=window.Store;let baseline='',guard=null,saveFailed=false,companyBefore=null;
 const rejected=new Error('DM_CONTRACT_SAVE_REJECTED');
 // Only the sentinel from a rejected wizard commit is handled here; unrelated errors remain visible.
 window.addEventListener('error',e=>{if(e.error===rejected)e.preventDefault()});
 window.addEventListener('unhandledrejection',e=>{if(e.reason===rejected)e.preventDefault()});
 document.addEventListener('click',e=>{if(current()==='new'&&e.target.closest?.('#btn-save-draft,#btn-save-only,#btn-generate'))companyBefore={value:JSON.parse(JSON.stringify(store.get().settings.company??null)),present:Object.hasOwn(store.get().settings,'company')}},true);
 const snapshot=()=>JSON.stringify(wizard?.getDraft?.()||null);
 const dirty=()=>current()==='new'&&!!baseline&&(saveFailed||snapshot()!==baseline);
 function detach(){const d=wizard.getDraft(),i=store.get().contracts.findIndex(c=>c.id===d?.id);if(i>=0)store.get().contracts[i]=JSON.parse(JSON.stringify(store.get().contracts[i]));}
 for(const name of ['openNew','openEdit']){const original=wizard[name];wizard[name]=function(...args){const result=original.apply(this,args);baseline=snapshot();saveFailed=false;companyBefore=null;return result}}
 const upsert=store.upsertContract;
 store.upsertContract=function(c){
  if(current()!=='new'||wizard.getDraft()?.id!==c.id)return upsert.call(this,c);
  // The original wizard updates company settings just before calling upsert. Preserve the pre-click company and all other working data.
  const db=store.get(),before=JSON.parse(JSON.stringify(db));
  if(companyBefore){if(companyBefore.present)before.settings.company=companyBefore.value;else delete before.settings.company}
  companyBefore=null;
  let result;
  try{
   result=upsert.call(this,c);
   if(!window.dmContractFlush?.())throw rejected;
  }catch(e){
   // Flush already cancels the legacy delayed write; restore working DB, not the editable wizard.
   for(const key of Object.keys(db))delete db[key];Object.assign(db,before);
   saveFailed=true;UI.toast('ذخیره ناموفق؛ فرم باز می‌ماند','err');
   // Abort the original success toast, draft replacement and Word generation on unsuccessful commit.
   throw rejected;
  }
  saveFailed=false;
  queueMicrotask(()=>{baseline=snapshot();detach()});
  return result;
 };
 async function saveDraft(){
  const b=document.querySelector('#btn-save-draft,#btn-save-only');if(!b)return false;b.click();await Promise.resolve();return !dirty()&&window.dmContractLedgerStatus?.().state==='saved';
 }
 function askLeave(){if(!dirty())return Promise.resolve(true);if(guard)return guard;
  const d=document.createElement('dialog');d.id='dm-contract-leave';d.className='dm-contract-files';d.setAttribute('aria-label','تغییرات ذخیره‌نشده');
  const h=document.createElement('h2');h.textContent='تغییرات ذخیره نشده';const actions=document.createElement('div');actions.className='dm-contract-leave-actions';d.append(h,actions);
  guard=new Promise(resolve=>{let done=false;const finish=value=>{if(done)return;done=true;d.close();d.remove();guard=null;resolve(value)};
   for(const [label,mode,cls] of [['ماندن','stay','btn btn-ghost'],['ذخیره پیش‌نویس','save','btn btn-primary'],['خروج بدون ذخیره','discard','btn btn-danger']]){
    const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls;b.dataset.choice=mode;b.onclick=async()=>{if(mode==='save'){for(const x of actions.children)x.disabled=true;if(!await saveDraft()){for(const x of actions.children)x.disabled=false;return}}if(mode==='discard'){saveFailed=false;companyBefore=null}finish(mode!=='stay')};actions.append(b);
   }
   d.addEventListener('cancel',e=>{e.preventDefault();finish(false)});document.body.append(d);d.showModal();
  });return guard
 }
 window.dmContractDirty=dirty;window.dmContractSaveDraft=saveDraft;window.dmContractDiscard=()=>{restoring=true;try{originalGo.call(window.App,'dashboard');baseline='';saveFailed=false;companyBefore=null}finally{restoring=false}};
 const originalGo=window.App.go;
 function navigate(next,...args){remember(next);return originalGo.call(window.App,next,...args)}
 window.App.go=function(next,...args){if(dirty())return askLeave().then(ok=>{if(ok)navigate(next,...args);return ok});return navigate(next,...args)};
 document.addEventListener('click',e=>{const b=e.target.closest?.('#nav button[data-view],#btn-new,#btn-backup');if(!b)return;const next=b.dataset.view||(b.id==='btn-new'?'new':'settings');e.preventDefault();e.stopImmediatePropagation();void window.App.go(next)},true);
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();e.stopImmediatePropagation();Promise.resolve(window.App.go('contracts')).then(ok=>{if(ok!==false&&current()==='contracts')document.getElementById('f-q')?.focus()})}},true);
 // Legacy wizard uses window.scrollTo; after embedding the main panel owns scrolling.
 let prior=current();const view=document.getElementById('view');
 new MutationObserver(()=>{const next=current();if(next!==prior){prior=next;main.scrollTop=0}const exportButton=document.getElementById('s-export');if(exportButton){exportButton.textContent='خروجی JSON';exportButton.title='دریافت نسخه قابل انتقال؛ پشتیبان‌گیری خودکار است'}const sub=document.getElementById('page-sub');if(sub&&sub.textContent){document.getElementById('page-title').title=sub.textContent;sub.hidden=true}}).observe(view,{childList:true});
 window.dmContractBack=async()=>{
  const native=[...document.querySelectorAll('dialog[open]')].at(-1);
  if(native?.id==='dm-contract-leave'){native.querySelector('[data-choice=stay]')?.click();return true}
  if(native){const close=native.querySelector('.dm-cf-header button');if(close){if(!close.disabled)close.click()}else native.close('cancel');return true}
  const modal=[...document.querySelectorAll('#modal-host .modal-overlay')].at(-1);
  if(modal){if(modal.dataset.locked!=='1')modal.querySelector('.close-x')?.click();return true}
  const step=document.querySelector('#btn-prev');if(current()==='new'&&step){step.click();main.scrollTop=0;return true}
  const statement=document.querySelector('#st-back');if(statement){statement.click();main.scrollTop=0;return true}
  const now=current();if(now==='dashboard'&&!trail.length)return false;
  if(now==='new'&&!await askLeave())return true;
  let next=trail.pop();if(!next||next===now||next==='new')next=now==='inquiry'||now==='inquiry-summary'?'inquiries':'dashboard';
  restoring=true;try{navigate(next);main.scrollTop=0}finally{restoring=false}return true;
 };
}
const contractShellScript=()=>'('+installContractShell.toString()+')();';
module.exports={contractShellScript};
