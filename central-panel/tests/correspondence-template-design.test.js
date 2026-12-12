import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readOfficeZip} from '../desktop/office-font.cjs';
import design from '../desktop/correspondence-template-design.cjs';
const require=createRequire(import.meta.url);
const {zip}=require('../../8-مکاتبه گر/مکاتبه گر (ویندوز)/resources/app/lib/zip.js');
const pack=parts=>zip(Object.entries({'[Content_Types].xml':'<Types/>',...parts}).map(([name,data])=>({name,data:Buffer.from(data)})));
const xml=(bytes,name)=>readOfficeZip(bytes).find(e=>e.name===name).data.toString('utf8');
test('Word mapping selects safe paragraph, preserves original and refuses embedded objects',()=>{
 const name='word/document.xml',source=pack({[name]:'<w:document><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Old title</w:t></w:r></w:p><w:p/><w:p><w:r><w:drawing/></w:r></w:p></w:body></w:document>'});
 assert.deepEqual(design.inspect(source,'docx').paragraphs.map(x=>x.selectable),[true,true,false]);
 const mapped=design.applyMappings(source,'docx',{mappings:[{field:'موضوع',paragraph:0},{field:'متن',paragraph:1}]},zip);
 assert.match(xml(mapped,name),/<w:b\/>.*\{\{موضوع\}\}/);assert.match(xml(mapped,name),/\{\{متن\}\}/);assert.match(xml(source,name),/Old title/);
 assert.throws(()=>design.applyMappings(source,'docx',{mappings:[{field:'متن',paragraph:2}]},zip),/بند Word/);
});
test('Excel mapping replaces styled cells or adds blank addresses in existing rows, preserves shared strings and rejects protected locations',()=>{
 const part='xl/worksheets/sheet1.xml',source=pack({'xl/workbook.xml':'<workbook><sheets><sheet name="Original" r:id="rId1"/></sheets></workbook>','xl/_rels/workbook.xml.rels':'<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>','xl/styles.xml':'<styleSheet/>','xl/sharedStrings.xml':'<sst><si><t>Old</t></si></sst>',[part]:'<worksheet><sheetData><row r="1"><c r="A1" s="3" t="s"><v>0</v></c><c r="C1"><f>1+2</f><v>3</v></c></row><row r="2"/></sheetData><mergeCells><mergeCell ref="A1:B1"/></mergeCells></worksheet>'});
 assert.equal(design.inspect(source,'xlsx').sheets[0].cells[0].text,'Old');
 const mapped=design.applyMappings(source,'xlsx',{mappings:[{field:'موضوع',part,cell:'A1'},{field:'متن',part,cell:'B2'}]},zip);
 assert.match(xml(mapped,part),/r="A1" s="3" t="inlineStr"><is><t xml:space="preserve">\{\{موضوع\}\}/);assert.match(xml(mapped,part),/r="B2" t="inlineStr"/);assert.match(xml(mapped,part),/<f>1\+2<\/f>/);
 assert.equal(xml(mapped,'xl/sharedStrings.xml'),xml(source,'xl/sharedStrings.xml'));
 for(const cell of ['B1','C1','A3'])assert.throws(()=>design.applyMappings(source,'xlsx',{mappings:[{field:'متن',part,cell}]},zip));
});
test('PDF margins are bounded and mapping fields and locations must be unique',()=>{
 assert.match(design.pdfCss(design.settings('pdf',{margins:{top:1.4,right:.6,bottom:1.2,left:.7}}).margins),/1.4in 0.6in 1.2in 0.7in/);
 assert.throws(()=>design.settings('pdf',{margins:{top:5,bottom:5,left:4,right:4}}));
 assert.throws(()=>design.settings('docx',{mappings:[{field:'متن',paragraph:0},{field:'موضوع',paragraph:0}]}));
});

test('custom fields are validated and can be mapped without changing built-in fields',()=>{const c=design.settings('docx',{customFields:['کد کنترل'],mappings:[{field:'کد کنترل',paragraph:2}]});assert.deepEqual(c.customFields,['کد کنترل']);assert.equal(c.mappings[0].field,'کد کنترل');assert.throws(()=>design.settings('docx',{customFields:['متن']}));assert.throws(()=>design.settings('pdf',{customFields:['__proto__']}));assert.throws(()=>design.settings('docx',{mappings:[{field:'Unknown',paragraph:2}]}));});

test('Excel DM named ranges fill only absolute internal single cells and preserve name formulas',()=>{
 const part='xl/worksheets/sheet1.xml',wb='xl/workbook.xml',make=formula=>pack({[wb]:'<workbook><sheets><sheet name="O&apos;Brien" r:id="rId1"/></sheets><definedNames><definedName name="DM_Body">'+formula+'</definedName><definedName name="Print_Area">ignored</definedName></definedNames></workbook>','xl/_rels/workbook.xml.rels':'<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',[part]:'<worksheet><sheetData><row r="1"><c r="A1" s="3"/><c r="B1"><f>1+2</f><v>3</v></c></row></sheetData></worksheet>'});
 const source=make("'O''Brien'!$A$1"),ins=design.inspect(source,'xlsx');assert.equal(ins.anchors[0].field,'متن');assert.equal(ins.anchors[0].supported,true);
 const out=design.applyMappings(source,'xlsx',{},zip);assert.match(xml(out,part),/r="A1" s="3" t="inlineStr"><is><t xml:space="preserve">\{\{متن\}\}/);assert.equal(xml(out,wb),xml(source,wb));assert.match(xml(out,part),/<f>1\+2<\/f>/);
 for(const f of ["'O''Brien'!$A$1:$B$1","'[external.xlsx]O''Brien'!$A$1","'O''Brien'!$B$1"])assert.throws(()=>design.applyMappings(make(f),'xlsx',{},zip));
 assert.throws(()=>design.applyMappings(source,'xlsx',{mappings:[{field:'متن',part,cell:'B1'}]},zip),/تکراری/);
});
