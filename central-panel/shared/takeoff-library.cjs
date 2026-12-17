'use strict';
function createTakeoffLibrary(g){
 const str=(v,n=240)=>{if(typeof v!=='string'||v.length>n||v.includes('\0'))throw Error('مشخصات نامعتبر');return v};
 function validateMapping(v){const o={};if(!v||typeof v!=='object')return o;for(const k of ['diameter','weight','length','quantity','mass','start','end'])if(Number.isInteger(v[k])&&v[k]>=-1&&v[k]<g.R)o[k]=v[k];if(['weight','length'].includes(v.mode))o.mode=v.mode;if(['kg','t'].includes(v.weightUnit))o.weightUnit=v.weightUnit;for(const key of ['diameterUnit','lengthUnit'])if(['mm','cm','m'].includes(v[key]))o[key]=v[key];if(Number.isFinite(v.waste)&&v.waste>=0&&v.waste<=100)o.waste=v.waste;if(v.include===false)o.include=false;return o}
 function workbook(w){if(!w||w.version!==undefined&&w.version!==1||!Array.isArray(w.sheets)||!w.sheets.length||w.sheets.length>30)throw Error('ساختار یا نسخه جدول نامعتبر است');const sheets=w.sheets.map(g.validateSheet);if(new Set(sheets.map(s=>s.name.toLowerCase())).size!==sheets.length)throw Error('نام شیت تکراری');const out={version:1,sheets,active:Math.max(0,Math.min(sheets.length-1,Number.isInteger(w.active)?w.active:0)),project:str(w.project||''),title:str(w.title||''),location:str(w.location||''),reference:str(w.reference||''),mapping:Object.fromEntries(sheets.map(sh=>[sh.name,validateMapping(w.mapping?.[sh.name])])),recordId:typeof w.recordId==='string'&&/^[a-z0-9-]{10,80}$/i.test(w.recordId)?w.recordId:null};
  if(w.dmProjectRef!==undefined){const r=w.dmProjectRef;if(!r||!(/^[a-f0-9-]{36}$/).test(r.projectId)||!(/^[a-f0-9-]{36}$/).test(r.locationId))throw Error('شناسه پروژه نامعتبر');out.dmProjectRef={projectId:r.projectId,locationId:r.locationId}}
  for(const key of ['floor','workArea','structure','drawingRevision'])if(w[key])out[key]=str(w[key]);
  if(w.quickSnapshot!==undefined){const data=w.quickSnapshot;if(!data||typeof data!=='object'||Array.isArray(data)||typeof data.model!=='string'||!Array.isArray(data.rows)||JSON.stringify(data).length>1024*1024)throw Error('پشتوانه متره سرانگشتی نامعتبر');out.quickSnapshot=JSON.parse(JSON.stringify(data));}
  if(JSON.stringify(out).length>128*1024*1024)throw Error('حجم فایل زیاد است');return out}
 const quantity=(v,name)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error(name+' نامعتبر');return v};
 function allocation(raw,recordIds,kind){
  if(!raw||!recordIds.has(raw.takeoffId+':'+raw.revision)||!Number.isInteger(raw.revision)||raw.revision<1)throw Error('نسخه مرجع تخصیص وجود ندارد');
  const row={takeoffId:raw.takeoffId,revision:raw.revision,diameter:quantity(raw.diameter,'قطر'),unit:raw.unit};
  if(!row.diameter||row.diameter>100||!['kg','m','قطعه'].includes(row.unit))throw Error('واحد یا قطر تخصیص نامعتبر');
  if(kind==='order'){row.orderId=str(raw.orderId,80).trim();row.amount=quantity(raw.amount,'مقدار سفارش');if(!row.orderId||!row.amount)throw Error('سفارش ناقص است');}
  else if(kind==='statement'){
   for(const key of ['statementId','contractId','contractorId','period']){row[key]=str(raw[key],80).trim();if(!row[key])throw Error('مرجع صورت‌وضعیت ناقص است');}
   row.previous=quantity(raw.previous,'مقدار قبلی');row.current=quantity(raw.current,'مقدار این دوره');row.cumulative=row.previous+row.current;if(!Number.isFinite(row.cumulative))throw Error('مقدار تجمعی نامعتبر');
  }else throw Error('نوع تخصیص نامعتبر');
  return row;
 }
 function allocations(raw,records,kind){
  if(!Array.isArray(raw)||raw.length>5000)throw Error('فهرست تخصیص نامعتبر');
  const ids=new Set(records.map(r=>r.id+':'+r.revision)),seen=new Set();
  return raw.map(entry=>{const row=allocation(entry,ids,kind),key=JSON.stringify([row.orderId??row.contractId,row.contractorId,row.period,row.takeoffId,row.revision,row.diameter,row.unit]);if(seen.has(key))throw Error('تخصیص تکراری');seen.add(key);return row;});
 }
 function orderBalance(record,raw,records){
  if(record.summaryPending)throw Error('این متره هنوز خلاصه معتبر برای سفارش ندارد');
  const rows=allocations(raw,records,'order').filter(r=>r.takeoffId===record.id&&r.revision===record.revision),bySize=new Map();
  for(const row of rows){if(row.unit!=='kg'||!record.summary.some(s=>s.diameter===row.diameter))throw Error('مبنای تخصیص با خلاصهٔ این نسخه سازگار نیست');bySize.set(row.diameter,(bySize.get(row.diameter)||0)+row.amount);}
  return record.summary.map(r=>{const assigned=bySize.get(r.diameter)||0;return {diameter:r.diameter,requiredKg:r.orderKg,assignedKg:assigned,remainingKg:Math.max(0,r.orderKg-assigned),excessKg:Math.max(0,assigned-r.orderKg)};});
 }
 function snapshot(w,kind,summary,id,revision,created){w=workbook(w);if(!w.project.trim()||!w.title.trim())throw Error('نام پروژه و عنوان متره الزامی است');if(!['quick','exact'].includes(kind)||typeof id!=='string'||!/^[a-z0-9-]{10,80}$/i.test(id)||!Number.isSafeInteger(revision)||revision<1)throw Error('شناسه نسخه نامعتبر');if(!summary||!Array.isArray(summary.rows)||(!summary.rows.length&&!(kind==='exact'&&summary.pending===true))||summary.errors?.length)throw Error('خلاصه نامعتبر؛ خطاها را رفع کنید');const rows=summary.rows.map(r=>{if(![r.diameter,r.kg,r.orderKg].every(Number.isFinite)||r.diameter<=0||r.kg<0||r.orderKg<r.kg)throw Error('وزن نامعتبر');return {diameter:r.diameter,kg:r.kg,orderKg:r.orderKg,length:r.length??null,pieces:r.pieces??null,equivalentBars:r.equivalentBars??null}});return {version:1,id,revision,created,kind,workbook:w,summary:rows,...(!rows.length?{summaryPending:true}:{}),approval:'draft',links:{orders:[],statements:[]}}}
 function append(records,record){if(!Array.isArray(records)||records.length>=100||records.some(r=>r.id===record.id&&r.revision===record.revision))throw Error('نسخه تکراری یا ظرفیت کتابخانه');const out=[...records,record];if(JSON.stringify(out).length>256*1024*1024)throw Error('ظرفیت کتابخانه تکمیل است؛ پشتیبان بگیرید');return out}
 function validateRecords(raw){if(!Array.isArray(raw)||raw.length>100||JSON.stringify(raw).length>256*1024*1024)throw Error('کتابخانه نامعتبر');const seen=new Set();return raw.map(r=>{const record=snapshot(r.workbook,r.kind,{rows:r.summary,errors:[],pending:r.summaryPending===true},r.id,r.revision,str(r.created,64));const k=record.id+':'+record.revision;if(seen.has(k))throw Error('نسخه تکراری');seen.add(k);return record})}
 return {workbook,snapshot,append,validateRecords,allocations,orderBalance}
}
module.exports={createTakeoffLibrary};
