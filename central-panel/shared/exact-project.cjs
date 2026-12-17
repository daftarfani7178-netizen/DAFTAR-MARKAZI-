'use strict';
function createProjectTools(engine,catalog){
 const str=(v,max=240)=>{if(typeof v!=='string'||v.length>max)throw Error('Invalid text');return v};
 const modelIds=new Set(catalog.map(x=>x.id));
 const canonical=value=>value.normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d\s]+/gu,' ').trim().toLowerCase();
 const alternatives={
  metalDeck:[['ورق عرشه (با همپوشانی مصوب)','تعداد ورق بر اساس عرض مفید']],
  cobiax:[['ماژول حفره‌ساز','حفره‌ساز با نوع و حجم واقعی']],
  roofix:[['قالب ماندگار روفیکس','تعداد ورق روفیکس بر اساس عرض مفید','وزن قالب ماندگار با جرم واحد محصول']],
  hollowCore:[['پانل پیش‌ساخته','تعداد پانل با عرض مفید'],['گروت درز','گروت درز طولی']],
  foundPileCap:[['بتن شمع','بتن شمع بر اساس قطر و طول']],
 };
 function conflictingRow(rows,row,editing=-1){
  const label=canonical(row.label), group=alternatives[row.model]?.find(labels=>labels.some(x=>canonical(x)===label));
  const scope=['member','mark','reference'];
  return rows.findIndex((old,i)=>{
   if(i===editing)return false;
   if(row.origin&&old.origin)return row.origin.handle===old.origin.handle&&(row.origin.documentId===old.origin.documentId||Boolean(row.origin.drawingKey&&old.origin.drawingKey===row.origin.drawingKey));
   if(old.model!==row.model||!scope.every(k=>canonical(old[k])===canonical(row[k])))return false;
   const previous=canonical(old.label);
   if(group?.some(x=>canonical(x)===previous))return true;
   return previous===label&&old.source===row.source&&old.unit===row.unit
    &&(canonical(row.mark)!==''||canonical(row.member)!==''||old.method===row.method&&JSON.stringify(old.data)===JSON.stringify(row.data));
  });
 }
 function normalize(row){
  if(!row||!modelIds.has(row.model)||!Object.hasOwn(engine.fields,row.method))throw Error('Invalid model or method');
  const data={};for(const [key] of engine.fields[row.method]){const v=row.data?.[key];if((typeof v!=='string'&&typeof v!=='number')||String(v).length>(key==='bends'?240:64))throw Error('Invalid field');data[key]=v}
  const out={model:row.model,method:row.method,label:str(row.label),member:str(row.member),mark:str(row.mark),shape:str(row.shape),reference:str(row.reference),source:row.source,unit:row.unit,count:row.count,waste:row.waste,data};
  if(row.origin!==undefined){if(!row.origin||! /^[A-F0-9]{64}$/.test(row.origin.documentId)||! /^[A-F0-9]{1,32}$/.test(row.origin.handle))throw Error('Invalid CAD origin');if(row.origin.drawingKey!==undefined&&!/^[A-F0-9]{64}$/.test(row.origin.drawingKey))throw Error('Invalid drawing identity');out.origin={documentId:row.origin.documentId,handle:row.origin.handle,...(row.origin.drawingKey?{drawingKey:row.origin.drawingKey}:{})}}
  if(!out.label.trim()||!out.reference.trim()||!['site','factory'].includes(out.source))throw Error('Required label, drawing reference or source');
  const r=engine.calculate(out);out.unit=r.unit;return out;
 }
 function parse(raw){
  if(!raw||raw.version!==1||!Array.isArray(raw.rows)||raw.rows.length>2000)throw Error('Invalid project');
  const out={version:1,name:str(raw.name),rows:raw.rows.map(normalize)};
  if(raw.dmProjectRef!==undefined){const r=raw.dmProjectRef;if(!r||!/^[a-f0-9-]{36}$/.test(r.projectId)||r.locationId!==r.projectId)throw Error('Invalid project reference');out.dmProjectRef={projectId:r.projectId,locationId:r.locationId}}return out;
 }
 function totals(rows){
  const sums=new Map();for(const row of rows){const r=engine.calculate(row),diameter=r.kgm===null?null:Number(row.data.diameter),key=JSON.stringify([row.label,row.source,r.unit,diameter,r.kgm]);const old=sums.get(key)||{label:row.label,source:row.source,unit:r.unit,diameter,kgm:r.kgm,quantity:0,withWaste:0};old.quantity+=r.quantity;old.withWaste+=r.withWaste;if(!Number.isFinite(old.quantity)||!Number.isFinite(old.withWaste))throw Error('Total overflow');sums.set(key,old)}return [...sums.values()];
 }
 function table(p){
  const headers=['پروژه','مدل','قلم','عضو','پوز','شکل','مرجع نقشه','منبع','روش','قطر mm','تعداد تکرار','تعداد قطعه/شاخه','پرت درصد','واحد','مقدار واحد','مقدار خالص','مقدار با پرت','طول برش m','kg/m','طول کل m','ورودی‌ها'];
  const data=p.rows.map(row=>{const r=engine.calculate(row);return [p.name,row.model,row.label,row.member,row.mark,row.shape,row.reference,row.source,row.method,r.kgm===null?null:Number(row.data.diameter),Number(row.count),r.pieces,Number(row.waste),r.unit,r.perItem,r.quantity,r.withWaste,r.cut,r.kgm,r.totalLength,JSON.stringify(row.data)]});
  return [headers,...data];
 }
 function bbsTable(p){
  const groups=new Map();for(const row of p.rows){const r=engine.calculate(row);if(r.kgm===null||r.totalLength===null)continue;const key=JSON.stringify([Number(row.data.diameter),r.kgm,row.source]);const old=groups.get(key)||{dia:Number(row.data.diameter),mass:r.kgm,source:row.source,pieces:0,length:0,weight:0,waste:0};old.pieces+=r.pieces;old.length+=r.totalLength;old.weight+=r.quantity;old.waste+=r.withWaste;groups.set(key,old)}
  return [['قطر mm','جرم واحد kg/m','منبع','تعداد شاخه','طول کل m','وزن خالص kg','وزن با پرت kg'],...[...groups.values()].sort((a,b)=>a.dia-b.dia).map(r=>[r.dia,r.mass,r.source==='site'?'کارگاه':'کارخانه',r.pieces,r.length,r.weight,r.waste])];
 }
 function sourceTable(p){return [['پوز','شرح','مرجع','شناسه جلسه نقشه','شناسه پایدار مسیر','Handle'],...p.rows.filter(r=>r.origin).map(r=>[r.mark,r.label,r.reference,r.origin.documentId,r.origin.drawingKey||'',r.origin.handle])]}
 function csv(p){const safe=v=>{let s=String(v??'');if(typeof v==='string'&&(/^\s*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s)))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};return '\ufeff'+table(p).map(row=>row.map(safe).join(',')).join('\r\n')}
 function summaryTable(p){return [['قلم','منبع','واحد','قطر mm','kg/m','مقدار خالص','مقدار با پرت'],...totals(p.rows).map(r=>[r.label,r.source,r.unit,r.diameter,r.kgm,r.quantity,r.withWaste])]}
 return {normalize,parse,totals,csv,table,summaryTable,bbsTable,sourceTable,conflictingRow};
}
module.exports={createProjectTools};
