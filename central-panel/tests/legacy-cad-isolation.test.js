import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {EventEmitter} from 'node:events';
import {TextDecoder} from 'node:util';
const sourcePath=fileURLToPath(new URL('../../5-حجم بتن و سطح نمایان/برنامه متره بتن (ویندوز)/resources/app/main.js',import.meta.url));
const source=fs.readFileSync(sourcePath,'utf8');
function harness(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'dm-legacy-test-')),handlers=new Map(),scripts=[];
 let output='OK|24.3|sample.dwg|123|456';
 const processMock={execFile(_exe,_args,_opts,cb){cb(null,output,'')},spawn(_exe,args){scripts.push(Buffer.from(args.at(-1),'base64').toString('utf16le'));const child=new EventEmitter();child.unref=()=>{};return child}};
 const electron={app:{whenReady:()=>({then(){}}),on(){}},ipcMain:{handle:(k,f)=>handlers.set(k,f)}};
 const libs={'electron':electron,'path':path,'fs':fs,'os':{tmpdir:()=>root},'child_process':processMock};
 const context={require:name=>libs[name],__dirname:path.dirname(sourcePath),Buffer,TextDecoder,Date};
 vm.runInNewContext(source,context);
 const dirs=()=>fs.readdirSync(root).filter(x=>x.startsWith('dm-cad-')).map(x=>path.join(root,x));
 return {root,handlers,scripts,dirs,call:(name,arg)=>handlers.get(name)(null,arg),setOutput:s=>{output=s},close:()=>fs.rmSync(root,{recursive:true,force:true})};
}
test('legacy request isolation prevents stale data, rejects busy and consumes completed data only once',async()=>{
 const h=harness();
 try{
  const first=await h.call('cad-connect',{modes:['line'],selectMode:'pick'});
  assert.equal(first.ok,true);assert.equal(h.dirs().length,1);
  const old=h.dirs()[0];
  assert.equal(await h.call('read-cad'),null);
  assert.equal((await h.call('cad-connect',{})).code,'BUSY');
  fs.writeFileSync(path.join(old,'status.txt'),'FAIL|CANCELLED');
  assert.equal((await h.call('cad-status')).status,'FAIL|CANCELLED');
  assert.equal(h.dirs().length,0);
  assert.equal((await h.call('cad-connect',{modes:['line']})).ok,true);
  const current=h.dirs()[0];assert.notEqual(current,old);
  fs.mkdirSync(old);fs.writeFileSync(path.join(old,'status.txt'),'DONE|1|0|UTF8');
  fs.writeFileSync(path.join(old,'data.txt'),'TYPE|LAYER|LENGTH|AREA|NAME|ATTR\nLINE|old|999|0||');
  assert.equal(await h.call('read-cad'),null);
  fs.writeFileSync(path.join(current,'status.txt'),'DONE|1|0|UTF8');
  fs.writeFileSync(path.join(current,'data.txt'),'TYPE|LAYER|LENGTH|AREA|NAME|ATTR\nLINE|سلام|12|0||');
  assert.match((await h.call('read-cad')).text,/سلام/);
  assert.equal(await h.call('read-cad'),null);
  assert.match(h.scripts[0],/DRAWING_CHANGED/);assert.match(h.scripts[0],/mc:run/);
 }finally{h.close()}
});
test('legacy request refuses ambiguous CAD process and decodes only explicitly declared encoding',async()=>{
 const h=harness();
 try{
  h.setOutput('MULTIPLE_CAD_INSTANCES');assert.equal((await h.call('cad-connect',{})).code,'MULTIPLE_CAD_INSTANCES');
  assert.equal(h.scripts.length,0);h.setOutput('OK|24.3|sample.dwg|123|456');
  for(const encoding of ['ANSI_1256','ASCII']){
   assert.equal((await h.call('cad-connect',{})).ok,true);
   const dir=h.dirs()[0];fs.writeFileSync(path.join(dir,'status.txt'),'DONE|1|0|'+encoding);
   fs.writeFileSync(path.join(dir,'data.txt'),Buffer.concat([Buffer.from('TYPE|LAYER|LENGTH|AREA|NAME|ATTR\nLINE|'),Buffer.from([0xd3,0xe1,0xc7,0xe3]),Buffer.from('|1|0||')]));
   const data=await h.call('read-cad');if(encoding==='ANSI_1256')assert.match(data.text,/سلام/);else assert.equal(data,null);
  }
 }finally{h.close()}
});
