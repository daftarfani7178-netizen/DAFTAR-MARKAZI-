'use strict';
// Shared exact-takeoff primitives. SI geometry; diameter and bend radius in mm.
// No reinforcement design assumptions, default spacings, or inferred overlaps.
function createExactEngine(){
 const number=(v,name,min=0)=>{if((typeof v!=='number'&&typeof v!=='string')||String(v).trim()===''||!Number.isFinite(Number(v))||Number(v)<min)throw Error('Invalid '+name);return Number(v)};
 const positive=(v,name)=>{const n=number(v,name);if(n===0)throw Error('Invalid '+name);return n};
 const count=(v,name='count')=>{const n=number(v,name);if(!Number.isSafeInteger(n))throw Error('Invalid '+name);return n};
 const result=(v)=>{if(!Number.isFinite(v)||v<0)throw Error('Invalid quantity');return v};
 const subtract=(a,b)=>{if(b>a+1e-9)throw Error('Deduction exceeds gross quantity');return result(Math.max(0,a-b))};
 const fields={
  area:[['length','طول (m)'],['width','عرض (m)'],['deduct','مساحت کسر (m²)']],
  face:[['length','طول مقطع (m)'],['width','عرض مقطع (m)'],['height','ارتفاع (m)'],['longFaces','تعداد وجه طولی (۰ تا ۲)'],['shortFaces','تعداد وجه عرضی (۰ تا ۲)'],['deduct','جمع بازشوهای همین وجوه (m²)']],
  reveal:[['length','عرض بازشو (m)'],['height','ارتفاع بازشو (m)'],['depth','عمق (m)'],['horizontal','تعداد لبه افقی (۰ تا ۲)'],['vertical','تعداد لبه قائم (۰ تا ۲)']],
  prism:[['length','طول (m)'],['width','عرض (m)'],['height','ارتفاع/ضخامت (m)'],['deduct','حجم کسر/اشتراک (m³)']],
  cylinder:[['diameter','قطر (m)'],['length','طول (m)']],
  voided:[['length','طول (m)'],['width','عرض (m)'],['height','ضخامت کل (m)'],['voidCount','تعداد حفره واقعی'],['voidVolume','حجم هر حفره (m³)'],['deduct','سایر حجم کسر (m³)']],
  ribbed:[['length','طول (m)'],['width','عرض (m)'],['height','ضخامت کل (m)'],['topping','رویه (m)'],['nx','تعداد تیرچه در راستای طول'],['wx','عرض تیرچه طولی (m)'],['ny','تعداد تیرچه در راستای عرض'],['wy','عرض تیرچه عرضی (m)'],['solidExtra','حجم اضافی نواحی توپر غیرمشترک (m³)'],['deduct','حجم کسر (m³)']],
  profile:[['section','سطح خالص مقطع (m²)'],['length','طول (m)'],['deduct','حجم کسر (m³)']],
  manual:[['quantity','مقدار خالص طبق نقشه']],
  bar:[['diameter','قطر (mm)'],['cut','طول برش تأییدشده هر شاخه (m)'],['mass','وزن واحد اختصاصی (kg/m؛ صفر = فولاد معمولی)']],
  bent:[['diameter','قطر (mm)'],['straight','جمع قسمت‌های مستقیم تا مماس خم (m)'],['radius','شعاع محور خم (mm)'],['angle','جمع زاویه خم‌ها با همین شعاع (درجه)'],['extra','طول اضافه تأییدشده خارج از مسیر (m)'],['mass','وزن واحد اختصاصی (kg/m؛ صفر = فولاد معمولی)']]
 };
 const units={area:'m²',face:'m²',reveal:'m²',prism:'m³',cylinder:'m³',voided:'m³',ribbed:'m³',profile:'m³',bar:'kg',bent:'kg'};
 const labels={area:'سطح مستطیل خالص',face:'وجوه واقعی مقطع',reveal:'قالب / سطح دور بازشو',prism:'حجم منشور خالص',cylinder:'حجم استوانه',voided:'دال با حفره‌های واقعی',ribbed:'دال تیرچه‌ای / وافل / رادیه تیرنواری',profile:'حجم بر اساس مقطع خالص',manual:'مقدار مستقیم طبق نقشه',bar:'میلگرد با طول برش مصوب',bent:'میلگرد با طول محور خم'};
 function calculate(row){
  if(!row||!Object.hasOwn(fields,row.method))throw Error('Unknown method');
  const d=row.data||{},n=k=>number(d[k],k),p=k=>positive(d[k],k),c=k=>count(d[k],k),f=k=>{const x=c(k);if(x>2)throw Error('Invalid face count');return x};
  const quantity=count(row.count),waste=number(row.waste,'waste');if(waste>100)throw Error('Waste exceeds 100%');
  let unit,cut=null,kgm=null;
  switch(row.method){
   case 'area':unit=subtract(p('length')*p('width'),n('deduct'));break;
   case 'face':unit=subtract((p('length')*f('longFaces')+p('width')*f('shortFaces'))*p('height'),n('deduct'));break;
   case 'reveal':unit=(p('length')*f('horizontal')+p('height')*f('vertical'))*p('depth');break;
   case 'prism':unit=subtract(p('length')*p('width')*p('height'),n('deduct'));break;
   case 'cylinder':unit=Math.PI*p('diameter')**2/4*p('length');break;
   case 'voided':unit=subtract(p('length')*p('width')*p('height'),c('voidCount')*n('voidVolume')+n('deduct'));break;
   case 'ribbed':{
    const L=p('length'),W=p('width'),H=p('height'),t=n('topping'),X=c('nx')*n('wx'),Y=c('ny')*n('wy');
    if(t>H||X>W+1e-9||Y>L+1e-9)throw Error('Ribs exceed footprint');
    const base=L*W*t+(X*L+Y*W-X*Y)*(H-t);
    const gross=base+n('solidExtra');if(gross>L*W*H+1e-9)throw Error('Solid zones exceed envelope');
    unit=subtract(gross,n('deduct'));break;
   }
   case 'profile':unit=subtract(p('section')*p('length'),n('deduct'));break;
   case 'manual':unit=n('quantity');break;
   case 'bar':case 'bent':{
    const dia=p('diameter'),m=n('mass');kgm=m||Math.PI*(dia/1000)**2/4*7850;
    cut=row.method==='bar'?p('cut'):n('straight')+p('radius')/1000*n('angle')*Math.PI/180+n('extra');
    positive(cut,'cut length');unit=cut*kgm;break;
   }
  }
  const unitName=units[row.method]||row.unit;if(!['m','m²','m³','kg','عدد'].includes(unitName))throw Error('Invalid unit');
  return {unit:unitName,perItem:result(unit),quantity:result(unit*quantity),withWaste:result(unit*quantity*(1+waste/100)),cut,kgm,totalLength:cut===null?null:result(cut*quantity)};
 }
 return {calculate,fields,units,labels};
}
module.exports={createExactEngine};
