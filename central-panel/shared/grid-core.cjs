'use strict';
function createGrid(){
 const R=2500,C=200,L=4000,MAX=32*1024*1024;
 const col=n=>{let s='';for(n++;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s};
 const address=(r,c)=>col(c)+(r+1);
 const pos=s=>{const m=/^\$?([A-Z]{1,2})\$?([1-9]\d{0,3})$/i.exec(s);if(!m)throw Error('#REF!');let c=0;for(const x of m[1].toUpperCase())c=c*26+x.charCodeAt(0)-64;const r=Number(m[2])-1;if(r>=R||c>C)throw Error('#REF!');return [r,c-1]};
 const text=v=>{if(typeof v!=='string'||v.length>L||v.includes('\0'))throw Error('سلول نامعتبر یا طولانی');return v};
 const empty=(r=30,c=12)=>Array.from({length:r},()=>Array(c).fill(''));
 function matrix(a){if(!Array.isArray(a)||!a.length||a.length>R||a.some(r=>!Array.isArray(r)||r.length>C))throw Error('حداکثر ۲۵۰۰ سطر و ۲۰۰ ستون');const w=Math.max(1,...a.map(r=>r.length));const b=a.map(r=>Array.from({length:w},(_,i)=>text(r[i]??'')));if(JSON.stringify(b).length>MAX)throw Error('حجم جدول زیاد است');return b}
 function parseTSV(s){if(typeof s!=='string'||s.length>MAX)throw Error('متن بیش از حد بزرگ');s=s.replace(/^\ufeff/,'');let rows=[],row=[],v='',q=false,closed=false;const push=()=>{row.push(text(v));v='';closed=false;if(row.length>C)throw Error('ستون زیاد')};const line=()=>{push();rows.push(row);row=[];if(rows.length>R)throw Error('سطر زیاد')};
 for(let i=0;i<s.length;i++){const ch=s[i];if(q){if(ch==='"'){if(s[i+1]==='"'){v+='"';i++}else{q=false;closed=true}}else v+=ch;continue}if(ch==='\t'){push();continue}if(ch==='\n'||ch==='\r'){if(ch==='\r'&&s[i+1]==='\n')i++;line();continue}if(closed)throw Error('نقل‌قول نامعتبر');if(ch==='"'&&!v){q=true;continue}v+=ch}if(q)throw Error('نقل‌قول باز');if(!/[\r\n]$/.test(s)||row.length||v||closed||!rows.length)line();return matrix(rows)}
 const tsv=a=>a.map(r=>r.map(v=>/[\t\r\n"]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v).join('\t')).join('\r\n');
 function clipboardTable(plain,html=''){
  const cells=parseTSV(plain),merges=[],styles={};
  if(typeof html!=='string'||html.length>MAX||!/<meta\s+name\s*=\s*["']?ProgId["']?\s+content\s*=\s*["']?Excel\.Sheet/i.test(html))return {cells,merges,styles};
  const table=/<table\b[^>]*>([\s\S]*?)<\/table\s*>/i.exec(html)?.[1];if(!table)return {cells,merges,styles};
  const rows=[...table.matchAll(/<tr(?:\s[^>]*)?>([\s\S]*?)<\/tr\s*>/gi)],covered=new Set();
  const span=(tag,name)=>{const n=Number(new RegExp('\\s'+name+'\\s*=\\s*["\']?(\\d+)','i').exec(tag)?.[1]||1);if(!Number.isSafeInteger(n)||n<1||n>R)throw Error('ادغام Excel نامعتبر');return n};
  let height=Math.max(cells.length,rows.length),width=Math.max(cells[0].length,[...table.matchAll(/<col\b[^>]*>/gi)].reduce((total,[tag])=>total+span(tag,'span'),0));
  if(height>R||width>C)throw Error('محدودهٔ Excel از ظرفیت جدول بیشتر است.');
  for(let r=0;r<rows.length;r++){let c=0;for(const [tag] of rows[r][1].matchAll(/<t[dh]\b[^>]*>/gi)){
   while(covered.has(r+','+c))c++;
   const h=span(tag,'rowspan'),w=span(tag,'colspan');if(r+h>R||c+w>C)throw Error('محدودهٔ Excel از ظرفیت جدول بیشتر است.');
   if(h>1||w>1){merges.push([r,c,r+h-1,c+w-1]);for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++){const key=y+','+x;if(covered.has(key))throw Error('ادغام Excel همپوشانی دارد');if(y!==r||x!==c)covered.add(key)}}
   const inline=/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag),css=inline?.[1]||inline?.[2]||'',st={};
   for(const [property,key] of [['background-color','fill'],['color','color']]){const m=new RegExp('(?:^|;)\\s*'+property+'\\s*:\\s*(#[0-9a-f]{6})\\s*(?:;|$)','i').exec(css);if(m)st[key]=m[1]}
   if(/(?:^|;)\s*font-weight\s*:\s*(bold|700)\s*(?:;|$)/i.test(css))st.bold=true;
   if(/(?:^|;)\s*font-style\s*:\s*italic\s*(?:;|$)/i.test(css))st.italic=true;
   if(Object.keys(st).length)styles[r+','+c]=st;
   height=Math.max(height,r+h);width=Math.max(width,c+w);c+=w;
  }}
  const result=matrix(Array.from({length:height},(_,r)=>Array.from({length:width},(_,c)=>cells[r]?.[c]??'')));
  // TSV is authoritative; never silently discard conflicting covered values or execute HTML.
  for(const k of covered){const [r,c]=k.split(',').map(Number);if(result[r][c]!=='')throw Error('داده سلول ادغام‌شده Excel با متن کلیپ‌بورد ناسازگار است.')}
  return {cells:result,merges,styles};
 }
 function clipboardMatrix(plain,html=''){return clipboardTable(plain,html).cells}
 const norm=s=>String(s).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/٫/g,'.');
 const normalizeFormula=s=>String(s).split(/("(?:[^"]|"")*")/g).map((part,i)=>i%2?part:norm(part)).join('');
 const num=v=>{if(typeof v==='number'&&Number.isFinite(v))return v;const s=norm(v).trim();if(!s)return 0;if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s)||!Number.isFinite(Number(s)))throw Error('#VALUE!');return Number(s)};
 function sheet(name='لیستوفر'){return {name,cells:empty(),styles:{},merges:[],figures:{},widths:{},heights:{},rtl:false,freeze:false}}
 // Only bounded numeric paths are persisted; never accept markup or CAD commands.
 function figureGeometry(raw){
  if(!raw||!Number.isFinite(raw.aspect)||raw.aspect<=0||raw.aspect>1000||raw.aspect<.001||!Array.isArray(raw.paths)||!raw.paths.length||raw.paths.length>128)throw Error('هندسه شکل CAD نامعتبر');
  let count=0;
  const paths=raw.paths.map(line=>{
   if(!Array.isArray(line)||line.length<2||(count+=line.length)>4096)throw Error('هندسه شکل CAD نامعتبر');
   return line.map(p=>{if(!Array.isArray(p)||p.length!==2||!p.every(v=>Number.isFinite(v)&&v>=0&&v<=1))throw Error('هندسه شکل CAD نامعتبر');return p.slice()});
  });
  return {aspect:raw.aspect,paths};
 }
 function validateSheet(s){const cells=matrix(s.cells),styles={},merges=[],figures={},widths={},heights={};const valid=(r,c)=>Number.isInteger(r)&&Number.isInteger(c)&&r>=0&&c>=0&&r<cells.length&&c<cells[0].length;
 for(const [k,v] of Object.entries(s.styles||{})){const [r,c]=k.split(',').map(Number);if(!valid(r,c)||!v||typeof v!=='object')throw Error('قالب سلول نامعتبر');const o={};for(const a of ['bold','italic','underline','wrap','border','thousands','numeric'])if(typeof v[a]==='boolean')o[a]=v[a];for(const a of ['color','fill'])if(/^#[0-9a-f]{6}$/i.test(v[a]||''))o[a]=v[a];if(['left','center','right'].includes(v.align))o.align=v.align;if(['top','middle','bottom'].includes(v.vertical))o.vertical=v.vertical;if(['ltr','rtl'].includes(v.direction))o.direction=v.direction;if(['general','text','number','percent'].includes(v.format))o.format=v.format;if(Number.isInteger(v.size)&&v.size>=8&&v.size<=28)o.size=v.size;if(typeof v.font==='string'&&v.font.length<=80&&/^[\p{L}\p{N}][\p{L}\p{N} ._()-]*$/u.test(v.font))o.font=v.font;if(Array.isArray(v.borders))o.borders=['top','right','bottom','left'].filter(side=>v.borders.includes(side));if(Number.isInteger(v.decimals)&&v.decimals>=0&&v.decimals<=8)o.decimals=v.decimals;styles[k]=o}
 const occupied=new Set();for(const m of s.merges||[]){if(!Array.isArray(m)||m.length!==4||!valid(m[0],m[1])||!valid(m[2],m[3])||m[0]>m[2]||m[1]>m[3])throw Error('ادغام نامعتبر');for(let r=m[0];r<=m[2];r++)for(let c=m[1];c<=m[3];c++){const k=r+','+c;if(occupied.has(k))throw Error('همپوشانی ادغام');occupied.add(k);if((r!==m[0]||c!==m[1])&&cells[r][c]!=='')throw Error('ادغام دارای داده پنهان')}merges.push(m.slice())}
 for(const [k,v] of Object.entries(s.widths||{}))if(/^\d+$/.test(k)&&Number(k)<cells[0].length&&Number.isFinite(v)&&v>=40&&v<=600)widths[k]=v;
 for(const [k,v] of Object.entries(s.heights||{}))if(/^\d+$/.test(k)&&Number(k)<cells.length&&Number.isFinite(v)&&v>=20&&v<=300)heights[k]=v;
 let figureCount=0,figurePoints=0;for(const [k,list] of Object.entries(s.figures||{})){const [r,c]=k.split(',').map(Number);if(!valid(r,c)||k!==r+','+c||!Array.isArray(list)||!list.length||(figureCount+=list.length)>2000)throw Error('نشانی شکل CAD نامعتبر');figures[k]=list.map(f=>{if(!f||!/^[0-9A-F]{1,32}$/i.test(f.handle||'')||typeof f.name!=='string'||!f.name.trim()||f.name.length>256||/[\x00-\x1f]/.test(f.name)||typeof (f.drawing??'')!=='string'||(f.drawing??'').length>256||/[\x00-\x1f]/.test(f.drawing??''))throw Error('شناسه شکل CAD نامعتبر');const result={name:f.name,handle:f.handle.toUpperCase(),drawing:f.drawing??''};
 if(f.geometry!==undefined){result.geometry=figureGeometry(f.geometry);figurePoints+=result.geometry.paths.reduce((n,p)=>n+p.length,0);if(figurePoints>40000)throw Error('حجم هندسه CAD بیش از حد مجاز است')}
 if(f.warning!==undefined){if(!['UNSUPPORTED_GEOMETRY','OUTSIDE_CELL','GEOMETRY_LIMIT','INVALID_GEOMETRY'].includes(f.warning))throw Error('هشدار شکل CAD نامعتبر');result.warning=f.warning}
 return result})}
 const freezeRows=Number.isInteger(s.freezeRows)?Math.max(0,Math.min(s.freezeRows,cells.length-1)):0;
 const freezeCols=Number.isInteger(s.freezeCols)?Math.max(0,Math.min(s.freezeCols,cells[0].length-1)):0;
 return {name:text(String(s.name||'لیستوفر')).slice(0,31),cells,styles,merges,figures,widths,heights,rtl:s.rtl===true,importedTable:s.importedTable===true,freeze:s.freeze===true,freezeRows,freezeCols}}
 function mergeRange(s,range){const b=validateSheet(s);if(!Array.isArray(range)||range.length!==4||range.some(v=>!Number.isInteger(v)))throw Error('ادغام نامعتبر');const [r,c,r1,c1]=range;if(r===r1&&c===c1)return b;for(const key of Object.keys(b.figures)){const [y,x]=key.split(',').map(Number);if(y>=r&&y<=r1&&x>=c&&x<=c1&&(y!==r||x!==c))throw Error('ادغام، شکل CAD موجود در سلول دیگر را پنهان می‌کند. ابتدا آن را جابه‌جا یا حذف کنید.')}b.merges.push(range.slice());return validateSheet(b)}
 // Expand a selection to encompass every intersecting merged rectangle, including
 // chained overlaps. A single existing merged cell toggles off; multiple cells
 // (including multiple merged rectangles) become one rectangle.
 function mergePlan(s,range){
  const b=validateSheet(s);
  if(!Array.isArray(range)||range.length!==4||range.some(v=>!Number.isInteger(v))||range[0]<0||range[1]<0||range[2]<range[0]||range[3]<range[1]||range[2]>=b.cells.length||range[3]>=b.cells[0].length)throw Error('ادغام نامعتبر');
  let [r,c,r1,c1]=range,changed=true;
  const hit=m=>m[0]<=r1&&m[2]>=r&&m[1]<=c1&&m[3]>=c;
  while(changed){changed=false;for(const m of b.merges)if(hit(m)){const next=[Math.min(r,m[0]),Math.min(c,m[1]),Math.max(r1,m[2]),Math.max(c1,m[3])];if(next.some((v,i)=>v!==[r,c,r1,c1][i])){[r,c,r1,c1]=next;changed=true}}}
  const box=[r,c,r1,c1],overlaps=b.merges.filter(hit);
  if(overlaps.length===1&&overlaps[0].every((v,i)=>v===box[i]))return {mode:'unmerge',range:box,discardCount:0};
  if(r===r1&&c===c1)return {mode:'none',range:box,discardCount:0};
  let discardCount=0;
  for(let y=r;y<=r1;y++)for(let x=c;x<=c1;x++)if(y!==r||x!==c){if(b.figures[y+','+x]?.length)throw Error('ادغام، شکل CAD موجود در سلول دیگر را پنهان می‌کند. ابتدا آن را جابه‌جا کنید.');if(b.cells[y][x]!=='')discardCount++}
  return {mode:'merge',range:box,discardCount};
 }
 function toggleMerge(s,range,{discard=false}={}){
  const plan=mergePlan(s,range),b=validateSheet(s),[r,c,r1,c1]=plan.range;
  if(plan.mode==='none')return b;
  if(plan.discardCount&&!discard)throw Error('برای ادغام داده‌های سلول‌های دیگر تأیید لازم است.');
  b.merges=b.merges.filter(m=>m[2]<r||m[0]>r1||m[3]<c||m[1]>c1);
  if(plan.mode==='merge'){
   for(let y=r;y<=r1;y++)for(let x=c;x<=c1;x++)if(y!==r||x!==c)b.cells[y][x]='';
   b.merges.push(plan.range);
  }
  return validateSheet(b);
 }
 function paste(s,r,c,raw){const a=matrix(raw);if(!Number.isInteger(r)||!Number.isInteger(c)||r<0||c<0||r+a.length>R||c+a[0].length>C)throw Error('محدوده خارج از جدول');const b=validateSheet(s);for(const m of b.merges)if(!(m[2]<r||m[0]>=r+a.length||m[3]<c||m[1]>=c+a[0].length))throw Error('ابتدا ادغام محدوده مقصد را باز کنید');const w=Math.max(b.cells[0].length,c+a[0].length),h=Math.max(b.cells.length,r+a.length);while(b.cells.length<h)b.cells.push([]);for(const row of b.cells)while(row.length<w)row.push('');a.forEach((row,i)=>row.forEach((v,j)=>b.cells[r+i][c+j]=v));return validateSheet(b)}
 // Predict the exact import type, without interpreting text as a formula.
 function cadCellType(raw,style={},mode='keep'){
  const v=norm(raw).trim(),id=/^[+-]?0\d+(?:\.\d+)?$/.test(v)||(/^[+-]?\d+$/.test(v)&&v.replace(/^[+-]/,'').length>15);
  let convertible=false;if(v&&!v.startsWith('='))try{num(v);convertible=true}catch{}
  const safe=convertible&&v.replace(/[^\d]/g,'').length<=15;
  let patch={};
  if(mode==='text'||raw.startsWith('=')||id&&mode!=='cell-number')patch={format:'text',numeric:false};
  else if((mode==='numeric'||mode==='cell-number')&&v)patch=safe?{format:'general',numeric:true}:{format:'text',numeric:false};
  const next={...style,...patch};
  const numeric=convertible&&next.format!=='text'&&(next.numeric===true||/^[+-]?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(v)&&v.length<=15);
  return {patch,numeric,convertible:safe,identifier:id,warning:convertible&&!numeric&&!id&&mode!=='text'};
 }
 function evaluate(s){const cache=new Map(),ranges=new Map(),visiting=new Set();let rangeSize=0,budget=0;const err=m=>{throw Error(m)},frames=[];
 // Cached values save physical work, not logical evaluation budget or dependency depth.
 const noteDepth=n=>{if(visiting.size+n>200)err('#LIMIT!');const f=frames.at(-1);if(f)f.depth=Math.max(f.depth,visiting.size+n-f.base)};
 const cached=e=>{noteDepth(e.depth);budget-=e.cost;if(budget<0)err('#LIMIT!');return e.value};
 const begin=depth=>{const f={base:visiting.size,depth,start:budget};frames.push(f);return f};
 const end=f=>{frames.pop();const parent=frames.at(-1);if(parent)parent.depth=Math.max(parent.depth,f.base+f.depth-parent.base)};
 function get(r,c){if(--budget<0)err('#LIMIT!');const k=r+','+c;if(visiting.has(k))err('#CYCLE!');noteDepth(1);if(cache.has(k))return cached(cache.get(k));const raw=s.cells[r]?.[c]??'',style=s.styles[k];if(!raw.startsWith('=')||style?.format==='text'){if(style?.format==='text')return raw;const v=norm(raw).trim();if(style?.numeric&&v){try{return num(v)}catch{}}if(/^[+-]?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(v)&&Number.isFinite(Number(v))&&v.length<=15)return Number(v);return raw;}const frame=begin(1);visiting.add(k);try{const v=calc(raw.slice(1));if(typeof v==='number'&&!Number.isFinite(v))err('#NUM!');cache.set(k,{value:v,cost:frame.start-budget,depth:frame.depth});return v}finally{visiting.delete(k);end(frame)}}
 function calc(src){if(src.length>1000)err('#LIMIT!');src=normalizeFormula(src);const tokens=[];let i=0;while(i<src.length){if(/\s/.test(src[i])){i++;continue}const m=/^(?:#REF!|"(?:[^"]|"")*"|\$?[A-Za-z]{1,2}\$?[1-9]\d{0,3}(?![\w])|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_]+|<=|>=|<>|[+\-*/^(),:<>=%])/.exec(src.slice(i));if(!m)err('#PARSE!');tokens.push(m[0]);i+=m[0].length;if(tokens.length>500)err('#LIMIT!')}let j=0,depth=0;const take=()=>tokens[j++],peek=()=>tokens[j],expect=x=>{if(take()!==x)err('#PARSE!')};const ref=t=>/^\$?[A-Z]{1,2}\$?[1-9]\d{0,3}$/i.test(t||'');
 function primary(){if(++depth>60)err('#LIMIT!');let t=take(),node;if(t==='#REF!')err('#REF!');if(t==='('){node=expr(0);expect(')')}else if(t==='+'||t==='-')node=['un',t,primary()];else if(t?.startsWith('"'))node=['val',t.slice(1,-1).replace(/""/g,'"')];else if(ref(t)){node=['ref',...pos(t)];if(peek()===':'){take();const end=take();if(!ref(end))err('#REF!');node=['range',node.slice(1),pos(end)]}}else if(/^(?:\d|\.)/.test(t||''))node=['val',num(t)];else if(/^[A-Za-z_]+$/.test(t||'')){if(!['SUM','COUNT','AVERAGE','MIN','MAX','ROUND','IF','SUMIF'].includes(t.toUpperCase()))err('#NAME?');expect('(');const args=[];if(peek()!==')'){do{args.push(expr(0));if(peek()!==',')break;take()}while(true)}expect(')');node=['fn',t.toUpperCase(),args]}else err('#PARSE!');if(peek()==='%'){take();node=['bin','/',node,['val',100]]}depth--;return node}
 const precedence={'=':1,'<>':1,'<':1,'>':1,'<=':1,'>=':1,'+':2,'-':2,'*':3,'/':3,'^':4};function expr(min){let a=primary();while(precedence[peek()]>=min){const op=take();a=['bin',op,a,expr(precedence[op]+1)]}return a}
 const ast=expr(0);if(j!==tokens.length)err('#PARSE!');
 const numeric=v=>typeof v==='number'&&Number.isFinite(v);
 const compare=(a,b,op)=>{if(a!==''&&b!==''){try{a=num(a);b=num(b)}catch{a=String(a);b=String(b)}}else{a=String(a);b=String(b)}return {'=':a===b,'<>':a!==b,'<':a<b,'>':a>b,'<=':a<=b,'>=':a>=b}[op]?1:0};
 function run(n){if(--budget<0)err('#LIMIT!');const [k,a,b,c]=n;if(k==='val')return a;if(k==='ref')return get(a,b);if(k==='range'){const key=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])].join(',');if(ranges.has(key))return cached(ranges.get(key));const out=[],frame=begin(0);try{for(let r=Math.min(a[0],b[0]);r<=Math.max(a[0],b[0]);r++)for(let c=Math.min(a[1],b[1]);c<=Math.max(a[1],b[1]);c++)out.push(get(r,c));if(rangeSize+out.length<=500000){ranges.set(key,{value:out,cost:frame.start-budget,depth:frame.depth});rangeSize+=out.length}return out}finally{end(frame)}}if(k==='un')return (a==='-'?-1:1)*num(run(b));if(k==='bin'){const x=run(b),y=run(c);if(Array.isArray(x)||Array.isArray(y))err('#VALUE!');if(precedence[a]===1)return compare(x,y,a);const u=num(x),v=num(y);if(a==='/'&&!v)err('#DIV/0!');return a==='+'?u+v:a==='-'?u-v:a==='*'?u*v:a==='/'?u/v:u**v}
 if(a==='IF'){if(b.length!==3)err('#VALUE!');return num(run(b[0]))?run(b[1]):run(b[2])}const args=b.map(run),flat=args.flat(),ns=flat.filter(numeric).map(num);
 if(a==='SUM')return ns.reduce((s,v)=>s+v,0);if(a==='COUNT')return ns.length;if(a==='AVERAGE'){if(!ns.length)err('#DIV/0!');return ns.reduce((s,v)=>s+v,0)/ns.length}if(a==='MIN')return ns.length?ns.reduce((min,v)=>Math.min(min,v),Infinity):0;
 if(a==='MAX')return ns.length?ns.reduce((max,v)=>Math.max(max,v),-Infinity):0;
 if(a==='ROUND'){const p=num(args[1]);if(args.length!==2||!Number.isInteger(p)||Math.abs(p)>10)err('#VALUE!');const n=num(args[0]);const [digits,exponent]=Math.abs(n).toExponential().split('e');const magnitude=Math.round(Number(digits+'e'+(+exponent+p)));return Math.sign(n)*Number(magnitude+'e'+(-p))}
 if(a==='SUMIF'){const values=args.length===2?args[0]:args[2];if(![2,3].includes(args.length)||!Array.isArray(args[0])||!Array.isArray(values)||args[0].length!==values.length)err('#VALUE!');const m=/^(<=|>=|<>|=|<|>)?([\s\S]*)$/.exec(String(args[1])),op=m[1]||'=',criterion=m[2];const pattern=[];let wild=false;for(let i=0;i<criterion.length;i++){let ch=criterion[i];if(ch==='~'&&['~','*','?'].includes(criterion[i+1])){pattern.push({literal:criterion[++i].toLowerCase()});wild=true}else if(ch==='*'||ch==='?'){pattern.push({wild:ch});wild=true}else pattern.push({literal:ch.toLowerCase()})}const match=v=>{if(typeof v!=='string')return false;v=v.toLowerCase();let i=0,j=0,star=-1,at=0;while(i<v.length){if(--budget<0)err('#LIMIT!');const p=pattern[j];if(p&&(p.wild==='?'||p.literal===v[i])){i++;j++}else if(p?.wild==='*'){star=j++;at=i}else if(star>=0){j=star+1;i=++at}else return false}while(pattern[j]?.wild==='*')j++;return j===pattern.length};const matches=v=>wild&&['=','<>'].includes(op)?(op==='='?match(v):!match(v)):compare(typeof v==='string'?v.toLowerCase():v,criterion.toLowerCase(),op);return args[0].reduce((s,v,i)=>s+(matches(v)&&numeric(values[i])?values[i]:0),0)}err('#NAME?')}
 const result=run(ast);if(Array.isArray(result))err('#VALUE!');return result}
 return (r,c)=>{budget=Math.max(200000,s.cells.length*s.cells[0].length*12);try{return get(r,c)}catch(e){return /^#/.test(e.message)?e.message:'#ERROR!'}}}
 // Accept grouped quantities only when every thousands group is complete.
 function reportNumber(value){
  const s=norm(value).trim();
  if(!/[,٬]/.test(s))return num(value);
  if(!/^[+-]?\d{1,3}([,٬])\d{3}(?:\1\d{3})*(?:\.\d+)?$/.test(s))
   throw Error('جداکننده عدد نامعتبر است');
  return num(s.replace(/[,٬]/g,''));
 }
 function summary(s,cfg){
  const ev=evaluate(s),groups=new Map(),errors=[];
  if(!Number.isInteger(cfg.diameter)||cfg.diameter<0||cfg.diameter>=s.cells[0].length||!Number.isInteger(cfg.start)||cfg.start<0||cfg.start>=s.cells.length||!['weight','length'].includes(cfg.mode))throw Error('ستون‌ها را تعیین کنید');
  const factor={kg:1,t:1000}[cfg.weightUnit],lf={mm:.001,cm:.01,m:1}[cfg.lengthUnit],df={mm:1,cm:10,m:1000}[cfg.diameterUnit??'mm'];
  const waste=num(cfg.waste??0),end=cfg.end??s.cells.length-1;
  if(waste<0||waste>100)throw Error('پرت نامعتبر');
  if(!Number.isInteger(end)||end<cfg.start||end>=s.cells.length)throw Error('آخرین ردیف داده نامعتبر');
  for(let r=cfg.start;r<=end;r++){
   if(s.cells[r].every(v=>v===''))continue;
   try{
    const get=c=>{if(!Number.isInteger(c)||c<0||c>=s.cells[0].length||ev(r,c)==='')throw Error('سلول ضروری خالی');return ev(r,c)};
    const read=c=>reportNumber(get(c)),diameter=num(norm(get(cfg.diameter)).trim().replace(/^(?:T|Ø|Φ)\s*/i,''))*df;
    if(!Number.isFinite(diameter)||diameter<=0||diameter>100)throw Error('قطر نامعتبر');
    const lengthMode=cfg.mode==='length';
    const pieces=lengthMode||cfg.quantity>=0?read(cfg.quantity):null;
    if(pieces!==null&&(!Number.isSafeInteger(pieces)||pieces<0))throw Error('تعداد نامعتبر');
    let length=null;
    if(lengthMode||(pieces!==null&&cfg.length>=0)){
     if(!lf)throw Error('واحد طول');const cut=read(cfg.length);if(cut<0)throw Error('طول برش نامعتبر');length=cut*lf*pieces;
    }
    if(!lengthMode&&!factor)throw Error('واحد وزن');
    const mass=cfg.mass>=0?read(cfg.mass):lengthMode?Math.PI*(diameter/1000)**2/4*7850:null;
    if(mass!==null&&mass<=0)throw Error('جرم واحد طول نامعتبر');
    const kg=lengthMode?length*mass:read(cfg.weight)*factor;
    if(!Number.isFinite(kg)||kg<0)throw Error('مقدار نامعتبر');
    const batch=groups.get(diameter)||{diameter,kg:0,length:0,pieces:0,mass};
    batch.kg+=kg;batch.length=length===null||batch.length===null?null:batch.length+length;
    batch.pieces=pieces===null||batch.pieces===null?null:batch.pieces+pieces;if(batch.mass!==mass)batch.mass=null;groups.set(diameter,batch);
   }catch(e){errors.push({row:r+1,error:e.message})}
  }
  return {rows:[...groups.values()].sort((a,b)=>a.diameter-b.diameter).map(g=>({...g,ton:g.kg/1000,wasteKg:g.kg*waste/100,orderKg:g.kg*(1+waste/100),equivalentBars:g.length===null?null:Math.ceil(g.length/12)})),errors};
 }

 function shiftFormula(v,dr,dc){if(!v.startsWith('='))return v;return v.replace(/"(?:[^"]|"")*"|(\$?)([A-Z]{1,2})(\$?)([1-9]\d{0,3})(?![\w])/gi,(m,ac,c,ar,r)=>{if(!c)return m;let old;try{old=pos(m)}catch{return '#REF!'}const rr=old[0]+(ar?0:dr),cc=old[1]+(ac?0:dc);return rr<0||cc<0||rr>=R||cc>=C?'#REF!':(ac||'')+col(cc)+(ar||'')+(rr+1)})}
 function structure(s,axis,index,remove,count=1){
  const b=validateSheet(s),isRow=axis==='row',dir=isRow?0:1,n=isRow?b.cells.length:b.cells[0].length;
  if(!['row','col'].includes(axis)||!Number.isInteger(index)||index<0||index>=n||!Number.isInteger(count)||count<1||remove&&(n<=1||count!==1)||!remove&&n+count>(isRow?R:C))throw Error('محدوده نامعتبر');
  if(b.cells.some((row,r)=>row.some((v,c)=>v.startsWith('=')&&b.styles[r+','+c]?.format!=='text'&&/[!\[\]]/.test(v.replace(/"(?:[^"]|"")*"|#REF!/g,'')))))throw Error('درج یا حذف برای ارجاع خارجی یا میان‌شیتی پشتیبانی نمی‌شود.');
  const shift=k=>remove?(k===index?null:k>index?k-1:k):k>=index?k+count:k;
  const interval=(a,z)=>{
   if(remove&&a===index&&z===index)return null;
   return [shift(a)??index,shift(z)??(index-1)];
  };
  const remap=entries=>Object.fromEntries(Object.entries(entries).flatMap(([k,v])=>{const p=k.split(',').map(Number);p[dir]=shift(p[dir]);return p[dir]===null?[]:[[p.join(','),v]]}));
  const styles=remap(b.styles),figures=remap(b.figures),dim={};
  const shifts=[];
  for(const m of b.merges){
   const ns=interval(m[dir],m[dir+2]);if(!ns)continue;
   const next=m.slice();next[dir]=ns[0];next[dir+2]=ns[1];
   if(next[0]!==next[2]||next[1]!==next[3])shifts.push(next);
   if(remove&&m[dir]===index){const key=m.slice(0,2).join(','),dest=next.slice(0,2).join(',');if(b.figures[key])figures[dest]=b.figures[key];if(b.styles[key])styles[dest]=b.styles[key];const original=b.cells[m[0]][m[1]];if(original){const neighbor=m.slice(0,2);neighbor[dir]++;b.cells[neighbor[0]][neighbor[1]]=original;}}
  }
  for(const [k,v] of Object.entries(isRow?b.heights:b.widths)){const next=shift(Number(k));if(next!==null)dim[next]=v}
  if(isRow){b.cells.splice(index,remove?1:0,...(remove?[]:empty(count,b.cells[0].length)));b.heights=dim}
  else {for(const r of b.cells)r.splice(index,remove?1:0,...(remove?[]:Array(count).fill('')));b.widths=dim}
  const reference=/"(?:[^"]|"")*"|(\$?[A-Z]{1,2}\$?[1-9]\d{0,3})(?![\w(])(?:\s*:\s*(\$?[A-Z]{1,2}\$?[1-9]\d{0,3})(?!\w))?/gi;
  const ref=(p,model)=>p.some((x,i)=>x===null||x<0||x>=(i===0?R:C))?'#REF!':(model.startsWith('$')?'$':'')+col(p[1])+(/\$\d/.test(model)?'$':'')+(p[0]+1);
  for(let r=0;r<b.cells.length;r++)for(let c=0;c<b.cells[r].length;c++)if(b.cells[r][c].startsWith('=')&&styles[r+','+c]?.format!=='text'){
   b.cells[r][c]=b.cells[r][c].replace(reference,(m,x,y)=>{if(!x)return m;let a,z;try{a=pos(x);if(y)z=pos(y)}catch{return '#REF!'}if(!z){a[dir]=shift(a[dir]);return ref(a,x)}
    const reverse=a[dir]>z[dir],part=interval(Math.min(a[dir],z[dir]),Math.max(a[dir],z[dir]));if(!part)return '#REF!';a[dir]=part[reverse?1:0];z[dir]=part[reverse?0:1];return ref(a,x)+':'+ref(z,y);
   });
  }
  b.styles=styles;b.figures=figures;b.merges=shifts;return validateSheet(b);
 }
 function insertCells(s,range,direction){
  const b=validateSheet(s),[r0,c0,r1,c1]=range,dir=direction==='down'?0:1;
  if(!['down','right'].includes(direction)||range.length!==4||range.some(x=>!Number.isInteger(x)||x<0)||r1<r0||c1<c0||r1>=b.cells.length||c1>=b.cells[0].length)throw Error('محدوده درج نامعتبر');
  const start=range[dir],lo=range[1-dir],hi=range[3-dir],count=range[dir+2]-start+1,H=b.cells.length+(dir===0?count:0),W=b.cells[0].length+(dir===1?count:0);
  if(H>R||W>C)throw Error('ظرفیت درج سلول تکمیل است');
  const affected=p=>p[1-dir]>=lo&&p[1-dir]<=hi&&p[dir]>=start;
  const move=p=>{const next=p.slice();if(affected(p))next[dir]+=count;return next};
  const merges=b.merges.map(m=>{
   const a=m.slice(0,2),z=m.slice(2);
   const hit=z[dir]>=start&&z[1-dir]>=lo&&a[1-dir]<=hi;
   if(hit&&(a[1-dir]<lo||z[1-dir]>hi||a[dir]<start))throw Error('درج بخشی از محدوده ادغام‌شده را جابه‌جا می‌کند؛ ابتدا ادغام را باز کنید.');
   return [...move(a),...move(z)];
  });
  const remap=entries=>Object.fromEntries(Object.entries(entries).map(([k,v])=>[move(k.split(',').map(Number)).join(','),v]));
  const cells=empty(H,W),styles=remap(b.styles),figures=remap(b.figures);
  const pattern=/"(?:[^"]|"")*"|(\$?[A-Z]{1,2}\$?[1-9]\d{0,3})(?![\w(])(?:\s*:\s*(\$?[A-Z]{1,2}\$?[1-9]\d{0,3})(?!\w))?/gi;
  const ref=(p,model)=>p[0]>=R||p[1]>=C?'#REF!':(model.startsWith('$')?'$':'')+col(p[1])+(/\$\d/.test(model)?'$':'')+(p[0]+1);
  for(let r=0;r<b.cells.length;r++)for(let c=0;c<b.cells[r].length;c++){
   let value=b.cells[r][c];if(value.startsWith('=')&&b.styles[r+','+c]?.format!=='text'){
    if(/[!\[\]]/.test(value.replace(/"(?:[^"]|"")*"|#REF!/g,'')))throw Error('درج سلول با ارجاع خارجی یا میان‌شیتی پشتیبانی نمی‌شود.');
    value=value.replace(pattern,(all,x,y)=>{if(!x)return all;let a,z;try{a=pos(x);if(y)z=pos(y)}catch{return '#REF!'}if(!z)return ref(move(a),x);
     const min=Math.min(a[1-dir],z[1-dir]),max=Math.max(a[1-dir],z[1-dir]),last=Math.max(a[dir],z[dir]);
     if(last>=start&&max>=lo&&min<=hi&&(min<lo||max>hi))throw Error('درج، محدوده یک فرمول را غیرمستطیلی می‌کند؛ ابتدا فرمول را تنظیم کنید.');
     return ref(move(a),x)+':'+ref(move(z),y);
    })
   }
   const [rr,cc]=move([r,c]);cells[rr][cc]=value;
  }
  return validateSheet({...b,cells,styles,figures,merges});
 }
 // A sheet is empty when it has no working cell values or CAD geometry.
 // Preallocated cells, styles, dimensions and blank merges are not working data.
 function hasWorkingData(sh){return sh.cells.some(row=>row.some(v=>v!==''))||Object.values(sh.figures||{}).some(list=>Array.isArray(list)&&list.length>0)}
 function cadImportOrigin(sh,selection){return hasWorkingData(sh)?selection.slice():[0,0]}
 // Remove only unused trailing padding from imported sheets. Never relocate cell addresses,
 // discard explicit formatting/dimensions, or remove cells referenced by a formula.
 function compactImportedSheet(raw){
  const s=validateSheet(raw),h=s.cells.length,w=s.cells[0].length;
  if(s.importedTable)return s; // Exact imported extent, including intentionally empty border cells, is already known.
  if(!Object.keys(s.figures).length&&!s.cells.slice(0,40).some(row=>row.some(v=>/^(?:pos\.?|position|پوز)$/i.test(v.trim()))))return s;
  let bottom=-1,right=-1;
  const include=(r,c)=>{if(r>=0&&c>=0&&r<h&&c<w){bottom=Math.max(bottom,r);right=Math.max(right,c)}};
  for(let r=0;r<h;r++)for(let c=0;c<w;c++){const v=s.cells[r][c];if(v!=='')include(r,c);
   if(v.startsWith('=')&&s.styles[r+','+c]?.format!=='text'){
    const expression=v.replace(/"(?:[^"]|"")*"/g,'');
    if(/[!\[\]]|\b(?:INDIRECT|OFFSET)\s*\(/i.test(expression))return s;
    for(const m of expression.matchAll(/\$?[A-Z]{1,2}\$?[1-9]\d{0,3}(?![\w(])/gi)){try{include(...pos(m[0]))}catch{return s}}
   }
  }
  for(const k of [...Object.keys(s.styles),...Object.keys(s.figures)])include(...k.split(',').map(Number));
  for(const m of s.merges)include(m[2],m[3]);
  if(bottom<0||right<0)return s;
  for(const k of Object.keys(s.widths))right=Math.max(right,Number(k));
  for(const k of Object.keys(s.heights))bottom=Math.max(bottom,Number(k));
  right=Math.min(w-1,Math.max(right,s.freezeCols-1));bottom=Math.min(h-1,Math.max(bottom,s.freezeRows-1));
  return validateSheet({...s,importedTable:true,cells:s.cells.slice(0,bottom+1).map(row=>row.slice(0,right+1))});
 }
 return {R,C,col,address,pos,empty,matrix,parseTSV,clipboardMatrix,clipboardTable,tsv,sheet,validateSheet,mergeRange,mergePlan,toggleMerge,paste,evaluate,summary,reportNumber,num,cadCellType,normalizeFormula,shiftFormula,structure,insertCells,compactImportedSheet,figureGeometry,hasWorkingData,cadImportOrigin};
}
module.exports={createGrid};
