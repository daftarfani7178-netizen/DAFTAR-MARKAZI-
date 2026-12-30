'use strict';
const {number,round}=require('./project-progress.cjs');
const balance=require('./warehouse-balance.cjs').createWarehouseBalance({
 parseNum:number,round,toEn:s=>s.replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)%16)),
 norm:s=>s.replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u064B-\u065F\u0670]/g,'').replace(/\s+/g,' ').trim().toLowerCase()
});
function stockProject(db,catalog){
 const locations=new Map((catalog?.nodes||[]).map(n=>[n.id,n.parent]));
 const orders=new Map(db.orders.map(o=>[o.id,o.dmProjectRef]));
 function root(ref){
  if(!ref)return null;
  let key=ref.locationId||ref.projectId;
  for(let i=0;i<4&&locations.has(key);i++){
   const parent=locations.get(key);
   if(parent===null)return key===ref.projectId?key:false;
   key=parent;
  }
  return false;
 }
 return (doc,kind)=>{
  const direct=root(doc.dmProjectRef),linked=kind==='arrivals'?root(orders.get(doc.orderId)):null;
  if(direct===false||linked===false||(direct&&linked&&direct!==linked))return false;
  return direct||linked;
 };
}
function materials(report,db,catalog){
 const resolve=stockProject(db,catalog);
 const buckets=new Map(report.projects.map(p=>[p.id,{materials:[],orders:[],arrivals:[],usages:[]}]));
 let missing=0;
 function assign(doc,kind){
  const key=resolve(doc,kind);
  if(!key){missing++;return}
  const bucket=buckets.get(key);
  if(!bucket)return;
  const items=kind==='usages'?[doc]:doc.items;
  const valid=items.filter(x=>String(x.unit||'').trim()&&(x.code||x.name)&&x.qty!=null&&String(x.qty).trim());
  bucket.skipped=(bucket.skipped||0)+items.length-valid.length;
  // Dates are not needed for stock totals. Do not expose source documents to the renderer.
  if(kind==='usages'){if(valid.length)bucket.usages.push({...doc,date:null})}
  else bucket[kind].push({items:valid});
 }
 for(const kind of ['orders','arrivals','usages'])for(const doc of db[kind])assign(doc,kind);
 report.unlinkedStock=missing;
 for(const p of report.projects){
  const bucket=buckets.get(p.id);
  try{p.stock=balance.rows(bucket);p.skipped=bucket.skipped||0}
  catch{p.stock=null}
 }
}
function activities(p){
 return p.contracts.flatMap(c=>(c.rows||[]).filter(r=>r.planned>0).map(r=>({
  key:JSON.stringify([c.id,r.id]),row:r,contract:c
 })));
}
function validateWeights(p,values){
 const keys=new Set(activities(p).map(a=>a.key));
 if(!Array.isArray(values)||values.length!==keys.size||p.contracts.some(c=>c.invalid))throw Error('دامنهٔ فعالیت‌ها تغییر کرده است');
 let sum=0;
 for(const pair of values){
  if(!Array.isArray(pair)||pair.length!==2||!keys.delete(pair[0])||!Number.isFinite(pair[1])||pair[1]<0)
   throw Error('وزن نامعتبر');
  sum+=pair[1];
 }
 if(!(sum>0&&sum<=Number.MAX_SAFE_INTEGER))throw Error('جمع وزن‌ها نامعتبر است');
 return new Map(values);
}
function monthOf(date){
 const raw=typeof date==='object'&&date?[date.jy,date.jm,date.jd].join('/'):String(date||'');
 const match=raw.trim().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)%16)).match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
 if(!match)return null;
 const [,y,m,d]=match.map(Number);
 if(m<1||m>12||d<1||d>(m<=6?31:30))return null;
 return y+'/'+String(m).padStart(2,'0');
}
// Compare every month with today's scope and weights, without adding cumulative snapshots twice.
function timeline(p,entries){
 const periods=p.contracts.flatMap(c=>(c.history||[]).map(s=>({...s,id:c.id,month:monthOf(s.date)})));
 for(const c of p.contracts)delete c.history;
 if(p.contracts.some(c=>c.invalid)||periods.some(s=>!s.month))return null;
 const weights=new Map(entries.map(a=>[a.key,a.row]));
 const total=entries.reduce((v,a)=>v+a.row.weight,0);
 const amount=p.contracts.reduce((v,c)=>v+c.amount,0);
 const done=new Map(),months=new Map();
 let gross=0,earned=0;
 for(const s of periods.sort((a,b)=>a.month.localeCompare(b.month))){
  gross+=s.gross;
  for(const [id,n] of s.quantities){
   const key=JSON.stringify([s.id,id]),row=weights.get(key);
   if(!row||!row.weight)continue;
   const before=done.get(key)||0,after=round(before+n,3);
   const share=v=>Math.max(0,Math.min(1,v/row.planned));
   earned+=row.weight*(share(after)-share(before));
   done.set(key,after);
  }
  months.set(s.month,{month:s.month,gross,financial:amount>0?100*gross/amount:null,
   physical:p.physical==null?null:round(100*earned/total,8)});
 }
 return [...months.values()];
}
function management(p,saved){
 const entries=activities(p);
 let custom;
 p.mode=saved?'manual':'cost';
 if(saved)try{custom=validateWeights(p,saved)}catch{p.mode='stale'}
 const groups=new Map();
 for(const c of p.contracts){
  const key=c.partyId?['party',c.partyId]:['unassigned',c.id];
  const id=JSON.stringify(key);
  if(!groups.has(id))groups.set(id,{name:c.partyId?c.party:c.party+' · '+c.label,contracts:[],gross:0,amount:0,count:0});
  const g=groups.get(id);
  g.contracts.push(c);
  if(c.invalid){g.invalid=true;continue}
  for(const k of ['gross','amount','count'])g[k]+=c[k];
 }
 for(const {row,key} of entries){
  row.weightKey=key;
  row.weight=custom?.get(key)??(p.mode==='cost'?Math.max(0,row.cost):null);
 }
 function physical(contracts){
  if(p.mode==='stale'||contracts.some(c=>c.invalid||!c.rows.some(r=>r.planned>0)))return null;
  let sum=0,earned=0;
  for(const c of contracts)for(const r of c.rows){
   if(!(r.planned>0))continue;
   if(p.mode==='cost'&&!(r.cost>0))return null;
   sum+=r.weight;
   earned+=r.weight*Math.min(1,Math.max(0,r.done/r.planned));
  }
  return sum>0?round(100*earned/sum,8):null;
 }
 p.physical=physical(p.contracts);
 p.trend=timeline(p,entries);
 p.parties=Array.from(groups.values(),({contracts,...g})=>({...g,physical:physical(contracts),size:contracts.length}));
}
module.exports={stockProject,materials,management,validateWeights};
