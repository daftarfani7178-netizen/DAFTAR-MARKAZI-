'use strict';
const {createProjectModel}=require('../shared/contract-projects.cjs');
// Read committed shared catalog only; no writes, automatic assignment, or hidden migration.
function createLocationPicker(createModel){
 const model=createModel();
 return async function pick(current,{projectOnly=false}={}){
  const data=model.validate(await window.api.projectCatalog());
  return new Promise(resolve=>{
   const el=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x};
   const d=el('dialog');d.className='dm-project-choice';d.setAttribute('aria-label','بانک پروژه‌ها');
   const style=el('style');style.textContent='.dm-project-choice{direction:rtl;box-sizing:border-box;width:min(520px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;padding:18px;border:1px solid var(--dm-border,#777);border-radius:8px;background:var(--dm-surface,#fff);color:var(--dm-text,#202226);font:inherit}.dm-project-choice::backdrop{background:#0007}.dm-project-choice label{display:grid;gap:6px;margin:12px 0;min-width:0}.dm-project-choice select{width:100%;max-width:100%;min-width:0;background:var(--dm-surface,#fff);color:inherit;border:1px solid var(--dm-border,#aaa);border-radius:6px;padding:8px;font:inherit}.dm-project-choice .actions{display:flex;gap:8px;flex-wrap:wrap;justify-content:end}.dm-project-choice button{padding:7px 14px;border-radius:6px;border:1px solid var(--dm-border,#aaa);background:var(--dm-surface,#fff);color:inherit;font:inherit}.dm-project-choice button[data-apply]{background:var(--dm-accent,#4b5bd6);color:white}.dm-project-choice button:disabled{opacity:.5}';
   d.append(style,el('h3','بانک پروژه‌ها'));
   const label=el('label','پروژه / محل'),select=el('select');select.dataset.sharedLocation='';
   select.add(new Option('انتخاب کنید',''));
   for(const n of data.nodes.filter(x=>model.available(data,x)&&(!projectOnly||x.kind==='project'))){
    select.add(new Option(model.chain(data,n.id).map(x=>x.name).join(' / '),n.id));
   }
   const preferred=projectOnly?current?.projectId:current?.locationId;
   if([...select.options].some(o=>o.value===preferred))select.value=preferred;
   label.append(select);d.append(label);
   if(select.options.length===1)d.append(el('p','پروژه‌ای ثبت نشده است.'));
   const actions=el('div');actions.className='actions';const back=el('button','بازگشت'),apply=el('button','تأیید');back.type=apply.type='button';apply.dataset.apply='';actions.append(back,apply);d.append(actions);
   const sync=()=>{apply.disabled=!select.value};select.onchange=sync;sync();
   let result=null;back.onclick=()=>d.close();apply.onclick=()=>{result=model.takeoffLocation(data,select.value);d.close()};
   d.addEventListener('close',()=>{d.remove();resolve(result)},{once:true});
   document.body.append(d);d.showModal();
  });
 };
}
function locationPickerExpression(){return '('+createLocationPicker.toString()+')('+createProjectModel.toString()+')'}
module.exports={locationPickerExpression};
