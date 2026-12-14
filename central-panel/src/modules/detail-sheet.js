import {element as el,button,overlay} from '../design-system/components.js';
import {blank,duplicate,uuid,methods,scopes,units,measure,totals,groupKey,compare,validate,approve,report,wallDetailRow,wallDetailMaterials} from './detail-model.js';
import {GROUPS,calculate,itemOf} from './total-takeoff-model.js';
import {prepareTotalPrint,clearTotalPrint} from './total-print-layout.js';

const nf=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:4}),fmt=n=>nf.format(n);
const locationKeys=['block','floor','unit','space'];
const columns={block:'بلوک',floor:'طبقه',unit:'شماره واحد',space:'فضا',code:'شماره آیتم',desc:'شرح آیتم',discipline:'رشته',category:'گروه',material:'مصالح',rule:'مرجع قاعده',method:'نوع عملیات',u:'واحد آیتم',scale:'واحد ابعاد',l:'طول',w:'عرض',h:'ارتفاع',a:'سطح مستقیم',k:'وزن kg یا kg/m',n:'تعداد مشابه',factor:'ضریب',scope:'دامنه کسری',times:'تکرار مشمول',part:'مقدار جزء',gross:'ناخالص',deducted:'کسورات',net:'خالص',total:'متره کل آیتم',note:'توضیحات'};
const keys=Object.keys(columns),options={method:Object.fromEntries(Object.entries(methods).map(([k,v])=>[k,v[0]])),scale:{m:'متر',cm:'سانتی‌متر',mm:'میلی‌متر'},scope:scopes,discipline:Object.fromEntries(Object.values(GROUPS).map(x=>[x,x]))};
const computed=['u','part','gross','deducted','net','total'];
function editable(r,k){
 if(computed.includes(k)||r.parent&&[...locationKeys,'code','discipline','category','material','rule'].includes(k))return false;
 if(['l','w','h','a','k'].includes(k))return methods[r.method][2].includes(k);
 if(k==='scope'||k==='times')return !!r.parent&&(k==='scope'||r.scope==='some');
 return k!=='scale'||!['count','weight'].includes(r.method);
}
function input(label,value='',values){
 const e=el(values?'select':'input','dm-input');e.setAttribute('aria-label',label);
 if(values)for(const [k,v] of Object.entries(values))e.add(new Option(v,k));
 else{e.placeholder=label;e.maxLength=500}
 e.value=value??'';return e;
}
const bar=(...children)=>{const b=el('div','total-actions');b.append(...children);return b};
function storage(op,v){
 if(window.centralPanel?.totalStorage)return window.centralPanel.totalStorage(op,v,true);
 if(op==='get')return localStorage.getItem('dm-detail-v1');
 localStorage.setItem('dm-detail-v1',v);
}
export function detailWorkspace({root,notify,go,cad,records,archiveOnly=false}){
 window.__dmPrepareTotalPrint=prepareTotalPrint;window.__dmClearTotalPrint=clearTotalPrint;
 let db,project,rev,mode='grid',selected=new Set(),fold=new Set(),undo=[],redo=[],page=0,query='',order='',anchor,focus,only,depth=3,timer,dirty=false,generation=0;
 const widths={},limit=45;
 const safe=fn=>(...args)=>{try{const result=fn(...args);result?.catch?.(e=>notify(e.message))}catch(e){notify(e.message)}};
 const btn=(label,fn,variant='secondary')=>button(label,{variant,onClick:safe(fn)});
 function load(){
  if(db)return;
  const data=JSON.parse(storage('get')||'{"version":1,"projects":[]}');
  if(data.version!==1||!Array.isArray(data.projects)||data.projects.some(p=>!p.id||!Array.isArray(p.history)||!(p.draft===null||Array.isArray(p.draft))))throw Error('ساختار دفتر ریزمتره معتبر نیست');
  db=data;
 }
 function flush(){clearTimeout(timer);if(dirty){storage('set',JSON.stringify(db));dirty=false}}
 function commit(next){
  storage('set',JSON.stringify(next));db=next;dirty=false;clearTimeout(timer);
 }
 function queue(){dirty=true;clearTimeout(timer);timer=setTimeout(safe(flush),550)}
 window.addEventListener('beforeunload',()=>safe(flush)());
 const rows=()=>rev?rev.rows:project.draft;
 function reset(){generation++;page=0;only=null;focus=anchor=null;selected.clear();fold.clear();query=order='';mode='grid';undo=[];redo=[]}
 function open(p,v=null){flush();reset();project=p;rev=v;if(archiveOnly)mode='archive';go('detail')}
 function replace(p){commit({...db,projects:db.projects.map(x=>x.id===p.id?p:x)});open(p,p.draft?null:p.history.at(-1))}
 function ask(title,body,fn){overlay({title,body,onConfirm:safe(fn)})}
 function transfer(form){
  if(archiveOnly)throw Error('آرشیو فقط خواندنی است');
  load();flush();
  const label=form.project.trim(),item=itemOf(form.item);
  if(!label)throw Error('ابتدا نام پروژه را وارد کنید');
  const row=wallDetailRow(form);
  const p=db.projects.find(x=>x.name===label)||{name:label,id:uuid(),draft:[],history:[]};
  if(!p.draft)throw Error('ابتدا نسخه جدید این پروژه را در دفتر ریزمتره ایجاد کنید');
  if(p.draft.length>=50000)throw Error('ظرفیت دفتر تکمیل است');
  if(p.draft.some(r=>r.masonry&&r.code===row.code&&r.block===row.block&&r.floor===row.floor&&r.unit===row.unit&&r.space===row.space&&r.l===row.l&&r.h===row.h&&r.material===row.material))
   throw Error('این اندازه قبلاً در این محل وارد شده است. ردیف موجود را بررسی یا تکثیر کنید.');
  const next={...p,draft:[...p.draft,row]};
  commit({...db,projects:[next,...db.projects.filter(x=>x.id!==p.id)]});open(next);
 }
 function projectList(){
  load();
  const name=input('نام پروژه و دفتر متره');
  const create=()=>{const label=name.value.trim();if(!label||db.projects.some(x=>x.name===label))throw Error('نام جدید و یکتا وارد کنید');
   const p={id:uuid(),name:label,history:[],draft:[blank()]};commit({...db,projects:[p,...db.projects]});open(p)};
  root.append(el('h1','',archiveOnly?'دفترهای بایگانی‌شده':'دفترهای ریزمتره'));if(!archiveOnly)root.append(bar(name,btn('ایجاد پروژه',create,'primary')));
  if(!db.projects.length)root.append(el('p','muted','برای شروع، نام پروژه را وارد کنید. هر دفتر تاریخچه و پیش‌نویس مستقل دارد.'));
  for(const p of db.projects){
   const card=el('section','dm-panel');card.append(el('h2','',p.name));
   const actions=bar();
   if(p.draft)actions.append(btn((archiveOnly?'پیش‌نویس بایگانی · ':'ادامه کار · ')+fmt(p.draft.length)+' ردیف',()=>open(p),'primary'));
   for(const v of [...p.history].reverse())actions.append(btn('R'+v.revision+' · تأییدشده · '+new Date(v.time).toLocaleDateString('fa-IR'),()=>open(p,v)));
   if(!archiveOnly&&!p.history.length)actions.append(btn('حذف دفتر',()=>ask('حذف دفتر',p.name,()=>{commit({...db,projects:db.projects.filter(x=>x!==p)});draw()})));
   card.append(actions);root.append(card);
  }
 }
 const target=(r,id)=>r.id===id?r:r.cuts.find(c=>c.id===id);
 function patch(edits){
  if(rev||!edits.size)return;
  const list=rows(),changed=[];
  for(const [i,after] of edits)changed.push([i,list[i],after]);
  for(const [i,,after] of changed)list[i]=after;
  undo.push({changed});finish();
 }
 function swap(next){
  if(rev||next.length>50000)throw Error('حداکثر ۵۰٬۰۰۰ ردیف');
  undo.push({before:rows(),after:next});project.draft=next;finish();
 }
 function finish(){if(undo.length>40)undo.shift();redo=[];generation++;queue();draw()}
 function replay(from,to,forward){
  const op=from.pop();if(!op)return;
  if(op.changed) for(const [i,a,b] of op.changed)rows()[i]=forward?b:a;
  else project.draft=forward?op.after:op.before;
  to.push(op);generation++;selected.clear();queue();draw();
 }
 function modify(data,x,k,v){
  if(!editable(x,k))return;
  if(options[k]&&!Object.hasOwn(options[k],v))throw Error('گزینه نامعتبر برای '+columns[k]);
  if(String(v).length>500)throw Error('مقدار طولانی است');
  if(x[k]===v)return;
  x[k]=v;
  if(['method','l','w','h','a','k','scale'].includes(k)){delete x.cad;delete x.source}
  if(k==='method'&&!['wall','area'].includes(v))delete x.masonry;
  if(k==='method')for(const f of ['l','w','h','a','k'])if(!editable(x,f))delete x[f];
 }
 function review(){
  validate(rows());const latest=project.history.at(-1),changes=compare(rows(),latest?.rows);
  const body=el('div');body.append(el('strong','',fmt(changes.length)+' تغییر · نسخه تأییدشده فقط خواندنی است'));
  let page=0;
  const items=el('div'),current=el('span','muted');
  const show=x=>{
   if(!x)return '—';
   const v=measure(x);
   return [x.code,x.desc,x.block,x.floor,x.unit,x.space,x.material,x.rule,x.note,
    'ناخالص '+fmt(v.gross),'کسری '+fmt(v.deducted),'خالص '+fmt(v.net)+' '+v.unit].filter(Boolean).join(' · ');
  };
  const pages=Math.ceil(changes.length/100);
  const renderPage=()=>{
   current.textContent=fmt(page+1)+' / '+fmt(pages);
   items.replaceChildren();
   for(const [op,r,b] of changes.slice(page*100,page*100+100))
    items.append(el('p','',op+' · '+show(b)+' ← '+show(r)));
  };
  if(!pages)throw Error('تغییری در نسخه ایجاد نشده است');
  if(pages>1)body.append(bar(btn('صفحه قبل',()=>{page=Math.max(0,page-1);renderPage()}),current,btn('صفحه بعد',()=>{page=Math.min(pages-1,page+1);renderPage()})));
  body.append(items);renderPage();
  const n=project.history.length;
  ask('تأیید نسخه R'+(n+1),body,()=>{replace(approve(project,n));notify('نسخه تأیید شد')});
 }
 function groupEdit(copy){
  const list=rows().filter(r=>selected.has(r.id));if(!list.length)throw Error('ردیف‌ها را با تیک انتخاب کنید');
  const body=el('div','total-fields'),fields=locationKeys.map(k=>input(columns[k]));body.append(...fields);
  if(copy)body.append(el('p','muted','تعداد مشابه هر ردیف حفظ می‌شود. محل جدید باید مستقل باشد.'));
  ask(copy?'تکثیر در محل جدید':'تغییر محل گروهی',body,()=>{
   const edits=new Map(),more=[];
   const destination=r=>JSON.stringify([r.origin,...locationKeys.map(k=>r[k]||'')]);
   const assigned=new Set(rows().filter(r=>r.origin).map(destination));
   rows().forEach((r,i)=>{if(!selected.has(r.id))return;
    const item=copy?duplicate(r):{...r};
    locationKeys.forEach((k,j)=>{if(fields[j].value.trim())item[k]=fields[j].value.trim()});
    if(copy&&locationKeys.every(k=>item[k]===r[k]))throw Error('محل تکراری است');
    if(copy&&assigned.has(destination(item)))throw Error('این ردیف قبلاً در محل انتخابی تکثیر شده است');
    if(copy)more.push(item);else edits.set(i,item);
   });
   selected.clear();if(copy)swap([...rows(),...more]);else patch(edits);
  });
 }
 function draw(){
  const scroll=root.querySelector('.dt-scroll'),x=scroll?.scrollLeft||0,y=scroll?.scrollTop||0;
  root.replaceChildren();
  if(!project)return projectList();
  const list=rows(),tag='R'+(rev?.revision??project.history.length+1)+(rev?' · تأییدشده':' · پیش‌نویس');
  const heading=el('div','dt-heading');heading.append(el('h1','',project.name),el('strong','',tag),el('span','muted',fmt(list.length)+' ردیف'));
  const actions=bar();

  if(!archiveOnly&&!rev)actions.append(btn('ذخیره پیش‌نویس',()=>{flush();notify('ذخیره شد')}),btn('بررسی و تأیید نسخه',review,'primary'));
  else if(!archiveOnly&&!project.draft&&rev===project.history.at(-1))actions.append(btn('ایجاد نسخه جدید',()=>replace({...project,draft:structuredClone(rev.rows)}),'primary'));
  actions.append(btn('تجمیع',()=>{validate(list);mode='summary';page=0;draw()}),btn('گزارش',()=>{validate(list);mode='report';page=0;draw()}));
  root.append(heading,actions);
  const by=locationKeys.slice(0,depth);
  if(archiveOnly&&mode==='archive'){
   root.append(el('p','muted','این سابقه فقط خواندنی است. داده‌های خام و نسخه‌های قبلی بدون تغییر حفظ شده‌اند.'));
   const visible=only?list.filter(r=>only.has(r.id)):list;const last=Math.max(0,Math.ceil(visible.length/45)-1);page=Math.min(last,page);if(only)root.append(btn('همه سوابق',()=>{only=null;page=0;draw()}));
   root.append(bar(btn('صفحه قبل',()=>{page=Math.max(0,page-1);draw()}),el('span','',fmt(page+1)+' / '+fmt(last+1)),btn('صفحه بعد',()=>{page=Math.min(last,page+1);draw()})));
   for(const [i,r] of visible.slice(page*45,page*45+45).entries()){
    const card=el('details','dm-panel total-extra');let result='';try{const m=measure(r);result=' · '+fmt(m.net)+' '+m.unit}catch{result=' · نیازمند بررسی'}
    card.append(el('summary','',fmt(page*45+i+1)+' · '+[r.code,r.desc,r.block,r.floor,r.unit,r.space].filter(Boolean).join(' / ')+result),el('pre','total-raw',JSON.stringify(r,null,2)));root.append(card);
   }return;
  }
  if(mode==='summary'){
   const level=input('تفکیک',depth,['کل پروژه','بلوک','طبقه','واحد','فضا']);level.onchange=()=>{depth=Number(level.value);draw()};
   root.append(bar(el('strong','','تفکیک تا'),level));
   const summary=totals(list,by);
   const groupPage=Math.min(page,Math.floor((summary.length-1)/100));
   if(summary.length>100)root.append(bar(btn('صفحه قبل',()=>{page=Math.max(0,groupPage-1);draw()}),el('span','',fmt(groupPage+1)+' / '+fmt(Math.ceil(summary.length/100))),btn('صفحه بعد',()=>{page=groupPage+1;draw()})));
   for(const g of summary.slice(groupPage*100,groupPage*100+100)){
    const r=g.row;
    root.append(bar(btn([r.code,r.desc,...by.map(k=>r[k]),r.material,r.rule].filter(Boolean).join(' · '),()=>{only=new Set(g.ids);page=0;query='';mode=archiveOnly?'archive':'grid';draw()}),el('strong','',fmt(g.net)+' '+g.unit),el('span','muted',fmt(g.ids.length)+' اندازه')));
   }
   return;
  }
  if(mode==='report'){
   const data=report(project.name,tag,list,by),box=el('div','total-print'),table=el('table','dm-table');
   root.append(bar(btn('ذخیره Excel',async()=>{const result=await window.centralPanel.totalExport(data);if(result.status==='saved')notify('ذخیره شد')}),btn('پیش‌نمایش PDF',()=>window.centralPanel.totalPdf())));
   box.dataset.detailReport='true';box.append(el('h2','',project.name+' · '+tag));box.append(table);root.append(box);
   let parent=0;const numbers=new Map();
   const starts=[1];
   for(let i=1;i<data.length;i++)if(i-starts.at(-1)>=1500&&data[i][14]!=='کسری')starts.push(i);
   if(starts.length>1){
    page=Math.min(page,starts.length-1);
    const label='بخش '+fmt(page+1)+' از '+fmt(starts.length);
    root.insertBefore(bar(el('span','muted','Excel کل دفتر · PDF فقط بخش جاری'),btn('بخش قبل',()=>{page=Math.max(0,page-1);draw()}),el('strong','',label),btn('بخش بعد',()=>{page=Math.min(starts.length-1,page+1);draw()})),box);
    box.firstChild.append(' · '+label);
    for(let i=1;i<starts[page];i++)if(data[i][14]==='اندازه')parent++;
   }
   for(const [i,a] of [data[0],...data.slice(starts[page],starts[page+1])].entries()){
    if(a[14]==='اندازه')numbers.set(a[13],++parent);
    const tr=el('tr');const vals=i?[numbers.get(a[12]||a[13])||'',a.slice(2,6).filter(Boolean).join(' / '),a[8],a[9],a[14],a[15],a[21],a[22],a[25],a[26],a[27],a[28],a[29]]:['ردیف','محل','کد','شرح','نوع','روش','تعداد','ضریب','واحد','جزء','ناخالص','کسری','خالص'];
    for(const v of vals)tr.append(el(i?'td':'th','',typeof v==='number'?fmt(v):v));
    if(!i)table.createTHead().append(tr);else{let body=table.tBodies[table.tBodies.length-1];if(a[14]!=='کسری'||!body){body=table.createTBody();body.dataset.parent=String(numbers.get(a[13])||'');}tr.dataset.kind=a[14];body.append(tr)}
   }
   return;
  }
  if(!archiveOnly)sheet(list,x,y);
 }
 function sheet(list,left,top){
  const search=input('جستجوی ردیف‌ها',query),sort=input('مرتب‌سازی',order,{'':'ترتیب ثبت',block:'بلوک',floor:'طبقه',unit:'واحد',code:'کد',desc:'شرح'});
  const filtered=list.map((r,i)=>i).filter(i=>(!only||only.has(list[i].id))&&(!query||keys.some(k=>String(list[i][k]??'').includes(query))));
  if(order)filtered.sort((a,b)=>String(list[a][order]||'').localeCompare(String(list[b][order]||''),'fa',{numeric:true}));
  const last=Math.max(0,Math.ceil(filtered.length/limit)-1);page=Math.min(last,page);
  const visible=filtered.slice(page*limit,page*limit+limit);
  const controls=bar(search, btn('جستجو',()=>{query=search.value.trim();page=0;draw()}),sort);
  if(selected.size)controls.append(btn('لغو انتخاب · '+fmt(selected.size),()=>{selected.clear();draw()}));
  if(only)controls.append(btn('همه ردیف‌ها',()=>{only=null;draw()}));
  search.onkeydown=e=>{if(e.key==='Enter')controls.children[1].click()};
  sort.onchange=()=>{order=sort.value;page=0;draw()};
  if(last)controls.append(btn('صفحه قبل',()=>{page=Math.max(0,page-1);draw()}),el('span','',fmt(page+1)+' / '+fmt(last+1)),btn('صفحه بعد',()=>{page=Math.min(last,page+1);draw()}));
  const sc=el('div','dt-scroll total-batch'),table=el('table','dt-table'),head=table.createTHead().insertRow(),body=table.createTBody();
  const check=input('انتخاب صفحه');check.type='checkbox';check.checked=visible.length>0&&visible.every(i=>selected.has(list[i].id));check.onchange=()=>{for(const i of visible)check.checked?selected.add(list[i].id):selected.delete(list[i].id);draw()};
  const first=el('th');first.append(check,el('span','','ردیف'));head.append(first);
  const entries=[],results=new Map(),sums=new Map(),formula=el('div','dt-formula','برای برداشت یا مشاهده فرمول، سلول را انتخاب کنید.');
  function metric(r){
   try{return measure(r)}catch(e){return {error:e.message}}
  }
  for(const r of list){
   const m=metric(r);if(!m.error){const key=groupKey(r,m.unit);sums.set(key,(sums.get(key)||0)+m.net)}
  }
  for(const k of keys){
   const h=el('th','',columns[k]),grip=el('span','dt-grip');h.dataset.key=k;
   h.style.width=(widths[k]||(['desc','note','method','discipline','scope'].includes(k)?180:110))+'px';
   grip.onpointerdown=e=>{const start=e.clientX,w=h.offsetWidth;grip.setPointerCapture(e.pointerId);grip.onpointermove=a=>{widths[k]=Math.max(85,w+start-a.clientX);h.style.width=widths[k]+'px'}};
   grip.onlostpointercapture=()=>grip.onpointermove=null;
   h.append(grip);head.append(h);
  }
  function paint(){
   for(const e of entries){
    const r=list[e.i],v=results.get(e.i),p=e.child?v.parts?.[e.child-1]:v;
    for(const k of computed){
     const val=k==='u'?methods[e.x.method][1]:k==='total'&&!e.child&&!v.error?sums.get(groupKey(r,v.unit)):k==='deducted'&&e.child?p?.value:p?.[k];
     const td=e.tr.cells[keys.indexOf(k)+1];td.textContent=typeof val==='number'?fmt(val):val||'—';
    }
    e.tr.title=v.error||'';e.tr.classList.toggle('dt-invalid',!!v.error);
   }
  }
  function addr(){return entries.findIndex(e=>e.x.id===focus?.id)}
  function rectangle(){
   const a=entries.findIndex(e=>e.x.id===anchor?.id),b=addr(),l=keys.indexOf(anchor?.k),r=keys.indexOf(focus?.k);
   if(Math.min(a,b,l,r)<0)return null;
   return [Math.min(a,b),Math.max(a,b),Math.min(l,r),Math.max(l,r)];
  }
  function highlight(){
   const rect=rectangle();table.querySelectorAll('.dt-range').forEach(t=>t.classList.remove('dt-range'));if(!rect)return;
   const [a,b,l,r]=rect;
   for(let j=a;j<=b;j++)for(let c=l;c<=r;c++)entries[j].tr.cells[c+1].classList.add('dt-range');
   const e=entries[addr()],v=results.get(e.i),x=e.x;
   formula.textContent=v.error||methods[x.method][0]+' · '+[...methods[x.method][2]].map(k=>columns[k]+' '+x[k]).concat(['تعداد '+x.n,'ضریب '+x.factor]).join(' × ')+' · '+fmt(v.gross)+' − '+fmt(v.deducted)+' = '+fmt(v.net)+' '+v.unit+(x.cad?' · '+x.cad.drawing:'');
  }
  function write(values,fill=false){
   const rect=rectangle();if(!rect||rev)return;
   const [a,b,l,r]=rect,changes=new Map();
   for(let j=a;j<=(fill?b:a+values.length-1);j++){
    const e=entries[j];if(!e)throw Error('محدوده خارج از صفحه است');
    if(!changes.has(e.i))changes.set(e.i,structuredClone(list[e.i]));
    const parent=changes.get(e.i),x=target(parent,e.x.id);
    const v=fill?keys.slice(l,r+1).map(k=>entries[a].x[k]??''):values[j-a];
    v.forEach((val,n)=>{const key=keys[l+n];if(!key)throw Error('ستون نامعتبر');modify(parent,x,key,val)});
   }
   patch(changes);
  }
  const copy=()=>{
   const rect=rectangle();if(!rect)return;
   const [a,b,l,r]=rect;
   const text=entries.slice(a,b+1).map(e=>keys.slice(l,r+1).map(k=>e.x[k]??e.tr.cells[keys.indexOf(k)+1].textContent).join('\t')).join('\n');
   return window.centralPanel.totalClipboard('write',text);
  };
  const paste=safe(text=>write(text.replace(/\r/g,'').replace(/\n$/,'').split('\n').map(s=>s.split('\t'))));
  const unitless=input('واحد نقشه در صورت نامشخص بودن','',{'':'واحد از نقشه','1':'بدون واحد · متر','0.01':'بدون واحد · سانتی‌متر','0.001':'بدون واحد · میلی‌متر'});
  function destination(){
   const e=entries[addr()];if(!e||rev) throw Error('سلول مقصد را انتخاب کنید');
   const x=e.x,key=focus.k,epoch=generation,parent=list[e.i];
   const mode=key==='a'||key==='u'&&methods[x.method][1]==='m²'?'area':['l','h','w'].includes(key)?'length':null;
   if(!mode||!editable(x,key)&&key!=='u')throw Error('سلول طول، عرض، ارتفاع، سطح مستقیم یا واحد سطح را انتخاب کنید');
   return {mode,apply:(value,source)=>{
    if(epoch!==generation||focus?.id!==x.id||focus.k!==key||parent!==rows()[e.i]||!table.isConnected||root.hidden)throw Error('مقصد تغییر کرده است');
    const r=structuredClone(parent),dest=target(r,x.id);
    if(mode==='area')dest.method='area';
    dest[mode==='area'?'a':key]=String(value/units[x.scale]**(mode==='area'?2:1));
    delete dest.source;delete dest.cad;
    if(source.drawing){
     if(list.some(other=>other.code===parent.code&&locationKeys.every(k=>other[k]===parent[k])&&[other,...other.cuts].some(z=>z.id!==x.id&&!!z.parent===!!x.parent&&z.cad?.selection===source.selection)))throw Error('این انتخاب CAD قبلاً برای این آیتم و محل ثبت شده است');
     dest.cad=source;
    }else dest.source=source;
    patch(new Map([[e.i,r]]));
   }};
  }
  function reuse(){
   const d=destination(),unit=d.mode==='area'?'m²':'m',choices=[];
   for(const r of records())for(const v of r.rows)if(v.unit===unit&&v.value>0)choices.push({label:[r.project,r.floor,v.label,fmt(v.value),unit].join(' · '),id:r.id,revision:r.revision,value:v.value});
   for(const r of list){const v=metric(r);if(!v.error&&r.id!==focus.id&&v.unit===unit)choices.push({label:r.code+' · '+r.desc+' · '+fmt(v.part)+' '+unit,id:r.id,value:v.part})}
   if(!choices.length)throw Error('اندازه سازگار یافت نشد');
   const pick=input('اندازه','0',choices.map(c=>c.label));ask('کپی مستقل هندسه',pick,()=>d.apply(choices[pick.value].value,choices[pick.value]));
  }
  const tools=bar(btn('کپی محدوده',copy));
  if(list.some(r=>r.masonry))tools.append(btn('مصالح دیوار',()=>{
   const body=el('div');
   for(const r of list.filter(r=>r.masonry)){
    const m=measure(r);if(m.unit!=='m²')throw Error('برای مصالح دیوار اندازه سطح لازم است');
    const result=wallDetailMaterials(r);
    body.append(el('h3','',[r.floor,r.space,itemOf(r.masonry.item).label].join(' · ')));
    for(const q of result.rows)body.append(el('p','',q.label+' · '+fmt(q.value)+' '+q.unit));
   }
   body.append(el('p','muted','اجزای با مبنای مقدار مستقیم از فرم اصلی حفظ می‌شوند؛ پس از تغییر هندسه، مقدار برداشت مستقیم را جداگانه بازبینی کنید.'));overlay({title:'مصالح نظری بر اساس مدول و پرت فرم دیوار',body})
  }));
  if(!rev)tools.append(btn('افزودن ردیف',()=>{page=Math.floor(list.length/limit);query=order='';only=null;swap([...list,blank()])},'primary'),
   btn('واگرد',()=>replay(undo,redo,false)),btn('تکرار',()=>replay(redo,undo,true)),
   btn('چسباندن',async()=>{const t=await window.centralPanel.totalClipboard('read');if(table.isConnected&&t)paste(t)}),btn('پرکردن پایین',()=>write([],true)),
   btn('تغییر محل',()=>groupEdit(false)),btn('تکثیر گروه',()=>groupEdit(true)),
   btn('حذف انتخاب',()=>{if(selected.size)ask('حذف ردیف‌ها',fmt(selected.size)+' ردیف و کسورات وابسته',()=>{const next=list.filter(x=>!selected.has(x.id));selected.clear();swap(next)})}),
   unitless,btn('برداشت AutoCAD',()=>{const d=destination();cad(d,unitless.value)}),btn('لغو برداشت',()=>cad(null)),btn('استفاده از هندسه',reuse));
  function line(i,x,child){
   const row=list[i],tr=body.insertRow(),first=tr.insertCell(),entry={tr,i,x,child};entries.push(entry);tr.dataset.id=x.id;
   if(child){tr.className='dt-child';first.append(el('span','','↳ '+fmt(child)))}
   else{
    const c=input('انتخاب ردیف '+(i+1));c.type='checkbox';c.checked=selected.has(x.id);c.onchange=()=>c.checked?selected.add(x.id):selected.delete(x.id);first.append(c,el('span','',fmt(i+1)));
    if(x.cuts.length)first.append(btn((fold.has(x.id)?'▸ ':'▾ ')+fmt(x.cuts.length),()=>{fold.has(x.id)?fold.delete(x.id):fold.add(x.id);draw()}));
   }
   if(!rev){
    if(!child)first.append(btn('کسری +',()=>{fold.delete(row.id);patch(new Map([[i,{...row,cuts:[...row.cuts,blank(row)]}]]))}),
     btn('⧉',()=>{const next=list.slice();next.splice(i+1,0,duplicate(row));swap(next)}),btn('+',()=>{const next=list.slice();next.splice(i+1,0,blank());swap(next)}));
    first.append(btn('×',()=>ask('حذف '+(child?'کسری':'ردیف'),x.desc||'حذف این اندازه؟',()=>{selected.delete(x.id);if(child)patch(new Map([[i,{...row,cuts:row.cuts.filter(c=>c.id!==x.id)}]]));else swap(list.filter(r=>r!==row))})));
   }
   for(const k of keys){
    const td=tr.insertCell(),loc={id:x.id,k};
    td.onpointerdown=e=>{if(!e.shiftKey||!anchor)anchor=loc;focus=loc;highlight()};
    td.onpointerenter=e=>{if(e.buttons===1&&anchor){focus=loc;highlight()}};
    if(!editable(x,k))continue;
    const field=input(columns[k],x[k],options[k]);if(!options[k])field.placeholder='';field.dataset.key=k;field.disabled=!!rev;td.append(field);
    field.onfocus=()=>{if(focus?.id!==x.id||focus.k!==k){anchor=focus=loc;highlight()}};
    let before;
    field.oninput=safe(()=>{
     const old=list[i],prev=results.get(i);
     if(!before){
      before=structuredClone(old);
      undo.push({changed:[[i,before,old]]});if(undo.length>40)undo.shift()
     }
     redo=[];generation++;if(!prev.error){const key=groupKey(old,prev.unit);sums.set(key,sums.get(key)-prev.net)}
     modify(old,x,k,field.value);const next=metric(old);results.set(i,next);
     if(!next.error){const key=groupKey(old,next.unit);sums.set(key,(sums.get(key)||0)+next.net)}
     queue();paint();highlight();
    });
    field.onblur=()=>{before=null};
    if(['method','scope'].includes(k))field.onchange=draw;
    field.onpaste=e=>{const t=e.clipboardData.getData('text/plain');if(/[\t\n]/.test(t)){e.preventDefault();paste(t)}};
    field.onkeydown=e=>{
     const j=entries.indexOf(entry);
     if(e.ctrlKey&&e.key.toLowerCase()==='c'&&rectangle()&&anchor!==focus){e.preventDefault();safe(copy)();return}
     if(e.key==='Enter'||['ArrowUp','ArrowDown'].includes(e.key)&&!options[k]){
      e.preventDefault();entries[j+(e.key==='ArrowUp'||e.shiftKey?-1:1)]?.tr.querySelector('[data-key="'+k+'"]')?.focus();
     }
    };
   }
  }
  for(const i of visible){
   const r=list[i];results.set(i,metric(r));line(i,r,0);if(!fold.has(r.id))r.cuts.forEach((x,j)=>line(i,x,j+1));
  }
  paint();highlight();sc.append(table);root.append(controls,tools,formula,sc);sc.scrollLeft=left;sc.scrollTop=top;
 }
 function back(){
  if(archiveOnly){if(project&&mode!=='archive'){mode='archive';page=0;only=null;draw();return true}if(project&&only){only=null;page=0;draw();return true}if(project){project=rev=null;reset();draw();return true}return false}
  if(mode!=='grid'){mode='grid';page=0;draw();return true}
  if(only){only=null;draw();return true}
  if(project){flush();project=rev=null;reset();draw();return true}
  return false;
 }
 function enter(){flush();project=rev=null;reset();draw()}
 return {draw,enter,back,flush,load,transfer,get projects(){return db?.projects||[]},get drafts(){return db?.projects.filter(p=>p.draft)||[]},open};
}
