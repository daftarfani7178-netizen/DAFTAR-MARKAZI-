import {number,cleanDraft,calculateDraft,itemOf,GROUPS} from './total-takeoff-model.js';
export const methods={
 wall:['سطح دیوار','m²','lh'],floor:['کف و سقف','m²','lw'],volume:['حجم','m³','lwh'],
 line:['طول','m','l'],count:['تعداد','عدد',''],mass:['وزن طولی','kg','lk'],
 area:['سطح مستقیم','m²','a'],weight:['وزن مستقیم','kg','k']
};
export const scopes={once:'یک بار',each:'هر تکرار والد',some:'چند تکرار مشخص',group:'کل گروه'};
export const units={m:1,cm:.01,mm:.001};
export const uuid=()=>crypto.randomUUID();
export function blank(parent){
 return {id:uuid(),method:parent?.method||'wall',scale:parent?.scale||'m',n:'1',factor:'1',
 ...(parent?{parent:parent.id,scope:'once'}:{cuts:[],discipline:'نازک‌کاری'})};
}
export function duplicate(row){
 const id=uuid(),copy=structuredClone(row);
 return {...copy,id,origin:row.id,cuts:copy.cuts.map(c=>({...c,id:uuid(),parent:id,origin:c.id}))};
}
function positive(v,label,integer=false){
 const x=number(v,label);
 if(!(x>0)||!Number.isFinite(x)||(integer&&!Number.isSafeInteger(x)))throw Error(label+' معتبر نیست');
 return x;
}
export function piece(r){
 const [label,unit,fields]=methods[r.method]||[],scale=units[r.scale];
 if(!label||typeof scale!=='number')throw Error('روش یا واحد ناشناخته');
 let part=1;
 for(const f of fields)part*=positive(r[f],label)*(f==='k'?1:f==='a'?scale**2:scale);
 const n=positive(r.n,'تعداد مشابه',true),factor=positive(r.factor,'ضریب');
 const gross=part*n*factor;
 if(!Number.isFinite(gross)||gross<=0||(unit==='عدد'&&!Number.isSafeInteger(gross)))throw Error('مقدار نهایی معتبر نیست');
 return {part,n,gross,unit};
}
export function measure(row){
 const m=piece(row),seen=new Set([row.id]);
 let deducted=0;
 const parts=row.cuts.map(c=>{
  if(!c.id||seen.has(c.id)||c.parent!==row.id||!Object.hasOwn(scopes,c.scope))throw Error('ارتباط کسورات نامعتبر است');
  seen.add(c.id);
  const p=piece(c);
  if(p.unit!==m.unit)throw Error('واحد کسری با والد متفاوت است');
  const times=c.scope==='each'?m.n:c.scope==='some'?positive(c.times,'تکرار مشمول',true):1;
  if(times>m.n)throw Error('تکرار مشمول بیش از تعداد مشابه است');
  const value=p.gross*times;
  deducted+=value;return {...p,times,value};
 });
 if(deducted>m.gross+Number.EPSILON*8*m.gross)throw Error('کسورات بیش از ناخالص است');
 return {...m,deducted,net:Math.max(0,m.gross-deducted),parts};
}
export function wallDetailRow(raw){
 const form=cleanDraft(raw),item=itemOf(form.item);
 if(item.method!=='wall')throw Error('انتقال مستقیم فقط برای مدل دیوار است');
 const calculated=calculateDraft(form),row={...blank(),block:form.block,floor:form.floor,unit:form.unit,space:form.space,discipline:GROUPS[item.group],category:'دیوار و بلوک',material:item.label,desc:form.description||item.label,code:form.code||form.specification||item.id,rule:form.reference,note:form.note,l:String(calculated.inputs.length),h:String(calculated.inputs.height),n:String(number(form.identical,'تعداد مشابه')),factor:String(number(form.coefficient,'ضریب')),masonry:{item:item.id,inputs:calculated.inputs,profile:form.profile,components:form.components},cad:form.sources.find(x=>x.kind==='cad'),sources:form.sources};
 if(form.scopedCuts.length){
  for(const c of form.scopedCuts)row.cuts.push({...blank(row),origin:c.id,desc:c.desc,method:'area',a:c.area,n:c.n,factor:c.factor,scope:c.scope,times:c.times});
 }else if(calculated.inputs.deduct)row.cuts.push({...blank(row),desc:'کسری فرم',method:'area',a:String(calculated.inputs.deduct),scope:'each',factor:row.factor});
 measure(row);return row;
}
export function wallDetailMaterials(row){
 const m=measure(row);if(m.unit!=='m²'||!row.masonry)throw Error('برای مصالح دیوار اندازه سطح لازم است');
 return calculateDraft({item:row.masonry.item,inputs:{...row.masonry.inputs,length:m.gross,height:1,deduct:m.deducted},profile:row.masonry.profile,components:row.masonry.components});
}
export const groupKey=(r,u)=>JSON.stringify([r.discipline,r.category,r.code,r.desc,r.material,r.rule,r.method,u]);
export function totals(rows,keys=[],calc=measure){
 const groups=new Map();
 for(const r of rows){
  const m=calc(r),key=JSON.stringify([groupKey(r,m.unit),...keys.map(k=>r[k])]);
  if(!groups.has(key))groups.set(key,{row:r,unit:m.unit,gross:0,deducted:0,net:0,ids:[]});
  const g=groups.get(key);
  for(const k of ['gross','deducted','net'])g[k]+=m[k];
  g.ids.push(r.id);
 }
 return [...groups.values()];
}
export function validate(rows){
 if(!rows.length||rows.length>50000)throw Error('بین ۱ تا ۵۰٬۰۰۰ ردیف وارد کنید');
 const ids=new Set();
 for(const [i,r] of rows.entries()){
  try{
   if(!r.code?.trim()||!r.desc?.trim())throw Error('شماره و شرح آیتم الزامی است');
   for(const x of [r,...r.cuts]){
    if(!x.id||ids.has(x.id))throw Error('شناسه تکراری');
    if(!x.desc?.trim())throw Error('شرح کسری الزامی است');
    ids.add(x.id);
   }
   measure(r);
  }catch(e){throw Error('ردیف '+(i+1)+' · '+e.message)}
 }
}
export function compare(rows,previous=[]){
 const old=new Map(previous.map(r=>[r.id,r])),changes=[];
 for(const r of rows){
  const before=old.get(r.id);old.delete(r.id);
  if(!before||JSON.stringify(before)!==JSON.stringify(r))changes.push([before?'ویرایش':'افزوده',r,before]);
 }
 for(const r of old.values())changes.push(['حذف',null,r]);
 return changes;
}
export function approve(project,expected){
 if(!project.draft||project.history.length!==expected)throw Error('نسخه تغییر کرده است');
 const rows=project.draft;validate(rows);
 if(!compare(rows,project.history.at(-1)?.rows).length)throw Error('تغییری در نسخه ایجاد نشده است');
 return {...project,draft:null,history:[...project.history,{id:uuid(),revision:expected+1,time:new Date().toISOString(),rows:structuredClone(rows)}]};
}
export function report(project,version,rows,keys){
 validate(rows);
 const out=[['پروژه','نسخه','بلوک','طبقه','واحد','فضا','رشته','گروه','کد','شرح','مصالح','قاعده','والد','شناسه','نوع','روش','واحد ورودی','طول','عرض','ارتفاع','مقدار مستقیم','تعداد','ضریب','دامنه','تکرار','واحد','جزء','ناخالص','کسورات','خالص','یادداشت','نقشه','هندسه']];
 for(const r of rows){
  const m=measure(r);
  for(const [i,x] of [r,...r.cuts].entries()){
   const p=i?m.parts[i-1]:m,f=methods[x.method][2];
   const val=k=>f.includes(k)?number(x[k],k):'';
   out.push([project,version,r.block,r.floor,r.unit,r.space,r.discipline,r.category,r.code,x.desc,r.material,r.rule,x.parent,x.id,i?'کسری':'اندازه',methods[x.method][0],x.scale,val('l'),val('w'),val('h'),val('a')||val('k'),p.n,number(x.factor,'ضریب'),scopes[x.scope],p.times,p.unit,p.part,p.gross,i?p.value:m.deducted,i?'':m.net,x.note,x.cad?.drawing,x.cad?.handles?.join(',')].map(v=>v??''));
  }
 }
 for(const g of totals(rows,keys)){
  const r=g.row,a=Array(out[0].length).fill('');
  a.splice(0,12,project,version,...['block','floor','unit','space'].map(k=>keys.includes(k)?r[k]||'':''),r.discipline||'',r.category||'',r.code,r.desc,r.material||'',r.rule||'');
  a[14]='جمع';a[25]=g.unit;a[27]=g.gross;a[28]=g.deducted;a[29]=g.net;out.push(a);
 }
 return out;
}
