$ErrorActionPreference='Stop'
$root=Join-Path $env:TEMP ([guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory $root|Out-Null
$src=[IO.File]::ReadAllText("$PSScriptRoot/../tools/Setup.cs").Replace('Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)','AppDomain.CurrentDomain.BaseDirectory')
foreach($name in 'wrong-hash','../escape','dir\..\file','file:stream','C:\absolute'){
 $zip=Join-Path $root 'payload.zip'
 $archive=[IO.Compression.ZipFile]::Open($zip,'Create')
 try{$null=$archive.CreateEntry($name)}finally{$archive.Dispose()}
 $hash=if($name -eq 'wrong-hash'){'0'*64}else{(Get-FileHash $zip).Hash}
 [IO.File]::WriteAllText("$root\Trial.cs",$src.Replace('PAYLOAD_HASH',$hash))
 & "$env:windir/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /platform:x64 /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll "/resource:$zip,payload" "/out:$root\Trial.exe" "$root\Trial.cs"
 if($LASTEXITCODE){throw 'compile'}
 $msg=& "$root\Trial.exe" 2>&1
 if($LASTEXITCODE -ne 1 -or "$msg" -notmatch 'Invalid (entry|payload)' -or (Test-Path "$root/DaftarMarkazi/Panel/launch.cmd")){throw "Unexpected activation $name $msg"}
 Remove-Item -LiteralPath $zip
}
'5 rejected packages OK'
