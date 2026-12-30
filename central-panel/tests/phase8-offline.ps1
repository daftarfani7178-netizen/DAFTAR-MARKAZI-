param([string]$Work)
$ErrorActionPreference='Stop'
$Work=[IO.Path]::GetFullPath($Work)
$test=Join-Path $env:TEMP ([guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory $test|Out-Null
$src=[IO.File]::ReadAllText("$Work\Setup.cs").Replace('Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)','AppDomain.CurrentDomain.BaseDirectory')
[IO.File]::WriteAllText("$test\Trial.cs",$src)
& "$env:windir/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /platform:x64 /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll "/resource:$Work\payload.zip,payload" "/out:$test\Trial.exe" "$test\Trial.cs"
if($LASTEXITCODE){throw 'compile'}
& "$test\Trial.exe"
if($LASTEXITCODE){throw 'extract'}
$dir=(Get-Item "$test/DaftarMarkazi/Panel/release-*").FullName
foreach($id in 'COUPLER','ATT'){
 $exe=if($id -eq 'ATT'){"$dir/3-att maker/source/bin/Release/AttributeMaker.exe"}else{"$dir/central-panel/coupler/Coupler.exe"}
 $ready="$test/$id.txt"
 $info=[Diagnostics.ProcessStartInfo]::new($exe,'--office-theme dark')
 $info.UseShellExecute=$false
 $info.WorkingDirectory=Split-Path $exe
 $info.Environment["DM_NATIVE_HWND_FILE"]=$ready
 $info.Environment["DM_"+$id+"_PROFILE"]=$test
 $proc=[Diagnostics.Process]::Start($info)
 try{
  for($i=0;$i -lt 100 -and !$proc.HasExited -and !(Test-Path $ready);$i++){Start-Sleep -Milliseconds 200}
  if(!(Test-Path $ready) -or $proc.HasExited){throw "$id unavailable"}
  Write-Output "$id ready"
 }finally{if(!$proc.HasExited){$proc.Kill($true)}}
}
