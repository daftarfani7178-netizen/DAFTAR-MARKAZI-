'use strict';
const {readOfficeZip}=require('./office-font.cjs');
// Only the XML needed for a worksheet is returned. No external relationships,
// macros, arbitrary disk paths or active content are loaded.
function excelParts(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.byteLength>32*1024*1024)throw Error('فایل Excel بیش از حد بزرگ یا نامعتبر است');
 const entries=readOfficeZip(bytes);
 if(!entries.some(e=>e.name==='xl/workbook.xml'))throw Error('فقط فایل XLSX معتبر');
 if(entries.some(e=>/^xl\/(?:vbaproject[^/]*\.bin$|macrosheets\/|activex\/|embeddings\/)/i.test(e.name)))
  throw Error('ورود فایل Excel دارای ماکرو یا شیء اجرایی پشتیبانی نمی‌شود.');
 return Object.fromEntries(entries.filter(e=>/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|styles\.xml|sharedStrings\.xml|worksheets\/[\w.-]+\.xml|theme\/theme\d+\.xml)$/.test(e.name)).map(e=>[e.name,e.data.toString('utf8')]));
}
function readExcelFile(parts,g,Parser=DOMParser,{cachedOnly=false}={}){
 const parser=new Parser(),get=name=>{const xml=parts[name];if(typeof xml!=='string'||/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('ساختار XML فایل Excel نامعتبر است');const d=parser.parseFromString(xml,'application/xml');if(d.doctype||d.getElementsByTagName('parsererror').length)throw Error('فایل Excel قابل خواندن نیست');return d};
 const all=(p,n)=>Array.from(p?.getElementsByTagNameNS('*',n)||[]),children=p=>Array.from(p?.childNodes||[]).filter(e=>e.nodeType===1),child=(p,n)=>children(p).find(e=>e.localName===n),a=(p,n)=>p?.getAttribute(n),txt=p=>all(p,'t').map(e=>e.textContent).join('');
 const wb=get('xl/workbook.xml'),rels=get('xl/_rels/workbook.xml.rels'),relations=new Map(all(rels,'Relationship').map(e=>[a(e,'Id'),e]));
 const shared=parts['xl/sharedStrings.xml']?all(get('xl/sharedStrings.xml'),'si').map(txt):[];
 const sx=parts['xl/styles.xml']?get('xl/styles.xml'):null,styles=children(all(sx,'cellXfs')[0]),fonts=children(all(sx,'fonts')[0]),fills=children(all(sx,'fills')[0]),borders=children(all(sx,'borders')[0]);
 const formats=new Map([[1,'0'],[2,'0.00'],[3,'#,##0'],[4,'#,##0.00'],[9,'0%'],[10,'0.00%'],[49,'@']]);
 for(const n of all(sx,'numFmt'))formats.set(Number(a(n,'numFmtId')),a(n,'formatCode'));
 const themeDoc=parts['xl/theme/theme1.xml']?get('xl/theme/theme1.xml'):null,scheme=all(themeDoc,'clrScheme')[0],themeNames=['lt1','dk1','lt2','dk2','accent1','accent2','accent3','accent4','accent5','accent6','hlink','folHlink'];
 const indexed=['000000','FFFFFF','FF0000','00FF00','0000FF','FFFF00','FF00FF','00FFFF','000000','FFFFFF','FF0000','00FF00','0000FF','FFFF00','FF00FF','00FFFF','800000','008000','000080','808000','800080','008080','C0C0C0','808080','9999FF','993366','FFFFCC','CCFFFF','660066','FF8080','0066CC','CCCCFF','000080','FF00FF','FFFF00','00FFFF','800080','800000','008080','0000FF','00CCFF','CCFFFF','CCFFCC','FFFF99','99CCFF','FF99CC','CC99FF','FFCC99','3366FF','33CCCC','99CC00','FFCC00','FF9900','FF6600','666699','969696','003366','339966','003300','333300','993300','993366','333399','333333'];
 function color(n){if(!n)return;let raw=a(n,'rgb');if(!raw&&a(n,'indexed')!==null)raw=indexed[Number(a(n,'indexed'))];if(!raw&&a(n,'theme')!==null){const v=children(child(scheme,themeNames[Number(a(n,'theme'))]))[0];raw=a(v,'val')||a(v,'lastClr')}
  if(!/^(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(raw||''))return;raw=raw.slice(-6);const tint=Number(a(n,'tint')||0);if(Number.isFinite(tint)&&Math.abs(tint)<=1&&tint!==0)raw=[0,2,4].map(i=>{const v=parseInt(raw.slice(i,i+2),16);return Math.round(tint<0?v*(1+tint):v+(255-v)*tint).toString(16).padStart(2,'0')}).join('');return '#'+raw}
 const cache=new Map();
 function style(id){if(cache.has(id))return {...cache.get(id)};const x=styles[id],f=fonts[Number(a(x,'fontId'))],fill=fills[Number(a(x,'fillId'))],border=borders[Number(a(x,'borderId'))],align=child(x,'alignment'),out={};
  const family=a(child(f,'name'),'val'),size=Math.round(Number(a(child(f,'sz'),'val')));if(family)out.font=family;if(size)out.size=size;
  for(const [tag,key] of [['b','bold'],['i','italic'],['u','underline']])if(child(f,tag)&&!['0','false'].includes(a(child(f,tag),'val')))out[key]=true;
  const fg=color(child(f,'color')),pattern=child(fill,'patternFill'),bg=a(pattern,'patternType')==='solid'?color(child(pattern,'fgColor')):null;if(fg)out.color=fg;if(bg)out.fill=bg;
  if(border){const sides=['top','right','bottom','left'].filter(side=>{const v=a(child(border,side),'style');return v&&v!=='none'});if(sides.length)out.borders=sides}
  const h=a(align,'horizontal'),v=a(align,'vertical');if(['left','center','right'].includes(h))out.align=h;if(['top','center','bottom'].includes(v))out.vertical=v==='center'?'middle':v;if(a(align,'wrapText')==='1')out.wrap=true;
  if(['1','2'].includes(a(align,'readingOrder')))out.direction=a(align,'readingOrder')==='1'?'ltr':'rtl';
  const fmt=formats.get(Number(a(x,'numFmtId')));if(fmt==='@')out.format='text';else{const m=/^(0|#,##0)(?:\.([0#]{1,8}))?(%)?$/.exec(fmt||'');if(m){out.format=m[3]?'percent':'number';out.decimals=m[2]?.length||0;out.thousands=m[1].includes(',')}}
  cache.set(id,out);return {...out}
 }
 const sheets=[],sourceSheets=all(wb,'sheet');if(!sourceSheets.length||sourceSheets.length>30)throw Error('حداکثر ۳۰ شیت Excel قابل ورود است.');
 for(const source of sourceSheets){
  const id=Array.from(source.attributes).find(e=>e.localName==='id')?.value,rel=relations.get(id),target=a(rel,'Target');if(!target||a(rel,'TargetMode')==='External')throw Error('مسیر شیت Excel نامعتبر');
  const name=target.startsWith('/')?target.slice(1):'xl/'+target;if(!/^xl\/worksheets\/[\w.-]+\.xml$/.test(name)||!parts[name])throw Error('مسیر شیت Excel پشتیبانی نمی‌شود.');
  const d=get(name),data=new Map(),merges=[],cellStyles={},widths={},heights={},formulas=[],sharedFormulas=new Map();let maxR=0,maxC=0,warnings=0,cachedFormulaCount=0;
  for(const c of all(d,'c')){
   const ref=a(c,'r');let pos;try{pos=g.pos(ref)}catch{throw Error('ابعاد شیت '+a(source,'name')+' بیش از ظرفیت برنامه است.')}
   const [r,col]=pos,k=r+','+col;if(data.has(k))throw Error('سلول Excel تکراری');
   const type=a(c,'t'),value=child(c,'v')?.textContent,formula=child(c,'f'),st=style(Number(a(c,'s')||0));let text='';
   if(type==='s'){const i=Number(value);if(!Number.isInteger(i)||i<0||i>=shared.length)throw Error('رشته اشتراکی نامعتبر');text=shared[i]}else if(type==='inlineStr')text=txt(c);else if(type==='b')text=value==='1'?'TRUE':'FALSE';else text=value??'';
   if((!type||type==='n')&&text!==''&&Number.isFinite(Number(text))){st.numeric=true;text=String(Number(text))}else if(/^\s*[=+\-\d]/.test(text))st.format='text';
   if(formula&&cachedOnly){
    // Warehouse import accepts only a stored numeric result, never evaluates a formula.
    // Shared formula followers may have an empty <f/> but must have their own cache.
    if((type&&type!=='n')||value==null||!String(value).trim()||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(String(value).trim())||!Number.isFinite(Number(value)))throw Error('نتیجه ذخیره‌شده فرمول در '+a(source,'name')+'!'+ref+' معتبر نیست؛ در Excel محاسبه مجدد و ذخیره کنید.');
    cachedFormulaCount++;
   }
   if(formula&&!cachedOnly){const fs=formula.textContent,kind=a(formula,'t'),si=a(formula,'si');if(kind==='shared'&&fs)sharedFormulas.set(si,{fs,r,col});formulas.push({r,col,k,formula:fs,kind,si,cached:text})}
   data.set(k,text);if(Object.keys(st).length)cellStyles[k]=st;maxR=Math.max(maxR,r);maxC=Math.max(maxC,col);
  }
  for(const m of all(d,'mergeCell')){const [x,y]=String(a(m,'ref')).split(':').map(g.pos);merges.push([...x,...y]);maxR=Math.max(maxR,y[0]);maxC=Math.max(maxC,y[1])}
  for(const col of all(d,'col')){const start=Number(a(col,'min'))-1,end=Number(a(col,'max'))-1,px=Number(a(col,'width'))*7+5;if(start<0||end<start||!Number.isFinite(px))continue;for(let c=start;c<=Math.min(end,maxC);c++)widths[c]=Math.max(40,Math.min(600,px))}
  for(const row of all(d,'row')){const i=Number(a(row,'r'))-1,px=Number(a(row,'ht'))*4/3;if(i>=0&&i<=maxR&&px>0)heights[i]=Math.max(20,Math.min(300,px))}
  const cells=Array.from({length:maxR+1},(_,r)=>Array.from({length:maxC+1},(_,c)=>data.get(r+','+c)??''));
  const safeFormula=src=>{if(!src||src.length>1000||/[!@\[\]]/.test(src.replace(/"(?:[^"]|"")*"/g,'')))return false;let ok=true;const syntax=src.replace(/"(?:[^"]|"")*"|\$?[A-Z]{1,2}\$?[1-9]\d{0,3}(?![\w(])|\b(?:SUM|COUNT|AVERAGE|MIN|MAX|ROUND|IF|SUMIF)(?=\s*\()/gi,(v)=>{if(v.startsWith('"')||v.endsWith('(')||/^[A-Z_]+$/i.test(v))return '';try{const [r,c]=g.pos(v);if(r>maxR||c>maxC)ok=false}catch{ok=false}return ''});return ok&&!/[^0-9.,eE+*/^():<>=\s%-]/.test(syntax)};
  for(const f of formulas){let formula=f.formula;if(f.kind==='shared'&&!formula){const base=sharedFormulas.get(f.si);if(base)formula=g.shiftFormula('='+base.fs,f.r-base.r,f.col-base.col).slice(1)}
   if((!f.kind||f.kind==='normal'||f.kind==='shared')&&safeFormula(formula)){cells[f.r][f.col]='='+formula;delete (cellStyles[f.k]??={}).format}else{warnings++;if(f.cached==='')cells[f.r][f.col]='#N/A';else if(cells[f.r][f.col].startsWith('='))(cellStyles[f.k]??={}).format='text'}
  }
  const sh=g.validateSheet({...g.sheet(a(source,'name')),cells,merges,styles:cellStyles,widths,heights,rtl:a(all(d,'sheetView')[0],'rightToLeft')==='1'});
  if(all(d,'drawing').length)warnings++;
  sheets.push({sheet:sh,warnings,hasDrawing:all(d,'drawing').length>0,...(cachedOnly?{cachedFormulaCount}:{})});
 }
 return sheets;
}
module.exports={excelParts,readExcelFile};
