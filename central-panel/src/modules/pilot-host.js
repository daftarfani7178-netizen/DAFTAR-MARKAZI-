import registry from '../../shared/pilot-registry.json';
import {CHECKLIST_SECTIONS,isChecklist,TAKEOFF_GROUP,TAKEOFF_SECTIONS,TAKEOFF_LIBRARY,isTakeoff} from './registry.js';
export const isPilot=id=>registry.some(m=>m.id===id);
export function createPilotHost({workspace,getRoute,isObscured,notify,navigate}){
 const enabled=new Set(),hosts=new Map();let frame=0,request=0,disposed=false,libraryToken=0,pendingLibrary=null;
 const api=window.centralPanel;
 function hide(){request++;pendingLibrary=null;if(api?.pilot)api.pilot(null).catch(()=>{})}
 function sync(){
  cancelAnimationFrame(frame);frame=requestAnimationFrame(async()=>{
   if(disposed)return;
   const id=getRoute(),host=hosts.get(id),token=++request;
   if(!api?.pilot||!enabled.has(id)||!host||isObscured()){hide();return}
   const r=host.slot.getBoundingClientRect();
   const library=id==='rebar'?pendingLibrary:null;const payload={id,theme:document.documentElement.dataset.theme,rect:{x:r.x,y:r.y,width:r.width,height:r.height},...(library?{entry:'library',entryToken:library}:{})};
   try{
    const result=await api.pilot(payload);
    if(token!==request||getRoute()!==id)return;
    if(result.status==='ready'){host.status.textContent=result.entryBlocked?'ابتدا پنجره فرعی باز را ببندید و دوباره کتابخانه را انتخاب کنید.':'نسخه آزمایشی · داده مستقل از برنامه اصلی';if(library&&pendingLibrary===library)pendingLibrary=null}
    else if(result.status==='failed'||result.status==='rejected'){if(library&&pendingLibrary===library)pendingLibrary=null;host.status.textContent='بارگذاری انجام نشد؛ نسخه مرجع یا محیط اجرا را بررسی کنید.';}
   }catch{if(token===request)host.status.textContent='ارتباط با میزبان داخلی برقرار نشد.'}
  });
 }
 function create(m){
  const page=document.createElement('section');page.className='pilot-page';
  const bar=document.createElement('div');bar.className='pilot-bar';
  const title=document.createElement('strong');title.textContent=m.label;
  const status=document.createElement('span');status.className='pilot-status';status.setAttribute('role','status');status.textContent='اتصال آزمایشی · نیازمند آزمون ویندوز';
  const close=document.createElement('button');close.type='button';close.className='dm-button';close.textContent='پنهان کردن ابزار';close.hidden=true;
  const slot=document.createElement('div');slot.className='pilot-slot';
  const intro=document.createElement('div');intro.className='pilot-intro';
  const h=document.createElement('h2');h.textContent='اجرای آزمایشی در پنل';
  const p=document.createElement('p');p.textContent='این نسخه از همان HTML مرجع استفاده می‌کند، اما محل ذخیره مستقل دارد. داده‌های قبلی خودکار منتقل نمی‌شوند. فقط داده آزمایشی وارد کنید. برای استفاده روزمره تا تأیید تطابق از نسخه اصلی استفاده کنید.';
  const open=document.createElement('button');open.type='button';open.className='dm-button';open.dataset.variant='primary';open.textContent='باز کردن ابزار آزمایشی';
  if(!api?.pilot){open.disabled=true;status.textContent='فقط در نسخه دسکتاپ قابل اجراست';}
  open.addEventListener('click',()=>{enabled.add(m.id);intro.hidden=true;close.hidden=false;status.textContent='در حال بارگذاری…';sync()});
  close.addEventListener('click',()=>{enabled.delete(m.id);hide();intro.hidden=false;close.hidden=true;status.textContent='ابزار پنهان شد؛ وضعیت جلسه حفظ می‌شود.'});
  const limits=document.createElement('p');limits.textContent=m.id==='concrete'?'مسیر قدیمی AutoCAD غیرفعال است. متره دقیق انتخاب فعلی را فقط با شرایط امن و تأیید کاربر می‌خواند.':m.id==='correspondence'?'قالب PDF، کشیدن فایل، باز کردن فایل بیرونی و حذف فایل خارج از پوشه آزمایشی محدود هستند؛ Word/Excel/PDF آزمایشی نیازمند آزمون است.':m.id==='rebar'?'نسخه کاندید ویندوز از ASAR بدون استخراج یا تغییر اجرا می‌شود؛ تطابق محاسبات و CSV/PDF باید آزموده شود.':'';limits.hidden=!limits.textContent;intro.append(h,p,limits,open);slot.append(intro);bar.append(title,status,close);if(isChecklist(m.id)){const sections=document.createElement('nav');sections.className='pilot-sections';sections.setAttribute('aria-label','بخش‌های چک لیست و پرمیت');for(const section of CHECKLIST_SECTIONS){const tab=document.createElement('button');tab.type='button';tab.className='dm-button';tab.textContent=section.label;if(section.id===m.id){tab.dataset.variant='primary';tab.setAttribute('aria-current','page')}tab.addEventListener('click',()=>navigate(section.id));sections.append(tab)}bar.append(sections)}if(isTakeoff(m.id)){const sections=document.createElement('nav');sections.className='pilot-sections';sections.setAttribute('aria-label',TAKEOFF_GROUP.label);for(const section of [TAKEOFF_GROUP,...TAKEOFF_SECTIONS,TAKEOFF_LIBRARY]){const tab=document.createElement('button');tab.type='button';tab.className='dm-button';tab.textContent=section.label;if(section.id===m.id){tab.dataset.variant='primary';tab.setAttribute('aria-current','page')}tab.addEventListener('click',()=>navigate(section.id));sections.append(tab)}bar.append(sections)}page.append(bar,slot);hosts.set(m.id,{slot,status,open});observer.observe(slot);return page;
 }
 const observer=new ResizeObserver(sync);observer.observe(workspace);window.addEventListener('resize',sync);
 const unsubscribe=api?.onPilotStatus?.(({id,status})=>{const host=hosts.get(id);if(!host)return;if(status==='failed')host.status.textContent='خطا در اجرای نسخه آزمایشی؛ برنامه را ببندید و دوباره باز کنید.';if(status==='download-error')notify('ذخیره خروجی انجام نشد.')});
 function openLibrary(){const host=hosts.get('rebar');if(getRoute()!=='rebar'||!api?.pilot||!host)return;pendingLibrary=++libraryToken;host.open.click();sync()}
 return {create,sync,hide,openLibrary,dispose(){disposed=true;cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('resize',sync);unsubscribe?.();hide()}};
}
