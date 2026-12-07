'use strict';
// Only synchronize an existing default item when the user explicitly edits its
// corresponding geometry field. Never rewrite restored projects on startup.
function syncGeometryItemFields(typeId,items,key,value){
 const n=Number(value);
 if(!Number.isFinite(n)||n<0||!Array.isArray(items))return [];
 const dowels={
  foundIsolated:['ریشه ستون','dowels'],
  foundCombined:['ریشه ستون‌ها','dowels'],
  foundRaft:['ریشه ستون‌ها','dowelsGrid']
 };
 const stirrups={
  foundStrip:'خاموت',foundTie:'خاموت',
  waffle:'سنجاقی تیرچه‌ها',waffleOne:'سنجاقی تیرچه‌ها (یک‌جهته)'
 };
 const changes=[];
 for(const it of items){
  if(!it||typeof it!=='object')continue;
  if(key==='dowelL'&&Object.hasOwn(dowels,typeId)&&it.method==='count'&&it.name===dowels[typeId][0]&&it.auto===dowels[typeId][1]){
   it.len=n/100;changes.push({id:it.id,field:'len',value:it.len});
  }
  if(key==='stir'&&Object.hasOwn(stirrups,typeId)&&it.method==='rib'&&it.name===stirrups[typeId]){
   it.stir=n;changes.push({id:it.id,field:'stir',value:it.stir});
  }
 }
 return changes;
}
function installRebarParameterLinks(sync){
 const grid=document.getElementById('geomGrid');
 if(!grid||typeof state!=='object'||typeof getType!=='function')throw Error('Unexpected rebar renderer');
 if(grid.dataset.dmParameterLinks==='1')return;
 grid.dataset.dmParameterLinks='1';
 grid.addEventListener('input',event=>{
  const input=event.target;
  if(input.tagName!=='INPUT'||!['dowelL','stir'].includes(input.dataset.param))return;
  // The original bubbling listener still handles state.params, recalc and save.
  const changes=sync(getType().id,state.items,input.dataset.param,clamp(input.value,0));
  for(const change of changes){
   const row=document.querySelector('[data-item="'+change.id+'"] [data-f="'+change.field+'"]');
   if(row)row.value=String(change.value);
  }
 },true);
}
function rendererScript(){return '('+installRebarParameterLinks.toString()+')('+syncGeometryItemFields.toString()+');'}
module.exports={syncGeometryItemFields,rendererScript};
