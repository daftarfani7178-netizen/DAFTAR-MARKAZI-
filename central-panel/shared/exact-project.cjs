'use strict';
function createProjectTools(engine,catalog){
 const str=(v,max=240)=>{if(typeof v!=='string'||v.length>max)throw Error('Invalid text');return v};
 const modelIds=new Set(catalog.map(x=>x.id));
 function normalize(row){
  if(!row||!modelIds.has(row.model)||!Object.hasOwn(engine.fields,row.method))throw Error('Invalid model or method');
  const data={};for(const [key] of engine.fields[row.method]){const v=row.data?.[key];if((typeof v!=='string'&&typeof v!=='number')||String(v).length>(key==='bends'?240:64))throw Error('Invalid field');data[key]=v}
  const out={model:row.model,method:row.method,label:str(row.label),member:str(row.member),mark:str(row.mark),shape:str(row.shape),reference:str(row.reference),source:row.source,unit:row.unit,count:row.count,waste:row.waste,data};
  if(!out.label.trim()||!out.reference.trim()||!['site','factory'].includes(out.source))throw Error('Required label, drawing reference or source');
  const r=engine.calculate(out);out.unit=r.unit;return out;
 }
 function parse(raw){
  if(!raw||raw.version!==1||!Array.isArray(raw.rows)||raw.rows.length>2000)throw Error('Invalid project');
  return {version:1,name:str(raw.name),rows:raw.rows.map(normalize)};
 }
 function totals(rows){
  const sums=new Map();for(const row of rows){const r=engine.calculate(row),diameter=r.cut===null?null:Number(row.data.diameter),key=JSON.stringify([row.label,row.source,r.unit,diameter,r.kgm]);const old=sums.get(key)||{label:row.label,source:row.source,unit:r.unit,diameter,kgm:r.kgm,quantity:0,withWaste:0};old.quantity+=r.quantity;old.withWaste+=r.withWaste;if(!Number.isFinite(old.quantity)||!Number.isFinite(old.withWaste))throw Error('Total overflow');sums.set(key,old)}return [...sums.values()];
 }
 function table(p){
  const headers=['پروژه','مدل','قلم','عضو','پوز','شکل','مرجع نقشه','منبع','روش','قطر mm','تعداد تکرار','تعداد قطعه/شاخه','پرت درصد','واحد','مقدار واحد','مقدار خالص','مقدار با پرت','طول برش m','kg/m','طول کل m','ورودی‌ها'];
  const data=p.rows.map(row=>{const r=engine.calculate(row);return [p.name,row.model,row.label,row.member,row.mark,row.shape,row.reference,row.source,row.method,r.cut===null?null:Number(row.data.diameter),Number(row.count),r.pieces,Number(row.waste),r.unit,r.perItem,r.quantity,r.withWaste,r.cut,r.kgm,r.totalLength,JSON.stringify(row.data)]});
  return [headers,...data];
 }
 function csv(p){const safe=v=>{let s=String(v??'');if(typeof v==='string'&&(/^\s*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s)))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};return '\ufeff'+table(p).map(row=>row.map(safe).join(',')).join('\r\n')}
 function summaryTable(p){return [['قلم','منبع','واحد','قطر mm','kg/m','مقدار خالص','مقدار با پرت'],...totals(p.rows).map(r=>[r.label,r.source,r.unit,r.diameter,r.kgm,r.quantity,r.withWaste])]}
 return {normalize,parse,totals,csv,table,summaryTable};
}
module.exports={createProjectTools};
