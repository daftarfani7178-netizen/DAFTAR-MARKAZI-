'use strict';
const projects=require('./contract-projects.cjs').createProjectModel();
function number(value){
 const s=String(value??'').replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)%16))
  .replace(/[٬،,\s]/g,'').replace(/٫/g,'.').replace(/−/g,'-');
 const n=Number(s);
 if(!Number.isFinite(n)||Math.abs(n)>Number.MAX_SAFE_INTEGER)throw Error('مقدار نامعتبر');
 return n;
}
const round=(v,d=0)=>number(Math.round((v+Number.EPSILON)*10**d)/10**d);
const finance=require('./statement-finance.cjs').createStatementFinance({parseNum:number,round});
function summarize(c,periods){
 const amount=(c.addenda||[]).reduce((v,a)=>number(v+number(a.amountDelta)),number(c.amount));
 // Use the same effective quantity calculation as the contract editor, including future amendments.
 const rows=new Map();
 for(const r of finance.period(c,{seq:Number.MAX_SAFE_INTEGER,riz:[]})){
  if(!r.item.id||rows.has(r.item.id))throw Error('شناسه ردیف نامعتبر');
  rows.set(r.item.id,{label:r.item.desc,unit:r.item.unit,planned:r.contractQty,done:0,takeoff:null});
 }
 let gross=0;
 for(const st of periods){
  if(st.dmApprovedPeriod?.version===1&&!Array.isArray(st.dmApprovedPeriod.rows))throw Error('نسخه ناقص');
  for(const r of finance.period(c,st)){
   const target=rows.get(r.item.id);
   if(!target||target.unit!==r.item.unit||r.qty==null||r.approved==null)throw Error('مغایرت ردیف');
   target.done=round(target.done+number(r.qty),3);
   gross=number(gross+number(r.approved));
  }
  for(const line of st.riz||[]){
   if(!line.itemId)continue;
   const target=rows.get(line.itemId);
   if(!target)throw Error('ردیف نامشخص');
   if(line.dmTakeoffRef?.quantity!=null)
    target.takeoff=round((target.takeoff||0)+number(line.dmTakeoffRef.quantity),3);
  }
 }
 return {amount,gross,count:periods.length,rows:Array.from(rows.values())};
}
function projectProgress(db){
 const catalog=projects.validate(db.dmProjects);
 const list=new Map(projects.children(catalog,null).map(p=>[p.id,{id:p.id,name:p.name,contracts:[]}]));
 const periods=new Map();
 for(const s of db.statements)if(s.status==='approved'){
  if(!periods.has(s.contractId))periods.set(s.contractId,[]);
  periods.get(s.contractId).push(s);
 }
 let unlinked=0;
 for(const c of db.contracts){
  if(!['signed','approved'].includes(c.status))continue;
  const ref=c.dmProjectRef,p=list.get(ref?.projectId);
  if(!p){if(!ref?.projectId||!catalog.nodes.some(n=>n.id===ref.projectId&&n.archived))unlinked++;continue}
  const item={id:c.id,label:[c.no,c.subject].filter(Boolean).join(' · ')||'قرارداد بدون عنوان'};
  try{
   const path=projects.chain(catalog,ref.locationId||p.id);
   if(path[0]?.id!==p.id||!c.id)throw Error('مرجع نامعتبر');
   item.location=path.slice(1).map(n=>n.name).join(' / ');
   Object.assign(item,summarize(c,periods.get(c.id)||[]));
  }catch{item.invalid=true}
  p.contracts.push(item);
 }
 return {projects:[...list.values()],unlinked};
}
module.exports={projectProgress};
