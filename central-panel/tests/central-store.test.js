import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import central from '../desktop/central-store.cjs';
import grid from '../desktop/grid-storage.cjs';
test('central snapshots follow committed files, retain last good data and retry safely',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'dm-central-'));
 const key='dm-total-takeoff-v1',file=path.join(root,key+'.json');
 let db=central.createCentralStore(root);
 t.after(()=>{db.close();fs.rmSync(root,{recursive:true,force:true})});
 const store=db.watch(grid.createGridStorage(root),[key]);
 const value='{"version":1,"records":[]}';
 store.handle({key,op:'set',value});
 assert.equal(db.status().rows[0].revision,1);
 assert.equal(db.status(true).rows[0].revision,1);
 fs.writeFileSync(file,'{');
 assert.deepEqual(db.status(true).failed,[key]);
 assert.equal(fs.readFileSync(file,'utf8'),'{');
 fs.unlinkSync(file);
 assert.deepEqual(db.status(true).failed,[key]);
 assert.equal(db.status().rows[0].revision,1);
 store.handle({key,op:'set',value:'{"version":1,"records":[1]}'});
 db.close();
 db=central.createCentralStore(root);
 db.watch(grid.createGridStorage(root),[key]);
 assert.deepEqual(db.status().failed,[]);
 assert.equal(db.status().rows[0].revision,2);
});

test('validated SQLite reads track external changes and reject damaged snapshots',async t=>{
 const {DatabaseSync}=await import('node:sqlite');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'dm-read-'));
 const db=central.createCentralStore(root),key='dm-total-takeoff-v1';
 t.after(()=>{db.close();fs.rmSync(root,{recursive:true,force:true})});
 const source=grid.createGridStorage(root),other=grid.createGridStorage(root);
 const read=()=>source.handle({op:'get',key});
 const first='{"version":1,"records":[]}',second='{"version":1,"records":[2]}';
 db.watch(source,[key]);
 other.handle({key,op:'set',value:first});
 assert.equal(read(),first);
 assert.equal(read(),first);
 assert.equal(db.status().reads[key],2);
 other.handle({key,op:'set',value:second});
 assert.equal(read(),second);
 const sqlite=new DatabaseSync(path.join(root,'central-v1.sqlite'));
 try{sqlite.prepare('UPDATE snapshots SET payload=? WHERE source=?').run(first,key)}finally{sqlite.close()}
 assert.equal(read(),second);
 assert.equal(db.status().reads[key],3);
 assert.equal(read(),second);
 assert.equal(db.status().reads[key],4);
 fs.writeFileSync(path.join(root,key+'.json'),'{');
 // Preserve the raw grid recovery contract, never substitute an older snapshot.
 assert.equal(read(),'{');
 assert.equal(db.status().reads[key],4);
 assert.deepEqual(db.status().failed,[key]);
});

test('unified archive survives restart, rejects damage, retains original and rotates only automatic copies',async t=>{
 const {archive,activeRoot}=await import('../desktop/central-archive.cjs');
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'dm-archive-'));
 const db=central.createCentralStore(home),key='dm-total-takeoff-v1';
 t.after(()=>{db.close();fs.rmSync(home,{recursive:true,force:true})});
 const store=db.watch(grid.createGridStorage(path.join(home,'total-takeoff-store')),[key]);
 const a=archive(home,db);
 const save=n=>store.handle({op:'set',key,value:JSON.stringify({version:1,records:[n]})});
 save(1);
 assert.equal(JSON.parse(db.snapshot(key).payload).records[0],1);
 const first=a.backup();
 for(let i=2;i<=9;i++){save(i);a.backup('auto')}
 assert.equal(a.list().length,7);
 const bad=a.list().find(x=>x.includes('-auto-'));
 fs.appendFileSync(path.join(home,'central-backups',bad),'damaged');
 assert.throws(()=>a.restore(bad),/DAMAGED/);
 assert.equal(activeRoot(home),home);
 assert.throws(()=>a.restore('../file'));
 a.restore(first);
 const restored=grid.createGridStorage(path.join(activeRoot(home),'total-takeoff-store'));
 assert.equal(JSON.parse(restored.handle({op:'get',key})).records[0],1);
 assert.equal(JSON.parse(store.handle({op:'get',key})).records[0],9);
});
