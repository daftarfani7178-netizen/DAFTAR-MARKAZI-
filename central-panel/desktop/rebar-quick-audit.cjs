'use strict';
// Audited quick estimate adjustments. Never modify stored geometry or item definitions.
// For unknown geometry keep the existing estimate explicitly labelled, not a fabricated exact amount.
function quickAux(id,params,rows){
 return rows.map(row=>{
  if(['joistPre','joistTruss','joistEPS','joistClay','roofix'].includes(id)&&row.key==='joist')
   return {...row,unit:'m',name:'طول تقریبی ردیف تیرچه',note:'متر طول در هر مترمربع؛ تعداد قطعه به طول واقعی تیرچه وابسته است'};
  if(['joistPre','joistTruss','joistEPS','joistClay','roofix'].includes(id)&&row.key==='block')
   return {...row,unit:'m',name:'طول تقریبی ردیف پرکننده',note:'تعداد واقعی بلوک به طول مفید محصول وابسته است؛ برای روفیکس از مقطع و محصول واقعی استفاده شود'};
  if(id==='metalDeck'&&row.key==='beam')
   return {...row,unit:'m',name:'طول تقریبی تیر فرعی',note:'متر طول، نه تعداد تیر'};
  if(id==='hollowCore'&&row.key==='panel')
   return {...row,unit:'m',name:'طول تقریبی پانل هالوکور',note:'تعداد پانل از عرض و طول واقعی قطعات به دست می‌آید'};
  if(id==='hollowCore'&&row.key==='concrete')
   return {...row,name:'حجم تقریبی بتن کارخانه‌ای پانل',note:'رویه و گروت اجرایی جداگانه متره شوند'};
  if(id==='foundRaftBeam'&&(row.key==='concrete'||row.key==='formwork'))
   return {...row,note:'برآورد قدیمی یک راستا با فرض ارتفاع اضافی تیر؛ برای دو راستا و کسر اشتراک از متره دقیق استفاده کنید'};
  if(id==='waffle'&&row.key==='concrete')
   return {...row,note:'برآورد سلول تکراری؛ فاصله محور و اندازه قالب باید در هر راستا سازگار باشند'};
  return row;
 });
}
function waffleDensity(p){
 const x=Number(p.ribSpacing),y=Number(p.waffleL)+Number(p.ribW),expected=Number(p.waffleW)+Number(p.ribW);
 if(![x,y,expected].every(v=>Number.isFinite(v)&&v>0)||Math.abs(x-expected)>1e-7)return null;
 return 100/x+100/y;
}
function installQuickAudit(quickAux,waffleDensity){
 for(const t of TYPES){if(typeof t.aux==='function'){const original=t.aux;t.aux=p=>quickAux(t.id,p,original(p))}}
 const originalTwo=AUTOS.twoPerRib2;
 AUTOS.twoPerRib2=(p,A)=>{const d=waffleDensity(p);return d===null?originalTwo(p,A):A*2*d};
 const note=document.createElement('p');note.className='dm-quick-audit-note';note.setAttribute('role','note');
 note.textContent='این بخش برآورد سریع بر حسب سطح است، نه لیستوفر اجرایی. تعداد قطعات، فاصله واقعی، اورلب، ابعاد بازشو و بتن مشترک را در متره دقیق از نقشه وارد کنید. رادیه تیرنواری و وافل مستطیلی نیازمند کنترل هر دو راستا هستند؛ خاموت و اسپیسر را با روش دقیق کنترل کنید.';
 const host=document.querySelector('#sec-type .panel-body')||document.querySelector('.container');if(host)host.prepend(note);
 recalc();
}
function quickAuditScript(){return '('+installQuickAudit.toString()+')('+quickAux.toString()+','+waffleDensity.toString()+');'}
module.exports={quickAux,waffleDensity,quickAuditScript};
