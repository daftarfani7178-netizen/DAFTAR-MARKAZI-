'use strict';
const path=require('node:path'),fs=require('node:fs/promises'),{execFile}=require('node:child_process');
const allowed=['docx','xlsx'];
const closeScript=String.raw`
$ErrorActionPreference='Stop'
try{
 $f=[IO.File]::Open($env:DM_WATCH_FILE,[IO.FileMode]::Open,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)
 try{$sha=[Security.Cryptography.SHA256]::Create();try{$hash=[BitConverter]::ToString($sha.ComputeHash($f)).Replace('-','').ToLowerInvariant();Write-Output ('FREE '+$hash)}finally{$sha.Dispose()}}finally{$f.Dispose()}
}catch [IO.IOException]{if(($_.Exception.HResult -band 65535) -in @(32,33)){Write-Output 'BUSY'}else{throw}}
`;
async function probe(file,{platform=process.platform,execute=execFile}={}){
 if(platform!=='win32')return {state:'unknown'};
 // Office owner files may remain while the user is editing; never delete them.
 const name=path.basename(file),dir=path.dirname(file),candidates=new Set(['~$'+name,'~$'+name.slice(2)]);
 for(const n of candidates)if(await fs.stat(path.join(dir,n)).then(()=>true).catch(e=>{if(e.code==='ENOENT')return false;throw e}))return {state:'busy'};
 const exe=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
 return new Promise(resolve=>execute(exe,['-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(closeScript,'utf16le').toString('base64')],{windowsHide:true,timeout:8000,maxBuffer:8192,env:{...process.env,DM_WATCH_FILE:file}},(e,stdout)=>{if(e)return resolve({state:'unknown'});const line=String(stdout).trim();if(line==='BUSY')return resolve({state:'busy'});const m=/^FREE ([a-f0-9]{64})$/.exec(line);resolve(m?{state:'free',hash:m[1]}:{state:'unknown'})}));
}
function nextObservation(old,observation,initialHash){
 const s={seenBusy:!!old?.seenBusy,hash:null,stable:0,ready:false};
 if(observation.state==='busy'){s.seenBusy=true;return s}
 if(observation.state!=='free'||!observation.hash||!s.seenBusy||observation.hash===initialHash)return s;
 s.hash=observation.hash;s.stable=old?.hash===s.hash?(old.stable||0)+1:1;s.ready=s.stable>=2;return s;
}
function cleanBase(name){
 let s=String(name||'سند').replace(/[\x00-\x1f<>:"/\\|?*]/g,'-').replace(/[. ]+$/g,'').trim().slice(0,100)||'سند';
 if(/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(s))s='_'+s;return s;
}
async function uniqueWrite(dir,base,ext,bytes){
 await fs.mkdir(dir,{recursive:true});for(let n=1;n<=10000;n++){const target=path.join(dir,cleanBase(base)+(n===1?'':' ('+n+')')+'.'+ext);try{await fs.writeFile(target,bytes,{flag:'wx'});return target}catch(e){if(e.code!=='EEXIST')throw e}}throw Error('نام آزاد برای خروجی یافت نشد.');
}
module.exports={probe,nextObservation,cleanBase,uniqueWrite,allowed};
