'use strict';
function installContractLedger(){
 const key='bsc_contracts_v1',store=window.Store,api=window.api;
 if(!store?.get()||store.isServer()||!api?.contractLedger)throw Error('Local ledger unavailable');
 const storage=localStorage,prototype=Storage.prototype,originalSet=prototype.setItem;
 const call=p=>{const r=api.contractLedger(p);if(!r?.ok)throw Error(r?.error||'LEDGER_ERROR');return r.value};
 let rev=0,last='',committed='',loading=false,state='saved',failedRev=null;
 const badge=document.getElementById('save-state');
 function paint(){
  if(!badge)return;
  badge.className='save-state '+(state==='saved'?'ok':'err');badge.textContent=state==='saved'?'محلی · نسخه '+new Intl.NumberFormat('fa-IR').format(rev):state==='conflict'?'تداخل نسخه':state==='busy'?'ذخیره در انتظار':'ذخیره ناموفق';
  badge.title=state==='saved'?'ذخیره محلی · پشتیبان خودکار هر ۵ دقیقه':state==='conflict'?'نسخه جدیدتر موجود است؛ تغییرات شما هنوز ثبت نشده‌اند.':'تغییرات هنوز روی دیسک ثبت نشده‌اند.';
 }
 const snapshot=call({op:'load'});
 if(snapshot){
  rev=snapshot.rev;committed=snapshot.data;store.importJson(snapshot.data);last=JSON.stringify(store.get()); // normalize legacy defaults without creating a revision
 }else{
  // The original fresh demo seed predates the inquiries collection; normalize through its own import path.
  const initial=store.get();if(initial.inquiries===undefined)store.importJson(JSON.stringify({...initial,inquiries:[]}));
  last=JSON.stringify(store.get());const r=call({op:'save',expected:0,data:last});
  if(r?.status!=='saved')throw Error('Initial ledger not saved');rev=r.rev;committed=last;
 }
 function cache(raw){try{originalSet.call(storage,key,raw)}catch{}}
 cache(last);
 prototype.setItem=function(k,v){
  if(this!==storage||String(k)!==key)return originalSet.call(this,k,v);
  const raw=String(v);if(loading){cache(raw);return}
  try{
   if(raw===last&&state==='saved'){cache(raw);return}
   const r=call({op:'save',expected:rev,data:raw});
   if(r?.status!=='saved'){state=r?.status==='conflict'?'conflict':r?.status==='busy'?'busy':'error';failedRev=r?.rev??null;paint();throw Error('LEDGER_NOT_SAVED')}
   rev=r.rev;last=committed=raw;state='saved';failedRev=null;cache(raw);paint();
  }catch(e){if(state==='saved')state='error';paint();throw e}
 };
 // Legacy save() debounces and catches storage errors. The badge and explicit flush report actual disk status.
 window.dmContractFlush=()=>{if(JSON.stringify(store.get())!==last||state!=='saved')store.save(true);return state==='saved'&&JSON.stringify(store.get())===last};
 window.dmContractReloadCommitted=()=>{try{const r=call({op:'load'});if(!r)return false;loading=true;try{store.importJson(r.data);rev=r.rev;committed=r.data;last=JSON.stringify(store.get());state='saved';failedRev=null;cache(last);window.dmContractDiscard?.();paint();return true}finally{loading=false}}catch{return false}};
 window.dmContractCommitted=()=>state==='saved'?JSON.parse(committed):null;
 window.dmContractLedgerStatus=()=>({state,rev,failedRev});
 const priorSaveState=window.App.onSaveState;window.App.onSaveState=function(...args){priorSaveState?.apply(this,args);paint()};
 function download(raw,name){window.U.download(new TextEncoder().encode(raw),name+'.json','application/json')}
 function show(){
  if(document.getElementById('dm-ledger-dialog'))return;
  const d=document.createElement('dialog');d.id='dm-ledger-dialog';d.className='dm-contract-files';
  const h=document.createElement('h2');h.textContent='ذخیره و بازیابی';
  const p=document.createElement('p');p.className='dm-cf-status';
  const info=document.createElement('p');info.className='dm-cf-status';info.id='dm-auto-backup-status';
  try{const b=call({op:'backup-info'});info.textContent=b.error?'خطا در پشتیبان خودکار':b.at?'آخرین پشتیبان: '+new Intl.DateTimeFormat('fa-IR',{dateStyle:'short',timeStyle:'short'}).format(b.at):'پشتیبان خودکار هر ۵ دقیقه';info.title='۲۴ نسخه اخیر · فقط داده‌های ثبت‌شده؛ پیوست‌ها جدا هستند'}catch{info.textContent='وضعیت پشتیبان نامشخص'}
  const actions=document.createElement('div');actions.className='dm-contract-leave-actions';
  const button=(text,fn,cls='btn btn-ghost')=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.className=cls;b.onclick=()=>{try{fn()}catch{p.textContent='عملیات ناموفق'}};actions.append(b);return b};
  function status(){p.textContent=state==='saved'?'نسخه محلی '+rev:state==='conflict'?'تداخل نسخه · اطلاعات ثبت نشده‌اند':'ذخیره ناموفق · اطلاعات ثبت نشده‌اند'}
  button('ثبت مجدد',()=>{if(window.dmContractDirty?.()){p.textContent='ابتدا پیش‌نویس قرارداد را ذخیره کنید';return}window.dmContractFlush();status()},'btn btn-primary');
  button('نسخه ثبت‌شده',()=>{const r=call({op:'load'});if(!r)throw Error('Missing');download(r.data,'contracts-v'+r.rev)});
  const prev=button('نسخه بازیابی خودکار',()=>{const r=call({op:'automatic-backup'});if(!r)throw Error('Missing');download(r.data,'contracts-auto-v'+r.rev)});
  try{prev.disabled=!call({op:'backup-info'}).at}catch{prev.disabled=true}
  button('خروجی تغییرات',()=>{const draft=window.dmContractDirty?.()?window.Wizard.getDraft():null;const db=JSON.parse(JSON.stringify(store.get()));if(draft){const i=db.contracts.findIndex(x=>x.id===draft.id);if(i<0)db.contracts.push(draft);else db.contracts[i]=draft}download(JSON.stringify(db,null,2),'contracts-unsaved')});
  button('بازگشت',()=>d.close());
  d.append(h,p,info,actions);status();document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal();
 }
 if(badge){badge.setAttribute('role','button');badge.tabIndex=0;badge.onclick=show;badge.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show()}}}
 // No auto merge or overwrite on conflict. Export changes before leaving; explicit legacy JSON import remains available.
 paint();window.App.rerender();
}
const contractLedgerScript=()=>'('+installContractLedger.toString()+')();';
module.exports={contractLedgerScript};
