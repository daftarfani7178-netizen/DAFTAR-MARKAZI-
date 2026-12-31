'use strict';
// Offline installation from an existing trusted checkout. Never copy profiles or drawings.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const source=path.resolve(__dirname,'../..');
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function install(home,rollback=false){
 fs.mkdirSync(home,{recursive:true});
 const launcher=path.join(home,'launch.cmd');
 const current=fs.existsSync(launcher)?fs.readFileSync(launcher,'utf8').match(/^@rem (release-[a-z0-9]+) (release-[a-z0-9]+|-)\r?\n/i):null;
 if(fs.existsSync(launcher)&&!current)throw Error('Unrecognized existing launcher');
 if(rollback&&(!current||current[2]==='-'))throw Error('No previous installation');
 const dir=rollback?path.join(home,current[2]):fs.mkdtempSync(path.join(home,'release-'));
 const manifest=path.join(dir,'manifest.json');
 if(!rollback){
  const files={};
  function copy(rel){
   const src=path.join(source,rel),target=path.join(dir,rel);
   const stat=fs.lstatSync(src);
   if(stat.isSymbolicLink())throw Error('Linked file: '+rel);
   if(stat.isDirectory()){
    for(const name of fs.readdirSync(src))copy(rel+'/'+name);
   }else{
    fs.mkdirSync(path.dirname(target),{recursive:true});
    files[rel]=hash(src);
    fs.copyFileSync(src,target,fs.constants.COPYFILE_EXCL);
   }
  }
  const tracked=execFileSync('git',['ls-files','-z'],{cwd:source,encoding:'utf8'}).split('\0');
  for(const f of tracked){
   if(/^central-panel\/(assets\/|desktop\/|shared\/|src\/styles\/|src\/design-system\/icon-kit\/|package\.json$)/.test(f)||
      /^[124578]-.*\/app(?:\.asar$|\/)/.test(f)||/^6-.*\/FUD-CuplerThread-src\/.*\.(py|ico|png|json)$/.test(f))copy(f);
  }
  for(const file of ['att-labels','coupler-model','exact-cad-reader','excel-clipboard-reader','native-window'])
   copy('central-panel/desktop/.exact-cad-bin/'+file+'.exe');
  for(const name of fs.readdirSync(path.join(source,'3-att maker/source/bin/Release')))
   if(/^(AttributeMaker\.exe(\.config)?|.*\.dll|runtimes)$/.test(name))copy('3-att maker/source/bin/Release/'+name);
  copy('central-panel/dist');
  for(const dep of ['electron/dist','@fontsource/vazirmatn','@xmldom/xmldom','pdf-lib','@pdf-lib/standard-fonts','@pdf-lib/upng','pako','tslib'])
   copy('central-panel/node_modules/'+dep);
  fs.writeFileSync(manifest,JSON.stringify(files));
 }
 for(const [file,digest] of Object.entries(JSON.parse(fs.readFileSync(manifest,'utf8')))){
  if(hash(path.join(dir,file))!==digest)throw Error('Copy mismatch: '+file);
 }
 for(const m of require('../shared/pilot-registry.json'))fs.accessSync(path.join(dir,m.archive||m.path));
 fs.accessSync(path.join(dir,'3-att maker/source/bin/Release/AttributeMaker.exe'));
 const name=path.basename(dir);
 const tmp=launcher+'.'+crypto.randomUUID();
 fs.writeFileSync(tmp,'@rem '+name+' '+(current?.[1]||'-')+'\r\n@echo off\r\ncd /d "%~dp0'+name+'\\central-panel" || exit /b 1\r\nstart "" "node_modules\\electron\\dist\\electron.exe" .\r\n');
 fs.renameSync(tmp,launcher);
 return dir;
}
module.exports={install};
if(require.main===module){
 console.log(install(path.join(process.env.LOCALAPPDATA,'DaftarMarkazi','Panel'),process.argv[2]==='rollback'));
}
