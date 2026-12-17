'use strict';
// Stable optional project/location identity; original contractual text is a historical snapshot.
function createProjectModel(){
 const kinds=['project','block','floor','unit'],labels={project:'پروژه',block:'بلوک',floor:'طبقه',unit:'واحد'};
 const idOk=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
 const clean=v=>String(v??'').trim().replace(/\s+/g,' ');
 const key=v=>clean(v).normalize('NFKC').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[۰-۹٠-٩]/g,x=>String('۰۱۲۳۴۵۶۷۸۹'.includes(x)?'۰۱۲۳۴۵۶۷۸۹'.indexOf(x):'٠١٢٣٤٥٦٧٨٩'.indexOf(x))).toLowerCase();
 function validate(raw){
  if(raw===undefined)return {version:1,nodes:[]};
  if(!raw||raw.version!==1||!Array.isArray(raw.nodes)||raw.nodes.length>5000)throw Error('ساختار پروژه معتبر نیست');
  const nodes=raw.nodes.map(n=>{
   if(!n||!idOk(n.id)||!kinds.includes(n.kind)||typeof n.name!=='string'||!clean(n.name)||n.name.length>120||/[\x00-\x1f]/.test(n.name)||typeof n.archived!=='boolean'||(n.parent!==null&&!idOk(n.parent)))throw Error('اطلاعات محل معتبر نیست');
   return {id:n.id,kind:n.kind,parent:n.parent,name:clean(n.name),archived:n.archived};
  });
  const map=new Map(nodes.map(n=>[n.id,n])),seen=new Set();
  if(map.size!==nodes.length)throw Error('شناسه تکراری');
  for(const n of nodes){
   const i=kinds.indexOf(n.kind),p=map.get(n.parent);
   if(i===0?n.parent!==null:!p||p.kind!==kinds[i-1])throw Error('ساختار محل معتبر نیست');
   const k=JSON.stringify([n.parent,n.kind,key(n.name)]);if(seen.has(k))throw Error('نام تکراری');seen.add(k);
  }
  return {version:1,nodes};
 }
 function chain(c,id){const out=[];let n=c.nodes.find(x=>x.id===id);while(n){out.unshift(n);n=c.nodes.find(x=>x.id===n.parent)}return out}
 const available=(c,n)=>chain(c,n.id).every(x=>!x.archived);
 function children(c,parent){return c.nodes.filter(n=>n.parent===parent&&available(c,n))}
 function add(c,node){return validate({version:1,nodes:[...c.nodes,{...node,archived:false}]})}
 function rename(c,id,name){if(!c.nodes.some(n=>n.id===id))throw Error('محل یافت نشد');return validate({version:1,nodes:c.nodes.map(n=>n.id===id?{...n,name}:n)})}
 function archive(c,id,archived){if(!c.nodes.some(n=>n.id===id))throw Error('محل یافت نشد');return validate({version:1,nodes:c.nodes.map(n=>n.id===id?{...n,archived}:n)})}
 function reference(c,projectId,locationId){const list=chain(c,locationId||projectId);if(!list.length||list[0].id!==projectId||list.some(n=>n.archived))throw Error('محل فعال انتخاب کنید');return {projectId,locationId:list.at(-1).id,project:list[0].name,site:list.slice(1).map(n=>labels[n.kind]+' '+n.name).join(' / ')}}
 function takeoffLocation(c,id){const list=chain(c,id);if(!list.length)throw Error('محل یافت نشد');const r=reference(c,list[0].id,id);return {project:r.project,block:list.find(n=>n.kind==='block')?.name||'',floor:list.find(n=>n.kind==='floor')?.name||'',unit:list.find(n=>n.kind==='unit')?.name||'',dmProjectRef:{projectId:r.projectId,locationId:r.locationId}}}
 return {kinds,labels,validate,chain,children,add,rename,archive,reference,available,takeoffLocation};
}
module.exports={createProjectModel};
