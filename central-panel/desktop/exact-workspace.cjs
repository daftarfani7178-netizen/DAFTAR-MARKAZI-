'use strict';
const {createExactEngine}=require('../shared/exact-geometry.cjs');
const {locationPickerExpression}=require('./project-location-picker.cjs');
const {createProjectTools}=require('../shared/exact-project.cjs');
const catalog=require('../shared/exact-models.cjs');
const {buildExactXlsx}=require('../shared/exact-xlsx.cjs');
const {createCadContract}=require('../shared/exact-cad-contract.cjs');
const {mapAttributeRows}=require('../shared/attribute-import.cjs');
const {createTakeoffDashboard,dashboardCss}=require('./takeoff-dashboard.cjs');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const workspaceCss=readFileSync(path.join(__dirname,'../src/styles/exact-workspace.css'),'utf8');
function installExactWorkspace(createEngine,createTools,models,moduleId,makeXlsx,createCad,css,mapAttributes,createDashboard,overviewCss,pickLocation){
 if(document.getElementById('dm-exact-open'))return;
 const engine=createEngine(),pt=createTools(engine,models),cad=createCad(),key='dm-exact-v1:'+moduleId,rollbackKey=key+':before-import';
 const el=(tag,text,attrs={})=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);return x};
 const button=(text,fn)=>{const x=el('button',text,{type:'button',class:'dm-exact-button'});x.addEventListener('click',fn);return x};
 const style=el('style');style.textContent=css;document.head.append(style);
 const d=el('dialog',undefined,{id:'dm-exact-dialog','aria-label':'متره دقیق اجرایی'});
 const title=el('h2','متره دقیق اجرایی و لیستوفر'),notice=el('p','مقادیر از نقشه مصوب؛ بدون فرض طراحی. روش قدیمی و داده‌های آن تغییر نمی‌کنند. پروژه دقیق جداگانه ذخیره می‌شود؛ خروجی JSON برای انتقال بین دو ماژول و Excel یا CSV برای گزارش.');
 const status=el('p','',{id:'dm-exact-status',role:'status'});
 let project={version:1,name:'',rows:[]},editing=-1,loadError=false,formRevision=0;
 try{const s=localStorage.getItem(key);if(s)project=pt.parse(JSON.parse(s))}catch{loadError=true;status.textContent='داده دقیق قبلی قابل خواندن نیست. از پشتیبان بازیابی کنید؛ بازنویسی خودکار انجام نمی‌شود.'}
 const persist=()=>{if(loadError)throw Error('ابتدا پشتیبان معتبر بازیابی کنید');localStorage.setItem(key,JSON.stringify(project))};
 const labelInput=(parent,label,type='text',value='')=>{const wrap=el('label'),x=el('input',undefined,{type});const caption=el('span',undefined,{class:'dm-exact-field-title'});const parts=label.match(/^(.*)\s*\((mm|cm|m²|m³|m|kg\/m²|kg\/m|%|درجه)\)$/);if(parts){caption.append(document.createTextNode(parts[1]+' '),el('strong','('+parts[2]+')',{class:'dm-exact-unit'}))}else caption.textContent=label;wrap.append(caption);x.value=value;if(type==='number'){x.step='any';x.min='0'}wrap.append(x);parent.append(wrap);return x};
 const select=(parent,label,options)=>{const wrap=el('label',label),x=el('select');for(const [value,name] of options){const opt=el('option',name,{value});x.append(opt)}wrap.append(x);parent.append(wrap);return x};
 const top=el('div',undefined,{class:'dm-exact-grid'});const name=labelInput(top,'نام پروژه','text',project.name);name.maxLength=240;
 if(pickLocation&&window.api?.projectCatalog){const pick=button('انتخاب پروژه',async()=>{try{const before=project,r=await pickLocation(project.dmProjectRef,{projectOnly:true});if(!r||!d.open||before!==project)return;if(project.name&&project.name!==r.project&&!confirm('نام پروژه این دفترچه جایگزین شود؟'))return;if(commit({...project,name:r.project,dmProjectRef:r.dmProjectRef}))name.value=project.name}catch(e){status.textContent=e.message}});pick.id='dm-concrete-project-picker';name.parentElement.append(pick)}
 const form=el('div',undefined,{class:'dm-exact-grid'}),fields=el('div',undefined,{class:'dm-exact-grid'});
 const model=select(form,'مدل سازه',models.map(m=>[m.id,m.label]));
 const item=select(form,'پیشنهاد اقلام (در صورت انطباق با نقشه)',[['','انتخاب یا ورود دستی']]);
 const label=labelInput(form,'شرح قلم'),member=labelInput(form,'عضو/محل'),mark=labelInput(form,'شماره پوز'),shape=labelInput(form,'شکل یا کد خم'),reference=labelInput(form,'شماره نقشه / مرجع مصوب');
 for(const x of [label,member,mark,shape,reference])x.maxLength=240;
 const source=select(form,'منبع',[['site','اجرایی / کارگاه'],['factory','کارخانه‌ای']]);
 const method=select(form,'روش محاسبه',Object.entries(engine.labels));const unit=select(form,'واحد ورود مستقیم',['عدد','m','m²','m³','kg'].map(u=>[u,u]));
 const count=labelInput(form,'تعداد تکرار','number','1'),waste=labelInput(form,'پرت (%)','number','0');count.step='1';
 for(const [k,x] of Object.entries({name,model,item,label,member,mark,shape,reference,source,method,unit,count,waste}))x.dataset.exactControl=k;
 let inputs={};
 function updateFields(data={}){fields.replaceChildren();inputs={};for(const [k,l] of engine.fields[method.value]){inputs[k]=labelInput(fields,l,k==='bends'?'text':'number',data[k]??(['mass','deduct','solidExtra','extra'].includes(k)?'0':''));inputs[k].dataset.exactField=k;if(k==='bends')inputs[k].maxLength=240}unit.disabled=method.value!=='manual';if(engine.units[method.value])unit.value=engine.units[method.value];refreshPreview()}
 function updateModel(){const m=models.find(x=>x.id===model.value);item.replaceChildren(el('option','انتخاب یا ورود دستی',{value:''}));for(const [index,entry] of m.items.entries())item.append(el('option',entry.group+' — '+entry.label,{value:String(index+1)}));method.value=moduleId==='rebar'?'bar':m.geometry;updateFields()}
 model.addEventListener('change',updateModel);method.addEventListener('change',()=>updateFields());
 item.addEventListener('change',()=>{if(!item.value)return;const entry=models.find(m=>m.id===model.value).items[Number(item.value)-1];label.value=entry.label;method.value=entry.method;source.value=entry.source;if(entry.unit)unit.value=entry.unit;updateFields()});
 const summary=el('div',undefined,{class:'dm-exact-summary'}),tableWrap=el('div',undefined,{class:'dm-exact-scroll'});const table=el('table');tableWrap.append(table);
 const filters=el('div',undefined,{class:'dm-exact-grid'}),search=labelInput(filters,'جستجوی شرح، عضو، پوز یا نقشه'),filterSource=select(filters,'منبع اقلام',[['all','همه'],['site','کارگاهی'],['factory','کارخانه‌ای']]),filterModel=select(filters,'مدل',[['all','همه'],...models.map(m=>[m.id,m.label])]);
 const fmt=n=>n===null?'—':Number(n).toLocaleString('en-US',{maximumFractionDigits:6});
 const preview=el('div',undefined,{class:'dm-exact-preview','aria-live':'polite'});
 function refreshPreview(){try{const r=engine.calculate({method:method.value,unit:unit.value,count:count.value,waste:waste.value,data:Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value]))});preview.replaceChildren(el('p','مقدار خالص قلم'),el('strong',fmt(r.quantity)+' '+r.unit),el('p','با پرت: '+fmt(r.withWaste)+' '+r.unit),...(r.totalLength===null?[]:[el('p','طول کل: '+fmt(r.totalLength)+' m | تعداد: '+fmt(r.pieces)),...(r.cut===null?[]:[el('p','طول برش هر شاخه: '+fmt(r.cut)+' m')])]));}catch{preview.replaceChildren(el('p','پیش‌نمایش محاسبه'),el('strong','—'),el('p','ورودی‌های روش محاسبه را کامل کنید.'))}}
 for(const node of [form,fields]){node.addEventListener('input',refreshPreview);node.addEventListener('change',refreshPreview)}
 function render(){table.replaceChildren();const h=el('tr');for(const t of ['مدل','قلم / عضو / پوز','منبع','قطر mm','تکرار','قطعه/شاخه','واحد','خالص','با پرت','طول برش m','عملیات'])h.append(el('th',t));const head=el('thead');head.append(h);table.append(head);const body=el('tbody');let shown=0;project.rows.forEach((row,i)=>{const q=search.value.trim().toLowerCase();if((filterSource.value!=='all'&&row.source!==filterSource.value)||(filterModel.value!=='all'&&row.model!==filterModel.value)||(q&&![row.label,row.member,row.mark,row.reference,row.shape].join(' ').toLowerCase().includes(q)))return;shown++;const r=engine.calculate(row),tr=el('tr');for(const t of [models.find(m=>m.id===row.model).label,[row.label,row.member,row.mark].filter(Boolean).join(' / '),row.source==='factory'?'کارخانه':'کارگاه',r.kgm===null?'—':row.data.diameter,row.count,r.pieces??'—',r.unit,fmt(r.quantity),fmt(r.withWaste),fmt(r.cut)])tr.append(el('td',String(t)));const td=el('td');const remove=button('حذف',()=>{if(!confirm('حذف این قلم؟'))return;if(commit({...project,rows:project.rows.filter((_,j)=>j!==i)}))reset()});remove.classList.add('dm-exact-danger');td.append(button('ویرایش',()=>edit(i)),remove);tr.append(td);body.append(tr)});if(!shown){const tr=el('tr'),td=el('td',project.rows.length?'قلمی مطابق فیلتر یافت نشد.':'هنوز قلمی ثبت نشده است.',{colspan:'11',class:'dm-exact-empty'});tr.append(td);body.append(tr)}table.append(body);summary.replaceChildren(el('h3','جمع به تفکیک قلم، منبع و واحد'));for(const s of pt.totals(project.rows))summary.append(el('p',s.label+(s.diameter===null?'':' Ø'+s.diameter)+' | '+(s.source==='factory'?'کارخانه':'کارگاه')+' | '+fmt(s.quantity)+' '+s.unit+' | با پرت: '+fmt(s.withWaste)))}
 for(const n of [search,filterSource,filterModel])n.addEventListener(n===search?'input':'change',render);
 function commit(next){const old=project;try{if(next.dmProjectRef&&next.name!==old.name&&next.dmProjectRef===old.dmProjectRef){next={...next};delete next.dmProjectRef}const candidate=pt.parse(next);pt.totals(candidate.rows);project=candidate;persist();render();status.textContent='ذخیره شد.';return true}catch(e){project=old;status.textContent='ثبت نشد: '+e.message;return false}}
 function replaceProject(next){
  const hadError=loadError,previousBackup=localStorage.getItem(rollbackKey);
  if(!hadError)localStorage.setItem(rollbackKey,JSON.stringify(project));
  loadError=false;
  if(commit(next)){name.value=project.name;reset();return true}
  loadError=hadError;
  if(!hadError){if(previousBackup===null)localStorage.removeItem(rollbackKey);else localStorage.setItem(rollbackKey,previousBackup)}
  return false;
 }
 function reset(){formRevision++;editing=-1;for(const x of [label,member,mark,shape,reference])x.value='';source.value='site';count.value='1';waste.value='0';item.value='';updateFields();save.textContent='افزودن قلم'}
 function edit(i){formRevision++;const row=project.rows[i];editing=i;model.value=row.model;updateModel();for(const [x,k] of [[label,'label'],[member,'member'],[mark,'mark'],[shape,'shape'],[reference,'reference'],[source,'source'],[method,'method'],[unit,'unit'],[count,'count'],[waste,'waste']])x.value=row[k];updateFields(row.data);save.textContent='ثبت ویرایش';form.scrollIntoView({block:'nearest'})}
 const save=button('افزودن قلم',()=>{
  try{
   const row=pt.normalize({...(editing>=0&&project.rows[editing].origin?{origin:project.rows[editing].origin}:{}),model:model.value,label:label.value,member:member.value,mark:mark.value,shape:shape.value,reference:reference.value,source:source.value,method:method.value,unit:unit.value,count:count.value,waste:waste.value,data:Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value]))});
   const rows=project.rows.slice(),duplicate=pt.conflictingRow(rows,row,editing);
   if(duplicate>=0){status.textContent='این قلم یا روش جایگزین آن برای همین عضو، پوز و مرجع در ردیف '+(duplicate+1)+' ثبت شده است.';return}
   if(editing<0)rows.push(row);else rows[editing]=row;
   if(commit({...project,name:name.value,rows}))reset();
  }catch(e){status.textContent='ثبت قلم انجام نشد: '+(e.message.includes('Required label')?'شرح قلم و مرجع نقشه را وارد کنید.':e.message)}
 });
 save.classList.add('dm-exact-primary');
 const actions=el('div',undefined,{class:'dm-exact-actions'});
 if(moduleId==='concrete'&&pickLocation&&window.api?.publishConcrete)actions.append(button('ثبت برای صورت‌وضعیت و سفارش',async()=>{
  try{
   if(loadError||!project.dmProjectRef||name.value!==project.name)throw Error('ابتدا پروژه دفترچه را انتخاب و ذخیره کنید');
   const current=project,place=await pickLocation(project.dmProjectRef);
   if(!place||current!==project)return;
   if(place.dmProjectRef.projectId!==project.dmProjectRef.projectId)throw Error('محل باید متعلق به پروژه دفترچه باشد');
   if(!confirm('تمام سطوح و حجم‌های ذخیره‌شده این دفترچه به عنوان آخرین نسخه محل '+[place.project,place.block,place.floor,place.unit].filter(Boolean).join(' / ')+' ثبت شوند؟'))return;
   const rev=await window.api.publishConcrete({project,locationId:place.dmProjectRef.locationId});
   status.textContent='نسخه '+rev+' برای انتخاب در صورت‌وضعیت و سفارش آماده است';
  }catch(e){status.textContent=e.message}
 }));
actions.append(save,button('انصراف از ویرایش',reset),button('ذخیره نام پروژه',()=>commit({...project,name:name.value})));
 const downloads=el('div',undefined,{class:'dm-exact-actions'});
 async function download(filename,body,type){if(filename.endsWith('.xlsx'))body=await window.api.prepareWorkbook(body);const url=URL.createObjectURL(new Blob([body],{type}));const link=el('a',undefined,{href:url,download:filename});document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
 downloads.append(button('خروجی Excel',async()=>{try{const p=pt.parse({...project,name:name.value});await download('exact-takeoff.xlsx',makeXlsx([{name:'متره دقیق',report:true,title:'ریز متره اجرایی و لیستوفر',subtitle:'پروژه: '+p.name,rows:pt.table(p)},{name:'خلاصه اقلام',report:true,title:'خلاصه مقادیر و اقلام',subtitle:'پروژه: '+p.name,rows:pt.summaryTable(p)},{name:'تفکیک قطر',report:true,title:'خلاصه لیستوفر بر اساس قطر',subtitle:'پروژه: '+p.name,rows:pt.bbsTable(p)},{name:'ردیابی CAD',report:true,title:'مرجع و شناسه بلوک‌های برداشت‌شده',subtitle:'پروژه: '+p.name,rows:pt.sourceTable(p)}]),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}catch(e){status.textContent=e.message}}),button('خروجی CSV (Excel)',()=>{try{download('exact-takeoff.csv',pt.csv(pt.parse({...project,name:name.value})),'text/csv;charset=utf-8')}catch(e){status.textContent=e.message}}),button('پشتیبان JSON',()=>{try{download('exact-takeoff.json',JSON.stringify(pt.parse({...project,name:name.value}),null,2),'application/json')}catch(e){status.textContent=e.message}}));
 const print=button('پیش‌نمایش و چاپ متره دقیق',async()=>{
  print.disabled=true;
  try {
   const result=await window.api.exactPdfPreview(pt.parse({...project,name:name.value}));
   status.textContent=result.status==='preview'?'پیش‌نمایش باز شد؛ ذخیره یا چاپ را در پنجره گزارش انجام دهید.':'پیش‌نمایش لغو شد.';
  } catch(e){status.textContent='چاپ متره دقیق ناموفق بود: '+e.message}
  finally{print.disabled=false}
 });
 downloads.append(print);
 const file=el('input',undefined,{type:'file',accept:'.json,application/json','aria-label':'بازیابی پشتیبان دقیق'});file.hidden=true;
 file.addEventListener('change',async()=>{try{const chosen=file.files[0];if(!chosen)return;if(chosen.size>4*1024*1024)throw Error('فایل بیش از حد بزرگ است');const p=pt.parse(JSON.parse((await chosen.text()).replace(/^\ufeff/,'')));if(!confirm('جایگزینی پروژه دقیق فعلی با پشتیبان انتخاب‌شده؟'))return;replaceProject(p)}catch(e){status.textContent='بازیابی نشد: '+e.message}finally{file.value=''}});
 const cadFile=el('input',undefined,{type:'file',accept:'.json,application/json','aria-label':'ورود فایل اندازه‌گیری CAD'});cadFile.hidden=true;
 cadFile.addEventListener('change',async()=>{try{const chosen=cadFile.files[0];if(!chosen)return;if(chosen.size>4*1024*1024)throw Error('فایل بیش از حد بزرگ است');const r=cad.measure(JSON.parse((await chosen.text()).replace(/^\ufeff/,'')));if(r.status!=='done'){status.textContent='انتخاب CAD خالی یا لغو شده است.';return}
 if(!confirm('فایل اندازه‌گیری آفلاین؛ صحت نقشه و محاسبه را کنترل کنید. مقدار '+fmt(r.value)+' '+r.unit+' از '+r.uniqueCount+' شناسه یکتا. انتقال به فرم؟'))return;
 method.value='manual';unit.value=r.unit;updateFields({quantity:r.value});status.textContent='مقدار در فرم آماده است؛ شرح، مرجع نقشه و تعداد را بررسی و ثبت کنید. هیچ قلمی خودکار تغییر نکرد.';
 }catch(e){status.textContent='ورود CAD رد شد: '+e.message}finally{cadFile.value=''}});
 const cadControls=el('section');
 if(moduleId==='concrete'){
  const options=el('div',undefined,{class:'dm-exact-grid'});
  const cadActions=el('div',undefined,{class:'dm-exact-actions'});
  const cadMode=select(options,'نوع برداشت زنده',[['length','طول'],['area','مساحت']]);
  const cadUnit=select(options,'واحد فقط برای نقشهٔ بدون واحد',[['','اعلام نشده'],['0.001','میلی‌متر'],['0.01','سانتی‌متر'],['1','متر']]);
  cadMode.dataset.exactCad='mode';cadUnit.dataset.exactCad='unit';
  const cadRoles=el('fieldset',undefined,{class:'dm-cad-roles'});cadRoles.hidden=true;
  const errors={UNSAFE_SECURELOAD:'مقدار SECURELOAD برای برداشت امن مجاز نیست.',UNITLESS:'واحد نقشه نامشخص است. واحد را صریح انتخاب کنید.',
   COMPOSITE_AREA:'سطح مرکب یا مرز Hatch قابل تبدیل نیست. هم‌صفحه بودن، بسته بودن و مرزهای Hatch را بررسی کنید.',
   NONASSOCIATIVE_HATCH:'AutoCAD مرزهای این Hatch غیرارتباطی را در اختیار نمی‌گذارد. برای برداشت مرکب مرزها را جداگانه یا به صورت Region انتخاب کنید.',
   NONCOPLANAR:'مرزهای انتخاب‌شده هم‌صفحه نیستند.',SELF_INTERSECTION:'یکی از مرزها خودش را قطع می‌کند.',
   OPENING_OUTSIDE:'بازشو باید کاملاً در سطح بیرونی قرار بگیرد.',SELECTION_CHANGED:'نقشه یا اشیای انتخاب‌شده تغییر کرده‌اند. دوباره بخوانید.',
   BUSY:'اتوکد یا برداشت قبلی مشغول است.',DRAWING_CHANGED:'نقشه یا تنظیمات حین برداشت عوض شدند.',
   NOT_CONNECTED:'اتوکد باز یا قابل دسترسی نیست.',NO_DRAWING:'نقشه‌ای باز نیست.',UNSAVED_DRAWING:'ابتدا نقشهٔ آزمایشی را ذخیره کنید.',
   TIMEOUT:'پاسخ اتوکد در مهلت مقرر نرسید.',READER_MISSING:'خوانندهٔ ویندوزی ساخته یا نصب نشده است.',
   UNSUPPORTED_AREA:'مساحت این نوع یا شکل باز قابل برداشت نیست.',UNSUPPORTED_LENGTH:'طول این نوع شکل قابل برداشت نیست.',
   UNSUPPORTED_ENTITY:'نوع یکی از اشیا پشتیبانی نمی‌شود.'};
  let request=0,draft=null;
  function clearPreview(){draft=null;cadRoles.hidden=true;cadRoles.replaceChildren();recalculate.hidden=true;apply.hidden=true;}
  function markChanged(){formRevision++;if(draft)apply.disabled=true;}
  for(const control of [form,fields,top,options]){control.addEventListener('input',markChanged);control.addEventListener('change',markChanged)}
  function transfer(result,revision){
   if(revision!==formRevision){status.textContent='فرم تغییر کرده؛ برداشت دوباره لازم است.';return;}
   if(!confirm('نقشه: '+result.drawing+'\nمقدار: '+fmt(result.value)+' '+result.unit+' از '+result.uniqueCount+' شیء'+(result.outerArea===undefined?'':'\nاجتماع بیرونی: '+fmt(result.outerArea)+' m² | بازشو: '+fmt(result.openingArea)+' m²')+'\nانتقال به فرم؟')){
    status.textContent='مقدار قبلی حفظ شد.';return;
   }
   method.value='manual';unit.value=result.unit;updateFields({quantity:result.value});
   clearPreview();
   status.textContent='برداشت در فرم است. برای تغییر پروژه، قلم را ثبت کنید.';
  }
  function preview(result,revision){
   draft={result,revision};
   cadRoles.replaceChildren(el('legend','بازشوها را مشخص کنید'));
   for(const item of result.candidates){
    const label=el('label'),check=el('input',undefined,{type:'checkbox',value:item.handle});
    check.checked=result.openingHandles?.includes(item.handle)??false;
    label.append(check,el('span',item.type+' · '+item.handle+' · '+fmt(item.area)+' m²'));cadRoles.append(label);
   }
   cadRoles.hidden=false;recalculate.hidden=false;apply.hidden=false;apply.disabled=false;
   status.textContent='ناخالص '+fmt(result.outerArea)+' m²، بازشو '+fmt(result.openingArea)+' m²، خالص '+fmt(result.value)+' m²';
  }
  async function capture(openings=[],selection,transferPreview=false){
   const ticket=++request,revision=formRevision;
   read.disabled=true; recalculate.disabled=true; apply.disabled=true; stop.disabled=false;
   status.textContent='در حال خواندن انتخاب فعلی AutoCAD…';
   try{
    const mode=cadMode.value, unitless=cadUnit.value?Number(cadUnit.value):undefined;
    const r=await window.api.exactCadRead({mode,unitless,openings,selection});
    if(ticket!==request||!d.open)return;
    if(revision!==formRevision){status.textContent='فرم هنگام برداشت تغییر کرده؛ برداشت دوباره لازم است.';return;}
    if(r.status==='error'){status.textContent=errors[r.code]||'برداشت ناموفق بود. اتصال و انتخاب را بررسی کنید.';return;}
    if(r.status!=='done'){status.textContent='برداشت لغو شد یا انتخاب خالی بود.';return;}
    if(mode==='area'&&r.candidates?.length>1&&!transferPreview)preview(r,revision);
    else transfer(r,revision);
   }catch(e){if(ticket===request)status.textContent='برداشت ناموفق بود: '+e.message}
   finally{if(ticket===request){read.disabled=false;recalculate.disabled=false;stop.disabled=true}}
  }
  const read=button('خواندن انتخاب فعلی AutoCAD',()=>{clearPreview();capture()});
  const recalculate=button('محاسبه با بازشوهای انتخاب‌شده',()=>{
   if(draft)capture([...cadRoles.querySelectorAll('input:checked')].map(x=>x.value),draft.result.selection);
  });
  const apply=button('انتقال پیش‌نمایش به فرم',()=>{
   if(draft&&draft.revision===formRevision)capture(draft.result.openingHandles,draft.result.selection,true);
  });
  recalculate.hidden=true;apply.hidden=true;
  cadRoles.addEventListener('change',()=>{apply.disabled=true;status.textContent='ابتدا مساحت را با بازشوهای انتخاب‌شده دوباره محاسبه کنید.';});
  options.addEventListener('change',clearPreview);
  const stop=button('لغو برداشت',async()=>{
   request++;clearPreview();stop.disabled=true;status.textContent='برداشت لغو شد. مقدار قبلی حفظ شد.';
   try{await window.api.exactCadCancel();}finally{read.disabled=false;recalculate.disabled=false}
  });
  stop.disabled=true;d.addEventListener('close',()=>{if(!stop.disabled)stop.click()});
  d.addEventListener('cancel',e=>{e.preventDefault();if(!stop.disabled)stop.click()});
  cadActions.append(read,stop,recalculate,apply,button('ورود اندازه‌گیری CAD (JSON آفلاین)',()=>cadFile.click()),cadFile);
  cadControls.append(el('h3','برداشت از AutoCAD'),options,cadRoles,cadActions);
 }
 downloads.append(button('بازیابی / انتقال JSON',()=>file.click()),button('بازگشت به پیش از بازیابی',()=>{
  try{
   const raw=localStorage.getItem(rollbackKey);
   if(!raw){status.textContent='پروژهٔ قبلی برای بازگشت وجود ندارد.';return;}
   const previous=pt.parse(JSON.parse(raw));
   if(confirm('پروژهٔ پیش از بازیابی برگردانده شود؟')&&replaceProject(previous))status.textContent='پروژهٔ قبل از بازیابی برگشت.';
  }catch(e){status.textContent='بازگشت ناموفق بود: '+e.message}
 }),file);
 const attPanel=el('section',undefined,{class:'dm-exact-card'});
 if(moduleId==='rebar'){
  const attNote=el('p','بلوک‌های Attributeدار لیستوفر را در AutoCAD انتخاب کنید. تگ قطر، طول برش و تعداد را یک‌بار تطبیق دهید؛ واحد طول را صریح انتخاب کنید. اطلاعات فقط پس از پیش‌نمایش و تأیید ثبت می‌شود.',{class:'dm-exact-note'});
  const mapping=el('div',undefined,{class:'dm-exact-grid'}),attTable=el('div',undefined,{class:'dm-exact-scroll'}),attInfo=el('p','',{role:'status'});let draft=null,sourceData=null,ticket=0;
  const mapKey='dm-exact-attribute-map-v1';let savedMapping={};try{savedMapping=JSON.parse(localStorage.getItem(mapKey)||'{}')}catch{}
  const attUnit=select(mapping,'واحد طول برش Attribute',[['','انتخاب واحد'],['mm','میلی‌متر (mm)'],['cm','سانتی‌متر (cm)'],['m','متر (m)']]);
  const attModel=select(mapping,'مدل سازه برای برداشت',models.map(m=>[m.id,m.label]));
  if(['mm','cm','m'].includes(savedMapping.lengthUnit))attUnit.value=savedMapping.lengthUnit;
  const attBlock=select(mapping,'نوع بلوک لیستوفر',[['all','همه بلوک‌ها']]);
  if(typeof state!=='undefined'&&models.some(m=>m.id===state.typeId))attModel.value=state.typeId;
  const attRef=labelInput(mapping,'مرجع نقشه (اختیاری؛ پیش‌فرض نام DWG)');
  const tags={};for(const [k,l] of [['diameter','تگ قطر (mm)'],['length','تگ طول برش'],['quantity','تگ تعداد (خالی = هر بلوک یک قطعه)'],['mark','تگ پوز'],['member','تگ عضو'],['shape','تگ شکل'],['label','تگ شرح'],['reference','تگ مرجع']])tags[k]=select(mapping,l,[['','—']]);
  const importButton=button('ثبت گروهی اقلام تأییدشده',()=>{if(!draft)return;const rows=project.rows.slice(),accepted=[];let duplicates=0;for(const row of draft.rows){try{const r=pt.normalize(row);if(pt.conflictingRow(rows,r)>=0){duplicates++;continue}rows.push(r);accepted.push(r)}catch(e){attInfo.textContent='ورود رد شد: '+e.message;return}}if(!accepted.length){attInfo.textContent='قلم جدیدی وجود ندارد؛ '+duplicates+' تکراری.';return}if(!confirm(accepted.length+' قلم جدید ثبت شود؟ '+duplicates+' قلم تکراری نادیده گرفته می‌شود.'))return;try{if(!loadError)localStorage.setItem(rollbackKey,JSON.stringify(project))}catch(e){attInfo.textContent='ساخت پشتیبان قبل از ورود ناموفق بود؛ هیچ قلمی ثبت نشد.';return}if(commit({...project,name:name.value,rows})){reset();attInfo.textContent=accepted.length+' قلم ثبت شد؛ '+duplicates+' تکراری.';draft=null;importButton.disabled=true}});
  importButton.disabled=true;
  const recalcAtt=button('پیش‌نمایش لیستوفر',()=>{try{if(!sourceData)throw Error('ابتدا بلوک‌ها را بخوانید.');const config={model:attModel.value,lengthUnit:attUnit.value,reference:attRef.value,...Object.fromEntries(Object.entries(tags).map(([k,v])=>[k,v.value]))};draft=mapAttributes({...sourceData,blocks:sourceData.blocks.filter(b=>attBlock.value==='all'||b.name===attBlock.value)},config);if(!draft.errors.length&&draft.rows.length){try{savedMapping={lengthUnit:config.lengthUnit,...Object.fromEntries(Object.keys(tags).map(k=>[k,config[k]]))};localStorage.setItem(mapKey,JSON.stringify(savedMapping))}catch{}}const t=el('table'),h=el('tr');for(const x of ['Handle','پوز','شرح','قطر mm','طول برش m','تعداد','وزن kg'])h.append(el('th',x));const thead=el('thead');thead.append(h);t.append(thead);const body=el('tbody');let weight=0;for(const row of draft.rows){const r=engine.calculate(row);weight+=r.quantity;const tr=el('tr');for(const x of [row.origin.handle,row.mark,row.label,row.data.diameter,fmt(row.data.cut),row.count,fmt(r.quantity)])tr.append(el('td',String(x)));body.append(tr)}t.append(body);attTable.replaceChildren(t);for(const err of draft.errors)attTable.append(el('p',err.handle+' — '+err.error));attInfo.textContent=draft.rows.length+' قلم معتبر | '+draft.errors.length+' نامعتبر | وزن '+fmt(weight)+' kg';importButton.disabled=!draft.rows.length||draft.errors.length>0;}catch(e){draft=null;importButton.disabled=true;attInfo.textContent=e.message}});
  const read=button('خواندن Attribute از انتخاب فعلی AutoCAD',async()=>{const rev=++ticket;read.disabled=true;draft=null;importButton.disabled=true;try{const r=await window.api.exactCadAttributes();if(rev!==ticket||!d.open)return;if(r.status!=='done')throw Error('برداشت انجام نشد: '+(r.code||r.status));sourceData=r;attBlock.replaceChildren(el('option','همه بلوک‌ها',{value:'all'}),...[...new Set(r.blocks.map(b=>b.name))].sort().map(x=>el('option',x,{value:x})));const available=[...new Set(r.blocks.flatMap(b=>Object.keys(b.attributes)))].sort();for(const [key,control] of Object.entries(tags)){const old=control.value||savedMapping[key];control.replaceChildren(el('option','—',{value:''}),...available.map(x=>el('option',x,{value:x})));if(available.includes(old))control.value=old}attInfo.textContent=r.drawing+' | '+r.blocks.length+' بلوک خوانده شد؛ تگ‌ها را تطبیق دهید.';attTable.replaceChildren();}catch(e){sourceData=null;attInfo.textContent=e.message}finally{read.disabled=false}});
  mapping.addEventListener('input',()=>{draft=null;importButton.disabled=true});mapping.addEventListener('change',()=>{draft=null;importButton.disabled=true});
  d.addEventListener('close',()=>{ticket++;draft=null;sourceData=null;attTable.replaceChildren();importButton.disabled=true});
  const controls=el('div',undefined,{class:'dm-exact-actions'});controls.append(read,recalcAtt,importButton);
  attPanel.append(el('h3','ورود گروهی لیستوفر از Attribute'),attNote,mapping,controls,attInfo,attTable);
 }
 const section=(heading,...nodes)=>{const card=el('section',undefined,{class:'dm-exact-card'});card.append(el('h3',heading),...nodes);return card};
 const heading=el('div',undefined,{class:'dm-exact-heading'});heading.append(el('p',moduleId==='rebar'?'متره میلگرد / دفتر فنی':'متره بتن و سطح / دفتر فنی',{class:'dm-exact-eyebrow'}),title,el('p','متره بر اساس نقشه مصوب، مستقل از برآورد سریع',{class:'dm-exact-note'}));
 const header=el('header',undefined,{class:'dm-exact-header'});header.append(heading,button('بستن',()=>d.close()));
 const body=el('div',undefined,{class:'dm-exact-body'}),columns=el('div',undefined,{class:'dm-exact-columns'}),main=el('div',undefined,{class:'dm-exact-stack'}),side=el('div',undefined,{class:'dm-exact-stack'});
 fields.classList.add('dm-exact-fields');notice.className='dm-exact-note';
 if(moduleId==='rebar')main.append(attPanel);
 main.append(section('۱. مشخصات قلم و مدل سازه',form),section('۲. داده‌های محاسباتی',fields,actions));
 if(moduleId==='concrete'){cadControls.classList.add('dm-exact-card');main.append(cadControls)}
 side.append(section('پروژه',top,notice),section('نتیجه پیش از ثبت',preview),section('مدیریت و خروجی پروژه',downloads));
 columns.append(main,side);body.append(columns,section('۳. ریز متره و لیستوفر',filters,tableWrap),section('۴. خلاصه مقادیر',summary));d.append(header,body,status);document.body.append(d);updateModel();render();
 const open=button('متره دقیق / لیستوفر',()=>{if(!d.open)d.showModal()});open.id='dm-exact-open';open.classList.add('no-print');
 const host=document.querySelector('.header-actions')||document.querySelector('.app-header')||document.querySelector('header');if(host)host.append(open);else{open.style.position='fixed';open.style.insetInlineEnd='12px';open.style.bottom='12px';open.style.zIndex='99';document.body.append(open)}
 if(moduleId==='concrete'){
  const unitNames={'m':'متر','m²':'مترمربع','m³':'مترمکعب','kg':'کیلوگرم','عدد':'عدد'};
  const format=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2});
  const dashboard=createDashboard({
   id:'dm-concrete-landing',title:'داشبورد حجم بتن و سطح نمایان',
   actions:[
    {key:'quick',label:'برآورد سریع',note:'محاسبهٔ حجم، سطح و قالب‌بندی با فرم‌های موجود',open:()=>dashboard.dialog.close()},
    {key:'exact',label:'متره دقیق',note:'اقلام نقشه، برداشت هندسی و خروجی متره',open(){
     dashboard.dialog.close();
     d.addEventListener('close',dashboard.show,{once:true});
     open.click()
    }}
   ],
   read(){
    const totals=pt.totals(project.rows);
    const total=unit=>{
     const matching=totals.filter(row=>row.unit===unit);
     return matching.length?matching.reduce((sum,row)=>sum+row.quantity,0):null
    };
    return {
     context:project.name||'پروژهٔ متره دقیق هنوز نام‌گذاری نشده است.',
     metrics:[
      {key:'items',label:'اقلام متره دقیق',value:loadError?null:project.rows.length},
      {key:'volume',label:'جمع خالص اقلام حجمی',value:total('m³'),unit:unitNames['m³']},
      {key:'area',label:'جمع خالص اقلام سطحی',value:total('m²'),unit:unitNames['m²']}
     ],
     recentTitle:'آخرین اقلام پروژهٔ دقیق',
     empty:loadError?'پروژهٔ ذخیره‌شده به بازیابی نیاز دارد.':'هنوز قلمی در پروژه ثبت نشده است.',
     items:project.rows.slice(-5).reverse().map(row=>{
      const result=engine.calculate(row);
      return {name:row.label,details:[row.member,format.format(result.quantity)+' '+unitNames[result.unit]].filter(Boolean).join(' · ')}
     })
    }
   }
  },overviewCss);
  const home=button('داشبورد متره',dashboard.show);
  home.id='dm-concrete-dashboard-open';home.classList.add('btn','no-print');
  open.after(home);
  dashboard.show()
 }
}
function exactRendererScript(id){if(!['rebar','concrete'].includes(id))throw Error('Unsupported module');return '('+installExactWorkspace.toString()+')('+createExactEngine.toString()+','+createProjectTools.toString()+','+JSON.stringify(catalog)+','+JSON.stringify(id)+','+buildExactXlsx.toString()+','+createCadContract.toString()+','+JSON.stringify(workspaceCss)+','+mapAttributeRows.toString()+','+createTakeoffDashboard.toString()+','+JSON.stringify(dashboardCss)+','+locationPickerExpression()+');'}
module.exports={exactRendererScript,installExactWorkspace};
