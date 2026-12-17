'use strict';
const {locationPickerExpression}=require('./project-location-picker.cjs');
const {createWarehouseBalance}=require('../shared/warehouse-balance.cjs');
// Keep the original warehouse store and calculations; adapt only its isolated local persistence and chrome.
function installWarehouse(pickLocation,createBalance){
 const store=window.Store,app=window.App,db=store.get(),storage=localStorage,key='bana_material_v2',originalSet=Storage.prototype.setItem,read=p=>{const r=window.api.warehouseLedger(p);if(!r?.ok)throw Error(r?.error||'ذخیره ناموفق');return r.value};
 if(store.isServer())throw Error('Warehouse server mode blocked');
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
  const pick=document.querySelector('.dm-project-choice[open]');if(pick){pick.close();return true}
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
 const note=document.createElement('div');note.id='dm-contract-pilot-notice';note.className='no-print';note.textContent='آزمایشی · داده محلی';note.title='اتصال پوشه مشترک، ورود فایل ASA و فرم Word سرور هنوز فعال نیست.';shell.querySelector('.main').insertBefore(note,document.getElementById('view'));
 const styles=document.createElement('style');styles.textContent='@media screen{.dm-warehouse-location-controls{display:grid;grid-template-columns:minmax(0,1fr) max-content;align-items:center;gap:8px;min-width:0;width:100%}.dm-warehouse-location-controls>.input{width:100%;min-width:0;max-width:100%;margin:0}.dm-warehouse-location-controls>.btn{white-space:nowrap;min-width:0;margin:0;height:var(--dm-control-height,36px)}@media(max-width:540px){.dm-warehouse-location-controls{grid-template-columns:minmax(0,1fr)}}}';document.head.append(styles);
 const selections=new WeakMap();
 function updateStockPreview(){
  for(const row of document.querySelectorAll('#o-rows tr')){
   const cell=row.querySelector('[data-stock]'),unit=row.querySelector('[data-r=unit]')?.value||'',mat=store.byId('materials',row.querySelector('[data-r=materialId]')?.value),spec=row.querySelector('[data-r=spec]')?.value||mat?.spec||'';
   if(!cell)continue;const qty=mat?balance.stock(store.get(),mat.name,spec,mat.code,unit):null,number=qty===null?'—':window.UI.num(qty),label=unit?' '+unit:'';
   if(cell.textContent!==number+label){const small=document.createElement('span');small.className='mini';small.textContent=label;cell.replaceChildren(document.createTextNode(number),small)}
   cell.title=qty===null?'مصالح و واحد را انتخاب کنید':'پای کار همین واحد؛ بدون تبدیل ضمنی';
  }
 }
 function enhance(){
  document.querySelectorAll('[data-act=backup]').forEach(b=>b.remove());
  document.querySelectorAll('[data-act=open-data],[data-act=quit],[data-act=material-import],[data-act=arrival-import],[data-print]').forEach(b=>{b.hidden=true;b.style.display='none'});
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
 const upsert=store.upsert;store.upsert=function(coll,obj){
  if(coll==='arrivals'&&obj.orderId){const order=store.byId('orders',obj.orderId);if(order?.dmProjectRef)obj.dmProjectRef={...order.dmProjectRef}}
  if(coll==='orders'||coll==='usages'){
   const key=coll==='orders'?'destination':'dest',input=document.getElementById(coll==='orders'?'o-dest':'u-dest'),selected=input&&selections.get(input),previous=obj.id&&store.byId(coll,obj.id);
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
const warehouseScript=()=>'('+installWarehouse.toString()+')('+locationPickerExpression()+','+createWarehouseBalance.toString()+');';
module.exports={warehouseScript};
