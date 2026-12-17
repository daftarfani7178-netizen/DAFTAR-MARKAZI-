'use strict';
const {createProjectModel}=require('../shared/contract-projects.cjs');
function installProjects(createModel){
 const model=createModel(),store=window.Store,nav=document.getElementById('nav'),view=document.getElementById('view');
 if(!nav||!view||document.getElementById('dm-projects-open'))return;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const button=(text,fn,cls='btn btn-ghost')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b};
 const catalog=()=>model.validate(store.get().dmProjects);
 const opt=(s,t,v='')=>s.add(new Option(t,v));
 function field(label,control){const l=el('label',undefined,'field');l.append(el('span',label),control);return l}
 function dialog(id,title){
  if(document.querySelector('dialog[open]'))return null;
  const d=el('dialog',undefined,'dm-contract-files');d.id=id;const head=el('header',undefined,'dm-cf-header');head.append(el('h2',title),button('بازگشت',()=>d.close()));d.append(head);document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal();return d;
 }
 function persist(next){
  const db=store.get(),old=db.dmProjects;db.dmProjects=next;
  store.save(true);
  if(!window.dmContractFlush?.()){if(old===undefined)delete db.dmProjects;else db.dmProjects=old;throw Error('ذخیره ناموفق؛ تغییر ثبت نشد')}
 }
 function manager(){
  const d=dialog('dm-projects','پروژه‌ها');if(!d)return;
  const c=el('div',undefined,'dm-project-controls'),kind=el('select',undefined,'select'),parent=el('select',undefined,'select'),name=el('input',undefined,'input'),status=el('p','','dm-cf-status'),list=el('div',undefined,'dm-project-list');
  name.maxLength=120;name.placeholder='نام';for(const k of model.kinds)opt(kind,model.labels[k],k);
  const parentField=field('زیرمجموعه',parent);
  function parentOptions(){parent.replaceChildren();const k=kind.value,i=model.kinds.indexOf(k);parentField.hidden=i===0;opt(parent,'انتخاب محل');if(i>0)for(const n of catalog().nodes.filter(n=>n.kind===model.kinds[i-1]&&model.available(catalog(),n)))opt(parent,model.chain(catalog(),n.id).map(x=>x.name).join(' / '),n.id)}
  kind.onchange=parentOptions;
  function run(fn){try{fn();status.textContent='';paint()}catch(e){status.textContent=e.message}}
  const add=button('افزودن',()=>run(()=>{const k=kind.value,p=k==='project'?null:parent.value;if(k!=='project'&&!p)throw Error('محل بالادست را انتخاب کنید');persist(model.add(catalog(),{id:crypto.randomUUID(),kind:k,parent:p,name:name.value}));name.value='';parentOptions()}),'btn btn-primary');
  c.append(field('نوع',kind),parentField,field('نام',name),add);
  c.dataset.projectControls='';kind.dataset.projectKind='';parent.dataset.projectParent='';name.dataset.projectName='';add.dataset.projectAdd='';
  function paint(){
   list.replaceChildren();const data=catalog();
   if(!data.nodes.length){list.append(el('div','پروژه‌ای ثبت نشده','empty'));return}
   const table=el('table',undefined,'tbl'),h=table.createTHead().insertRow();for(const x of ['پروژه / محل','قرارداد','پیمانکار','عملیات'])h.append(el('th',x));
   const body=table.createTBody();
   function row(n){
    const path=model.chain(data,n.id),contracts=store.get().contracts.filter(x=>x.dmProjectRef&&model.chain(data,x.dmProjectRef.locationId).some(a=>a.id===n.id)),tr=body.insertRow();tr.dataset.projectNode=n.id;
    const cell=tr.insertCell(),title=el('span',model.labels[n.kind]+' '+n.name);title.style.paddingInlineStart=(path.length-1)*14+'px';cell.append(title);if(!model.available(data,n))cell.append(el('small',' · غیرفعال','muted'));
    tr.insertCell().textContent=String(contracts.length);tr.insertCell().textContent=String(new Set(contracts.map(x=>x.contractorId).filter(Boolean)).size);
    const ops=tr.insertCell(),rename=button('ویرایش',()=>{const input=el('input',undefined,'input');input.value=n.name;input.maxLength=120;const save=button('ثبت',()=>run(()=>persist(model.rename(catalog(),n.id,input.value))),'btn btn-primary');cell.replaceChildren(input,save,button('انصراف',paint));input.focus()});
    ops.append(rename,button(n.archived?'فعال‌سازی':'غیرفعال',()=>run(()=>persist(model.archive(catalog(),n.id,!n.archived)))));
    for(const child of data.nodes.filter(x=>x.parent===n.id))row(child)
   }
   for(const n of data.nodes.filter(x=>x.parent===null))row(n);list.append(table)
  }
  d.append(c,status,list);try{parentOptions();paint()}catch(e){status.textContent=e.message;add.disabled=true}
 }
 const open=button('',manager,'nav-item');open.id='dm-projects-open';open.title='پروژه‌ها';open.setAttribute('aria-label','پروژه‌ها');
 const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','1.7');icon.innerHTML='<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 10h18M10 10v11M7 6h2"/>';open.append(icon,el('span','پروژه‌ها'));nav.insertBefore(open,nav.querySelector('[data-view=settings]'));
 function picker(){
  const d=dialog('dm-project-picker','محل اجرا');if(!d)return;
  const draft=window.Wizard.getDraft(),data=catalog(),controls=el('div',undefined,'dm-project-controls'),status=el('p','','dm-cf-status'),selects=model.kinds.map(k=>{const s=el('select',undefined,'select');s.dataset.projectPick=k;controls.append(field(model.labels[k],s));return s});
  function fill(i,preferred=''){const s=selects[i],p=i===0?null:selects[i-1].value;s.replaceChildren();opt(s,i===0?'انتخاب پروژه':'—');if(i===0||p)for(const n of model.children(data,p))opt(s,n.name,n.id);if([...s.options].some(x=>x.value===preferred))s.value=preferred;s.disabled=i>0&&!p}
  const chain=model.chain(data,draft.dmProjectRef?.locationId);for(let i=0;i<selects.length;i++){fill(i,chain[i]?.id);selects[i].onchange=()=>{for(let j=i+1;j<selects.length;j++)fill(j);apply.disabled=!selects[0].value}}
  const apply=button('تأیید محل',()=>{
   try{const project=selects[0].value,location=selects.map(s=>s.value).filter(Boolean).at(-1),r=model.reference(data,project,location);
    // The choice is explicit. Keep free-text fields available and never modify already issued records.
    const p=document.getElementById('w-project'),s=document.getElementById('w-site');
    if(!p||!s||window.Wizard.getDraft()!==draft)throw Error('فرم تغییر کرده است');
    if((p.value!==r.project||s.value!==r.site)&&(p.value||s.value)&&!confirm('نام پروژه و محل اجرا جایگزین شود؟'))return;
    p.value=r.project;s.value=r.site;p.dispatchEvent(new Event('input'));s.dispatchEvent(new Event('input'));draft.dmProjectRef={projectId:r.projectId,locationId:r.locationId};d.close();refresh();
   }catch(e){status.textContent=e.message}
  },'btn btn-primary');apply.dataset.projectApply='';apply.disabled=!selects[0].value;
  d.append(controls,status,apply)
 }
 function refresh(){
  const p=document.getElementById('w-project'),s=document.getElementById('w-site');if(!p||!s||window.App.currentView()!=='new')return;
  let b=document.getElementById('dm-project-pick-open');const draft=window.Wizard.getDraft();
  if(!b){b=button('انتخاب پروژه',picker,'btn btn-sm btn-ghost');b.id='dm-project-pick-open';p.parentElement.append(b);
   for(const input of [p,s])input.addEventListener('input',()=>{delete window.Wizard.getDraft().dmProjectRef;refresh()});
  }
  b.textContent=draft.dmProjectRef?'محل ثبت‌شده':'انتخاب پروژه';b.title=draft.dmProjectRef?'تغییر محل پروژه':'انتخاب اختیاری پروژه و محل';
 }
 new MutationObserver(refresh).observe(view,{childList:true});refresh();
}
const contractProjectsScript=()=>'('+installProjects.toString()+')('+createProjectModel.toString()+');';
module.exports={contractProjectsScript};
