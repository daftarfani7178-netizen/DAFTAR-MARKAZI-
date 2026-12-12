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

test('Word DM content controls fill in place and preserve control identity and styles',()=>{
 const part='word/document.xml',control=(name,props,text)=>'<w:sdt><w:sdtPr><w:tag w:val="'+name+'"/><w:id w:val="123"/>'+props+'</w:sdtPr><w:sdtContent><w:r><w:rPr><w:b/></w:rPr><w:t>'+text+'</w:t></w:r></w:sdtContent></w:sdt>';
 const source=pack({[part]:'<w:document><w:body><w:p>'+control('DM_Subject','<w:text/><w:showingPlcHdr/>','Placeholder')+'</w:p><w:p>'+control('DM_Body','<w:text w:multiLine="1"/>','Body')+'</w:p><w:p>'+control('Other','<w:text/>','Untouched')+'</w:p></w:body></w:document>'});
 const out=fill.fillOfficeTemplate(source,'docx',{blocks:[]},{'موضوع':'{{متن}} literal','متن':'First\nSecond'},zip),x=xml(out,part);
 assert.match(x,/DM_Subject/);assert.match(x,/\{\{متن\}\} literal/);assert.match(x,/First<\/w:t><w:br\/><w:t xml:space="preserve">Second/);assert.match(x,/Untouched/);assert.match(x,/<w:b\/>/);assert.doesNotMatch(x,/showingPlcHdr/);assert.match(xml(source,part),/Placeholder/);
 const locked=pack({[part]:'<w:p>'+control('DM_Body','<w:lock w:val="contentLocked"/>','Body')+'</w:p>'});assert.throws(()=>fill.fillOfficeTemplate(locked,'docx',{blocks:[]},{'متن':'a'},zip),/کنترل Word/);
 const single=pack({[part]:'<w:p>'+control('DM_Body','<w:text/>','Body')+'</w:p>'});assert.throws(()=>fill.fillOfficeTemplate(single,'docx',{blocks:[]},{'متن':'a\nb'},zip),/تک‌خطی/);
});

test('Word body tables are native editable tables, with inherited source font and original surrounding layout',()=>{
 const part='word/document.xml',source=pack({[part]:'<w:document><w:body><w:p><w:r><w:t>Before</w:t></w:r></w:p><w:p><w:pPr><w:rPr><w:sz w:val="24"/></w:rPr></w:pPr><w:r><w:rPr><w:rFonts w:ascii="CompanyFont"/></w:rPr><w:t>{{متن}}</w:t></w:r></w:p><w:p><w:r><w:t>After</w:t></w:r></w:p><w:sectPr/></w:body></w:document>'});
 const out=fill.fillOfficeTemplate(source,'docx',{blocks:[{t:'table',rows:[[{text:'Header',header:true},{text:'Value'}],[{text:'Persian فارسی'},{text:'123'}]]}]},{'متن':'Header | Value\nPersian فارسی | 123'},zip),x=xml(out,part);
 assert.match(x,/Before[\s\S]*<w:tbl>[\s\S]*<w:tr>[\s\S]*<w:tc>[\s\S]*CompanyFont[\s\S]*Header[\s\S]*<\/w:tbl>[\s\S]*After/);assert.equal([...x.matchAll(/<w:tc>/g)].length,4);assert.doesNotMatch(x,/Header \| Value/);
});

test('Block-level plain text control remains a single paragraph even for a rich body',()=>{
 const part='word/document.xml',source=pack({[part]:'<w:document><w:body><w:sdt><w:sdtPr><w:tag w:val="DM_Body"/><w:text w:multiLine="1"/></w:sdtPr><w:sdtContent><w:p><w:r><w:t>placeholder</w:t></w:r></w:p></w:sdtContent></w:sdt></w:body></w:document>'});
 const bytes=fill.fillOfficeTemplate(source,'docx',{blocks:[{t:'p',runs:[{text:'one'}]},{t:'table',rows:[[{text:'two'}]]}]},{'متن':'one\ntwo'},zip),x=xml(bytes,part);
 assert.match(x,/one<\/w:t><w:br\/><w:t xml:space="preserve">two/);assert.equal([...x.matchAll(/<w:p>/g)].length,1);assert.doesNotMatch(x,/<w:tbl>|__DM_PLAIN_BODY__/);
});
