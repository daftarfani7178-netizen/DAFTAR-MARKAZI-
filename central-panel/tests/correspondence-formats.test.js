import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import formats from '../desktop/correspondence-templates.cjs';
import fixture from './phase3-acceptance-fixtures.cjs';
import {readOfficeZip} from '../desktop/office-font.cjs';
const require=createRequire(import.meta.url),{zip}=require('../../8-مکاتبه گر/مکاتبه گر (ویندوز)/resources/app/lib/zip.js');
const pack=parts=>zip(Object.entries(parts).map(([name,data])=>({name,data:Buffer.from(data)})));
test('Word and Excel template catalog includes native document, template, macro and legacy formats',()=>{
 assert.deepEqual(formats.extensions.docx,['docx','dotx','doc','dot','docm','dotm','rtf','odt','ott']);assert.deepEqual(formats.extensions.xlsx,['xlsx','xltx','xls','xlt','xlsm','xltm','xlsb','ods','ots']);assert.equal(formats.kindOf('csv'),undefined);
});
test('DOTX and XLTX normalize the content type on a copy without touching source layout',()=>{
 for(const [kind,ext,stem] of [['docx','dotx','wordprocessingml.document'],['xlsx','xltx','spreadsheetml.sheet']]){
  const {source}=fixture.officeFixtures()[kind],entries=readOfficeZip(source),manifest=entries.find(e=>e.name==='[Content_Types].xml'),before=stem+'.main+xml',after=stem.split('.')[0]+'.template.main+xml';
  assert.ok(manifest.data.toString().includes(before));manifest.data=Buffer.from(manifest.data.toString().replace(before,after));
  const template=Buffer.from(zip(entries)),saved=Buffer.from(template),normalized=formats.normalizeOfficeTemplate(template,kind,ext,zip);
  assert.deepEqual(template,saved);const result=readOfficeZip(normalized);
  assert.ok(result.find(e=>e.name===manifest.name).data.toString().includes(before));for(const e of entries.filter(e=>e.name!==manifest.name))assert.deepEqual(result.find(x=>x.name===e.name).data,e.data);
  assert.throws(()=>formats.normalizeOfficeTemplate(source,kind,ext,zip),/نوع محتوای/);
 }
});
test('macro, binary and OpenDocument templates are accepted as opaque, never auto-filled',()=>{
 const word=pack({'[Content_Types].xml':'<Types/>','word/document.xml':'<doc/>','word/vbaProject.bin':'fixture, not executable'});
 for(const ext of ['docm','dotm','docx']){assert.equal(formats.validateTemplate(word,'docx',ext).nativeOnly,true);assert.throws(()=>formats.normalizeOfficeTemplate(word,'docx',ext,zip),/برنامه اصلی/)}
 const binary=pack({'[Content_Types].xml':'<Types/>','xl/workbook.bin':'fixture'});assert.equal(formats.validateTemplate(binary,'xlsx','xlsb').nativeOnly,true);
 for(const [kind,ext,mime] of [['docx','odt','text'],['docx','ott','text-template'],['xlsx','ods','spreadsheet'],['xlsx','ots','spreadsheet-template']]){const b=pack({mimetype:'application/vnd.oasis.opendocument.'+mime,'content.xml':'<content/>'});assert.equal(formats.validateTemplate(b,kind,ext).nativeOnly,true)}
 for(const [kind,ext,stream] of [['docx','doc','WordDocument'],['docx','dot','WordDocument'],['xlsx','xls','Workbook'],['xlsx','xlt','Book']]){const b=Buffer.alloc(512);Buffer.from('d0cf11e0a1b11ae1','hex').copy(b);Buffer.from(stream+'\0','utf16le').copy(b,128);assert.equal(formats.validateTemplate(b,kind,ext).nativeOnly,true)}
 for(const [kind,ext] of [['docx','doc'],['docx','rtf'],['xlsx','xlsb'],['xlsx','ods'],['xlsx','xltm']])assert.throws(()=>formats.validateTemplate(Buffer.from('not a document'),kind,ext));
});
