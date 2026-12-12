'use strict';
const {readOfficeZip}=require('./office-font.cjs');
const {markWordControls}=require('./correspondence-office-anchors.cjs');
const xmlEscape=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const decode=s=>String(s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#x([0-9a-f]+);/gi,(_,x)=>{const n=parseInt(x,16);return n<=0x10ffff?String.fromCodePoint(n):''}).replace(/&#(\d+);/g,(_,x)=>{const n=Number(x);return n<=0x10ffff?String.fromCodePoint(n):''}).replace(/&amp;/g,'&');
const esc=s=>{s=String(s??'');if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s))throw Error('متن حاوی کاراکتر نامعتبر XML است.');return xmlEscape(s)};
function textNodes(xml,tag){
 return [...xml.matchAll(new RegExp('<'+tag+'(?=\\s|>)(?:\\s[^>]*?)?>([\\s\\S]*?)<\\/'+tag+'>','g'))].map(m=>({start:m.index,end:m.index+m[0].length,raw:m[0],text:decode(m[1]),open:m[0].slice(0,m[0].indexOf('>')+1)}));
}
function rewriteTextNode(node,tag,text){
 if(text===node.text)return node.raw;
 const start=node.open.replace(/\s+xml:space\s*=\s*(["'])[^"']*\1/g,'').replace(/>$/,' xml:space="preserve">');
 if(tag==='w:t'){const pieces=String(text).split(/\r\n|\r|\n/);return start+pieces.map(esc).join('</w:t><w:br/><w:t xml:space="preserve">')+'</w:t>'}
 return start+esc(text)+'</'+tag+'>';
}
// A token can span runs of a single logical paragraph/string, never two
// paragraphs or cells. All matches are found in the original text, so user
// values containing {{...}} are literal and never substituted again.
function fillContainer(xml,tag,values,allowBody=true,plainBodyKey='متن'){
 const nodes=textNodes(xml,tag),original=nodes.map(n=>n.text),texts=original.slice(),plain=original.join(''),matches=[...plain.matchAll(/\{\{([^{}]+)\}\}/g)].filter(m=>Object.hasOwn(values,m[1])&&(allowBody||m[1]!=='متن'&&m[1]!==plainBodyKey));
 let used=0,body=0;
 const at=pos=>{let offset=0;for(let n=0;n<original.length;n++){const end=offset+original[n].length;if(pos<end)return [n,pos-offset];offset=end}throw Error('موقعیت نشانه قالب نامعتبر است.')};
 for(const m of matches.reverse()){
  const [first,start]=at(m.index),[last,end]=at(m.index+m[0].length-1),value=String(values[m[1]]??'');
  if(first===last)texts[first]=texts[first].slice(0,start)+value+texts[first].slice(end+1);
  else{texts[first]=texts[first].slice(0,start)+value;for(let n=first+1;n<last;n++)texts[n]='';texts[last]=texts[last].slice(end+1)}
  used++;if(m[1]==='متن'||m[1]===plainBodyKey)body++;
 }
 let cursor=0,out='';for(let i=0;i<nodes.length;i++){const n=nodes[i];out+=xml.slice(cursor,n.start)+rewriteTextNode(n,tag,texts[i]);cursor=n.end}
 return {xml:out+xml.slice(cursor),used,body};
}
function richWordParagraph(p,blocks){
 const pOpen=p.slice(0,p.indexOf('>')+1),pPr=p.match(/<w:pPr(?:\s[^>]*)?>[\s\S]*?<\/w:pPr>|<w:pPr\s*\/>/)?.[0]||'';
 const firstRun=p.match(/<w:r(?=\s|>)(?:\s[^>]*)?>[\s\S]*?<\/w:r>/)?.[0]||'';
 const rPr=firstRun.match(/<w:rPr(?:\s[^>]*)?>[\s\S]*?<\/w:rPr>|<w:rPr\s*\/>/)?.[0]||'';
 function marks(run){
  const tags=[];if(run.b&&!/<w:b(?:\s|\/|>)/.test(rPr))tags.push('<w:b/><w:bCs/>');if(run.i&&!/<w:i(?:\s|\/|>)/.test(rPr))tags.push('<w:i/><w:iCs/>');if(run.u&&!/<w:u(?:\s|\/|>)/.test(rPr))tags.push('<w:u w:val="single"/>');if(run.st&&!/<w:strike(?:\s|\/|>)/.test(rPr))tags.push('<w:strike/>');
  if(!tags.length)return rPr;if(!rPr||/<w:rPr\s*\/>/.test(rPr))return '<w:rPr>'+tags.join('')+'</w:rPr>';return rPr.replace('</w:rPr>',tags.join('')+'</w:rPr>');
 }
 const one=run=>'<w:r>'+marks(run)+'<w:t xml:space="preserve">'+String(run.text??'').split(/\r\n|\r|\n/).map(esc).join('</w:t><w:br/><w:t xml:space="preserve">')+'</w:t></w:r>';
 let paragraphCount=0;const paragraph=runs=>(paragraphCount++===0?pOpen:pOpen.replace(/\s+(?:w14:paraId|w14:textId)\s*=\s*(["'])[^"']*\1/g,''))+pPr+(runs||[]).map(one).join('')+'</w:p>';
 const out=[];
 for(const b of blocks||[]){if(!b)continue;if(b.t==='p'||b.t==='h')out.push(paragraph(b.runs));else if(b.t==='ul'||b.t==='ol')for(const [i,item] of (b.items||[]).entries())out.push(paragraph([{text:(b.t==='ol'?(i+1)+'. ':'• ')},...(item.runs||[])]));else if(b.t==='table'){const rows=b.rows||[];if(rows.length>30||rows.some(r=>!Array.isArray(r)||r.length>10))throw Error('جدول متن بیش از محدوده مجاز است.');const count=Math.max(0,...rows.map(r=>r.length));if(!count)continue;const borders=['top','left','bottom','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="4" w:color="auto"/>').join('');let table='<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>'+borders+'</w:tblBorders><w:tblLayout w:type="autofit"/></w:tblPr><w:tblGrid>'+Array.from({length:count},()=>'<w:gridCol/>').join('')+'</w:tblGrid>';for(const row of rows){table+='<w:tr>';for(let c=0;c<count;c++){const v=row[c]||{};table+='<w:tc><w:tcPr><w:tcW w:w="'+Math.floor(5000/count)+'" w:type="pct"/></w:tcPr><w:p>'+one({text:v.text||'',b:!!v.header})+'</w:p></w:tc>'}table+='</w:tr>'}out.push(table+'</w:tbl>',paragraph([]))}}
 return out.join('')||paragraph([]);
}
function fillOfficeTemplate(bytes,format,doc,values,zip){
 const entries=readOfficeZip(bytes);let used=0,body=0;
 const add=result=>{used+=result.used;body+=result.body;return result.xml};
 if(format==='docx'){
  for(const e of entries){if(!/^word\/(?:document|header\d*|footer\d*)\.xml$/.test(e.name))continue;const main=e.name==='word/document.xml';
   const original=e.data.toString('utf8');let plainBodyKey='__DM_PLAIN_BODY__';while(original.includes(plainBodyKey)||Object.hasOwn(values,plainBodyKey))plainBodyKey+='_';const localValues={...values,[plainBodyKey]:values['متن']??''};
   const xml=markWordControls(original,Object.keys(values),values,main,plainBodyKey).replace(/<w:p(?=\s|>)(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g,p=>{
    const text=textNodes(p,'w:t').map(n=>n.text).join('');
    // An entire, ordinary body marker inherits the original paragraph/run
    // formatting; no central font, margin or invented letterhead.
    if(main&&text.trim()==='{{متن}}'&&!/<w:(?:drawing|pict|object|fldChar|fldSimple|instrText|sdt|hyperlink|bookmarkStart|bookmarkEnd|sectPr|commentRangeStart|commentRangeEnd|numPr)\b/i.test(p)){used++;body++;return richWordParagraph(p,doc.blocks)}
    return add(fillContainer(p,'w:t',localValues,main,plainBodyKey));
   });e.data=Buffer.from(xml);
  }
 }else if(format==='xlsx'){
  const sheets=entries.filter(e=>/^xl\/worksheets\/sheet\d+\.xml$/.test(e.name)),referenced=new Set();
  for(const e of sheets){const x=e.data.toString('utf8');for(const c of x.matchAll(/<c(?=\s|>)(?:\s[^>]*)?>[\s\S]*?<\/c>/g)){if(/\st\s*=\s*["']s["']/.test(c[0].slice(0,c[0].indexOf('>')+1))){const n=/<v>(\d+)<\/v>/.exec(c[0]);if(n)referenced.add(+n[1])}}e.data=Buffer.from(x.replace(/<is(?=\s|>)(?:\s[^>]*)?>[\s\S]*?<\/is>/g,s=>add(fillContainer(s,'t',values))))}
  const shared=entries.find(e=>e.name==='xl/sharedStrings.xml');if(shared){let i=-1;shared.data=Buffer.from(shared.data.toString('utf8').replace(/<si(?=\s|>)(?:\s[^>]*)?>[\s\S]*?<\/si>/g,s=>{i++;return referenced.has(i)?add(fillContainer(s,'t',values)):s}))}
 }else throw Error('نوع قالب Office نامعتبر است.');
 if(!used)throw Error('ابتدا محل حداقل یک فیلد را در تنظیم قالب مشخص کنید.');
 if(String(values['متن']??'').trim()&&!body)throw Error('محل متن اصلی در قالب تعیین نشده است. از تنظیم قالب یا برنامه اصلی استفاده کنید.');
 return zip(entries);
}
module.exports={fillOfficeTemplate,fillContainer};
