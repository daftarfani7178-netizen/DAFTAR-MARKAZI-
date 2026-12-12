'use strict';
// Apply a selected family to output copies, not original legacy modules or templates.
const {inflateRawSync}=require('node:zlib');
const path=require('node:path');
const {fontLibrary,validFamily}=require('./font-library.cjs');
const {lookup}=require('./pilot-policy.cjs');
const {zip,crc32}=require(path.resolve(__dirname,'../..',path.dirname(path.dirname(lookup('correspondence').path)),'lib/zip.js'));
const MAX=32*1024*1024,EXPANDED=96*1024*1024;
function readOfficeZip(input,{opaque=false,openDocument=false}={}){
 const b=Buffer.from(input);if(b.length<22||b.length>MAX)throw Error('حجم بسته Office نامعتبر است');
 let e=b.length-22;for(;e>=Math.max(0,b.length-65557);e--)if(b.readUInt32LE(e)===0x06054b50&&e+22+b.readUInt16LE(e+20)===b.length)break;
 if(e<Math.max(0,b.length-65557)||b.readUInt16LE(e+4)||b.readUInt16LE(e+6))throw Error('بسته Office نامعتبر است');
 const count=b.readUInt16LE(e+10),start=b.readUInt32LE(e+16),end=start+b.readUInt32LE(e+12);
 if(!count||count>2000||b.readUInt16LE(e+8)!==count||end!==e)throw Error('فهرست بسته Office نامعتبر است');
 const entries=[],names=new Set();let p=start,total=0;
 for(let i=0;i<count;i++){
  if(p+46>end||b.readUInt32LE(p)!==0x02014b50)throw Error('فهرست بسته ناقص است');
  const flags=b.readUInt16LE(p+8),method=b.readUInt16LE(p+10),crc=b.readUInt32LE(p+16),packed=b.readUInt32LE(p+20),size=b.readUInt32LE(p+24),n=b.readUInt16LE(p+28),next=p+46+n+b.readUInt16LE(p+30)+b.readUInt16LE(p+32),local=b.readUInt32LE(p+42);
  if(next>end||(flags&1)||![0,8].includes(method)||size>MAX||(total+=size)>EXPANDED||local+30>start||b.readUInt32LE(local)!==0x04034b50)throw Error('بخش فشرده Office نامعتبر است');
  const name=b.toString('utf8',p+46,p+46+n),ln=b.readUInt16LE(local+26),dataStart=local+30+ln+b.readUInt16LE(local+28);
  if(!name||names.has(name)||name.startsWith('/')||/[\\\x00-\x1f]/.test(name)||name.split('/').includes('..')||b.toString('utf8',local+30,local+30+ln)!==name||dataStart+packed>start||b.readUInt16LE(local+8)!==method)throw Error('نام یا موقعیت بخش Office نامعتبر است');
  if(!opaque&&/(?:^|\/)_xmlsignatures\/|vbaProject\.bin$/i.test(name))throw Error('قالب امضاشده یا ماکرو‌دار برای تغییر فونت مجاز نیست');
  const raw=b.subarray(dataStart,dataStart+packed),data=method===0?Buffer.from(raw):inflateRawSync(raw,{maxOutputLength:Math.max(1,size)});
  if(data.length!==size||crc32(data)!==crc)throw Error('صحت بخش Office تأیید نشد');
  names.add(name);entries.push({name,data});p=next;
 }
 if(p!==end||!openDocument&&!names.has('[Content_Types].xml'))throw Error('ساختار Office نامعتبر است');
 return entries;
}
function patchOfficeFont(bytes,family,format){
 if(!validFamily(family)||!['xlsx','docx'].includes(format))throw Error('فونت یا نوع خروجی نامعتبر');
 const entries=readOfficeZip(bytes),required=format==='xlsx'?'xl/styles.xml':'word/document.xml';if(!entries.some(e=>e.name===required))throw Error('بسته Office با نوع خروجی سازگار نیست');
 // Family is allowlisted Unicode letters/numbers and limited punctuation; no XML syntax.
 const theme=x=>x.replace(/<a:(latin|ea|cs)\b[^>]*\/>/g,(_,tag)=>'<a:'+tag+' typeface="'+family+'"/>');
 const word=x=>x.replace(/<w:rFonts\b[^>]*\/>/g,tag=>'<w:rFonts w:ascii="'+family+'" w:hAnsi="'+family+'" w:eastAsia="'+family+'" w:cs="'+family+'"'+(/\bw:hint=(["'])(eastAsia|cs|default)\1/.test(tag)?' w:hint="'+RegExp.$2+'"':'')+'/>');
 const xl=x=>x.replace(/<(name|rFont)\b[^>]*\bval=(["'])[^"']*\2[^>]*\/>/g,(_,tag)=>'<'+tag+' val="'+family+'"/>').replace(/<scheme\b[^>]*\/>/g,'');
 for(const e of entries){
  const n=e.name;let transform=null;
  if(format==='xlsx'){
   if(n==='xl/styles.xml')transform=x=>x.replace(/<fonts\b[^>]*>[\s\S]*?<\/fonts>/g,xl).replace(/<dxf\b[^>]*>[\s\S]*?<\/dxf>/g,d=>d.replace(/<font\b[^>]*>[\s\S]*?<\/font>/g,xl));
   else if(n==='xl/sharedStrings.xml'||/^xl\/worksheets\/sheet\d+\.xml$/.test(n))transform=x=>x.replace(/<rPr\b[^>]*>[\s\S]*?<\/rPr>/g,xl);
   else if(/^xl\/theme\/theme\d+\.xml$/.test(n))transform=theme;
  }else{
   if(/^word\/(?:document|styles(?:WithEffects)?|numbering|header\d+|footer\d+|footnotes|endnotes|comments)\.xml$/.test(n))transform=word;
   else if(/^word\/theme\/theme\d+\.xml$/.test(n))transform=theme;
   else if(n==='word/fontTable.xml')transform=x=>x.includes('w:name="'+family+'"')?x:x.replace('</w:fonts>','<w:font w:name="'+family+'"/></w:fonts>');
  }
  if(transform){const x=e.data.toString('utf8');if(/<!DOCTYPE|<!ENTITY/i.test(x))throw Error('XML خروجی نامعتبر');e.data=Buffer.from(transform(x),'utf8')}
 }
 return zip(entries);
}
async function currentFamily(){return (await fontLibrary().get()).defaultFont}
async function selectedOfficeFont(bytes,format){return patchOfficeFont(bytes,await currentFamily(),format)}
async function documentFontCss(family){
 if(!validFamily(family))throw Error('فونت نامعتبر');
 return await fontLibrary().css([family])+'\nhtml,body,body *:not(svg):not(svg *){font-family:'+JSON.stringify(family)+',Vazirmatn,Tahoma,Arial,sans-serif!important;}';
}
async function styledHtml(html,family){const css=await documentFontCss(family),style='<style>'+css+'</style>';return /<\/head>/i.test(html)?html.replace(/<\/head>/i,style+'</head>'):html.replace(/<\/style>/i,'</style>'+style)}
module.exports={readOfficeZip,patchOfficeFont,selectedOfficeFont,currentFamily,documentFontCss,styledHtml};
