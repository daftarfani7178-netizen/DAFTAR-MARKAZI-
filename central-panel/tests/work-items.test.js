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
