// Display preferences never alter canonical stored geometry, source references or reports.
export const UNIT_OPTIONS=Object.freeze({
 length:[['m','متر',1],['cm','سانتی‌متر',.01],['mm','میلی‌متر',.001]],
 area:[['m²','مترمربع',1],['cm²','سانتی‌مترمربع',.0001],['mm²','میلی‌مترمربع',.000001]],
 volume:[['m³','مترمکعب',1],['cm³','سانتی‌مترمکعب',.000001],['mm³','میلی‌مترمکعب',.000000001],['L','لیتر',.001]],
 mass:[['kg','کیلوگرم',1],['g','گرم',.001],['t','تن',1000]],
 liquid:[['L','لیتر',1],['mL','میلی‌لیتر',.001]],
 angle:[['deg','درجه',1],['rad','رادیان',180/Math.PI]]
});
const extraLength=[['dm','دسی‌متر',.1],['km','کیلومتر',1000],['in','اینچ',.0254],['ft','فوت',.3048],['yd','یارد',.9144],['mi','مایل',1609.344]];
export const cadUnits=mode=>mode==='area'?[...UNIT_OPTIONS.area,...extraLength.map(([id,label,n])=>[id+'²',label+' مربع',n*n]),['a','آر',100],['ha','هکتار',10000],['acre','ایکر',4046.8564224]]:[...UNIT_OPTIONS.length,...extraLength];
export function fieldUnits(draft,spec,prefs){
 const override=draft.cadUnits?.[spec.key];
 if(!override)return prefs;
 const kind=spec.unit==='m²'?'area':'length';
 return cadUnits(kind).some(([id])=>id===override)?{...prefs,override,kind}:prefs;
}
const base={m:'length','m²':'area','m³':'volume',kg:'mass',L:'liquid',deg:'angle'};
export function cleanUnits(raw){const prefs={};for(const [kind,options] of Object.entries(UNIT_OPTIONS))prefs[kind]=options.some(o=>o[0]===raw?.[kind])?raw[kind]:options[0][0];prefs.cad=['','.001','.01','1'].includes(raw?.cad)?raw.cad:'';return prefs}
export function displayUnit(unit,prefs){if(prefs?.override&&base[unit]===prefs.kind){
 const selected=cadUnits(prefs.kind).find(([id])=>id===prefs.override);
 if(selected)return {unit:selected[0],factor:selected[2]};
}const clean=cleanUnits(prefs);const part=s=>{const k=base[s];return k?UNIT_OPTIONS[k].find(o=>o[0]===clean[k]):[s,s,1]};const [a,b]=String(unit).split('/'),x=part(a),y=b?part(b):null;return {unit:y?x[0]+'/'+y[0]:x[0],factor:y?x[2]/y[2]:x[2]}}
const normalize=s=>String(s??'').trim().replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace('٫','.');
function scale(raw,factor){const text=normalize(raw);if(!text||factor===1)return String(raw??'');if(!/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text))return String(raw??'');const n=Number(text)*factor;if(!Number.isFinite(n))return 'نامعتبر';return String(Number(n.toPrecision(15)))}
export const inputToCanonical=(value,unit,prefs)=>scale(value,displayUnit(unit,prefs).factor);
export const inputFromCanonical=(value,unit,prefs)=>scale(value,1/displayUnit(unit,prefs).factor);
export function quantityDisplay(q,prefs){const d=displayUnit(q.unit,prefs);return {...q,unit:d.unit,value:q.value/d.factor}}

export function formatQuantity(n){return new Intl.NumberFormat('fa-IR',n!==0&&Math.abs(n)<1e-9?{notation:'scientific',maximumFractionDigits:3}:{maximumFractionDigits:n!==0&&Math.abs(n)<.01?9:2}).format(n)}
