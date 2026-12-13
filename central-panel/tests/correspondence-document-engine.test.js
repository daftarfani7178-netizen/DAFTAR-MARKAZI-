import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {PDFDocument,StandardFonts,rgb,degrees} from 'pdf-lib';
import engine from '../desktop/correspondence-document-engine.cjs';
import design from '../desktop/correspondence-template-design.cjs';
import {readOfficeZip} from '../desktop/office-font.cjs';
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
test('PDF refuses out-of-page, overlapping and overflowing regions instead of losing text',async()=>{
 const bytes=await fixture();
 assert.throws(()=>design.settings('pdf',{regions:[{field:'متن',page:0,x:.9,y:.1,w:.5,h:.5}]}));
 const r={field:'متن',page:0,x:.1,y:.1,w:.5,h:.5};
 assert.throws(()=>design.settings('pdf',{regions:[r,{...r,field:'موضوع'}]}),/هم‌پوشانی/);
 await assert.rejects(()=>engine.overlayPdf(bytes,design.settings('pdf',{regions:[{...r,page:2}]}),{'متن':'a'},()=>{}),/صفحه/);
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

test('Office preview verifies a new process before touching Word or Excel when nearby documents are open',async()=>{
 const bytes=pack({'xl/workbook.xml':'<workbook/>'}),pdf=await fixture();
 await engine.officePdf(bytes,'xlsx',{platform:'win32',execute:async(_exe,args,{env})=>{
  const script=Buffer.from(args.at(-1),'base64').toString('utf16le');
  assert.match(script,/\$before=@\(SessionOfficeIds\)/);
  assert.match(script,/GetWindowThreadProcessId/);
  assert.match(script,/ConfirmNewOffice \$fresh \$seed\.ActiveWindow\.Hwnd/);
  assert.match(script,/ConfirmNewOffice \$fresh \$a\.Hwnd/);
  assert.match(script,/\$remaining -eq 0 -and !\$a\.Visible -and !\$a\.UserControl/);
  assert.doesNotMatch(script,/Stop-Process|GetActiveObject/);
  await fs.writeFile(env.DM_OFFICE_OUTPUT,pdf);
 }});
});

test('legacy DOC uses the isolated converter and never renders the converted macro part',async()=>{
 const original=Buffer.alloc(512);
 Buffer.from('d0cf11e0a1b11ae1','hex').copy(original);
 Buffer.from('WordDocument\0','utf16le').copy(original,128);
 const pdf=await fixture();
 for(const active of [false,true]){
  const parts={'word/document.xml':'<document/>'};
  if(active)parts['word/vbaProject.bin']='unsafe';
  const docx=pack(parts);
  const inputs=[];
  const output=await engine.officeTemplatePdf(original,'docx','doc',{
   zip,
   platform:'win32',
   locate:async()=>'/installed/Word/WINWORD.EXE',
   execute:async(exe,args,options)=>{
    if(exe.endsWith('Wordconv.exe')){
     assert.deepEqual(args.slice(0,2),['-oice','-nme']);
     inputs.push(args[2]);
     assert.deepEqual(await fs.readFile(args[2]),original);
     await fs.writeFile(args[3],docx);
    }else{
     inputs.push(options.env.DM_OFFICE_INPUT);
     const rendered=await fs.readFile(options.env.DM_OFFICE_INPUT);
     if(!active)assert.deepEqual(rendered,docx);
     assert.ok(!readOfficeZip(rendered).some(part=>part.name.endsWith('vbaProject.bin')));
     await fs.writeFile(options.env.DM_OFFICE_OUTPUT,pdf);
    }
   }
  });
  assert.deepEqual(output,pdf);
  assert.equal(inputs.length,2);
  for(const file of inputs)await assert.rejects(fs.stat(file),{code:'ENOENT'});
 }
});

test('linked XLSX preserves the cached values, print area and layout in a passive preview copy',async()=>{
 const bytes=pack({
  'xl/workbook.xml':'<workbook><definedNames><definedName name="_xlnm.Print_Area">Sheet1!$A$1:$F$20</definedName><definedName name="unsafe">[1]Other!A1</definedName></definedNames><externalReferences/></workbook>',
  'xl/_rels/workbook.xml.rels':'<Relationships><Relationship Id="rId7" Type="http://example.test/externalLink" Target="externalLinks/externalLink1.xml"/></Relationships>',
  'xl/externalLinks/externalLink1.xml':'<externalLink/>',
  'xl/embeddings/oleObject1.bin':'fixture, not executable',
  'xl/worksheets/sheet1.xml':'<worksheet><sheetData><row r="1"><c r="A1" s="1"><f>[1]Data!B5</f><v>42</v></c></row></sheetData><mergeCells><mergeCell ref="A2:C2"/></mergeCells><oleObjects/></worksheet>'
 });
 const original=Buffer.from(bytes),pdf=await fixture();
 await engine.officeTemplatePdf(bytes,'xlsx','xlsx',{platform:'win32',zip,execute:async(_exe,_args,{env})=>{
  const copy=await fs.readFile(env.DM_OFFICE_INPUT),parts=new Map(readOfficeZip(copy).map(part=>[part.name,part.data.toString()]));
  assert.ok(![...parts.keys()].some(name=>/externalLinks|embeddings/.test(name)));
  assert.match(parts.get('xl/workbook.xml'),/Print_Area/);
  assert.doesNotMatch(parts.get('xl/workbook.xml'),/externalReferences|name="unsafe"/);
  assert.match(parts.get('xl/worksheets/sheet1.xml'),/<c r="A1" s="1"><v>42<\/v><\/c>/);
  assert.match(parts.get('xl/worksheets/sheet1.xml'),/ref="A2:C2"/);
  assert.doesNotMatch(parts.get('xl/worksheets/sheet1.xml'),/<f>|oleObjects/);
  await fs.writeFile(env.DM_OFFICE_OUTPUT,pdf);
 }});
 assert.deepEqual(bytes,original);
});

test('PDF with metadata-only regions cannot silently drop the main text',async()=>{const bytes=await fixture();const config=design.settings('pdf',{regions:[{field:'موضوع',page:0,x:.1,y:.1,w:.5,h:.1}]});await assert.rejects(()=>engine.overlayPdf(bytes,config,{'متن':'Actual content'},()=>{}),/محل متن/)});

test('rotated and offset crop PDF overlays use visual coordinates without changing page boxes',async()=>{
 const pdf=await PDFDocument.create(),cfg=design.settings('pdf',{regions:[0,1,2,3].map(page=>({field:'متن',page,x:.1,y:.2,w:.3,h:.4}))});
 for(const angle of [0,90,180,270]){const p=pdf.addPage([600,800]);p.setCropBox(20,40,400,600);p.setRotation(degrees(angle));p.drawText('Original',{x:60,y:100})}
 const source=Buffer.from(await pdf.save()),boxes=engine.regionBoxes(await PDFDocument.load(source),cfg);
 assert.deepEqual(boxes.map(r=>[r.width,r.height,r.placement.x,r.placement.y,r.placement.angle]),[[120,240,60,280,0],[180,160,260,100,90],[120,240,380,400,180],[180,160,180,580,270]]);
 const result=await engine.overlayPdf(source,cfg,{'متن':'Test'},async r=>{const o=await PDFDocument.create();o.addPage([r.width,r.height]).drawText('Test');return Buffer.from(await o.save())});
 const out=await PDFDocument.load(result);assert.deepEqual(out.getPages().map(p=>[p.getCropBox(),p.getRotation().angle]),pdf.getPages().map(p=>[p.getCropBox(),p.getRotation().angle]));
});
