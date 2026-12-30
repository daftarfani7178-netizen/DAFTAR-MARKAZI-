'use strict';
const projects=require('./contract-projects.cjs').createProjectModel();
function number(value){
 const s=String(value??'').trim().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)%16))
  .replace(/٫/g,'.').replace(/−/g,'-');
 if(s&&!/^[+-]?(?:(?:\d{1,3}([٬،,])\d{3}(?:\1\d{3})*|\d+)(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s))throw Error('قالب عدد نامعتبر است');
 const n=Number(s.replace(/[٬،,]/g,''));
 if(!Number.isFinite(n)||Math.abs(n)>Number.MAX_SAFE_INTEGER)throw Error('مقدار نامعتبر');
 return n;
}
const round=(v,d=0)=>number(Math.round((v+Number.EPSILON)*10**d)/10**d);
const finance=require('./statement-finance.cjs').createStatementFinance({parseNum:number,round});
function ambiguousContracts(db){
 const ambiguous=new Set(),ids=new Set(),owners=new Map();
 for(const c of db.contracts){
  if(!c.id||ids.has(c.id))ambiguous.add(c.id);
  ids.add(c.id);
 }
 for(const s of db.statements){
  if(!s.id)continue;
  if(owners.has(s.id)){
   ambiguous.add(owners.get(s.id));
   ambiguous.add(s.contractId);
  }
  owners.set(s.id,s.contractId);
 }
 return ambiguous;
}
function summarize(c,periods){
 const amount=(c.addenda||[]).reduce((v,a)=>number(v+number(a.amountDelta)),number(c.amount));
 // Use the same effective quantity calculation as the contract editor, including future amendments.
 const rows=new Map();
 for(const r of finance.period(c,{seq:Number.MAX_SAFE_INTEGER,riz:[]})){
  if(!r.item.id||rows.has(r.item.id))throw Error('شناسه ردیف نامعتبر');
  rows.set(r.item.id,{id:r.item.id,cost:r.contractAmount,label:r.item.desc,unit:r.item.unit,planned:r.contractQty,done:0,takeoff:null});
 }
 let gross=0;
 const history=[],sequences=new Set();
 for(const st of periods){
  const sequence=number(st.seq||st.no);
  if(!Number.isSafeInteger(sequence)||sequence<1||sequences.has(sequence))throw Error('شماره دوره نامعتبر یا تکراری است');
  sequences.add(sequence);
  const seen=new Set();
  const period={date:st.date,gross:0,quantities:[]};
  if(st.dmApprovedPeriod?.version===1&&!Array.isArray(st.dmApprovedPeriod.rows))throw Error('نسخه ناقص');
  for(const r of finance.period(c,st)){
   const target=rows.get(r.item.id);
   if(!target||seen.has(r.item.id)||target.unit!==r.item.unit||r.qty==null||r.approved==null||!String(r.approved).trim()||!String(r.qty).trim())throw Error('مغایرت ردیف');
   seen.add(r.item.id);
   target.done=round(target.done+number(r.qty),3);
   gross=number(gross+number(r.approved));
   period.gross+=number(r.approved);
   if(number(r.qty))period.quantities.push([r.item.id,number(r.qty)]);
  }
  history.push(period);
  for(const line of st.riz||[]){
   if(!line.itemId)continue;
   const target=rows.get(line.itemId);
   if(!target)throw Error('ردیف نامشخص');
   if(line.dmTakeoffRef?.quantity!=null)
    target.takeoff=round((target.takeoff||0)+number(line.dmTakeoffRef.quantity),3);
  }
 }
 return {amount,gross,history,count:periods.length,rows:Array.from(rows.values())};
}
function projectProgress(db){
 const catalog=projects.validate(db.dmProjects);
 const ambiguous=ambiguousContracts(db);
 const nodes=new Map(catalog.nodes.map(n=>[n.id,n]));
 const list=new Map(catalog.nodes.filter(n=>n.parent===null&&!n.archived).map(p=>[p.id,{id:p.id,name:p.name,contracts:[]}]));
 const parties=new Map((db.contractors||[]).map(x=>[x.id,x.name||x.company||[x.firstName,x.lastName].filter(Boolean).join(' ')]));
 const periods=new Map();
 for(const s of db.statements)if(s.status==='approved'){
  if(!periods.has(s.contractId))periods.set(s.contractId,[]);
  periods.get(s.contractId).push(s);
 }
 let unlinked=0;
 for(const c of db.contracts){
  if(!['signed','approved'].includes(c.status))continue;
  const ref=c.dmProjectRef,p=list.get(ref?.projectId);
  if(!p){if(!ref?.projectId||!nodes.get(ref.projectId)?.archived)unlinked++;continue}
  const item={id:c.id,partyId:c.contractorId||null,party:parties.get(c.contractorId)||'پیمانکار نامشخص',label:[c.no,c.subject].filter(Boolean).join(' · ')||'قرارداد بدون عنوان'};
  try{
   const path=[];
   for(let n=nodes.get(ref.locationId||p.id);n;n=nodes.get(n.parent))path.unshift(n);
   if(path[0]?.id!==p.id||ambiguous.has(c.id))throw Error('مرجع نامعتبر');
   item.location=path.slice(1).map(n=>n.name).join(' / ');
   Object.assign(item,summarize(c,periods.get(c.id)||[]));
  }catch{item.invalid=true}
  p.contracts.push(item);
 }
 return {projects:[...list.values()],unlinked};
}
module.exports={projectProgress,number,round,ambiguousContracts};
