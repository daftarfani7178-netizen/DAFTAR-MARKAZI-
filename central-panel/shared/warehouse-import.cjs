'use strict';
// Explicit header-based XLSX import; unknown columns/layouts are not guessed.
function createWarehouseImport(){
 const digits=v=>String(v??'').replace(/[۰-۹٠-٩]/g,x=>String('۰۱۲۳۴۵۶۷۸۹'.includes(x)?'۰۱۲۳۴۵۶۷۸۹'.indexOf(x):'٠١٢٣٤٥٦٧٨٩'.indexOf(x)));
 const norm=v=>digits(v).normalize('NFKC').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c_-]/g,'').toLowerCase();
 const fields={code:['کد','کد کالا','code','PartNo'],name:['شرح','شرح کالا','نام کالا','شرح متریال','name','PartNoDsc'],spec:['مشخصات','spec'],unit:['واحد','unit','UntName'],category:['گروه','category','PartGrpDsc'],qty:['مقدار','تعداد','qty','quantity']};
 const codeKey=v=>digits(v).trim().toLowerCase();
 const aliases=new Map(Object.entries(fields).flatMap(([k,a])=>a.map(x=>[norm(x),k])));
 const required=kind=>kind==='materials'?['code','name','unit']:kind==='arrivals'?['code','name','unit','qty']:null;
 function parse(sheets,kind){
  const req=required(kind);if(!req)throw Error('نوع ورود نامعتبر');
  const matches=[];
  for(const sh of sheets){
   for(let i=0;i<Math.min(10,sh.cells.length);i++){
    const map={};let duplicate=false;
    sh.cells[i].forEach((v,j)=>{const k=aliases.get(norm(v));if(k){if(Object.hasOwn(map,k))duplicate=true;map[k]=j}});
    if(!duplicate&&req.every(k=>Object.hasOwn(map,k)))matches.push({sh,i,map});
   }
  }
  if(matches.length!==1)throw Error('یک جدول با سرستون‌های مشخص کد، شرح، واحد'+(kind==='arrivals'?' و مقدار':'')+' لازم است');
  const {sh,i,map}=matches[0],out=[],seen=new Set();
  for(let r=i+1;r<sh.cells.length;r++){
   const cells=sh.cells[r];if(cells.every(x=>!String(x??'').trim()))continue;
   const row=Object.fromEntries(Object.entries(map).map(([k,j])=>[k,String(cells[j]??'').trim()]));
   if(req.some(k=>!row[k])||Object.values(row).some(v=>v.length>500||/[\x00-\x1f]/.test(v)||v.startsWith('=')))throw Error('ردیف '+(r+1)+' نامعتبر است');
   row.code=digits(row.code);if(row.code.length>80||row.unit.length>40)throw Error('کد یا واحد طولانی');
   const codeStyle=sh.styles?.[r+','+map.code];
   if(codeStyle?.numeric&&(!/^\d{1,15}$/.test(row.code)||codeStyle.format==='number'))throw Error('کد کالا را در Excel به صورت متن ذخیره کنید');
   if(kind==='materials'){
    if(seen.has(codeKey(row.code)))throw Error('کد تکراری در فایل: '+row.code);seen.add(codeKey(row.code));
   }else{
    const q=digits(row.qty).replace(/[,٬]/g,'').replace(/٫/g,'.');
    if(!/^\d+(?:\.\d{1,3})?$/.test(q)||!Number.isFinite(Number(q))||Number(q)<=0||Number(q)>Number.MAX_SAFE_INTEGER/1000)throw Error('مقدار ردیف '+(r+1)+' نامعتبر است');
    row.qty=Number(q);
   }
   out.push(row);
   if(out.length>300)throw Error('حداکثر ۳۰۰ ردیف در هر فایل؛ فایل را تفکیک کنید');
  }
  if(!out.length)throw Error('فایل بدون ردیف');
  return out;
 }
 function prepare(db,kind,rows,meta,id){
  if(!required(kind)||!Array.isArray(rows)||!rows.length||rows.length>300)throw Error('داده ورود نامعتبر');
  const next=structuredClone(db),now=new Date().toISOString(),codes=new Map(next.materials.filter(x=>x.code).map(x=>[codeKey(x.code),x]));
  if(kind==='materials'){
   for(const r of rows){
    const old=codes.get(codeKey(r.code));
    if(old)throw Error('کد '+r.code+' قبلاً ثبت شده است؛ ورود، رکورد موجود را بازنویسی نمی‌کند');
    const item={id:id(),code:r.code,name:r.name,spec:r.spec||'',unit:r.unit,category:r.category||'',active:true,createdAt:now,updatedAt:now};next.materials.push(item);codes.set(codeKey(r.code),item);
   }
  }else{
   if(!meta?.date||!meta.hash||next.arrivals.some(a=>a.dmImportHash===meta.hash))throw Error('تاریخ نامعتبر یا فایل قبلاً ثبت شده است');
   const order=meta.orderId?next.orders.find(o=>o.id===meta.orderId):null;
   if(meta.orderId&&!order)throw Error('سفارش یافت نشد');
   const items=rows.map(r=>{const m=codes.get(codeKey(r.code));if(!m)throw Error('ابتدا کد '+r.code+' را در بانک مصالح ثبت کنید');return {...r,spec:r.spec||m.spec||'',dest:order?.destination||''}});
   next.arrivals.push({id:id(),date:meta.date,source:'Excel',fileName:meta.fileName,refNo:meta.fileName,orderId:order?.id||'',orderNo:order?.no||'',items,dmImportHash:meta.hash,...(order?.dmProjectRef?{dmProjectRef:{...order.dmProjectRef}}:{}),createdAt:now,updatedAt:now});
  }
  return next;
 }
 return {parse,prepare};
}
module.exports={createWarehouseImport};
