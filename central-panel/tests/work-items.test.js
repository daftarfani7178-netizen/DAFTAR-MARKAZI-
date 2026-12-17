import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import work from '../desktop/work-items.cjs';
test('continuation lists persisted unissued drafts and changed exact workbook, never recent routes',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'dm-work-'));
 async function put(p,data){const file=path.join(root,p);await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,JSON.stringify(data))}
 try{
  assert.deepEqual(await work.listWork(root),[]);
  const first='12345678-1234-1234-1234-123456789abc',second='87654321-1234-1234-1234-123456789abc';
  await put('pilot-data/correspondence/external-drafts/index.json',[{id:first,baseName:'نامه آزمایشی'},{id:second,baseName:'ثبت شده'}]);
  await put('pilot-data/correspondence/archive.json',[{draftId:second}]);
  const book={recordId:'a',title:'متره آزمایشی',sheets:[{cells:[['1']]}]};
  await put('rebar-grid-store/dm-grid-rebar-v1.json',book);
  await put('rebar-grid-store/dm-takeoff-library-rebar-v1.json',[{id:'a',kind:'exact',workbook:book}]);
  assert.deepEqual((await work.listWork(root)).map(x=>x.id),['correspondence:'+first]);
  book.sheets[0].cells[0][0]='2';await put('rebar-grid-store/dm-grid-rebar-v1.json',book);
  assert.deepEqual((await work.listWork(root)).map(x=>x.id),['correspondence:'+first,'rebar:current']);
  await fs.writeFile(path.join(root,'pilot-data/correspondence/archive.json'),'{broken');assert.deepEqual((await work.listWork(root)).map(x=>x.id),['correspondence:archive-error','rebar:current']);
 }finally{await fs.rm(root,{recursive:true,force:true})}
});

test('continuation reads only changed sources, coalesces calls and never caches whole library',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'dm-work-cache-'));
 const reads=[];const io={stat:(...args)=>fs.stat(...args),readFile:(p,...args)=>{reads.push(path.basename(p));return fs.readFile(p,...args)}};
 const svc=work.createWorkItems(root,{io});
 const book={recordId:'a',title:'جدول',sheets:[{cells:[['12']]}]};
 async function put(rel,data){const p=path.join(root,rel);await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p+'.tmp',JSON.stringify(data));await fs.rename(p+'.tmp',p)}
 const bp='rebar-grid-store/dm-grid-rebar-v1.json',lp='rebar-grid-store/dm-takeoff-library-rebar-v1.json';
 try{
  await put(lp,[{id:'a',kind:'exact',workbook:book}]);
  assert.deepEqual(await svc.list(),[]);assert.deepEqual(reads,[],'No library reads without working book');
  await put(bp,book);assert.deepEqual(await svc.list(),[]);assert.equal(reads.length,2);
  reads.length=0;assert.deepEqual(await Promise.all([svc.list(),svc.list(),svc.list()]),[[],[],[]]);assert.equal(reads.length,0);
  book.sheets[0].cells[0][0]='13';await put(bp,book);assert.equal((await svc.list())[0].id,'rebar:current');assert.deepEqual(reads,['dm-grid-rebar-v1.json']);
  reads.length=0;await put(lp,[{id:'a',kind:'exact',workbook:book}]);assert.deepEqual(await svc.list(),[]);assert.deepEqual(reads,['dm-takeoff-library-rebar-v1.json']);
  await fs.unlink(path.join(root,lp));assert.equal((await svc.list())[0].id,'rebar:current');
  await fs.writeFile(path.join(root,'rebar-grid-store','dm-grid-rebar-v1.json'),'{broken');assert.deepEqual(await svc.list(),[]);
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
