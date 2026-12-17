'use strict';
const {createHash}=require('node:crypto'),path=require('node:path'),fs=require('node:fs/promises');
const {inspect,fillTemplate}=require('./warehouse-word-template.cjs');
const {excelParts,readExcelFile}=require('./excel-file.cjs');
const {createGrid}=require('../shared/grid-core.cjs');
const {createWarehouseImport}=require('../shared/warehouse-import.cjs');
const {buildExactXlsx}=require('../shared/exact-xlsx.cjs');
const {DOMParser}=require('@xmldom/xmldom');
const {writeAtomic}=require('./atomic-output.cjs');
const {currentFamily,selectedOfficeFont,readOfficeZip}=require('./office-font.cjs');
const {lookup}=require('./pilot-policy.cjs');
const {zip}=require(path.resolve(__dirname,'../..',path.dirname(path.dirname(lookup('correspondence').path)),'lib/zip.js'));
const model=createWarehouseImport();
function parseImport(p){
 if(!['materials','arrivals','order-matrix'].includes(p?.kind)||typeof p.name!=='string'||!p.name.toLowerCase().endsWith('.xlsx')||!(p.bytes instanceof Uint8Array)||p.bytes.byteLength>16*1024*1024)throw Error('فقط فایل XLSX تا ۱۶ مگابایت');
 const parts=excelParts(p.bytes);
 const parsed=readExcelFile(parts,createGrid(),DOMParser,{cachedOnly:true});
 const sheets=parsed.map(x=>x.sheet),cachedFormulaCount=parsed.reduce((n,s)=>n+s.cachedFormulaCount,0);
 return {...(p.kind==='order-matrix'?{matrix:model.parseMatrix(sheets)}:{rows:model.parse(sheets,p.kind)}),cachedFormulaCount,hash:createHash('sha256').update(p.bytes).digest('hex'),fileName:path.basename(p.name)};
}
const text=v=>String(v??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').slice(0,500);
const xml=v=>text(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const docNS='http://schemas.openxmlformats.org/wordprocessingml/2006/main',relNS='http://schemas.openxmlformats.org/package/2006/relationships';
function orderDocument(order){
 if(!order||!Array.isArray(order.items)||!order.items.length||order.items.length>300||order.items.some(r=>!text(r.name).trim()||!text(r.unit).trim()||!Number.isFinite(Number(r.qty))||Number(r.qty)<=0))throw Error('ردیف سفارش نامعتبر');
 const p=(v,b=false)=>'<w:p><w:pPr><w:bidi/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Tahoma" w:hAnsi="Tahoma" w:cs="Tahoma"/><w:rtl/>'+(b?'<w:b/><w:bCs/>':'')+'</w:rPr><w:t xml:space="preserve">'+xml(v)+'</w:t></w:r></w:p>';
 const widths=[650,2700,1500,1100,1200,1800],row=(values,head=false)=>'<w:tr><w:trPr><w:cantSplit/>'+(head?'<w:tblHeader/>':'')+'</w:trPr>'+values.map((v,i)=>'<w:tc><w:tcPr><w:tcW w:w="'+widths[i]+'" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>'+p(v,head)+'</w:tc>').join('')+'</w:tr>';
 const table='<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(x=>'<w:'+x+' w:val="single" w:sz="4"/>').join('')+'</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>'+widths.map(w=>'<w:gridCol w:w="'+w+'"/>').join('')+'</w:tblGrid>'+row(['ردیف','شرح کالا','مشخصات','واحد','مقدار','محل مصرف'],true)+order.items.map((r,i)=>row([i+1,r.name,r.spec,r.unit,r.qty,r.dest||order.destination])).join('')+'</w:tbl>';
 const body=p('فرم درخواست کالا',true)+p('شماره: '+text(order.no)+'    تاریخ: '+text(order.date))+p('درخواست‌کننده: '+text(order.requester)+'    واحد: '+text(order.unitName))+p('مقصد: '+text(order.destination))+table+p('درخواست‌کننده: ................     تأییدکننده: ................')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:bottom="1134" w:left="1134" w:right="1134"/><w:bidi/></w:sectPr>';
 const ct='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
 const rel='<Relationships xmlns="'+relNS+'"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
 return zip([{name:'[Content_Types].xml',data:ct},{name:'_rels/.rels',data:rel},{name:'word/document.xml',data:'<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="'+docNS+'"><w:body>'+body+'</w:body></w:document>'}]);
}
async function balanceWorkbook(rows){
 if(!Array.isArray(rows)||rows.length>10000||rows.some(r=>!['ordered','arrived','consumed','onSite','remaining'].every(k=>Number.isFinite(r[k]))))throw Error('بالانس نامعتبر');
 const data=[['کد','شرح','مشخصات','واحد','سفارش','ورود','مصرف','پای کار','مانده','وضعیت'],...rows.map(r=>[text(r.code),text(r.name),text(r.spec),text(r.unit),r.ordered,r.arrived,r.consumed,r.onSite,r.remaining,text(r.status)])];
 return buildExactXlsx([{name:'بالانس',rows:data,report:true,rtl:true,center:true}],{fontFamily:await currentFamily()});
}
function officeHandler(win,overrides={}){
 const save=overrides.save||((ext,name)=>require('electron').dialog.showSaveDialog(win,{title:'ذخیره خروجی',defaultPath:name,filters:[{name:ext.toUpperCase(),extensions:[ext]}]}));
 return async p=>{
  if(p?.op==='parse')return parseImport(p);
  if(p?.op==='order-template'){
   const pick=overrides.pickTemplate||(()=>require('electron').dialog.showOpenDialog(win,{title:'انتخاب قالب تأییدشده درخواست کالا',properties:['openFile'],filters:[{name:'Word',extensions:['docx']}]}));
   const chosen=await pick();if(chosen.canceled||!chosen.filePaths?.[0])return {cancelled:true};
   const source=chosen.filePaths[0],stat=await fs.lstat(source);
   if(path.extname(source).toLowerCase()!=='.docx'||!stat.isFile()||stat.isSymbolicLink()||stat.size>16*1024*1024)throw Error('فقط قالب DOCX تا ۱۶ مگابایت');
   const original=await fs.readFile(source),entries=readOfficeZip(original);inspect(entries);
   const select=overrides.chooseVariant||(()=>require('electron').dialog.showMessageBox(win,{type:'question',title:'انتخاب فرم',message:'کدام جدول مستقل قالب مبنای این سفارش باشد؟',detail:'برای بیش از ۸ قلم، همان فرم در صفحه بعد تکرار می‌شود؛ سفارش در دو فرم تکراری ثبت نمی‌شود.',buttons:['فرم اول','فرم دوم','انصراف'],defaultId:2,cancelId:2}));
   const {response}=await select();if(![0,1].includes(response))return {cancelled:true};
   const bytes=zip(fillTemplate(entries,p.order,response));
   const dest=await save('docx','درخواست کالا.docx');if(dest.canceled||!dest.filePath)return {cancelled:true};
   if(path.extname(dest.filePath).toLowerCase()!=='.docx'||path.resolve(dest.filePath).toLowerCase()===path.resolve(source).toLowerCase())throw Error('خروجی باید کپی مستقل قالب باشد');
   await writeAtomic(dest.filePath,bytes);return {saved:true};
  }
  const ext=p?.op==='order'?'docx':p?.op==='balance'?'xlsx':null;if(!ext)throw Error('عملیات نامعتبر');
  const bytes=ext==='docx'?await selectedOfficeFont(orderDocument(p.order),'docx'):await balanceWorkbook(p.rows);
  const dest=await save(ext,ext==='docx'?'درخواست کالا.docx':'بالانس انبار.xlsx');
  if(dest.canceled||!dest.filePath)return {cancelled:true};
  if(path.extname(dest.filePath).toLowerCase()!=='.'+ext)throw Error('پسوند نامعتبر');
  await writeAtomic(dest.filePath,bytes);return {saved:true};
 };
}
module.exports={parseImport,orderDocument,balanceWorkbook,officeHandler};
