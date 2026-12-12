'use strict';
const path=require('node:path');
const {readOfficeZip}=require('./office-font.cjs');
const anchors=require('./correspondence-office-anchors.cjs');
const FIELDS=['شماره','تاریخ','موضوع','گیرنده','گیرنده‌عطف','نوع','پروژه','رشته','محل','شرکت','واحد','امضا','سمت','اولویت','پیوست','رونوشت','ساعت','متن'];
const escape=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const decode=s=>String(s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#x([0-9a-f]+);/gi,(_,x)=>{const n=parseInt(x,16);return n<=0x10ffff?String.fromCodePoint(n):''}).replace(/&#(\d+);/g,(_,x)=>{const n=Number(x);return n<=0x10ffff?String.fromCodePoint(n):''}).replace(/&amp;/g,'&');
const attr=(x,name)=>{const re=new RegExp('(?:^|\\s)'+name+'\\s*=\\s*(["\\x27])([\\s\\S]*?)\\1');return decode(re.exec(x)?.[2]||'')};
const txt=(x,tag)=>[...x.matchAll(new RegExp('<'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+tag+'>','g'))].map(m=>decode(m[1])).join('');
const pars=x=>[...x.matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>|<w:p\s*\/>/g)];
const safePara=x=>!/<w:(?:drawing|pict|object|fldChar|fldSimple|instrText|sdt|hyperlink|bookmarkStart|bookmarkEnd|sectPr|commentRangeStart|commentRangeEnd)\b/i.test(x);
const cellRE=/<c(?=\s|>)(?:\s[^>]*?)?\/>|<c(?=\s|>)(?:\s[^>]*?)?>[\s\S]*?<\/c>/g;
const addrOK=x=>/^[A-Z]{1,3}[1-9]\d{0,6}$/.test(x)&&(()=>{const [,a,b]=/^([A-Z]+)(\d+)$/.exec(x);return [...a].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)<=16384&&+b<=1048576})();
const pos=x=>{const [,a,b]=/^([A-Z]+)(\d+)$/.exec(x);return [+b,[...a].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)]};
function entriesFor(bytes){const entries=readOfficeZip(bytes);for(const e of entries)if(/\.(xml|rels)$/i.test(e.name)&&/<!DOCTYPE|<!ENTITY/i.test(e.data.toString('utf8')))throw Error('ساختار XML قالب معتبر نیست.');return entries}
function sheetParts(entries){
 const wb=entries.find(e=>e.name==='xl/workbook.xml')?.data.toString('utf8')||'',rels=entries.find(e=>e.name==='xl/_rels/workbook.xml.rels')?.data.toString('utf8')||'';
 const map=new Map([...rels.matchAll(/<Relationship(?=\s)[^>]*\/?>/g)].filter(m=>!attr(m[0],'TargetMode')).map(m=>{const target=attr(m[0],'Target');return [attr(m[0],'Id'),target.startsWith('/')?target.slice(1):path.posix.normalize('xl/'+target)]}));
 return [...wb.matchAll(/<sheet(?=\s)[^>]*\/?>/g)].map(m=>({name:attr(m[0],'name'),part:map.get(attr(m[0],'r:id'))})).filter(s=>/^xl\/worksheets\/sheet\d+\.xml$/.test(s.part||'')&&entries.some(e=>e.name===s.part));
}
function mergedCovered(xml,address){
 const [r,c]=pos(address);
 for(const m of xml.matchAll(/<mergeCell(?=\s)[^>]*\/?>/g)){const [a,b]=attr(m[0],'ref').split(':');if(!addrOK(a)||!addrOK(b))continue;const [r0,c0]=pos(a),[r1,c1]=pos(b);if(r>=r0&&r<=r1&&c>=c0&&c<=c1&&address!==a)return true}return false;
}
function cellInfo(raw,shared){const type=attr(raw.slice(0,raw.indexOf('>')+1),'t'),value=/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(raw)?.[1]||'';return type==='s'?shared[Number(value)]||'':type==='inlineStr'?txt(raw,'t'):decode(value)}
function inspect(bytes,kind,raw={}){
 const es=entriesFor(bytes),fields=[...FIELDS,...(raw.customFields||[])];
 if(kind==='docx'){const x=es.find(e=>e.name==='word/document.xml')?.data.toString('utf8')||'',p=pars(x);return {kind,paragraphs:p.slice(0,600).map((m,i)=>({index:i,text:txt(m[0],'w:t').slice(0,500),selectable:safePara(m[0])})),truncated:p.length>600,anchors:es.filter(e=>/^word\/(?:document|header\d*|footer\d*)\.xml$/.test(e.name)).flatMap(e=>anchors.wordControls(e.data.toString('utf8'),fields).map(({name,field,supported,reason})=>({name,field,supported:supported&&(e.name==='word/document.xml'||field!=='متن'),reason,part:e.name}))).slice(0,100)}}
 if(kind==='xlsx'){const shared=[...(es.find(e=>e.name==='xl/sharedStrings.xml')?.data.toString('utf8')||'').matchAll(/<si(?:\s[^>]*)?>[\s\S]*?<\/si>/g)].map(m=>txt(m[0],'t'));return {kind,anchors:anchors.excelAnchors(es,sheetParts(es),fields).slice(0,100),sheets:sheetParts(es).slice(0,50).map(sh=>{const x=es.find(e=>e.name===sh.part).data.toString('utf8');return {...sh,cells:[...x.matchAll(cellRE)].slice(0,3000).map(m=>({address:attr(m[0].slice(0,m[0].indexOf('>')+1),'r'),text:cellInfo(m[0],shared).slice(0,300),formula:/<f(?:\s|>|\/)/.test(m[0])})).filter(c=>addrOK(c.address)),merges:[...x.matchAll(/<mergeCell(?=\s)[^>]*\/?>/g)].slice(0,1000).map(m=>attr(m[0],'ref'))}})}}
 throw Error('نوع قالب نامعتبر');
}
function settings(kind,raw={},legacyTop=1){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('تنظیمات قالب نامعتبر است.');
 const out={preserveFont:raw.preserveFont!==false,mappings:[],customFields:[]};
 if(raw.customFields!==undefined){if(!Array.isArray(raw.customFields)||raw.customFields.length>20)throw Error('حداکثر ۲۰ فیلد اختصاصی مجاز است.');for(const name of raw.customFields){if(typeof name!=='string'||name!==name.trim()||!name||name.length>60||/[{}\x00-\x1f]/.test(name)||['__proto__','constructor','prototype'].includes(name)||FIELDS.includes(name)||out.customFields.includes(name))throw Error('نام فیلد اختصاصی نامعتبر یا تکراری است.');out.customFields.push(name)}}
 const allowedFields=new Set([...FIELDS,...out.customFields]);
 if(kind==='pdf'){
  const source=raw.margins||{},m={};
  for(const [k,d] of Object.entries({top:legacyTop,right:.72,bottom:.78,left:.72})){const n=source[k]===undefined?d:Number(source[k]);if(!Number.isFinite(n)||n<.1||n>5)throw Error('حاشیه باید بین ۰٫۱ و ۵ اینچ باشد.');m[k]=n}
  if(m.left+m.right>7.2||m.top+m.bottom>10.5)throw Error('ناحیه متن بیش از حد کوچک است.');out.margins=m;
  if(raw.regions!==undefined){if(!Array.isArray(raw.regions)||raw.regions.length>60)throw Error('ناحیه‌های PDF معتبر نیستند.');out.regions=raw.regions.map(region=>{if(!region||!allowedFields.has(region.field)||!Number.isInteger(region.page)||region.page<0||region.page>=200)throw Error('فیلد یا صفحه PDF معتبر نیست.');const r={field:region.field,page:region.page};for(const k of ['x','y','w','h']){const n=Number(region[k]);if(!Number.isFinite(n)||n<0||n>1)throw Error('مختصات ناحیه PDF معتبر نیست.');r[k]=n}if(r.w<.02||r.h<.01||r.x+r.w>1.000001||r.y+r.h>1.000001)throw Error('ناحیه متن باید داخل صفحه باشد.');r.fontSize=Number(region.fontSize??12);if(!Number.isFinite(r.fontSize)||r.fontSize<6||r.fontSize>48)throw Error('اندازه فونت PDF معتبر نیست.');return r});for(let i=0;i<out.regions.length;i++)for(let j=0;j<i;j++){const a=out.regions[i],b=out.regions[j];if(a.page===b.page&&a.x<b.x+b.w-1e-6&&b.x<a.x+a.w-1e-6&&a.y<b.y+b.h-1e-6&&b.y<a.y+a.h-1e-6)throw Error('ناحیه‌های متن PDF هم‌پوشانی دارند.')}}return out;
 }
 if(!['docx','xlsx'].includes(kind)||!Array.isArray(raw.mappings||[])||(raw.mappings||[]).length>allowedFields.size)throw Error('نگاشت قالب نامعتبر است.');
 const used=new Set(),fields=new Set();
 for(const m of raw.mappings||[]){if(!m||!allowedFields.has(m.field)||fields.has(m.field))throw Error('فیلد نگاشت تکراری یا نامعتبر است.');fields.add(m.field);let o;
  if(kind==='docx'){if(!Number.isInteger(m.paragraph)||m.paragraph<0||m.paragraph>=600)throw Error('بند Word نامعتبر است.');o={field:m.field,paragraph:m.paragraph}}
  else{if(!/^xl\/worksheets\/sheet\d+\.xml$/.test(m.part||'')||!addrOK(m.cell||''))throw Error('نشانی سلول Excel نامعتبر است.');o={field:m.field,part:m.part,cell:m.cell}}
  const key=kind==='docx'?o.paragraph:o.part+':'+o.cell;if(used.has(key))throw Error('هر محل فقط برای یک فیلد قابل انتخاب است.');used.add(key);out.mappings.push(o)
 }return out;
}
function applyMappings(bytes,kind,raw,zip){
 const config=settings(kind,raw);
 const es=entriesFor(bytes);
 if(kind==='xlsx'){const automatic=anchors.excelAnchors(es,sheetParts(es),[...FIELDS,...config.customFields]);const mapped=new Set(config.mappings.map(m=>m.field));const occupied=new Set(config.mappings.map(m=>m.part+':'+m.cell));for(const a of automatic){if(mapped.has(a.field)){if(config.mappings.some(m=>m.field===a.field&&m.part===a.part&&m.cell===a.cell))continue;throw Error('نگاشت تکراری فیلد '+a.field+'؛ محدوده نام‌دار و نگاشت دستی را بررسی کنید.')}if(!a.supported||!addrOK(a.cell)||occupied.has(a.part+':'+a.cell))throw Error('محدوده نام‌دار '+a.name+' معتبر یا یکتا نیست.');config.mappings.push({field:a.field,part:a.part,cell:a.cell});mapped.add(a.field);occupied.add(a.part+':'+a.cell)}}
 if(!config.mappings.length)return bytes;
 if(kind==='docx'){
  const e=es.find(e=>e.name==='word/document.xml');let x=e.data.toString('utf8'),p=pars(x);
  const edits=config.mappings.map(m=>{const hit=p[m.paragraph];if(!hit||!safePara(hit[0]))throw Error('بند Word قابل جایگذاری نیست.');let old=hit[0],first=true;const token=escape('{{'+m.field+'}}');
   let next=old.replace(/<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>|<w:t\s*\/>/g,()=>{const text=first?token:'';first=false;return '<w:t xml:space="preserve">'+text+'</w:t>'});
   if(first){const run='<w:r><w:t xml:space="preserve">'+token+'</w:t></w:r>';next=/<w:p\s*\/>$/.test(next)?'<w:p>'+run+'</w:p>':next.replace('</w:p>',run+'</w:p>')}
   return {at:hit.index,len:old.length,next}});
  for(const m of edits.sort((a,b)=>b.at-a.at))x=x.slice(0,m.at)+m.next+x.slice(m.at+m.len);e.data=Buffer.from(x);
 }else{
  const allowed=new Set(sheetParts(es).map(s=>s.part));
  for(const m of config.mappings){const e=es.find(e=>e.name===m.part);if(!e||!allowed.has(m.part))throw Error('شیت Excel یافت نشد.');let x=e.data.toString('utf8');if(mergedCovered(x,m.cell))throw Error('سلول پوشیده شده در ادغام است؛ سلول آغازین ادغام را انتخاب کنید.');
   const all=[...x.matchAll(cellRE)],hit=all.find(a=>attr(a[0].slice(0,a[0].indexOf('>')+1),'r')===m.cell);
   const token='<is><t xml:space="preserve">'+escape('{{'+m.field+'}}')+'</t></is>';
   if(hit){if(/<f(?:\s|>|\/)/.test(hit[0]))throw Error('سلول فرمول‌دار را نمی‌توان به فیلد تبدیل کرد.');const open=hit[0].slice(0,hit[0].indexOf('>')+1).replace(/\s+t\s*=\s*(["'])(.*?)\1/g,'').replace(/\/?>$/,' t="inlineStr">');x=x.slice(0,hit.index)+open+token+'</c>'+x.slice(hit.index+hit[0].length)}
   else{const [r,c]=pos(m.cell),row=[...x.matchAll(/<row(?=\s|>)(?:\s[^>]*?)?\/>|<row(?=\s|>)(?:\s[^>]*?)?>[\s\S]*?<\/row>/g)].find(a=>+attr(a[0].slice(0,a[0].indexOf('>')+1),'r')===r);if(!row)throw Error('سطر مقصد در قالب وجود ندارد؛ یک سلول از سطر موجود انتخاب کنید.');const item='<c r="'+m.cell+'" t="inlineStr">'+token+'</c>';let old=row[0],next;
    if(/\/>$/.test(old)&&!old.includes('</row>'))next=old.replace(/\/>$/,'>')+item+'</row>';else{const after=[...old.matchAll(cellRE)].find(a=>{const a1=attr(a[0].slice(0,a[0].indexOf('>')+1),'r');return addrOK(a1)&&pos(a1)[1]>c});next=after?old.slice(0,after.index)+item+old.slice(after.index):old.replace('</row>',item+'</row>')}
    x=x.slice(0,row.index)+next+x.slice(row.index+old.length);
   }e.data=Buffer.from(x)
  }
 }return zip(es);
}
const pdfCss=m=>'<style>.tpl-content{padding:'+m.top+'in '+m.right+'in '+m.bottom+'in '+m.left+'in!important;box-sizing:border-box}</style>';
module.exports={FIELDS,inspect,settings,applyMappings,pdfCss};
