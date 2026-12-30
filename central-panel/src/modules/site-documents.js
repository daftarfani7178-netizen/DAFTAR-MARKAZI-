const kinds={permit:'پرمیت',shop:'شاپ',asbuilt:'ازبیلت',approval:'تأییدیهٔ بازرسی'};
const stages={draft:'پیش‌نویس',pending:'منتظر تأیید',approved:'تأییدشده',active:'در بازهٔ اعتبار',scheduled:'در انتظار شروع',expired:'منقضی',closed:'بسته',revoked:'لغو مجوز',cancelled:'باطل',superseded:'جایگزین‌شده'};
const actions={create:'ثبت اولیه',attach:'پیوست مستند',submit:'ارسال برای تأیید',withdraw:'پس‌گرفتن درخواست',approve:'تأیید',reject:'برگشت برای اصلاح',superseded:'جایگزینی نسخه',close:'بستن پرمیت',revoke:'لغو پرمیت',cancel:'ابطال پیش‌نویس',edit:'اصلاح پیش‌نویس'};
const title=d=>[kinds[d.kind],d.number,d.rev&&'Rev '+d.rev,d.title].filter(Boolean).join(' · ');
export function evidence({api,el,button,field,label},root,r,scope,editable,reload){
 const wrap=el('section',null,'qc-files'),info=el('p'),preview=el('div');
 const call=(action,fields)=>api('siteFile',{action,scope,id:r.id,version:r.version,...fields});
 wrap.append(button('خروجی Excel پرونده',async()=>{
  try{if(await api('siteReport',{id:r.id,version:r.version,scope}))info.textContent='پرونده ذخیره شد.'}catch(e){info.textContent=e.message}
 }),el('h3','مستندات کارگاهی و نقشه‌ها'));
 for(const file of r.files||[]){
  const row=el('article'),name=el('div');
  name.append(el('strong',file.name),el('small',file.note+' · '+file.by+' · '+new Date(file.at).toLocaleDateString('fa-IR')));
  row.append(name);
  if(['png','jpeg','jpg','webp'].includes(file.ext))row.append(button('نمایش تصویر',async()=>{
   try{
    const img=el('img');img.alt=file.note;img.src=await call('preview',{file:file.id});
    preview.replaceChildren(button('بستن تصویر',()=>preview.replaceChildren()),img);
   }catch(e){info.textContent=e.message}
  }));
  row.append(button('ذخیرهٔ کپی',async()=>{
   try{if(await call('export',{file:file.id}))info.textContent='کپی فایل ذخیره شد.'}catch(e){info.textContent=e.message}
  }));
  wrap.append(row);
 }
 if(!r.files?.length)wrap.append(el('p','مستندی پیوست نشده است.'));
 if(editable){
  const bar=el('div',null,'tm-bar'),note=field('text');note.maxLength=300;
  const pick=button('انتخاب و پیوست فایل',async()=>{
   if(!note.value.trim()){info.textContent='شرح فایل را وارد کنید.';note.focus();return}
   pick.disabled=true;
   try{if(await call('attach',{note:note.value}))await reload()}catch(e){info.textContent=e.message}finally{pick.disabled=false}
  });
  bar.append(label('شرح مستند',note),pick);
  wrap.append(bar,el('small','تصویر JPG، PNG، WebP یا PDF تا ۲۰ مگابایت و DWG تا ۱۲۸ مگابایت'));
 }
 info.setAttribute('role','status');wrap.append(info,preview);root.append(wrap);
}
export function documentsPanel(ui,root,data,docs,back,initial){
 const {api,state,el,button,field,label,select,submit,projectSelect,projectName,persian,today}=ui;
 const user=state.user,manager=['admin','planner'].includes(user.role);
 const project=projectSelect(true),kind=select([['','همهٔ مدارک'],...Object.entries(kinds)]);
 const q=field('search','',false);q.placeholder='شماره، ویرایش، شرح یا عنوان';
 const mode=select([['','همهٔ وضعیت‌ها'],['inbox','منتظر تصمیم من'],...Object.entries(stages)]);
 for(const [f,n] of [[project,'پروژه'],[kind,'نوع مدرک'],[mode,'وضعیت'],[q,q.placeholder]])f.setAttribute('aria-label',n);
 const mine=r=>r.status==='pending'&&r.reviewers.some(x=>x.id===user.id&&!x.approved);
 const call=p=>api('documents',p);
 async function reload(id){
  docs=await call({action:'list'});ui.onDecisions(docs.filter(mine));
  const selected=docs.find(r=>r.id===id);if(selected)detail(selected);else list();
 }
 function list(){
  const bar=el('div',null,'tm-bar'),rows=el('div',null,'tm-list');
  bar.append(button('بازرسی‌ها',()=>back()),project,kind,mode,q);
  if(manager&&state.projects.length)bar.append(button('＋ ثبت مدرک',()=>form()));
  root.replaceChildren(bar,el('p','پرمیت و مدارک فنی · '+docs.filter(mine).length.toLocaleString('fa-IR')+' درخواست منتظر تصمیم شما'),rows);
  function draw(){
   rows.replaceChildren();
   for(const r of [...docs].reverse()){
    if(project.value&&r.project!==project.value||kind.value&&kind.value!==r.kind)continue;
    if(mode.value&&(mode.value==='inbox'?!mine(r):r.display!==mode.value))continue;
    if(![title(r),r.site,r.description].join(' ').toLowerCase().includes(q.value.trim().toLowerCase()))continue;
    const row=el('article'),info=el('div');
    info.append(el('strong',title(r)),el('small',[projectName(r.project),r.site,r.start&&persian(r.start)+' تا '+persian(r.until)].filter(Boolean).join(' · ')));
    row.append(info,el('span',stages[r.display],mine(r)?'tm-error':'qc-state'),button('پرونده',()=>detail(r)));rows.append(row);
   }
   if(!rows.childElementCount)rows.append(el('p','مدرکی با این مشخصات موجود نیست.'));
  }
  project.onchange=kind.onchange=mode.onchange=q.oninput=draw;draw();
 }
 function form(base,edit=false){
  const f=el('form'),meta=el('div',null,'qc-grid'),type=select(Object.entries(kinds),base?.kind||kind.value||'permit');
  const proj=projectSelect(false,base?.project||project.value||undefined),loc=select([]),number=field('text',base?.number),name=field('text',base?.title);
  const rev=field('text',edit?base.rev:''),start=field('date',base?.start||today()),until=field('date',base?.until||today());
  const completed=el('textarea'),desc=el('textarea'),source=select([]),inspection=select([]);
  desc.required=true;desc.maxLength=2500;completed.maxLength=2000;name.maxLength=160;number.maxLength=80;rev.maxLength=40;
  if(edit){desc.value=base.description;completed.value=base.completed||''}
  type.disabled=proj.disabled=number.readOnly=!!base;rev.readOnly=edit;
  function fields(){
   const permit=type.value==='permit',approval=type.value==='approval';
   loc.replaceChildren();inspection.replaceChildren(new Option('انتخاب بازرسی',''));source.replaceChildren(new Option('بدون ارجاع',''));
   for(const l of data.locations.filter(l=>l.project===proj.value))loc.add(new Option(l.name,l.id));
   for(const r of data.records.filter(r=>r.project===proj.value&&['passed','closed'].includes(r.status)))inspection.add(new Option(r.number+' · '+r.site+' · '+r.title,r.id));
   for(const r of docs.filter(r=>r.project===proj.value&&r.kind==='shop'&&r.status==='approved'))source.add(new Option(title(r),r.id));
   if(base){
    loc.value=base.location;inspection.value=base.inspection||'';
    source.value=base.source||'';
    if(base.source&&!source.value){
     source.add(new Option('مرجع قبلی جایگزین شده؛ شاپ جاری را انتخاب کنید',base.source));
     source.value=base.source;
    }
   }
   loc.required=true;inspection.required=approval;completed.required=permit;
   meta.replaceChildren(label('نوع مدرک',type),label('پروژه',proj),label('محل',loc),label('شمارهٔ سند یا نقشه',number),label('عنوان',name));
   if(permit){
    for(const [caption,input] of [['شروع اعتبار',start],['پایان اعتبار',until]]){
     const fieldLabel=label(caption,input),hint=el('small');
     input.oninput=()=>hint.textContent=input.value?persian(input.value):'';
     input.oninput();fieldLabel.append(hint);meta.append(fieldLabel);
    }
    meta.append(label('عملیات انجام‌شده',completed));
   }
   else if(!approval)meta.append(label('شمارهٔ ویرایش',rev));
   if(type.value==='asbuilt')meta.append(label('شاپ مرجع',source));
   meta.append(label(approval?'بازرسی الزامی':'بازرسی مرتبط (اختیاری)',inspection),label(permit?'عملیات درخواستی و محدوده':approval?'موضوع تأیید':'شرح و تغییرات این ویرایش',desc));
  }
  type.onchange=proj.onchange=fields;fields();
  f.append(button('انصراف',()=>base?detail(base):list()),meta);
  submit(f,edit?'ذخیرهٔ اصلاحات':'ثبت پیش‌نویس',async()=>{
   const id=await call({action:edit?'edit':'create',id:base?.id,version:base?.version,kind:type.value,project:proj.value,location:loc.value,
    number:number.value,title:name.value,rev:rev.value,start:start.value,until:until.value,completed:completed.value,
    source:source.value,inspection:inspection.value,description:desc.value});
   await reload(id);
  });
  root.replaceChildren(f);
 }
 function detail(r){
  const bar=el('div',null,'tm-bar'),own=r.owner===user.id,admin=user.role==='admin';
  bar.append(button('فهرست مدارک',list),el('strong',title(r)),el('span',stages[r.display],'qc-state'));
  if(manager&&r.rev&&r.status==='approved')bar.append(button('＋ ویرایش جدید',()=>form(r)));
  if(own&&r.status==='draft')bar.append(button('اصلاح پیش‌نویس',()=>form(r,true)));
  root.replaceChildren(bar,el('p',[projectName(r.project),r.site,r.events[0].by].join(' · ')));
  if(r.start)root.append(el('p','اعتبار '+persian(r.start)+' تا '+persian(r.until)),el('p','عملیات انجام‌شده · '+r.completed));
  root.append(el('p',(r.start?'عملیات درخواستی · ':'')+r.description));
  if(r.start)root.append(el('small','تأیید داخلی دفتر جایگزین امضای مجاز و الزامات ایمنی کارگاه نیست.'));
  for(const [id,name] of [[r.source,'شاپ مرجع'],[r.previous,'ویرایش قبل']]){
   const ref=docs.find(x=>x.id===id);if(ref)root.append(button(name+' · '+title(ref),()=>detail(ref)));
  }
  if(r.inspection)root.append(button('بازرسی '+data.records.find(x=>x.id===r.inspection)?.number,()=>back(r.inspection)));
  evidence(ui,root,r,'document',own&&r.status==='draft',()=>reload(r.id));
  root.append(el('h3','گردش تأیید'));
  for(const e of r.events)root.append(el('p',[new Date(e.at).toLocaleString('fa-IR'),actions[e.action],e.by,e.reviewers?.join('، '),e.note].filter(Boolean).join(' · ')));
  if(r.status==='pending')root.append(el('small','در انتظار '+r.reviewers.filter(u=>!u.approved).map(u=>u.name).join('، ')));
  const options=[];
  if(own&&r.status==='draft')options.push('submit');
  if((own||admin)&&r.status==='draft')options.push('cancel');
  if(mine(r)&&manager)options.push('approve','reject');
  if((own||admin)&&r.status==='pending')options.push('withdraw');
  if(r.kind==='permit'&&r.status==='approved'&&(admin||r.reviewers.some(x=>x.id===user.id)))options.push('close','revoke');
  if(!options.length)return;
  const f=el('form'),action=select([['','انتخاب اقدام'],...options.map(k=>[k,actions[k]])]),note=el('textarea'),review=el('fieldset');
  action.required=note.required=true;note.maxLength=1500;review.append(el('legend','تأیید همهٔ افراد انتخابی الزامی است'));
  for(const u of state.users.filter(u=>u.id!==r.owner&&u.active&&(u.role==='admin'||u.role==='planner'&&u.projects.includes(r.project))))review.append(label(u.name,field('checkbox',u.id,false)));
  if(!review.querySelector('input'))review.append(el('p','در کاربران و دسترسی، مدیر یا مسئول پروژهٔ دیگری برای تأیید تعریف کنید.'));
  action.onchange=()=>review.hidden=action.value!=='submit';action.onchange();
  f.append(label('اقدام',action),review,label('توضیح تصمیم',note));
  submit(f,'ثبت اقدام',async()=>reload(await call({action:action.value,id:r.id,version:r.version,note:note.value,reviewers:[...review.querySelectorAll(':checked')].map(x=>x.value)})));
  root.append(f);
 }
 const selected=docs.find(x=>x.id===initial);
 if(selected)detail(selected);else list();
}
