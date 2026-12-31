'use strict';
const {createGrid}=require('../shared/grid-core.cjs');
const {locationPickerExpression}=require('./project-location-picker.cjs');
const {createTakeoffLibrary}=require('../shared/takeoff-library.cjs');
const {createRebarReports}=require('../shared/rebar-reports.cjs');
const {bindFlyout}=require('./grouped-actions.cjs');
const {readExcelClipboard}=require('./excel-clipboard.cjs');
const {readExcelFile}=require('./excel-file.cjs');
const {createShapeLibrary}=require('../shared/shape-library.cjs');
const {createTakeoffDashboard,dashboardCss}=require('./takeoff-dashboard.cjs');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const css=readFileSync(path.join(__dirname,'../src/styles/rebar-grid.css'),'utf8');
function installRebarGrid(createGrid,createLibrary,createReports,css,bind,readExcel,readFileExcel,createShapes,createDashboard,overviewCss,pickLocation){
 if(document.getElementById('dm-exact-open'))return;
 const g=createGrid(),lib=createLibrary(g),reports=createReports(g),key='dm-grid-rebar-v1',libraryKey='dm-takeoff-library-rebar-v1',legacy='dm-exact-v1:rebar';
 const el=(t,txt,attrs={})=>{const n=document.createElement(t);if(txt!==undefined)n.textContent=txt;for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n};
 const btn=(t,fn)=>{const b=el('button',t,{type:'button'});b.onclick=()=>{try{Promise.resolve(fn()).catch(e=>message(e.message))}catch(e){message(e.message)}};return b};
 const input=(p,label,value='',type='text')=>{const l=el('label',label),x=el('input',undefined,{type});x.value=value;l.append(x);p.append(l);return x};
 const select=(p,label,opts)=>{const l=el('label',label),x=el('select');for(const [v,t] of opts)x.append(el('option',t,{value:v}));l.append(x);p.append(l);return x};
 function askFields(title,fields,{projectPicker=false}={}){
  return new Promise(resolve=>{
   const p=el('dialog',undefined,{class:'dm-grid-export dm-grid-question'}),form=el('form'),values={};let finished=false,selected=null;
   p.append(el('h3',title),form);
   for(const f of fields){const v=input(form,f.label,f.value??'',f.type||'text');if(f.required)v.required=true;values[f.key]=v;const label=v.parentElement;label.classList.add('dm-question-field');label.firstChild.replaceWith(el('span',f.label,{class:'dm-question-label'}));const controls=el('span',undefined,{class:'dm-question-controls'});v.replaceWith(controls);controls.append(v)}
   if(projectPicker&&values.project&&pickLocation&&window.api?.projectCatalog){const pick=btn('انتخاب پروژه',async()=>{const r=await pickLocation(selected?.dmProjectRef);if(!r||finished||!p.open)return;selected=r;values.project.value=r.project;values.project.title=[r.project,r.block,r.floor,r.unit].filter(Boolean).join(' / ')});pick.dataset.quickProject='';values.project.parentElement.classList.add('with-project');values.project.parentElement.append(pick);values.project.addEventListener('input',()=>{selected=null;values.project.removeAttribute('title')})}
   const actions=el('div',undefined,{class:'dm-grid-actions'}),ok=el('button','تأیید',{type:'submit'}),back=el('button','بازگشت',{type:'button'});actions.append(ok,back);form.append(actions);
   const finish=result=>{if(finished)return;finished=true;if(p.open)p.close();p.remove();resolve(result)};
   form.onsubmit=e=>{e.preventDefault();finish({...Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v.value])),...(selected&&selected.project===values.project?.value?{projectLocation:selected}:{})})};
   back.onclick=()=>finish(null);p.addEventListener('cancel',e=>{e.preventDefault();finish(null)});p.addEventListener('close',()=>finish(null),{once:true});document.body.append(p);p.showModal();
  });
 }
 const ask=async(label,value='')=>(await askFields(label,[{key:'v',label,value}]))?.v??null;
 const style=el('style',css);document.head.append(style);
 // A backdrop double-click dismisses only the topmost secondary modal, never the workspace itself.
 document.addEventListener('dblclick',e=>{const p=e.target;if(!(p instanceof HTMLDialogElement)||!p.open||!p.matches('.dm-grid-export,#dm-library-dialog')||!p.matches(':modal'))return;const r=p.getBoundingClientRect();if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom)return;e.preventDefault();e.stopPropagation();if(p.id==='dm-library-dialog')showLanding();else p.close()},true);
 let libraryStatus=null,exactReturn='landing';
 const d=el('dialog',undefined,{id:'dm-grid-dialog','aria-label':'متره دقیق میلگرد'}),status=el('footer','',{role:'status'}),message=t=>{status.textContent=t;if(libraryStatus)libraryStatus.textContent=t;if(!d.open&&!document.querySelector('#dm-library-dialog[open]')&&!document.querySelector('#dm-rebar-landing[open]')){if(typeof toast==='function')toast(String(t));else window.alert(String(t));}};
 const storage=(()=>{const cached=new Map(),call=(op,key,value)=>{const r=window.api.gridStorage({op,key,value});if(!r?.ok)throw Error(r?.error||'ذخیره محلی ناموفق');return r.value};return {getItem(key){if(!window.api?.gridStorage)return localStorage.getItem(key);if(!cached.has(key)){const disk=call('get',key);cached.set(key,disk===null?localStorage.getItem(key):disk)}return cached.get(key)},setItem(key,value){if(!window.api?.gridStorage)return localStorage.setItem(key,value);call('set',key,value);cached.set(key,value);try{if(value.length<=1024*1024)localStorage.setItem(key,value);else localStorage.removeItem(key)}catch{}},removeItem(key){if(!window.api?.gridStorage)return localStorage.removeItem(key);call('remove',key);cached.set(key,null);localStorage.removeItem(key)}}})();
 let unfinished=[];
 let w={version:1,sheets:[g.sheet()],active:0,project:'',title:'',location:'',reference:'',mapping:{}},records=[],corrupt=false,libraryCorrupt=false,sourceId=null,revision=0;
 try{const old=localStorage.getItem(legacy);if(old&&!localStorage.getItem(legacy+':3G-backup'))localStorage.setItem(legacy+':3G-backup',old)}catch{message('نسخه پیشین در محل خود باقی است. برای کپی آن از پشتیبان JSON استفاده کنید.');}
 try{const raw=storage.getItem(key);if(raw){const saved=JSON.parse(raw);w=lib.workbook(saved);unfinished=(saved.unfinished??[]).map(b=>lib.workbook(b));sourceId=w.recordId}}catch{corrupt=true;message('داده قبلی قابل خواندن نیست؛ ذخیره مسدود است.')}
 try{const raw=storage.getItem(libraryKey);if(raw){records=lib.validateRecords(JSON.parse(raw))}}catch{libraryCorrupt=true;records=[];message('کتابخانه نیاز به بازیابی دارد.')}
 const hist=[],redo=[];let anchor=[0,0],active=[0,0],drag=false,editing=false,cadBusy=false,clipboardOrigin=null,extraRanges=[],selectionAxis=null,dragPoint=null,dragFrame=0;
 const filters=new Map();let cellsOnScreen=new Map(),painted=new Set(),virtual=null,scrollFrame=0;
 const s=()=>w.sheets[w.active],clone=v=>JSON.parse(JSON.stringify(v)),primaryBounds=()=>[Math.min(anchor[0],active[0]),Math.min(anchor[1],active[1]),Math.max(anchor[0],active[0]),Math.max(anchor[1],active[1])],bounds=()=>{if(extraRanges.length)throw Error('برای این عملیات، یک محدوده پیوسته انتخاب کنید.');return primaryBounds()},ranges=()=>[primaryBounds(),...extraRanges];
 const eachSelected=fn=>{const done=new Set();for(const [r,c,r1,c1] of ranges())for(let i=r;i<=Math.min(r1,s().cells.length-1);i++)for(let j=c;j<=Math.min(c1,s().cells[0].length-1);j++){const k=i+','+j;if(!done.has(k)){done.add(k);fn(i,j,k)}}};
 const save=()=>{if(corrupt)throw Error('برای حفظ داده قبلی ذخیره مسدود است');storage.setItem(key,JSON.stringify({...lib.workbook(w),unfinished}))};
 function switchBook(book,resume=-1){
  const prior=unfinished;
  const current=lib.workbook(w);
  const hasData=current.project||current.title||current.location||current.reference||current.sheets.some(sh=>sh.cells.some(row=>row.some(v=>String(v??'').trim())));
  const saved=current.recordId&&records.some(r=>r.id===current.recordId&&JSON.stringify(lib.workbook(r.workbook))===JSON.stringify(current));
  unfinished=prior.filter((_,i)=>i!==resume);
  if(hasData&&!saved&&!unfinished.some(b=>JSON.stringify(b)===JSON.stringify(current)))unfinished.unshift(current);
  try{change(()=>{w=book})}catch(error){unfinished=prior;throw error}
  sourceId=w.recordId||null;revision=0;hist.length=redo.length=0;
  active=anchor=[0,0];extraRanges=[];filters.clear();render();
 }
 function change(fn){if(corrupt)throw Error('داده قبلی باید بازیابی شود');const previous=clone(w),oldA=active.slice(),oldAnchor=anchor.slice(),oldExtra=extraRanges.map(x=>x.slice()),oldAxis=selectionAxis;try{fn();w=lib.workbook(w);save();hist.push(previous);const historyCost=()=>hist.reduce((n,b)=>n+b.sheets.reduce((a,sh)=>a+sh.cells.length*sh.cells[0].length,0),0);while(hist.length>25||hist.length>1&&historyCost()>1000000)hist.shift();redo.length=0;if(previous.active!==w.active){extraRanges=[];selectionAxis=null;active=anchor=[0,0];viewport.scrollTop=0;viewport.scrollLeft=0}render();if(previous.active===w.active)anchor=[Math.min(oldAnchor[0],s().cells.length-1),Math.min(oldAnchor[1],s().cells[0].length-1)];paint()}catch(e){w=previous;active=oldA;anchor=oldAnchor;extraRanges=oldExtra;selectionAxis=oldAxis;throw e}}
 function undo(from,to){if(!from.length)return;const old=clone(w),next=from.pop();w=next;try{save();to.push(old);extraRanges=[];selectionAxis=null;render()}catch(e){w=old;from.push(next);throw e}}
 const header=el('header'),heading=el('div');heading.append(el('small','دفتر فنی / متره میلگرد'),el('h2','متره دقیق و لیستوفر'));header.append(heading,btn('بستن',()=>d.close()));
 const meta=el('div',undefined,{class:'dm-grid-meta'}),project=input(meta,'پروژه',w.project),title=input(meta,'عنوان متره',w.title),location=input(meta,'بلوک / طبقه',w.location),reference=input(meta,'نقشه / نسخه',w.reference);
 const projectDetails=el('details');projectDetails.append(el('summary','مشخصات تکمیلی پروژه'));const detailsFields=el('div',undefined,{class:'dm-grid-actions'});projectDetails.append(detailsFields);
 const metaFields={project,title,location,reference,floor:input(detailsFields,'طبقه',w.floor),workArea:input(detailsFields,'محل اجرا',w.workArea),structure:input(detailsFields,'نوع سازه',w.structure),drawingRevision:input(detailsFields,'ویرایش نقشه',w.drawingRevision)};
 for(const [k,n] of Object.entries(metaFields))n.onchange=()=>change(()=>{w[k]=n.value;if(['project','location','floor','workArea'].includes(k))delete w.dmProjectRef});
 if(pickLocation&&window.api?.projectCatalog){const pick=btn('انتخاب پروژه',async()=>{if(cadBusy)return;const before=w,r=await pickLocation(w.dmProjectRef);if(!r||!d.open||w!==before||cadBusy)return;const loc=[r.block&&'بلوک '+r.block,r.floor&&'طبقه '+r.floor].filter(Boolean).join(' / ');if((w.project&&w.project!==r.project||w.location&&w.location!==loc||w.workArea&&w.workArea!==r.unit)&&!confirm('مشخصات پروژه و محل این جدول جایگزین شود؟'))return;change(()=>{w.project=r.project;w.location=loc;w.floor=r.floor;w.workArea=r.unit;w.dmProjectRef=r.dmProjectRef})});pick.id='dm-grid-project-picker';project.parentElement.append(pick)}
 const ribbon=el('div',undefined,{class:'dm-grid-ribbon'}),row=()=>{const n=el('div',undefined,{class:'dm-grid-actions'});ribbon.append(n);return n};
 const files=row(),tools=row(),format=row(),layout=row(),formula=el('div',undefined,{class:'dm-grid-actions'}),addr=el('strong','A1'),fx=el('input',undefined,{'aria-label':'فرمول یا محتوای سلول'});formula.append(addr,el('span','fx'),fx);
 const viewport=el('div',undefined,{class:'dm-grid-viewport',tabindex:'0',role:'grid'}),table=el('table'),tabs=el('div',undefined,{class:'dm-sheet-tabs',role:'tablist','aria-label':'شیت‌ها'}),sheetMenu=el('div',undefined,{class:'dm-sheet-menu',hidden:''}),summaryBox=el('div',undefined,{class:'dm-weight-summary'});viewport.append(table);
 const libraryDialog=el('dialog',undefined,{id:'dm-library-dialog',class:'dm-takeoff-dashboard','aria-label':'داشبورد کتابخانه میلگرد'}),libraryPanel=el('section',undefined,{class:'dm-library-content'}),libraryMetrics=el('dl',undefined,{class:'dm-takeoff-metrics'});libraryStatus=el('footer','',{role:'status'});
 const prefs=row();const auto=input(prefs,'باز کردن فایل پس از ساخت','','checkbox');auto.checked=false;
 const ribbonNav=el('nav',undefined,{class:'dm-grid-actions','aria-label':'گروه ابزارهای متره'}),groups=[['فایل و برداشت',files],['ویرایش',tools],['قالب‌بندی',format],['چیدمان',layout],['تنظیم خروجی',prefs]];
 const ribbonButtons=groups.map(([label],index)=>btn(label,()=>openGroup(index)));ribbonNav.append(...ribbonButtons);ribbon.prepend(ribbonNav);
 function openGroup(index){for(let i=0;i<groups.length;i++){groups[i][1].hidden=i!==index;ribbonButtons[i].classList.toggle('primary',i===index);ribbonButtons[i].setAttribute('aria-pressed',String(i===index))}}
 openGroup(0);
 auto.onchange=async()=>{try{await window.api.gridOutputSetting(auto.checked)}catch(e){message(e.message);auto.checked=!auto.checked}};
 const orient=select(prefs,'کاغذ',[['landscape','افقی'],['portrait','عمودی']]);
 const size=select(prefs,'اندازه',[['A4','A4'],['A3','A3']]);
 const exportScope=select(prefs,'محدوده خروجی',[['all','تمام شیت‌ها'],['sheets','شیت‌های انتخابی'],['range','محدوده انتخاب‌شده — فقط مقادیر']]);
 const sheetChoices=el('select',undefined,{multiple:'',hidden:'','aria-label':'شیت‌های خروجی',size:'3'});prefs.append(sheetChoices);exportScope.onchange=()=>sheetChoices.hidden=exportScope.value!=='sheets';
 function axisRange(axis,a,b){return axis==='row'?[Math.min(a,b),0,Math.max(a,b),s().cells[0].length-1]:[0,Math.min(a,b),s().cells.length-1,Math.max(a,b)]}
 function selectAxis(axis,index,extend=false,add=false){
  const dir=axis==='row'?0:1,same=selectionAxis===axis,first=extend&&same?anchor[dir]:index,old=same?ranges():[];
  selectionAxis=axis;extraRanges=[];
  if(add&&same&&!extend){const selected=new Set();for(const r of old)for(let i=r[dir];i<=r[dir+2];i++)selected.add(i);if(selected.has(index)&&selected.size>1)selected.delete(index);else selected.add(index);
   const sorted=[...selected].sort((a,b)=>a-b),blocks=[];for(const i of sorted){const last=blocks.at(-1);if(last&&i===last[1]+1)last[1]=i;else blocks.push([i,i])}const primary=blocks.find(x=>index>=x[0]&&index<=x[1])||blocks.at(-1);extraRanges=blocks.filter(x=>x!==primary).map(x=>axisRange(axis,...x));anchor=axis==='row'?[primary[0],0]:[0,primary[0]];active=axis==='row'?[primary[1],s().cells[0].length-1]:[s().cells.length-1,primary[1]];
  }else{anchor=axis==='row'?[first,0]:[0,first];active=axis==='row'?[index,s().cells[0].length-1]:[s().cells.length-1,index]}
  viewport.focus({preventScroll:true});paint()
 }
 function extendAxis(index){if(!selectionAxis)return;const dir=selectionAxis==='row'?0:1;if(active[dir]===index)return;active=selectionAxis==='row'?[index,s().cells[0].length-1]:[s().cells.length-1,index];paint()}
 function focus(r,c,extend=false){r=Math.max(0,Math.min(s().cells.length-1,r));c=Math.max(0,Math.min(s().cells[0].length-1,c));const m=s().merges.find(m=>r>=m[0]&&r<=m[2]&&c>=m[1]&&c<=m[3]);if(m){r=m[0];c=m[1]}active=[r,c];if(!extend){anchor=active.slice();extraRanges=[];selectionAxis=null}if(virtual&&!cellsOnScreen.has(r+','+c)){const y=virtual.positions[r];if(y!==undefined){viewport.scrollTop=y;virtual.draw(true)}}paint();table.querySelector('[data-r="'+r+'"][data-c="'+c+'"]')?.scrollIntoView({block:'nearest',inline:'nearest'});}
 function paint(){const areas=ranges(),next=new Set();for(const th of table.querySelectorAll('th[data-axis]')){const axis=th.dataset.axis,i=Number(th.dataset.index),k=axis==='row'?0:1;th.classList.toggle('dm-axis-selected',selectionAxis===axis&&areas.some(b=>i>=b[k]&&i<=b[k+2]))}for(const td of cellsOnScreen.values()){const r=+td.dataset.r,c=+td.dataset.c;if(areas.some(([r0,c0,r1,c1])=>r<=r1&&r+td.rowSpan-1>=r0&&c<=c1&&c+td.colSpan-1>=c0))next.add(td)}for(const td of painted){if(!next.has(td))td.classList.remove('selected');td.classList.remove('active');}for(const td of next)if(!painted.has(td))td.classList.add('selected');cellsOnScreen.get(active.join(','))?.classList.add('active');painted=next;addr.textContent=g.address(...active)+(extraRanges.length?' ('+(extraRanges.length+1)+' محدوده)':'');fx.value=s().cells[active[0]]?.[active[1]]??''}
 function resizeHeader(header,col,width){
  const grip=el('span',undefined,{class:'dm-grid-resize',title:'برای تغییر عرض ستون بکشید'});header.append(grip);
  grip.onclick=e=>e.stopPropagation();grip.onpointerdown=e=>{e.preventDefault();e.stopPropagation();grip.setPointerCapture(e.pointerId);const start=e.clientX,initial=width(),sheet=s();
   const stop=()=>{grip.onpointermove=grip.onpointerup=grip.onpointercancel=null;};
   const get=ev=>Math.max(40,Math.min(600,initial+(ev.clientX-start)*(sheet.rtl?-1:1)));
   grip.onpointermove=ev=>{const next=get(ev);table.querySelectorAll('col')[col+1].style.width=next+'px';table.style.setProperty('width',(44+Array.from({length:sheet.cells[0].length},(_,i)=>i===col?next:sheet.widths[i]||120).reduce((a,b)=>a+b,0))+'px','important')};
   grip.onpointercancel=()=>{stop();render()};
   grip.onpointerup=ev=>{const next=get(ev);stop();if(sheet!==s()||next===initial)return;try{change(()=>s().widths[col]=next)}catch(error){message(error.message);render()}};
  };
 }
 function cellStyle(td,st){td.dir=st?.direction||'auto';if(!st)return;const p=td.style;if(st.bold)p.fontWeight='700';if(st.italic)p.fontStyle='italic';if(st.underline)p.textDecoration='underline';if(st.color)p.setProperty('--dm-cell-ink',st.color);if(st.fill)p.setProperty('--dm-cell-fill',st.fill);if(st.align)p.textAlign=st.align;if(st.vertical)p.verticalAlign=st.vertical;if(st.wrap)p.whiteSpace='pre-wrap';if(st.borders)for(const side of ['top','right','bottom','left'])p.setProperty('border-'+side,st.borders.includes(side)?'1px solid currentColor':'1px solid transparent','important');else if(st.border===true)p.setProperty('border','1px solid currentColor','important');else if(st.border===false)p.setProperty('border-color','transparent','important');if(st.size)p.fontSize=st.size+'px';if(st.font)p.fontFamily=st.font}
 function display(v,st){if(st?.format==='text')return String(v);if(st?.format==='percent'){try{return (g.num(v)*100).toFixed(st.decimals??2)+'%'}catch{}}if(st?.format==='number'&&v!==''){try{const n=g.num(v),decimals=st.decimals??2;return st.thousands?n.toLocaleString('en-US',{minimumFractionDigits:decimals,maximumFractionDigits:decimals}):n.toFixed(decimals)}catch{}}return String(v)}
 function render(){
 const previousTop=viewport.scrollTop,previousLeft=viewport.scrollLeft;
 sourceId=w.recordId||null;const sh=s(),ev=g.evaluate(sh);active=[Math.min(active[0],sh.cells.length-1),Math.min(active[1],sh.cells[0].length-1)];anchor=active.slice();for(const [k,input] of Object.entries(metaFields))input.value=w[k]??'';const direction=sh.rtl?'rtl':'ltr',directionChanged=viewport.dir!==direction;table.dir=viewport.dir=direction;viewport.style.setProperty('direction',direction,'important');table.style.setProperty('direction',direction,'important');sheetDirection.setAttribute('aria-pressed',String(sh.rtl));table.classList.toggle('freeze',sh.freeze);table.replaceChildren();cellsOnScreen=new Map();painted=new Set();const cols=el('colgroup'),rowHeader=el('col');rowHeader.style.width='44px';cols.append(rowHeader);table.style.setProperty('width',(44+Array.from({length:sh.cells[0].length},(_,c)=>sh.widths[c]||120).reduce((a,b)=>a+b,0))+'px','important');for(let c=0;c<sh.cells[0].length;c++){const n=el('col');n.style.width=(sh.widths[c]||120)+'px';cols.append(n)}table.append(cols);const head=el('thead'),tr=el('tr');tr.append(el('th',''));for(let c=0;c<sh.cells[0].length;c++){const th=el('th',g.col(c),{'data-axis':'col','data-index':c});th.onclick=e=>{if(e.detail===0)selectAxis('col',c,e.shiftKey,e.ctrlKey||e.metaKey)};resizeHeader(th,c,()=>sh.widths[c]||120);tr.append(th)}head.append(tr);table.append(head);
 const body=el('tbody'),covered=new Set(),starts=new Map(),filter=filters.get(sh.name);for(const m of sh.merges){starts.set(m[0]+','+m[1],m);for(let r=m[0];r<=m[2];r++)for(let c=m[1];c<=m[3];c++)if(r!==m[0]||c!==m[1])covered.add(r+','+c)}
 table.append(body);
 const large=sh.cells.length*sh.cells[0].length>20000,visible=Array.from({length:sh.cells.length},(_,r)=>r).filter(r=>!large||!r||!filter||String(ev(r,filter.column)).toLowerCase().includes(filter.value));
 const positions={},offsets=[0],rowHeight=r=>sh.heights[r]||30;
 for(const r of visible){positions[r]=offsets.at(-1);offsets.push(offsets.at(-1)+rowHeight(r))}
 let resizingRow=false;
 function sizeCell(td,resizedRow=-1,height){
  let total=0,fixed=large;
  const start=Number(td.dataset.r);
  for(let r=start;r<start+td.rowSpan;r++){
   total+=r===resizedRow?height:rowHeight(r);
   if(r===resizedRow||sh.heights[r]!==undefined)fixed=true;
  }
  const content=td.firstElementChild,limit=Math.max(8,total-10)+'px';
  content.style.maxHeight=fixed?limit:'';
  if(large)content.style.height=limit;
 }
 function addRowResize(header,tr,row){
  const grip=el('span',undefined,{class:'dm-grid-row-resize',title:'برای تغییر ارتفاع سطر بکشید'});
  header.append(grip);
  grip.onclick=e=>e.stopPropagation();
  grip.onpointerdown=e=>{
   if(e.button!==0||resizingRow||editing)return;
   e.preventDefault();e.stopPropagation();grip.setPointerCapture(e.pointerId);
   resizingRow=true;
   const initial=Math.round(tr.getBoundingClientRect().height),start=e.clientY;
   const affected=Array.from(cellsOnScreen.values()).filter(td=>{
    const first=Number(td.dataset.r);return first<=row&&row<first+td.rowSpan;
   });
   const getHeight=ev=>Math.max(20,Math.min(300,Math.round(initial+ev.clientY-start)));
   const preview=height=>{
    tr.style.height=(height??rowHeight(row))+'px';
    for(const td of affected)sizeCell(td,height===undefined?-1:row,height);
   };
   const stop=()=>{
    grip.onpointermove=grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=null;
    resizingRow=false;
   };
   const cancel=()=>{stop();preview();if(large)drawWindow()};
   grip.onpointermove=ev=>preview(getHeight(ev));
   grip.onpointercancel=grip.onlostpointercapture=cancel;
   grip.onpointerup=ev=>{
    const height=getHeight(ev);
    if(s()!==sh||ev.clientY===start||height===initial){cancel();return}
    stop();
    try{change(()=>sh.heights[row]=height)}catch(error){preview();message(error.message)}
   };
  };
 }
 const createRow=r=>{const tr=el('tr',undefined,{'data-row':r}),num=el('th',String(r+1),{class:'dm-grid-row-header','data-axis':'row','data-index':r});num.onclick=e=>{if(e.detail===0)selectAxis('row',r,e.shiftKey,e.ctrlKey||e.metaKey)};addRowResize(num,tr,r);tr.style.height=rowHeight(r)+'px';if(!large&&r&&filter&&!String(ev(r,filter.column)).toLowerCase().includes(filter.value))tr.hidden=true;tr.append(num);
  for(let c=0;c<sh.cells[0].length;c++){const k=r+','+c;if(covered.has(k))continue;const td=el('td',undefined,{'data-r':r,'data-c':c,role:'gridcell'}),m=starts.get(k);if(m){td.rowSpan=m[2]-r+1;td.colSpan=m[3]-c+1}cellStyle(td,sh.styles[k]);
   const content=el('div',undefined,{class:'dm-grid-cell-content'});content.textContent=display(ev(r,c),sh.styles[k]);showFigures(content,sh.figures[k]);td.append(content);sizeCell(td);cellsOnScreen.set(k,td);tr.append(td)}
  body.append(tr);
 };
 let prior='',renderedWindow=null;
 function drawWindow(force=false,top=viewport.scrollTop){
  if(s()!==sh||editing||resizingRow)return;
  const y=Math.max(0,Math.min(top,offsets.at(-1))),view=Math.max(200,viewport.clientHeight||500),find=y=>{let lo=0,hi=visible.length;while(lo<hi){const m=(lo+hi)>>1;if(offsets[m+1]<=y)lo=m+1;else hi=m}return Math.min(visible.length-1,lo)};
  const first=find(y),last=find(y+view);
  // An overlapping viewport can keep the current rows and let the browser scroll them.
  if(large&&!force&&renderedWindow&&
   (renderedWindow.lo===0||first>=renderedWindow.lo+3)&&
   (renderedWindow.hi===visible.length||last+4<renderedWindow.hi))return;
  let lo=large?Math.max(0,first-7):0,hi=large?Math.min(visible.length,last+10):visible.length;
  // Keep every merge intact, and all frozen rows above the viewport.
  let frozen=large&&sh.freeze?Math.min(sh.freezeRows,visible.length):0;
  const index=new Map(visible.map((r,i)=>[r,i]));
  let changed=true;while(changed){changed=false;for(const m of sh.merges){const a=index.get(m[0]),b=index.get(m[2]);if(a===undefined||b===undefined)continue;if(a<frozen&&b>=frozen){frozen=b+1;changed=true}if(a<hi&&b>=lo){const nextLo=Math.min(lo,a),nextHi=Math.max(hi,b+1);if(nextLo!==lo||nextHi!==hi){lo=nextLo;hi=nextHi;changed=true}}}}
  if(frozen>=lo){lo=0;hi=Math.max(hi,frozen);frozen=0}
  const stamp=lo+':'+hi+':'+frozen;if(!force&&prior===stamp)return;prior=stamp;renderedWindow={lo,hi};
  body.replaceChildren();cellsOnScreen=new Map();painted=new Set();
  const spacer=(a,b)=>{if(a>=b)return;const tr=el('tr',undefined,{'aria-hidden':'true',class:'dm-virtual-spacer'}),td=el('td',undefined,{colspan:sh.cells[0].length+1});td.style.height=(offsets[b]-offsets[a])+'px';tr.append(td);body.append(tr)};
  for(let i=0;i<frozen;i++)createRow(visible[i]);spacer(frozen,lo);
  for(let i=lo;i<hi;i++)createRow(visible[i]);spacer(hi,visible.length);
  setFrozenCells(sh,head,body);if(large)viewport.scrollTop=top;paint();
 }
 virtual=large?{positions,draw:drawWindow}:null;
 table.classList.toggle('dm-virtual-table',large);drawWindow(true,previousTop);
 if(!large)viewport.scrollTop=previousTop;
 viewport.scrollLeft=directionChanged?0:previousLeft;
 if(directionChanged)requestAnimationFrame(()=>{if(s()===sh&&viewport.dir===direction)viewport.scrollLeft=0});

 drawTabs();drawSummary();
 const previously=new Set([...sheetChoices.selectedOptions].map(o=>o.value));sheetChoices.replaceChildren(...w.sheets.map(x=>{const o=el('option',x.name,{value:x.name});o.selected=previously.has(x.name)||!previously.size&&x===sh;return o}));paint()}
 viewport.addEventListener('scroll',()=>{if(!virtual||scrollFrame||editing)return;scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;virtual?.draw()})});
 function activateSheet(i){if(w.active===i)return;const old=w.active;try{w.active=i;save();extraRanges=[];selectionAxis=null;active=anchor=[0,0];viewport.scrollTop=0;viewport.scrollLeft=0;render()}catch(e){w.active=old;throw e}}
 function uniqueSheetName(base='شیت'){let n=1,candidate;do{candidate=base+' '+n++}while(w.sheets.some(x=>x.name.toLowerCase()===candidate.toLowerCase()));return candidate}
 function addSheet(){change(()=>{if(w.sheets.length>=30)throw Error('حداکثر ۳۰ شیت');w.sheets.push(g.sheet(uniqueSheetName()));w.active=w.sheets.length-1})}
 function hideSheetMenu(){sheetMenu.hidden=true;sheetMenu.replaceChildren()}
 function drawTabs(){
  hideSheetMenu();tabs.replaceChildren(...w.sheets.map((x,i)=>{
   const b=btn(x.name,()=>activateSheet(i));b.setAttribute('role','tab');b.setAttribute('aria-selected',String(i===w.active));b.classList.toggle('active',i===w.active);
   b.ondblclick=e=>{e.preventDefault();e.stopPropagation();const tab=tabs.querySelectorAll('[role=tab]')[i];if(!tab)return;const old=w.sheets[i].name,field=el('input',undefined,{'aria-label':'نام شیت',maxlength:'31'}),rect=tab.getBoundingClientRect();field.value=old;tab.style.width=rect.width+'px';tab.style.height=rect.height+'px';tab.classList.add('dm-tab-renaming');tab.replaceChildren(field);field.focus();field.select();let done=false;const finish=commit=>{if(done)return;done=true;const n=field.value.trim();if(commit&&n&&n!==old){try{renameSheet(i,n)}catch(error){message(error.message);drawTabs()}}else drawTabs()};field.onclick=e=>e.stopPropagation();field.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();finish(true)}if(e.key==='Escape'){e.preventDefault();finish(false)}};field.onblur=()=>finish(true)};
   b.oncontextmenu=e=>{e.preventDefault();openSheetMenu(i,e.clientX,e.clientY)};
   b.onkeydown=e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'){e.preventDefault();const r=b.getBoundingClientRect();openSheetMenu(i,r.left,r.top)}};
   return b;
  }),btn('+ شیت',addSheet));
 }
 function renameSheet(index,n){const sh=w.sheets[index],old=sh.name;if(!n||n.length>31||/[\\/:*?\[\]]/.test(n)||w.sheets.some((q,i)=>i!==index&&q.name.toLowerCase()===n.toLowerCase()))throw Error('نام شیت نامعتبر یا تکراری');change(()=>{sh.name=n;w.mapping[n]=w.mapping[old];delete w.mapping[old]})}
 function openSheetMenu(index,x,y){
  hideSheetMenu();const sh=w.sheets[index],name=sh.name;
  const rename=()=>{activateSheet(index);tabs.querySelectorAll('[role=tab]')[index]?.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true}))};
  const duplicate=()=>change(()=>{if(w.sheets.length>=30)throw Error('حداکثر ۳۰ شیت');const copy=clone(sh);copy.name=uniqueSheetName('کپی');w.sheets.splice(index+1,0,copy);if(w.mapping[name])w.mapping[copy.name]=clone(w.mapping[name]);w.active=index+1});
  const remove=()=>{if(w.sheets.length<=1)throw Error('حداقل یک شیت لازم است');if(confirm('شیت '+name+' حذف شود؟'))change(()=>{w.sheets.splice(index,1);delete w.mapping[name];w.active=Math.min(w.active>index?w.active-1:w.active,w.sheets.length-1)})};
  const move=to=>change(()=>{const activeSheet=w.sheets[w.active];w.sheets.splice(index,1);w.sheets.splice(to,0,sh);w.active=w.sheets.indexOf(activeSheet)});
  for(const [label,fn] of [['تغییر نام',rename],['تکثیر شیت',duplicate],['حذف شیت',remove],['انتقال به ابتدا',()=>move(0)],['انتقال به انتها',()=>move(w.sheets.length-1)]])sheetMenu.append(btn(label,()=>{hideSheetMenu();return fn()}));
  sheetMenu.hidden=false;sheetMenu.style.left=Math.max(8,Math.min(x,innerWidth-sheetMenu.offsetWidth-8))+'px';sheetMenu.style.top=Math.max(8,Math.min(y,innerHeight-sheetMenu.offsetHeight-8))+'px';sheetMenu.firstElementChild?.focus();
 }
 document.addEventListener('pointerdown',e=>{if(!sheetMenu.hidden&&!sheetMenu.contains(e.target))hideSheetMenu()});
 sheetMenu.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hideSheetMenu();tabs.querySelector('[aria-selected="true"]')?.focus()}});
 function openSummary(result,title='وزن کل به تفکیک'){
  const p=el('dialog',undefined,{class:'dm-grid-export dm-weight-dialog'}),bar=el('header',undefined,{class:'dm-grid-actions dm-preview-header'});bar.append(el('h3',title),btn('بازگشت',()=>p.close()));p.append(bar);
  if(result.pending||!result.rows.length){p.append(el('p','خلاصه معتبر از جدول تشخیص داده نشد. عنوان ستون‌ها و جمع‌های خود جدول را بررسی کنید.'));for(const e of (result.errors||[]).slice(0,8))p.append(el('p',(e.sheet||'')+' '+(e.row||'')+' — '+e.error))}
  else{const body=el('div',undefined,{class:'dm-preview-body'}),total=Number.isFinite(result.totalKg)?result.totalKg:result.rows.reduce((a,x)=>a+x.kg,0),hero=el('div',undefined,{class:'dm-summary-hero'});hero.append(el('small','وزن کل میلگرد (کیلوگرم)'),el('strong',total.toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:2})));body.append(hero);const table=el('table');const displayRows=reports.sumRows(result.rows);displayRows.at(-1)[3]=total;for(const [i,row] of displayRows.entries()){const tr=el('tr');for(const [c,v] of row.entries())tr.append(el(i===0?'th':'td',typeof v==='number'&&c>0?v.toLocaleString('en-US',{minimumFractionDigits:c===3&&i<displayRows.length-1?2:0,maximumFractionDigits:2}):String(v??'')));table.append(tr)}body.append(table,el('small',result.declared?'جمع اعلام‌شده در جدول: '+total.toLocaleString('en-US',{maximumFractionDigits:2})+' kg؛ جمع حسابی وزن‌های تفکیکی: '+result.rows.reduce((a,x)=>a+x.kg,0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' kg.':'مقادیر تا دو رقم اعشار نمایش داده می‌شوند؛ جمع کل از مقادیر دقیق محاسبه می‌شود.'));p.append(body)}
  document.body.append(p);p.addEventListener('close',()=>p.remove(),{once:true});p.showModal();
 }
 function drawSummary(){summaryBox.replaceChildren(btn('وزن کل به تفکیک',()=>{
  if(w.sheets.length===1){openSummary(reports.summarize(w));return}
  const p=el('dialog',undefined,{class:'dm-grid-export dm-grid-question dm-summary-select'}),list=el('div',undefined,{class:'dm-summary-sheet-list'}),actions=el('div',undefined,{class:'dm-grid-actions'}),note=el('p','',{role:'status'}),items=w.sheets.map(sh=>{const label=el('label'),box=el('input',undefined,{type:'checkbox',value:sh.name});box.checked=true;label.append(box,el('span',sh.name));list.append(label);return box});
  actions.append(btn('نمایش خلاصه',()=>{const names=items.filter(x=>x.checked).map(x=>x.value);if(!names.length){note.textContent='حداقل یک شیت را انتخاب کنید.';return}const result=reports.summarize(w,names);p.close();openSummary(result,'خلاصه وزن | '+names.join('، '))}),btn('بازگشت',()=>p.close()));
  p.append(el('h3','انتخاب شیت‌های خلاصه وزن'),list,note,actions);document.body.append(p);p.addEventListener('close',()=>p.remove(),{once:true});p.showModal();
 }))}
 function setFrozenCells(sh,head,body){if(!sh.freeze)return;const corner=head.rows[0].cells[0],headerHeight=corner.offsetHeight||28;const edge=sh.rtl?'right':'left';let left=44;const xs=[];for(let c=0;c<sh.freezeCols;c++){xs.push(left);left+=sh.widths[c]||120;}for(let c=0;c<xs.length;c++)Object.assign(head.rows[0].cells[c+1].style,{[edge]:xs[c]+'px',zIndex:'5'});Object.assign(corner.style,{[edge]:'0',zIndex:'6'});let y=headerHeight;const ys=[];for(let r=0;r<sh.freezeRows;r++){ys.push(y);y+=sh.heights[r]||30;}for(const tr of body.rows){const row=Number(tr.dataset.row);if(!Number.isFinite(row))continue;if(row<ys.length)Object.assign(tr.cells[0].style,{top:ys[row]+'px',zIndex:'4'});for(const td of tr.cells){if(td.tagName!=='TD')continue;const col=+td.dataset.c,top=ys[row],x=xs[col];if(top===undefined&&x===undefined)continue;td.style.position='sticky';if(top!==undefined)td.style.top=top+'px';if(x!==undefined)td.style[edge]=x+'px';td.style.zIndex=top!==undefined&&x!==undefined?'3':'1';}}}
 function edit(r,c,initial){if(editing)return;selectionAxis=null;const td=table.querySelector('[data-r="'+r+'"][data-c="'+c+'"]');if(!td)return;editing=true;td.classList.add('dm-editing');const x=el('textarea',undefined,{'aria-label':'ویرایش سلول'});x.value=initial??s().cells[r][c];x.dir=td.dir||'auto';td.classList.add('active','selected');const oldContent=td.querySelector('.dm-grid-cell-content');if(oldContent)oldContent.style.visibility='hidden';td.append(x);x.focus({preventScroll:true});x.setSelectionRange(x.value.length,x.value.length);let done=false;function finish(commit){if(done)return;done=true;editing=false;if(commit){try{change(()=>s().cells[r][c]=x.value)}catch(e){message(e.message);render()}}else render();viewport.focus()}x.onblur=()=>finish(true);x.onkeydown=e=>{e.stopPropagation();if(e.isComposing)return;if(e.key==='Escape'){e.preventDefault();finish(false)}else if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();finish(true);focus(r+1,c)}else if(e.key==='Tab'){e.preventDefault();finish(true);focus(r,c+(e.shiftKey?-1:1))}}}
 fx.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();try{change(()=>s().cells[active[0]][active[1]]=fx.value);viewport.focus()}catch(e){message(e.message)}}};
 const tdOf=e=>e.target.closest('td[data-r]');
 table.onpointerdown=e=>{if(editing||e.button!==0)return;const header=e.target.closest('th[data-axis]');if(header){if(e.target.closest('.dm-grid-resize,.dm-grid-row-resize'))return;e.preventDefault();selectAxis(header.dataset.axis,Number(header.dataset.index),e.shiftKey,e.ctrlKey||e.metaKey);drag=!(e.ctrlKey||e.metaKey);dragPoint=null;return}const td=tdOf(e);if(!td)return;e.preventDefault();selectionAxis=null;drag=true;dragPoint=null;viewport.focus({preventScroll:true});const r=+td.dataset.r,c=+td.dataset.c;if(e.ctrlKey||e.metaKey){const previous=ranges(),hit=previous.findIndex(a=>a[0]===r&&a[1]===c&&a[2]===r&&a[3]===c);if(hit>=0&&previous.length>1){previous.splice(hit,1);const next=previous.shift();anchor=next.slice(0,2);active=next.slice(2);extraRanges=previous;paint();drag=false}else{extraRanges=[primaryBounds(),...extraRanges].slice(0,99);anchor=active=[r,c];paint()}}else focus(r,c,e.shiftKey)};
 function selectDragCell(td){if(!td||!table.contains(td))return;const r=Number(td.dataset.r),c=Number(td.dataset.c);if(selectionAxis){extendAxis(selectionAxis==='row'?r:c);return}if(r===active[0]&&c===active[1])return;active=[r,c];paint()}
 table.onpointerover=e=>{if(!drag||!(e.buttons&1))return;const header=e.target.closest('th[data-axis]');if(header&&header.dataset.axis===selectionAxis){extendAxis(Number(header.dataset.index));return}const td=tdOf(e);if(td)selectDragCell(td)};
 function stopDrag(){drag=false;dragPoint=null;if(dragFrame)cancelAnimationFrame(dragFrame);dragFrame=0}
 function dragScroll(){
  dragFrame=0;if(!drag||!dragPoint||!d.open||!d.matches(':modal')||editing)return;
  const rect=viewport.getBoundingClientRect(),{x,y}=dragPoint,edge=24,velocity=(p,min,max)=>p<min+edge?-Math.min(55,Math.max(3,(min+edge-p)*.35)):p>max-edge?Math.min(55,Math.max(3,(p-max+edge)*.35)):0;
  const dx=selectionAxis==='row'?0:velocity(x,rect.left,rect.left+viewport.clientWidth),dy=selectionAxis==='col'?0:velocity(y,rect.top,rect.top+viewport.clientHeight);
  if(!dx&&!dy)return;
  const oldX=viewport.scrollLeft,oldY=viewport.scrollTop;viewport.scrollLeft+=dx;viewport.scrollTop+=dy;
  if(oldY!==viewport.scrollTop)virtual?.draw(false,viewport.scrollTop);
  // A frozen column/row header can cover the clamped pointer. Hit-test just
  // inside the data area, not the header or the scrollbar.
  const left=rect.left+viewport.clientLeft,right=left+viewport.clientWidth,top=rect.top+viewport.clientTop,bottom=top+viewport.clientHeight;
  let px=Math.max(left+2,Math.min(right-2,x)),py=Math.max(top+2,Math.min(bottom-2,y));
  for(let i=0;i<3;i++){
   const hit=document.elementFromPoint(px,py),cell=hit?.closest('td[data-r]');
   if(cell&&table.contains(cell)){selectDragCell(cell);break}
   const th=hit?.closest('th');if(!th||!table.contains(th))break;if(selectionAxis&&th.dataset.axis===selectionAxis){extendAxis(Number(th.dataset.index));break}
   const b=th.getBoundingClientRect();
   if(th.closest('thead'))py=Math.min(bottom-2,b.bottom+2);
   else if(th.dataset.axis==='row')px=s().rtl?Math.max(left+2,b.left-2):Math.min(right-2,b.right+2);
   else break;
  }
  if(oldX!==viewport.scrollLeft||oldY!==viewport.scrollTop)dragFrame=requestAnimationFrame(dragScroll);
 }
 window.addEventListener('pointermove',e=>{if(!drag)return;if(!(e.buttons&1)){stopDrag();return}dragPoint={x:e.clientX,y:e.clientY};if(!dragFrame)dragFrame=requestAnimationFrame(dragScroll)});
 window.addEventListener('pointerup',stopDrag);window.addEventListener('pointercancel',stopDrag);window.addEventListener('blur',stopDrag);d.addEventListener('close',stopDrag);table.ondblclick=e=>{const td=tdOf(e);if(td)edit(+td.dataset.r,+td.dataset.c)};
 function selection(values=false){const [r,c,r1,c1]=bounds(),ev=g.evaluate(s());return s().cells.slice(r,r1+1).map((row,i)=>row.slice(c,c1+1).map((v,j)=>values?String(ev(r+i,c+j)):v))}
 function clear(){change(()=>eachSelected((i,j,k)=>{s().cells[i][j]='';delete s().figures[k]}))}
 function copied(values=false){const txt=g.tsv(selection(values));clipboardOrigin=values?null:{txt,values:selection(true),at:bounds().slice(0,2)};return txt}
 function paste(t,valuesOnly=false,html='',xml=''){
  if(extraRanges.length)throw Error('برای چسباندن، یک محدوده پیوسته انتخاب کنید.');const [r,c]=active,internal=clipboardOrigin?.txt===t&&!xml&&!html;
  const spreadsheet=readExcel?.(xml,g,r,c,valuesOnly);
  const clip=spreadsheet||g.clipboardTable(t,valuesOnly?'':html);
  const raw=valuesOnly&&internal?clipboardOrigin.values:clip.cells;
  if(s().cells.slice(r,r+raw.length).some((row,i)=>row.slice(c,c+raw[i].length).some((v,j)=>v!==''||s().figures[(r+i)+','+(c+j)]))&&!confirm('مقدارهای موجود در محدوده جایگزین شوند؟'))return;
  if(internal&&!valuesOnly){const [rr,cc]=clipboardOrigin.at;for(const row of raw)for(let j=0;j<row.length;j++)row[j]=g.shiftFormula(row[j],r-rr,c-cc)}
  change(()=>{
   const target=g.paste(s(),r,c,raw);
   raw.forEach((row,i)=>row.forEach((value,j)=>{
    const k=(r+i)+','+(c+j);
    delete target.figures[k];
    if(valuesOnly){
     const source=spreadsheet?.styles[i+','+j];
     if(source?.numeric)target.styles[k]={...target.styles[k],numeric:true};
     if(source?.format==='text'||value.startsWith('='))target.styles[k]={...target.styles[k],format:'text'};
    }
   }));
   if(!valuesOnly){
    target.merges.push(...clip.merges.map(m=>[m[0]+r,m[1]+c,m[2]+r,m[3]+c]));
    for(const [key,st] of Object.entries(clip.styles)){const [y,x]=key.split(',').map(Number),k=(y+r)+','+(x+c);target.styles[k]=spreadsheet?st:{...target.styles[k],...st};}
    for(const [key,value] of Object.entries(clip.widths||{}))target.widths[c+Number(key)]=value;
    for(const [key,value] of Object.entries(clip.heights||{}))target.heights[r+Number(key)]=value;
   }
   w.sheets[w.active]=target;
  });
  if(clip.cachedFormulas)message('مقدار نهایی '+clip.cachedFormulas+' فرمولِ خارج از محدوده یا پشتیبانی‌نشده چسبانده شد.');
 }
 viewport.addEventListener('paste',e=>{
  if(editing)return;
  e.preventDefault();
  const t=e.clipboardData.getData('text/plain'),html=e.clipboardData.getData('text/html');
  if(e.isTrusted&&window.api?.gridClipboard){
   pasteClipboard(false,{text:t,html}).catch(error=>message(error.message));
   return;
  }
  try{paste(t,false,html)}catch(error){message(error.message)}
 });
 viewport.addEventListener('copy',e=>{if(editing)return;e.preventDefault();e.clipboardData.setData('text/plain',copied())});
 viewport.addEventListener('cut',e=>{if(editing)return;e.preventDefault();e.clipboardData.setData('text/plain',g.tsv(selection()));clear()});
 viewport.onkeydown=e=>{if(editing)return;try{const [r,c]=active;if(e.ctrlKey||e.metaKey)return;const moves={ArrowDown:[1,0],ArrowUp:[-1,0],ArrowLeft:[0,s().rtl?1:-1],ArrowRight:[0,s().rtl?-1:1],Tab:[0,e.shiftKey?-1:1],Enter:[1,0]};if(moves[e.key]){e.preventDefault();focus(r+moves[e.key][0],c+moves[e.key][1],e.shiftKey&&e.key!=='Tab')}else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();clear()}else if(e.key==='F2'){e.preventDefault();edit(r,c)}else if(e.key.length===1&&!e.altKey){e.preventDefault();edit(r,c,e.key)}}catch(x){message(x.message)}};
 function styleRange(p){change(()=>eachSelected((i,j,k)=>{s().styles[k]={...s().styles[k],...p}}))}
 const toggle=k=>styleRange({[k]:!s().styles[active.join(',')]?.[k]});
 const pasteClipboard=async(valuesOnly,fallback)=>{
  const destination=cadDestination();
  let value;
  try{value=await window.api.gridClipboard({formats:true})}catch(error){if(!fallback)throw error;value=fallback;}
  if(!destination.current())throw Error('مقصد چسباندن تغییر کرده است.');
  paste(value.text||fallback?.text||'',valuesOnly,value.html||fallback?.html||'',value.xml);
 };
 tools.append(btn('کپی',async()=>window.api.gridClipboard({write:copied()})),btn('برش',async()=>{await window.api.gridClipboard({write:copied()});clear()}),btn('چسباندن',()=>pasteClipboard(false)),btn('چسباندن مقادیر',()=>pasteClipboard(true)),btn('کپی مقادیر',async()=>window.api.gridClipboard({write:copied(true)})),btn('واگرد',()=>undo(hist,redo)),btn('بازانجام',()=>undo(redo,hist)),btn('پاک کردن',clear));
 function fillCells(vertical){const [r0,c0,r1,c1]=bounds();if(s().merges.some(m=>m[0]<=r1&&m[2]>=r0&&m[1]<=c1&&m[3]>=c0))throw Error('ابتدا ادغام محدوده را باز کنید');const overwrites=Object.keys(s().figures).some(k=>{const [r,c]=k.split(',').map(Number);return r>=r0&&r<=r1&&c>=c0&&c<=c1&&(vertical?r!==r0:c!==c0)});if(overwrites&&!confirm('پر کردن محدوده، شکل‌های CAD مقصد را جایگزین می‌کند. ادامه می‌دهید؟'))return;change(()=>{for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const rr=vertical?r0:r,cc=vertical?c:c0;if(rr===r&&cc===c)continue;s().cells[r][c]=g.shiftFormula(s().cells[rr][cc],r-rr,c-cc);const source=rr+','+cc,target=r+','+c;if(s().styles[source])s().styles[target]={...s().styles[source]};else delete s().styles[target];delete s().figures[target]}})}
 tools.append(btn('پرکردن پایین',()=>fillCells(true)),btn('پرکردن راست',()=>fillCells(false)),btn('جایگزینی متن',async()=>{
  const from=await ask('متن فعلی');if(!from)return;const to=await ask('متن جایگزین');if(to===null)return;const [r0,c0,r1,c1]=bounds();change(()=>{for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++)if(!s().cells[r][c].startsWith('=')||s().styles[r+','+c]?.format==='text')s().cells[r][c]=s().cells[r][c].split(from).join(to);});
 }));
 function sortRows(){
  const sh=s(),c=active[1],[r0,,r1]=bounds(),from=r0===r1?1:r0,last=r0===r1?sh.cells.findLastIndex((row,r)=>row.some((v,c)=>v!==''||sh.figures[r+','+c])):r1;
  if(last<=from)return;
  if(sh.merges.length||sh.cells.some(row=>row.some(v=>v.startsWith('='))))throw Error('برای حفظ ارجاع‌ها و ادغام‌ها، مرتب‌سازی این شیت در دسترس نیست.');
  const ev=g.evaluate(sh),indices=Array.from({length:last-from+1},(_,i)=>i+from);
  indices.sort((a,b)=>{const x=ev(a,c),y=ev(b,c);if(x===''||y==='')return (x==='')-(y==='');return typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y),'fa',{numeric:true})});
  if(!confirm('سطرهای محدوده بر اساس ستون '+g.col(c)+' مرتب شوند؟'))return;
  change(()=>{const copy=clone(sh);indices.forEach((sourceIndex,i)=>{const r=i+from;sh.cells[r]=copy.cells[sourceIndex];delete sh.heights[r];if(copy.heights[sourceIndex])sh.heights[r]=copy.heights[sourceIndex];for(let c=0;c<sh.cells[r].length;c++){const a=r+','+c,b=sourceIndex+','+c;delete sh.styles[a];delete sh.figures[a];if(copy.styles[b])sh.styles[a]=copy.styles[b];if(copy.figures[b])sh.figures[a]=copy.figures[b];}})});
 }
 tools.append(btn('مرتب‌سازی صعودی',sortRows),btn('فیلتر ستون',async()=>{
  if(s().merges.some(m=>m[2]>m[0]))throw Error('فیلتر سطرهای دارای ادغام عمودی پشتیبانی نمی‌شود.');
  const value=await ask('فیلتر ستون '+g.col(active[1])+' (خالی = پاک کردن)');if(value===null)return;
  if(value)filters.set(s().name,{column:active[1],value:value.toLowerCase()});else filters.delete(s().name);render();
 }));
 format.append(btn('ضخیم',()=>toggle('bold')),btn('مورب',()=>toggle('italic')),btn('زیرخط',()=>toggle('underline')),btn('کادر',()=>toggle('border')),btn('شکستن متن',()=>toggle('wrap')));
 const borderPreset=select(format,'کادر',[['','انتخاب'],['all','کامل'],['outside','بیرونی'],['inside','داخلی'],['top','بالا'],['right','راست'],['bottom','پایین'],['left','چپ'],['clear','حذف کادر']]);
 borderPreset.onchange=()=>{const preset=borderPreset.value;borderPreset.value='';if(!preset)return;change(()=>{const [r0,c0,r1,c1]=bounds();for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++){const k=r+','+c,outer={top:r===r0,right:c===c1,bottom:r===r1,left:c===c0};const borders=Object.keys(outer).filter(side=>preset==='all'||preset===side||preset==='outside'&&outer[side]||preset==='inside'&&!outer[side]);s().styles[k]={...s().styles[k],borders};}})};
 format.append(btn('جداکننده هزارگان',()=>toggle('thousands')),btn('جهت متن RTL',()=>styleRange({direction:'rtl'})),btn('جهت متن LTR',()=>styleRange({direction:'ltr'})));
 for(const [v,t] of [['left','چپ‌چین'],['center','وسط‌چین'],['right','راست‌چین']])format.append(btn(t,()=>styleRange({align:v})));
 const color=input(format,'رنگ متن','#1d1c1a','color'),fill=input(format,'زمینه','#eef0ff','color');color.onchange=()=>styleRange({color:color.value});fill.onchange=()=>styleRange({fill:fill.value});
 const family=select(format,'فونت',['Tahoma','Vazirmatn','Noto Naskh Arabic','Noto Sans Arabic','Inter','Arial','Calibri','Segoe UI'].map(x=>[x,x]));family.onchange=()=>styleRange({font:family.value});
 let fontCatalog=null;
 function applyFontCatalog(c){if(!c||!Array.isArray(c.fonts))return;fontCatalog=c;const selected=s().styles[active.join(',')]?.font||c.defaultFont;family.replaceChildren(...c.fonts.map(f=>el('option',f.family,{value:f.family})));family.value=selected;if(!family.value)family.value=c.defaultFont;}
 if(window.api?.fontCatalog)window.api.fontCatalog().then(applyFontCatalog).catch(()=>{});
 window.addEventListener('dm-font-catalog-change',e=>applyFontCatalog(e.detail));
 const decimals=input(format,'اعشار','2','number');decimals.min=0;decimals.max=8;decimals.onchange=()=>styleRange({decimals:Number(decimals.value)});
 const font=input(format,'اندازه','13','number');font.min=8;font.max=28;font.onchange=()=>styleRange({size:Number(font.value)});
 const nf=select(format,'فرمت',[['general','عمومی'],['text','متن'],['number','عدد'],['percent','درصد']]);nf.onchange=()=>styleRange({format:nf.value});
 const va=select(format,'تراز عمودی',[['middle','وسط'],['top','بالا'],['bottom','پایین']]);va.onchange=()=>styleRange({vertical:va.value});
 async function toggleMerge(){
  const sheet=s(),range=bounds(),plan=g.mergePlan(sheet,range);
  if(plan.mode==='none')return;
  if(plan.discardCount&&!(await askFields('در ادغام سلول‌ها فقط اطلاعات سلول اول حفظ می‌شوند. آیا ادامه می‌دهید؟',[])))return;
  if(s()!==sheet||!d.open)return;
  change(()=>{w.sheets[w.active]=g.toggleMerge(sheet,range,{discard:plan.discardCount>0})});
  anchor=[plan.range[0],plan.range[1]];active=[plan.range[2],plan.range[3]];
  if(plan.mode==='merge')active=anchor.slice();
  extraRanges=[];selectionAxis=null;paint();
 }
 const sheetDirection=btn('جهت شیت RTL/LTR',()=>change(()=>{const sh=g.compactImportedSheet(s());sh.rtl=!sh.rtl;w.sheets[w.active]=sh}));
 layout.append(sheetDirection,btn('جهت متن RTL',()=>styleRange({direction:'rtl'})),btn('جهت متن LTR',()=>styleRange({direction:'ltr'})),btn('ثابت کردن سربرگ',()=>change(()=>s().freeze=!s().freeze)),btn('+ سطر',()=>change(()=>{if(s().cells.length>=g.R)throw Error('سطر زیاد');s().cells.push(Array(s().cells[0].length).fill(''))})),btn('+ ستون',()=>change(()=>{if(s().cells[0].length>=g.C)throw Error('ستون زیاد');s().cells.forEach(r=>r.push(''))})),btn('عرض ستون',async()=>{const col=active[1],sheet=s(),v=Number(await ask('عرض (۴۰ تا ۶۰۰ پیکسل)',sheet.widths[col]||120));if(v>=40&&v<=600&&s()===sheet)change(()=>s().widths[col]=v)}),btn('ارتفاع سطر',async()=>{const row=active[0],sheet=s(),v=Number(await ask('ارتفاع (۲۰ تا ۳۰۰ پیکسل)',sheet.heights[row]||30));if(v>=20&&v<=300&&s()===sheet)change(()=>s().heights[row]=v)}),btn('ادغام',toggleMerge),btn('جستجو',async()=>{const q=await ask('متن جستجو');if(!q)return;for(let r=0;r<s().cells.length;r++)for(let c=0;c<s().cells[r].length;c++)if(s().cells[r][c].includes(q)){focus(r,c);return}message('یافت نشد')}));
 const struct=(axis,remove)=>{const dir=axis==='row'?0:1,selected=selectionAxis===axis?ranges():[bounds()],indices=new Set();for(const range of selected)for(let i=range[dir];i<=range[dir+2];i++)indices.add(i);const sorted=[...indices].sort((a,b)=>b-a);change(()=>{const sh=s();let next=sh;if(remove){if(sorted.length>=(axis==='row'?sh.cells.length:sh.cells[0].length))throw Error('حداقل یک سطر و یک ستون لازم است');for(const i of sorted)next=g.structure(next,axis,i,true)}else{const blocks=[];for(const i of sorted){const last=blocks.at(-1);if(last&&i===last[0]-1){last[0]=i;last[1]++}else blocks.push([i,1])}for(const [start,count] of blocks)next=g.structure(next,axis,start,false,count)}w.sheets[w.active]=next;delete w.mapping[sh.name]});extraRanges=[];selectionAxis=null;anchor=active.slice();paint()};
 function insertMenu(){const range=bounds(),p=el('dialog',undefined,{class:'dm-grid-export dm-grid-question'}),body=el('div',undefined,{class:'dm-grid-actions'});p.append(el('h3','درج محدوده '+g.address(range[0],range[1])+':'+g.address(range[2],range[3])),body);for(const [label,fn] of [['انتقال سلول‌ها به پایین',()=>change(()=>{const sh=s();w.sheets[w.active]=g.insertCells(sh,range,'down');delete w.mapping[sh.name]})],['انتقال سلول‌ها به راست',()=>change(()=>{const sh=s();w.sheets[w.active]=g.insertCells(sh,range,'right');delete w.mapping[sh.name]})],['درج سطر کامل',()=>struct('row',false)],['درج ستون کامل',()=>struct('col',false)]])body.append(btn(label,()=>{fn();p.close()}));body.append(btn('انصراف',()=>p.close()));document.body.append(p);p.addEventListener('close',()=>p.remove(),{once:true});p.showModal()}
 layout.append(btn('درج سلول',insertMenu));layout.append(btn('درج سطر',()=>struct('row',false)),btn('درج ستون',()=>struct('col',false)),btn('حذف سطر',()=>{if(confirm('سطر حذف شود؟'))struct('row',true)}),btn('حذف ستون',()=>{if(confirm('ستون حذف شود؟'))struct('col',true)}),btn('جمع محدوده',()=>{const [r,c,r1,c1]=bounds();if(r===r1&&c===c1)throw Error('محدوده جمع را انتخاب کنید');if(r1+1>=g.R)throw Error('جای درج جمع نیست');if((s().cells[r1+1]?.[c]||s().figures[(r1+1)+','+c])&&!confirm('سلول مقصد جمع دارای اطلاعات است. جایگزین شود؟'))return;change(()=>{w.sheets[w.active]=g.paste(s(),r1+1,c,[["=SUM("+g.address(r,c)+":"+g.address(r1,c1)+")"]])});focus(r1+1,c)}));
 layout.append(btn('ثابت کردن تا سلول فعال',()=>change(()=>{s().freeze=true;[s().freezeRows,s().freezeCols]=active})),btn('لغو ثابت کردن',()=>change(()=>{s().freeze=false;s().freezeRows=s().freezeCols=0})));
 function addRecord(kind,book,sum){if(libraryCorrupt)throw Error('کتابخانه قابل بازخوانی نیست');const currentId=w.recordId||sourceId,id=kind==='exact'&&currentId?currentId:(typeof crypto.randomUUID==='function'?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')),rev=kind==='exact'&&currentId?Math.max(...records.filter(r=>r.id===id).map(r=>r.revision),0)+1:1;const record=lib.snapshot({...book,recordId:id},kind,sum,id,rev,new Date().toISOString());const next=lib.append(records,record),oldLibrary=storage.getItem(libraryKey),oldBook=storage.getItem(key),oldId=w.recordId;try{storage.setItem(libraryKey,JSON.stringify(next));if(kind==='exact'){w.recordId=id;save()}}catch(e){w.recordId=oldId;if(oldLibrary===null)storage.removeItem(libraryKey);else storage.setItem(libraryKey,oldLibrary);if(oldBook===null)storage.removeItem(key);else storage.setItem(key,oldBook);throw e}records=next;if(kind==='exact'){sourceId=id;revision=rev}renderLibrary();message('نسخه '+rev+' در کتابخانه ذخیره شد؛ وضعیت سفارش هنوز متصل نیست.')}
 const rollbackKey=key+':before-restore';
 function replaceBackup(book,next){
  const entries=[key,libraryKey,rollbackKey],old=entries.map(k=>storage.getItem(k));
  try{storage.setItem(rollbackKey,JSON.stringify({before:old[0],beforeLib:old[1]}));storage.setItem(key,JSON.stringify({...book,unfinished}));storage.setItem(libraryKey,JSON.stringify(next));}
  catch(error){for(const k of entries)storage.removeItem(k);old.forEach((v,i)=>{if(v!==null)storage.setItem(entries[i],v)});throw error;}
  w=book;records=next;corrupt=libraryCorrupt=false;hist.length=redo.length=0;active=anchor=[0,0];render();renderLibrary();
 }
 async function restoreBackup(){
  const raw=await window.api.gridReadJson();if(!raw)return;
  if(raw.cad||raw.version!==1||!Array.isArray(raw.records))throw Error('پشتیبان نامعتبر');
  const book=lib.workbook(raw.workbook),next=lib.validateRecords(raw.records);
  if(confirm('پشتیبان جایگزین جدول و کتابخانه فعلی شود؟')){replaceBackup(book,next);message('پشتیبان بازیابی شد.');}
 }
 function rollbackBackup(){
  const prior=JSON.parse(storage.getItem(rollbackKey)||'null');if(!prior)throw Error('نسخهٔ پیش از بازیابی وجود ندارد.');
  const book=prior.before===null?lib.workbook({sheets:[g.sheet()]}):lib.workbook(JSON.parse(prior.before)),old=lib.validateRecords(JSON.parse(prior.beforeLib||'[]'));
  if(confirm('جدول و کتابخانه به وضعیت پیش از بازیابی برگردند؟')){replaceBackup(book,old);message('نسخهٔ قبلی بازیابی شد.');}
 }
 function libraryOverview(){
  // Count each takeoff once, even when it has several stored revisions.
  const latest=new Map();
  for(const record of records){
   const previous=latest.get(record.id);
   if(!previous||record.revision>previous.revision)latest.set(record.id,record)
  }
  const takeoffs=[...latest.values()].sort((a,b)=>b.created.localeCompare(a.created));
  const count=kind=>libraryCorrupt?null:takeoffs.filter(r=>r.kind===kind).length;
  return {takeoffs,metrics:[
   {key:'exact',label:'متره‌های دقیق ثبت‌شده',value:count('exact')},
   {key:'quick',label:'متره‌های سرانگشتی ثبت‌شده',value:count('quick')},
   {key:'versions',label:'نسخه‌های کتابخانه',value:libraryCorrupt?null:records.length}
  ]}
 }
 function renderLibraryMetrics(){
  const format=new Intl.NumberFormat('fa-IR');
  libraryMetrics.replaceChildren(...libraryOverview().metrics.map(({key,label,value})=>{
   const metric=el('div',undefined,{class:'dm-takeoff-metric','data-metric':key});
   const dd=el('dd',value===null?'—':format.format(value));
   metric.append(el('dt',label),dd);
   if(value>0&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const start=performance.now();
    requestAnimationFrame(function step(t){
     if(!dd.isConnected)return;
     const x=Math.max(0,Math.min(1,(t-start)/1550));
     dd.textContent=format.format(x===1?value:Math.round(value*x*(2-x)));
     if(x<1)requestAnimationFrame(step)
    })
   }
   return metric
  }))
 }
 function renderLibrary(){
  const filters=el('div',undefined,{class:'dm-library-filters'}),list=el('div',undefined,{class:'dm-library-results'});
  const q=input(filters,'جستجوی عنوان، پروژه یا مرجع'),kind=select(filters,'نوع متره',[['','همه'],['exact','دقیق'],['quick','سرانگشتی']]);
  const format=new Intl.NumberFormat('fa-IR');
  const overview=el('section',undefined,{class:'dm-stock-summary'});
  libraryPanel.replaceChildren(overview,el('h3','نسخه‌های ذخیره‌شده'),filters,list);renderLibraryMetrics();
  if(unfinished.length){
   const warning=el('section',undefined,{class:'dm-stock-summary'});
   warning.append(el('strong','⚠ ثبت ناقص · '+format.format(unfinished.length)));
   unfinished.forEach((b,i)=>warning.append(btn('ادامه و تکمیل · '+([b.project,b.title,b.location,b.reference].filter(Boolean).join(' / ')||'جدول '+format.format(i+1)),()=>{
    switchBook(clone(b),i);libraryDialog.close();showExact('library')
   })));
   overview.after(warning)
  }
  function draw(){
   const query=q.value.trim().toLowerCase();
   const visible=records.slice().reverse().filter(r=>(!kind.value||kind.value===r.kind)&&[r.workbook.project,r.workbook.title,r.workbook.location,r.workbook.reference].join(' ').toLowerCase().includes(query));
   overview.hidden=!!libraryCorrupt;
   overview.replaceChildren(el('strong','ترکیب نسخه‌های ثبت‌شده · بر اساس فیلتر'));
   for(const [key,label,tone] of [['exact','دقیق','accent'],['quick','سرانگشتی','success']]){
    const n=visible.filter(r=>r.kind===key).length;
    const cell=el('div',label+' · '+format.format(n)),track=el('div'),bar=el('i');
    bar.style.width=(visible.length?100*n/visible.length:0)+'%';bar.style.background='var(--dm-'+tone+')';
    track.append(bar);cell.append(track);overview.append(cell)
   }
   const pending=visible.filter(r=>r.summaryPending).length;
   overview.append(el('small','خلاصه در انتظار تشخیص · '+format.format(pending)+' از '+format.format(visible.length)+' نسخه | ابلاغ در کتابخانه ثبت نمی‌شود'));
   list.replaceChildren();
   if(!visible.length){
    list.append(el('p',libraryCorrupt?'کتابخانه قابل خواندن نیست.':records.length?'نسخه‌ای مطابق جستجو یا نوع انتخاب‌شده یافت نشد.':'هنوز متره‌ای در کتابخانه ثبت نشده است.',{class:'dm-library-empty'}))
   }
   for(const r of visible){
   const p=el('div',undefined,{class:'dm-library-record'}),title=r.workbook.project+' | '+r.workbook.title+' | نسخه '+r.revision;
   const payload=()=>({unified:true,workbook:lib.workbook(r.workbook),orientation:orient.value,paper:size.value,summary:r.summary});
   const loadRecord=copy=>{
    if(r.kind==='quick'){
     const form=r.workbook.quickSnapshot?.formState;
     if(!form||!TYPES.some(t=>t.id===form.typeId)||!Array.isArray(form.items)||!Array.isArray(form.spacers)||!form.params){message('این نسخه قدیمی تمام ورودی‌های قابل بازیابی را ندارد؛ گزارش محفوظ آن را ببینید.');previewExcel(payload(),'library');return}
     if(!confirm('فرم متره سرانگشتی فعلی با نسخه ذخیره‌شده جایگزین شود؟'))return;
     const previous=clone(state),previousCache=clone(cache),oldSeq=seq,stored=localStorage.getItem(LS_KEY);
     const redraw=()=>{for(const k of ['unitArea','totalArea','waste','length','width'])document.getElementById(k).value=state[k];document.querySelectorAll('#countMode [data-count]').forEach(b=>b.classList.toggle('on',b.dataset.count===state.countMode));syncSpacerWasteUI();applyAreaMode();renderTypeGrid();renderParams();renderItems();renderSpacers();renderCouplerFields();recalc()};
     try{clearTimeout(saveTimer);localStorage.setItem(LS_KEY,JSON.stringify({v:3,state:form,cache:previousCache}));if(!loadLocal())throw Error('بازکردن فرم ذخیره‌شده ناموفق بود');redraw();if(Math.abs(compute().totals.total-r.workbook.quickSnapshot.totals.total)>Math.max(.02,Math.abs(r.workbook.quickSnapshot.totals.total)*1e-8))throw Error('نتیجه فرم با نسخه ثبت‌شده مطابقت ندارد');saveLocal()}
     catch(e){clearTimeout(saveTimer);Object.assign(state,previous);for(const k of Object.keys(cache))delete cache[k];Object.assign(cache,previousCache);seq=oldSeq;if(stored===null)localStorage.removeItem(LS_KEY);else localStorage.setItem(LS_KEY,stored);redraw();throw e}
     libraryDialog.close();if(landing.open)landing.close();return;
    }
    switchBook({...clone(r.workbook),recordId:copy?null:r.id});libraryDialog.close();showExact('library');
   };
   const info=el('div',undefined,{class:'dm-library-info'});
   const label=el('bdi',r.workbook.title,{title:r.workbook.title}),meta=el('small',[r.workbook.project,r.kind==='quick'?'سرانگشتی':'دقیق','نسخه '+format.format(r.revision),r.summaryPending?'خلاصه در انتظار تشخیص':''].filter(Boolean).join(' · '));
   meta.title=meta.textContent;info.append(label,meta);
   const actions=el('div',undefined,{class:'dm-library-actions'});
   const more=flyout('عملیات بیشتر','file',r.kind==='exact'?[btn('تکثیر مستقل',()=>loadRecord(true))]:[btn('بازکردن گزارش ذخیره‌شده',()=>previewExcel(payload(),'library'))]);const trigger=more.firstElementChild;trigger.replaceChildren(el('span','⋯'));trigger.setAttribute('aria-label','عملیات بیشتر');trigger.title=r.kind==='exact'?'تکثیر مستقل: بازکردن نسخه به عنوان متره جدید، بدون تغییر نسخه اصلی':'عملیات گزارش';
   const remove=btn('حذف',()=>{if(!confirm('فقط نسخه '+r.revision+' از کتابخانه حذف شود؟ فایل‌های خروجی و جدول فعال حذف نمی‌شوند.'))return;if(libraryCorrupt)throw Error('کتابخانه نیاز به بازیابی دارد');const next=records.filter(x=>x.id!==r.id||x.revision!==r.revision),prior=storage.getItem(libraryKey),priorBook=storage.getItem(key),oldId=w.recordId,oldSource=sourceId;try{storage.setItem(libraryKey,JSON.stringify(next));if(w.recordId===r.id&&!next.some(x=>x.id===r.id)){sourceId=null;w.recordId=null;save()}records=next}catch(e){w.recordId=oldId;sourceId=oldSource;if(prior===null)storage.removeItem(libraryKey);else storage.setItem(libraryKey,prior);if(priorBook===null)storage.removeItem(key);else storage.setItem(key,priorBook);throw e}renderLibraryMetrics();draw();message('نسخه حذف شد.')});remove.classList.add('dm-library-delete');
   actions.append(btn('بازکردن',()=>loadRecord(false)),btn('وزن کل به تفکیک',()=>{const calculated=r.kind==='exact'?reports.summarize(r.workbook):null;openSummary(calculated&&!calculated.pending?calculated:{rows:r.summary,pending:r.summaryPending,totalKg:r.kind==='quick'?r.workbook.quickSnapshot?.totals?.total:undefined},title)}),btn('Excel',()=>previewExcel(payload(),'library')),btn('PDF',async()=>{const result=await window.api.gridExport({type:'pdf',...payload()});message(result.status)}),more,remove);p.append(info,actions);list.append(p);
  }}
  q.oninput=draw;kind.onchange=draw;draw();
 }
 function exportBook(){
  const mode=exportScope.value,sheets=mode==='all'?w.sheets.map(sh=>sh.name):mode==='range'?[s().name]:[...sheetChoices.selectedOptions].map(o=>o.value);
  if(!sheets.length)throw Error('حداقل یک شیت را انتخاب کنید.');
  const [r,c,r1,c1]=bounds(),range=mode==='range'?[g.address(r,c),g.address(r1,c1)]:undefined;
  if(range&&!confirm('در خروجیِ محدوده، مقدار محاسبه‌شدهٔ فرمول‌ها ذخیره می‌شود. ادامه می‌دهید؟'))throw Error('خروجی لغو شد');
  const result=range?{rows:[]}:reports.summarize(w,sheets),summary=result.rows;
  return {unified:true,workbook:lib.workbook(w),orientation:orient.value,paper:size.value,summary,sheets,range};
 }
 function formatExportValue(value,st={}){
 if(typeof value!=='number'||!Number.isFinite(value)||st.format==='text')return String(value??'');
 const places=Math.min(2,Math.max(0,Number.isInteger(st.decimals)?st.decimals:2)),fixed=st.format==='number'||st.format==='percent';
 return (st.format==='percent'?value*100:value).toLocaleString('en-US',{minimumFractionDigits:fixed?places:0,maximumFractionDigits:places,useGrouping:st.format==='percent'?false:st.format==='number'?st.thousands!==false:true})+(st.format==='percent'?'%':'');
}
 async function previewExcel(p=exportBook(),mode='excel'){
 const sheets=await window.api.gridPreviewXlsx(p);const formulaErrorCount=sheets.reduce((n,s)=>n+(s.formulaErrors?.count||0),0);
 const panel=el('dialog',undefined,{class:'dm-grid-export dm-report-preview'}),h=el('div',undefined,{class:'dm-grid-actions dm-preview-header'}),body=el('div',undefined,{class:'dm-preview-body'}),saveButton=btn('ذخیره XLSX',async()=>{saveButton.disabled=true;try{const r=await window.api.gridExport({type:'xlsx',...p});message(r.status==='done'?(r.openError?'ذخیره شد؛ باز شدن فایل ناموفق: '+r.openError:'ذخیره شد'):r.status);if(r.status==='done')panel.close()}finally{saveButton.disabled=false}});const open=input(h,'پس از ساخت فایل خروجی، آن را باز کن','','checkbox');open.checked=auto.checked;open.onchange=async()=>{open.disabled=saveButton.disabled=true;try{auto.checked=open.checked=await window.api.gridOutputSetting(open.checked)}catch(e){open.checked=auto.checked;message(e.message)}finally{open.disabled=saveButton.disabled=false}};h.prepend(el('h3',mode==='library'?'ریز متره — نسخه ثبت‌شده':'پیش‌نمایش Excel — همان قالب PDF و کتابخانه'));const content=el('div'),zoomLabel=el('output','100%',{'aria-live':'polite'});let zoom=100;
 const zoomOut=btn('−',()=>setZoom(zoom-25)),zoomIn=btn('+',()=>setZoom(zoom+25));
 zoomOut.title='کوچک‌نمایی پیش‌نمایش';zoomIn.title='بزرگ‌نمایی پیش‌نمایش';
 zoomOut.setAttribute('aria-label',zoomOut.title);zoomIn.setAttribute('aria-label',zoomIn.title);
 function sizePreview(){content.style.width=zoom===100?'':body.clientWidth+'px'}
 function setZoom(value){zoom=value;sizePreview();content.style.zoom=String(zoom/100);zoomLabel.value=zoom+'%';zoomOut.disabled=zoom===50;zoomIn.disabled=zoom===200}
 const zoomControls=el('div',undefined,{class:'dm-preview-zoom',dir:'ltr'});
 zoomControls.append(zoomOut,zoomLabel,zoomIn);h.append(zoomControls,saveButton,btn('بازگشت',()=>panel.close()));body.append(content);panel.append(h);if(formulaErrorCount)panel.append(el('p','هشدار: '+formulaErrorCount+' سلول دارای خطای فرمول است؛ پیش از صدور آن‌ها را بررسی کنید.',{role:'alert',class:'dm-grid-status'}));panel.append(body);
 for(const sh of sheets){if(!sh.unified)content.append(el('h4',sh.name));if(sh.report)content.append(el('p',sh.subtitle||''));const t=el('table'),cg=el('colgroup'),covered=new Set(),starts=new Map();t.dir=sh.rtl===false?'ltr':'rtl';const width=Math.max(1,...sh.rows.map(r=>r.length));for(let c=0;c<width;c++){const col=el('col');col.style.width=(sh.grid?(sh.widths?.[c]||120):120)+'px';cg.append(col)}t.append(cg);for(const m of sh.merges||[]){starts.set(m[0]+','+m[1],m);for(let r=m[0];r<=m[2];r++)for(let c=m[1];c<=m[3];c++)if(r!==m[0]||c!==m[1])covered.add(r+','+c)}
 if(sh.unified)t.style.borderCollapse='collapse';
 for(let r=0;r<sh.rows.length;r++){const tr=el('tr');if(sh.heights?.[r])tr.style.height=sh.heights[r]+'px';for(let c=0;c<sh.rows[r].length;c++){const k=r+','+c;if(covered.has(k))continue;const st=sh.styles?.[k],td=el('td',formatExportValue(sh.rows[r][c],st)),m=starts.get(k);if(m){td.rowSpan=m[2]-r+1;td.colSpan=m[3]-c+1}if(sh.report&&r===0){td.style.fontWeight='700';td.style.setProperty('--dm-cell-fill','var(--dm-accent-soft)')}cellStyle(td,st);if(sh.unified){if(r===0)td.classList.add('dm-report-title-cell');for(const side of ['top','right','bottom','left']){const edge=m?sh.styles?.[(side==='bottom'?m[2]:m[0])+','+(side==='right'?m[3]:m[1])]?.borderEdges?.[side]:st?.borderEdges?.[side];td.style.setProperty('border-'+side,(edge==='medium'?'2px':'1px')+' solid '+(edge==='none'?'transparent':'var(--dm-sheet-report-line)'),'important')}td.style.fontFamily=st?.font||'Tahoma';td.style.fontSize=(st?.size||11)+'pt';td.style.textAlign='center';td.style.verticalAlign='middle';td.style.whiteSpace='pre-wrap'}showFigures(td,sh.figures?.[k],sh.unified);tr.append(td)}t.append(tr)}content.append(t)}
 const previewResize=new ResizeObserver(sizePreview);previewResize.observe(body);
 document.body.append(panel);panel.addEventListener('close',()=>{previewResize.disconnect();panel.remove()});panel.showModal()
 }

 function showFigures(cell,figures,unified=false){
  const list=figures||[],shapes=list.filter(f=>f.geometry);
  if(shapes.length){
   const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),aspect=shapes[0].geometry.aspect;
   svg.setAttribute('viewBox','0 0 '+(1000*aspect)+' 1000');svg.setAttribute('class','dm-cad-shape');svg.setAttribute('role','img');svg.setAttribute('aria-label','هندسه برداشت‌شده از CAD');svg.style.aspectRatio=String(aspect);
   for(const f of shapes)for(const points of f.geometry.paths){const line=document.createElementNS(ns,'polyline');line.setAttribute('points',points.map(([x,y])=>(x*1000*aspect)+','+(y*1000)).join(' '));line.setAttribute('fill','none');line.setAttribute('stroke','currentColor');line.setAttribute('stroke-width','1.5');line.setAttribute('vector-effect','non-scaling-stroke');svg.append(line)}
   cell.append(svg);
  }
  // CAD identifiers remain internal. Only geometry is visible; unsupported geometry is announced without identifiers.
  if(list.some(f=>!f.geometry)&&!unified)cell.append(el('small','هندسه در دسترس نیست',{class:'dm-cad-figure'}));
 }
 const cadErrors={MULTIPLE_CAD_INSTANCES:'چند نمونه AutoCAD باز است. برای جلوگیری از برداشت اشتباه فقط نمونه موردنظر را باز نگه دارید.',WINDOWS_ONLY:'برداشت زنده CAD فقط در ویندوز فعال است.',READER_MISSING:'پل CAD ساخته نشده؛ نسخه کامل پنل را Build کنید.',UNSAVED_DRAWING:'ابتدا نقشه فعال را با نام ذخیره کنید.',NO_DRAWING:'نقشه‌ای در AutoCAD باز نیست.',COM_UNAVAILABLE:'رابط COM اتوکد پاسخ نمی‌دهد؛ AutoCAD و دفتر مرکزی را با سطح دسترسی یکسان اجرا کنید.',CAD_TABLE_API:'خواندن اطلاعات جدول از رابط COM ناموفق بود.',INVALID_RESPONSE:'پاسخ پل CAD معتبر نبود.',BUSY:'AutoCAD یا یک برداشت دیگر مشغول است.',NOT_CONNECTED:'AutoCAD باز یا در دسترس نیست.',TIMEOUT:'AutoCAD در مهلت اتصال یا خواندن جدول پاسخ نداد.',READ_FAILED:'ارتباط با AutoCAD در هنگام خواندن جدول قطع شد.',DRAWING_CHANGED:'نقشه یا تنظیمات اتصال تغییر کرده است.',SELECTION_CHANGED:'محتوای جدول در AutoCAD تغییر کرده است. دوباره برداشت کنید.',STALE_TABLE:'پیش‌نمایش منقضی شده است. دوباره برداشت کنید.',SELECTION_LIMIT:'تعداد یا حجم اشیای انتخاب‌شده بیش از حد مجاز است.',UNSAFE_SECURELOAD:'SECURELOAD باید ۱ یا ۲ باشد.',INVALID_TABLE:'یک جدول کامل و اشیای متعلق به همان جدول را انتخاب کنید.',CAD_GRID_LIMIT:'جدول کامل یا در محدودهٔ مجاز انتخاب نشده است.',CAD_PARTIAL_BORDER:'یکی از مرزهای جدول ناقص است.',CAD_OPEN_BORDER:'کادر بیرونی جدول کامل نیست.',CAD_TEXT_OUTSIDE:'بخشی از انتخاب خارج از جدول است.',CAD_NONORTHOGONAL:'در انتخاب، خطی با جهت ناسازگار با جدول وجود دارد.',CAD_TEXT_ON_BORDER:'جای یک نوشته یا شکل روی مرز سلول مبهم است.'};
 function cadDestination(forImport=false){const selected=active.slice(),sheet=s(),snapshot=JSON.stringify(w),empty=forImport&&!g.hasWorkingData(sheet),at=forImport?g.cadImportOrigin(sheet,selected):selected;return {at,empty,current:()=>d.open&&sheet===s()&&(empty||selected.every((v,i)=>active[i]===v))&&snapshot===JSON.stringify(w)}}
 function previewCad(res,destination,live=false){
 const {at:dest,current,empty:emptyDestination}=destination;
 if(!current())throw Error('شیت، جدول یا سلول مقصد تغییر کرده است. دوباره برداشت کنید.');
 const p=el('dialog',undefined,{class:'dm-grid-export'}),t=el('table',undefined,{dir:emptyDestination&&s().rtl?'rtl':'ltr'});
 let raw={cells:res.cells.map(r=>r.slice()),merges:(res.merges||[]).map(m=>m.slice()),figures:clone(res.figures||{})};
 const status=el('p','',{role:'status'});let applying=false;let columnTypes=raw.cells[0].map(()=> 'keep'),cellTypes=new Map();const typeSummary=el('p','',{role:'status',class:'dm-cad-type-summary'});const typesBox=el('div',undefined,{class:'dm-grid-actions'});function drawTypes(){typesBox.replaceChildren();columnTypes.forEach((mode,c)=>{const label=el('label','ستون '+g.col(c)+' '),select=el('select');for(const [value,title] of [['keep','حفظ نوع مقصد'],['numeric','عدد'],['text','متن / شناسه']]){const option=el('option',title);option.value=value;select.append(option)}select.value=mode;select.onchange=()=>{columnTypes[c]=select.value;for(const k of cellTypes.keys())if(Number(k.split(',')[1])===c)cellTypes.delete(k);draw()};label.append(select);typesBox.append(label)})}drawTypes();
 function mirrorColumns({cells,merges,figures}){
  const last=cells[0].length-1,mirrored=cells.map(row=>row.slice().reverse());
  const anchorEnds=new Map(merges.map(([r,c,,end])=>[r+','+c,end]));
  for(const [r,c,,end] of merges){mirrored[r][last-c]='';mirrored[r][last-end]=cells[r][c]}
  const shapes={};for(const [k,list] of Object.entries(figures)){const [r,c]=k.split(',').map(Number);shapes[r+','+(last-(anchorEnds.get(k)??c))]=list}
  return {cells:mirrored,merges:merges.map(([r,c,endRow,end])=>[r,last-end,endRow,last-c]),figures:shapes};
 }
 const classify=(v,r,c)=>g.cadCellType(v,s().styles[(r+dest[0])+','+(c+dest[1])],cellTypes.get(r+','+c)||columnTypes[c]);
 const draw=()=>{let warnings=0;t.replaceChildren();const cov=new Set(),starts=new Map();for(const m of raw.merges){starts.set(m[0]+','+m[1],m);for(let r=m[0];r<=m[2];r++)for(let c=m[1];c<=m[3];c++)if(r!==m[0]||c!==m[1])cov.add(r+','+c)}raw.cells.forEach((row,r)=>{const tr=el('tr');row.forEach((v,c)=>{const k=r+','+c;if(cov.has(k))return;const td=el('td',v),m=starts.get(k),type=classify(v,r,c);if(type.warning)warnings++;if(type.warning||type.identifier||cellTypes.has(k)){td.classList.add(type.warning?'dm-cad-number-warning':'dm-cad-type-mark');const b=el('button',type.numeric?'عدد':type.identifier?'شناسه':'متن',{type:'button',class:'dm-cad-cell-type','aria-label':'نوع سلول '+g.address(r+dest[0],c+dest[1])});b.title=type.convertible?'تغییر نوع سلول (عدد / متن)':'شناسه یا عدد خارج از دقت مجاز؛ متن محفوظ می‌ماند';b.disabled=!type.convertible;b.onclick=()=>{cellTypes.set(k,type.numeric?'text':'cell-number');draw()};td.append(b)}if(m){td.rowSpan=m[2]-r+1;td.colSpan=m[3]-c+1}showFigures(td,raw.figures[k]);tr.append(td)});t.append(tr)});typeSummary.textContent=warnings?warnings+' عدد متنی · برای جمع، نوع را تغییر دهید.':'نوع اعداد و شناسه‌ها مشخص است.'};
 const address=g.address(...dest),register=btn('ثبت در جدول',async()=>{
  if(applying||!p.open)return;
  const changed='مقصد تغییر کرده است. پیش‌نمایش را ببندید و دوباره بخوانید.';
  if(!current()){status.textContent=changed;return}
  applying=register.disabled=true;status.textContent='';
  try{
   const [r0,c0]=dest,r1=r0+raw.cells.length-1,c1=c0+raw.cells[0].length-1,sh=s();
   if(r1>=g.R||c1>=g.C)throw Error('ابعاد جدول از محدوده مقصد بیرون می‌زند.');
   const occupied=sh.cells.slice(r0,r1+1).some((row,i)=>row.slice(c0,c1+1).some((v,j)=>v!==''||sh.figures[(r0+i)+','+(c0+j)]));
   const overlap=sh.merges.filter(m=>m[0]<=r1&&m[2]>=r0&&m[1]<=c1&&m[3]>=c0);
   const crossesBoundary=overlap.some(([r,c,endRow,end])=>r<r0||c<c0||endRow>r1||end>c1);
   const empty=!g.hasWorkingData(sh)&&!Object.keys(sh.styles).length;
   const pristine=empty&&!sh.merges.length;
   const compact=pristine||empty&&!crossesBoundary&&overlap.length===sh.merges.length&&sh.cells.length===30&&sh.cells[0].length===12&&!Object.keys(sh.widths).length&&!Object.keys(sh.heights).length&&!sh.freeze;
   // CAD preview is already in physical left-to-right order. Adopt its page direction, never reverse stored addresses.
   const rtl=t.dir==='rtl',payload=raw;
   const merges=payload.merges.map(([r,c,endRow,end])=>[r0+r,c0+c,r0+endRow,c0+end]);
   if(occupied&&!(await askFields('اطلاعات از قبل در این شیت وجود دارند. آیا مایل هستید اطلاعات جدید جایگزین شوند؟',[])))return;
   if(!p.open||!current())throw Error(changed);
   const base=compact?{...sh,cells:g.empty(r1+1,c1+1),merges:[],widths:{},heights:{},rtl,freeze:false,freezeRows:0,freezeCols:0}:{...sh,rtl,merges:sh.merges.filter(m=>!overlap.includes(m))};
   const target=g.paste(base,...dest,payload.cells);
   target.merges.push(...merges);
   payload.cells.forEach((row,r)=>row.forEach((v,c)=>{const k=(r+r0)+','+(c+c0);delete target.figures[k];const {patch}=classify(v,r,c);if(Object.keys(patch).length)target.styles[k]={...target.styles[k],...patch};if(payload.figures[r+','+c])target.figures[k]=payload.figures[r+','+c].map(f=>({...f,drawing:res.drawing}));}));
   const next=g.validateSheet({...target,importedTable:true});
   if(live){
    status.textContent='در حال بررسی جدول در AutoCAD…';
    const verdict=await window.api.gridCadVerify(res.cadScope);
    if(!p.open)return;
    if(verdict?.status!=='ready')throw Error((cadErrors[verdict?.code]||'اعتبار اتصال یا نقشه تأیید نشد. دوباره برداشت کنید.')+(verdict?.code?' ['+verdict.code+']':''));
   }
   if(!p.open||!current())throw Error(changed);
   change(()=>w.sheets[w.active]=next);
   p.close();if(emptyDestination){viewport.scrollTop=0;viewport.scrollLeft=0;focus(0,0);viewport.scrollTop=0;viewport.scrollLeft=0;virtual?.draw(true)}message('جدول در '+address+' ثبت شد.');
  }catch(e){status.textContent=e.message}
  finally{applying=register.disabled=false}
 });
 const actions=el('div',undefined,{class:'dm-grid-actions'});
 actions.append(register,btn('معکوس ترتیب ستون‌ها',()=>{if(applying)return;const last=raw.cells[0].length-1,ends=new Map(raw.merges.map(([r,c,,end])=>[r+','+c,end]));cellTypes=new Map([...cellTypes].map(([k,value])=>{const [r,c]=k.split(',').map(Number);return [r+','+(last-(ends.get(k)??c)),value]}));raw=mirrorColumns(raw);columnTypes.reverse();drawTypes();draw()}),btn('انصراف',()=>p.close()));
 p.append(el('h3','پیش‌نمایش برداشت '+res.drawing),el('p','مقصد '+address+(s().rtl?' — جهت شیت پس از ثبت مطابق پیش‌نمایش تغییر می‌کند.':'')),actions,typesBox,typeSummary,status,t);
 draw();document.body.append(p);p.addEventListener('close',()=>{if(live)window.api.exactCadCancel().catch(()=>{});p.remove()});p.showModal()
 }
 files.append(btn('ذخیره',()=>{save();message('ذخیره شد')}),btn('تکثیر شیت',()=>change(()=>{if(w.sheets.length>=30)throw Error('حداکثر ۳۰ شیت');const sh=clone(s());let n=1;while(w.sheets.some(x=>x.name===('کپی '+n+' '+sh.name).slice(0,31)))n++;sh.name=('کپی '+n+' '+sh.name).slice(0,31);w.sheets.push(sh);w.active=w.sheets.length-1})),btn('جدول جدید',()=>{switchBook({version:1,sheets:[g.sheet()],active:0,project:'',title:'',location:'',reference:'',mapping:{}})}),btn('خواندن جدول از AutoCAD',async()=>{if(cadBusy)return;cadBusy=true;const dest=cadDestination(true);try{message('در AutoCAD جدول را انتخاب و Enter کنید');const res=await window.api.gridCadRead();if(!dest.current())throw Error('مقصد تغییر کرده؛ دوباره برداشت کنید');if(res.status==='empty'||res.status==='cancelled'){message('انتخاب جدول ثبت نشد.');return}if(res.status!=='done')throw Error((cadErrors[res.code]||'خواندن جدول ناموفق بود.')+(res.code?' ['+res.code+']':''));previewCad(res,dest,true)}finally{cadBusy=false}}),btn('Excel',previewExcel),btn('PDF',async()=>{const r=await window.api.gridExport({type:'pdf',...exportBook()});message(r.status)}),btn('ثبت نسخه در کتابخانه',()=>{const sum=reports.summarize(w);if(sum.pending){if(!confirm('خلاصه وزن هنوز معتبر نیست. ریز متره به‌صورت پیش‌نویس بدون خلاصه ثبت شود؟'))return;addRecord('exact',w,{rows:[],errors:[],pending:true})}else addRecord('exact',w,sum)}),btn('پشتیبان JSON',async()=>{const r=await window.api.gridExport({type:'json',workbook:w,records,legacy:localStorage.getItem(legacy)});message(r.openError?'ذخیره شد؛ باز شدن فایل ناموفق: '+r.openError:r.status)}),btn('بازیابی پشتیبان',restoreBackup),btn('بازگشت پیش از بازیابی',rollbackBackup));
 d.append(header,meta,projectDetails,ribbon,formula,viewport,summaryBox,tabs,status,sheetMenu);document.body.append(d);d.addEventListener('close',()=>{if(cadBusy)window.api.exactCadCancel().catch(()=>{})});
 async function showExact(origin='landing'){exactReturn=origin==='library'?'library':'landing';if(landing.open)landing.close();if(libraryDialog.open)libraryDialog.close();render();if(!d.open)d.showModal();virtual?.draw(true);try{auto.checked=await window.api.gridOutputSetting()}catch{}}
 const host=document.querySelector('.header-actions')||document.querySelector('.app-header')||document.querySelector('header')||document.body;
 const currentQuick=(project='',title)=>{const data=compute();return reports.quickBook(data,state,typeof METHOD_LABEL==='undefined'?{}:METHOD_LABEL,project,title||data.t.name)};
 const quick=btn('ثبت متره سرانگشتی در کتابخانه',async()=>{const data=compute(),captured=clone(state),fields=await askFields('ثبت متره سرانگشتی در کتابخانه',[{key:'project',label:'نام پروژه',required:true},{key:'title',label:'عنوان متره',value:data.t.name,required:true}],{projectPicker:true});if(!fields)return;const p=reports.quickBook(data,captured,typeof METHOD_LABEL==='undefined'?{}:METHOD_LABEL,fields.project.trim(),fields.title.trim());if(fields.projectLocation){const r=fields.projectLocation;Object.assign(p.workbook,{location:[r.block&&'بلوک '+r.block,r.floor&&'طبقه '+r.floor].filter(Boolean).join(' / '),floor:r.floor,workArea:r.unit,dmProjectRef:r.dmProjectRef})}addRecord('quick',p.workbook,p.summary)});
 quick.id='dm-quick-library';quick.className='btn no-print';const csv=document.getElementById('btnCsv'),print=document.getElementById('btnPrint');
 const excel=btn('خروجی Excel',()=>{const p=currentQuick();return previewExcel({unified:true,workbook:p.workbook,summary:p.summary.rows,paper:'A4',orientation:'landscape'})});excel.id='dm-rebar-xlsx';excel.className='btn no-print';
 if(csv){csv.hidden=true;csv.style.setProperty('display','none','important');csv.after(excel,quick)}else host.append(excel,quick);
 if(print)print.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();try{const p=currentQuick();window.api.gridExport({type:'pdf',unified:true,workbook:p.workbook,summary:p.summary.rows,paper:'A4',orientation:'landscape'}).catch(e=>message(e.message))}catch(e){message(e.message)}},true);


 const paths={
 calculator:'M6 3h12v18H6z M8 7h8 M9 11h1 M14 11h1 M9 15h1 M14 15h1 M9 19h1 M14 19h1',
 grid:'M3 4h18v16H3z M3 10h18 M9 4v16 M15 4v16 M3 15h18',
 library:'M3 4h4v16H3z M9 4h4v16H9z M15 5l4-1 3 15-4 1z',
 copy:'M8 8h12v13H8z M16 5V3H4v14h2',cut:'M6 4a3 3 0 1 0 0 6 3 3 0 1 0 0-6 M6 14a3 3 0 1 0 0 6 3 3 0 1 0 0-6 M8 9l12 10 M8 15L20 4',paste:'M8 4H5v17h14V4h-3 M8 2h8v5H8z M8 12h8 M8 16h8',
 undo:'M9 4L3 10l6 6 M3 10h11a6 6 0 0 1 6 6',redo:'M15 4l6 6-6 6 M21 10H10a6 6 0 0 0-6 6',clear:'M4 7h16 M9 7V4h6v3 M6 7l1 14h10l1-14 M10 11v6 M14 11v6',
 bold:'M7 4h6a4 4 0 0 1 0 8H7z M7 12h7a4 4 0 0 1 0 8H7z',italic:'M11 4h8 M5 20h8 M15 4L9 20',underline:'M6 4v8a6 6 0 0 0 12 0V4 M4 21h16',
 border:'M3 3h18v18H3z M12 3v18 M3 12h18',wrap:'M3 5h18 M3 10h13a4 4 0 0 1 0 8h-3 M13 15l-3 3 3 3 M3 15h4',
 left:'M3 5h18 M3 10h12 M3 15h18 M3 20h12',center:'M3 5h18 M6 10h12 M3 15h18 M6 20h12',right:'M3 5h18 M9 10h12 M3 15h18 M9 20h12',
 direction:'M3 8h18 M17 4l4 4-4 4 M21 16H3 M7 12l-4 4 4 4',
 freeze:'M12 3v18 M3 12h18 M6 6l12 12 M18 6L6 18',
 addRow:'M3 4h18v10H3z M3 9h18 M12 16v6 M9 19h6',addCol:'M3 3h12v18H3z M9 3v18 M18 9v6 M15 12h6',
 width:'M4 4v16 M20 4v16 M6 12h12 M9 9l-3 3 3 3 M15 9l3 3-3 3',
 height:'M4 4h16 M4 20h16 M12 6v12 M9 9l3-3 3 3 M9 15l3 3 3-3',
 merge:'M3 4h18v16H3z M3 12h6 M15 12h6 M6 9l3 3-3 3 M18 9l-3 3 3 3',
 split:'M3 4h18v16H3z M12 4v16 M9 12H5 M15 12h4',search:'M10 4a6 6 0 1 0 0 12 6 6 0 1 0 0-12 M15 15l6 6',
 sum:'M19 4H6l8 8-8 8h13',sort:'M7 3v18 M3 17l4 4 4-4 M14 5h7 M14 10h5 M14 15h3',
 filter:'M3 4h18l-7 8v6l-4 3v-9z',replace:'M4 8h16 M16 4l4 4-4 4 M20 16H4 M8 12l-4 4 4 4',
 down:'M12 3v18 M6 15l6 6 6-6',rightArrow:'M3 12h18 M15 6l6 6-6 6',number:'M8 3l-3 18 M17 3l-3 18 M3 9h18 M2 15h18',
 file:'M5 3h10l4 4v14H5z M14 3v6h5',export:'M12 3v13 M7 8l5-5 5 5 M4 13v8h16v-8',save:'M4 3h13l3 3v15H4z M8 3v6h8V3 M8 21v-8h8v8',settings:'M4 6h16 M4 12h16 M4 18h16 M8 3v6 M16 9v6 M10 15v6'
 };
 function makeIcon(name){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.65');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');p.setAttribute('d',paths[name]||paths.file);svg.append(p);return svg}
 Object.assign(paths,{copyValues:'M5 3h11v4 M5 3v13h3 M9 8h11v13H9z M12 12v5 M15 12h2v2h-2v3h3',pasteValues:'M7 4H4v17h16V4h-3 M8 2h8v5H8z M8 11v6 M12 11h4v3h-4v3h4',rtl:'M3 7h18 M21 17H3 M8 12l-5 5 5 5',ltr:'M3 7h18 M3 17h18 M16 12l5 5-5 5',sheetDir:'M3 4h18v16H3z M3 10h18 M7 4v16 M10 15h8 M13 12l-3 3 3 3',freezeHeader:'M3 4h18v16H3z M3 10h18 M7 7h10 M8 15h8',freezeBoth:'M3 4h18v16H3z M9 4v16 M3 10h18 M12 13l6 6 M18 13l-6 6',unfreeze:'M3 4h18v16H3z M9 4v16 M3 10h18 M4 20L20 4',insertRow:'M3 3h18v7H3z M3 15h18v6H3z M12 10v5 M9 12.5h6',insertCol:'M3 3h7v18H3z M15 3h6v18h-6z M10 12h5 M12.5 9v6',deleteRow:'M3 4h18v16H3z M3 10h18 M3 15h18 M8 12h8',deleteCol:'M3 4h18v16H3z M9 4v16 M15 4v16 M10 12h4'});
 const iconMap={'کپی':'copy','برش':'cut','چسباندن':'paste','چسباندن مقادیر':'pasteValues','کپی مقادیر':'copyValues','واگرد':'undo','بازانجام':'redo','پاک کردن':'clear','پرکردن پایین':'down','پرکردن راست':'rightArrow','جایگزینی متن':'replace','مرتب‌سازی صعودی':'sort','فیلتر ستون':'filter','ضخیم':'bold','مورب':'italic','زیرخط':'underline','کادر':'border','شکستن متن':'wrap','جداکننده هزارگان':'number','جهت متن RTL':'rtl','جهت متن LTR':'ltr','چپ‌چین':'left','وسط‌چین':'center','راست‌چین':'right','جهت شیت RTL/LTR':'sheetDir','ثابت کردن سربرگ':'freezeHeader','+ سطر':'addRow','+ ستون':'addCol','عرض ستون':'width','ارتفاع سطر':'height','ادغام':'merge','جستجو':'search','درج سلول':'addRow','درج سطر':'insertRow','درج ستون':'insertCol','حذف سطر':'deleteRow','حذف ستون':'deleteCol','جمع محدوده':'sum','ثابت کردن تا سلول فعال':'freezeBoth','لغو ثابت کردن':'unfreeze'};
 const shortcuts={'کپی':'Ctrl+C','برش':'Ctrl+X','چسباندن':'Ctrl+V','چسباندن مقادیر':'Ctrl+Alt+V','کپی مقادیر':'Ctrl+Alt+C','واگرد':'Ctrl+Z','بازانجام':'Ctrl+Y','ضخیم':'Ctrl+B','مورب':'Ctrl+I','زیرخط':'Ctrl+U','جستجو':'Ctrl+F','جایگزینی متن':'Ctrl+H','پرکردن پایین':'Ctrl+D','پرکردن راست':'Ctrl+R','جمع محدوده':'Alt+=','درج سلول':'Ctrl+Plus','حذف سطر':'Ctrl+Minus'};
 const accessGroups=[tools,format,layout].map(group=>[...group.querySelectorAll('button')].filter(b=>iconMap[b.textContent]));const accessKeys='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';let accessMode=-1;
 for(const [i,list] of accessGroups.entries())for(const [j,b] of list.entries()){const label=b.textContent,key=accessKeys[j];b.title=(label==='ادغام'?'ادغام / جداسازی سلول‌ها':label)+(b===sheetDirection?' — Page Right to Left':'')+(shortcuts[label]?' — '+shortcuts[label]:'')+(key?' — Alt+'+(i+1)+' سپس '+key:'');b.setAttribute('aria-label',label);b.dataset.access=key||'';b.classList.add('dm-ribbon-icon');b.replaceChildren(makeIcon(iconMap[label]));}
 d.addEventListener('keydown',e=>{
  if(!d.open||editing||e.isComposing||e.defaultPrevented||e.target.closest('input,textarea,select,[contenteditable=true]'))return;
  const control=e.ctrlKey||e.metaKey,key=e.code||('Key'+e.key.toUpperCase()),click=label=>[...d.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===label||b.textContent.trim()===label)?.click();
  let fn;
  if(accessMode>=0&&!control&&!e.altKey){const letter=key.startsWith('Key')?key.slice(3):key.startsWith('Digit')?key.slice(5):'',list=accessGroups[accessMode];accessMode=-1;const b=list?.find(b=>b.dataset.access===letter);if(b)fn=()=>b.click();else if(key==='Escape')fn=()=>{};}
  if(!fn&&e.altKey&&!control&&/^Digit[123]$/.test(key)){fn=()=>{accessMode=Number(key.at(-1))-1;openGroup(accessMode+1);message('کلید ابزار را طبق Tooltip وارد کنید.');}}
  if(!fn&&control){if(e.altKey){fn=({KeyV:()=>click('چسباندن مقادیر'),KeyC:()=>click('کپی مقادیر')})[key]}
   else if(e.shiftKey&&key==='KeyZ')fn=()=>undo(redo,hist);
   else if(key==='PageUp'||key==='PageDown')fn=()=>activateSheet(Math.max(0,Math.min(w.sheets.length-1,w.active+(key==='PageUp'?-1:1))));
   else if(key==='Digit1'||key==='Numpad1')fn=()=>{openGroup(2);family.focus()};
   else if(key==='Space')fn=()=>selectAxis('col',active[1]);
   else if(key==='KeyA')fn=()=>{extraRanges=[];selectionAxis=null;anchor=[0,0];active=[s().cells.length-1,s().cells[0].length-1];paint()};
   else if(key==='KeyS')fn=()=>{save();message('ذخیره شد')};
   else if(key==='KeyZ')fn=()=>undo(hist,redo);else if(key==='KeyY')fn=()=>undo(redo,hist);
   else if(['KeyC','KeyV','KeyX'].includes(key)){const native=viewport===e.target||viewport.contains(e.target);if(!native)fn=()=>click(({KeyC:'کپی',KeyV:'چسباندن',KeyX:'برش'})[key])}
   else{const label=({KeyB:'ضخیم',KeyI:'مورب',KeyU:'زیرخط',KeyF:'جستجو',KeyH:'جایگزینی متن',KeyD:'پرکردن پایین',KeyR:'پرکردن راست',Minus:selectionAxis==='col'?'حذف ستون':'حذف سطر',Equal:'درج سلول',NumpadAdd:'درج سلول',NumpadSubtract:selectionAxis==='col'?'حذف ستون':'حذف سطر'})[key];if(label)fn=()=>click(label)}
  }else if(!fn&&e.shiftKey&&key==='Space')fn=()=>selectAxis('row',active[0]);
  else if(!fn&&e.altKey&&key==='Equal')fn=()=>click('جمع محدوده');
  else if(!fn&&key==='Escape'&&extraRanges.length)fn=()=>{extraRanges=[];anchor=active.slice();paint()};
  if(fn){e.preventDefault();e.stopPropagation();try{fn()}catch(error){message(error.message)}}
 },true);
 const cellMenu=el('div',undefined,{class:'dm-sheet-menu dm-cell-menu',hidden:'',role:'menu'});d.append(cellMenu);
 const hideCellMenu=()=>{cellMenu.hidden=true;cellMenu.replaceChildren()};
 function openAxisMenu(axis,x,y){hideCellMenu();const noun=axis==='row'?'سطر':'ستون';for(const [label,fn] of [['درج '+noun,()=>struct(axis,false)],['حذف '+noun,()=>struct(axis,true)],['پاک کردن محتوا',clear]])cellMenu.append(btn(label,()=>{hideCellMenu();fn()}));cellMenu.hidden=false;cellMenu.style.left=Math.max(8,Math.min(x,innerWidth-cellMenu.offsetWidth-8))+'px';cellMenu.style.top=Math.max(8,Math.min(y,innerHeight-cellMenu.offsetHeight-8))+'px';cellMenu.firstElementChild?.focus()}
 function openCellMenu(x,y){hideCellMenu();const action=label=>[...d.querySelectorAll('button')].find(b=>b!==cellMenu&& !cellMenu.contains(b)&&(b.getAttribute('aria-label')===label||b.textContent.trim()===label))?.click();for(const label of ['کپی','برش','چسباندن','چسباندن مقادیر','درج سلول','درج سطر','درج ستون','حذف سطر','حذف ستون','ادغام','پاک کردن','ضخیم','وسط‌چین'])cellMenu.append(btn(label,()=>{hideCellMenu();action(label)}));cellMenu.hidden=false;cellMenu.style.left=Math.max(8,Math.min(x,innerWidth-cellMenu.offsetWidth-8))+'px';cellMenu.style.top=Math.max(8,Math.min(y,innerHeight-cellMenu.offsetHeight-8))+'px';cellMenu.firstElementChild?.focus()}
 table.oncontextmenu=e=>{const header=e.target.closest('th[data-axis]');if(header){e.preventDefault();const axis=header.dataset.axis,i=Number(header.dataset.index),k=axis==='row'?0:1;if(selectionAxis!==axis||!ranges().some(b=>i>=b[k]&&i<=b[k+2]))selectAxis(axis,i);openAxisMenu(axis,e.clientX,e.clientY);return}const td=tdOf(e);if(!td)return;e.preventDefault();const r=+td.dataset.r,c=+td.dataset.c;if(!ranges().some(([r0,c0,r1,c1])=>r>=r0&&r<=r1&&c>=c0&&c<=c1))focus(r,c);openCellMenu(e.clientX,e.clientY)};
 document.addEventListener('pointerdown',e=>{if(!cellMenu.hidden&&!cellMenu.contains(e.target))hideCellMenu()});
 cellMenu.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hideCellMenu();viewport.focus()}});
 viewport.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'){e.preventDefault();const r=cellsOnScreen.get(active.join(','))?.getBoundingClientRect();if(r)openCellMenu(r.left,r.bottom)}});
 function flyout(label,icon,buttons){const wrap=el('div',undefined,{class:'dm-flyout'}),menu=el('div',undefined,{class:'dm-flyout-menu',hidden:''});const trigger=el('button',undefined,{type:'button','aria-expanded':'false',title:label});trigger.append(makeIcon(icon),el('span',label),el('span','⌄',{'aria-hidden':'true'}));menu.append(...buttons);wrap.append(trigger,menu);bind(wrap,trigger,menu);return wrap
 }
 files.append(btn('پاک‌سازی شیت',async()=>{
  const old=s(),index=w.active;
  if(!(await askFields('همه اطلاعات، فرمول‌ها، شکل‌ها، ادغام‌ها و چیدمان شیت فعال پاک شوند؟',[])))return;
  if(!d.open||s()!==old||w.active!==index)return;
  change(()=>{w.sheets[index]=g.sheet(old.name);delete w.mapping[old.name];filters.delete(old.name);active=anchor=[0,0];extraRanges=[];selectionAxis=null;viewport.scrollTop=viewport.scrollLeft=0});
  message('شیت پاک‌سازی شد؛ واگرد در دسترس است.');
 }));
 const fileButtons=[...files.querySelectorAll('button')],pick=names=>fileButtons.filter(b=>names.includes(b.textContent));
 const filePicker=el('input',undefined,{type:'file',accept:'.xlsx',hidden:''});
 filePicker.style.display='none';files.append(filePicker);
 const emptySheet=sh=>sh.cells.every(row=>row.every(v=>v===''))&&!sh.merges.length&&!Object.keys(sh.figures).length&&!Object.keys(sh.styles).length;
 const uniqueImportName=name=>{if(!w.sheets.some(sh=>sh.name.toLowerCase()===name.toLowerCase()))return name;let i=2;while(w.sheets.some(sh=>sh.name.toLowerCase()===(name.slice(0,25)+' '+i).toLowerCase()))i++;return name.slice(0,25)+' '+i};
 async function openExcelFile(file){
  if(!file)return;if(!/\.xlsx$/i.test(file.name)||file.size>32*1024*1024)throw Error('فایل XLSX معتبر تا ۳۲ مگابایت انتخاب کنید.');
  const destination=cadDestination();message('خواندن '+file.name);
  const parts=await window.api.gridExcelParts(new Uint8Array(await file.arrayBuffer())),sheets=readFileExcel(parts,g);
  if(!destination.current())throw Error('مقصد تغییر کرده است. فایل را دوباره انتخاب کنید.');
  const p=el('dialog',undefined,{class:'dm-grid-export dm-report-preview'}),bar=el('header',undefined,{class:'dm-grid-actions dm-preview-header'}),body=el('div',undefined,{class:'dm-preview-body'}),picker=select(bar,'شیت',sheets.map((v,i)=>[String(i),v.sheet.name])),info=el('p'),tablePreview=el('table'),err=el('p','',{role:'status'});
  const picked=()=>sheets[Number(picker.value)],importOne=async()=>{
   if(!destination.current())throw Error('مقصد تغییر کرده است. دوباره ورود کنید.');
   const src=picked().sheet,[r,c]=destination.at,sh=s(),pristine=emptySheet(sh),h=src.cells.length,b=src.cells[0].length;
   if(r+h>g.R||c+b>g.C)throw Error('ابعاد فایل از ظرفیت مقصد بیشتر است.');
   const r1=r+h-1,c1=c+b-1,overlap=sh.merges.filter(m=>m[0]<=r1&&m[2]>=r&&m[1]<=c1&&m[3]>=c);
   const occupied=sh.cells.slice(r,r+h).some((row,i)=>row.slice(c,c+b).some((v,j)=>v!==''||sh.figures[(r+i)+','+(c+j)]));
   if(occupied&&!(await askFields('اطلاعات از قبل در این شیت وجود دارند. آیا مایل هستید اطلاعات جدید جایگزین شوند؟',[])))return;
   if(!p.open||!destination.current())throw Error('مقصد تغییر کرده است.');
   change(()=>{
    const base=pristine?{...sh,cells:g.empty(r+h,c+b),rtl:src.rtl,merges:[],figures:{},styles:{},widths:{},heights:{},freeze:false,freezeRows:0,freezeCols:0}:{...sh,rtl:src.rtl,merges:sh.merges.filter(m=>!overlap.includes(m))};
    const raw=src.cells.map((row,i)=>row.map((value,j)=>value.startsWith('=')&&src.styles[i+','+j]?.format!=='text'?value.replace(/"(?:[^"]|"")*"|(\$?)([A-Z]{1,2})(\$?)([1-9]\d{0,3})(?![\w(])/gi,(all,ac,col,ar,n)=>{if(!col)return all;const [y,x]=g.pos(col+n);return ac+g.col(x+c)+ar+(y+r+1)}):value));
    const target=g.paste(base,r,c,raw);for(let i=0;i<h;i++)for(let j=0;j<b;j++){const k=(r+i)+','+(c+j);delete target.styles[k];delete target.figures[k];if(src.styles[i+','+j])target.styles[k]=src.styles[i+','+j]}
    target.merges.push(...src.merges.map(m=>[m[0]+r,m[1]+c,m[2]+r,m[3]+c]));
    for(const [k,v] of Object.entries(src.widths))target.widths[c+Number(k)]=v;
    for(const [k,v] of Object.entries(src.heights))target.heights[r+Number(k)]=v;
    w.sheets[w.active]=target;
   });p.close();message('شیت Excel وارد شد.'+(picked().warnings?' بعضی فرمول‌ها به مقدار ذخیره‌شده تبدیل شدند یا اشیای تصویری وارد نشدند.':''));
  };
  const importAll=()=>{
   if(!destination.current())throw Error('مقصد تغییر کرده است.');
   const replace=emptySheet(s())&&destination.at[0]===0&&destination.at[1]===0;
   if(w.sheets.length+sheets.length-(replace?1:0)>30)throw Error('حداکثر ۳۰ شیت.');
   if(!confirm('تمام شیت‌های فایل به صورت مستقل وارد شوند؟'))return;
   change(()=>{const index=w.active;if(replace)w.sheets.splice(index,1);const first=w.sheets.length;for(const v of sheets){const sh=clone(v.sheet);sh.name=uniqueImportName(sh.name);w.sheets.push(sh)}w.active=first;active=anchor=[0,0]});p.close();message('تمام شیت‌های Excel وارد شدند.'+(sheets.some(v=>v.warnings)?' بعضی فرمول‌ها یا تصاویر منتقل نشدند.':''));
  };
  let importing=false;
  const safe=fn=>async()=>{if(importing)return;importing=true;try{await fn()}catch(e){err.textContent=e.message}finally{importing=false}};
  bar.prepend(el('h3','ورود Excel | '+file.name));bar.append(btn('ورود در '+g.address(...destination.at),safe(importOne)),btn('ورود همه شیت‌ها',safe(importAll)),btn('بازگشت',()=>p.close()));
  function draw(){const {sheet:sh,warnings,hasDrawing}=picked();info.textContent=sh.cells.length+' سطر × '+sh.cells[0].length+' ستون؛ '+sh.merges.length+' ادغام'+(warnings?' — '+warnings+' مورد نیازمند توجه (فرمول یا تصویر)':'')+(hasDrawing?' — تصاویر فایل در این ورود منتقل نمی‌شوند.':'');
   tablePreview.dir=sh.rtl?'rtl':'ltr';tablePreview.replaceChildren();const ev=g.evaluate(sh),nr=Math.min(25,sh.cells.length),nc=Math.min(16,sh.cells[0].length);
   for(let r=0;r<nr;r++){const tr=el('tr');for(let c=0;c<nc;c++){const m=sh.merges.find(m=>r>=m[0]&&r<=m[2]&&c>=m[1]&&c<=m[3]);if(m&&(r!==m[0]||c!==m[1]))continue;const td=el('td',display(ev(r,c),sh.styles[r+','+c]));if(m){td.rowSpan=Math.min(nr-1,m[2])-r+1;td.colSpan=Math.min(nc-1,m[3])-c+1}cellStyle(td,sh.styles[r+','+c]);tr.append(td)}tablePreview.append(tr)}
  }
  picker.onchange=draw;body.append(info,el('small','نمایش نمونه: حداکثر ۲۵ سطر و ۱۶ ستون؛ ورود شامل کل شیت است.'),tablePreview,err);p.append(bar,body);draw();document.body.append(p);p.addEventListener('close',()=>p.remove(),{once:true});p.showModal();
 }
 filePicker.onchange=()=>{const file=filePicker.files?.[0];filePicker.value='';openExcelFile(file).catch(e=>message(e.message))};
 viewport.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy'}});
 viewport.addEventListener('drop',e=>{if(!e.dataTransfer?.files.length)return;e.preventDefault();if(e.dataTransfer.files.length!==1){message('هر بار یک فایل Excel وارد کنید.');return}openExcelFile(e.dataTransfer.files[0]).catch(e=>message(e.message))});
 const pasteBtn=btn('ورود فایل Excel',()=>filePicker.click());
 for(const b of fileButtons)if(b.textContent==='تکثیر شیت')b.remove();
 files.append(flyout('ورود داده','file',[...pick(['خواندن جدول از AutoCAD']),pasteBtn]),flyout('خروجی','export',pick(['Excel','PDF'])),flyout('مدیریت','save',pick(['ذخیره','جدول جدید','ثبت نسخه در کتابخانه'])));
 const dashboard=createDashboard({
  id:'dm-rebar-landing',title:'داشبورد متره میلگرد',
  actions:[
   {key:'quick',label:'متره سرانگشتی',note:'برآورد میلگرد سقف و فونداسیون',open:()=>landing.close()},
   {key:'exact',label:'متره دقیق',note:'جدول لیستوفر، ورود Excel و برداشت از AutoCAD',open:()=>showExact()}
  ],
  library:{key:'library',label:'کتابخانه میلگرد',open:showLibrary},
  read(){
   const {takeoffs,metrics}=libraryOverview();
   const format=new Intl.NumberFormat('fa-IR');
   return {
    context:[w.project,w.title].filter(Boolean).join(' · ')||'جدول دقیق فعال هنوز نام‌گذاری نشده است.',
    metrics,
    recentTitle:'آخرین متره‌های کتابخانه',
    empty:libraryCorrupt?'کتابخانه قابل خواندن نیست.':'هنوز متره‌ای در کتابخانه ثبت نشده است.',
    items:takeoffs.slice(0,5).map(r=>({
     name:r.workbook.title,
     details:[r.workbook.project,r.kind==='exact'?'دقیق':'سرانگشتی','نسخه '+format.format(r.revision),r.summaryPending?'خلاصه در انتظار تشخیص':''].filter(Boolean).join(' · ')
    }))
   }
  }
 },overviewCss);
 const landing=dashboard.dialog;
 function showLanding(){if(d.open)d.close();if(libraryDialog.open)libraryDialog.close();dashboard.show()}
 function showLibrary(){if(d.open)d.close();if(landing.open)landing.close();renderLibrary();if(!libraryDialog.open)libraryDialog.showModal()}
 function backFromExact(){if(exactReturn==='library')showLibrary();else showLanding()}
 const libraryEntry=btn('',showLibrary);libraryEntry.id='dm-rebar-library-open';libraryEntry.hidden=true;document.body.append(libraryEntry);
 const libraryFrame=el('div',undefined,{class:'dm-takeoff-frame'}),libraryHeader=el('header',undefined,{class:'dm-takeoff-hero'}),libraryHeading=el('div');
 libraryHeading.append(el('h2','داشبورد کتابخانه میلگرد'),el('p','سوابق متره، نسخه‌ها و فایل‌های گزارش',{class:'dm-takeoff-context'}));
 libraryHeader.append(libraryHeading);libraryFrame.append(libraryHeader,libraryMetrics,libraryPanel,libraryStatus);libraryDialog.append(libraryFrame);document.body.append(libraryDialog);
 const open=btn('داشبورد متره',showLanding);open.id='dm-exact-open';open.className='btn no-print';host.append(open);
 header.lastElementChild.remove();
 window.dmRebarBack=(fromLibrary=false)=>{
  const popup=document.querySelector('dialog[open]:not(#dm-grid-dialog):not(#dm-library-dialog):not(#dm-rebar-landing)');
  if(popup){popup.close('cancel');return true}
  if(d.open){backFromExact();return true}
  if(libraryDialog.open){if(fromLibrary)return false;showLanding();return true}
  if(!dashboard.dialog.open){showLanding();return true}
  return false;
 };
 libraryDialog.addEventListener('cancel',e=>{e.preventDefault()});d.addEventListener('cancel',e=>{e.preventDefault();if(cadBusy){window.api.exactCadCancel().catch(()=>{});return}if(drag){stopDrag();return}if(!cellMenu.hidden){hideCellMenu();return}if(!sheetMenu.hidden){hideSheetMenu();return}if(extraRanges.length||selectionAxis||anchor.join(',')!==active.join(',')){extraRanges=[];selectionAxis=null;anchor=active.slice();paint()}});
 // Technical recovery remains available only in the library, pending the user's deletion decision.
 const backup=el('details');backup.append(el('summary','پشتیبان و بازیابی (پیشرفته)'));for(const b of [...files.querySelectorAll('button')])if(['پشتیبان JSON','بازیابی پشتیبان','بازگشت پیش از بازیابی'].includes(b.textContent))backup.append(b);libraryFrame.insertBefore(backup,libraryStatus);
 showLanding();
}
function gridRendererScript(){return '('+installRebarGrid.toString()+')('+createGrid.toString()+','+createTakeoffLibrary.toString()+','+createRebarReports.toString()+','+JSON.stringify(css)+','+bindFlyout.toString()+','+readExcelClipboard.toString()+','+readExcelFile.toString()+','+createShapeLibrary.toString()+','+createTakeoffDashboard.toString()+','+JSON.stringify(dashboardCss)+','+locationPickerExpression()+');'}
module.exports={gridRendererScript,installRebarGrid};
