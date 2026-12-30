import '../styles/quality.css';
const states={open:'در انتظار اصلاح',review:'در انتظار بازبینی',closed:'بسته',passed:'بدون نقص'};
const results={pass:'مطابق',fail:'دارای نقص',na:'نامرتبط'};
const events={create:'ثبت بازرسی',correct:'اعلام اصلاح',approve:'تأیید و بستن',return:'برگشت برای اصلاح',assign:'تغییر ارجاع'};
export async function qualityPanel({view,state,api,el,button,field,label,select,submit,projectSelect,projectName,persian,today,refresh,initial}){
 const root=el('div','در حال خواندن سوابق…','qc');view.append(root);
 const manager=['admin','planner'].includes(state.user.role);
 const call=p=>api('quality',p);
 let data;
 try{data=await call({action:'list'})}catch(e){root.textContent=e.message;return}
 const project=projectSelect(true),status=select([['','همهٔ وضعیت‌ها'],...Object.entries(states)]),query=field('search','',false);
 query.placeholder='شماره، عنوان، محل یا مرجع نقشه';
 for(const [f,n] of [[project,'پروژه'],[status,'وضعیت'],[query,query.placeholder]])f.setAttribute('aria-label',n);
 function list(){
  const bar=el('div',null,'tm-bar'),rows=el('div',null,'tm-list');
  bar.append(project,status,query);
  if(manager&&state.projects.length)bar.append(button('＋ ثبت بازرسی',()=>create()));
  root.replaceChildren(bar,rows);
  function draw(){
   rows.replaceChildren();
   const records=data.records.filter(r=>(!project.value||r.project===project.value)&&(!status.value||r.status===status.value)&&
    [r.title,r.number,r.site,r.area,r.reference,r.ncr,r.assignedName].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()));
   if(!records.length)rows.append(el('p',state.projects.length?'بازرسی ثبت‌شده‌ای با این مشخصات وجود ندارد.':'پروژهٔ فعال در دسترس نیست.'));
   for(const r of records.reverse()){
    const row=el('article'),info=el('div');
    info.append(el('strong',r.number+' · '+r.title),el('small',[projectName(r.project),r.site,r.area,persian(r.date),r.ncr&&'NCR '+r.ncr].filter(Boolean).join(' · ')));
    const overdue=r.status==='open'&&r.due<today();
    row.append(info,el('span',states[r.status]+(overdue?' · گذشته از موعد':''),overdue?'tm-error':'qc-state'),button('مشاهده و پیگیری',()=>detail(r)));
    rows.append(row);
   }
  }
  project.onchange=status.onchange=query.oninput=draw;draw();
 }
 function day(date){
  const d=field('date',date),wrap=label('تاریخ بازرسی',d),hint=el('small');
  const update=()=>hint.textContent=d.value?persian(d.value):'';
  d.oninput=update;update();wrap.append(hint);return {wrap,d};
 }
 function assignment(){
  const group=el('fieldset',null,'qc-grid'),person=select([]),{wrap,d}=day(today());
  wrap.firstChild.textContent='مهلت اصلاح';person.required=true;
  group.append(el('legend','ارجاع اقدام اصلاحی'),label('مسئول',person),wrap);
  function fill(id,current,deadline){
   person.replaceChildren(new Option('انتخاب مسئول',''));
   for(const u of state.users)if(u.active&&u.role!=='viewer'&&(u.role==='admin'||u.projects.includes(id)))person.add(new Option(u.name,u.id));
   person.value=current||'';d.value=deadline||today();d.oninput();
  }
  return {group,fill,values:()=>({assignee:person.value,due:d.value})};
 }
 function create(template){
  const form=el('form'),head=el('div',null,'tm-bar'),meta=el('div',null,'qc-grid'),sections=el('div');
  const proj=projectSelect(false,template?.project||project.value||undefined),loc=select([]),title=field('text',template?.title),area=field('text','',false),ref=field('text','',false),{wrap,d}=day(today());
  title.maxLength=140;area.maxLength=ref.maxLength=160;loc.required=true;
  const assign=assignment(),ncr=field('text','',false);
  ncr.maxLength=80;assign.group.append(label('شماره NCR در صورت صدور',ncr));
  function scope(){
   loc.replaceChildren();
   for(const x of data.locations.filter(x=>x.project===proj.value))loc.add(new Option(x.name,x.id));
   assign.fill(proj.value);
  }
  proj.onchange=scope;scope();
  head.append(el('strong','بازرسی اجرایی جدید'),button('انصراف',list));
  meta.append(label('پروژه',proj),label('محل پروژه',loc),label('محدودهٔ دقیق اجرا',area),label('عنوان بازرسی',title),wrap,label('شماره و ویرایش نقشه یا مدرک',ref));
  const entries=[];
  function adjust(){
   const failed=entries.some(x=>x.result.value==='fail');
   assign.group.hidden=assign.group.disabled=!failed;
   entries.forEach((x,i)=>{x.remove.disabled=entries.length===1;x.remove.setAttribute('aria-label','حذف بند '+(i+1))});
  }
  function add(criterion=''){
   const row=el('div',null,'qc-item'),name=field('text',criterion),result=select([['','انتخاب نتیجه'],...Object.entries(results)]),note=el('textarea');
   name.maxLength=500;note.maxLength=1000;result.required=true;
   const remove=button('حذف',()=>{entries.splice(entries.indexOf(entry),1);row.remove();more.disabled=false;adjust()});
   const entry={name,result,note,remove};entries.push(entry);
   result.onchange=()=>{note.required=['fail','na'].includes(result.value);note.placeholder=note.required?'شرح نقص یا دلیل نامرتبط بودن الزامی است':'';adjust()};
   row.append(label('معیار کنترل',name),label('نتیجه',result),label('مشاهده و مستند',note),remove);
   sections.append(row);adjust();
  }
  const more=button('＋ افزودن بند',()=>{if(entries.length<100){add();entries.at(-1).name.focus()}more.disabled=entries.length>=100});
  if(template)template.items.forEach(i=>add(i.criterion));else add();
  more.disabled=entries.length>=100;
  form.append(head,meta,sections,more,assign.group,el('p','هر بند دارای نقص در پرونده ثبت می‌شود. اصلاحات این بازرسی به یک مسئول ارجاع می‌شوند.'));
  submit(form,'ثبت نتیجهٔ بازرسی',async()=>{
   await call({action:'create',project:proj.value,location:loc.value,area:area.value,reference:ref.value,title:title.value,date:d.value,
    items:entries.map(x=>({criterion:x.name.value,result:x.result.value,note:x.note.value})),ncr:ncr.value,...assign.values()});
   await refresh('quality');
  });
  root.replaceChildren(form);title.focus();
 }
 function detail(r){
  const bar=el('div',null,'tm-bar');
  bar.append(button('بازگشت به سوابق',list),el('strong',r.number+' · '+r.title),el('span',states[r.status],'qc-state'));
  if(manager)bar.append(button('بازرسی جدید با همین بندها',()=>create(r)));
  root.replaceChildren(bar,el('p',[projectName(r.project),r.site,r.area,persian(r.date),r.reference,r.ncr&&'NCR '+r.ncr].filter(Boolean).join(' · ')));
  for(const i of r.items){
   const row=el('article'),info=el('div');
   info.append(el('strong',i.criterion),el('p',i.note));row.append(info,el('span',results[i.result],i.result==='fail'?'tm-error':''));root.append(row);
  }
  root.append(el('h3','سوابق اقدام و تأیید'));
  for(const e of r.events)root.append(el('p',[new Date(e.at).toLocaleString('fa-IR'),events[e.action],e.by,e.assignedName,e.due&&'تا '+persian(e.due),e.note].filter(Boolean).join(' · ')));
  const choices=r.status==='review'&&manager?['approve','return']:r.status==='open'?(manager?['correct','assign']:state.user.role==='member'?['correct']:[]):[];
  if(!choices.length)return;
  const form=el('form'),action=select([['','انتخاب اقدام'],...choices.map(k=>[k,events[k]])]),note=el('textarea'),assign=assignment();
  action.required=note.required=true;note.maxLength=1500;
  assign.fill(r.project,r.assignee,r.due);
  action.onchange=()=>assign.group.hidden=assign.group.disabled=!['return','assign'].includes(action.value);
  action.onchange();form.append(label('اقدام بعدی',action),label('شرح اصلاح، نتیجهٔ بازبینی یا دلیل ارجاع',note),assign.group);
  submit(form,'ثبت اقدام',async()=>{
   await call({id:r.id,version:r.version,action:action.value,note:note.value,...assign.values()});
   await refresh('quality');
  });
  root.append(form);
 }
 const selected=data.records.find(r=>r.id===initial);
 if(selected)detail(selected);else list();
}
