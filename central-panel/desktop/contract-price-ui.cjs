'use strict';
const {createPriceBook}=require('../shared/contract-price-book.cjs');
function installPriceBook(createModel){
 const model=createModel(),store=window.Store,view=document.getElementById('view');
 if(!view)return;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const btn=(text,fn,cls='btn btn-ghost')=>{const n=el('button',text,cls);n.type='button';n.onclick=fn;return n};
 const field=(label,control)=>{const n=el('label',undefined,'field');n.append(el('span',label),control);return n};
 const catalog=()=>model.validate(store.get().dmPriceBook);
 const number=s=>{const v=window.U.toEn(s).replace(/[,\u066c]/g,'').replace(/\u066b/g,'.').trim();if(!/^\d+(\.\d{1,3})?$/.test(v))throw Error('عدد معتبر وارد کنید');return Number(v)};
 function persist(next){
  const db=store.get(),old=db.dmPriceBook;db.dmPriceBook=next;
  if(!window.dmContractFlush?.()){if(old===undefined)delete db.dmPriceBook;else db.dmPriceBook=old;throw Error('ذخیره ناموفق')}
 }
 function open(){
  if(document.querySelector('dialog[open]'))return;
  const draft=window.Wizard.getDraft();if(!draft||!view.querySelector('#items-tbl'))return;
  const d=el('dialog',undefined,'dm-contract-files');d.id='dm-price-book';
  const h=el('header',undefined,'dm-cf-header');h.append(el('h2','بانک نرخ'),btn('بازگشت',()=>d.close()));
  const form=el('div',undefined,'dm-price-fields'),fields={},spec=[['list','عنوان فهرست',120],['year','سال / نسخه',20],['code','کد ردیف',80],['desc','شرح',500],['unit','واحد',40],['price','نرخ واحد (ریال)',24]];
  for(const [k,label,max] of spec){const n=el('input',undefined,'input');n.maxLength=max;n.dataset.priceField=k;if(k==='price')n.inputMode='numeric';fields[k]=n;form.append(field(label,n))}
  const status=el('p','','dm-cf-status'),select=el('select',undefined,'select'),qty=el('input',undefined,'input');qty.inputMode='decimal';qty.value='1';select.dataset.priceSelect='';qty.dataset.priceQty='';
  const preview=el('p','','dm-cf-status');
  function selected(){const [id,revision]=select.value.split(':');return catalog().rows.find(r=>r.id===id&&r.revision===Number(revision)&&!r.archived)}
  function refresh(preferred=''){
   select.replaceChildren(new Option('انتخاب ردیف',''));for(const r of catalog().rows.filter(x=>!x.archived))select.add(new Option([r.list,r.year,r.code,r.desc,r.unit,r.price.toLocaleString('fa-IR')+' ریال'].join(' · '),r.id+':'+r.revision));
   if([...select.options].some(x=>x.value===preferred))select.value=preferred;sync();
  }
  function sync(){try{const r=selected();add.disabled=!r;archive.disabled=!r;preview.textContent=r?'مبلغ: '+model.amount(r.price,number(qty.value)).toLocaleString('fa-IR')+' ریال':''}catch(e){preview.textContent=e.message;add.disabled=true}}
  const save=btn('ثبت نسخه نرخ',()=>{try{
   const raw=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value.trim()]));raw.price=number(raw.price);
   const previous=catalog().rows.find(r=>!r.archived&&['list','year','code'].every(k=>model.key(r[k])===model.key(raw[k])));
   if(previous&&!confirm('نسخه جدید نرخ ثبت شود؟ قراردادهای قبلی بدون تغییر می‌مانند.'))return;
   const next=model.put(catalog(),raw,crypto.randomUUID());persist(next);const r=next.rows.at(-1);refresh(r.id+':'+r.revision);status.textContent='نسخه ثبت شد';
  }catch(e){status.textContent=e.message}},'btn btn-primary');save.dataset.priceSave='';
  const archive=btn('غیرفعال',()=>{try{const r=selected();if(r&&confirm('ردیف نرخ غیرفعال شود؟')){persist(model.archive(catalog(),r.id));refresh()}}catch(e){status.textContent=e.message}});
  const add=btn('افزودن به قرارداد',()=>{try{if(window.Wizard.getDraft()!==draft||!view.querySelector('#items-tbl'))throw Error('فرم قرارداد تغییر کرده است');const r=selected();if(!r)throw Error('ردیف را انتخاب کنید');const row=model.snapshot(catalog(),r.id,r.revision,number(qty.value),crypto.randomUUID());draft.items.push(row);d.close();window.Wizard.render()}catch(e){status.textContent=e.message}},'btn btn-primary');add.dataset.priceApply='';
  select.onchange=()=>{const r=selected();if(r)for(const [k,v] of Object.entries(fields))v.value=String(r[k]);sync()};qty.oninput=sync;
  const actions=el('div',undefined,'dm-contract-leave-actions');actions.append(save,archive);const use=el('div',undefined,'dm-price-use');use.append(field('ردیف نرخ',select),field('مقدار',qty));d.append(h,form,actions,use,preview,status,add);
  document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal();refresh();
 }
 function showQty(input){
  const row=window.Wizard.getDraft()?.items?.[Number(input.closest('[data-i]')?.dataset.i)];
  if(!row)return;const n=window.U.parseNum(row.qty);input.value=n?window.U.fmtNum(n,3):'';
 }
 function enhance(){const anchor=view.querySelector('#btn-add-item');if(anchor&&!document.getElementById('dm-price-book-open')){const b=btn('بانک نرخ',open);b.id='dm-price-book-open';anchor.after(b)}
  for(const input of view.querySelectorAll('#items-tbl input[data-k=qty]'))if(!input.dataset.dmQty){input.dataset.dmQty='1';showQty(input);input.addEventListener('blur',()=>queueMicrotask(()=>{if(input.isConnected)showQty(input)}))}
 }
 // Price snapshot is a provenance field, not a live connection; editing description/unit/rate detaches provenance.
 view.addEventListener('input',e=>{const inp=e.target;if(!inp.matches('#items-tbl input[data-k]')||!['desc','unit','price'].includes(inp.dataset.k))return;const i=Number(inp.closest('[data-i]')?.dataset.i),row=window.Wizard.getDraft()?.items?.[i];if(row?.dmPriceRef)delete row.dmPriceRef});
 const style=el('style');style.textContent='@media screen{.dm-price-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:12px;margin-block:12px}.dm-price-fields>.field,.dm-price-use>.field{display:grid;min-width:0;gap:5px}.dm-price-fields input,.dm-price-use :is(input,select){min-width:0;width:100%;height:36px}.dm-price-use{display:grid;grid-template-columns:minmax(0,1fr) minmax(80px,120px);gap:10px;margin-block:16px}}';document.head.append(style);
 new MutationObserver(enhance).observe(view,{childList:true,subtree:true});enhance();
}
const contractPriceScript=()=>'('+installPriceBook.toString()+')('+createPriceBook.toString()+');';
module.exports={contractPriceScript};
