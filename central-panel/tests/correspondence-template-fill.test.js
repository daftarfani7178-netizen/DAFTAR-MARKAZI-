import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readOfficeZip} from '../desktop/office-font.cjs';
import fill from '../desktop/correspondence-template-fill.cjs';
const require=createRequire(import.meta.url),{zip}=require('../../8-مکاتبه گر/مکاتبه گر (ویندوز)/resources/app/lib/zip.js');
const pack=parts=>zip(Object.entries({'[Content_Types].xml':'<Types/>',...parts}).map(([name,data])=>({name,data:Buffer.from(data)})));
const xml=(b,name)=>readOfficeZip(b).find(e=>e.name===name).data.toString('utf8');
test('Word custom body inherits its real paragraph styles and does not reprocess user text tokens',()=>{
 const part='word/document.xml',source=pack({[part]:'<w:document><w:body><w:p><w:r><w:t>Subject: {{مو</w:t></w:r><w:r><w:t>ضوع}}</w:t></w:r></w:p><w:p><w:pPr><w:pStyle w:val="CompanyBody"/></w:pPr><w:r><w:t>{{متن}}</w:t></w:r></w:p><w:sectPr/></w:body></w:document>','word/styles.xml':'<w:styles><w:style w:styleId="CompanyBody"/></w:styles>'});
 const bytes=fill.fillOfficeTemplate(source,'docx',{blocks:[{t:'p',runs:[{text:'{{موضوع}} is literal',b:true}]},{t:'p',runs:[{text:'Second line'}]}]},{'موضوع':'Official','متن':'{{موضوع}} is literal\nSecond line'},zip);
 const x=xml(bytes,part);assert.match(x,/Subject: Official/);assert.match(x,/\{\{موضوع\}\} is literal/);assert.match(x,/Second line/);assert.match(x,/CompanyBody/);assert.doesNotMatch(x,/B Nazanin/);assert.equal(xml(bytes,'word/styles.xml'),xml(source,'word/styles.xml'));assert.match(xml(source,part),/\{\{متن\}\}/);
});
test('Word and Excel tokens cannot span unrelated paragraphs or cells; unmapped body fails',()=>{
 const x='<w:p><w:r><w:t>{{مو</w:t></w:r></w:p><w:p><w:r><w:t>ضوع}}</w:t></w:r></w:p>';
 assert.throws(()=>fill.fillOfficeTemplate(pack({'word/document.xml':x}),'docx',{blocks:[]},{'موضوع':'x','متن':''},zip),/محل/);
 const sheet='xl/worksheets/sheet1.xml',source=pack({[sheet]:'<worksheet><sheetData><row r="1"><c r="A1" s="7" t="inlineStr"><is><t>{{متن}}</t></is></c><c r="B1" t="inlineStr"><is><t>{{موضوع}}</t></is></c><c r="C1"><f>1+2</f><v>3</v></c></row></sheetData></worksheet>'});
 const out=fill.fillOfficeTemplate(source,'xlsx',{blocks:[]},{'متن':'{{موضوع}}\nline','موضوع':'Title'},zip);assert.match(xml(out,sheet),/s="7"/);assert.match(xml(out,sheet),/\{\{موضوع\}\}\nline/);assert.match(xml(out,sheet),/Title/);assert.match(xml(out,sheet),/<f>1\+2<\/f>/);
 assert.throws(()=>fill.fillOfficeTemplate(pack({'word/document.xml':'<w:p><w:r><w:t>{{موضوع}}</w:t></w:r></w:p>'}),'docx',{blocks:[]},{'متن':'missing','موضوع':'title'},zip),/محل متن/);
});
