'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{createHash}=require('node:crypto');
const LIMIT=8*1024*1024;
const builtins=Object.freeze([['Vazirmatn','vazirmatn.ttf'],['Noto Naskh Arabic','noto-naskh-arabic.ttf'],['Noto Sans Arabic','noto-sans-arabic.ttf'],["Cairo","cairo.ttf"],["Almarai","almarai.ttf"],["Amiri","amiri.ttf"],["Alexandria","alexandria.ttf"],["IBM Plex Sans Arabic","ibmplexsansarabic.ttf"],["Baloo Bhaijaan 2","baloobhaijaan2.ttf"],["Scheherazade New","scheherazadenew.ttf"]]);
const validFamily=s=>typeof s==='string'&&s.length>=1&&s.length<=80&&/^[\p{L}\p{N}][\p{L}\p{N} ._()-]*$/u.test(s);
function fontInfo(b){
 if(!Buffer.isBuffer(b)||b.length<12||b.length>LIMIT||!(b.readUInt32BE(0)===0x00010000||b.toString('ascii',0,4)==='OTTO'))throw Error('فقط فونت TTF یا OTF معتبر');
 const count=b.readUInt16BE(4);if(!count||count>128||12+16*count>b.length)throw Error('جدول فونت نامعتبر');
 let name,os2,fvar;
 for(let i=0;i<count;i++){const at=12+i*16,offset=b.readUInt32BE(at+8),len=b.readUInt32BE(at+12);if(offset>b.length||len>b.length-offset)throw Error('ساختار فونت نامعتبر');const tag=b.toString('ascii',at,at+4);if(tag==='name')name={offset,len};if(tag==='OS/2')os2={offset,len};if(tag==='fvar')fvar={offset,len}}
 if(!name||name.len<6)throw Error('نام فونت موجود نیست');
 const p=name.offset,n=b.readUInt16BE(p+2),base=b.readUInt16BE(p+4);if(n>4096||6+n*12>name.len||base>name.len)throw Error('جدول نام فونت نامعتبر');
 const choices=[];
 for(let i=0;i<n;i++){const q=p+6+i*12,platform=b.readUInt16BE(q),language=b.readUInt16BE(q+4),id=b.readUInt16BE(q+6),size=b.readUInt16BE(q+8),offset=b.readUInt16BE(q+10);if(![1,16].includes(id)||base+offset+size>name.len||size>512)continue;let s;
  const bytes=b.subarray(p+base+offset,p+base+offset+size);
  if(platform===0||platform===3){if(size%2)continue;s=Buffer.from(bytes).swap16().toString('utf16le')}else if(platform===1)s=bytes.toString('ascii');else continue;
  s=s.trim();if(validFamily(s))choices.push({s,score:(id===16?8:0)+(platform===3||platform===0?4:0)+(language===0x409?2:0)});
 }
 choices.sort((a,b)=>b.score-a.score);if(!choices.length)throw Error('نام خانوادگی فونت قابل خواندن نیست');
 let weight=os2?.len>=6?b.readUInt16BE(os2.offset+4):400;
 if(weight<100||weight>900)weight=400;
 const italic=os2?.len>=64?!!(b.readUInt16BE(os2.offset+62)&1):false;
 let minWeight=weight,maxWeight=weight;
 if(fvar?.len>=16){const at=fvar.offset,axesOffset=b.readUInt16BE(at+4),axisCount=b.readUInt16BE(at+8),axisSize=b.readUInt16BE(at+10);
  if(axisCount<=32&&axisSize>=20&&axesOffset+axisSize*axisCount<=fvar.len)for(let j=0;j<axisCount;j++){
   const k=at+axesOffset+j*axisSize;if(b.toString('ascii',k,k+4)!=='wght')continue;
   const lo=b.readInt32BE(k+4)/65536,hi=b.readInt32BE(k+12)/65536;
   if(lo>=1&&hi<=1000&&hi>=lo){minWeight=lo;maxWeight=hi}
  }
 }
 return {family:choices[0].s,format:b.toString('ascii',0,4)==='OTTO'?'otf':'ttf',weight,italic,minWeight,maxWeight};
}
function createFontLibrary({root,builtinRoot=path.join(__dirname,'../assets/fonts'),picker}){
 const manifest=path.join(root,'fonts.json');let queue=Promise.resolve();
 async function load(){try{const x=JSON.parse(await fs.readFile(manifest,'utf8'));const fonts=Array.isArray(x.fonts)?x.fonts.filter(f=>validFamily(f.family)&&/^[a-f0-9]{64}\.(ttf|otf)$/.test(f.file)).slice(0,20):[];return {fonts,size:Number.isInteger(x.size)&&x.size>=90&&x.size<=120?x.size:100,defaultFont:validFamily(x.defaultFont)?x.defaultFont:'Vazirmatn'}}catch(e){if(e.code==='ENOENT')return {fonts:[],defaultFont:'Vazirmatn'};throw e}}
 const catalog=()=>builtins.map(([family])=>({family,builtin:true,source:'bundled'}));
 async function save(x){await fs.mkdir(root,{recursive:true});const tmp=manifest+'.tmp';await fs.writeFile(tmp,JSON.stringify(x,null,2));await fs.rename(tmp,manifest)}
 function serial(fn){const p=queue.then(fn,fn);queue=p.catch(()=>{});return p}
 async function get(){const x=await load(),fonts=catalog(x);return {fonts,size:x.size||100,defaultFont:fonts.some(f=>f.family===x.defaultFont)?x.defaultFont:'Vazirmatn'}}
 async function importFont(){return serial(async()=>{const chosen=await picker();if(!chosen)return {...await get(),status:'cancelled'};const stat=await fs.stat(chosen);if(!stat.isFile()||stat.size>LIMIT||!/\.(ttf|otf)$/i.test(chosen))throw Error('فایل فونت نامعتبر');const bytes=await fs.readFile(chosen),info=fontInfo(bytes),x=await load(),file=createHash('sha256').update(bytes).digest('hex')+'.'+info.format;
  const familyEntries=x.fonts.filter(f=>f.family.toLowerCase()===info.family.toLowerCase()),canonical=familyEntries[0]?.family||info.family;
  const prior=familyEntries.find(f=>f.file===file);
  if(builtins.some(f=>f[0].toLowerCase()===info.family.toLowerCase()))throw Error('این خانواده از قبل در فهرست موجود است');
  for(const entry of familyEntries){if(entry.file===file)continue;const face=fontInfo(await fs.readFile(path.join(root,entry.file)));if(face.italic===info.italic&&face.minWeight<=info.maxWeight&&info.minWeight<=face.maxWeight)throw Error('این وزن و سبک از خانواده فونت قبلاً ثبت شده است')}
  if(!prior){if(x.fonts.length>=20)throw Error('حداکثر ۲۰ فونت کاربر');let total=bytes.length;for(const entry of x.fonts){const info=await fs.stat(path.join(root,entry.file));total+=info.size}if(total>20*1024*1024)throw Error('حجم کل فونت‌های محلی بیش از ۲۰ مگابایت است');await fs.mkdir(root,{recursive:true});await fs.writeFile(path.join(root,file),bytes,{flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e});x.fonts.push({family:canonical,file,weight:info.weight,italic:info.italic});await save(x)}
  return {...await get(),status:'done'};
 })}
 async function setSize(size){return serial(async()=>{if(!Number.isInteger(size)||size<90||size>120)throw Error('اندازه نامعتبر');const x=await load();x.size=size;await save(x);return get()})}
 async function setDefault(family){return serial(async()=>{const x=await load();if(!catalog(x).some(f=>f.family===family))throw Error('فونت ناشناخته');x.defaultFont=family;await save(x);return get()})}
 async function css(families=[],global=false){
  const x=await load(),chosen=new Set(families.filter(validFamily));if(global){x.defaultFont=(await get()).defaultFont;chosen.add(x.defaultFont)}
  // Only verified, bounded local font bytes; no external URLs or executable CSS input.
  const entries=[...builtins.filter(([,file])=>file).map(([family,file])=>({family,file:path.join(builtinRoot,file)})),...x.fonts.map(f=>({family:f.family,file:path.join(root,f.file)}))];
  const blocks=[];for(const f of entries){if(!chosen.has(f.family))continue;try{const st=await fs.stat(f.file);if(!st.isFile()||st.size>LIMIT)continue;const b=await fs.readFile(f.file);const info=fontInfo(b);blocks.push('@font-face{font-family:'+JSON.stringify(f.family)+';src:url(data:font/'+info.format+';base64,'+b.toString('base64')+') format("'+(info.format==='otf'?'opentype':'truetype')+'");font-weight:'+(info.minWeight===info.maxWeight?info.weight:info.minWeight+' '+info.maxWeight)+';font-style:'+(info.italic?'italic':'normal')+';font-display:swap;}')}catch{}}
  if(global)blocks.push(':root{--dm-font:'+JSON.stringify(x.defaultFont)+',Vazirmatn,Tahoma,Arial,sans-serif!important;}');
  return blocks.join('\n')
 }
 async function selectedFaces(){
  const x=await load(),family=(await get()).defaultFont,entries=[...builtins.filter(([name,file])=>file&&name===family).map(([name,file])=>({family:name,file:path.join(builtinRoot,file)})),...x.fonts.filter(e=>e.family===family).map(e=>({family:e.family,file:path.join(root,e.file),hash:e.file.split('.')[0]}))];
  const faces=[];for(const e of entries){try{const st=await fs.stat(e.file);if(!st.isFile()||st.size>LIMIT)continue;const b=await fs.readFile(e.file),info=fontInfo(b);if(info.family.toLowerCase()!==family.toLowerCase()||e.hash&&createHash('sha256').update(b).digest('hex')!==e.hash)continue;faces.push({family,base64:b.toString('base64'),weight:String(info.minWeight===info.maxWeight?info.weight:info.minWeight+' '+info.maxWeight),style:info.italic?'italic':'normal'})}catch{}}
  return {family,faces};
 }
 return {get,setSize,importFont,setDefault,css,selectedFaces};
}
let instance;
function fontLibrary(){if(!instance){const {app,dialog,BrowserWindow}=require('electron');instance=createFontLibrary({root:path.join(app.getPath('userData'),'font-library'),picker:async()=>{const options={title:'افزودن فونت محلی',properties:['openFile'],filters:[{name:'TrueType / OpenType',extensions:['ttf','otf']}]};const win=BrowserWindow.getFocusedWindow(),r=win?await dialog.showOpenDialog(win,options):await dialog.showOpenDialog(options);return r.canceled?null:r.filePaths[0]}})}return instance}
// FontFace receives validated bytes directly, so the page's font-src 'self' is unchanged.
async function installPanelFonts(wc,lib){
 const selected=await lib.selectedFaces();
 return wc.executeJavaScript('('+async function(payload){
  const next=[];for(const f of payload.faces){const raw=Uint8Array.from(atob(f.base64),c=>c.charCodeAt(0));const face=new FontFace(f.family,raw,{weight:f.weight,style:f.style});await face.load();next.push(face)}
  for(const face of globalThis.__dmPanelFontFaces||[])document.fonts.delete(face);
  for(const face of next)document.fonts.add(face);globalThis.__dmPanelFontFaces=next;
  document.documentElement.style.setProperty('--dm-font',JSON.stringify(payload.family)+',Vazirmatn,Tahoma,Arial,sans-serif','important');
  return {family:payload.family,faces:next.length};
 }.toString()+')('+JSON.stringify(selected)+')');
}
module.exports={createFontLibrary,fontLibrary,fontInfo,validFamily,builtins,installPanelFonts};
