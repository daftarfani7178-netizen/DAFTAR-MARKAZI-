import {icon} from '../design-system/icons.js';
import {element as el} from '../design-system/components.js';
import {CATALOG,GROUPS} from './total-takeoff-model.js';
const families=[
 ['آجرچینی',[1]],['بلوک‌چینی',[2,3,4,5]],['دیوار و تیغه‌چینی',[6,7,72,86]],['بازشو و اتصال',[9,10,11,12,13,56,84,85,89]],['ملات و لایه‌ها',[8,14,54,57,68,69,101]],
 ['کف و پوشش',[17,18,19,20,21,58,63,64,71,87,88,93,97]],['دیوار و نما',[22,23,24,90,91,92]],
 ['سقف و زیرسازی',[25,26,27,28,59,67,70]],['عایق و آب‌بندی',[29,30,60,62,66,96]],
 ['لوله و مسیر',[34,35,36,44,76,100]],['تهویه و کانال',[37,38,39,43,74,98,99]],['تجهیزات و اتصالات',[40,41,42,78,79]],
 ['سیم و کابل',[45,46,49,77,104]],['مسیر و نگهدارنده',[47,48,53]],['تجهیزات و حفاظت',[50,51,52,80,81,102,103]],
 ['هندسه و فضا',[16,33,73,75]],['برش و عملیات خاکی',[15,32,55,61,65]],['در و اجزای معماری',[31,94,95]]
];
export const family=x=>families.find(([,ids])=>ids.includes(Number(x.id.slice(5))))?.[0]||'سایر عملیات و مقادیر';
const normalize=s=>s.toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s‌-]/g,'');
export function catalog(root,group,make,{selected=null,onFamily=()=>{}}={}){
 const q=el('input','dm-input dt-search');q.placeholder='جستجو در عملیات، گروه یا پارامترها';q.setAttribute('aria-label',q.placeholder);
 const host=el('div','dt-catalog');
 function draw(){
  const groups=new Map();host.replaceChildren();
  for(const x of CATALOG){
   if(x.method==='manualMass'||(group&&x.group!==group)||(!group&&!q.value.trim()))continue;
   const name=family(x),title=group?name:GROUPS[x.group]+' · '+name;
   if(selected&&name!==selected)continue;
   if(!normalize([title,x.label,...x.fields.map(f=>f.label)].join(' ')).includes(normalize(q.value)))continue;
   if(!groups.has(title)){
    const box=el('section','dm-panel');box.append(el('h3','',title));groups.set(title,box);host.append(box);
   }
   if(group&&!selected&&!q.value.trim()){const box=groups.get(title);box.dataset.family=name;box.append(el('span','dt-family-item',x.label))}else groups.get(title).append(make(x));
  }
  if(group&&!selected&&!q.value.trim())for(const box of groups.values()){const b=el('button','takeoff-category-card dt-family-card');b.type='button';const list=el('span','takeoff-category-list');for(const entry of box.querySelectorAll('.dt-family-item'))list.append(el('span','',entry.textContent));const mark=el('span','takeoff-category-icon');mark.append(icon('family-'+(1+families.findIndex(([label])=>label===box.dataset.family))));b.append(mark,el('strong','',box.dataset.family),list,el('span','takeoff-category-go','ورود به بخش ←'));b.onclick=()=>onFamily(box.dataset.family);box.replaceWith(b)}
  host.querySelectorAll('.dt-family-card,.dt-calculator-card').forEach((card,i)=>card.style.setProperty('--entry-delay',Math.min(i,7)*38+'ms'));
  if(!groups.size&&q.value)host.append(el('p','muted','عملیاتی یافت نشد'));
 }
 q.oninput=draw;root.append(q,host);draw();
}
