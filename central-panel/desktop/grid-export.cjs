'use strict';
const {createGrid}=require('../shared/grid-core.cjs');
const {createTakeoffLibrary}=require('../shared/takeoff-library.cjs');
const {buildExactXlsx}=require('../shared/exact-xlsx.cjs');
const {gridClipboard}=require('./grid-clipboard.cjs');
const {showPdfPreview}=require('./pdf-preview.cjs');
const {fontLibrary,validFamily}=require('./font-library.cjs');
const setting=(...args)=>require('./output-preferences.cjs').setting(...args);
const openProduced=(...args)=>require('./output-preferences.cjs').openProduced(...args);
const fs=require('node:fs/promises'),path=require('node:path');
const g=createGrid(),lib=createTakeoffLibrary(g);
const reports=require('../shared/rebar-reports.cjs').createRebarReports(g);
const {readCadTable}=require('../shared/cad-table-grid.cjs');
 const {decodeCadJson}=require('./cad-json.cjs');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isTakeoffTotal=row=>row?.some(v=>/^(?:طول\s*کل|وزن\s*(?:واحد|کل)|total\s*(?:length|weig(?:ht|th))|unit\s*weig(?:ht|th)|weig(?:ht|th)\s*\((?:kg|t)\)|grand\s*total)/i.test(String(v??'').replace(/[‌‍]/g,' ').trim()));
function separateSheets(raw){const w=lib.workbook(raw.workbook),out=[],figures=[];const names=raw.sheets??w.sheets.map(s=>s.name);if(!Array.isArray(names)||!names.length||new Set(names).size!==names.length||names.some(name=>!w.sheets.some(s=>s.name===name)))throw Error('شیت خروجی نامعتبر');for(const original of w.sheets.filter(s=>names.includes(s.name))){let sh=original,offsetR=0,offsetC=0;const evalOriginal=g.evaluate(original);
 if(raw.range!==undefined){
  if(names.length!==1||!Array.isArray(raw.range)||raw.range.length!==2)throw Error('محدودهٔ خروجی به یک شیت نیاز دارد');
  const [a,z]=raw.range.map(g.pos),[r0,c0]=a,[r1,c1]=z;
  if(r1<r0||c1<c0||r1>=sh.cells.length||c1>=sh.cells[0].length)throw Error('محدودهٔ خروجی خارج از شیت است');
  const merges=sh.merges.filter(m=>m[0]<=r1&&m[2]>=r0&&m[1]<=c1&&m[3]>=c0);
  if(merges.some(m=>m[0]<r0||m[1]<c0||m[2]>r1||m[3]>c1))throw Error('محدوده، بخشی از یک سلول ادغام‌شده را قطع می‌کند');
  const selected=entries=>Object.fromEntries(Object.entries(entries).flatMap(([k,v])=>{const [r,c]=k.split(',').map(Number);return r>=r0&&r<=r1&&c>=c0&&c<=c1?[[(r-r0)+','+(c-c0),v]]:[]}));
  const dimensions=(entries,a,z)=>Object.fromEntries(Object.entries(entries).filter(([k])=>k>=a&&k<=z).map(([k,v])=>[k-a,v]));
  offsetR=r0;offsetC=c0;sh={...sh,cells:sh.cells.slice(r0,r1+1).map(row=>row.slice(c0,c1+1)),merges:merges.map(([a,b,c,d])=>[a-r0,b-c0,c-r0,d-c0]),styles:selected(sh.styles),figures:selected(sh.figures),widths:dimensions(sh.widths,c0,c1),heights:dimensions(sh.heights,r0,r1)};
 }
 const ev=(r,c)=>evalOriginal(r+offsetR,c+offsetC);
 let maxR=0,maxC=0;for(let r=0;r<sh.cells.length;r++)for(let c=0;c<sh.cells[r].length;c++)if(raw.range||sh.cells[r][c]!==''||sh.styles[r+','+c]||sh.figures[r+','+c]){maxR=Math.max(maxR,r);maxC=Math.max(maxC,c)}for(const m of sh.merges){maxR=Math.max(maxR,m[2]);maxC=Math.max(maxC,m[3]);}
 const rows=sh.cells.slice(0,maxR+1).map((row,r)=>row.slice(0,maxC+1).map((v,c)=>{const st=sh.styles[r+','+c],x=ev(r,c);if(st?.format==='text')return v;if(v.startsWith('=')){if(typeof x==='number'&&Number.isFinite(x))return x;return String(x)}if(typeof x==='number'&&Number.isFinite(x))return x;return v}));
 const formulaErrors={count:0,examples:[]};for(let r=0;r<rows.length;r++)for(let c=0;c<rows[r].length;c++)if(sh.cells[r][c].startsWith('=')&&sh.styles[r+','+c]?.format!=='text'&&/^#(?:LIMIT!|CYCLE!|DIV\/0!|VALUE!|REF!|PARSE!|NUM!|NAME\?|ERROR!)$/.test(String(rows[r][c]))){formulaErrors.count++;if(formulaErrors.examples.length<10)formulaErrors.examples.push(original.name+'!'+g.address(r+offsetR,c+offsetC)+' '+rows[r][c])}
 const formulas={};if(!raw.range)for(let r=0;r<rows.length;r++)for(let c=0;c<rows[r].length;c++){
  const input=g.normalizeFormula(sh.cells[r][c]),value=rows[r][c];
  if(input.startsWith('=')&&sh.styles[r+','+c]?.format!=='text'&&!String(value).startsWith('#')&&!/[\x00-\x1f]/.test(input)&&!/[!\[\]@]/.test(input))formulas[r+','+c]=input.slice(1);
 }
 const baseName=sh.name.replace(/[\[\]:*?\/\\]/g,'_').replace(/^'+|'+$/g,'').slice(0,31)||'Sheet';let name=baseName;for(let i=2;out.some(x=>x.name.toLowerCase()===name.toLowerCase());i++){const suffix='_'+i;name=baseName.slice(0,31-suffix.length)+suffix}
 for(const [key,list] of Object.entries(sh.figures)){const [r,c]=key.split(',').map(Number);for(const f of list)figures.push([name,g.address(r,c),g.address(r+offsetR,c+offsetC),f.name,f.handle,f.drawing,...(f.warning?[f.warning]:[])]);}
 out.push({name,rows,grid:true,styles:sh.styles,formulaErrors,formulas,figures:sh.figures,merges:sh.merges,rtl:sh.rtl,freeze:sh.freeze&&!raw.range,freezeRows:sh.freezeRows,freezeCols:sh.freezeCols,widths:sh.widths,heights:sh.heights,orientation:raw.orientation,paper:raw.paper});
 }
 const sum=raw.summary||[];if(!Array.isArray(sum)||sum.length>100||sum.some(r=>![r.diameter,r.kg,r.orderKg].every(Number.isFinite)||r.kg<0||r.orderKg<r.kg))throw Error('خلاصه نامعتبر');
 if(sum.length){let name='خلاصه سفارش';while(out.some(s=>s.name.toLowerCase()===name.toLowerCase()))name+=' ۱';out.push({name,report:true,title:'خلاصه سفارش میلگرد',subtitle:'پروژه: '+w.project,rows:[['قطر mm','خالص kg','سفارش kg','طول m','قطعه','معادل شاخه'],...sum.map(r=>[r.diameter,r.kg,r.orderKg,r.length??'',r.pieces??'',r.equivalentBars??''])]})}
 if(figures.length){let name='نشان شکل‌های CAD';while(out.some(s=>s.name.toLowerCase()===name.toLowerCase()))name+=' ۱';out.push({name,report:true,title:name,rows:[['شیت','سلول خروجی','سلول مبدأ','نام شکل','Handle','نقشه',...(figures.some(r=>r.length>6)?['هشدار هندسه']:[])],...figures]})}
 if([w.project,w.title,w.location,w.reference,w.floor,w.workArea,w.structure,w.drawingRevision].some(Boolean)){let name='مشخصات متره';while(out.some(s=>s.name.toLowerCase()===name.toLowerCase()))name+=' ۱';out.push({name,report:true,title:name,rows:[['شرح','مقدار'],['پروژه',w.project],['عنوان',w.title],['بلوک / محل',w.location],['مرجع نقشه',w.reference],['طبقه',w.floor??''],['محل اجرا',w.workArea??''],['نوع سازه',w.structure??''],['ویرایش نقشه',w.drawingRevision??'']]})}
 if(new Set(out.map(s=>s.name.toLowerCase())).size!==out.length)throw Error('نام شیت خروجی تکراری');return {w,out}}

// Print/export report: one worksheet, same sections, same values, same styles in all destinations.
// Formula references are relocated only when their target is inside the copied block;
// references to omitted blank cells or unsupported formulas become the evaluated value.
function relocate(formula,offset,rows,cols){
 let valid=true;
 const value=formula.replace(/"(?:[^"]|"")*"|(\$?[A-Z]{1,2})(\$?)([1-9]\d{0,3})(?![\w(])/gi,(all,c,abs,r)=>{
  if(!c)return all;let coord;try{coord=g.pos(c+abs+r)}catch{valid=false;return all}
  if(coord[0]>=rows||coord[1]>=cols){valid=false;return all}
  return c+abs+(Number(r)+offset);
 });
 return valid?value:null;
}
function unifiedReport(raw){
 const {w,out}=separateSheets({...raw,summary:[]}),selected=raw.sheets??w.sheets.map(s=>s.name);
 const detail=out.filter(s=>s.grid),sum=raw.summary??[],width=Math.max(8,...detail.map(s=>Math.max(...s.rows.map(r=>r.length))));
 if(!Array.isArray(sum)||sum.length>100||sum.some(r=>![r.diameter,r.kg,r.orderKg].every(Number.isFinite)||r.diameter<=0||r.kg<0||r.orderKg<r.kg))throw Error('خلاصه نامعتبر');
 if(new Set(detail.map(d=>Boolean(d.rtl))).size>1)throw Error('جهت شیت‌های انتخابی متفاوت است؛ برای حفظ ترتیب ستون‌ها، شیت‌های هم‌جهت را جداگانه خروجی بگیرید.');
 const sheet={name:'گزارش متره میلگرد',rows:[],grid:true,unified:true,formulaErrors:{count:detail.reduce((n,d)=>n+(d.formulaErrors?.count||0),0),examples:detail.flatMap(d=>d.formulaErrors?.examples||[]).slice(0,10)},rtl:detail.length>0&&detail.every(d=>d.rtl===true),styles:{},merges:[],figures:{},formulas:{},widths:{},heights:{},orientation:raw.orientation,paper:raw.paper};
 const reportFont=validFamily(raw.font)?raw.font:'Tahoma';
 const base={font:reportFont,size:11,align:'center',vertical:'middle',wrap:true,color:'#1d1c1a',fill:'#ffffff',border:true};
 for(let c=0;c<width;c++)sheet.widths[c]=Math.max(100,Math.min(240,Math.max(...detail.map(d=>d.widths?.[c]||120))));
 function addRow(values,style={}){
  const r=sheet.rows.length;sheet.rows.push(Array.from({length:width},(_,c)=>values[c]??''));
  for(let c=0;c<width;c++)sheet.styles[r+','+c]={...base,...(r%2?{fill:'#fbfaf8'}:{}),...style};
  sheet.heights[r]=Math.min(180,Math.max(30,...values.map((v,c)=>Math.ceil(String(v??'').length/Math.max(8,Math.floor(sheet.widths[c]/9)))*18)));
  return r;
 }
 function heading(label,main=false){
  const r=addRow([label],{bold:true,fill:main?'#4b5bd6':'#eef0ff',color:main?'#ffffff':'#1d1c1a'});sheet.merges.push([r,0,r,width-1]);sheet.heights[r]=main?38:30;
 }
 function metadata(title){
  heading('دفتر فنی | '+(title||w.title||'متره میلگرد'),true);
  const fields=[['پروژه',w.project],['عنوان',w.title],['محل',w.location],['مرجع نقشه',w.reference]];
  const r=addRow([],{fill:'#fbfaf8'});let start=0;
  const pairs=sheet.rtl?fields:fields.slice().reverse();
  for(const [i,[label,value]] of pairs.entries()){
   const end=Math.floor((i+1)*width/pairs.length)-1,tag=sheet.rtl?start:end,a=sheet.rtl?start+1:start,z=sheet.rtl?end:end-1;
   sheet.rows[r][tag]=label;sheet.styles[r+','+tag].bold=true;sheet.rows[r][a]=value||'';if(z>a)sheet.merges.push([r,a,r,z]);start=end+1;
  }
  if([w.floor,w.workArea,w.structure,w.drawingRevision].some(Boolean))addRow(['طبقه',w.floor,'محل اجرا',w.workArea,'نوع سازه',w.structure,'ویرایش',w.drawingRevision]);
 }
 const snapshot=w.quickSnapshot;
 const typed=snapshot?.reportRows;
 if(typed!==undefined){
  const original=w.sheets[0];
  if(!Array.isArray(typed)||typed.length!==original.cells.length||typed.some((row,r)=>!Array.isArray(row)||row.length!==original.cells[r].length||row.some((v,c)=>!(typeof v==='string'||typeof v==='number'&&Number.isFinite(v))||String(v)!==original.cells[r][c])))throw Error('داده گزارش سرانگشتی با نسخه ذخیره‌شده سازگار نیست');
 }
 if(snapshot&&!typed&&!raw.range&&Array.isArray(snapshot.rows)&&snapshot.rows.length){
  metadata(w.title);heading('ریز متره ثبت‌شده سرانگشتی');
  addRow(['شرح','قطر mm','روش','وزن kg/m²','وزن کل kg','طول کل m'],{bold:true,fill:'#eef0ff'});
  const safe=v=>typeof v==='number'&&Number.isFinite(v)?v:typeof v==='string'?v:'';
  for(const v of snapshot.rows)addRow([v?.name,v?.size,v?.method,v?.m2,v?.total,v?.lenTotal].map(safe));
  if(Array.isArray(snapshot.auxiliary)&&snapshot.auxiliary.length){heading('مصالح جانبی ثبت‌شده');addRow(['شرح','واحد','مقدار در m²','مقدار کل','ملاحظات'],{bold:true,fill:'#eef0ff'});for(const v of snapshot.auxiliary)addRow([v?.name,v?.unit,v?.qty,v?.total,v?.note].map(safe))}
  if(Array.isArray(snapshot.spacers)&&snapshot.spacers.length){heading('اسپیسر ثبت‌شده');addRow(['شرح','نوع','ارتفاع mm','تعداد خالص','تعداد کل','قیمت تومان','هزینه تومان'],{bold:true,fill:'#eef0ff'});for(const v of snapshot.spacers)addRow([v?.name,v?.type,v?.h,v?.raw,v?.total,v?.price,v?.cost].map(safe))}
  if(snapshot.coupler&&Object.keys(snapshot.coupler).length){heading('کوپلر ثبت‌شده');addRow(['تعداد خالص','تعداد کل','قیمت تومان','هزینه تومان'],{bold:true,fill:'#eef0ff'});addRow([snapshot.coupler.base,snapshot.coupler.count,snapshot.coupler.price,snapshot.coupler.cost].map(safe))}
 }else for(const d of detail){
  metadata(w.title||d.name);heading('ریز متره | '+d.name);
  const offset=sheet.rows.length,columns=Math.max(...d.rows.map(r=>r.length));
  for(const [r,row] of d.rows.entries()){
   const values=typed&&!raw.range?row.map((v,c)=>typed[r]?.[c]??v):row;
   const nr=addRow(values);
   sheet.heights[nr]=Math.max(sheet.heights[nr],d.heights?.[r]||0);
   for(let c=0;c<row.length;c++){
    const k=r+','+c,nk=nr+','+c,st=d.styles?.[k]||{};
    sheet.styles[nk]={...sheet.styles[nk],...st,font:st.font||reportFont,size:st.size||11,align:'center',vertical:'middle',wrap:true};
    if(d.figures?.[k])sheet.figures[nk]=d.figures[k];
    if(d.formulas?.[k]){const f=relocate(d.formulas[k],offset,d.rows.length,columns);if(f)sheet.formulas[nk]=f}
   }
  }
  for(const m of d.merges||[])sheet.merges.push([m[0]+offset,m[1],m[2]+offset,m[3]]);
 }
 // CAD audit stays in the saved workbook model, not the user-facing report.
 // Summary is stored in the library and displayed only on demand, never appended to a report.
 // Merged ranges have only their outside edges, while the report frame and headings are heavier.
 const last=sheet.rows.length-1,owners=new Map();
 const label=r=>(sheet.rows[r]||[]).map(v=>String(v??'').replace(/[‌‍]/g,' ').trim());
 const footer=r=>isTakeoffTotal(sheet.rows[r]);
 sheet.keepTotalsTogether=sheet.rows.some((row,r)=>r>0&&isTakeoffTotal(row)&&footer(r-1));
 const total=r=>label(r).some(v=>/^وزن\s*کل\s*(?:\(|$)|^grand\s*total/i.test(v));
 const footerSplits=new Map();
 for(let rr=0;rr<=last;rr++)if(footer(rr)){
  const m=sheet.merges.find(v=>v[0]===rr&&v[2]===rr&&v[1]===0&&v[3]<width-1);if(m)footerSplits.set(rr,m[3]+1);
 }
 const headings=new Set(sheet.merges.filter(m=>m[0]===m[2]&&m[1]===0&&m[3]===width-1&&/^(?:دفتر فنی|ریز متره|مصالح جانبی|اسپیسر|کوپلر|مراجع شکل)/.test(String(sheet.rows[m[0]][0]))).map(m=>m[0]));
 for(const m of sheet.merges)for(let rr=m[0];rr<=m[2];rr++)for(let cc=m[1];cc<=m[3];cc++)owners.set(rr+','+cc,m);
 for(let rr=0;rr<=last;rr++)for(let cc=0;cc<width;cc++){
  const k=rr+','+cc,st=sheet.styles[k],m=owners.get(k),outer={top:rr===0||headings.has(rr)||footer(rr)&&!footer(rr-1)||total(rr),bottom:rr===last||headings.has(rr+1)||!footer(rr)&&footer(rr+1)||total(rr),left:cc===0||cc===footerSplits.get(rr),right:cc===width-1||cc+1===footerSplits.get(rr)};
  st.border=true;delete st.borders;
  st.borderEdges=Object.fromEntries(Object.entries(outer).map(([side,frame])=>{
   const boundary=!m||(side==='top'?rr===m[0]:side==='bottom'?rr===m[2]:side==='left'?cc===m[1]:cc===m[3]);
   return [side,!boundary?'none':frame?'medium':'thin'];
  }));
  if(m&&(rr!==m[0]||cc!==m[1])){const master=sheet.styles[m[0]+','+m[1]];st.fill=master.fill;st.color=master.color}
 }
 return {w,out:[sheet]};
}
function exportSheets(raw){return raw.unified===true?unifiedReport(raw):separateSheets(raw)}

function formatExportValue(value,st={}){
 if(typeof value!=='number'||!Number.isFinite(value)||st.format==='text')return String(value??'');
 const places=Math.min(2,Math.max(0,Number.isInteger(st.decimals)?st.decimals:2)),fixed=st.format==='number'||st.format==='percent';
 return (st.format==='percent'?value*100:value).toLocaleString('en-US',{minimumFractionDigits:fixed?places:0,maximumFractionDigits:places,useGrouping:st.format==='percent'?false:st.format==='number'?st.thousands!==false:true})+(st.format==='percent'?'%':'');
}
function figureMarkup(list=[],unified=false){
 const shapes=list.filter(f=>f.geometry),aspect=shapes[0]?.geometry.aspect;
 const svg=shapes.length?'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+1000*aspect+' 1000" aria-label="CAD shape" style="display:block;width:100%;max-height:85px">'+shapes.flatMap(f=>f.geometry.paths.map(p=>'<polyline points="'+p.map(([x,y])=>(x*1000*aspect)+','+(y*1000)).join(' ')+'" fill="none" stroke="#1d1c1a" stroke-width="1.5" vector-effect="non-scaling-stroke"/>')).join('')+'</svg>':'';
 return svg+(!unified&&list.some(f=>!f.geometry)?'<small style="display:block">هندسه در دسترس نیست</small>':'');
}
function renderGridPdf(raw,prepared){
 const {w,out}=prepared||exportSheets(raw),maxCols=raw.paper==='A3'?(raw.orientation==='portrait'?11:16):(raw.orientation==='portrait'?8:12);
 const body=out.flatMap(s=>{
  const width=Math.max(...s.rows.map(row=>row.length)),allMerges=s.merges||[],repeatTitles=new Map(),covered=new Set(),starts=new Map();
  const merges=allMerges.filter(m=>{if(s.unified&&m[0]===m[2]&&m[1]===0&&m[3]===width-1&&!s.figures?.[m[0]+',0']){repeatTitles.set(m[0],m);return false}return true});
  for(const m of merges){starts.set(m[0]+','+m[1],m);for(let r=m[0];r<=m[2];r++)for(let c=m[1];c<=m[3];c++)if(r!==m[0]||c!==m[1])covered.add(r+','+c)}
  const bands=[];for(let start=0;start<width;){let end=Math.min(start+maxCols,width);if(end<width){while(end>start&&merges.some(m=>m[1]<end&&m[3]>=end))end--;if(end===start){end=Math.min(start+maxCols,width);while(merges.some(m=>m[1]<end&&m[3]>=end))end++;}}bands.push([start,end]);start=end;}
  return bands.map(([start,end])=>{
   const rows=s.rows.map((row,r)=>{if(repeatTitles.has(r)){const st=s.styles?.[r+',0']||{};return '<tr><td colspan="'+(end-start)+'" style="border:2px solid #474747;font-weight:bold;background:'+(st.fill||'#eef0ff')+';color:'+(st.color||'#1d1c1a')+';font-family:'+esc(JSON.stringify(st.font||'Tahoma'))+'">'+esc(row[0])+'</td></tr>'}return '<tr>'+Array.from({length:end-start},(_,offset)=>{
    const c=start+offset,k=r+','+c;if(covered.has(k))return '';const m=starts.get(k),st=s.styles?.[k]||{},attr=m?' rowspan="'+(m[2]-r+1)+'" colspan="'+(m[3]-c+1)+'"':'';
    const styles=[st.bold?'font-weight:bold':'',st.italic?'font-style:italic':'',st.underline?'text-decoration:underline':'',st.color?'color:'+st.color:'',st.fill?'background:'+st.fill:'',st.align?'text-align:'+st.align:'',st.direction?'direction:'+st.direction:'',st.vertical?'vertical-align:'+st.vertical:'',st.size?'font-size:'+st.size+(s.unified?'pt':'px'):'',st.font?'font-family:'+JSON.stringify(st.font):'',st.border===false?'border-color:transparent':'',...Object.entries(st.borderEdges||{}).map(([side,v])=>{const end=m?s.styles?.[(side==='bottom'?m[2]:m[0])+','+(side==='right'?m[3]:m[1])]?.borderEdges?.[side]||v:v;return 'border-'+side+':'+(end==='medium'?'2px':'1px')+' solid '+(end==='none'?'transparent':'#474747')})].filter(Boolean).join(';');
    const value=formatExportValue(row[c],st);
    return '<td'+attr+(st.direction?'':' dir="auto"')+' style="'+esc(styles)+'">'+esc(value)+figureMarkup(s.figures?.[k],s.unified)+'</td>';
   }).join('')+'</tr>'});
   const repeat=(s.report||raw.repeatHeader===true)&&!merges.some(m=>m[0]===0&&m[2]>0);
   const header=repeat?'<thead>'+rows.shift()+'</thead>':'';
   const groups=[];
   for(let i=0;i<rows.length;i++){
    const r=i+(repeat?1:0),footer=s.unified&&Boolean(isTakeoffTotal(s.rows[r]));
    const previous=groups.at(-1);
    if(!previous||previous.footer!==footer&&!merges.some(m=>m[0]<r&&m[2]>=r))groups.push({footer,rows:[]});
    groups.at(-1).rows.push(rows[i]);
   }
   const tbody=groups.map(group=>'<tbody'+(group.footer?' class="takeoff-totals"':'')+'>'+group.rows.join('')+'</tbody>').join('');
   const label=bands.length>1?' — '+g.col(start)+' تا '+g.col(end-1):'';
   return '<section>'+(s.unified&&!label?'':'<h2>'+esc(s.name+label)+'</h2>')+'<table dir="'+(s.rtl===false?'ltr':'rtl')+'">'+(s.unified?'<colgroup>'+Array.from({length:end-start},(_,i)=>'<col style="width:'+((s.widths[start+i]||120)/Array.from({length:end-start},(_,j)=>s.widths[start+j]||120).reduce((a,b)=>a+b,0)*100).toFixed(4)+'%"/>').join('')+'</colgroup>':'')+header+tbody+'</table></section>';
  });
 }).join('');
 return '<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>body{font:11pt Tahoma,sans-serif;color:#1d1c1a}h1{font-size:21px;background:#4b5bd6;color:white;padding:12px}h2{font-size:15px}table{width:100%;table-layout:fixed;border-collapse:collapse}td{border:1px solid #d6d3cd;padding:4px;white-space:pre-wrap;overflow-wrap:anywhere;vertical-align:middle;text-align:center}thead{display:table-header-group;background:#eef0ff;font-weight:bold}tr,.takeoff-totals{break-inside:avoid}section+section{break-before:page}</style>'+(raw.unified===true?'':'<h1>دفتر فنی | '+esc(w.title||'متره دقیق')+'</h1><p>'+esc(w.project)+' | '+esc(w.location)+' | '+esc(w.reference)+'</p>')+body+'</html>';
}
function gridHandlers(win){
 const {app,dialog,clipboard,session,WebContentsView}=require('electron');let busy=false;
 return new Map([
 ['grid-output-setting',setting],
 ['grid-clipboard',p=>gridClipboard(p,clipboard)],
 ['grid-preview-xlsx',async raw=>{if(!raw||Buffer.byteLength(JSON.stringify(raw))>128*1024*1024)throw Error('Preview limit');const c=await fontLibrary().get();return exportSheets({...raw,font:c.defaultFont}).out}],
 ['grid-export',async raw=>{if(busy)return {status:'busy'};busy=true;let view;try{if(!raw||Buffer.byteLength(JSON.stringify(raw))>384*1024*1024||!['xlsx','pdf','json'].includes(raw.type))throw Error('Invalid export');
 const fontService=fontLibrary(),catalog=await fontService.get();raw={...raw,font:catalog.defaultFont};
 const name=raw.type==='json'?'rebar-library-backup.json':'rebar-takeoff.'+raw.type;
 const report=raw.type==='json'?null:exportSheets(raw);if(report){const count=report.out.reduce((n,s)=>n+(s.formulaErrors?.count||0),0);if(count){const examples=report.out.flatMap(s=>s.formulaErrors?.examples||[]).slice(0,10);const confirm=await dialog.showMessageBox(win,{type:'warning',title:'خطای فرمول در گزارش',message:count+' سلول دارای خطای محاسباتی است؛ مقادیر خطا ممکن است به‌صورت متن صادر شوند.',detail:examples.join('\n'),buttons:['بازگشت و اصلاح','صدور با وجود خطا'],defaultId:0,cancelId:0});if(confirm.response!==1)return {status:'cancelled'}}}
 if(raw.type==='pdf'){const families=[raw.font,...report.out.flatMap(s=>Object.values(s.styles||{}).map(st=>st.font)).filter(Boolean)],css=await fontService.css(families),html=renderGridPdf(raw,report).replace('</style>',css+'</style>'),ses=session.fromPartition('dm-grid-report');ses.setPermissionCheckHandler(()=>false);ses.setPermissionRequestHandler((_w,_p,cb)=>cb(false));ses.webRequest.onBeforeRequest((req,cb)=>cb({cancel:!(req.url.startsWith('data:text/html;base64,')||/^data:font\/(ttf|otf);base64,/.test(req.url))}));view=new WebContentsView({webPreferences:{session:ses,sandbox:true,nodeIntegration:false,javascript:false}});await view.webContents.loadURL('data:text/html;base64,'+Buffer.from(html).toString('base64'));const pdf=await view.webContents.printToPDF({pageSize:raw.paper==='A3'?'A3':'A4',landscape:raw.orientation!=='portrait',printBackground:true,margins:{top:.4,bottom:.4,left:.4,right:.4}});return await showPdfPreview(win,pdf,name)}
 let bytes;if(raw.type==='xlsx')bytes=buildExactXlsx(report.out);else{lib.workbook(raw.workbook);bytes=Buffer.from(JSON.stringify({version:1,workbook:raw.workbook,records:raw.records,legacy:raw.legacy},null,2),'utf8')}
 const result=await dialog.showSaveDialog(win,{title:'ذخیره خروجی',defaultPath:path.join(app.getPath('documents'),name),filters:[{name:raw.type.toUpperCase(),extensions:[raw.type]}]});if(result.canceled||!result.filePath)return {status:'cancelled'};if(path.extname(result.filePath).toLowerCase()!=='.'+raw.type)throw Error('پسوند نامعتبر');await require('./atomic-output.cjs').writeAtomic(result.filePath,bytes);const openError=await openProduced(result.filePath);return {status:'done',openError}
 }finally{if(view&&!view.webContents.isDestroyed())view.webContents.close();busy=false}}],
 ['grid-excel-parts',bytes=>require('./excel-file.cjs').excelParts(bytes)],
 ['grid-read-json',async()=>{const r=await dialog.showOpenDialog(win,{title:'انتخاب فایل جدول یا پشتیبان',properties:['openFile'],filters:[{name:'JSON',extensions:['json']}]});if(r.canceled||!r.filePaths.length)return null;const p=r.filePaths[0],st=await fs.stat(p);if(!st.isFile()||st.size>384*1024*1024||path.extname(p).toLowerCase()!=='.json')throw Error('فایل نامعتبر');const raw=decodeCadJson(await fs.readFile(p));if(raw.native||raw.lines)return {cad:true,drawing:path.basename(p),...readCadTable(raw)};return raw}]
 ])
}
module.exports={gridHandlers,exportSheets,renderGridPdf,formatExportValue};
