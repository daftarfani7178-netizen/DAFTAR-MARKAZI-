'use strict';
// Deliberate opt-in names only: never guess which generic Office fields to replace.
const aliases=Object.freeze({number:'شماره',date:'تاریخ',subject:'موضوع',recipient:'گیرنده',recipientattn:'گیرنده‌عطف',type:'نوع',project:'پروژه',discipline:'رشته',place:'محل',org:'شرکت',orgsub:'واحد',sender:'امضا',sendertitle:'سمت',priority:'اولویت',attachment:'پیوست',cc:'رونوشت',time:'ساعت',body:'متن'});
const decode=s=>String(s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#x([0-9a-f]+);/gi,(_,x)=>{const n=parseInt(x,16);return n<=0x10ffff?String.fromCodePoint(n):''}).replace(/&#(\d+);/g,(_,x)=>{const n=Number(x);return n<=0x10ffff?String.fromCodePoint(n):''}).replace(/&amp;/g,'&');
const attr=(x,name)=>decode(new RegExp('(?:^|\\s)'+name+'\\s*=\\s*(["\\x27])([\\s\\S]*?)\\1').exec(x)?.[2]||'');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function fieldOf(name,fields){if(!/^DM_/i.test(name))return null;const suffix=name.slice(3),alias=aliases[suffix.toLowerCase()];return fields.includes(alias)?alias:fields.includes(suffix)?suffix:null}
function excelAnchors(entries,sheets,fields){
 const workbook=entries.find(e=>e.name==='xl/workbook.xml')?.data.toString('utf8')||'',out=[];
 for(const m of workbook.matchAll(/<definedName(?=\s|>)(?:\s[^>]*)?>[\s\S]*?<\/definedName>/g)){
  const head=m[0].slice(0,m[0].indexOf('>')+1),name=attr(head,'name'),field=fieldOf(name,fields);if(!field)continue;
  const formula=decode(m[0].slice(head.length,-'</definedName>'.length)).trim();
  const hit=/^(?:'((?:[^']|'')+)'|([^'!\[\]:]+))!\$([A-Z]{1,3})\$([1-9]\d{0,6})$/i.exec(formula);
  const sheet=hit&&sheets.find(s=>s.name.toLowerCase()===(hit[1]?.replace(/''/g,"'")||hit[2]).toLowerCase());
  const cell=hit?(hit[3]+hit[4]).toUpperCase():null;
  out.push({name,field,part:sheet?.part||null,cell,supported:!!sheet&&!!cell,reason:sheet&&cell?'':'فقط ارجاع مطلق به یک سلول داخلی پشتیبانی می‌شود.'});
 }
 return out;
}
function wordControls(xml,fields){
 const stack=[],out=[];
 for(const m of xml.matchAll(/<\/?w:sdt(?=\s|>)(?:\s[^>]*)?>/g)){
  if(m[0].startsWith('</')){const start=stack.pop();if(!start)continue;const raw=xml.slice(start.at,m.index+m[0].length),pr=raw.match(/<w:sdtPr(?=\s|>)(?:\s[^>]*)?>[\s\S]*?<\/w:sdtPr>/)?.[0]||'',name=attr(pr.match(/<w:tag(?=\s|\/|>)[^>]*>/)?.[0]||'','w:val'),field=fieldOf(name,fields);if(!field)continue;
   const content=raw.match(/<w:sdtContent(?=\s|>)(?:\s[^>]*)?>[\s\S]*?<\/w:sdtContent>/)?.[0]||'';
   const nested=start.nested||stack.length>0,complex=/<w:(?:dataBinding|lock|date|comboBox|dropDownList|picture|docPartObj|docPartList|citation|group|equation|temporary)\b|<w(?:14|15):(?:checkbox|repeatingSection|repeatingSectionItem)\b/i.test(pr);
   const unsafe=/<w:(?:tbl|tr|tc|drawing|pict|object|fldChar|fldSimple|instrText|hyperlink|bookmarkStart|bookmarkEnd|sectPr|commentRangeStart|commentRangeEnd)\b/i.test(content);
   const paragraphs=[...content.matchAll(/<w:p(?=\s|>)/g)].length,textNodes=[...content.matchAll(/<w:t(?=\s|>)(?:\s[^>]*)?>[\s\S]*?<\/w:t>/g)].length;
   const plain=/<w:text(?=\s|\/|>)/.test(pr),multiline=/\bw:multiLine\s*=\s*["'](?:1|true|on)["']/i.test(pr);
   const supported=!nested&&!complex&&!unsafe&&!!content&&paragraphs<=1&&textNodes>0;
   out.push({name,field,at:start.at,end:m.index+m[0].length,raw,pr,content,plain,multiline,supported,reason:supported?'':'کنترل پیچیده، قفل‌شده، متصل به داده یا بدون متن ساده است.'});
  }else{if(stack.length)stack[stack.length-1].nested=true;stack.push({at:m.index,nested:false})}
 }
 return out.sort((a,b)=>a.at-b.at);
}
function markWordControls(xml,fields,values,main,plainBodyKey='متن'){
 const controls=wordControls(xml,fields);
 for(const c of controls){if(!c.supported||!main&&c.field==='متن')throw Error('کنترل Word '+c.name+' برای تکمیل داخلی پشتیبانی نمی‌شود؛ از برنامه اصلی استفاده کنید.');if(c.plain&&!c.multiline&&/[\r\n]/.test(String(values[c.field]??'')))throw Error('کنترل Word '+c.name+' تک‌خطی است؛ حالت چندخطی را فعال کنید.')}
 for(const c of controls.reverse()){
  let first=true;
  const content=c.content.replace(/<w:t(?=\s|>)(?:\s[^>]*)?>[\s\S]*?<\/w:t>/g,()=>{const v=first?esc('{{'+(c.plain&&c.field==='متن'?plainBodyKey:c.field)+'}}'):'';first=false;return '<w:t xml:space="preserve">'+v+'</w:t>'});
  const pr=c.pr.replace(/<w:showingPlcHdr(?=\s|\/|>)[^>]*\/>|<w:showingPlcHdr(?=\s|>)[^>]*>[\s\S]*?<\/w:showingPlcHdr>/g,'');
  const next=c.raw.replace(c.pr,()=>pr).replace(c.content,()=>content);xml=xml.slice(0,c.at)+next+xml.slice(c.end);
 }
 return xml;
}
module.exports={fieldOf,excelAnchors,wordControls,markWordControls};
