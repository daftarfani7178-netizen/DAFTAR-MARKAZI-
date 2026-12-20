'use strict';
const {DOMParser,XMLSerializer}=require('@xmldom/xmldom');
const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R='http://schemas.openxmlformats.org/package/2006/relationships';
const xml=part=>{
 const s=part.data.toString('utf8');
 if(/<!DOCTYPE|<!ENTITY/i.test(s))throw Error('XML قالب نامعتبر');
 return new DOMParser({onError:(level,message)=>{if(level!=='warning')throw Error(message)}}).parseFromString(s,'application/xml');
};
const direct=(node,name)=>Array.from(node?.childNodes||[]).filter(n=>n.nodeType===1&&n.namespaceURI===W&&n.localName===name);
const all=(node,name)=>Array.from(node.getElementsByTagNameNS(W,name));
const attr=(node,name)=>node?.getAttributeNS(W,name);
const text=node=>all(node,'t').map(n=>n.textContent).join('');
const clean=v=>{const s=String(v??'');if(s.length>500||/[\x00-\x1f\ufffe\uffff]/.test(s))throw Error('متن سفارش نامعتبر یا طولانی');return s};
const norm=v=>String(v).replace(/[ي]/g,'ی').replace(/[ك]/g,'ک').replace(/[\s\u200c:]/g,'');
const gridSpec=[
 {widths:[603,1597,1597,1627,317,317,344,868,1124,633,1744],meta:[3,3,4,1],item:[1,3,3,1,3],sign:[2,3,4,2]},
 {widths:[603,1596,1597,1628,477,503,867,1124,633,1744],meta:[3,2,4,1],item:[1,3,2,1,3],sign:[2,2,4,2]}
];
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Word adds a bibliography even to blank forms. Strip only its empty,
// unbound package; all other custom XML still goes through rejection.
function withoutEmptyBibliography(entries){
 const parts=entries.filter(e=>/^customXml\//i.test(e.name));
 if(!parts.length)return entries;
 const expected=['customXml/item1.xml','customXml/itemProps1.xml','customXml/_rels/item1.xml.rels'];
 if(parts.length!==3||!expected.every(n=>parts.some(e=>e.name===n)))return entries;
 const [sources,props,rels]=expected.map(n=>xml(parts.find(e=>e.name===n)).documentElement);
 const bib='http://schemas.openxmlformats.org/officeDocument/2006/bibliography';
 const ds='http://schemas.openxmlformats.org/officeDocument/2006/customXml';
 const refs=props.getElementsByTagNameNS(ds,'schemaRef');
 const links=rels.getElementsByTagNameNS(R,'Relationship');
 if(sources.namespaceURI!==bib||sources.localName!=='Sources'||sources.textContent.trim()||sources.getElementsByTagName('*').length||
    props.namespaceURI!==ds||props.localName!=='datastoreItem'||refs.length!==1||refs[0].getAttributeNS(ds,'uri')!==bib||
    links.length!==1||links[0].getAttribute('TargetMode')||links[0].getAttribute('Target')!=='itemProps1.xml'||
    !links[0].getAttribute('Type').endsWith('/customXmlProps'))return entries;
 return entries.filter(e=>!parts.includes(e)).map(e=>{
  if(!['word/_rels/document.xml.rels','[Content_Types].xml'].includes(e.name))return e;
  const d=xml(e);
  for(const n of Array.from(d.documentElement.childNodes).filter(n=>n.nodeType===1)){
   if((n.localName==='Override'&&expected.includes((n.getAttribute('PartName')||'').slice(1)))||
      (n.localName==='Relationship'&&!n.getAttribute('TargetMode')&&n.getAttribute('Target')==='../customXml/item1.xml'&&n.getAttribute('Type').endsWith('/customXml')))n.parentNode.removeChild(n);
  }
  return {...e,data:Buffer.from(new XMLSerializer().serializeToString(d))};
 });
}
function inspect(entries){
 entries=withoutEmptyBibliography(entries);
 const main=entries.find(e=>e.name==='word/document.xml');
 if(!main)throw Error('قالب DOCX معتبر نیست');
 for(const e of entries){
  if(/(?:^|\/)(?:activex|embeddings|customUI|webextensions|customXml|_xmlsignatures)\/|(?:^|\/)vbaProject[^/]*\.bin$/i.test(e.name))throw Error('قالب دارای محتوای فعال است');
  if(e.name.endsWith('.rels')){
   const d=xml(e);for(const rel of Array.from(d.getElementsByTagNameNS(R,'Relationship')))if(/^external$/i.test(rel.getAttribute('TargetMode'))||/\/(?:attachedTemplate|oleObject|package|control|altChunk|aFChunk|mailMergeSource)$/i.test(rel.getAttribute('Type')))throw Error('قالب دارای اتصال خارجی یا محتوای فعال است');
  }
  if(/^word\/.*\.xml$/i.test(e.name)){
   const d=xml(e);for(const tag of ['altChunk','object','control','attachedTemplate','mailMerge','instrText','fldSimple','fldChar','ins','del'])if(all(d,tag).length)throw Error('قالب باید بدون فیلد اجرایی و تغییرات بازبینی باشد');
  }
 }
 const doc=xml(main),body=direct(doc.documentElement,'body')[0],tables=direct(body,'tbl'),sections=all(doc,'sectPr');
 const sec=sections[0],size=direct(sec,'pgSz')[0];
 if(!body||tables.length!==2||sections.length!==1||direct(body,'sectPr')[0]!==sec||attr(size,'w')!=='11906'||attr(size,'h')!=='8391'||attr(size,'orient')!=='landscape'||!direct(sec,'headerReference').length)throw Error('قالب باید ساختار دو فرم A5 افقی Rev-02 و سربرگ را داشته باشد');
 for(const [i,t] of tables.entries()){
  const g=gridSpec[i],rows=direct(t,'tr'),widths=direct(direct(t,'tblGrid')[0],'gridCol').map(n=>Number(attr(n,'w')));
  if(!equal(widths,g.widths)||rows.length!==12||!direct(direct(t,'tblPr')[0],'bidiVisual').length||all(t,'vMerge').length||all(t,'tbl').length)throw Error('شبکه فرم '+(i+1)+' با Rev-02 مطابقت ندارد');
  for(const [j,row] of rows.entries()){
   const cells=direct(row,'tc'),spans=cells.map(c=>Number(attr(direct(direct(c,'tcPr')[0],'gridSpan')[0],'val')||1));
   if(!equal(spans,j===0?g.meta:j<=9?g.item:g.sign))throw Error('ادغام ردیف '+(j+1)+' فرم '+(i+1)+' نامعتبر است');
  }
  if(!equal(direct(rows[1],'tc').map(c=>norm(text(c))),['ردیف','شرحکالا','تعداددرخواستی','واحد','محلمصرف']))throw Error('عنوان ستون‌های قالب نامعتبر');
  if(!['نامدرخواستکننده','نامواحد','تاریخدرخواست','شمارهدرخواست'].every((v,j)=>norm(text(direct(rows[0],'tc')[j])).startsWith(v)))throw Error('مشخصات سربرگ جدول نامعتبر');
 }
 return {doc,body,tables,sec,main,entries};
}
function replaceCell(doc,cell,value){
 const ps=direct(cell,'p');if(!ps.length)throw Error('خانه بدون پاراگراف');
 const nodes=all(cell,'t');if(nodes.length){nodes[0].textContent=value;nodes[0].setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');for(const n of nodes.slice(1))n.textContent='';return}
 const p=ps[0],r=direct(p,'r')[0]||doc.createElementNS(W,'w:r');if(!r.parentNode)p.appendChild(r);
 const t=doc.createElementNS(W,'w:t');t.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');t.textContent=value;r.appendChild(t);
}
function fillTemplate(entries,order,variant){
 if(![0,1].includes(variant)||!Array.isArray(order?.items)||!order.items.length||order.items.length>300)throw Error('فرم یا سفارش نامعتبر');
 if(order.items.some(r=>!clean(r.name).trim()||!clean(r.unit).trim()||!Number.isFinite(Number(r.qty))||Number(r.qty)<=0))throw Error('قلم سفارش نامعتبر');
 const {doc,body,tables,sec,main,entries:output}=inspect(entries),source=tables[variant],tail=[];
 // Keep the selected form's adjacent non-table paragraphs only; never copy the second order's data.
 for(let p=source.nextSibling;p&&p!==sec&&!(p.nodeType===1&&p.namespaceURI===W&&p.localName==='tbl');p=p.nextSibling)if(p.nodeType===1&&p.namespaceURI===W&&p.localName==='p'&&text(p).trim())tail.push(p.cloneNode(true));
 const pages=Math.ceil(order.items.length/8);
 for(const node of Array.from(body.childNodes))if(node!==sec)body.removeChild(node);
 for(let page=0;page<pages;page++){
  if(page){const p=doc.createElementNS(W,'w:p'),r=doc.createElementNS(W,'w:r'),br=doc.createElementNS(W,'w:br');br.setAttributeNS(W,'w:type','page');r.appendChild(br);p.appendChild(r);body.insertBefore(p,sec)}
  const table=source.cloneNode(true),rows=direct(table,'tr');
  const metadata=['نام درخواست کننده: '+clean(order.requester),'نام واحد: '+clean(order.unitName),'تاریخ درخواست: '+clean(order.date),'شماره درخواست: '+clean(order.no)+(pages>1?' ('+(page+1)+'/'+pages+')':'')];
  direct(rows[0],'tc').forEach((c,i)=>replaceCell(doc,c,metadata[i]));
  for(let i=0;i<8;i++){
   const it=order.items[page*8+i],values=it?[String(page*8+i+1),clean([it.name,it.spec].filter(Boolean).join(' / ')),clean(it.qty),clean(it.unit),clean(it.dest||order.destination)]:['','','','',''];
   direct(rows[i+2],'tc').forEach((c,j)=>replaceCell(doc,c,values[j]));
  }
  direct(rows[11],'tc').forEach(c=>replaceCell(doc,c,''));
  // Cloned paragraphs must not reuse Office paragraph IDs across pages.
  if(page)for(const n of Array.from(table.getElementsByTagName('*')))for(const a of Array.from(n.attributes||[]))if(['paraId','textId'].includes(a.localName))n.removeAttributeNode(a);
  body.insertBefore(table,sec);
  for(const p of tail){const clone=p.cloneNode(true);if(page)for(const n of [clone,...Array.from(clone.getElementsByTagName('*'))])for(const a of Array.from(n.attributes||[]))if(['paraId','textId'].includes(a.localName))n.removeAttributeNode(a);body.insertBefore(clone,sec)}
 }
 return output.map(e=>e===main?{name:e.name,data:Buffer.from(new XMLSerializer().serializeToString(doc),'utf8')}:e);
}
module.exports={inspect,fillTemplate};
