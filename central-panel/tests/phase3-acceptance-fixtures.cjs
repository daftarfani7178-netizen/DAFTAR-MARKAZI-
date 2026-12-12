'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{execFile}=require('node:child_process');
const root=path.resolve(__dirname,'../..','8-مکاتبه گر','مکاتبه گر (ویندوز)','resources','app','lib'),lib=n=>require(path.join(root,n+'.js'));
const {fillOfficeTemplate}=require('../desktop/correspondence-template-fill.cjs');
const design=require('../desktop/correspondence-template-design.cjs'),engine=require('../desktop/correspondence-document-engine.cjs'),{readOfficeZip}=require('../desktop/office-font.cjs');
const expected={weights:[[12,7217.47],[16,192.20],[18,7289.10],[22,5936.97],[28,7966.43]],sumKg:28602.17,declaredKg:28602,provenance:'Derived from user-supplied 2026-12-10 attached AFTER summary report; not an original independent AFTER DWG.'};
const sample={kind:'letter',subKind:'internal',fields:{org:'دفتر فنی نمونه',project:'پروژه آزمایشی',subject:'کنترل چیدمان قالب',number:'TEST-01',date:'۱۴۰۵/۰۹/۲۱',recipient:'مهندس پروژه',sender:'نمونه'},blocks:[{t:'p',runs:[{text:'آزمایش متن فارسی و English 123',b:true}]},{t:'p',runs:[{text:'این فایل صرفاً برای آزمون پیش‌نمایش تهیه شده است.'}]}]};
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function geometry(){
 const xs=[0,50,70,90,110,130,150],ys=[0,10,20,30],lines=[],texts=[];
 const line=(x1,y1,x2,y2)=>lines.push({a:[x1,y1,0],b:[x2,y2,0]});
 for(const y of ys)line(0,y,150,y);
 for(const x of [0,50,150])line(x,0,x,30);
 for(const x of xs.slice(2,-1))line(x,10,x,30);
 const text=(x,y,text)=>texts.push({p:[x,y,0],text,rotation:0});
 text(25,25,'DESCRIPTION');text(25,15,'WEIGHT (kg)');text(25,5,'GRAND TOTAL (kg)');
 for(const [i,[diameter,kg]] of expected.weights.entries()){text(60+i*20,25,'T'+diameter);text(60+i*20,15,kg.toFixed(2))}
 text(100,5,expected.declaredKg+' Kg.');
 return {lines,texts};
}
function dxf(){
 // ASCII R12: standalone LINE and TEXT, no LISP, no external references.
 const {lines,texts}=geometry(),pairs=[],put=(...v)=>pairs.push(...v.map(String));
 put(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',0,'ENDSEC',0,'SECTION',2,'ENTITIES');
 for(const {a,b} of lines)put(0,'LINE',8,'0',10,a[0],20,a[1],30,0,11,b[0],21,b[1],31,0);
 for(const {p,text} of texts)put(0,'TEXT',8,'0',10,p[0],20,p[1],30,0,40,2,1,text,50,0,72,1,73,2,11,p[0],21,p[1],31,0);
 put(0,'ENDSEC',0,'EOF');return Buffer.from(pairs.join('\r\n')+'\r\n','ascii');
}
function officeFixtures(){
 const template={...sample,fields:{...sample.fields,subject:'{{موضوع}}',number:'{{شماره}}'},blocks:[{t:'p',runs:[{text:'{{متن}}'}]}]};
 const out={};
 for(const [format,builder] of [['docx','buildDocx'],['xlsx','buildXlsx']]){
  let source=Buffer.from(lib(format)[builder](template));
  const entries=readOfficeZip(source),part=format==='docx'?'word/document.xml':'xl/worksheets/sheet1.xml',e=entries.find(x=>x.name===part);
  // Deliberate distinct page setting to catch accidental built-in regeneration.
  if(format==='docx')e.data=Buffer.from(e.data.toString('utf8').replace(/<w:pgSz\b[^>]*\/>/,'<w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/>'));
  source=Buffer.from(lib('zip').zip(entries));
  const originalHash=sha(source),mapped=design.applyMappings(source,format,{},lib('zip').zip),filled=Buffer.from(fillOfficeTemplate(mapped,format,sample,lib('tokens').buildTokens(sample,lib('compose').compose(sample)),lib('zip').zip));
  const result=readOfficeZip(filled).find(x=>x.name===part).data.toString('utf8');
  assert.ok(result.includes('آزمایش متن فارسی و English 123'));assert.ok(result.includes('TEST-01'));assert.equal(sha(source),originalHash);
  out[format]={source,filled};
 }
 return out;
}
function regRegistered(program){
 return new Promise(resolve=>execFile('reg.exe',['query','HKCR\\'+program+'.Application\\CLSID','/ve'],{windowsHide:true,timeout:5000},e=>resolve(!e)));
}
async function nativeCheck(fixtures,dir){
 const result={};
 for(const [format,program] of [['docx','Word'],['xlsx','Excel']]){
  if(process.platform!=='win32'||!await regRegistered(program)){result[format]={status:'NOT TESTED',reason:program+' COM registration unavailable'};continue}
  // Real installed Office only. No mocked process, no user files, no install.
  try{
   const bytes=fixtures[format].filled,hash=sha(bytes),pdf=await engine.officePdf(bytes,format),doc=await engine.loadPdf(pdf),image=await engine.pageImage(pdf,0);
   assert.equal(sha(bytes),hash);assert.ok(image.dataUrl.startsWith('data:image/png;base64,'));
   if(format==='docx')assert.ok(doc.getPages()[0].getWidth()>doc.getPages()[0].getHeight(),'Word landscape page setting preserved');
   await fs.writeFile(path.join(dir,'native-'+format+'.pdf'),pdf,{flag:'wx'});
   await fs.writeFile(path.join(dir,'native-'+format+'-page1.png'),Buffer.from(image.dataUrl.split(',')[1],'base64'),{flag:'wx'});
   result[format]={status:'PASS',pages:doc.getPageCount(),sizes:doc.getPages().map(p=>p.getSize()),sourceHash:hash,pdfHash:sha(pdf)};
  }catch(e){result[format]={status:'FAIL',reason:String(e.message)}}
 }
 return result;
}
async function prepare({native=false,dir}={}){
 dir=dir||await fs.mkdtemp(path.join(os.tmpdir(),'dm-phase3-acceptance-'));
 const fixtures=officeFixtures(),files={'independent-after-derived.dxf':dxf()};
 for(const [format,f] of Object.entries(fixtures)){files['template.'+format]=f.source;files['expected-filled.'+format]=f.filled}
 for(const [name,bytes] of Object.entries(files))await fs.writeFile(path.join(dir,name),bytes,{flag:'wx'});
 const report={fixtureOnly:true,after:expected,letter:sample.fields,body:'آزمایش متن فارسی و English 123',hashes:Object.fromEntries(Object.entries(files).map(([name,bytes])=>[name,sha(bytes)])),native:native?await nativeCheck(fixtures,dir):{status:'NOT RUN'}};
 await fs.writeFile(path.join(dir,'expected.json'),JSON.stringify(report,null,2),{flag:'wx'});return {dir,report};
}
if(require.main===module)prepare({native:process.argv.includes('--native')}).then(({dir,report})=>{console.log('ACCEPTANCE_FIXTURES '+dir);console.log(JSON.stringify(report,null,2));if(Object.values(report.native).some(x=>x?.status==='FAIL'))process.exitCode=1}).catch(e=>{console.error(e);process.exitCode=1});
module.exports={expected,geometry,dxf,officeFixtures,prepare};
