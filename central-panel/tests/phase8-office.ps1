$ErrorActionPreference='Stop'
$file=Join-Path ([IO.Path]::GetTempPath()) ("dm8-"+[guid]::NewGuid()+".xlsx")
$excel=$null
$book=$null
try {
 Push-Location "$PSScriptRoot/.."
 @'
const {calculateGeometry:calc}=require('./shared/total-engineering.cjs');
const assert=require('node:assert/strict');
const polygons=[{role:'outer',points:[[0,0],[8,0],[8,5],[0,5]]},{role:'opening',points:[[1,1],[3,1],[3,2],[1,2]]}];
const wall=calc({op:'wall',polygons,thickness:.25});
const room=calc({op:'room',polygons,height:3,wallDeduct:2,doorWidth:1});
const net=calc({op:'network',nodes:[{id:'a',xyz:[0,0,0]},{id:'b',xyz:[3,4,12]}],
 edges:[{id:'e',from:'a',to:'b',spec:'wire',system:'power',extra:1.5,multiplicity:3}]});
const values=[wall.volume,room.skirting,room.wallNet,net.groups[0].conductorLength];
assert.deepEqual(values,[9.5,25,76,43.5]);
const rows=[Array.from({length:12},(_,i)=>'col'+i),['=1+1',...values,...Array(7).fill('')]];
require('fs').writeFileSync(process.argv[2],require('./shared/total-report-xlsx.cjs').buildTotalReport(rows));
'@ | node - $file
 if($LASTEXITCODE){throw 'Calculation failed'}
 $excel=New-Object -ComObject Excel.Application
 $excel.DisplayAlerts=$false
 $book=$excel.Workbooks.Open($file,0,$true)
 $range=$book.Worksheets.Item(1).UsedRange
 if($range.HasFormula -ne $false){throw 'Unexpected formula'}
 $values=$range.Value2
 foreach($n in @(9.5,25,76,43.5,'=1+1')){
  if($values -notcontains $n){throw "Missing $n"}
 }
 Write-Output "Excel $($excel.Version) geometry and literal text OK"
} finally {
 if($book){$book.Close($false)}
 if($excel){$excel.Quit()}
 Pop-Location
 if(Test-Path -LiteralPath $file){Remove-Item -LiteralPath $file}
}
