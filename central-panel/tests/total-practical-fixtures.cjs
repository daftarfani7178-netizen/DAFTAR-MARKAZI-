'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),{execFile}=require('node:child_process'),assert=require('node:assert/strict');
const geometry=[
 {layer:'QA_CIRCLE_R2',entity:'CIRCLE',center:[0,0],radius:2000,expected:4*Math.PI,unit:'m²'},
 {layer:'QA_CIRCLE_R1',entity:'CIRCLE',center:[8000,0],radius:1000,expected:Math.PI,unit:'m²'},
 {layer:'QA_RECT_5X4',entity:'POLYLINE',vertices:[[0,8000],[5000,8000],[5000,12000],[0,12000]],expected:20,unit:'m²'},
 {layer:'QA_CURVED_POLY',entity:'POLYLINE',vertices:[[9000,8000],[13000,8000]],bulges:[1,1],expected:4*Math.PI,unit:'m²'},
 {layer:'QA_LENGTH_5',entity:'LINE',a:[0,18000],b:[3000,22000],expected:5,unit:'m'},
 {layer:'QA_HATCH_OUTER',entity:'POLYLINE',vertices:[[20000,0],[26000,0],[26000,5000],[20000,5000]],expected:30,unit:'m²'},
 {layer:'QA_HATCH_INNER',entity:'POLYLINE',vertices:[[22000,1000],[24000,1000],[24000,3000],[22000,3000]],expected:4,unit:'m²'}
];
function cadDxf(){
 // R12 ASCII geometry, no startup instructions, external references or LISP.
 // R12 has no INSUNITS: explicitly choose millimetres in the panel when unitless.
 const d=[],put=(...v)=>d.push(...v.map(String)),xyz=(a,x)=>put(a,x[0],a+10,x[1],a+20,0);
 put(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',9,'$MEASUREMENT',70,1,0,'ENDSEC',0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',70,geometry.length+1);
 for(const layer of ['0',...geometry.map(x=>x.layer)])put(0,'LAYER',2,layer,70,0,62,7,6,'CONTINUOUS');
 put(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES');
 for(const g of geometry){
  put(0,g.entity,8,g.layer);
  if(g.entity==='CIRCLE'){xyz(10,g.center);put(40,g.radius)}
  else if(g.entity==='LINE'){xyz(10,g.a);xyz(11,g.b)}
  else{put(66,1);xyz(10,[0,0]);put(70,1);for(const [i,v] of g.vertices.entries()){put(0,'VERTEX',8,g.layer);xyz(10,v);if(g.bulges?.[i])put(42,g.bulges[i])}put(0,'SEQEND',8,g.layer)}
 }
 put(0,'ENDSEC',0,'EOF');return Buffer.from(d.join('\r\n')+'\r\n','ascii');
}
const expected={
 fixtureOnly:true,sourceUnit:'mm',unitlessScale:0.001,
 geometry:geometry.map(({layer,entity,expected,unit})=>({layer,entity,expected,unit})),
 combinedCircles:5*Math.PI,hatchNet:26,ellipseSemiAxesM:[3,2],ellipseArea:6*Math.PI,
 report:{rows:150002,columns:33,parents:50000,deductions:100000,summary:1,firstNet:14,totalNet:700000,totalCell:'AD150002'},
 note:'Only synthetic geometry. HATCH, REGION, linear DIMENSION and closed SPLINE must be created/verified in the disposable AutoCAD copy, not assumed to exist in this DXF.'
};
function run(exe,args,opts={}){
 return new Promise((resolve,reject)=>execFile(exe,args,{maxBuffer:4*1024*1024,windowsHide:true,...opts},(err,stdout,stderr)=>err?reject(Error((stderr||err.message).slice(0,2000))):resolve(String(stdout))));
}
const excelScript=String.raw`
$ErrorActionPreference='Stop'
$sid=[Diagnostics.Process]::GetCurrentProcess().SessionId
if(@(Get-Process -Name EXCEL -ErrorAction SilentlyContinue | Where-Object {$_.SessionId -eq $sid}).Count -gt 0){Write-Output 'OFFICE_BUSY';exit 0}
if(-not [Type]::GetTypeFromProgID('Excel.Application')){Write-Output 'OFFICE_MISSING';exit 0}
$a=$null;$w=$null;$s=$null;$owned=$false
try{
 $a=New-Object -ComObject Excel.Application
 if($a.Workbooks.Count -ne 0){throw 'Existing Excel workbooks; not taking ownership'}
 $owned=$true
 $a.AutomationSecurity=3;$a.DisplayAlerts=$false;$a.EnableEvents=$false;$a.Visible=$false
 $w=$a.Workbooks.Open($env:DM_QA_BOOK,0,$true)
 $s=$w.Worksheets.Item(1)
 $r=$s.UsedRange
 $result=@{rows=[int]$r.Rows.Count;columns=[int]$r.Columns.Count;firstNet=[double]$s.Range('AD2').Value2;totalNet=[double]$s.Range('AD150002').Value2;readOnly=[bool]$w.ReadOnly}
 $result|ConvertTo-Json -Compress
}finally{
 if($s){try{[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($s)}catch{}}
 if($w){try{$w.Close($false)}catch{};try{[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($w)}catch{}}
 if($a){if($owned){try{$a.Quit()}catch{}};try{[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($a)}catch{}}
 [GC]::Collect();[GC]::WaitForPendingFinalizers()
}
`;
async function nativeExcel(file,{platform=process.platform,execute=run}={}){
 if(platform!=='win32')return {status:'NOT TESTED',reason:'Windows Excel required'};
 const exe=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
 const raw=await execute(exe,['-NoLogo','-NoProfile','-NonInteractive','-STA','-EncodedCommand',Buffer.from(excelScript,'utf16le').toString('base64')],{timeout:180000,env:{...process.env,DM_QA_BOOK:file}});
 if(raw.trim()==='OFFICE_BUSY'||raw.trim()==='OFFICE_MISSING')return {status:'NOT TESTED',reason:raw.trim()};
 const result=JSON.parse(raw.trim());
 assert.equal(result.rows,expected.report.rows);assert.equal(result.columns,expected.report.columns);assert.equal(result.firstNet,expected.report.firstNet);assert.equal(result.totalNet,expected.report.totalNet);assert.equal(result.readOnly,true);
 return {status:'PASS',...result};
}
async function prepare({excel=false}={}){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'dm-total-practical-')),bytes=cadDxf(),dxf=path.join(dir,'geometry-mm.dxf');
 await fs.writeFile(dxf,bytes,{flag:'wx'});const result={...expected,geometryFile:dxf,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),excel:{status:'NOT RUN'}};
 if(excel){
  const stdout=await run(process.execPath,['--max-old-space-size=4096',path.join(__dirname,'detail-xlsx-stress.mjs')],{timeout:180000});
  const file=stdout.split(/\r?\n/).find(x=>x.startsWith('DM_STRESS_PATH='))?.slice('DM_STRESS_PATH='.length);
  if(!file||path.basename(file)!=='report.xlsx'||!path.basename(path.dirname(file)).startsWith('dm-large-xlsx-'))throw Error('Stress workbook was not generated');
  result.workbook=file;result.stress=JSON.parse(stdout.split(/\r?\n/).find(x=>x.startsWith('{')));
  try{result.excel=await nativeExcel(file)}catch(e){result.excel={status:'FAIL',reason:e.message}}
 }
 await fs.writeFile(path.join(dir,'expected.json'),JSON.stringify(result,null,2),{flag:'wx'});return {dir,result};
}
if(require.main===module)prepare({excel:process.argv.includes('--excel')}).then(({dir,result})=>{console.log('TOTAL_ACCEPTANCE_FIXTURES='+dir);console.log(JSON.stringify(result,null,2));if(result.excel.status==='FAIL')process.exitCode=1}).catch(e=>{console.error(e);process.exitCode=1});
module.exports={cadDxf,geometry,expected,nativeExcel,prepare};
