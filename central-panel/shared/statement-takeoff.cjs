'use strict';
// Explicit transfer of one saved quantity into one contract item; never infer rates, quantities or conversions.
function createStatementTakeoff(){
 const norm=s=>String(s??'').normalize('NFKC').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c]/g,'').toLowerCase();
 const units=[['m','متر','مترطول'],['m2','مترمربع'],['m3','مترمکعب'],['kg','کیلوگرم'],['t','تن'],['عدد','pcs'],['لیتر','l']];
 function unit(s){const v=norm(s);return units.find(a=>a.includes(v))?.[0]||v}
 const signature=q=>JSON.stringify([q.kind,norm(q.label),unit(q.unit)]);
 // Saved total-takeoff revisions retain the original rows. Match unchanged rows
 // first, then accept a rename only for a unique unmatched pair of the same kind and unit.
 function rowHistory(record,row){
  if(!Array.isArray(record.history)||!record.history.length)return {};
  let current=record.rows,key=signature(row);
  const priorKeys=new Set();
  for(let i=record.history.length-1;i>=0;i--){
   const prior=record.history[i]?.rows;
   if(!Array.isArray(prior))break;
   if(!prior.some(x=>signature(x)===key)){
    const compatible=x=>x.kind===row.kind&&unit(x.unit)===unit(row.unit);
    const missing=prior.filter(x=>compatible(x)&&!current.some(y=>signature(x)===signature(y)));
    if(!missing.length)break;
    const added=current.filter(x=>compatible(x)&&!prior.some(y=>signature(x)===signature(y)));
    if(missing.length!==1||added.length!==1)return {priorKeys:[...priorKeys],ambiguousKeys:missing.map(signature)};
    key=signature(missing[0]);
    priorKeys.add(key);
   }
   current=prior;
  }
  return priorKeys.size?{priorKeys:[...priorKeys]}:{};
 }
 function sameRow(ref,q){
  if(!ref||ref.recordId!==q.recordId)return false;
  if(ref.key===q.key)return true;
  try{
   const [kind,label,u]=JSON.parse(ref.key);
   const old=signature({kind,label,unit:u});
   if(q.ambiguousKeys?.includes(old))throw Error('چند ردیف هم‌واحد تغییر نام داده‌اند. ابتدا نام مرجع را در متره بررسی کنید');
   return old===q.key||!!q.priorKeys?.includes(old);
  }catch(error){if(error instanceof SyntaxError||error instanceof TypeError)return false;throw error}
 }
 function available(record,contract,catalog){
  if(!record||record.superseded||!record.dmProjectRef?.projectId||record.dmProjectRef.projectId!==contract.dmProjectRef?.projectId)return false;
  const parent=contract.dmProjectRef.locationId,child=record.dmProjectRef.locationId;
  const map=new Map((catalog?.nodes||[]).map(n=>[n.id,n]));let node=map.get(child),found=false,depth=0;
  while(node&&depth++<5){if(node.archived)return false;if(node.id===parent)found=true;if(node.parent===null)return found&&node.id===record.dmProjectRef.projectId;node=map.get(node.parent)}
  return false;
 }
 function candidates(records,contract,catalog,forOrder=false){
  function eligible(q,r){
   if(!forOrder)return ['payment','net','geometry'].includes(q.kind);
   if(r.rows.some(x=>x.kind==='order'))return q.kind==='order';
   return q.kind==='net'||(q.kind==='geometry'&&!r.rows.some(x=>x.kind==='net'&&unit(x.unit)===unit(q.unit)));
  }
  return records.filter(r=>available(r,contract,catalog)).flatMap(r=>r.rows.map((q,i)=>({q,i})).filter(({q})=>eligible(q,r)&&typeof q.label==='string'&&!q.label.includes('کسورات')&&typeof q.unit==='string'&&Number.isFinite(q.value)&&q.value>0&&r.rows.filter(x=>signature(x)===signature(q)).length===1).map(({q,i})=>({recordId:r.id,revision:r.revision,index:i,key:signature(q),...rowHistory(r,q),label:q.label,kind:q.kind,unit:q.unit,value:q.value,project:r.project,location:[r.block,r.floor,r.unit,r.space].filter(Boolean).join(' / '),description:r.description||r.specification||r.code||''})));
 }
 function prepare(db,records,request,id){
  const st=db.statements.find(x=>x.id===request.statementId);
  if(!st||st.status!=='draft')throw Error('صورت‌وضعیت در جریان انتخاب کنید');
  const c=db.contracts.find(x=>x.id===st.contractId);
  if(!c||c.status==='canceled'||!c.dmProjectRef)throw Error('قرارداد دارای محل ثبت‌شده انتخاب کنید');
  const it=(c.items||[]).find(x=>x.id===request.itemId);
  if(!it||!unit(it.unit))throw Error('آیتم دارای واحد انتخاب کنید');
  const q=candidates(records,c,db.dmProjects).find(x=>x.recordId===request.recordId&&x.revision===request.revision&&x.index===request.index&&x.key===request.key);
  if(!q)throw Error('مرجع تغییر کرده یا با محل قرارداد سازگار نیست');
  if(unit(q.unit)!==unit(it.unit))throw Error('واحد متره و آیتم یکسان نیست');
  const old=request.replaceId&&(st.riz||[]).find(r=>r.id===request.replaceId);
  if(request.replaceId&&(!old||old.itemId!==it.id||!sameRow(old.dmTakeoffRef,q)||old.dmTakeoffRef.revision>=q.revision||old.dmTakeoffRef.revision!==request.previousRevision))throw Error('مرجع قبلی قابل جایگزینی نیست');
  if(old&&st.overrides?.[it.id]?.approved!=null&&st.overrides[it.id].approved!=='')throw Error('ابتدا مبلغ تأییدی دستی آیتم را بررسی و پاک کنید');
  if(db.statements.some(x=>x.contractId===c.id&&(x.riz||[]).some(r=>r!==old&&sameRow(r.dmTakeoffRef,q))))throw Error('این مقدار قبلاً در صورت‌وضعیت این قرارداد ثبت شده است');
  const quantity=Math.round(q.value*1000)/1000;
  if(!Number.isFinite(quantity)||quantity<=0||quantity>Number.MAX_SAFE_INTEGER/1000)throw Error('مقدار خارج از محدوده صورت‌وضعیت');
  return {id:old?old.id:id,...(old?{dmRevisionHistory:[...(old.dmRevisionHistory||[]),old.dmTakeoffRef]}:{}),itemId:it.id,desc:[q.label,q.location,q.description].filter(Boolean).join(' / ').slice(0,500),unit:it.unit,count:quantity,len:'',wid:'',hgt:'',coef:'',note:(q.recordId.startsWith('concrete:')?'بتن و سطوح · ':q.recordId.startsWith('rebar:')?'متره دقیق میلگرد · ':'متره کل · ')+q.recordId+' · v'+q.revision,dmTakeoffRef:{recordId:q.recordId,revision:q.revision,key:q.key,value:q.value,unit:q.unit,quantity}};
 }
 return {unit,candidates,prepare,sameRow};
}
module.exports={createStatementTakeoff};
