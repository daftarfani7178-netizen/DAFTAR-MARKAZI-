import {element as el} from '../design-system/components.js';

const labels={
 wall:['ابعاد دیوار','مشخصات اجرایی'],finish:['اندازه‌ها و سطوح','مشخصات پوشش'],
 mechanical:['ابعاد و مسیر','مشخصات تأسیسات مکانیکی'],electrical:['اندازه‌گیری مسیر','مشخصات سیم‌کشی']
};
const dimensions=new Set('length height width depth perimeter vertical area volume count quantity startWidth startHeight endWidth endHeight'.split(' '));
const adjustments=new Set(['identical','coefficient','waste']);
export function measurementGroups(item){
 const names=[...labels[item.group],'تعداد و ضرایب'];
 const keys=[[],[],['identical','coefficient']];
 const headings={
  pipe:['مسیر لوله','قطر و عایق'],duct:['ابعاد کانال','ورق و چگالی'],roundDuct:['مسیر کانال','قطر و مشخصات ورق'],
  transition:['ابعاد ورودی و خروجی','ورق و چگالی'],ceilingGrid:['ابعاد سقف','زیرسازی و آویزها'],
  paint:['سطح رنگ‌آمیزی','کسورات و پوشش رنگ'],tile:['سطح اجرا','کسورات و ابعاد قطعه'],
  measuredRoom:['سطح و ابعاد فضا','بازشوها و کسورات'],measuredWall:['سطح دیوار','کسورات و ضخامت'],
  support:['طول مسیر','فاصله و وزن ساپورت'],grout:['ابعاد اجرا','بندکشی و مصالح'],
  stairs:['ابعاد پله','کف و ارتفاع پله'],weight:['طول مسیر','وزن واحد طول'],
  room:['ابعاد فضا','بازشوها و کسورات'],trench:['ابعاد ترنچ','ضخامت دیواره و کف']
 };
 if(headings[item.method])names.splice(0,2,...headings[item.method]);
 const masonry=item.fields.some(f=>f.key==='blockLength');
 if(masonry)names[1]=item.label.includes('آجر')?'بازشوها و مشخصات آجر':'بازشوها و مشخصات بلوک';
 if(!headings[item.method]&&item.group==='electrical'&&!item.fields.some(f=>f.key==='conductors'))names[1]='مشخصات تجهیزات';
 for(const {key} of item.fields){
  const index=adjustments.has(key)?2:dimensions.has(key)||(masonry&&key==='thickness')?0:1;
  keys[index].push(key);
 }
 if(!keys[0].length)names[1]='مشخصات و مقادیر';
 if(keys[0].length===1&&keys[0][0]==='count')names[0]='تعداد تجهیزات';
 return keys.map((fields,i)=>({title:names[i],fields})).filter(g=>g.fields.length);
}

export function arrangeMeasurements(container,item){
 const controls=new Map([...container.querySelectorAll('[data-cad-target],[data-form-field]')].map(e=>[e.dataset.cadTarget||e.dataset.formField,e]));
 const groups=measurementGroups(item);
 container.className='total-input-groups';
 container.replaceChildren();
 for(const {title,fields} of groups){
  const group=el('div','total-input-group'),line=el('div','total-input-line total-fields');
  group.append(el('h4','',title),line);
  const electrical=item.group==='electrical';
  line.dataset.layout=fields.length===1?'one':fields.length===2?'two':electrical&&fields.length===3?'split':fields.filter(k=>controls.get(k)?.classList.contains('total-has-cad')).length>=3?'equal':'three';
  for(const key of fields){
   const control=controls.get(key);
   if(!control)continue;
   control.querySelector('.dm-label').title ||= control.querySelector('.dm-label').textContent;
   line.append(control);
  }
  container.append(group);
 }
}
