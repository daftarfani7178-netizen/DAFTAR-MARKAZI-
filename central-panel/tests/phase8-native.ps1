$ErrorActionPreference='Stop'
$assembly=[Reflection.Assembly]::LoadFrom((Resolve-Path "$PSScriptRoot/../../3-att maker/source/bin/Release/AttributeMaker.exe").Path)
$t=$assembly.GetType('AttributeMakerApp.Core.AmSettings',$true)
$settings=[Activator]::CreateInstance($t)
foreach($mode in 'up','down','nearest'){
 $settings.SpacingRounding=$mode
 foreach($plus in $true,$false){
  $settings.SpacingAddOne=$plus
  foreach($n in 1..251){
   $q=$n/10
   $want=switch($mode){up{[math]::Ceiling($q)} down{[math]::Floor($q)} nearest{[math]::Floor($q+0.5)}}
   if($settings.SpacingCount($n,10) -ne ($want+[int]$plus)){throw "ATT $n"}
  }
 }
}
'ATT 1506 boundary checks OK'
Push-Location (Get-Item "$PSScriptRoot/../../6-*/FUD-CuplerThread-src").FullName
try{
 @'
import engine as e
for n in range(1,124):
 r=dict(pos='A',size=22,sheet='S',pieces=n,confirmed=1,unknown=1)
 base=dict(ends=n,thread_unknown=n,uncertain_pieces=n,e0=0,e1=0,e2=0)
 m=dict(base,key=e.mark_key('A',22))
 s=dict(base,size=22)
 h=dict(base,name='S')
 d=dict(thread_review=[r],marks=[m],sizes=[s],sheets=[h],totals=base.copy())
 for value in (2,1,2,None):
  e.review_threads(d,r,value)
  for a in [m,s,h,d['totals']]:
   assert a['ends']==n*(value or 1)
   assert a['thread_unknown']==(n if value is None else 0)
   assert sum(a[k] for k in ['e0','e1','e2','uncertain_pieces'])==n
print('Coupler 492 transitions OK')
'@ | & "$env:LOCALAPPDATA/DaftarMarkazi/phase5-python/Scripts/python.exe" -B -
 if($LASTEXITCODE){throw 'Coupler'}
}finally{Pop-Location}
