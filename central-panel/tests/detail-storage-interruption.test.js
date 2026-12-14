import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import storage from '../desktop/grid-storage.cjs';
test('abrupt writer process exit before atomic replacement preserves prior detail revision',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'dm-atomic-crash-')),key='dm-detail-v1',s=storage.createGridStorage(dir);
 const before=JSON.stringify({version:1,projects:[{id:'synthetic',name:'QA',draft:[],history:[]}]});
 try{
  s.handle({op:'set',key,value:before});
  const modulePath=fileURLToPath(new URL('../desktop/grid-storage.cjs',import.meta.url));
  const child=spawnSync(process.execPath,['-e','const fs=require("node:fs");const s=require(process.argv[1]).createGridStorage(process.argv[2]);fs.renameSync=()=>process.exit(77);s.handle({op:"set",key:"dm-detail-v1",value:JSON.stringify({version:1,projects:[]})});',modulePath,dir],{timeout:10000,encoding:'utf8'});
  assert.equal(child.status,77,child.stderr);assert.equal(s.handle({op:'get',key}),before);
  assert.ok((await fs.readdir(dir)).some(f=>f.endsWith('.tmp')));
  const next=JSON.stringify({version:1,projects:[{id:'synthetic',name:'QA saved',draft:[],history:[]}]});
  s.handle({op:'set',key,value:next});assert.equal(s.handle({op:'get',key}),next);
 }finally{await fs.rm(dir,{recursive:true,force:true})}
});
