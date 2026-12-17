import test from 'node:test';import assert from 'node:assert/strict';import file from '../desktop/excel-file.cjs';import xlsx from '../shared/exact-xlsx.cjs';
test('xlsx import extracts only workbook metadata and validated worksheet XML',()=>{const bytes=xlsx.buildExactXlsx([{name:'AFTER',grid:true,rows:[['POS','T12'],['total',12]],merges:[[1,0,1,0]],styles:{'0,0':{fill:'#123456'}}}]);const p=file.excelParts(bytes);assert.ok(p['xl/workbook.xml']);assert.match(p['xl/worksheets/sheet1.xml'],/POS/);assert.match(p['xl/styles.xml'],/123456/);assert.ok(!p['[Content_Types].xml']);assert.throws(()=>file.excelParts(Buffer.from('PK')));});

test('xlsx import rejects oversized packages and Office active-content parts',()=>{
 assert.throws(()=>file.excelParts(new Uint8Array(32*1024*1024+1)),/بیش از حد/);
 const bytes=Buffer.from(xlsx.buildExactXlsx([{name:'Control',rows:[['text only']]}]));
 const name='xl/worksheets/sheet1.xml',prefix='xl/activeX/';
 const replacement=prefix+'x'.repeat(name.length-prefix.length);
 let matches=0;
 for(let at=bytes.indexOf(name);at>=0;at=bytes.indexOf(name,at+name.length)){
  const local=at>=30&&bytes.readUInt32LE(at-30)===0x04034b50;
  const central=at>=46&&bytes.readUInt32LE(at-46)===0x02014b50;
  if(!local&&!central)continue;
  bytes.write(replacement,at,'ascii');
  matches++;
 }
 assert.equal(matches,2);
 assert.throws(()=>file.excelParts(bytes),/ماکرو یا شیء اجرایی/);
});

import {DOMParser} from '@xmldom/xmldom';
import grid from '../shared/grid-core.cjs';
test('warehouse cache-only Excel reader retains numeric cache and never evaluates shared formulas',()=>{
 const g=grid.createGrid(),parts=file.excelParts(xlsx.buildExactXlsx([{name:'QA',rows:[['code','name','unit','qty'],['001','میلگرد','kg',30],['002','سیمان','kg',40]]}]));
 const sheet='xl/worksheets/sheet1.xml',original=parts[sheet];
 const rewrite=(ref,body)=>new RegExp('<c\\b[^>]*\\br="'+ref+'"[^>]*>[\\s\\S]*?<\\/c>');
 parts[sheet]=original.replace(rewrite('D2'),'<c r="D2"><f t="shared" si="0" ref="D2:D3">SUM(10,20)</f><v>30</v></c>').replace(rewrite('D3'),'<c r="D3"><f t="shared" si="0"/><v>40</v></c>');
 const result=file.readExcelFile(parts,g,DOMParser,{cachedOnly:true})[0];
 assert.equal(result.cachedFormulaCount,2);assert.deepEqual(result.sheet.cells.slice(1).map(r=>r[3]),['30','40']);assert.equal(result.sheet.cells[1][0],'001');
 for(const invalid of ['<c r="D3"><f t="shared" si="0"/></c>','<c r="D3" t="e"><f>1/0</f><v>#DIV/0!</v></c>','<c r="D3"><f>1</f><v></v></c>']){
  const broken={...parts,[sheet]:parts[sheet].replace(rewrite('D3'),invalid)};assert.throws(()=>file.readExcelFile(broken,g,DOMParser,{cachedOnly:true}),/QA!D3/);
 }
});
