'use strict';
const {locationPickerExpression}=require('./project-location-picker.cjs');
const {createWarehouseBalance}=require('../shared/warehouse-balance.cjs');
const {createWarehouseImport}=require('../shared/warehouse-import.cjs');
// Keep the original warehouse store and calculations; adapt only its isolated local persistence and chrome.
const {installOrderTransfer}=require('./order-transfer-ui.cjs');
const {createStatementTakeoff}=require('../shared/statement-takeoff.cjs');
function installWarehouse(pickLocation,createBalance,createImport,orderTransfer,createModel){
 const store=window.Store,app=window.App,db=store.get(),storage=localStorage,key='bana_material_v2',originalSet=Storage.prototype.setItem,read=p=>{const r=window.api.warehouseLedger(p);if(!r?.ok)throw Error(r?.error||'ذخیره ناموفق');return r.value};
 if(store.isServer())throw Error('Warehouse server mode blocked');
 const importer=createImport(),openTransfer=orderTransfer(store,createModel());
 const balance=createBalance(window.U);store.balanceRows=filters=>balance.rows(store.get(),filters);store.stockOf=(n,s,c,u)=>balance.stock(store.get(),n,s,c,u);
 let state='saved',revision=0,committed='';
 const snapshot=read({op:'load'});
 if(snapshot){const normalized=store.normalize(JSON.parse(snapshot.data));for(const k of Object.keys(db))delete db[k];Object.assign(db,normalized);revision=snapshot.rev;committed=JSON.stringify(db)}
 else{
  // Legacy loader silently falls back to empty on corrupt JSON: never initialize over such a cache.
  const cache=storage.getItem(key);if(cache){const original=JSON.parse(cache);if(!original||original.v!==2||!['materials','orders','arrivals','usages'].every(k=>Array.isArray(original[k])))throw Error('Warehouse cache requires recovery')}
  committed=JSON.stringify(db);const r=read({op:'save',expected:0,data:committed});if(r.status!=='saved')throw Error('Warehouse initial save failed');revision=r.rev;
 }
 function cache(raw){try{originalSet.call(storage,key,raw)}catch{}}
 cache(committed);
 Storage.prototype.setItem=function(k,v){
  if(this!==storage||String(k)!==key)return originalSet.call(this,k,v);
  try{const raw=String(v),r=read({op:'save',expected:revision,data:raw});if(r.status!=='saved'){state=r.status;throw Error('WAREHOUSE_NOT_SAVED')}revision=r.rev;committed=raw;state='saved';cache(raw)}
  catch(e){if(state==='saved')state='error';paint();throw e}
 };
 function paint(){
  const n=document.getElementById('save-state');if(!n)return;
  n.className='save-state '+(state==='saved'?'ok':'err');n.textContent=state==='saved'?'ذخیره محلی · نسخه '+new Intl.NumberFormat('fa-IR').format(revision):state==='conflict'?'تداخل نسخه':'ذخیره ناموفق';
  n.title='پشتیبان خودکار هر ۵ دقیقه · بدون اتصال به پوشه مشترک';
 }
 const prior=store.save;store.save=function(...args){const result=prior.apply(this,args);paint();return result};
 window.dmWarehouseSaved=()=>state==='saved'&&JSON.stringify(store.get())===committed;
 window.dmWarehouseBack=()=>{
  const pick=document.querySelector('.dm-project-choice[open],#dm-warehouse-import[open]');if(pick){pick.close();return true}
  const modal=[...document.querySelectorAll('#modal-host .modal-overlay')].at(-1);if(modal){modal.querySelector('.close-x')?.click();return true}
  if(location.hash!=='#balance'){app.go('balance');return true}return false;
 };
 const shell=document.querySelector('#app'),sidebar=shell.querySelector('.sidebar'),nav=sidebar.querySelector('#nav');
 sidebar.querySelector('.brand')?.remove();
 const header=document.createElement('div');header.className='dm-contract-rail-head';const title=document.createElement('strong');title.className='dm-contract-rail-title';title.textContent='انبار';
 const toggle=document.createElement('button');toggle.type='button';toggle.id='dm-contract-collapse';toggle.textContent='☰';header.append(title,toggle);sidebar.prepend(header);
 let collapsed=storage.getItem('dm-warehouse-rail')==='1';function rail(){shell.classList.toggle('dm-contract-collapsed',collapsed);toggle.title=collapsed?'باز کردن منو':'جمع کردن منو';toggle.setAttribute('aria-label',toggle.title);toggle.setAttribute('aria-expanded',String(!collapsed))}
 toggle.onclick=()=>{collapsed=!collapsed;try{storage.setItem('dm-warehouse-rail',collapsed?'1':'0')}catch{}rail()};rail();
 for(const b of nav.querySelectorAll('button'))b.title=b.textContent.trim();
 const note=document.createElement('div');note.id='dm-contract-pilot-notice';note.className='no-print';note.textContent='آزمایشی · داده محلی';note.title='داده محلی؛ ورود XLSX با سرستون مشخص و فرم Word عمومی. قالب رسمی سرور و RDF/XML هنوز پشتیبانی نمی‌شوند.';shell.querySelector('.main').insertBefore(note,document.getElementById('view'));
 const styles=document.createElement('style');styles.textContent='@media screen{.dm-warehouse-location-controls{display:grid;grid-template-columns:minmax(0,1fr) max-content;align-items:center;gap:8px;min-width:0;width:100%}.dm-warehouse-location-controls>.input{width:100%;min-width:0;max-width:100%;margin:0}.dm-warehouse-location-controls>.btn{white-space:nowrap;min-width:0;margin:0;height:var(--dm-control-height,36px)}@media(max-width:540px){.dm-warehouse-location-controls{grid-template-columns:minmax(0,1fr)}}}';document.head.append(styles);
 const selections=new WeakMap();
 store.exportOrder=async order=>{const r=await window.api.warehouseOffice({op:'order-template',order});if(!r.saved)throw Error('ذخیره خروجی لغو شد');return r};
 function matrixDialog(initial){
  if(document.querySelector('dialog[open]'))return;
  const el=(tag,t,cls)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(cls)n.className=cls;return n};
  const button=(t,fn,cls='btn btn-ghost')=>{const b=el('button',t,cls);b.type='button';b.onclick=fn;return b};
  const field=(t,input)=>{const n=el('label',undefined,'field');n.append(el('span',t),input);return n};
  const d=el('dialog',undefined,'dm-contract-files');d.id='dm-warehouse-import';
  const h=el('header',undefined,'dm-cf-header');h.append(el('h2','ورود درخواست Excel'),button('بازگشت',()=>d.close()));
  const controls=el('div',undefined,'dm-warehouse-import-fields'),file=el('input',undefined,'input'),basis=el('select',undefined,'select'),no=el('input',undefined,'input'),date=el('input',undefined,'input'),dest=el('input',undefined,'input'),requester=el('input',undefined,'input'),unitName=el('input',undefined,'input');
  file.type='file';file.accept='.xlsx';no.value=store.nextOrderNo();date.value=U.jStr(U.todayJ());basis.add(new Option('انتخاب مبنا',''));basis.add(new Option('جزئیات خالص','net'));basis.add(new Option('جمع ذخیره‌شده با پرت','waste'));
  let ref=null;const location=el('div',undefined,'dm-warehouse-location-controls');location.append(dest,button('انتخاب پروژه',async()=>{try{const r=await pickLocation(ref);if(!r||!d.open)return;ref=r.dmProjectRef;dest.value=[r.project,r.block,r.floor,r.unit].filter(Boolean).join(' / ')}catch(e){status.textContent=e.message}}));dest.oninput=()=>{ref=null};
  controls.append(field('فایل Rev-02',file),field('مبنای مقدار',basis),field('شماره',no),field('تاریخ',date),field('درخواست‌کننده',requester),field('واحد درخواست‌کننده',unitName),field('پروژه / مقصد',location));
  const maps=el('div',undefined,'dm-warehouse-import-fields'),preview=el('div',undefined,'tbl-wrap'),status=el('p','','dm-cf-status');const reductions=el('div'),accepted=new Set();
  let parsed=null,generation=0,choices={};
  const apply=button('ثبت سفارش',()=>{
   try{
    if(!d.open||!parsed||!basis.value||!window.dmWarehouseSaved())throw Error('ابتدا فایل، مبنا و وضعیت ذخیره را بررسی کنید');
    if(!U.jParse(date.value))throw Error('تاریخ معتبر وارد کنید');
    const mapping=Object.fromEntries(Object.entries(choices).map(([k,v])=>[k,v.value])),db=store.get(),before=structuredClone(db);
    const next=importer.prepareMatrix(db,parsed.matrix,basis.value,mapping,{approvedReductions:[...accepted],no:no.value.trim(),date:U.jStr(date.value),destination:dest.value.trim(),requester:requester.value.trim(),unitName:unitName.value.trim(),hash:parsed.hash,fileName:parsed.fileName,dmProjectRef:ref},()=>crypto.randomUUID());
    if(!confirm('سفارش با واحدهای انتخاب‌شده و مقادیر پیش‌نمایش ثبت شود؟ مقدار ذخیره‌شده فرمول ممکن است به‌روز نباشد. موجودی افزایش نمی‌یابد.'))return;
    for(const k of Object.keys(db))delete db[k];Object.assign(db,next);
    if(!store.save(true)){for(const k of Object.keys(db))delete db[k];Object.assign(db,before);throw Error('ذخیره ناموفق؛ سفارش ثبت نشد')}
    d.close();app.render();UI.toast('سفارش ثبت شد','ok');
   }catch(e){status.textContent=e.message}
  },'btn btn-primary');apply.disabled=true;
  function paint(){
   preview.replaceChildren();apply.disabled=true;if(!parsed||!basis.value)return;
   const mapping=Object.fromEntries(Object.entries(choices).map(([k,v])=>[k,v.value]));
   try{
    const rows=importer.matrixRows(store.get(),parsed.matrix,basis.value,mapping,[...accepted]);
    const t=el('table',undefined,'tbl tbl-compact'),head=t.createTHead().insertRow();for(const l of ['سلول','سایز','کد','شرح','واحد','مقدار','محل مصرف'])head.append(el('th',l));
    const body=t.createTBody();for(const r of rows){const tr=body.insertRow();for(const x of [r.dmMatrixSource.cell,r.dmMatrixSource.size,r.code,r.name,r.unit,r.qty,r.dest])tr.insertCell().textContent=String(x)}
    preview.append(t);status.textContent='واحد فایل و کالا کیلوگرم است. '+rows.length+' ردیف؛ جمع و پرت دوباره شمرده نمی‌شوند.';apply.disabled=false;
   }catch(e){status.textContent=e.message}
  }
  function mapControls(){
   maps.replaceChildren();choices={};accepted.clear();reductions.replaceChildren();if(!parsed||!basis.value){paint();return}
   if(basis.value==='waste')for(const issue of importer.wasteShortfalls(parsed.matrix)){
    const row=el('label'),box=el('input'),wrap=el('div');box.type='checkbox';
    box.onchange=()=>{if(box.checked)accepted.add(issue.cell);else accepted.delete(issue.cell);paint()};
    row.append(box,el('span',' کاهش را تأیید می‌کنم · '+importer.reductionLabel(issue)));
    wrap.append(row);reductions.append(wrap);
   }
   const used=new Set(parsed.matrix.items.filter(r=>r.basis===basis.value).map(r=>r.size));
   for(const size of parsed.matrix.sizes.filter(x=>used.has(x))){
    const sel=el('select',undefined,'select');sel.add(new Option('انتخاب کالای کیلوگرمی',''));
    for(const m of store.get().materials.filter(m=>m.active!==false&&m.code&&m.name&&importer.kgUnit(m.unit)))sel.add(new Option([m.code,m.name,m.spec,m.unit].filter(Boolean).join(' · '),m.id));
    choices[size]=sel;sel.onchange=paint;maps.append(field('سایز '+size,sel))
   }paint();
  }
  basis.onchange=mapControls;
  file.onchange=async()=>{const g=++generation;parsed=null;warning.textContent='';mapControls();status.textContent='';const f=file.files[0];if(!f)return;
   try{if(f.size>16*1024*1024)throw Error('حداکثر حجم ۱۶ مگابایت');const r=await window.api.warehouseOffice({op:'parse',kind:'order-matrix',name:f.name,bytes:new Uint8Array(await f.arrayBuffer())});if(g!==generation||!d.open)return;showMatrix(r)}
   catch(e){if(g===generation)status.textContent=e.message}
  };
  const warning=el('p','','dm-cf-status');
  function showMatrix(r){
   parsed=r;mapControls();
   warning.textContent=r.fileName+' — واحد Rev-02 کیلوگرم است. این فایل درخواست کالا است. فقط سفارش ثبت می‌شود و موجودی تغییر نمی‌کند. '+(r.cachedFormulaCount?r.cachedFormulaCount+' نتیجه ذخیره‌شده فرمول ممکن است قدیمی باشد. پیش از ثبت در Excel بررسی کنید.':'');
   if(!basis.value)status.textContent='مبنای مقدار و کالاهای متناظر را مشخص کنید.';
  }
  if(initial)showMatrix(initial);
  d.append(h,warning,controls,reductions,maps,preview,status,apply);document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal();
 }
 function importDialog(kind){
  if(document.querySelector('dialog[open]'))return;
  const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n};
  const btn=(v,fn,cls='btn btn-ghost')=>{const n=el('button',v,cls);n.type='button';n.onclick=fn;return n};
  const field=(v,n)=>{const l=el('label',undefined,'field');l.append(el('span',v),n);return l};
  const d=el('dialog',undefined,'dm-contract-files');d.id='dm-warehouse-import';const h=el('header',undefined,'dm-cf-header');h.append(el('h2',kind==='materials'?'ورود گروهی کدینگ مصالح':'ورود مصالح دریافتی از Excel'),btn('بازگشت',()=>d.close()));
  const file=el('input',undefined,'input');file.type='file';file.accept='.xlsx';file.dataset.whImportFile='';
  const controls=el('div',undefined,'dm-warehouse-import-fields');controls.append(field('فایل XLSX',file));
  const common=el('input',undefined,'input');common.maxLength=40;common.placeholder='فقط برای فایل بدون ستون واحد';
  if(kind==='materials')controls.append(field('واحد مشترک اختیاری',common),el('p','سرستون‌ها: کد کالا، شرح، واحد، مشخصات و گروه. دو ستون آخر اختیاری‌اند. برای حفظ صفرهای اول، کدها را در Excel متنی ذخیره کنید. حداکثر ۳۰۰ ردیف.','muted'));
  const date=el('input',undefined,'input'),order=el('select',undefined,'select');date.value=U.jStr(U.todayJ());order.add(new Option('بدون سفارش',''));
  if(kind==='arrivals'){for(const o of store.get().orders)order.add(new Option(o.no||o.id,o.id));controls.append(field('تاریخ ورود',date),field('سفارش',order))}
  const preview=el('div',undefined,'tbl-wrap'),status=el('p','','dm-cf-status');let parsed=null,generation=0;
  const apply=btn('ثبت ردیف‌ها',()=>{
   try{
    if(!parsed||!d.open||!window.dmWarehouseSaved())throw Error('ابتدا وضعیت ذخیره را بررسی کنید');
    if(kind==='arrivals'&&!U.jParse(date.value))throw Error('تاریخ معتبر وارد کنید');
    if(parsed.cachedFormulaCount&&!confirm('مقادیر ذخیره‌شده فرمول‌ها بدون محاسبه مجدد وارد شوند؟ صحت و تازگی آن‌ها را در Excel بررسی کنید.'))return;
    const db=store.get(),before=JSON.parse(JSON.stringify(db)),next=importer.prepare(db,kind,parsed.rows,{date:U.jStr(date.value),orderId:order.value,hash:parsed.hash,fileName:parsed.fileName},()=>crypto.randomUUID());
    for(const k of Object.keys(db))delete db[k];Object.assign(db,next);
    if(!store.save(true)){for(const k of Object.keys(db))delete db[k];Object.assign(db,before);throw Error('ذخیره ناموفق؛ داده ثبت نشد')}
    d.close();app.render();UI.toast('ردیف‌ها ثبت شدند','ok');
   }catch(e){status.textContent=e.message}
  },'btn btn-primary');apply.disabled=true;apply.dataset.whImportApply='';
  file.onchange=async()=>{const g=++generation;parsed=null;preview.replaceChildren();apply.disabled=true;status.textContent='';const f=file.files[0];if(!f)return;
   try{
    if(f.size>16*1024*1024)throw Error('حداکثر حجم ۱۶ مگابایت');
    const r=await window.api.warehouseOffice({op:'parse',kind,commonUnit:common.value,name:f.name,bytes:new Uint8Array(await f.arrayBuffer())});
    if(g!==generation||!d.open)return;if(r.matrix){d.close();matrixDialog(r);return}parsed=r;
    const keys=kind==='materials'?['code','name','spec','unit','category']:['code','name','spec','unit','qty'],labels={code:'کد',name:'شرح',spec:'مشخصات',unit:'واحد',category:'گروه',qty:'مقدار'};
    const table=el('table',undefined,'tbl tbl-compact'),head=table.createTHead().insertRow();for(const k of keys)head.append(el('th',labels[k]));
    const body=table.createTBody();for(const r of parsed.rows){const tr=body.insertRow();for(const k of keys)tr.insertCell().textContent=String(r[k]??'')}
    preview.append(table);status.textContent=U.toFa(parsed.rows.length)+' ردیف'+(parsed.cachedFormulaCount?' · '+U.toFa(parsed.cachedFormulaCount)+' نتیجه ذخیره‌شده فرمول؛ محاسبه یا تازگی آن تأیید نشده است.':'');apply.disabled=false;
   }catch(e){if(g===generation)status.textContent=e.message}
  };
  common.oninput=()=>{generation++;parsed=null;apply.disabled=true;preview.replaceChildren();status.textContent='برای به‌روزرسانی پیش‌نمایش از فیلد خارج شوید'};
  common.onchange=()=>file.onchange();
  d.append(h,controls,preview,status,apply);document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal();
 }
 const style2=document.createElement('style');style2.textContent='@media screen{.dm-warehouse-import-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:12px;margin-block:14px}.dm-warehouse-import-fields>.field{display:grid;gap:5px;min-width:0}.dm-warehouse-import-fields :is(input,select){width:100%;min-width:0;max-width:100%}}';document.head.append(style2);
 function updateStockPreview(){
  for(const row of document.querySelectorAll('#o-rows tr')){
   const cell=row.querySelector('[data-stock]'),unit=row.querySelector('[data-r=unit]')?.value||'',mat=store.byId('materials',row.querySelector('[data-r=materialId]')?.value),spec=row.querySelector('[data-r=spec]')?.value||mat?.spec||'';
   if(!cell)continue;const qty=mat?balance.stock(store.get(),mat.name,spec,mat.code,unit):null,number=qty===null?'—':window.UI.num(qty),label=unit?' '+unit:'';
   if(cell.textContent!==number+label){const small=document.createElement('span');small.className='mini';small.textContent=label;cell.replaceChildren(document.createTextNode(number),small)}
   cell.title=qty===null?'مصالح و واحد را انتخاب کنید':'پای کار همین واحد؛ بدون تبدیل ضمنی';
  }
 }
 function showOrderSource(order){
  if(document.querySelector('dialog[open]'))return;
  const d=document.createElement('dialog');d.className='dm-contract-files';d.id='dm-order-origin';
  function add(tag,text,cls){
   const node=document.createElement(tag);node.textContent=text;node.className=cls||'';d.append(node);return node;
  }
  add('h2','مترهٔ مبنای سفارش '+order.no);
  const lines=add('select','','select');lines.setAttribute('aria-label','ردیف سفارش');
  order.items.forEach((item,i)=>{if(item.dmSource)lines.add(new Option(item.code+' · '+item.name,String(i)))});
  lines.hidden=lines.length===1;
  const old=add('p',''),live=add('p',''),status=add('p','');
  status.setAttribute('role','status');
  const go=add('button','باز کردن ردیف در کتابخانهٔ متره','btn btn-primary');
  add('button','بستن','btn').onclick=()=>d.close();
  let seq=0;
  async function resolve(open){
   const id=++seq,index=Number(lines.value),item=order.items[index];
   old.textContent='مقدار سفارش از نسخهٔ '+item.dmSource.revision+' · '+item.dmSource.label+' · '+item.qty+' '+item.unit;
   go.hidden=true;live.textContent='';status.textContent='در حال بررسی مرجع…';
   try{
    if(!window.dmWarehouseSaved())throw Error('ذخیرهٔ انبار کامل نشده است.');
    const row=await window.api.orderSource({orderId:order.id,index,open});
    if(!d.open||seq!==id)return;
    if(open){d.close();return}
    live.textContent='مترهٔ فعلی · '+[row.project,row.location,row.description,row.label,'نسخهٔ '+row.revision,row.value+' '+row.unit].filter(Boolean).join(' · ');
    status.textContent=row.revision!==item.dmSource.revision?'نسخهٔ متره تغییر کرده است. مقدار سفارش حفظ شده است.':'مرجع با نسخهٔ سفارش یکسان است.';
    go.hidden=row.source!=='total';
   }catch(e){if(id===seq)status.textContent=e.message}
  }
  lines.onchange=()=>resolve(false);go.onclick=()=>resolve(true);
  d.onclose=()=>d.remove();document.body.append(d);d.showModal();resolve(false);
 }
 function enhance(){
  if(location.hash==='#orders')for(const row of document.querySelectorAll('#view [data-edit-order]')){
   const ops=row.querySelector('.ops');
   if(!ops||ops.querySelector('[data-order-origin]'))continue;
   const id=row.dataset.editOrder;
   if(!store.byId('orders',id)?.items?.some(item=>item.dmSource))continue;
   const origin=document.createElement('button');
   origin.dataset.orderOrigin=id;origin.className='btn btn-xs';origin.textContent='مبدأ متره';
   origin.onclick=e=>{e.stopPropagation();showOrderSource(store.byId('orders',id))};
   ops.append(origin);
  }
  document.querySelectorAll('[data-act=backup]').forEach(b=>b.remove());
  document.querySelectorAll('[data-act=open-data],[data-act=quit]').forEach(b=>{b.hidden=true;b.style.display='none'});
  for(const [selector,kind] of [['[data-act=material-import]','materials'],['[data-act=arrival-import]','arrivals']]){
   const anchor=document.querySelector(selector);if(!anchor||anchor.dataset.dmImport)continue;
   const b=anchor.cloneNode(false);b.removeAttribute('data-act');b.dataset.dmImport=kind;b.textContent=kind==='materials'?'ورود کدینگ از اکسل':'ورود Excel';b.onclick=()=>importDialog(kind);anchor.replaceWith(b);
  }
  const filters=document.querySelector('#view .filters');if(location.hash==='#orders'&&filters&&!filters.querySelector('[data-dm-matrix-import]')){const b=document.createElement('button');b.className='btn btn-sm';b.dataset.dmMatrixImport='';b.textContent='ورود درخواست Excel';b.onclick=()=>matrixDialog();const t=document.createElement('button');t.id='dm-order-transfer-open';t.className='btn btn-sm';t.textContent='درخواست از متره و مقایسه مصرف';t.onclick=openTransfer;filters.append(b,t)}
  if(location.hash==='#balance'&&filters&&!filters.querySelector('[data-dm-balance-export]')){
   const b=document.createElement('button');b.className='btn btn-sm';b.dataset.dmBalanceExport='';b.textContent='خروجی Excel';b.onclick=async()=>{try{if(!window.dmWarehouseSaved())throw Error('ابتدا اطلاعات را ذخیره کنید');await window.api.warehouseOffice({op:'balance',rows:store.balanceRows({})})}catch(e){UI.toast(e.message,'err')}};filters.append(b);
  }
  const download=document.querySelector('[data-act=download-json]');if(download&&download.textContent!=='خروجی JSON')download.textContent='خروجی JSON';
  const sub=document.getElementById('page-sub');if(sub)sub.hidden=true;
  const settings=document.getElementById('set-datadir');if(settings){const badge=settings.parentElement.querySelector('.ttl');if(badge&&badge.textContent!=='ذخیره محلی · پشتیبان خودکار')badge.textContent='ذخیره محلی · پشتیبان خودکار'}
  for(const id of ['o-dest','u-dest']){
  const input=document.getElementById(id);
  if(input&&!input.parentElement.querySelector('[data-warehouse-project]')){
   const b=document.createElement('button');b.type='button';b.className='btn btn-sm btn-ghost';b.dataset.warehouseProject='';b.textContent='انتخاب پروژه';
   b.onclick=async()=>{try{const r=await pickLocation(selections.get(input)?.dmProjectRef);if(!r||!input.isConnected)return;const label=[r.project,r.block&&'بلوک '+r.block,r.floor&&'طبقه '+r.floor,r.unit&&'واحد '+r.unit].filter(Boolean).join(' / ');input.value=label;selections.set(input,{label,dmProjectRef:r.dmProjectRef})}catch(e){window.UI.toast(e.message,'err')}};
   input.addEventListener('input',()=>selections.delete(input));const controls=document.createElement('div');controls.className='dm-warehouse-location-controls';input.replaceWith(controls);controls.append(input,b);
  }}
  // Never show a meaningless sum of different units in the arrivals list.
  if(location.hash==='#arrivals')for(const [i,row] of [...document.querySelectorAll('#view tbody tr')].entries()){
   const id=row.querySelector('[data-arr-del]')?.dataset.arrDel,a=id&&store.byId('arrivals',id),cell=row.cells[6];if(!a||!cell)continue;
   const byUnit=new Map();for(const it of a.items||[]){const u=String(it.unit||'').trim();byUnit.set(u,(byUnit.get(u)||0)+window.U.parseNum(it.qty))}
   if(byUnit.size>1){const label=[...byUnit].map(([u,v])=>window.UI.num(window.U.round(v,3))+' '+(u||'بدون واحد')).join(' / ');if(cell.textContent!==label)cell.textContent=label}
  }
  updateStockPreview();paint();
 }
 store.receiptQuantity=importer.receiptQuantity;
 store.validateArrival=function(order,items){
  const key=value=>String(value||'').trim().toLowerCase();
  if(!order||!items?.length||items.some(r=>!key(r.unit)||!order.items.some(i=>
    key(i.code)===key(r.code)&&key(i.unit)===key(r.unit)&&
    (key(r.code)||key(i.name)===key(r.name)&&key(i.spec)===key(r.spec))))){
   UI.toast('کد و واحد هر ردیف رسید باید با سفارش انتخاب‌شده یکسان باشد','err');
   return false;
  }
  return true;
 };
 const upsert=store.upsert;store.upsert=function(coll,obj){
  if(coll==='arrivals'&&obj.orderId){
   const order=store.byId('orders',obj.orderId);
   if(!store.validateArrival(order,obj.items))return false;
   if(order?.dmProjectRef)obj.dmProjectRef={...order.dmProjectRef}
  }
  if(coll==='orders'||coll==='usages'){
   const key=coll==='orders'?'destination':'dest',input=document.getElementById(coll==='orders'?'o-dest':'u-dest'),selected=input&&selections.get(input),previous=obj.id&&store.byId(coll,obj.id);
   if(coll==='orders'&&previous?.items?.some(i=>i.dmSource)){
    const old=previous.items[0],next=obj.items?.[0];
    if(obj.items.length!==1||next.code!==old.code||next.unit!==old.unit||Number(next.qty)!==Number(old.qty)||obj.destination!==previous.destination){
     UI.toast('مقدار و کالای درخواست متصل را از مرجع متره تغییر دهید','err');return false;
    }
    next.dmSource=old.dmSource;next.materialId=old.materialId;obj.dmHistory=previous.dmHistory;
   }
   if(selected&&selected.label===obj[key])obj.dmProjectRef=selected.dmProjectRef;
   else if(previous?.dmProjectRef&&previous[key]===obj[key])obj.dmProjectRef=previous.dmProjectRef;
  }
  return upsert.call(this,coll,obj);
 };
 const originalRender=app.render;app.render=function(...args){const r=originalRender.apply(this,args);enhance();return r};
 const originalGo=app.go;app.go=function(...args){const r=originalGo.apply(this,args);enhance();return r};
 app.onSaveState=paint;app.render();
 new MutationObserver(records=>{if(records.some(r=>r.target===document.getElementById('modal-host')))enhance();else if(records.some(r=>r.target.closest?.('#o-rows')))updateStockPreview()}).observe(document.getElementById('modal-host'),{childList:true,subtree:true});
 new MutationObserver(enhance).observe(document.getElementById('view'),{childList:true,subtree:false});
}
const warehouseScript=()=>'('+installWarehouse.toString()+')('+locationPickerExpression()+','+createWarehouseBalance.toString()+','+createWarehouseImport.toString()+','+installOrderTransfer.toString()+','+createStatementTakeoff.toString()+');';
module.exports={warehouseScript};
