'use strict';
function mapAttributeRows(raw,config){
 if(!raw||!Array.isArray(raw.blocks)||raw.blocks.length>512||typeof raw.documentId!=='string'||!/^[A-Fa-f0-9]{64}$/.test(raw.documentId)||typeof raw.drawing!=='string')throw Error('اطلاعات نقشه نامعتبر است.');
 if(raw.drawingKey!==undefined&&!/^[A-Fa-f0-9]{64}$/.test(raw.drawingKey))throw Error('شناسه پایدار نقشه نامعتبر است.');
 const unit=config.lengthUnit;if(!['mm','cm','m'].includes(unit))throw Error('واحد طول Attribute را تعیین کنید.');
 const multiplier={mm:.001,cm:.01,m:1}[unit];
 const digits=s=>String(s??'').trim().replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/٫/g,'.');
 function numeric(v,field){const s=digits(v);if(!/^\d+(?:\.\d+)?$/.test(s)||!Number.isFinite(Number(s))||Number(s)<=0)throw Error(field+' نامعتبر است؛ عدد و واحد را بررسی کنید.');return Number(s)}
 const seen=new Set(),rows=[],errors=[];
 for(const b of raw.blocks){try{
  const handle=String(b.handle).toUpperCase();if(!/^[A-F0-9]{1,32}$/.test(handle)||seen.has(handle))throw Error('شناسه تکراری یا نامعتبر');seen.add(handle);
  const tags=new Map(Object.entries(b.attributes).map(([k,v])=>[k.toUpperCase(),v]));const read=k=>config[k]?String(tags.get(String(config[k]).toUpperCase())??'').trim():'';
  const diameter=numeric(read('diameter'),'قطر (mm)'),cut=numeric(read('length'),'طول برش')*multiplier,qty=config.quantity?numeric(read('quantity'),'تعداد'):1;
  if(!Number.isSafeInteger(qty))throw Error('تعداد باید صحیح باشد.');
  const mark=read('mark'),member=read('member'),label=read('label')||b.name;
  rows.push({model:config.model,method:'bar',label,member,mark,shape:read('shape'),reference:read('reference')||config.reference||raw.drawing,source:'site',unit:'kg',count:qty,waste:0,data:{diameter,cut,mass:0},origin:{documentId:raw.documentId.toUpperCase(),handle,...(raw.drawingKey?{drawingKey:raw.drawingKey.toUpperCase()}: {})}});
 }catch(e){errors.push({handle:b.handle,error:e.message})}}
 return {rows,errors};
}
module.exports={mapAttributeRows};
