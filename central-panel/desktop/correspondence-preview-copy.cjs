'use strict';
const path=require('node:path').posix;
const {DOMParser,XMLSerializer}=require('@xmldom/xmldom');
const {readOfficeZip}=require('./office-font.cjs');

const inactivePart=/(?:^|\/)(?:_xmlsignatures|activex|embeddings|externalLinks|queryTables|customUI|webextensions|intlmacrosheets|macrosheets|pivotCache|pivotTables|model|slicerCaches|slicers|timelineCaches|timelines)\/|(?:^|\/)(?:vbaProject[^/]*\.bin|vbaData\.xml|connections\.xml|calcChain\.xml)$/i;
const inactiveRelation=/\/(?:digital-signature\/[^/]+|externalLink(?:Path)?|oleObject|package|control|activeXControl(?:Binary)?|attachedTemplate|vbaProject(?:Signature\w*)?|vbaData|queryTable|connections|calcChain|customUI|ui\/extensibility|webextension(?:taskpanes)?|(?:xl)?(?:intl)?macrosheet|pivotCache(?:Definition|Records)?|pivotTable|slicer(?:Cache)?|timeline(?:Cache)?|model)$/i;
const excelParts=new Set(['externalReferences','oleObjects','controls','queryTableParts','pivotTableParts','extLst']);
const wordParts=new Set(['instrText','delInstrText','fldChar','object','control','altChunk','attachedTemplate','mailMerge','updateFields']);
const officeField=/(?:\bDDE(?:AUTO)?\b|\bINCLUDE(?:TEXT|PICTURE)\b|\[(?!@)[^\]]+\][^!]*!|\b(?:WEBSERVICE|RTD|CALL|REGISTER\.ID|IMAGE|HYPERLINK)\s*\()/i;
const printReference=/^(?:(?:'[^'\[\]|]+'|[\w\u0080-\uFFFF .]+)!)?\$?(?:[A-Z]{1,3}(?:\$?\d+)?|\d+)(?::\$?(?:[A-Z]{1,3}(?:\$?\d+)?|\d+))?(?:,(?:(?:'[^'\[\]|]+'|[\w\u0080-\uFFFF .]+)!)?\$?(?:[A-Z]{1,3}(?:\$?\d+)?|\d+)(?::\$?(?:[A-Z]{1,3}(?:\$?\d+)?|\d+))?)*$/i;
const xml=bytes=>{
 const value=bytes.toString('utf8');
 if(/<!DOCTYPE|<!ENTITY/i.test(value))throw Error('ساختار XML پیش‌نمایش Office معتبر نیست.');
 return new DOMParser({onError:(level,message)=>{if(level!=='warning')throw Error(message)}}).parseFromString(value,'application/xml');
};
const serializer=new XMLSerializer();
const elements=doc=>Array.from(doc.getElementsByTagName('*'));
const remove=node=>node.parentNode?.removeChild(node);
const write=(part,doc)=>{part.data=Buffer.from(serializer.serializeToString(doc),'utf8')};

function ownerOf(name){
 if(name==='_rels/.rels')return '';
 return name.replace(/(^|\/)_rels\/([^/]+)\.rels$/,'$1$2');
}
function removeRelationships(entries,removed){
 const references=new Map();
 for(const part of entries.filter(part=>part.name.endsWith('.rels'))){
  const owner=ownerOf(part.name);
  if(removed.has(owner)){removed.add(part.name);continue}
  const ids=new Set(),doc=xml(part.data);
  for(const node of elements(doc).filter(node=>node.localName==='Relationship')){
   const uri=node.getAttribute('Target');
   let target='';
   if(!/^external$/i.test(node.getAttribute('TargetMode'))){
    try{target=path.resolve('/',path.dirname(owner),decodeURIComponent(uri)).slice(1)}catch{}
   }
   const type=node.getAttribute('Type');
   if(!target||removed.has(target)||inactiveRelation.test(type)){
    ids.add(node.getAttribute('Id'));
    remove(node);
   }
  }
  if(ids.size){references.set(owner,ids);write(part,doc)}
 }
 return references;
}
function applyContentTypes(parts,removed,kind){
 const part=parts.find(entry=>entry.name==='[Content_Types].xml');
 const doc=xml(part.data),main=kind==='docx'?'word/document.xml':'xl/workbook.xml';
 for(const node of elements(doc)){
  const name=(node.getAttribute('PartName')||'').slice(1);
  if(removed.has(name)||/vbaProject|activeX|digital-signature/i.test(node.getAttribute('ContentType')))remove(node);
  else if(node.localName==='Override'&&name===main){
   const type=kind==='docx'?'wordprocessingml.document':'spreadsheetml.sheet';
   node.setAttribute('ContentType','application/vnd.openxmlformats-officedocument.'+type+'.main+xml');
  }
 }
 write(part,doc);
}
function cleanContent(part,kind,ids){
 const doc=xml(part.data);
 const isSheet=/^xl\/worksheets\/[^/]+\.xml$/i.test(part.name);
 for(const node of elements(doc)){
  if(!node.parentNode)continue;
  const tag=node.localName;
  if(kind==='xlsx'){
   if(excelParts.has(tag)||(isSheet&&tag==='f')){remove(node);continue}
   if(tag==='definedName'&&(!/^_xlnm\.(?:Print_Area|Print_Titles|_FilterDatabase)$/i.test(node.getAttribute('name'))||!printReference.test(node.textContent))){remove(node);continue}
   if(['conditionalFormatting','dataValidation'].includes(tag)&&officeField.test(node.textContent)){remove(node);continue}
   if(tag==='table'&&node.getAttribute('tableType')==='queryTable'){
    node.removeAttribute('tableType');
    node.removeAttribute('connectionId');
   }
  }else{
   if(wordParts.has(tag)){remove(node);continue}
   if(tag==='fldSimple'){
    while(node.firstChild)node.parentNode.insertBefore(node.firstChild,node);
    remove(node);
    continue;
   }
  }
  for(const attr of Array.from(node.attributes)){
   if(ids?.has(attr.value)&&(/\/relationships$/i.test(attr.namespaceURI||'')||attr.localName==='relid'))node.removeAttributeNode(attr);
  }
 }
 write(part,doc);
}
function previewCopy(bytes,kind,zip){
 const parts=readOfficeZip(bytes,{opaque:true});
 const removed=new Set(parts.filter(part=>inactivePart.test(part.name)).map(part=>part.name));
 const refs=removeRelationships(parts,removed);
 applyContentTypes(parts,removed,kind);
 for(const part of parts){
  if(removed.has(part.name)||!part.name.endsWith('.xml')||part.name==='[Content_Types].xml')continue;
  if(part.name.startsWith(kind==='docx'?'word/':'xl/')||refs.has(part.name))cleanContent(part,kind,refs.get(part.name));
 }
 return Buffer.from(zip(parts.filter(part=>!removed.has(part.name))));
}
function checkPassiveOffice(bytes,ext){
 if(ext==='rtf'){
  if(/\\(?:obj|file|field|fld|script|link|xml|html|mhtml|data|bin)[a-z]*\b/i.test(bytes.toString('latin1')))throw Error('فایل RTF دارای ارجاع یا محتوای فعال است.');
  return;
 }
 const parts=readOfficeZip(bytes,{opaque:true,openDocument:true});
 const names=new Set(parts.map(part=>part.name));
 for(const part of parts){
  if(/(?:^|\/)(?:Basic|Scripts|Object \d+|ObjectReplacements)(?:\/|$)|\.bin$/i.test(part.name))throw Error('قالب OpenDocument دارای شیء یا محتوای فعال است.');
  if(!part.name.toLowerCase().endsWith('.xml'))continue;
  for(const node of elements(xml(part.data))){
   const tag=node.localName;
   if(/^(?:script|event-listeners|dde-link|dde-source|object(?:-ole)?|plugin|applet|floating-frame|section-source|table-source)$/i.test(tag))throw Error('قالب OpenDocument دارای اتصال یا محتوای فعال است.');
   for(const attr of Array.from(node.attributes)){
    if(attr.localName==='href'&&attr.namespaceURI==='http://www.w3.org/1999/xlink'&&!attr.value.startsWith('#')&&!names.has(attr.value.replace(/^\.\//,'')))throw Error('قالب OpenDocument دارای ارجاع خارجی است.');
    if(attr.localName==='formula'&&officeField.test(attr.value))throw Error('قالب OpenDocument دارای فرمول خارجی است.');
   }
  }
 }
}
function legacyWordTemplateCopy(bytes){
 const shift=bytes.readUInt16LE(30);
 if(shift!==9&&shift!==12)return null;
 const name=Buffer.from('WordDocument\0','utf16le');
 // Compound-file directory entries are 128 bytes. Only use a full-size
 // WordDocument stream with a recognized Word file information block.
 for(let entry=bytes.indexOf(name);entry>=0;entry=bytes.indexOf(name,entry+1)){
  if(entry%128||entry+128>bytes.length||bytes[entry+66]!==2||bytes.readUInt16LE(entry+64)!==name.length||bytes.readBigUInt64LE(entry+120)<4096n)continue;
  const start=(1+bytes.readUInt32LE(entry+116))*2**shift;
  if(start+12>bytes.length||bytes.readUInt16LE(start)!==0xA5EC)continue;
  const copy=Buffer.from(bytes);
  // The standalone preview does not include template AutoText records.
  copy.writeUInt16LE(0,start+8);
  copy.writeUInt16LE(copy.readUInt16LE(start+10)&~1,start+10);
  return copy;
 }
 return null;
}
module.exports={previewCopy,checkPassiveOffice,legacyWordTemplateCopy};
