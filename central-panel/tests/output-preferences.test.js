import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import preferences from '../desktop/output-preferences.cjs';
async function fixture(t){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'dm-output-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const calls=[],warnings=[];
 const deps={app:{getPath:()=>dir},shell:{openPath:async p=>{calls.push(p);return ''}},logger:{warn:m=>warnings.push(m)}};
 const file=path.join(dir,'report.xlsx');await fs.writeFile(file,'test');
 return {dir,file,calls,warnings,deps,p:preferences.createOutputPreferences(deps)};
}
test('default is off and remains off for malformed preferences',async t=>{
 const {p,file,dir,calls,warnings}=await fixture(t);
 assert.equal(await p.setting(),false);await p.openProduced(file);
 await fs.writeFile(path.join(dir,'output-preferences.json'),'{bad');
 assert.equal(await p.setting(),false);await p.openProduced(file);
 assert.deepEqual(calls,[]);assert.deepEqual(warnings,[]);
});
test('all supported extensions open only after enabling; restart reads saved preference',async t=>{
 const {p,dir,calls,deps}=await fixture(t);await p.setting(true);
 const restarted=preferences.createOutputPreferences(deps);assert.equal(await restarted.setting(),true);
 const files=[];for(const ext of ['xlsx','xls','csv','pdf','docx','json','XLSX']){const f=path.join(dir,'report.'+ext);await fs.writeFile(f,'test');files.push(f);assert.equal(await restarted.openProduced(f),undefined)}
 assert.deepEqual(calls,files);await restarted.setting(false);assert.equal(await preferences.createOutputPreferences(deps).setting(),false);
 await restarted.openProduced(files[0]);assert.deepEqual(calls,files);
});
test('cancellation, relative and unsupported paths never reach shell',async t=>{
 const {p,dir,calls,warnings}=await fixture(t);await p.setting(true);
 for(const f of [undefined,null,'','relative.xlsx',path.join(dir,'bad.exe')])await p.openProduced(f);
 assert.deepEqual(calls,[]);assert.deepEqual(warnings,[]);
});
test('missing file and directory fail without opening or logging private paths',async t=>{
 const {p,dir,calls,warnings}=await fixture(t);await p.setting(true);
 assert.ok(await p.openProduced(path.join(dir,'missing.pdf')));
 const folder=path.join(dir,'folder.pdf');await fs.mkdir(folder);assert.ok(await p.openProduced(folder));
 assert.deepEqual(calls,[]);assert.deepEqual(warnings,['[output-preferences] OPEN_FAILED','[output-preferences] NOT_FILE']);
});
test('shell error and exception are reported without losing saved output',async t=>{
 const {p,file,deps,warnings}=await fixture(t);await p.setting(true);
 deps.shell.openPath=async()=> 'No associated application';assert.equal(await p.openProduced(file),'No associated application');
 deps.shell.openPath=async()=>{throw Error('Shell failure')};assert.equal(await p.openProduced(file),'Shell failure');
 assert.equal(await fs.readFile(file,'utf8'),'test');assert.deepEqual(warnings,['[output-preferences] OPEN_FAILED','[output-preferences] OPEN_FAILED']);
});
test('queued preference changes preserve final state and reject nonboolean values',async t=>{
 const {p}=await fixture(t);assert.throws(()=>p.setting('true'),/Invalid setting/);
 await Promise.all([p.setting(true),p.setting(false),p.setting(true)]);assert.equal(await p.setting(),true);
});
