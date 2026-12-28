'use strict';
const {createStatementFinance}=require('../shared/statement-finance.cjs');
function installFinance(createModel){
 const store=window.Store,U=window.U,model=createModel(U),originalStats=store.stats;
 store.quantityAmendment=model.amendment;
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-deladd]');
  if(b&&store.get().contracts.some(c=>c.addenda?.some(a=>a.id===b.dataset.deladd&&a.dmQuantity))){
   e.preventDefault();e.stopPropagation();UI.toast('برای اصلاح مقدار، الحاقیه معکوس ثبت کنید','err');
  }
 },true);
 store.rizQty=model.rizQty;
 store.stCalc=(c,s)=>model.calc(c,s,store.get().statements);
 store.cumulative=id=>{const c=store.contractById(id);return c?model.cumulative(c,store.get().statements):{approved:0,claimed:0,proposed:0,count:0,approvedCount:0,lastDate:''}};
 store.stats=c=>{
  const s=originalStats(c),cum=store.cumulative(c.id),remaining=s.amount-cum.approved,progress=s.amount>0?cum.approved/s.amount:0;
  const alerts=s.alerts.filter(a=>a.kind!=='amount');
  if(c.status!=='canceled'&&s.amount>0&&remaining<0)alerts.push({level:'critical',kind:'amount',text:'مبلغ تأییدشده بیش از مبلغ قرارداد است',hint:'مازاد: '+U.toFa(U.fmtNum(-remaining))+' ریال'});
  else if(c.status!=='canceled'&&progress>=.9)alerts.push({level:'warn',kind:'amount',text:'بیش از '+U.toFa(Math.round(progress*100))+'٪ مبلغ قرارداد تأیید شده',hint:'باقیمانده: '+U.toFa(U.fmtNum(remaining))+' ریال'});
  return {...s,cum,remaining,progress,alerts};
 };
 store.allAlerts=()=>store.get().contracts.filter(c=>c.status!=='canceled').flatMap(c=>{const s=store.stats(c);return s.alerts.map(a=>({...a,contractId:c.id,contractNo:c.no,subject:c.subject,contractor:s.contractor?.name||'—'}))}).sort((a,b)=>({critical:0,warn:1,info:2}[a.level]-{critical:0,warn:1,info:2}[b.level]));
 // The legacy editor edits records in place before calling upsert.
 const originalUpsert=store.upsertStatement;
 const identity=s=>({contractId:s.contractId,no:s.no,seq:s.seq,status:s.status,
  ...(s.status==='approved'?structuredClone({riz:s.riz,overrides:s.overrides,deductions:s.deductions}):{})});
 const known=new Map((store.get().statements||[]).map(s=>[s.id,identity(s)]));
 // Legacy approvals have no historical rates. Preserve the last saved basis on the next contract edit.
 const legacyContracts=new Map();
 for(const s of store.get().statements||[]){
  if(s.status!=='approved'||s.dmApprovedPeriod||legacyContracts.has(s.contractId))continue;
  const contract=store.contractById(s.contractId);
  if(contract)legacyContracts.set(contract.id,structuredClone(contract));
 }
 const originalContract=store.upsertContract;
 store.upsertContract=function(contract){
  const baseline=legacyContracts.get(contract.id);
  if(!baseline)return originalContract.call(this,contract);
  const list=store.get().statements;
  const pending=list.filter(s=>s.contractId===contract.id&&s.status==='approved'&&!s.dmApprovedPeriod);
  const periods=pending.map(s=>({...structuredClone(model.calc(baseline,s,list)),version:1}));
  pending.forEach((s,i)=>{s.dmApprovedPeriod=periods[i]});
  try{
   const saved=originalContract.call(this,contract);
   legacyContracts.delete(contract.id);
   return saved;
  }catch(error){
   for(const s of pending)delete s.dmApprovedPeriod;
   throw error;
  }
 };
 store.upsertStatement=function(s){
  const db=store.get(),previous=known.get(s.id);
  if(s.status==='approved'&&previous?.status==='approved'){
   const changed=['riz','overrides','deductions'].some(k=>JSON.stringify(s[k])!==JSON.stringify(previous[k]));
   if(changed){
    Object.assign(s,structuredClone(previous));
    UI.toast('برای اصلاح مبالغ ابتدا صورت‌وضعیت را به در جریان برگردانید','err');
    window.App.rerender();
    throw Error('APPROVED_LOCKED');
   }
  }
  try{
   if(!previous||previous.contractId!==s.contractId||previous.no!==s.no||previous.seq!==s.seq||previous.status!==s.status)
    model.validateSequence(s,db.statements);
   if(previous?.status==='approved'&&s.status==='approved'&&
      (previous.contractId!==s.contractId||previous.no!==s.no||previous.seq!==s.seq))
    throw Error('برای تغییر شماره ابتدا صورت‌وضعیت را به پیش‌نویس برگردانید');
   if(s.status==='approved' && previous?.status!=='approved'){
    const c=store.contractById(s.contractId);
    const result=model.calc(c,{...s,dmApprovedPeriod:null},db.statements);
    s.dmApprovedPeriod={...structuredClone(result),version:1};
   }
   if(s.status!=='approved')delete s.dmApprovedPeriod;
  }catch(error){
   if(previous)Object.assign(s,structuredClone(previous));
   window.App.rerender();
   UI.toast(error.message,'err');
   throw error;
  }
  const saved=originalUpsert.call(this,s);
  known.set(s.id,identity(s));
  return saved;
 };
 window.App.rerender();
}
const statementFinanceScript=()=>'('+installFinance.toString()+')('+createStatementFinance.toString()+');';
module.exports={statementFinanceScript};
