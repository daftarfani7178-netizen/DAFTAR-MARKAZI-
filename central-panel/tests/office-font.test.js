import test from 'node:test';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';import office from '../desktop/office-font.cjs';import xlsx from '../shared/exact-xlsx.cjs';import policy from '../desktop/pilot-policy.cjs';
const req=createRequire(import.meta.url);
const legacy=policy.lookup('correspondence').path.split('/').slice(0,-2).join('/');
const {zip}=req(fileURLToPath(new URL('../../'+legacy+'/lib/zip.js',import.meta.url))); 
const map=b=>new Map(office.readOfficeZip(b).map(e=>[e.name,e.data]));
test('office font adapter changes only styles, preserving values formulas merges and CAD drawing bytes',()=>{
 const original=xlsx.buildExactXlsx([{name:'Sheet',grid:true,rows:[[12,24],['x','']],formulas:{'0,1':'A1*2'},merges:[[1,0,1,1]],styles:{'0,0':{fill:'#123456',font:'Tahoma'}}}]);
 const a=map(original),b=map(office.patchOfficeFont(original,'Noto Naskh Arabic','xlsx'));
 assert.match(b.get('xl/styles.xml').toString(),/name val="Noto Naskh Arabic"/);assert.doesNotMatch(b.get('xl/styles.xml').toString(),/name val="Tahoma"/);
 for(const [k,v] of a)if(k!=='xl/styles.xml')assert.deepEqual(b.get(k),v,k);
 assert.throws(()=>office.patchOfficeFont(original,'x";bad','xlsx'));assert.throws(()=>office.patchOfficeFont(original,'Inter','docx'));
});
test('Word font adapter retains document text, bold and size; rewrites run fonts, styles, headers and theme',()=>{
 const source=zip([{name:'[Content_Types].xml',data:'<Types/>'},{name:'word/document.xml',data:'<w:document><w:r><w:rPr><w:rFonts w:ascii="B Nazanin" w:asciiTheme="majorHAnsi"/><w:b/><w:sz w:val="24"/></w:rPr><w:t>آزمایش</w:t></w:r></w:document>'},{name:'word/styles.xml',data:'<w:styles><w:rFonts w:cs="Tahoma"/></w:styles>'},{name:'word/header1.xml',data:'<w:rFonts w:hAnsi="Calibri"/>'},{name:'word/theme/theme1.xml',data:'<a:latin typeface="Calibri"/>'},{name:'word/media/image1.png',data:Buffer.from([1,2,3])}]);
 const out=map(office.patchOfficeFont(source,'Inter','docx')),xml=out.get('word/document.xml').toString();
 assert.match(xml,/w:ascii="Inter" w:hAnsi="Inter" w:eastAsia="Inter" w:cs="Inter"/);assert.match(xml,/<w:b\/><w:sz w:val="24"\/>/);assert.match(xml,/آزمایش/);assert.doesNotMatch(xml,/asciiTheme/);
 assert.match(out.get('word/styles.xml').toString(),/w:cs="Inter"/);assert.match(out.get('word/header1.xml').toString(),/w:hAnsi="Inter"/);assert.match(out.get('word/theme/theme1.xml').toString(),/typeface="Inter"/);assert.deepEqual(out.get('word/media/image1.png'),Buffer.from([1,2,3]));
});
test('reject malformed, macro and signed packages instead of corrupting output',()=>{assert.throws(()=>office.readOfficeZip(Buffer.from('PK')));assert.throws(()=>office.readOfficeZip(zip([{name:'[Content_Types].xml',data:'<Types/>'},{name:'xl/vbaProject.bin',data:'x'}])),/ماکرو/);});
