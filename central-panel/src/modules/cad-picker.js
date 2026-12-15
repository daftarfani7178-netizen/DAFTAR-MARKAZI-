import {element as el} from '../design-system/components.js';
import {cadUnits} from './takeoff-units.js';
import {cadAmount,cadTransfer,preciseCad} from './cad-transfer.js';

const svgNode=(tag,attrs)=>{
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
 return node;
};
export function geometry(parts){
 const box=el('div','ct-drawing'),scene=svgNode('svg',{viewBox:'0 0 320 175',role:'img','aria-label':'هندسه انتخاب‌شده از اتوکد'});
 const paths=parts.flatMap(p=>p.paths||[]),points=paths.flat();
 if(!points.length){box.append(el('span','','هندسهٔ نمایشی در دسترس نیست'));return {box,paint(){}}}
 let x=Infinity,y=Infinity,X=-Infinity,Y=-Infinity;
 for(const [a,b] of points){x=Math.min(x,a);X=Math.max(X,a);y=Math.min(y,b);Y=Math.max(Y,b)}
 const scale=Math.min(284/(X-x||1e-12),141/(Y-y||1e-12));
 const map=([a,b])=>[160+(a-x-(X-x)/2)*scale,87-(b-y-(Y-y)/2)*scale].map(n=>n.toFixed(3)).join(',');
 const defs=svgNode('defs',{}),id='cad-'+crypto.randomUUID(),pat=svgNode('pattern',{id,width:7,height:7,patternUnits:'userSpaceOnUse'});
 pat.append(svgNode('path',{d:'M0 7L7 0',stroke:'#4bb9ae','stroke-width':1}));defs.append(pat);scene.append(defs);
 const layers=new Map();
 for(const p of parts){
  if(!p.paths?.length)continue;
  let d='',end;
  for(const line of p.paths){
   const pts=line.map(map);
   d+=(pts[0]===end?'L':'M')+pts.join(' L');end=pts.at(-1);
  }
  const node=svgNode('path',{d,fill:p.type==='HATCH'?'url(#'+id+')':'none','fill-rule':'evenodd',stroke:'currentColor','stroke-width':1.8,'stroke-linejoin':'round','stroke-linecap':'round'});
  scene.append(node);layers.set(p.handle,node);
 }
 box.append(scene);
 if(layers.size<parts.length)box.append(el('small','','هندسهٔ بعضی اشیا در دسترس نیست'));
 return {box,paint(ids){for(const [handle,node] of layers)node.setAttribute('opacity',ids.includes(handle)?1:.19)}};
}
function pair(label,v){
 const row=el('div','ct-pair');row.append(el('span','',label),typeof v==='string'?el('b','',v):v);return row;
}
function toggle(label){
 const b=el('button','ct-mode',label);b.type='button';b.setAttribute('role','radio');return b;
}
export function cadPicker({source,field,label,previous,single,onChange}){
 const {mode,parts}=source,area=mode==='area',units=cadUnits(mode);
 const scale=(source.metersPerUnit??1)**(area?2:1);
 const root=el('div','ct-picker'),main=el('div','ct-main'),side=el('div','ct-side');
 const checks=[],wrap=el('div','ct-scroll'),table=el('table','ct-parts'),head=table.createTHead().insertRow(),all=el('input');
 all.type='checkbox';all.setAttribute('aria-label','انتخاب همه');
 const first=el('th');if(!single)first.append(all);head.append(first);
 for(const t of ['نوع','لایه','شناسه',area?'مساحت خام':'طول خام'])head.append(el('th','',t));
 const tbody=table.createTBody();
 for(const part of parts){
  const tr=tbody.insertRow(),c=el('input');c.type='checkbox';c.checked=!single||parts.length===1;
  c.setAttribute('aria-label',part.type+' '+part.handle);tr.insertCell().append(c);
  for(const t of [part.type,part.layer||'—',part.handle,preciseCad((area?part.area:part.length)/scale)])tr.insertCell().textContent=t;
  checks.push({c,part});c.onchange=()=>{if(single&&c.checked)for(const x of checks)if(x.c!==c)x.c.checked=false;refresh()};
 }
 const sum=el('div','ct-sum'),controls=el('div','ct-options'),raw=toggle('مقدار خام'),converted=toggle('معادل‌سازی');
 controls.setAttribute('role','radiogroup');controls.append(raw,converted);
 const selectors=el('div','ct-units'),from=el('select'),to=el('select'),swap=el('button','','⇄');
 swap.type='button';swap.title='جابه‌جایی واحدها';from.setAttribute('aria-label','واحد مبدأ');to.setAttribute('aria-label','واحد مقصد');
 for(const [id,title] of units)for(const list of [from,to])list.add(new Option(title+' ('+id+')',id));
 const original=source.unitless?null:units.find(u=>Math.abs(u[2]-scale)<1e-12);
 from.value=original?.[0]||field.unit;to.value=field.unit;
 const sourceLabel=el('label','','از واحد'),destLabel=el('label','','به واحد');sourceLabel.append(from);destLabel.append(to);selectors.append(sourceLabel,swap,destLabel);
 const hint=el('p','dm-caption'),total=el('b'),draw=geometry(parts);
 total.dir='ltr';const result=pair('مقدار ورودی',total);result.classList.add('ct-result');
 side.append(draw.box,pair('کادر مقصد',label),pair('مقدار فعلی',previous||'—'),result);
 root.append(main,side);wrap.append(table);
 main.append(el('strong','',source.drawing),wrap,sum,el('strong','','روش انتقال'),controls,selectors,hint);
 let convert=false,ok,valid=false;
 function selected(){return checks.filter(x=>x.c.checked).map(x=>x.part.handle)}
 function transfer(n){return cadTransfer(mode,n,field,convert?from.value:null,to.value)}
 function refresh(){
  const ids=selected();
  all.checked=ids.length===parts.length;all.indeterminate=!all.checked&&ids.length>0;
  raw.setAttribute('aria-checked',!convert);converted.setAttribute('aria-checked',convert);selectors.hidden=!convert;
  draw.paint(ids);
  try{
   const n=cadAmount(source,ids),v=transfer(n);
   sum.replaceChildren(pair(ids.length+' شیء انتخاب شد', (area?'سطح خام':'جمع خام')+'  '+preciseCad(n)));
   total.textContent=preciseCad(v.shown)+' '+v.unit;
   hint.textContent=convert?preciseCad(n)+' '+from.value+' = '+total.textContent:'عدد خام بدون تبدیل در فیلد درج می‌شود. واحد نقشه: '+(original?.[1]||'نامشخص');
   hint.dir=convert?'ltr':'rtl';
   valid=ids.length>0&&v.canonical>0;if(ok)ok.disabled=!valid;onChange(v.canonical);
  }catch(err){valid=false;hint.textContent=err.message;total.textContent='—'}
  if(ok&&!valid)ok.disabled=true;
 }
 all.onchange=()=>{checks.forEach(({c})=>c.checked=all.checked);refresh()};
 raw.onclick=()=>{convert=false;refresh()};converted.onclick=()=>{convert=true;refresh();from.focus()};
 swap.onclick=()=>{[from.value,to.value]=[to.value,from.value];refresh()};from.onchange=to.onchange=refresh;
 refresh();
 return {root,selected,bind(button){ok=button;refresh()},get valid(){return valid},
  convertVerified(s){
   const value=transfer(s.value/((s.metersPerUnit??1)**(area?2:1)));
   return {...s,value:value.canonical,display:value.unit};
  },
  preview(){
   const box=el('section','ct-last'),g=geometry(parts);g.paint(selected());
   const value=el('b','',total.textContent);value.dir='ltr';
   box.append(el('h3','','پیش‌نمایش آخرین برداشت'),g.box,pair(label,value),el('small','dm-caption',source.drawing));return box;
  }};
}
