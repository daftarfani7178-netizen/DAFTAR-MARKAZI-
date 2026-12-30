'use strict';
// Preserve the existing period-entry model, contractual percentages and Rial currency.
// Correct zero dimensions, per-period rounding, and cumulative-vs-current period arithmetic.
function createStatementFinance(U){
 const blank=v=>v===undefined||v===null||v==='';
 const parse=v=>{const n=U.parseNum(v);if(!Number.isFinite(n))throw Error('عدد صورت‌وضعیت نامعتبر');return n};
 const round=(v,d=0)=>{const n=U.round(v,d);if(!Number.isFinite(n)||Math.abs(n)>Number.MAX_SAFE_INTEGER)throw Error('مبلغ یا مقدار خارج از محدوده');return n};
 const seq=s=>parse(s.seq||s.no);
 function rizQty(row){
  const a=['count','len','wid','hgt','coef'].map(k=>row[k]);
  if(a.every(blank))return 0;
  const n=a.reduce((n,v)=>n*(blank(v)?1:parse(v)),1);
  if(!Number.isFinite(n))throw Error('مقدار متره نامعتبر');return n;
 }
 function effectiveQty(c,it,n){
  const changes=(c.addenda||[]).map(a=>a.dmQuantity).filter(x=>x?.itemId===it.id&&x.fromSeq<=n);
  if(!changes.length)return parse(it.qty);
  const q=round(changes.reduce((v,x)=>v+parse(x.delta),parse(it.qty)),3);
  if(q<0)throw Error('مقدار قرارداد نمی‌تواند منفی شود');
  return q;
 }
 function amendment(c,it,statements,delta){
  const locked=statements.filter(x=>x.contractId===c.id&&x.status!=='draft');
  const fromSeq=1+locked.reduce((n,x)=>Math.max(n,seq(x)),0);
  const before=effectiveQty(c,it,fromSeq);
  delta=round(parse(delta),3);
  if(!delta||!Number.isSafeInteger(fromSeq))throw Error('تغییر مقدار معتبر وارد کنید');
  const after=round(before+delta,3);
  if(after<0)throw Error('مقدار قرارداد نمی‌تواند منفی شود');
  const price=parse(it.price);
  return {before,after,dmQuantity:{itemId:it.id,fromSeq,delta},amountDelta:round(after*price)-round(before*price)};
 }
 function approvedRows(st){
  const rows=st.dmApprovedPeriod.rows,seen=new Set();
  if(!Array.isArray(rows))throw Error('ردیف‌های نسخه تأییدشده ناقص است');
  for(const row of rows){
   const id=row?.item?.id;
   if(!id||seen.has(id))throw Error('شناسه ردیف تأییدشده نامعتبر یا تکراری است');
   seen.add(id);
   for(const k of ['qty','approved','claimed']){
    if(k==='claimed'&&row[k]===undefined)continue;
    if(!Number.isFinite(row[k])||Math.abs(row[k])>Number.MAX_SAFE_INTEGER)
     throw Error('مقدار یا مبلغ نسخه تأییدشده نامعتبر است');
   }
  }
  return rows;
 }
 function checkPeriods(contract,list){
  const ids=new Set(),numbers=new Set();
  for(const s of list)if(s.contractId===contract.id&&s.status==='approved'){
   const n=seq(s);
   if((s.id&&ids.has(s.id))||!Number.isSafeInteger(n)||n<1||numbers.has(n))
    throw Error('شماره یا شناسه صورت‌وضعیت تأییدشده نامعتبر یا تکراری است');
   ids.add(s.id);numbers.add(n);
  }
 }
 function period(contract,st){
  if(st.status==='approved' && st.dmApprovedPeriod?.version===1)
   return structuredClone(approvedRows(st));
  const qty=new Map();
  for(const r of st.riz||[])if(r.itemId)qty.set(r.itemId,(qty.get(r.itemId)||0)+rizQty(r));
  return (contract.items||[]).map(it=>{
   const q=round(qty.get(it.id)||0,3),price=parse(it.price),claimed=round(q*price),ov=st.overrides?.[it.id]?.approved;
   return {item:it,qty:q,price,claimed,approved:blank(ov)?claimed:round(parse(ov)),contractQty:effectiveQty(contract,it,seq(st)),contractAmount:round(effectiveQty(contract,it,seq(st))*price)};
  });
 }
 function calc(contract,st,list){
  checkPeriods(contract,list);
  if(st.status==='approved' && st.dmApprovedPeriod?.version===1){approvedRows(st);return structuredClone(st.dmApprovedPeriod)}
  const rows=period(contract,st),prior=list.filter(x=>x.contractId===contract.id&&x.id!==st.id&&x.status==='approved'&&seq(x)<seq(st)).sort((a,b)=>seq(a)-seq(b)),byItem=new Map(rows.map(r=>[r.item.id,{qty:0,approved:0}]));
  const pay=contract.pay||{},d=st.deductions||{},advance=Math.max(0,parse(pay.advance)),recPct=Math.max(0,parse(pay.advanceRecoveryPct));
  let recovered=0;
  for(const p of prior){
   let gross=0;
   for(const row of period(contract,p)){const prev=byItem.get(row.item.id);if(!prev)throw Error("ردیف تأییدشده از قرارداد حذف شده است");prev.qty=round(prev.qty+row.qty,3);prev.approved=round(prev.approved+row.approved);gross=round(gross+row.approved)}
   const previousRecovery=p.dmApprovedPeriod?.version===1?parse(p.dmApprovedPeriod.advanceRecovery):Math.min(Math.max(0,round(gross*recPct/100)),Math.max(0,advance-recovered));
   recovered=round(recovered+previousRecovery);
  }
  for(const r of rows){const prev=byItem.get(r.item.id);r.prevQty=prev.qty;r.prevApproved=prev.approved;r.cumQty=round(prev.qty+r.qty,3);r.cumApproved=round(prev.approved+r.approved)}
  const sum=k=>round(rows.reduce((a,r)=>a+r[k],0)),grossClaimed=sum('claimed'),grossApproved=sum('approved'),prevGross=sum('prevApproved'),cumGross=sum('cumApproved');
  const retentionPct=parse(d.retentionPct===undefined?pay.retentionPct:d.retentionPct),retention=round(grossApproved*retentionPct/100);
  const advanceRecovery=Math.min(Math.max(0,round(grossApproved*recPct/100)),Math.max(0,advance-recovered));
  const penalties=parse(d.penalties),other=parse(d.other),net=round(grossApproved-retention-advanceRecovery-penalties-other),vatPct=parse(d.vatPct===undefined?pay.vatPct:d.vatPct),vat=round(net*vatPct/100);
  return {rows,grossClaimed,grossApproved,prevGross,cumGross,retentionPct,retention,advanceRecovery,penalties,other,net,vatPct,vat,payable:round(net+vat),recoveryPct:recPct,recoveryLimit:Math.max(0,advance-recovered),periodAmount:grossApproved};
 }
 function cumulative(contract,list){
  checkPeriods(contract,list);
  let approved=0,claimed=0,proposed=0,count=0,approvedCount=0,lastDate='';
  for(const s of list.filter(x=>x.contractId===contract.id)){
   count++;if(String(s.date||'')>lastDate)lastDate=s.date;
   for(const r of period(contract,s)){claimed=round(claimed+r.claimed);proposed=round(proposed+r.approved);if(s.status==='approved')approved=round(approved+r.approved)}
   if(s.status==='approved')approvedCount++;
  }
  return {approved,claimed,proposed,count,approvedCount,lastDate};
 }
 function validateSequence(s,list){
  const number=seq(s);
  if(!Number.isSafeInteger(number)||number<1)throw Error('شماره صورت‌وضعیت باید عدد صحیح مثبت باشد');
  if(list.some(row=>row.id!==s.id&&row.contractId===s.contractId&&seq(row)===number))
   throw Error('شماره صورت‌وضعیت برای این قرارداد تکراری است');
 }
 return {amendment,rizQty,period,calc,cumulative,validateSequence};
}
module.exports={createStatementFinance};
