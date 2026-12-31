import registry from '../../shared/pilot-registry.json';
import {findModule,TOP_LEVEL_MODULES} from './registry.js';
import './system-room.css';

const sources=[...registry,{id:'attribute-maker'},{id:'coupler'},{id:'total-takeoff'}];
const names={ready:'پاسخ دریافت شد',failed:'خطای اجرا',offline:'قطع ارتباط',unknown:'بررسی نشده'};
const log=new Map();
const clock=d=>d.toLocaleTimeString('fa-IR');
export function report(id,status,detail=''){
 log.set(id,{status,detail,at:new Date()});
 document.dispatchEvent(new Event('dm-system-update'));
}
export function systemRoom({node,button,go,card},full=false){
 const root=node('section','system-room'),top=node('div','sys-top'),body=node('div','sys-body');
 const filter=node('select'),query=node('input'),stamp=node('small','muted');
 filter.setAttribute('aria-label','فیلتر وضعیت سامانه‌ها');
 for(const [key,label] of Object.entries({all:'همه وضعیت‌ها',alert:'دارای هشدار',...names}))filter.add(new Option(label,key));
 query.type='search';query.placeholder='جست‌وجوی سامانه…';query.setAttribute('aria-label','نام سامانه');
 top.append(node(full?'h1':'h2','','سامانه‌ها'),stamp);
 if(full)top.append(query,filter);
 else top.append(button('همه سامانه‌ها ←','btn',()=>go('systems')));
 root.append(top,body);
 const grid=node('div','grid');
 if(full)root.append(grid);
 function render(){
  const rows=sources.map(({id})=>({id,...findModule(id),group:['attribute-maker','coupler'].includes(id)?'tools':id==='total-takeoff'?'takeoff':findModule(id).group,status:'unknown',...log.get(id)}));
  const alerts=rows.filter(r=>['failed','offline'].includes(r.status)||r.detail);
  const time=Math.max(0,...rows.map(r=>+r.at||0));
  stamp.textContent=time?'آخرین بررسی این نشست · '+clock(new Date(time)):'هنوز پاسخی از سامانه‌ها ثبت نشده';
  const chart=node('div','sys-chart'),legend=node('div','sys-legend');
  const colors=['#18ae94','#e15d69','#ed9f36','var(--dm-border)'];
  let start=0;
  const stops=Object.entries(names).map(([key,label],i)=>{
   const count=rows.filter(r=>r.status===key).length,end=start+count*100/rows.length;
   const item=button(label+'  '+count.toLocaleString('fa-IR'),'sys-key',()=>{
    if(!full)go('systems');
    const target=full?filter:document.querySelector('#workspace .page:not([hidden]) .sys-top select');
    if(target){target.value=key;target.dispatchEvent(new Event('change'));target.focus()}
   });
   if(full)item.setAttribute('aria-pressed',String(filter.value===key));
   item.style.setProperty('--dot',colors[i]);legend.append(item);
   const stop=colors[i]+' '+start+'% '+end+'%';start=end;return stop;
  });
  chart.style.background='conic-gradient('+stops.join(',')+')';
  chart.append(node('strong','',rows.length.toLocaleString('fa-IR')));
  const list=node('div','sys-list');
  list.append(node('strong','',full?'جزئیات اجرای سامانه‌های داخلی':'هشدارهای این نشست · '+alerts.length.toLocaleString('fa-IR')));
  const match=r=>filter.value==='all'||filter.value===r.status||filter.value==='alert'&&alerts.includes(r);
  const shown=full?rows.filter(r=>match(r)&&(r.label+' '+r.description).includes(query.value.trim())):alerts;
  for(const r of shown){
   const b=button('','sys-row',()=>go(r.id));
   b.append(node('span','',r.label),node('span',alerts.includes(r)?'sys-warning':'muted',r.detail||names[r.status]),node('small','',r.at?clock(r.at):'—'));
   list.append(b);
  }
  if(!shown.length)list.append(node('small','muted',full?'نتیجه‌ای یافت نشد':'هشداری ثبت نشده است. وضعیت هر ابزار پس از اجرا مشخص می‌شود.'));
  body.replaceChildren(chart,legend,list);
  if(full){
   const all=TOP_LEVEL_MODULES.filter(m=>filter.value==='all'&&(m.label+' '+m.description).includes(query.value.trim())||shown.some(r=>r.group===m.id));
   grid.replaceChildren(...all.map(card));
  }
 }
 filter.onchange=query.oninput=render;
 root.refresh=render;render();return root;
}
