param([Parameter(Mandatory)][string]$Work)
$ErrorActionPreference='Stop'
Push-Location "$PSScriptRoot/.."
try {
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
 Copy-Item 'docs/phase-8/guide.fa.md' "$dir/guide.fa.md"
 node -e "const f=require('fs'),p=require('path'),d=process.argv[1],m={};for(const n of f.readdirSync(d,{recursive:true})){const file=p.join(d,n);if(n!=='manifest.json'&&f.statSync(file).isFile())m[n]=require('crypto').createHash('sha256').update(f.readFileSync(file)).digest('hex')}f.writeFileSync(p.join(d,'manifest.json'),JSON.stringify(m))" $dir
 if($LASTEXITCODE){throw 'Manifest failed'}
 $zip="$Work\payload.zip"
 [IO.Compression.ZipFile]::CreateFromDirectory($dir,$zip,[IO.Compression.CompressionLevel]::Fastest,$false)
 $hash=(Get-FileHash $zip).Hash
 [IO.File]::WriteAllText("$Work\Setup.cs",([IO.File]::ReadAllText("$PSScriptRoot/Setup.cs").Replace("PAYLOAD_HASH",$hash)))
 & "$env:windir/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /platform:x64 /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll "/resource:$zip,payload" "/out:$Work\DaftarSetup.exe" "$Work\Setup.cs"
 if($LASTEXITCODE){throw 'Compilation failed'}
 Get-FileHash "$Work\DaftarSetup.exe"
} finally {Pop-Location}
