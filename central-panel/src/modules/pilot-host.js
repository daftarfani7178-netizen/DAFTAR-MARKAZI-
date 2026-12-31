import registry from '../../shared/pilot-registry.json';
import {CHECKLIST_SECTIONS,isChecklist,TAKEOFF_GROUP,isTakeoff} from './registry.js';
export const isPilot=id=>registry.some(m=>m.id===id);
export function createPilotHost({workspace,getRoute,isObscured,notify,navigate,report}){
 const enabled=new Set(),hosts=new Map();let frame=0,request=0,disposed=false,entryToken=0,pendingEntry=null,pendingRetry=null;
 const api=window.centralPanel;
 function hide(){request++;if(api?.pilot)api.pilot(null).catch(()=>{})}
 function sync(){
  cancelAnimationFrame(frame);frame=requestAnimationFrame(async()=>{
   if(disposed)return;
   const id=getRoute(),host=hosts.get(id),token=++request;
   if(!api?.pilot||!enabled.has(id)||!host||isObscured()){hide();return}
   const r=host.slot.getBoundingClientRect();
   const intent=pendingEntry?.id===id?pendingEntry:null,retry=pendingRetry===id;const payload={id,theme:document.documentElement.dataset.theme,tint:document.documentElement.dataset.tint,accent:document.documentElement.style.getPropertyValue('--office-color'),rect:{x:r.x,y:r.y,width:r.width,height:r.height},...(retry?{retry:true}:{}),...(intent?{entry:intent.entry,entryToken:intent.token}:{})};
   try{
    const result=await api.pilot(payload);
    if(token!==request||getRoute()!==id)return;
    if(retry&&pendingRetry===id)pendingRetry=null;
    if(['ready','failed','rejected'].includes(result.status))report(id,result.status==='ready'?'ready':'failed');
    if(result.status==='ready'){host.retry.hidden=true;host.status.textContent=result.entryBlocked?'ابتدا پنجره فرعی باز را ببندید و دوباره کتابخانه را انتخاب کنید.':'نسخه آزمایشی · داده مستقل از برنامه اصلی';if(intent&&pendingEntry===intent)pendingEntry=null}
    else if(result.status==='failed'||result.status==='rejected'){if(intent&&pendingEntry===intent)pendingEntry=null;host.retry.hidden=id==='checklists-permit';host.status.textContent='بارگذاری انجام نشد؛ نسخه مرجع یا محیط اجرا را بررسی کنید.';}
   }catch{if(token===request){report(id,'offline');if(retry&&pendingRetry===id)pendingRetry=null;host.retry.hidden=id==='checklists-permit';host.status.textContent='ارتباط با میزبان داخلی برقرار نشد.'}}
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
  const limits=document.createElement('p');limits.textContent=m.id==='contracts'?'سامانه قرارداد فعلاً با داده نمونه و ذخیره محلی مستقل باز می‌شود. پوشه مشترک، همگام‌سازی و پیوست‌های سرور متصل نیستند.':m.id==='concrete'?'مسیر قدیمی AutoCAD غیرفعال است. متره دقیق انتخاب فعلی را فقط با شرایط امن و تأیید کاربر می‌خواند.':m.id==='correspondence'?'قالب‌های Word و Excel و سربرگ PDF/تصویر در کتابخانه قالب‌ها مدیریت می‌شوند؛ حذف فایل خارج از پوشه آزمایشی محدود است.':m.id==='rebar'?'نسخه کاندید ویندوز از ASAR بدون استخراج یا تغییر اجرا می‌شود؛ تطابق محاسبات و CSV/PDF باید آزموده شود.':'';
  limits.hidden=!limits.textContent;intro.append(h,p,limits,open);slot.append(intro);bar.append(title,status);
  if(isTakeoff(m.id)){
   const overview=document.createElement('button');
   overview.type='button';overview.className='dm-button';overview.textContent='داشبورد متره و برآورد';
   overview.dataset.takeoffOverview='';
   overview.addEventListener('click',()=>navigate(TAKEOFF_GROUP.id));bar.append(overview)
  }
  const retryButton=document.createElement('button');retryButton.type='button';retryButton.className='dm-button';retryButton.hidden=true;retryButton.textContent='باز کردن دوباره ابزار';retryButton.addEventListener('click',()=>{if(m.id==='checklists-permit'||!window.confirm('فقط همین ابزار دوباره باز می‌شود. اطلاعات ذخیره‌شده حفظ می‌شوند؛ داده‌های ذخیره‌نشده ممکن است قابل بازیابی نباشند. ادامه؟'))return;pendingRetry=m.id;enabled.add(m.id);status.textContent='در حال بازیابی ابزار…';retryButton.hidden=true;sync()});bar.append(close,retryButton);
  if(isChecklist(m.id)||m.id==='correspondence'){
   const sections=document.createElement('nav');sections.className='pilot-sections';sections.setAttribute('aria-label','بخش‌های چک لیست و پرمیت');
   for(const section of CHECKLIST_SECTIONS){
    const tab=document.createElement('button');tab.type='button';tab.className='dm-button';tab.textContent=section.label;
    if(section.id===m.id){tab.dataset.variant='primary';tab.setAttribute('aria-current','page')}
    if(section.id!==m.id)tab.addEventListener('click',()=>navigate(section.id));sections.append(tab)
   }
   bar.append(sections)
  }
  page.append(bar,slot);hosts.set(m.id,{slot,status,open,retry:retryButton});observer.observe(slot);
  if((isTakeoff(m.id)||m.id==='correspondence'||isChecklist(m.id)||['contracts','warehouse'].includes(m.id))&&api?.pilot)open.click();
  return page
 }
 const observer=new ResizeObserver(sync);observer.observe(workspace);window.addEventListener('resize',sync);
 const unsubscribe=api?.onPilotStatus?.(({id,status})=>{const host=hosts.get(id);if(!host)return;if(status==='failed'){report(id,'failed');host.retry.hidden=id==='checklists-permit';host.status.textContent=id==='checklists-permit'?'خطا در اجرای نسخه آزمایشی؛ برنامه را ببندید و دوباره باز کنید.':'خطا در اجرای ابزار؛ می‌توانید فقط همین ابزار را دوباره باز کنید.';}if(status==='download-error')notify('ذخیره خروجی انجام نشد.')});
 function openEntry(id,entry='home'){const host=hosts.get(id);if(getRoute()!==id||!api?.pilot||!host)return;pendingEntry={id,entry,token:++entryToken};if(!enabled.has(id)&&(isTakeoff(id)||id==='correspondence'||isChecklist(id)||['contracts','warehouse'].includes(id)||entry==='resume'))host.open.click();sync()}
 function openLibrary(){openEntry('rebar','library')}
 return {create,sync,hide,openLibrary,openEntry,dispose(){disposed=true;cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('resize',sync);unsubscribe?.();hide()}};
}
