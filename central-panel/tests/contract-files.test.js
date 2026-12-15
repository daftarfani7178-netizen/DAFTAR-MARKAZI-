import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import api from '../desktop/contract-files.cjs';
const {createContractFiles,scopeKey,fileName}=api;
const scope={entity:'contract',id:'synthetic-1'};
test('local archive is durable, scoped, non-overwriting and soft-deleted without changing original',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'dm-contract-files-'));
 try{
  const source=path.join(root,'نمونه.pdf'),bytes=Buffer.from('%PDF-1.4\nsynthetic test\n%%EOF');
  await fs.writeFile(source,bytes);
  const a=createContractFiles(path.join(root,'archive'));
  const [first,second]=await Promise.all([a.add(scope,source),a.add(scope,source)]);
  assert.notEqual(first.id,second.id);assert.equal((await a.list(scope)).length,2);
  const b=createContractFiles(path.join(root,'archive'));assert.deepEqual((await b.read(scope,first.id)).bytes,bytes);
  for(const other of [{entity:'statement',id:scope.id},{entity:'contract',id:'other'}]){assert.deepEqual(await b.list(other),[]);await assert.rejects(b.read(other,first.id))}
  await b.remove(scope,first.id);assert.equal((await b.list(scope)).length,1);await assert.rejects(b.read(scope,first.id));
  assert.deepEqual(await fs.readFile(source),bytes);
  assert.ok((await fs.readdir(path.join(root,'archive',scopeKey(scope)))).includes('.deleted-'+first.id));
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
test('invalid scope, traversing file name, unsafe extensions, and mismatched signature are rejected',async()=>{
 for(const bad of ['../x.pdf','..\\x.pdf','CON.pdf','x.exe','x.pdf.'])assert.throws(()=>fileName(bad));
 assert.throws(()=>scopeKey({entity:'other',id:'x'}));
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'dm-contract-reject-'));
 try{const source=path.join(root,'fake.pdf');await fs.writeFile(source,'not a PDF');const store=createContractFiles(path.join(root,'archive'));
  await assert.rejects(store.add(scope,source),/signature/);await assert.rejects(store.read(scope,'../x'));
  assert.deepEqual(await store.list(scope),[]);
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
