'use strict';
// Shared exact-takeoff primitives. SI geometry; diameter and bend radius in mm.
// No reinforcement design assumptions, default spacings, or inferred overlaps.
function createExactEngine(){
 const number=(v,name,min=0)=>{
  if(typeof v!=='number'&&(typeof v!=='string'||!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(v.trim())))throw Error('Invalid '+name);
  if(!Number.isFinite(Number(v))||Number(v)<min)throw Error('Invalid '+name);
  return Number(v);
 };
 const positive=(v,name)=>{const n=number(v,name);if(n===0)throw Error('Invalid '+name);return n};
 const count=(v,name='count')=>{const n=number(v,name);if(!Number.isSafeInteger(n))throw Error('Invalid '+name);return n};
 const result=(v)=>{if(!Number.isFinite(v)||v<0)throw Error('Invalid quantity');return v};
 const subtract=(a,b)=>{if(b>a+1e-9)throw Error('Deduction exceeds gross quantity');return result(Math.max(0,a-b))};
 const stations=(extent,spacing)=>{const e=number(extent,'centerline extent'),s=positive(spacing,'maximum spacing');const ratio=e/s;const rounded=Math.round(ratio);const tolerance=Math.min(1e-7,4*Number.EPSILON*Math.max(1,ratio));const steps=Math.abs(ratio-rounded)<=tolerance?rounded:Math.ceil(ratio);return count(steps+1,'station count')};
 const bendLength=text=>{
  if(typeof text!=='string'||text.length>240)throw Error('ورودی خم‌ها نامعتبر است.');
  const pairs=text.split(';');
  if(pairs.length>20)throw Error('حداکثر ۲۰ خم برای هر شاخه مجاز است.');
  return pairs.reduce((sum,pair)=>{
   const parts=pair.split(':');
   if(parts.length!==2)throw Error('هر خم را به شکل شعاع:زاویه وارد کنید.');
   const radius=positive(parts[0],'bend radius'),angle=positive(parts[1],'bend angle');
   if(angle>360)throw Error('زاویه هر خم باید حداکثر ۳۶۰ درجه باشد.');
   return sum+radius/1000*angle*Math.PI/180;
  },0);
 };
 const fields={
  area:[['length','طول (m)'],['width','عرض (m)'],['deduct','مساحت کسر (m²)']],
  face:[['length','طول مقطع (m)'],['width','عرض مقطع (m)'],['height','ارتفاع (m)'],['longFaces','تعداد وجه طولی (۰ تا ۲)'],['shortFaces','تعداد وجه عرضی (۰ تا ۲)'],['deduct','جمع بازشوهای همین وجوه (m²)']],
  reveal:[['length','عرض بازشو (m)'],['height','ارتفاع بازشو (m)'],['depth','عمق (m)'],['horizontal','تعداد لبه افقی (۰ تا ۲)'],['vertical','تعداد لبه قائم (۰ تا ۲)']],
  prism:[['length','طول (m)'],['width','عرض (m)'],['height','ارتفاع/ضخامت (m)'],['deduct','حجم کسر/اشتراک (m³)']],
  cylinder:[['diameter','قطر (m)'],['length','طول (m)']],
  voided:[['length','طول (m)'],['width','عرض (m)'],['height','ضخامت کل (m)'],['voidCount','تعداد حفره واقعی'],['voidVolume','حجم هر حفره (m³)'],['deduct','سایر حجم کسر (m³)']],
  ribbed:[['length','طول (m)'],['width','عرض (m)'],['height','ضخامت کل (m)'],['topping','رویه (m)'],['nx','تعداد تیرچه در راستای طول'],['wx','عرض تیرچه طولی (m)'],['ny','تعداد تیرچه در راستای عرض'],['wy','عرض تیرچه عرضی (m)'],['solidExtra','حجم اضافی نواحی توپر غیرمشترک (m³)'],['deduct','حجم کسر (m³)']],
  ribbedUnequal:[['length','طول (m)'],['width','عرض (m)'],['topping','ضخامت دال پایه (m)'],['nx','تعداد تیرهای راستای طول'],['wx','عرض تیر طولی (m)'],['dx','عمق اضافی تیر طولی خارج از دال (m)'],['ny','تعداد تیرهای راستای عرض'],['wy','عرض تیر عرضی (m)'],['dy','عمق اضافی تیر عرضی خارج از دال (m)'],['deduct','حجم کسر (m³)']],
  meshRect:[['diameter','قطر مشترک میلگرد (mm)'],['extentX','فاصله محور اولین و آخرین میلگرد در X (m)'],['extentY','فاصله محور اولین و آخرین میلگرد در Y (m)'],['spacingX','حداکثر فاصله در X (m)'],['spacingY','حداکثر فاصله در Y (m)'],['cutX','طول برش میلگرد موازی X (m)'],['cutY','طول برش میلگرد موازی Y (m)'],['mass','جرم واحد (kg/m؛ صفر = فولاد معمولی)']],
  profile:[['section','سطح خالص مقطع (m²)'],['length','طول (m)'],['deduct','حجم کسر (m³)']],
  trapezoid:[['top','عرض بالای مقطع (m)'],['bottom','عرض پایین مقطع (m)'],['height','ارتفاع مقطع (m)'],['length','طول عضو (m)'],['deduct','حجم کسر (m³)']],
  tapered:[['startWidth','عرض ابتدا (m)'],['startHeight','ارتفاع ابتدا (m)'],['endWidth','عرض انتها (m)'],['endHeight','ارتفاع انتها (m)'],['length','طول عضو (m)'],['deduct','حجم کسر (m³)']],
  netLength:[['length','طول ناخالص (m)'],['deduct','طول کسر (m)']],
  slopedArea:[['run','طول افقی (m)'],['rise','اختلاف ارتفاع (m)'],['width','عرض واقعی (m)'],['deduct','سطح کسر (m²)']],
  perimeterArea:[['perimeter','محیط/طول تماس واقعی (m)'],['height','ارتفاع تماس (m)'],['deduct','سطح کسر (m²)']],
  lengthMass:[['length','طول واقعی (m)'],['mass','جرم واحد محصول (kg/m)']],
  areaMass:[['area','سطح واقعی مصرف با همپوشانی (m²)'],['mass','جرم واحد محصول (kg/m²)']],
  sheetCount:[['width','عرض پوشش (m)'],['firstWidth','عرض پوشش مفید قطعه اول (m)'],['nextWidth','عرض پوشش مفید هر قطعه بعدی (m)']],
  spiral:[['diameter','قطر میلگرد (mm)'],['axisDiameter','قطر محور مارپیچ (m)'],['turns','تعداد دور واقعی (اعشاری مجاز)'],['pitch','گام محوری هر دور (m)'],['extra','طول اضافی مصوب انتها (m)'],['mass','جرم واحد اختصاصی (kg/m؛ صفر = فولاد معمولی)']],
  manual:[['quantity','مقدار خالص طبق نقشه']],
  spacedBar:[['diameter','قطر (mm)'],['cut','طول برش مصوب (m)'],['extent','فاصله محور اولین تا آخرین میلگرد (m)'],['spacing','حداکثر فاصله مجاز (m)'],['perStation','تعداد میلگرد در هر موقعیت'],['mass','وزن واحد اختصاصی (kg/m؛ صفر = فولاد معمولی)']],
  lineCount:[['extent','فاصله مرکز اولین تا آخرین قطعه (m)'],['spacing','حداکثر فاصله (m)'],['perStation','تعداد قطعه در هر موقعیت']],
  gridCount:[['extentX','فاصله مرکز اولین تا آخرین قطعه X (m)'],['spacingX','حداکثر فاصله X (m)'],['extentY','فاصله مرکز اولین تا آخرین قطعه Y (m)'],['spacingY','حداکثر فاصله Y (m)'],['perStation','تعداد در هر تقاطع']],
  bar:[['diameter','قطر (mm)'],['cut','طول برش تأییدشده هر شاخه (m)'],['mass','وزن واحد اختصاصی (kg/m؛ صفر = فولاد معمولی)']],
  bent:[['diameter','قطر (mm)'],['straight','جمع قسمت‌های مستقیم تا مماس خم (m)'],['radius','شعاع محور خم (mm)'],['angle','جمع زاویه خم‌ها با همین شعاع (درجه)'],['extra','طول اضافه تأییدشده خارج از مسیر (m)'],['mass','وزن واحد اختصاصی (kg/m؛ صفر = فولاد معمولی)']],
  bentMulti:[['diameter','قطر (mm)'],['straight','جمع طول مستقیم تا مماس خم‌ها (m)'],['bends','خم‌ها به ترتیب شعاع mm:زاویه درجه، مانند 40:90;60:135'],['extra','طول اضافه تأییدشده خارج از مسیر (m)'],['mass','وزن واحد اختصاصی (kg/m؛ صفر = فولاد معمولی)']]
 };
 const units={area:'m²',face:'m²',reveal:'m²',prism:'m³',cylinder:'m³',voided:'m³',ribbed:'m³',ribbedUnequal:'m³',meshRect:'kg',profile:'m³',trapezoid:'m³',tapered:'m³',netLength:'m',slopedArea:'m²',perimeterArea:'m²',lengthMass:'kg',areaMass:'kg',sheetCount:'عدد',spiral:'kg',bar:'kg',bent:'kg',bentMulti:'kg',spacedBar:'kg',lineCount:'عدد',gridCount:'عدد'};
 const labels={area:'سطح مستطیل خالص',face:'وجوه واقعی مقطع',reveal:'قالب / سطح دور بازشو',prism:'حجم منشور خالص',cylinder:'حجم استوانه',voided:'دال با حفره‌های واقعی',ribbed:'دال تیرچه‌ای / وافل / رادیه تیرنواری',ribbedUnequal:'دال با تیرهای متقاطع و عمق اضافی متفاوت',meshRect:'مش مستطیلی دوطرفه با طول برش مستقل',profile:'حجم بر اساس مقطع خالص',trapezoid:'حجم با مقطع ذوزنقه‌ای ثابت',tapered:'مقطع مستطیلی با تغییر خطی ابعاد',netLength:'طول خالص',slopedArea:'سطح شیبدار تخت',perimeterArea:'سطح تماس جانبی با محیط واقعی',lengthMass:'وزن محصول بر اساس طول',areaMass:'وزن محصول بر اساس سطح',sheetCount:'تعداد قطعات پوشش با عرض مفید',spiral:'میلگرد مارپیچ با طول محور',manual:'مقدار مستقیم طبق نقشه',spacedBar:'میلگرد با تعداد از فاصله واقعی',lineCount:'شمارش قطعات در امتداد خط',gridCount:'شمارش شبکه اسپیسر/قطعات',bar:'میلگرد با طول برش مصوب',bent:'میلگرد با طول محور خم',bentMulti:'میلگرد با چند شعاع خم'};
 function calculate(row){
  if(!row||!Object.hasOwn(fields,row.method))throw Error('Unknown method');
  const d=row.data||{},n=k=>number(d[k],k),p=k=>positive(d[k],k),c=k=>count(d[k],k),f=k=>{const x=c(k);if(x>2)throw Error('Invalid face count');return x};
  const quantity=count(row.count),waste=number(row.waste,'waste');if(waste>100)throw Error('Waste exceeds 100%');
  let unit,cut=null,kgm=null,piecesPerItem=null,meshLength=null;
  switch(row.method){
   case 'area':unit=subtract(p('length')*p('width'),n('deduct'));break;
   case 'face':unit=subtract((p('length')*f('longFaces')+p('width')*f('shortFaces'))*p('height'),n('deduct'));break;
   case 'reveal':unit=(p('length')*f('horizontal')+p('height')*f('vertical'))*p('depth');break;
   case 'prism':unit=subtract(p('length')*p('width')*p('height'),n('deduct'));break;
   case 'cylinder':unit=Math.PI*p('diameter')**2/4*p('length');break;
   case 'voided':unit=subtract(p('length')*p('width')*p('height'),c('voidCount')*n('voidVolume')+n('deduct'));break;
   case 'ribbed':{
    const L=p('length'),W=p('width'),H=p('height'),t=n('topping'),X=c('nx')*n('wx'),Y=c('ny')*n('wy');
    if((c('nx')&&X===0)||(c('ny')&&Y===0)||t>H||X>W+1e-9||Y>L+1e-9)throw Error('Invalid rib width or footprint');
    const base=L*W*t+(X*L+Y*W-X*Y)*(H-t);
    const gross=base+n('solidExtra');if(gross>L*W*H+1e-9)throw Error('Solid zones exceed envelope');
    unit=subtract(gross,n('deduct'));break;
   }
   case 'ribbedUnequal':{
    const L=p('length'),W=p('width'),t=n('topping'),nx=c('nx'),ny=c('ny'),wx=n('wx'),wy=n('wy'),dx=n('dx'),dy=n('dy'),X=nx*wx,Y=ny*wy;
    if((nx>0&&wx===0)||(ny>0&&wy===0)||X>W+1e-9||Y>L+1e-9)throw Error('Ribs exceed footprint');
    unit=subtract(L*W*t+X*L*dx+Y*W*dy-X*Y*Math.min(dx,dy),n('deduct'));break;
   }
   case 'meshRect':{
    const dia=p('diameter'),mass=n('mass');kgm=mass||Math.PI*(dia/1000)**2/4*7850;
    const nx=stations(n('extentY'),p('spacingY')),ny=stations(n('extentX'),p('spacingX'));
    const lx=p('cutX'),ly=p('cutY');piecesPerItem=count(nx+ny,'mesh pieces');
    meshLength=nx*lx+ny*ly;unit=meshLength*kgm;break;
   }
   case 'profile':unit=subtract(p('section')*p('length'),n('deduct'));break;
   case 'trapezoid':unit=subtract((p('top')+p('bottom'))/2*p('height')*p('length'),n('deduct'));break;
   case 'tapered':{
    const w0=p('startWidth'),h0=p('startHeight'),w1=p('endWidth'),h1=p('endHeight');
    const integrated=(w0*h0+(w0+w1)*(h0+h1)+w1*h1)/6;
    unit=subtract(integrated*p('length'),n('deduct'));break;
   }
   case 'netLength':unit=subtract(p('length'),n('deduct'));break;
   case 'slopedArea':unit=subtract(Math.hypot(p('run'),n('rise'))*p('width'),n('deduct'));break;
   case 'perimeterArea':unit=subtract(p('perimeter')*p('height'),n('deduct'));break;
   case 'lengthMass':unit=p('length')*p('mass');break;
   case 'areaMass':unit=p('area')*p('mass');break;
   case 'sheetCount':{
    const width=p('width'),first=p('firstWidth'),next=p('nextWidth');
    const ratio=Math.max(0,width-first)/next,rounded=Math.round(ratio);
    const steps=Math.abs(ratio-rounded)<=Math.min(1e-7,4*Number.EPSILON*Math.max(1,ratio))?rounded:Math.ceil(ratio);
    unit=count(1+steps,'sheet count');piecesPerItem=unit;break;
   }
   case 'manual':unit=n('quantity');break;
   case 'lineCount':unit=count(stations(n('extent'),p('spacing'))*c('perStation'),'pieces');piecesPerItem=unit;break;
   case 'gridCount':unit=count(stations(n('extentX'),p('spacingX'))*stations(n('extentY'),p('spacingY'))*c('perStation'),'pieces');piecesPerItem=unit;break;
   case 'bar':case 'bent':case 'bentMulti':case 'spacedBar':case 'spiral':{
    const dia=p('diameter'),m=n('mass');kgm=m||Math.PI*(dia/1000)**2/4*7850;
    if(row.method==='bent'){
     const angle=n('angle');
     if(angle>360)throw Error('Invalid bend angle');
     cut=n('straight')+p('radius')/1000*angle*Math.PI/180+n('extra');
    }
    else if(row.method==='bentMulti')cut=n('straight')+bendLength(d.bends)+n('extra');
    else if(row.method==='spiral')cut=p('turns')*Math.hypot(Math.PI*p('axisDiameter'),p('pitch'))+n('extra');
    else cut=p('cut');
    positive(cut,'cut length');piecesPerItem=row.method==='spacedBar'?count(stations(n('extent'),p('spacing'))*c('perStation'),'pieces'):1;unit=cut*kgm*piecesPerItem;break;
   }
  }
  const unitName=units[row.method]||row.unit;if(!['m','m²','m³','kg','عدد'].includes(unitName))throw Error('Invalid unit');
  return {unit:unitName,perItem:result(unit),quantity:result(unit*quantity),withWaste:result(unit*quantity*(1+waste/100)),cut,kgm,piecesPerItem,pieces:piecesPerItem===null?null:count(piecesPerItem*quantity,'total pieces'),totalLength:meshLength!==null?result(meshLength*quantity):cut===null?null:result(cut*quantity*piecesPerItem)};
 }
 return {calculate,fields,units,labels};
}
module.exports={createExactEngine};
