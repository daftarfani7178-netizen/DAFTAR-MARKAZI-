'use strict';
// User-defined rates only. No assumed official Iranian price list or automatic escalation.
function createPriceBook(){
 const clean=v=>String(v??'').trim().replace(/\s+/g,' ');
 const key=v=>clean(v).normalize('NFKC').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[۰-۹٠-٩]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.includes(d)?'۰۱۲۳۴۵۶۷۸۹'.indexOf(d):'٠١٢٣٤٥٦٧٨٩'.indexOf(d))).toLowerCase();
 const text=(s,max)=>typeof s==='string'&&s.length<=max&&!!clean(s)&&!/[\x00-\x1f]/.test(s);
 const idOk=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v);
 const rate=v=>Number.isSafeInteger(v)&&v>=0;
 const amount=(price,qty)=>{if(!rate(price)||!Number.isFinite(qty)||qty<0||qty>Number.MAX_SAFE_INTEGER/1000)throw Error('مقدار یا نرخ نامعتبر');const total=price*qty;if(!Number.isFinite(total)||total>Number.MAX_SAFE_INTEGER)throw Error('مبلغ خارج از محدوده');return total};
 function validate(raw){
  if(raw===undefined)return {version:1,rows:[]};
  if(!raw||raw.version!==1||!Array.isArray(raw.rows)||raw.rows.length>10000)throw Error('بانک نرخ نامعتبر');
  const ids=new Map(),versions=new Set(),current=new Set(),rows=raw.rows.map(r=>{
   if(!r||!idOk(r.id)||!Number.isSafeInteger(r.revision)||r.revision<1||!text(r.list,120)||!text(r.year,20)||!text(r.code,80)||!text(r.desc,500)||!text(r.unit,40)||!rate(r.price)||typeof r.archived!=='boolean')throw Error('ردیف نرخ نامعتبر');
   const k=JSON.stringify([key(r.list),key(r.year),key(r.code)]),v=JSON.stringify([r.id,r.revision]);
   if(versions.has(v)||(!r.archived&&current.has(k)))throw Error('ردیف نرخ تکراری');
   versions.add(v);if(!r.archived)current.add(k);const group=ids.get(r.id)||{key:k,max:0,active:0};if(group.key!==k)throw Error('شناسه نرخ ناسازگار');group.max=Math.max(group.max,r.revision);if(!r.archived){if(group.active)throw Error('نسخه فعال تکراری');group.active=r.revision}ids.set(r.id,group);
   return {id:r.id,revision:r.revision,list:clean(r.list),year:clean(r.year),code:clean(r.code),desc:clean(r.desc),unit:clean(r.unit),price:r.price,archived:r.archived};
  });
  for(const group of ids.values())if(group.active&&group.active!==group.max)throw Error('نسخه فعال قدیمی');
  return {version:1,rows};
 }
 function put(book,raw,id){
  const data=validate(book),k=JSON.stringify([key(raw.list),key(raw.year),key(raw.code)]),existing=data.rows.filter(r=>JSON.stringify([key(r.list),key(r.year),key(r.code)])===k);
  const previous=existing.sort((a,b)=>b.revision-a.revision)[0];
  if(!previous&&data.rows.some(r=>r.id===id))throw Error('شناسه تکراری');
  const row={...raw,id:previous?.id??id,revision:(previous?.revision??0)+1,archived:false};
  return validate({version:1,rows:[...data.rows.map(r=>r.id===row.id?{...r,archived:true}:r),row]});
 }
 function archive(book,id){const data=validate(book);if(!data.rows.some(r=>r.id===id&&!r.archived))throw Error('ردیف فعال یافت نشد');return validate({version:1,rows:data.rows.map(r=>r.id===id?{...r,archived:true}:r)})}
 function snapshot(book,id,revision,qty,newId){
  const r=validate(book).rows.find(r=>r.id===id&&r.revision===revision&&!r.archived);if(!r)throw Error('نسخه فعال نرخ یافت نشد');
  if(!idOk(newId))throw Error('شناسه آیتم نامعتبر');amount(r.price,qty);
  return {id:newId,desc:r.desc,unit:r.unit,qty,price:r.price,dmPriceRef:{id:r.id,revision:r.revision,list:r.list,year:r.year,code:r.code,price:r.price,unit:r.unit,desc:r.desc}};
 }
 return {validate,put,archive,snapshot,amount,key};
}
module.exports={createPriceBook};
