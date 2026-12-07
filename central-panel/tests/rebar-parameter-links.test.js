import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import links from '../desktop/rebar-parameter-links.cjs';
import registry from '../shared/pilot-registry.json' with {type:'json'};
const repo=fileURLToPath(new URL('../../',import.meta.url));
const archive=readFileSync(resolve(repo,registry.find(m=>m.id==='rebar').archive));
const header=JSON.parse(archive.subarray(16,16+archive.readUInt32LE(12)).toString('utf8'));
const file=header.files.renderer.files['app.js'];
const start=8+archive.readUInt32LE(4)+Number(file.offset);
const source=archive.subarray(start,start+file.size).toString('utf8');
const stripped=source.replace(/\binit\(\);\s*$/,'');
assert.notEqual(stripped,source);
const legacy=new Function('document',stripped+'\nreturn {TYPES,state,defaultsFor,compute,syncAutoCounts}')({querySelector:()=>null});
const setup=id=>{const t=legacy.TYPES.find(t=>t.id===id);const d=legacy.defaultsFor(t);Object.assign(legacy.state,{typeId:id,params:d.params,items:d.items,spacers:d.spacers,waste:0,lapCm:{},unitArea:1,totalArea:100});legacy.syncAutoCounts()};
const cases=[["foundIsolated","dowelL",160,"len",2],["foundCombined","dowelL",160,"len",2],["foundRaft","dowelL",160,"len",2],["foundStrip","stir",10,"stir",2],["foundTie","stir",10,"stir",2],["waffle","stir",10,"stir",2],["waffleOne","stir",10,"stir",2]];
test('actual ASAR legacy computation: seven linked fields, unrelated rows unchanged',()=>{
 for(const [id,key,value,field,ratio] of cases){
  setup(id);const old=legacy.compute();legacy.state.params[key]=value;const stale=legacy.compute();
  const changes=links.syncGeometryItemFields(id,legacy.state.items,key,value);
  assert.equal(changes.length,1);assert.equal(changes[0].field,field);
  const fixed=legacy.compute(),rowId=changes[0].id;
  const x=old.rows.find(r=>r.id===rowId),y=stale.rows.find(r=>r.id===rowId),z=fixed.rows.find(r=>r.id===rowId);
  assert.ok(Math.abs(x.total-y.total)<1e-8);assert.ok(Math.abs(z.total/x.total-ratio)<1e-8);
  for(const r of old.rows.filter(r=>r.id!==rowId))assert.ok(Math.abs(r.total-fixed.rows.find(q=>q.id===r.id).total)<1e-8);
 }
});
test('all 20 models: unrelated field edit does not alter existing outputs',()=>{
 assert.equal(legacy.TYPES.length,20);
 for(const t of legacy.TYPES){setup(t.id);const old=JSON.stringify(legacy.compute());assert.deepEqual(links.syncGeometryItemFields(t.id,legacy.state.items,'unrelated',123),[]);assert.equal(JSON.stringify(legacy.compute()),old)}
});
test('custom rows and invalid input are untouched',()=>{
 const rows=[{id:1,name:'خاموت سفارشی',method:'rib',stir:17}];
 assert.deepEqual(links.syncGeometryItemFields('foundStrip',rows,'stir',10),[]);
 assert.deepEqual(links.syncGeometryItemFields('foundStrip',rows,'stir',-1),[]);
 assert.equal(rows[0].stir,17);
});
