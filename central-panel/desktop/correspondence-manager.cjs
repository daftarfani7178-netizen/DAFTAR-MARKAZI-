'use strict';
const path=require('node:path'),fs=require('node:fs/promises'),{execFile,spawn}=require('node:child_process');
const allowed=['docx','xlsx'];
const closeScript=String.raw`
$ErrorActionPreference='Stop'
try{
 $f=[IO.File]::Open($env:DM_WATCH_FILE,[IO.FileMode]::Open,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)
 try{$sha=[Security.Cryptography.SHA256]::Create();try{$hash=[BitConverter]::ToString($sha.ComputeHash($f)).Replace('-','').ToLowerInvariant();Write-Output ('FREE '+$hash)}finally{$sha.Dispose()}}finally{$f.Dispose()}
}catch{$e=$_.Exception;while($e.InnerException){$e=$e.InnerException};if(($e.HResult -band 65535) -in @(32,33)){Write-Output 'BUSY'}else{throw}}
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
async function locateOffice(format,{execute=execFile,stat=fs.stat,env=process.env}={}){
 if(!allowed.includes(format))throw Error('نوع برنامه Office معتبر نیست.');
 const exe=format==='docx'?'WINWORD.EXE':'EXCEL.EXE';
 const reg=path.win32.join(env.SystemRoot||'C:\\Windows','System32','reg.exe'),candidates=[];
 for(const root of ['HKCU','HKLM'])for(const view of ['64','32']){
  const key=root+'\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\'+exe;
  const out=await new Promise(resolve=>execute(reg,['query',key,'/ve','/reg:'+view],{windowsHide:true,timeout:4000,maxBuffer:16384},(e,stdout)=>resolve(e?'':String(stdout))));
  for(const line of out.split(/\r?\n/)){const match=/\sREG_(?:EXPAND_)?SZ\s+(.+?)\s*$/i.exec(line);if(match)candidates.push(match[1].replace(/^"|"$/g,'').replace(/%([^%]+)%/g,(_,k)=>env[k]||env[Object.keys(env).find(x=>x.toLowerCase()===k.toLowerCase())]||'%'+k+'%'))}
 }
 for(const base of [env.ProgramFiles,env['ProgramFiles(x86)']].filter(Boolean))for(const rel of ['Microsoft Office\\root\\Office16','Microsoft Office\\Office16','Microsoft Office\\Office15','Microsoft Office\\Office14'])candidates.push(path.win32.join(base,rel,exe));
 for(const file of new Set(candidates))if(path.win32.isAbsolute(file)&&path.win32.basename(file).toUpperCase()===exe&&await stat(file).then(s=>s.isFile()).catch(()=>false))return file;
 throw Error('Microsoft '+(format==='docx'?'Word':'Excel')+' در مسیر نصب معتبر پیدا نشد. کپی کاری محفوظ است.');
}
async function launchOffice(file,format,{platform=process.platform,locate=locateOffice,launch=spawn}={}){
 if(platform!=='win32')throw Error('ویرایش مستقیم Office به Windows و Word یا Excel نصب‌شده نیاز دارد.');
 const exe=await locate(format);
 // No shell, no arbitrary command-line input, only a program-owned working file.
 await new Promise((resolve,reject)=>{const child=launch(exe,[file],{detached:true,stdio:'ignore',windowsHide:false,shell:false});child.once('error',reject);child.once('spawn',()=>{child.unref();resolve()})});
 return '';
}
module.exports={probe,nextObservation,cleanBase,uniqueWrite,allowed,locateOffice,launchOffice};
