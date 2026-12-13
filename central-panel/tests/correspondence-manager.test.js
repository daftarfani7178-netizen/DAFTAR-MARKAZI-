import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import m from '../desktop/correspondence-manager.cjs';
const a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64);
test('auto issue only after observed Office busy and two identical changed exclusive hashes',()=>{
 let s=m.nextObservation(null,{state:'free',hash:b},a);assert.equal(s.ready,false);s=m.nextObservation(s,{state:'free',hash:b},a);assert.equal(s.ready,false);
 s=m.nextObservation(s,{state:'busy'},a);assert.ok(s.seenBusy);
 s=m.nextObservation(s,{state:'free',hash:a},a);assert.equal(s.ready,false);
 s=m.nextObservation(s,{state:'free',hash:b},a);assert.equal(s.ready,false);
 s=m.nextObservation(s,{state:'free',hash:c},a);assert.equal(s.ready,false);
 s=m.nextObservation(s,{state:'free',hash:c},a);assert.equal(s.ready,true);
 s=m.nextObservation(s,{state:'busy'},a);assert.equal(s.ready,false);
 s=m.nextObservation(s,{state:'unknown'},a);assert.equal(s.ready,false);
});
test('issued naming never overwrites a previous file, Windows reserved names sanitized',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'dm-issue-'));
 try{const a=await m.uniqueWrite(dir,'CON','docx',Buffer.from('first')),b=await m.uniqueWrite(dir,'CON','docx',Buffer.from('second'));assert.equal(path.basename(a),'_CON.docx');assert.equal(path.basename(b),'_CON (2).docx');assert.equal(await fs.readFile(a,'utf8'),'first');assert.equal(await fs.readFile(b,'utf8'),'second')}finally{await fs.rm(dir,{recursive:true,force:true})}
});
test('native file probe checks Office owner files and treats unverified state as unknown',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'dm-probe-'));try{const file=path.join(dir,'sample.docx');await fs.writeFile(file,'x');await fs.writeFile(path.join(dir,'~$mple.docx'),'owner');let called=false;assert.deepEqual(await m.probe(file,{platform:'win32',execute:()=>{called=true}}),{state:'busy'});assert.equal(called,false);await fs.rm(path.join(dir,'~$mple.docx'));assert.deepEqual(await m.probe(file,{platform:'win32',execute:(exe,args,opts,cb)=>{assert.equal(opts.env.DM_WATCH_FILE,file);cb(null,'FREE '+a+'\r\n')}}),{state:'free',hash:a});assert.deepEqual(await m.probe(file,{platform:'linux'}),{state:'unknown'})}finally{await fs.rm(dir,{recursive:true,force:true})}
});

test('installed Word/Excel executable lookup and launch never use shell interpolation',async()=>{
 const expected='C:\\Program Files\\Microsoft Office\\root\\Office16\\WINWORD.EXE';
 const execute=(exe,args,opts,cb)=>cb(null,'    (Default)    REG_SZ    '+expected+'\r\n');
 const actual=await m.locateOffice('docx',{execute,stat:async p=>({isFile:()=>p===expected}),env:{SystemRoot:'C:\\Windows'}});
 assert.equal(actual,expected);const {EventEmitter}=await import('node:events');let invoked;
 await m.launchOffice('C:\\working\\نامه & موضوع.docx','docx',{platform:'win32',locate:async()=>expected,launch:(exe,args,opts)=>{invoked={exe,args,opts};const e=new EventEmitter();e.unref=()=>{};queueMicrotask(()=>e.emit('spawn'));return e}});
 assert.equal(invoked.exe,expected);assert.deepEqual(invoked.args,['C:\\working\\نامه & موضوع.docx']);assert.equal(invoked.opts.shell,false);
 await assert.rejects(()=>m.launchOffice('sample.xlsx','xlsx',{platform:'linux'}),/Windows/);
});

test('contextual naming tokens retain metadata and omit separators around empty optional fields',async()=>{
 const {buildBaseName}= (await import('../desktop/correspondence-naming.cjs')).default;
 const tq={kind:'tq',fields:{drawingRef:'S-102',number:'TQ-12',date:'1405/09/22',reference:'REF-01'}};
 const pattern={tq:'{مرجع نقشه} - {شماره} - {شماره مرجع} - {تاریخ}'};
 assert.equal(buildBaseName(tq,{},pattern),'S-102 - TQ-12 - REF-01 - 1405-09-22');
 assert.equal(buildBaseName({...tq,fields:{number:'TQ-12',date:'1405/09/22'}},{},pattern),'TQ-12 - 1405-09-22');
 assert.equal(buildBaseName({kind:'minutes',fields:{chairman:'رئیس',secretary:'دبیر',number:'12'}},{},{minutes:'{رئیس جلسه} - {دبیر جلسه} - {شماره}'}),'رئیس - دبیر - 12');
 assert.equal(buildBaseName({kind:'letter',fields:{recipient:'مشاور',subject:'تأیید نقشه',senderTitle:'مدیر پروژه'}},{},{letter:'{گیرنده} - {موضوع} - {سمت}'}),'مشاور - تأیید نقشه - مدیر پروژه');
});

test('explicit separators join only nonempty fields and reject unsafe Windows characters',async()=>{
 const {buildBaseName,validSeparator}= (await import('../desktop/correspondence-naming.cjs')).default;
 const doc={kind:'tq',fields:{drawingRef:'S-102',number:'TQ-12'}},patterns={tq:'{مرجع نقشه}{شماره مرجع}{شماره}'};
 for(const sep of ['.','-','_',' ',' - ',' _ ','','++']){
  assert.equal(validSeparator(sep),true);
  assert.equal(buildBaseName(doc,{},patterns,{tq:sep}),['S-102','TQ-12'].join(sep));
 }
 for(const sep of ['/', '\\', ':','*','?','"','<','>','|','{','\n','x'.repeat(13)])assert.equal(validSeparator(sep),false);
 assert.equal(buildBaseName(doc,{}, {tq:'{مرجع نقشه} - {شماره}'}, {tq:null}),'S-102 - TQ-12');
});
