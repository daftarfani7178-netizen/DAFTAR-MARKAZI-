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
 top.append(node('h2','','سامانه‌ها'),stamp);
 if(full)top.append(query,filter);
 else top.append(button('همه سامانه‌ها ←','btn',()=>go('systems')));
 root.append(top,body);
 const grid=node('div','grid');
 if(full)root.append(grid);
 let started;
 const duration=1820;
 function drawGauge(chart,segments,total){
  const svgNode=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag);
  const svg=svgNode('svg'),value=chart.querySelector('strong');
  svg.setAttribute('viewBox','0 0 148 148');
  svg.setAttribute('aria-hidden','true');
  chart.prepend(svg);
  const point=angle=>{
   const a=(angle+120)*Math.PI/180;
   return [74+66*Math.cos(a),74+66*Math.sin(a)];
  };
  function arc(from,to,color){
   const path=svgNode('path');
   path.setAttribute('d','M '+point(from)+' A 66 66 0 '+(to-from>180?1:0)+' 1 '+point(to));
   path.setAttribute('pathLength','1');
   path.style.stroke=color;
   svg.append(path);
   return path;
  }
  arc(0,300,'var(--dm-border)').style.opacity='.4';
  for(const part of segments){
   part.path=arc(part.from+5,part.to-5,part.color);
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const origin=started??=performance.now();
  if(!total||reduced.matches||performance.now()-origin>=duration)return;
  const spark=svgNode('circle');
  spark.setAttribute('r','3.3');svg.append(spark);
  const format=new Intl.NumberFormat('fa-IR');
  function frame(now){
   const t=reduced.matches?1:Math.max(0,Math.min(1,(now-origin)/duration));
   let count=0;
   spark.style.opacity=0;
   segments.forEach(({from,to,path,color},index)=>{
    const delay=index*.034;
    const scale=(1-(segments.length-1)*.034)/300;
    const u=Math.min(1,Math.max(0,(t-delay-from*scale)/((to-from)*scale)));
    const progress=t===1?1:u*u*(3-2*u);
    count+=(to-from)*progress;
    path.style.strokeDasharray='1 1';
    path.style.strokeDashoffset=1-progress;
    path.style.opacity=Math.min(1,progress*15);
    if(u>0&&u<1){
     const [x,y]=point(from+5+(to-from-10)*progress);
     spark.setAttribute('cx',x);spark.setAttribute('cy',y);
     spark.style.color=color;spark.style.opacity=Math.sin(Math.PI*u);
    }
   });
   value.textContent=format.format(t===1?total:Math.round(total*count/300));
   if(t<1)requestAnimationFrame(time=>{if(chart.isConnected)frame(time)});
   else spark.remove();
  }
  frame(performance.now());
 }
 function render(){
  const rows=sources.map(({id})=>({id,...findModule(id),group:['attribute-maker','coupler'].includes(id)?'tools':id==='total-takeoff'?'takeoff':findModule(id).group,status:'unknown',...log.get(id)}));
  const alerts=rows.filter(r=>['failed','offline'].includes(r.status)||r.detail);
  const time=Math.max(0,...rows.map(r=>+r.at||0));
  stamp.textContent=time?'آخرین بررسی این نشست · '+clock(new Date(time)):'هنوز پاسخی از سامانه‌ها ثبت نشده';
  const normalize=text=>text.replaceAll('ي','ی').replaceAll('ك','ک').replace(/[\s\u200c]+/g,'').toLowerCase();
  const term=normalize(query.value);
  const matches=r=>normalize(r.label+' '+r.description).includes(term);
  const groups=new Set(TOP_LEVEL_MODULES.filter(m=>normalize(m.label).includes(term)).map(m=>m.id));
  const results=rows.filter(r=>matches(r)||groups.has(r.group));
  const match=r=>filter.value==='all'||filter.value===r.status||filter.value==='alert'&&alerts.includes(r);
  const shown=full?results.filter(match):alerts;
  const plotted=full?shown:rows;
  const chart=node('div','sys-chart'),legend=node('div','sys-legend');
  const colors=['var(--dm-success)','var(--dm-danger)','var(--dm-warning)','var(--dm-muted)'];
  let start=0;
  const segments=[];
  Object.entries(names).forEach(([key,label],i)=>{
   const count=results.filter(r=>r.status===key).length;
   const end=start+plotted.filter(r=>r.status===key).length*100/Math.max(1,plotted.length);
   const item=button(label+'  '+count.toLocaleString('fa-IR'),'sys-key',()=>{
    if(!full)go('systems');
    const target=full?filter:document.querySelector('#workspace .page:not([hidden]) .sys-top select');
    if(target){target.value=key;target.dispatchEvent(new Event('change'));target.focus()}
   });
   if(full)item.setAttribute('aria-pressed',String(filter.value===key));
   item.style.setProperty('--dot',colors[i]);legend.append(item);
   if(end>start)segments.push({from:start*3,to:end*3,color:colors[i]});
   start=end;
  });
  chart.append(node('strong','',plotted.length.toLocaleString('fa-IR')));
  chart.title='تعداد سامانه‌های نمایش‌داده‌شده';
  chart.dataset.caption=filter.value==='all'&&!term?'سامانه':'نتیجه';
  const list=node('div','sys-list');
  drawGauge(chart,segments,plotted.length);
  list.append(node('strong','',full?'جزئیات اجرای سامانه‌های داخلی':'هشدارهای این نشست · '+alerts.length.toLocaleString('fa-IR')));
  for(const r of shown){
   const b=button('','sys-row',()=>go(r.id));
   b.append(node('span','',r.label),node('span',alerts.includes(r)?'sys-warning':'muted',r.detail||names[r.status]),node('small','',r.at?clock(r.at):'—'));
   list.append(b);
  }
  if(!shown.length)list.append(node('small','muted',full?'نتیجه‌ای یافت نشد':'هشداری ثبت نشده است. وضعیت هر ابزار پس از اجرا مشخص می‌شود.'));
  const summary=node('div','sys-summary');
  for(const group of TOP_LEVEL_MODULES){
   const subset=shown.filter(r=>r.group===group.id);
   if(!subset.length)continue;
   const item=node('div','sys-breakdown');
   const track=node('div','sys-segments');
   item.append(node('strong','',group.label),node('small','muted',subset.length.toLocaleString('fa-IR')+' ابزار'));
   Object.entries(names).forEach(([key,label],i)=>{
    const count=subset.filter(r=>r.status===key).length;
    if(!count)return;
    const part=node('i');
    part.style.flex=count;part.style.background=colors[i];
    part.title=label+' · '+count.toLocaleString('fa-IR');track.append(part);
   });
   item.append(track);summary.append(item);
  }
  body.replaceChildren(chart,legend,list);
  if(body.nextElementSibling?.matches('.sys-summary'))body.nextElementSibling.remove();
  if(full)body.after(summary);
  if(full){
   const all=TOP_LEVEL_MODULES.filter(m=>shown.some(r=>r.group===m.id));
   grid.replaceChildren(...all.map(card));
  }
 }
 filter.onchange=query.oninput=render;
 root.refresh=render;render();return root;
}
