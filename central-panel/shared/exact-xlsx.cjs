'use strict';
// Minimal OOXML workbook with uncompressed ZIP entries, typed numeric cells and inline text.
// Runs in renderer without Node, external services or macros.
function buildExactXlsx(sheets){
 const enc=s=>new TextEncoder().encode(s);
 const xml=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 const files=[];
 const add=(name,body)=>files.push([enc(name),enc(decl+body)]);
 const col=n=>{let s='';for(;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s};
 if(!Array.isArray(sheets)||sheets.length<1||sheets.length>8)throw Error('Invalid worksheets');
 add('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>');
 add('_rels/.rels','<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 add('xl/workbook.xml','<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><bookViews><workbookView/></bookViews><sheets>'+sheets.map((s,i)=>'<sheet name="'+xml(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>');
 add('xl/_rels/workbook.xml.rels','<Relationships xmlns="'+pkg+'">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'</Relationships>');
 sheets.forEach((s,i)=>{
  const rows=s.rows.map((r,j)=>'<row r="'+(j+1)+'">'+r.map((v,k)=>{
   const cell=col(k+1)+(j+1);
   return typeof v==='number'&&Number.isFinite(v)?'<c r="'+cell+'"><v>'+v+'</v></c>':'<c r="'+cell+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
  }).join('')+'</row>').join('');
  const width=Math.max(1,...s.rows.map(r=>r.length)),last=col(width)+Math.max(1,s.rows.length);
  add('xl/worksheets/sheet'+(i+1)+'.xml','<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0" rightToLeft="1"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="'+width+'" width="21" customWidth="1"/></cols><sheetData>'+rows+'</sheetData><autoFilter ref="A1:'+last+'"/></worksheet>');
 });
 const crc=b=>{let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0};
 const parts=[],central=[];let offset=0,centralLength=0;
 function header(size){const b=new Uint8Array(size),v=new DataView(b.buffer);return {b,u16:(i,x)=>v.setUint16(i,x,true),u32:(i,x)=>v.setUint32(i,x,true)}}
 for(const [name,data] of files){const c=crc(data),h=header(30),z=header(46);
  h.u32(0,0x04034b50);h.u16(4,20);h.u16(6,0x800);h.u16(12,0x21);h.u32(14,c);h.u32(18,data.length);h.u32(22,data.length);h.u16(26,name.length);
  z.u32(0,0x02014b50);z.u16(4,20);z.u16(6,20);z.u16(8,0x800);z.u16(14,0x21);z.u32(16,c);z.u32(20,data.length);z.u32(24,data.length);z.u16(28,name.length);z.u32(42,offset);
  parts.push(h.b,name,data);central.push(z.b,name);offset+=30+name.length+data.length;centralLength+=46+name.length;
 }
 const end=header(22);end.u32(0,0x06054b50);end.u16(8,files.length);end.u16(10,files.length);end.u32(12,centralLength);end.u32(16,offset);
 const out=new Uint8Array(offset+centralLength+22);let pos=0;for(const p of [...parts,...central,end.b]){out.set(p,pos);pos+=p.length}return out;
}
module.exports={buildExactXlsx};
