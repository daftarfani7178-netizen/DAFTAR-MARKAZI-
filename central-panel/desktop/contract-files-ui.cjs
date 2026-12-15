'use strict';
// A separate local archive for the three existing record types. Original server metadata is not modified.
function installContractFiles(){
 const bar=document.querySelector('.topbar-actions');if(!bar||!window.api?.contractFiles||document.getElementById('dm-contract-files-open'))return;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const btn=(text,fn,cls='btn btn-ghost')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b};
 const open=btn('مدارک محلی',show);open.id='dm-contract-files-open';bar.append(open);
 const d=el('dialog',undefined,'dm-contract-files');d.id='dm-contract-files';d.setAttribute('aria-label','آرشیو مدارک محلی');
 const header=el('header',undefined,'dm-cf-header'),heading=el('div');heading.append(el('h2','آرشیو مدارک محلی'),el('p','اسکن قرارداد، صورت‌وضعیت و استعلام قیمت'));
 const close=btn('بازگشت',()=>d.close());header.append(heading,close);
 const note=el('p','فایل‌ها در فضای آزمایشی دفتر مرکزی نگهداری می‌شوند؛ به پوشه مشترک یا پیوست‌های نسخه اصلی منتقل نمی‌شوند.','dm-cf-note');
 const controls=el('div',undefined,'dm-cf-controls'),type=el('select',undefined,'select'),record=el('select',undefined,'select');
 const label=(text,control)=>{const l=el('label',undefined,'field');l.append(el('span',text),control);return l};
 const kinds=[['contract','قرارداد','contracts'],['statement','صورت‌وضعیت','statements'],['inquiry','استعلام قیمت','inquiries']];
 for(const [id,title] of kinds)type.add(new Option(title,id));
 const add=btn('افزودن PDF / تصویر',()=>act('add'),'btn btn-primary');
 controls.append(label('نوع مدرک',type),label('رکورد مرتبط',record),add);
 const status=el('p','', 'dm-cf-status');status.setAttribute('role','status');
 const table=el('div',undefined,'dm-cf-list');
 d.append(header,note,controls,status,table);document.body.append(d);
 let busy=false,ticket=0;
 const scope=()=>({entity:type.value,id:record.value});
 function records(){
  const collection=kinds.find(x=>x[0]===type.value)?.[2];const db=window.Store?.get();
  const rows=Array.isArray(db?.[collection])?db[collection]:[];
  record.replaceChildren(new Option('— انتخاب رکورد —',''));
  for(const r of rows){if(typeof r.id!=='string'||!r.id)continue;const title=[r.no,r.subject||r.title||r.date].filter(v=>v!==undefined&&v!==null&&v!=='').join(' · ');record.add(new Option(title||r.id,r.id))}
  if(record.options.length>1)record.selectedIndex=1;
 }
 function setBusy(value){busy=value;type.disabled=record.disabled=close.disabled=value;add.disabled=value||!record.value;for(const b of table.querySelectorAll('button'))b.disabled=value}
 function paint(items){
  table.replaceChildren();if(!items.length){table.append(el('div','هنوز مدرکی برای این رکورد ثبت نشده است.','empty'));return}
  const t=el('table',undefined,'tbl'),h=t.createTHead().insertRow();for(const x of ['نام فایل','حجم','عملیات'])h.append(el('th',x));
  const b=t.createTBody();for(const item of items){const row=b.insertRow();row.insertCell().textContent=item.name;row.insertCell().textContent=Math.ceil(item.size/1024)+' KB';const ops=row.insertCell();
   ops.append(btn('ذخیره نسخه',()=>act('export',item.id),'btn btn-sm btn-ghost'),btn('حذف از آرشیو',()=>{if(confirm('مدرک از آرشیو محلی حذف شود؟ نسخه اصلی دست‌نخورده می‌ماند.'))void act('remove',item.id)},'btn btn-sm btn-danger'));
  }table.append(t);
 }
 async function act(op,id){
  if(busy||!record.value)return;const own=++ticket;setBusy(true);status.textContent='در حال انجام…';
  try{const result=await window.api.contractFiles({op,scope:scope(),id});if(own!==ticket||!d.open)return;
   if(result.items)paint(result.items);
   status.textContent=result.errors?.length?('ثبت‌شده: '+result.added+' | '+result.errors.join('؛ ')):result.saved?'نسخه فایل ذخیره شد.':result.cancelled?'عملیات لغو شد.':op==='remove'?'مدرک از فهرست فعال حذف شد.':op==='add'?result.added+' مدرک ثبت شد.':'';
  }catch(e){if(own===ticket)status.textContent='عملیات انجام نشد: '+e.message}
  finally{if(own===ticket)setBusy(false)}
 }
 function refresh(){table.replaceChildren();status.textContent='';setBusy(false);if(record.value)void act('list');else status.textContent='ابتدا یک رکورد ثبت یا انتخاب کنید.'}
 type.onchange=()=>{records();refresh()};record.onchange=refresh;
 d.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
 d.addEventListener('close',()=>{ticket++;setBusy(false)});
 function show(){if(d.open||!window.Store?.get())return;records();d.showModal();refresh()}
}
const contractFilesScript=()=>'('+installContractFiles.toString()+')();';
module.exports={contractFilesScript};
