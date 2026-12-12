import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {PDFDocument,StandardFonts,rgb,degrees} from 'pdf-lib';
import engine from '../desktop/correspondence-document-engine.cjs';
import design from '../desktop/correspondence-template-design.cjs';
const require=createRequire(import.meta.url);
const {zip}=require('../../8-مکاتبه گر/مکاتبه گر (ویندوز)/resources/app/lib/zip.js');
const pack=parts=>zip(Object.entries({'[Content_Types].xml':'<Types/>',...parts}).map(([name,text])=>({name,data:Buffer.from(text)})));
async function fixture(){const pdf=await PDFDocument.create();const font=await pdf.embedFont(StandardFonts.Helvetica);const p=pdf.addPage([612,792]);p.drawText('Original page 1',{x:40,y:750,font});pdf.addPage([450,600]).drawRectangle({x:8,y:8,width:434,height:584,borderColor:rgb(0,0,0),borderWidth:2});return Buffer.from(await pdf.save())}
test('PDF overlay preserves all page sizes, original source and explicit fields',async()=>{
 const source=await fixture(),before=Buffer.from(source),seen=[];
 const cfg=design.settings('pdf',{regions:[{field:'موضوع',page:0,x:.1,y:.2,w:.8,h:.1},{field:'متن',page:1,x:.1,y:.3,w:.8,h:.5}]});
 const result=await engine.overlayPdf(source,cfg,{'موضوع':'Example','متن':'Body'},async(r,v)=>{seen.push([r.page,r.field,v]);const o=await PDFDocument.create();o.addPage([r.width,r.height]).drawText(v,{x:0,y:10});return Buffer.from(await o.save())});
 assert.deepEqual(source,before);assert.deepEqual(seen,[[0,'موضوع','Example'],[1,'متن','Body']]);
 const a=await PDFDocument.load(source),b=await PDFDocument.load(result);
 assert.deepEqual(b.getPages().map(p=>p.getSize()),a.getPages().map(p=>p.getSize()));
 assert.notDeepEqual(result,source);assert.ok(b.getPages()[0].node.Contents());assert.ok(b.getPages()[1].node.Contents());
});
test('PDF refuses out-of-page, overlapping, rotated and overflowing regions instead of losing text',async()=>{
 const bytes=await fixture();
 assert.throws(()=>design.settings('pdf',{regions:[{field:'متن',page:0,x:.9,y:.1,w:.5,h:.5}]}));
 const r={field:'متن',page:0,x:.1,y:.1,w:.5,h:.5};
 assert.throws(()=>design.settings('pdf',{regions:[r,{...r,field:'موضوع'}]}),/هم‌پوشانی/);
 await assert.rejects(()=>engine.overlayPdf(bytes,design.settings('pdf',{regions:[{...r,page:2}]}),{'متن':'a'},()=>{}),/صفحه/);
 const rotated=await PDFDocument.load(bytes);rotated.getPages()[0].setRotation(degrees(90));const rotatedBytes=Buffer.from(await rotated.save());await assert.rejects(()=>engine.overlayPdf(rotatedBytes,design.settings('pdf',{regions:[r]}),{},()=>{}),/چرخیده/);
 const cfg=design.settings('pdf',{regions:[r]});await assert.rejects(()=>engine.overlayPdf(bytes,cfg,{'متن':'too much'},async()=>{const p=await PDFDocument.create();p.addPage();p.addPage();return Buffer.from(await p.save())}),/جا نمی‌شود/);
});
test('native Office adapter copies exact bytes, blocks active content and removes temporary files',async()=>{
 const bytes=pack({'word/document.xml':'<w:document><w:p><w:r><w:t>Hello</w:t></w:r></w:p></w:document>'}),pdf=await fixture();let temp;
 const output=await engine.officePdf(bytes,'docx',{platform:'win32',execute:async(exe,args,options)=>{temp=options.env.DM_OFFICE_INPUT;assert.deepEqual(await fs.readFile(temp),bytes);const script=Buffer.from(args.at(-1),'base64').toString('utf16le');assert.match(script,/AutomationSecurity=3/);assert.match(script,/Documents.Open\(\$env:DM_OFFICE_INPUT,\$false,\$true,\$false\)/);assert.match(script,/ExportAsFixedFormat/);assert.doesNotMatch(script,/Stop-Process|GetActiveObject/);assert.equal(options.timeout,60000);await fs.writeFile(options.env.DM_OFFICE_OUTPUT,pdf)}});
 assert.deepEqual(output,pdf);await assert.rejects(()=>fs.stat(temp),{code:'ENOENT'});
 assert.throws(()=>engine.officeSafety(pack({'word/document.xml':'<doc/>','word/vbaProject.bin':'x'})),/فعال|ماکرو/);
 assert.throws(()=>engine.officeSafety(pack({'word/_rels/document.xml.rels':'<Relationships><Relationship TargetMode="External" Type="http://x/image"/></Relationships>'})),/ارجاع خارجی/);
 await assert.rejects(()=>engine.officePdf(bytes,'docx',{platform:'linux'}),/ویندوز/);
});

test('PDF with metadata-only regions cannot silently drop the main text',async()=>{const bytes=await fixture();const config=design.settings('pdf',{regions:[{field:'موضوع',page:0,x:.1,y:.1,w:.5,h:.1}]});await assert.rejects(()=>engine.overlayPdf(bytes,config,{'متن':'Actual content'},()=>{}),/محل متن/)});
