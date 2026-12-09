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
