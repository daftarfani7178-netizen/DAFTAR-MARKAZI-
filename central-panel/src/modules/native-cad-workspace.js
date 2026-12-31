import {button, element} from '../design-system/components.js';

export function createNativeCadWorkspace(module,report){
 const root=element('section','page native-cad-page');
 root.dataset.nativeCad=module.id;
 const status=element('p','dm-caption');
 status.setAttribute('role','status');
 const viewport=element('div');
 viewport.dataset.nativeViewport='true';
 const retry=button('تلاش دوباره',{variant:'primary',onClick:()=>root.openNative()});
 retry.hidden=true;
 root.append(status,retry,viewport);
 let pending=false;
 root.openNative=async()=>{
  if(pending||root.hidden)return;
  retry.hidden=true;
  status.hidden=false;
  if(!window.centralPanel?.openNativeCad){
   status.textContent='این ابزار در نسخهٔ دسکتاپ ویندوز اجرا می‌شود.';
   return;
  }
  pending=true;
  root.setAttribute('aria-busy','true');
  status.textContent='در حال اجرای '+module.label+'…';
  try{
   const {status:result}=await window.centralPanel.openNativeCad(module.id,document.documentElement.dataset.theme);
   if(['opened','running'].includes(result)){report?.(module.id,'ready');status.hidden=true;return}
   report?.(module.id,'failed');status.textContent=result==='missing'?'فایل اجرایی یا پیش‌نیاز برنامه پیدا نشد.':'اجرای برنامه انجام نشد.';
  }catch{report?.(module.id,'offline');status.textContent='ارتباط با پنل برقرار نشد.'}
  finally{root.removeAttribute('aria-busy');pending=false;retry.hidden=status.hidden}
 };
 return root;
}
