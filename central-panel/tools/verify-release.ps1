# Validate a locally built installer against its release record before distribution.
param(
 [Parameter(Mandatory)][string]$Installer,
 [Parameter(Mandatory)][ValidatePattern('^[0-9a-fA-F]{64}$')][string]$ExpectedHash,
 [string]$PublisherThumbprint,
 [switch]$InternalPreview
)
$ErrorActionPreference='Stop'
$file=Get-Item -LiteralPath $Installer
$expected=(Get-Content -LiteralPath "$PSScriptRoot/../package.json" -Raw | ConvertFrom-Json).version
if($file.VersionInfo.ProductVersion -ne $expected){throw 'Product version mismatch'}
if((Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash -ne $ExpectedHash){throw 'SHA256 mismatch'}
$signature=Get-AuthenticodeSignature -LiteralPath $file.FullName
if(!$InternalPreview){
 if($expected -notmatch '^\d+\.\d+\.\d+$'){throw 'Pre-release build. Public distribution blocked.'}
 if(!$PublisherThumbprint -or $signature.Status -ne 'Valid' -or !$signature.TimeStamperCertificate -or $signature.SignerCertificate.Thumbprint -ne $PublisherThumbprint){
  throw 'Expected timestamped publisher signature missing or invalid'
 }
}
[pscustomobject]@{Version=$expected;Signature=$signature.Status;InternalPreview=$InternalPreview.IsPresent;SHA256=$ExpectedHash}
