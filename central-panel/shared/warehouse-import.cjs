'use strict';
// Explicit header-based XLSX import; unknown columns/layouts are not guessed.
function createWarehouseImport(){
 const digits=v=>String(v??'').replace(/[۰-۹٠-٩]/g,x=>String('۰۱۲۳۴۵۶۷۸۹'.includes(x)?'۰۱۲۳۴۵۶۷۸۹'.indexOf(x):'٠١٢٣٤٥٦٧٨٩'.indexOf(x)));
 const norm=v=>digits(v).normalize('NFKC').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c_-]/g,'').toLowerCase();
 function quantityText(value,source){
  const s=digits(value).replace(/٫/g,'.').trim();
  if(/[,٬]/.test(s)&&!/^\d{1,3}([,٬])\d{3}(?:\1\d{3})*(?:\.\d+)?$/.test(s))
   throw Error('جداکننده عدد در '+source+' نامعتبر است. برای اعشار از نقطه یا ٫ استفاده کنید');
  return s.replace(/[,٬]/g,'');
 }
 function receiptQuantity(value,row){
  const source='ردیف '+row;
  const q=quantityText(value,source);
  if(!/^\d+(?:\.\d{1,3})?$/.test(q)||!Number.isFinite(Number(q))||Number(q)<=0||Number(q)>Number.MAX_SAFE_INTEGER/1000)
   throw Error('مقدار '+source+' نامعتبر است');
  return Number(q);
 }
 const fields={code:['کد','کد کالا','کد متریال','کد مصالح','کدینگ','کد جنس','کد انبار','کد آیتم','Item Code','Material Code','code','PartNo'],name:['شرح','شرح کالا','نام کالا','نام','نام متریال','نام مصالح','شرح آیتم','شرح مصالح','Item Name','Description','شرح متریال','name','PartNoDsc'],spec:['مشخصات','spec'],unit:['واحد','واحد سنجش','واحد اندازه گیری','unit','UntName'],category:['گروه','گروه کالا','دسته بندی','category','PartGrpDsc'],qty:['مقدار','تعداد','qty','quantity']};
 const codeKey=v=>digits(v).trim().toLowerCase();
 const aliases=new Map(Object.entries(fields).flatMap(([k,a])=>a.map(x=>[norm(x),k])));
 const required=kind=>kind==='materials'?['code','name','unit']:kind==='arrivals'?['code','name','unit','qty']:null;
 function parse(sheets,kind,fallback=''){
  const common=kind==='materials'&&typeof fallback==='string'?fallback.trim():'';
  if(common.length>40||/^=|[\x00-\x1f]/.test(common))throw Error('واحد مشترک نامعتبر است');
  const req=required(kind);if(!req)throw Error('نوع ورود نامعتبر');
  const matches=[];
  for(const sh of sheets){
   for(let i=0;i<Math.min(10,sh.cells.length);i++){
    const map={};let duplicate=false;
    sh.cells[i].forEach((v,j)=>{const k=aliases.get(norm(v));if(k){if(Object.hasOwn(map,k))duplicate=true;map[k]=j}});
    if(!duplicate&&req.every(k=>Object.hasOwn(map,k)||(k==='unit'&&common)))matches.push({sh,i,map});
   }
  }
  if(matches.length!==1)throw Error('یک جدول با سرستون‌های مشخص کد، شرح، واحد'+(kind==='arrivals'?' و مقدار':'')+' لازم است');
  const {sh,i,map}=matches[0],out=[],seen=new Set();
  for(let r=i+1;r<sh.cells.length;r++){
   const cells=sh.cells[r];if(cells.every(x=>!String(x??'').trim()))continue;
   const row=Object.fromEntries(Object.entries(map).map(([k,j])=>[k,String(cells[j]??'').trim()]));
   if(common&&!Object.hasOwn(map,'unit'))row.unit=common;
   if(req.some(k=>!row[k])||Object.values(row).some(v=>v.length>500||/[\x00-\x1f]/.test(v)||v.startsWith('=')))throw Error('ردیف '+(r+1)+' نامعتبر است');
   row.code=digits(row.code);if(row.code.length>80||row.unit.length>40)throw Error('کد یا واحد طولانی');
   const codeStyle=sh.styles?.[r+','+map.code];
   if(codeStyle?.numeric&&(!/^\d{1,15}$/.test(row.code)||codeStyle.format==='number'))throw Error('کد کالا را در Excel به صورت متن ذخیره کنید');
   if(kind==='materials'){
    if(seen.has(codeKey(row.code)))throw Error('کد تکراری در فایل: '+row.code);seen.add(codeKey(row.code));
   }else{
    row.qty=receiptQuantity(row.qty,r+1);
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
   const items=rows.map(r=>{
    const m=codes.get(codeKey(r.code));
    if(!m)throw Error('ابتدا کد '+r.code+' را در بانک مصالح ثبت کنید');
    const unit=String(r.unit||'').trim();
    if(!Number.isFinite(r.qty)||r.qty<=0||r.qty>Number.MAX_SAFE_INTEGER/1000||!Number.isSafeInteger(Math.round(r.qty*1000)))
     throw Error('مقدار رسید نامعتبر است');
    if(!unit||unit!==String(m.unit).trim()||order&&!order.items.some(item=>codeKey(item.code)===codeKey(r.code)&&String(item.unit).trim()===unit))
     throw Error('کد یا واحد رسید با بانک مصالح یا سفارش یکسان نیست: '+r.code);
    return {...r,spec:r.spec||m.spec||'',dest:order?.destination||''};
   });
   next.arrivals.push({id:id(),date:meta.date,source:'Excel',fileName:meta.fileName,refNo:meta.fileName,orderId:order?.id||'',orderNo:order?.no||'',items,dmImportHash:meta.hash,...(order?.dmProjectRef?{dmProjectRef:{...order.dmProjectRef}}:{}),createdAt:now,updatedAt:now});
  }
  return next;
 }
 // QA Rev-02 profile only: recognize the documented three groups, not arbitrary sheets.
 function parseMatrix(sheets){
  if(sheets.length!==1)throw Error('فقط یک شیت با ساختار درخواست Rev-02 پشتیبانی می‌شود');
  const sh=sheets[0],cells=sh.cells,sizes=['10','12','16','18','22','28','32'],groups=[[0,6,[1,2,3,4]],[7,13,[8,9,10,11]],[14,16,[15]]];
  const expected=groups.map(([start,end])=>[start,0,end,0]);
  if(cells.length!==17||cells.some(r=>r.length!==10)||JSON.stringify((sh.merges||[]).slice().sort((a,b)=>a[0]-b[0]))!==JSON.stringify(expected))throw Error('ابعاد یا ادغام‌های شیت با ساختار درخواست Rev-02 مطابقت ندارد');
  const label=(v)=>String(v??'').trim(),number=(v,r,c)=>{
   if(!label(v))return 0;
   const t=quantityText(v,String.fromCharCode(65+c)+(r+1)),n=Number(t);
   if(!/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(t)||!Number.isFinite(n)||n<0||n>Number.MAX_SAFE_INTEGER/1000)throw Error('مقدار نامعتبر در '+String.fromCharCode(65+c)+(r+1));
   return n;
  };
  const items=[];
  for(const [start,end,detail] of groups){
   if(sizes.some((x,i)=>digits(cells[start][i+2]).trim()!==x))throw Error('ترتیب سایزهای ردیف '+(start+1)+' نامعتبر است');
   const group=label(cells[start][0]);if(!group)throw Error('عنوان گروه ردیف '+(start+1)+' مشخص نیست');
   for(const r of detail){const place=label(cells[r][1]);if(!place)throw Error('محل مصرف ردیف '+(r+1)+' مشخص نیست');
    for(let c=2;c<9;c++){const value=number(cells[r][c],r,c);if(value>0)items.push({basis:'net',group,place,size:sizes[c-2],value,cell:String.fromCharCode(65+c)+(r+1)})}
   }
   // The last row is the stored quantity including waste; it replaces details, never supplements them.
   for(let c=2;c<9;c++){
    const value=number(cells[end][c],end,c);
    if(!label(cells[end][c])&&detail.some(row=>number(cells[row][c],row,c)>0))
     throw Error('جمع با پرت در '+String.fromCharCode(65+c)+(end+1)+' خالی است؛ مقدار را در فایل منبع بررسی کنید');
    if(value>0)items.push({basis:'waste',group,place:group,size:sizes[c-2],value,cell:String.fromCharCode(65+c)+(end+1)})}
  }
  if(!items.length)throw Error('هیچ مقدار قابل سفارش وجود ندارد');
  return {profile:'rev-02',sizes,items};
 }
 function kgUnit(unit){
  const u=String(unit??'').normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c\u200d\u200e\u200f-]+/g,'');
  return ['kg','kilogram','kilograms','کیلوگرم'].includes(u);
 }
 function wasteShortfalls(matrix){
  const cells=new Map(matrix.items.map(r=>[r.cell,r.value])),alerts=[];
  for(const [first,last] of [[2,7],[9,14],[16,17]]){
   matrix.sizes.forEach((size,i)=>{
    const col=String.fromCharCode(67+i),cell=col+last,end=last===17?16:last-2;
    let net=0;
    for(let row=first;row<=end;row++)net+=Math.round((cells.get(col+row)||0)*1000);
    const amount=Math.round((cells.get(cell)||0)*1000);
    if(amount<net)alerts.push({size,cell,source:col+first+(end===first?'':':'+col+end),net:net/1000,waste:amount/1000,delta:(net-amount)/1000});
   });
  }
  return alerts;
 }
 function reductionLabel(d){
  return 'قطر '+d.size+'، '+d.source+' خالص '+d.net+'، '+d.cell+' با پرت '+d.waste+'، کاهش '+d.delta+' کیلوگرم'+(d.waste===0?' (حذف از سفارش)':'');
 }
 function matrixRows(db,matrix,basis,mapping,accepted=[]){
  if(matrix?.profile!=='rev-02'||!['net','waste'].includes(basis)||!Array.isArray(matrix.items)||matrix.items.length>84)throw Error('مبنای درخواست نامعتبر');
  const missing=basis==='waste'?wasteShortfalls(matrix).filter(d=>!Array.isArray(accepted)||!accepted.includes(d.cell)):[];
  if(missing.length)throw Error('کاهش مقدار نیاز به تأیید جداگانه دارد: '+missing.map(reductionLabel).join(' / '));
  const selected=matrix.items.filter(r=>r.basis===basis);
  if(!selected.length)throw Error('مقدار قابل سفارش در مبنای انتخاب‌شده وجود ندارد');
  const used=new Set(selected.map(r=>r.size)),ids=new Set();
  for(const size of used){const id=mapping[size],mat=db.materials.find(m=>m.id===id&&m.active!==false&&m.code&&m.name&&m.unit);if(mat&&!kgUnit(mat.unit))throw Error('واحد سفارش قطر '+size+' کیلوگرم است. واحد کالای انتخابی «'+mat.unit+'» است.');
   if(!mat||ids.has(id))throw Error('برای هر سایز، یک کالای دارای واحد و متفاوت انتخاب کنید: '+size);ids.add(id)}
  return selected.map(r=>{
   const mat=db.materials.find(m=>m.id===mapping[r.size]),qty=Math.round(r.value*1000)/1000;
   if(!Number.isFinite(qty)||qty<=0)throw Error('مقدار '+r.cell+' خارج از دقت سه رقم اعشار است');
   return {code:mat.code,name:mat.name,spec:mat.spec||'',unit:mat.unit,qty,dest:r.basis==='net'?r.group+' / '+r.place:r.group,materialId:mat.id,category:mat.category||'',dmMatrixSource:{cell:r.cell,size:r.size,raw:r.value,basis,unit:'kg'}};
  });
 }
 function prepareMatrix(db,matrix,basis,mapping,meta,id){
  if(!meta?.no||!meta.date||!meta.destination||!meta.hash||db.orders.some(o=>o.no===meta.no||o.dmImportHash===meta.hash))throw Error('شماره، تاریخ، محل مصرف یا فایل تکراری/نامعتبر است');
  const next=structuredClone(db),now=new Date().toISOString(),items=matrixRows(db,matrix,basis,mapping,meta.approvedReductions);
  const approved=basis==='waste'?wasteShortfalls(matrix):[];
  next.orders.push({id:id(),no:meta.no,date:meta.date,destination:meta.destination,requester:meta.requester||'',unitName:meta.unitName||'',status:'ثبت‌شده',items,dmImportHash:meta.hash,dmMatrixBasis:basis,...(approved.length?{dmApprovedReductions:approved}:{}),dmImportFile:meta.fileName,...(meta.dmProjectRef?{dmProjectRef:meta.dmProjectRef}:{}),createdAt:now,updatedAt:now});
  return next;
 }
 function parseRequest(sheets,kind,fallback){
  if(kind==='order-matrix')return {matrix:parseMatrix(sheets)};
  const sheet=sheets[0];
  if(sheets.length===1&&sheet.cells.length===17&&sheet.merges?.length===3){
   try{return {matrix:parseMatrix(sheets)}}catch{/* Other layouts still require explicit column headers. */}
  }
  return {rows:parse(sheets,kind,fallback)};
 }
 return {receiptQuantity,parseRequest,parse,prepare,parseMatrix,matrixRows,prepareMatrix,kgUnit,wasteShortfalls,reductionLabel};
}
module.exports={createWarehouseImport};
