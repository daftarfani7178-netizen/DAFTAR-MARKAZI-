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
 // No mutation of pre-existing contractual values. Prevent accidental duplicate statement sequences on newly saved records.
 const originalUpsert=store.upsertStatement;
 store.upsertStatement=function(s){
  const db=store.get(),existing=db.statements.find(x=>x.id===s.id);
  if(db.statements.some(x=>x.id!==s.id&&x.contractId===s.contractId&&Number(x.seq||x.no)===Number(s.seq||s.no))&&!existing){
   UI.toast('شماره صورت‌وضعیت برای این قرارداد تکراری است','err');throw Error('STATEMENT_DUPLICATE');
  }
  return originalUpsert.call(this,s);
 };
 window.App.rerender();
}
const statementFinanceScript=()=>'('+installFinance.toString()+')('+createStatementFinance.toString()+');';
module.exports={statementFinanceScript};
