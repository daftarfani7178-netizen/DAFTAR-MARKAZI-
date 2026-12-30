param([string]$Work)
$ErrorActionPreference='Stop'
$test=Join-Path $Work ('profile-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory $test|Out-Null
$src=[IO.File]::ReadAllText("$Work\Setup.cs").Replace('Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)','AppDomain.CurrentDomain.BaseDirectory')
[IO.File]::WriteAllText("$test\Trial.cs",$src)
& "$env:windir/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /platform:x64 /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll "/resource:$Work\payload.zip,payload" "/out:$test\Trial.exe" "$test\Trial.cs"
if($LASTEXITCODE){throw 'compile'}
$old=$env:Path
try{
 $env:Path="$env:windir\System32;$env:windir"
 & "$test\Trial.exe"
 if($LASTEXITCODE){throw 'extract'}
 $dir=(Get-Item "$test/DaftarMarkazi/Panel/release-*").FullName
 $longest=Get-ChildItem $dir -File -Recurse|Sort-Object {$_.FullName.Length} -Descending|Select-Object -First 1
 if($longest.FullName.Length -le 260){throw 'short fixture'}
 $longest.FullName.Length
 $panel="$dir\central-panel"
 $entry="$panel\trial.cjs"
 [IO.File]::WriteAllText($entry,@'
const {app}=require('electron');
app.setPath('userData',__dirname);
setTimeout(()=>app.exit(2),20000);
app.on('browser-window-created',(_,win)=>win.webContents.once('did-finish-load',async()=>{
 try{
 const info=await win.webContents.executeJavaScript('window.centralPanel.info()');
 console.log(info);setTimeout(()=>app.exit(info.platform==='win32'?0:3),800);
 }catch(e){console.error(e);app.exit(4)}
}));
require('./desktop/main.cjs');
'@)
 $p=Start-Process "$panel\node_modules\electron\dist\electron.exe" -ArgumentList 'trial.cjs' -WorkingDirectory $panel -PassThru -WindowStyle Hidden
 if(!$p.WaitForExit(30000) -or $p.ExitCode){throw "Panel exit $($p.ExitCode)"}
}finally{$env:Path=$old}
