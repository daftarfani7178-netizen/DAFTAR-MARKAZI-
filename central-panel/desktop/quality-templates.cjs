'use strict';
const fs=require('node:fs'),path=require('node:path');
const {lookup}=require('./pilot-policy.cjs');
let templates;
function extract(id,key){
 const file=path.resolve(__dirname,'../..',lookup(id).path);
 const line=fs.readFileSync(file,'utf8').match(new RegExp('^const '+key+' = (.*);','m'));
 if(!line)throw Error('خواندن بانک معیارها ممکن نشد');
 return JSON.parse(line[1]);
}
function library(){
 if(templates)return templates;
 const civil=extract('checklists-permit','DATA'),plans=extract('checklists-asbuilt-shop','SEED');
 const out=civil.sections.filter(x=>x.k==='checklist').map(s=>({
  id:'civil-'+s.c,name:'اجرایی · '+s.n,items:s.i.map(row=>row.filter(Boolean).join(' · '))
 }));
 for(const kind of ['shop','asbuilt']){
  const {sections,items}=plans[kind];
  for(const section of sections)out.push({id:kind+'-'+section.key,name:(kind==='shop'?'شاپ':'ازبیلت')+' · '+section.title,
   items:items.filter(i=>i.s===section.key).map(i=>[i.id,i.t,i.d,i.a,i.b].filter(Boolean).join(' · '))});
 }
 templates=out.filter(t=>t.items.length);return templates;
}
module.exports={library};
