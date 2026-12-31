import {icon} from '../design-system/icons.js';
import '../styles/team.css';
import {qualityPanel} from './quality.js';
const api=(op,data)=>window.centralPanel.team(op,data);
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const button=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b};
function field(type,value='',required=true){
 const f=el('input');f.type=type;f.value=value;f.required=required;return f;
}
function select(items,value){
 const s=el('select');for(const [id,name] of items)s.add(new Option(name,id));if(value!=null)s.value=value;return s;
}
function label(text,node){const l=el('label',text);l.append(node);return l}
const fmt=n=>Number(n).toLocaleString('fa-IR',{maximumFractionDigits:4});
const roles={admin:'مدیر کل',planner:'مسئول پروژه',member:'مجری وظایف',viewer:'مشاهده‌گر'};
const states={open:'باز',doing:'در حال انجام',done:'تکمیل‌شده',cancelled:'لغوشده'};
const reasons={late:'گذشته از موعد',due:'امروز',soon:'نزدیک به موعد',changed:'وظیفهٔ جدید یا تغییرکرده',finished:'تکمیل وظیفه',cancelled:'لغو وظیفه'};
const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const persian=d=>new Date(d+'T12:00:00').toLocaleDateString('fa-IR');
function reason(t){
 if(t.status==='done')return 'finished';
 if(t.status==='cancelled')return 'cancelled';
 const days=(Date.parse(t.due)-Date.parse(today()))/86400000;
 return days<0?'late':days===0?'due':days<=t.remind?'soon':'changed';
}
function submit(form,title,fn){
 const b=el('button',title,'tm-primary'),err=el('p','','tm-error');
 err.setAttribute('role','alert');form.append(b,err);
 form.onsubmit=async e=>{e.preventDefault();if(b.disabled)return;b.disabled=true;err.textContent='';
  try{await fn()}catch(error){err.textContent=error.message}finally{b.disabled=false}
 };
}
export function login(root,ready){
 const form=el('form',null,'tm tm-login'),name=field('text'),pwd=field('password');
 name.autocomplete='username';pwd.autocomplete='current-password';
 form.append(el('h1','دفتر مرکزی'),label('نام کاربری',name),label('رمز عبور',pwd));
 submit(form,'ورود',async()=>{await api('login',{name:name.value,password:pwd.value});await ready()});
 root.replaceChildren(form);name.focus();
}
export function teamPanel(standalone=false){
 const box=el('section',null,'tm'),nav=el('div',null,'tm-bar'),view=el('div'),error=el('p','','tm-error');
 box.append(nav,error,view);error.setAttribute('role','alert');
 let state,current=standalone?'tasks':'',interval,generation=0;
 const projectName=id=>state.projects.find(p=>p.id===id)?.name||'';
 const owner=t=>state.users.find(u=>u.id===t.assignee)?.name||t.assignedName;
 const projectSelect=(all,id)=>select([...(all?[['','همهٔ پروژه‌ها']]:[]),...state.projects.map(p=>[p.id,p.name])],id);
 const unread=t=>(!['done','cancelled'].includes(t.status)||t.byId!==state.user.id)&&!state.read.some(r=>r.id===t.id&&r.version===t.version&&r.reason===reason(t));
 function menu(){
  nav.replaceChildren();
  const count=state.tasks.filter(unread).length+state.decisions.length;
  if(box.isConnected&&document.getElementById('team-alerts'))document.getElementById('team-alerts').textContent='اعلان‌ها · '+fmt(count);
  for(const [key,text] of [['tasks','وظایف'],['quality','کنترل کیفیت'],['alerts','اعلان‌ها · '+fmt(count)],['reports','جست‌وجو و گزارش‌ساز'],['users','کاربران و دسترسی']]){
   if(key==='users'&&state.user.role!=='admin'||key==='reports'&&state.user.role==='member')continue;
   const b=button(text,()=>open(!standalone&&current===key?'':key));b.dataset.team=key;
   b.prepend(icon({tasks:'tasks',quality:'quality',alerts:'alerts',reports:'report-builder',users:'users'}[key]));
   b.setAttribute('aria-pressed',String(current===key));if(key==='alerts'&&count)b.className='tm-badge';
   nav.append(b);
  }
  if(state.enabled)nav.append(el('small',state.user.name+' · '+roles[state.user.role]),button('خروج و بستن',()=>window.close()));
 }
 async function refresh(tab=current){
  try{
   state=await api('list');open(tab);
   if(!interval)interval=setInterval(()=>{
    if(!box.isConnected){clearInterval(interval);return}
    if(box.closest('[hidden]')){menu();return}
    if(!view.querySelector('form')){menu();if(current==='alerts')tasks(true)}
   },60000);
  }catch(e){error.textContent=e.message}
 }
 function open(tab,query=''){
  current=tab;generation++;error.textContent='';view.replaceChildren();menu();
  if(tab==='tasks'||tab==='alerts')tasks(tab==='alerts');
  if(tab==='quality')qualityPanel({view,state,onDecisions:items=>{state.decisions=items;menu()},api,el,button,field,label,select,submit,projectSelect,projectName,persian,today,refresh,initial:query});
  if(tab==='users')accounts();
  if(tab==='reports')reports(query);
 }
 box.search=async q=>{await ready;if(state){open(q===null?'alerts':'reports',q);box.scrollIntoView({block:'start'})}};
 function tasks(alerts){
  view.replaceChildren();
  const bar=el('div',null,'tm-bar'),project=projectSelect(true),filter=select([['','همهٔ وضعیت‌ها'],...Object.entries(states)]);
  const q=field('search','',false);q.placeholder='عنوان، توضیح یا مسئول';q.setAttribute('aria-label',q.placeholder);
  const list=el('div',null,'tm-list');
  if(!alerts){
   bar.append(project,filter,q);
   if(['admin','planner'].includes(state.user.role))bar.append(button('＋ وظیفهٔ جدید',()=>editTask(null,project.value)));
  }else bar.append(el('strong','اعلان‌های خوانده‌نشده'));
  const overview=el('div',null,'team-counts');
  if(!alerts)view.append(overview);
  view.append(bar,list);
  function draw(){
   list.replaceChildren();
   const term=q.value.trim().toLowerCase();
   const matches=state.tasks.filter(task=>alerts?unread(task):
    (!project.value||project.value===task.project)&&
    [task.title,task.note,owner(task)].join(' ').toLowerCase().includes(term));
   const items=matches.filter(task=>alerts||!filter.value||filter.value===task.status)
    .sort((a,b)=>a.due.localeCompare(b.due)||a.priority.localeCompare(b.priority));
   if(!alerts){
    overview.replaceChildren();
    const groups=[['open','باز','tasks'],['doing','در حال انجام','monthly-trend'],['done','تکمیل‌شده','action-check'],['cancelled','لغوشده','action-cancel']];
    const totals=new Map();
    for(const task of matches)totals.set(task.status,(totals.get(task.status)||0)+1);
    for(const [key,label,symbol] of groups){
     const chip=button('',()=>{filter.value=filter.value===key?'':key;draw();overview.querySelector('[data-task-state="'+key+'"]').focus({preventScroll:true})});
     chip.dataset.taskState=key;
     chip.setAttribute('aria-pressed',String(filter.value===key));
     chip.append(icon(symbol),el('span',label),el('strong',fmt(totals.get(key)||0)));
     const share=el('i',null,'task-share');
     share.setAttribute('aria-hidden','true');
     share.style.width=(matches.length?100*(totals.get(key)||0)/matches.length:0)+'%';
     chip.append(share);
     overview.append(chip);
    }
   }
   if(alerts)for(const d of state.decisions){
    const row=el('article');row.append(el('strong',d.number+' · '+d.title),el('span',projectName(d.project)),button('بررسی درخواست',()=>open('quality',{doc:d.id})));list.append(row);
   }
   if(!items.length&&!list.childElementCount)list.append(el('p',alerts?'اعلان تازه‌ای ندارید.':'وظیفه‌ای با این مشخصات وجود ندارد.'));
   for(const t of items){
    const row=el('article'),info=el('div'),active=!['cancelled','done'].includes(t.status);
    info.append(el('strong',t.title),el('small',[projectName(t.project),owner(t),states[t.status],t.priority==='high'?'اولویت بالا':''].filter(Boolean).join(' · ')));
    if(t.note)info.append(el('p',t.note));
    row.append(info,el('span',persian(t.due)+(active||alerts?' · '+reasons[reason(t)]:''),active&&reason(t)==='late'?'tm-error':''));
    if(alerts)row.append(button('خواندم',async()=>{try{await api('read',{id:t.id,version:t.version,reason:reason(t)});await refresh()}catch(e){error.textContent=e.message}}));
    if(t.inspection)row.append(button('پروندهٔ بازرسی',()=>open('quality',t.inspection)));
    else if(['admin','planner'].includes(state.user.role)||state.user.role==='member'&&t.status!=='cancelled')row.append(button('ویرایش',()=>editTask(t)));
    list.append(row);
   }
  }
  project.onchange=filter.onchange=q.oninput=draw;draw();
 }
 function editor(title){
  const f=el('form',null,'tm-form');f.append(el('strong',title),button('انصراف',()=>open(current)));
  view.replaceChildren(f);return f;
 }
 function editTask(t,projectId){
  const f=editor(t?'ویرایش وظیفه':'وظیفهٔ جدید'),member=state.user.role==='member';
  const project=projectSelect(false,t?.project||projectId||undefined),title=field('text',t?.title),note=el('textarea');
  note.value=t?.note||'';note.maxLength=1500;title.maxLength=160;
  const due=field('date',t?.due||today()),days=field('number',t?.remind??1),when=el('small',persian(due.value));
  due.onchange=()=>when.textContent=due.value?persian(due.value):'';
  days.min=0;days.max=365;
  const priority=select([['normal','عادی'],['high','بالا']],t?.priority);
  const status=select(Object.entries(states).filter(([s])=>!member||s!=='cancelled'),t?.status);
  const person=el('select');person.required=true;
  function fill(){
   person.replaceChildren();
   for(const u of state.users)if(u.active&&u.role!=='viewer'&&(u.role==='admin'||u.projects.includes(project.value)))person.add(new Option(u.name,u.id));
   if(t&&project.value===t.project)person.value=t.assignee;
  }
  fill();project.onchange=fill;
  if(!member){
   if(!state.projects.length){f.append(el('p','ابتدا در قراردادها یک پروژه تعریف کنید.'));return}
   const deadline=label('سررسید میلادی',due);deadline.append(when);
   f.append(label('پروژه',project),label('عنوان',title),label('مسئول',person),deadline,label('یادآوری از چند روز قبل',days),label('اولویت',priority),label('توضیحات',note));
  }else f.append(el('p',t.title));
  f.append(label('وضعیت',status));
  submit(f,'ذخیرهٔ وظیفه',async()=>{
   await api('task',{id:t?.id,version:t?.version,project:project.value,assignee:person.value,title:title.value,note:note.value,due:due.value,remind:days.valueAsNumber,priority:priority.value,status:status.value});
   await refresh('tasks');
  });
 }
 function accounts(){
  view.append(el('p','مدیر به کل برنامه دسترسی دارد. مسئول پروژه وظایف را مدیریت می‌کند و گزارش می‌گیرد. مشاهده‌گر وظایف و گزارش‌های پروژه را می‌بیند و مجری فقط وظایف خودش را به‌روز می‌کند.'));
  if(!state.enabled)view.append(el('p','پس از تعریف مدیر، ورود در اجرای بعدی الزامی است. رمز مدیر را در محل امن نگه دارید. این حساب‌ها مخصوص همین پروفایل محلی‌اند.'));
  view.append(button(state.enabled?'＋ کاربر جدید':'تعریف مدیر و فعال‌سازی ورود',()=>editUser()));
  if(state.enabled)for(const u of state.users){
   const row=el('article');row.append(el('strong',u.name),el('span',roles[u.role]+(u.active?'':' · غیرفعال')),button('ویرایش',()=>editUser(u)));view.append(row);
  }
 }
 function editUser(u){
  const f=editor(u?'ویرایش کاربر':'حساب جدید'),name=field('text',u?.name),password=field('password','',!u),confirm=field('password','',!u);
  password.minLength=10;password.autocomplete=confirm.autocomplete='new-password';
  f.append(label('نام کاربری',name),label(u?'رمز جدید اختیاری':'رمز عبور · حداقل ۱۰ نویسه',password),label('تکرار رمز',confirm));
  const role=select(Object.entries(roles),u?.role||'viewer'),active=field('checkbox','',false),access=el('fieldset');
  active.checked=u?.active??true;access.append(el('legend','پروژه‌های مجاز'));
  if(state.enabled&&u?.id!==state.user.id){
   f.append(label('نقش',role),label('حساب فعال',active),access);
   for(const p of state.projects){const c=field('checkbox',p.id,false);c.checked=u?.projects.includes(p.id)??false;access.append(label(p.name,c))}
   role.onchange=()=>access.hidden=role.value==='admin';role.onchange();
  }
  submit(f,'ثبت حساب',async()=>{
   if(password.value!==confirm.value)throw Error('تکرار رمز مطابقت ندارد');
   await api(state.enabled?'user':'setup',{id:u?.id,version:u?.version,name:name.value,password:password.value,active:active.checked,role:role.value,projects:[...access.querySelectorAll(':checked')].map(c=>c.value)});
   await refresh('users');
  });
 }
 function reports(query){
  const bar=el('div',null,'tm-bar'),q=field('search',query,false),project=projectSelect(true),type=select([['','همهٔ بخش‌ها']]);
  q.placeholder='جست‌وجوی سراسری';q.setAttribute('aria-label',q.placeholder);
  const cols=el('details'),wrap=el('div',null,'tm-table'),status=el('p'),pages=el('div',null,'tm-bar');
  cols.append(el('summary','انتخاب ستون‌ها'));
  const prev=button('قبلی',()=>load(offset-100)),next=button('بعدی',()=>load(offset+100)),count=el('span');
  const out=button('خروجی Excel',async()=>{
   out.disabled=true;try{if(await api('export',filter()))status.textContent='فایل ذخیره شد.'}catch(e){status.textContent=e.message}finally{out.disabled=false}
  });
  out.disabled=true;pages.append(prev,count,next);bar.append(q,project,type,button('جست‌وجو',()=>load(0)),out);view.append(bar,cols,status,wrap,pages);
  let offset=0,seq=0,timer;
  const token=generation;
  function filter(){return {query:q.value,project:project.value,type:type.value,offset,columns:cols.querySelector('input')?[...cols.querySelectorAll(':checked')].map(c=>Number(c.value)):undefined}}
  async function load(start){
   if(token!==generation)return;
   const n=++seq;offset=start;out.disabled=true;status.textContent='در حال خواندن اطلاعات…';
   try{
    const result=await api('report',filter());
    if(n!==seq||token!==generation)return;
    if(!cols.querySelector('input')){
     result.columns.forEach((text,i)=>{const c=field('checkbox',i,false);c.checked=true;c.onchange=()=>load(0);cols.append(label(text,c))});
     for(const name of result.types)type.add(new Option(name,name));
    }
    const table=el('table'),header=table.createTHead().insertRow();
    for(const h of result.header)header.append(el('th',h));
    const tbody=table.createTBody();
    for(const row of result.rows){const line=tbody.insertRow();for(const v of row)line.insertCell().textContent=typeof v==='number'?fmt(v):v}
    wrap.replaceChildren(table);
    status.textContent=result.warnings.length?'خواندن ناقص · '+result.warnings.join('، '):'';
    out.disabled=!result.total||!!result.warnings.length;count.textContent=fmt(result.total)+' نتیجه · صفحهٔ '+fmt(1+offset/100);
    prev.disabled=!offset;next.disabled=offset+100>=result.total;
   }catch(e){wrap.replaceChildren();status.textContent=e.message}
  }
  project.onchange=type.onchange=()=>load(0);
  q.oninput=()=>{clearTimeout(timer);seq++;out.disabled=true;timer=setTimeout(()=>load(0),350)};
  q.onkeydown=e=>{if(e.key==='Enter'){clearTimeout(timer);load(0)}};
  load(0);
 }
 const ready=refresh();return box;
}
