param([Parameter(Mandatory)][string]$Work,[string]$SigningThumbprint,[uri]$TimestampServer)
$ErrorActionPreference='Stop'
Push-Location "$PSScriptRoot/.."
try {
 $version=(Get-Content -LiteralPath 'package.json' -Raw | ConvertFrom-Json).version
 if($version -notmatch '^[0-9]+\.[0-9]+\.[0-9]+(-[a-zA-Z0-9.-]+)?$'){throw 'Invalid panel version'}
 $Work=[IO.Path]::GetFullPath($Work)
 if(!(Test-Path "$Work\dist\Coupler\Coupler.exe")){
  New-Item -ItemType Directory -Force $Work | Out-Null
  $entry=(Get-Item '../6-*/FUD-CuplerThread-src/main.py').FullName
  & "$env:LOCALAPPDATA/DaftarMarkazi/phase5-python/Scripts/python.exe" -m PyInstaller --windowed --onedir --name Coupler --distpath "$Work\dist" --workpath "$Work\work" --specpath $Work $entry
  if($LASTEXITCODE){throw 'Coupler build failed'}
 }
 $stage=Join-Path $Work 'stage'
 $dir=node -e "console.log(require('./tools/install-local.cjs').install(process.argv[1]))" $stage
 if($LASTEXITCODE){throw 'Stage failed'}
 $pkg="$dir/central-panel"
 Copy-Item "$Work\dist/Coupler" "$pkg/coupler" -Recurse
 New-Item -ItemType Directory "$pkg/3-att maker/source/Assets" | Out-Null
 Copy-Item '../3-att maker/source/Assets/Vazirmatn-Regular.ttf' "$pkg/3-att maker/source/Assets/"
 $site="$env:LOCALAPPDATA/DaftarMarkazi/phase5-python/Lib/site-packages"
 $notices=New-Item -Type Directory "$dir/third-party"
 foreach($module in 'pyside6_essentials','shiboken6','pywin32','et_xmlfile','openpyxl'){
  $info=Get-ChildItem $site -Directory -Filter "$module-*.dist-info" | Select-Object -First 1
  if(!$info){throw "Missing module metadata: $module"}
  $folder=New-Item -Type Directory "$notices/$($info.Name)"
  Get-ChildItem $info.FullName | Where-Object Name -Match '^(METADATA|licenses?|copying|notice)(\..*)?$' | Copy-Item -Destination $folder.FullName -Recurse
 }
 Copy-Item 'docs/phase-10/release.fa.md' "$dir/release.fa.md"
 if((Get-Content "$pkg/package.json" -Raw | ConvertFrom-Json).version -ne $version){throw 'Packaged panel version mismatch'}
 Copy-Item 'docs/phase-8/guide.fa.md' "$dir/guide.fa.md"
 node -e "const f=require('fs'),p=require('path'),d=process.argv[1],m={};for(const n of f.readdirSync(d,{recursive:true})){const file=p.join(d,n);if(n!=='manifest.json'&&f.statSync(file).isFile())m[n]=require('crypto').createHash('sha256').update(f.readFileSync(file)).digest('hex')}f.writeFileSync(p.join(d,'manifest.json'),JSON.stringify(m))" $dir
 if($LASTEXITCODE){throw 'Manifest failed'}
 $zip="$Work\payload.zip"
 [IO.Compression.ZipFile]::CreateFromDirectory($dir,$zip,[IO.Compression.CompressionLevel]::Fastest,$false)
 $hash=(Get-FileHash $zip).Hash
 [IO.File]::WriteAllText("$Work\Setup.cs",([IO.File]::ReadAllText("$PSScriptRoot/Setup.cs").Replace("PAYLOAD_HASH",$hash).Replace("PANEL_VERSION",$version)))
 & "$env:windir/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /platform:x64 /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll "/resource:$zip,payload" "/out:$Work\DaftarSetup.exe" "$Work\Setup.cs"
 if($LASTEXITCODE){throw 'Compilation failed'}
 $exe=Get-Item "$Work\DaftarSetup.exe"
 if($exe.VersionInfo.ProductVersion -ne $version){throw 'Installer version mismatch'}
 if($SigningThumbprint){
  if(!$TimestampServer -or !$TimestampServer.IsAbsoluteUri){throw 'Provide publisher timestamp server'}
  $cert=Get-ChildItem Cert:\CurrentUser\My,Cert:\LocalMachine\My -CodeSigningCert | Where-Object {$_.Thumbprint -eq $SigningThumbprint -and $_.HasPrivateKey} | Select-Object -First 1
  if(!$cert){throw 'Publisher certificate missing'}
  $signature=Set-AuthenticodeSignature -FilePath $exe.FullName -Certificate $cert -HashAlgorithm SHA256 -TimestampServer $TimestampServer.AbsoluteUri
  if($signature.Status -ne 'Valid' -or !$signature.TimeStamperCertificate){throw 'Publisher signature or timestamp invalid'}
 }
 $digest=Get-FileHash $exe.FullName
 "$($digest.Hash)  $($exe.Name)" | Set-Content "$Work\DaftarSetup.exe.sha256" -Encoding ascii
 $digest
} finally {Pop-Location}
