'use strict';
// No inferred conversion: a code in kg is not the same stock quantity as that code in tonnes.
function createWarehouseBalance(U){
 const norm=v=>U.norm(String(v??''));
 const code=v=>U.toEn(String(v??'')).trim();
 const unit=v=>norm(v).normalize('NFKC').replace(/ي/g,'ی').replace(/ك/g,'ک');
 const identity=(c,n,s)=>code(c)?['code',code(c)]:['name',norm(n),norm(s)];
 const key=(c,n,s,u)=>JSON.stringify([...identity(c,n,s),unit(u)]);
 function rows(db,filters={}){
  const map=new Map();
  function ensure(it){
   const k=key(it.code,it.name,it.spec,it.unit);
   if(!map.has(k))map.set(k,{key:k,code:code(it.code),name:it.name||'',spec:it.spec||'',unit:it.unit||'',category:it.category||'',ordered:0,arrived:0,consumed:0,lastDate:'',lastSource:''});
   const r=map.get(k);if(!r.category&&it.category)r.category=it.category;return r;
  }
  function add(it,field,date,source){
   const r=ensure(it),qty=U.parseNum(it.qty);
   if(!Number.isFinite(qty))throw Error('مقدار مصالح نامعتبر');
   const sum=U.round(r[field]+qty,3);
   if(!Number.isFinite(sum)||Math.abs(sum)>Number.MAX_SAFE_INTEGER/1000)throw Error('مقدار مصالح خارج از محدوده');
   r[field]=sum;
   if(date&&(!r.lastDate||U.jJDN(date)>=U.jJDN(r.lastDate))){r.lastDate=date;r.lastSource=source}
  }
  db.materials.forEach(ensure);
  for(const o of db.orders)for(const it of o.items||[])add(it,'ordered',o.date,'سفارش');
  for(const a of db.arrivals)for(const it of a.items||[])add(it,'arrived',a.date,'ورود');
  for(const it of db.usages)add(it,'consumed',it.date,'مصرف');
  let out=[...map.values()].map(r=>({...r,onSite:U.round(r.arrived-r.consumed,3),remaining:U.round(r.ordered-r.arrived,3),status:r.ordered>0?(r.ordered-r.arrived<=0?'تکمیل':r.arrived>0?'در جریان':'در انتظار'):r.arrived>0?'ورود بدون سفارش':'بدون سفارش'}));
  if(filters.q){const q=norm(filters.q),c=code(filters.q);out=out.filter(r=>norm(r.name).includes(q)||norm(r.spec).includes(q)||r.code.includes(c))}
  if(filters.category)out=out.filter(r=>r.category===filters.category);
  if(filters.status)out=out.filter(r=>r.status===filters.status);
  return out.sort((a,b)=>String(a.name).localeCompare(String(b.name),'fa')||String(a.unit).localeCompare(String(b.unit),'fa'));
 }
 function stock(db,name,spec,c,u){
  // An explicit unit is mandatory for a meaningful quantity.
  if(!unit(u)||(!code(c)&&!norm(name)))return null;
  return rows(db).find(r=>r.key===key(c,name,spec,u))?.onSite??0;
 }
 return {rows,stock,key};
}
module.exports={createWarehouseBalance};
