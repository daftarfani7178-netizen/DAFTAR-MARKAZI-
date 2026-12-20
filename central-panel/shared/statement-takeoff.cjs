'use strict';
// Explicit transfer of one saved quantity into one contract item; never infer rates, quantities or conversions.
function createStatementTakeoff(){
 const norm=s=>String(s??'').normalize('NFKC').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c]/g,'').toLowerCase();
 const units=[['m','متر','مترطول'],['m2','مترمربع'],['m3','مترمکعب'],['kg','کیلوگرم'],['t','تن'],['عدد','pcs'],['لیتر','l']];
 function unit(s){const v=norm(s);return units.find(a=>a.includes(v))?.[0]||v}
 const signature=q=>JSON.stringify([q.kind,q.label,unit(q.unit)]);
 function available(record,contract,catalog){
  if(!record||record.superseded||!record.dmProjectRef?.projectId||record.dmProjectRef.projectId!==contract.dmProjectRef?.projectId)return false;
  const parent=contract.dmProjectRef.locationId,child=record.dmProjectRef.locationId;
  const map=new Map((catalog?.nodes||[]).map(n=>[n.id,n]));let node=map.get(child),found=false,depth=0;
  while(node&&depth++<5){if(node.archived)return false;if(node.id===parent)found=true;if(node.parent===null)return found&&node.id===record.dmProjectRef.projectId;node=map.get(node.parent)}
  return false;
 }
 function candidates(records,contract,catalog){
  return records.filter(r=>available(r,contract,catalog)).flatMap(r=>r.rows.map((q,i)=>({q,i})).filter(({q})=>['payment','net','geometry'].includes(q.kind)&&typeof q.label==='string'&&!q.label.includes('کسورات')&&typeof q.unit==='string'&&Number.isFinite(q.value)&&q.value>0&&r.rows.filter(x=>signature(x)===signature(q)).length===1).map(({q,i})=>({recordId:r.id,revision:r.revision,index:i,key:signature(q),label:q.label,kind:q.kind,unit:q.unit,value:q.value,project:r.project,location:[r.block,r.floor,r.unit,r.space].filter(Boolean).join(' / '),description:r.description||r.specification||r.code||''})));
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
  if(db.statements.some(x=>x.contractId===c.id&&(x.riz||[]).some(r=>r.dmTakeoffRef?.recordId===q.recordId&&r.dmTakeoffRef?.key===q.key)))throw Error('این مقدار قبلاً در صورت‌وضعیت این قرارداد ثبت شده است');
  const quantity=Math.round(q.value*1000)/1000;
  if(!Number.isFinite(quantity)||quantity<=0||quantity>Number.MAX_SAFE_INTEGER/1000)throw Error('مقدار خارج از محدوده صورت‌وضعیت');
  return {id,itemId:it.id,desc:[q.label,q.location,q.description].filter(Boolean).join(' / ').slice(0,500),unit:it.unit,count:quantity,len:'',wid:'',hgt:'',coef:'',note:(q.recordId.startsWith('rebar:')?'متره دقیق میلگرد · ':'متره کل · ')+q.recordId+' · v'+q.revision,dmTakeoffRef:{recordId:q.recordId,revision:q.revision,key:q.key,value:q.value,unit:q.unit,quantity}};
 }
 return {unit,candidates,prepare};
}
module.exports={createStatementTakeoff};
