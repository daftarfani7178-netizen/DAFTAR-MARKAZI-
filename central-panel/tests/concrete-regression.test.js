import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import registry from '../shared/pilot-registry.json' with {type:'json'};
import concretePilot from '../desktop/concrete-pilot.cjs';
// Baseline arithmetic tests: no Electron, no AutoCAD, no DOM. These do not certify engineering correctness for arbitrary inputs.
const repo=fileURLToPath(new URL('../../',import.meta.url));
const source=readFileSync(resolve(repo,dirname(registry.find(m=>m.id==='concrete').path),'app.js'),'utf8');
const clean=source.replace(/\binit\(\);\s*$/,'');
assert.notEqual(clean,source);
const legacy=new Function('localStorage','window',clean+'\nreturn {calcFw,calcSf,calcVol,calcPost,parseCad,VOL_TYPES,num}')({getItem:()=>null},{});

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8, actual+' != '+expected);
const p={waste:10,weight:2,price:3};
test('concrete pilot treats a negative quantity as zero without changing saved rows',()=>{
 const renderer={...legacy};
 concretePilot.limitConcreteCounts(renderer, legacy.num);
 for(const [calc,key,type] of [['calcFw','area','wall'],['calcSf','area','wall'],['calcVol','vol','foot'],['calcPost','q','paint']]){
  const item={type,a:2,b:3,c:4,count:-1};
  assert.ok(legacy[calc](item,p)[key] < 0);
  assert.equal(renderer[calc](item,p)[key],0);
  assert.equal(item.count,-1);
  assert.equal(renderer[calc]({...item,count:'-1,200'},p)[key],0);
  const valid={...item,count:2};
  assert.deepEqual(renderer[calc](valid,p),legacy[calc](valid,p));
 }
});
test('formwork reference dimensions, openings and waste',()=>{
 const cases=[['wall',5,3,0,2,2,26],['col',2,1,3,1,0,18],['beam',5,0.3,0.5,1,0,6.5],['slab',5,4,0.2,1,0,23.6],['found',2,3,0.5,1,0,5],['corner',2,3,0,2,0,12],['stair',3,2,0,1,0,6],['opening',2,3,2,1,0,12],['other',0,0,0,1,0,7]];
 for(const [type,a,b,c,faces,op,expected] of cases){
  const r=legacy.calcFw({type,a,b,c,faces,op,count:2,manual:7},p);
  near(r.unit,expected);near(r.area,expected*2);near(r.areaW,expected*2.2);near(r.weight,expected*4.4);near(r.cost,expected*6.6);
 }
});
test('visible-surface legacy modes, reference quantities and openings',()=>{
 for(const [mode,coef,expected] of [['one',1,5],['two',1,10],['three',1,15],['four',1,20],['perim',1,16],['coef',1.5,7.5]]){
  const r=legacy.calcSf({mode,a:2,b:1,c:3,op:1,coef,count:2},p);
  near(r.unit,expected);near(r.area,expected*2);near(r.areaW,expected*2.2);
 }
});
test('all 18 concrete volume legacy models and waste',()=>{
 const flat=['foot','strip','raft','lean','col','retain','beam','drop','slab','composite','stair','ramp'];
 const cases=[...flat.map(type=>[type,{a:5,b:4,c:0.3},6]),['pile',{a:1,c:4},Math.PI],['shear',{a:5,b:0.3,c:3,op:2},3.9],['joist',{a:5,b:4,c:0.3,x:{t:0.05,bw:0.12,s:0.55}},2.2],['bubble',{a:5,b:4,c:0.3,x:{k:0.35}},3.9],['hollow',{a:5,b:4,c:0.3,x:{k:0.3}},4.2],['other',{manual:7},7]];
 assert.equal(cases.length,Object.keys(legacy.VOL_TYPES).length);
 for(const [type,data,expected] of cases){const r=legacy.calcVol({type,...data,count:2},p);near(r.unit,expected);near(r.vol,expected*2);near(r.volW,expected*2.2);}
});
test('post-structure sample: paint, flooring-like ceiling, insulation',()=>{
 for(const [type,data,expected] of [['paint',{a:5,c:3,op:2,faces:2},26],['knauf',{a:5,b:4},20],['waterpf',{a:5,b:4},20]]){
  const r=legacy.calcPost({type,...data,count:2},p);near(r.unit,expected);near(r.q,expected*2);near(r.qW,expected*2.2);
 }
});
test('CAD export fixture: area is parsed, summary is excluded, section recognized',()=>{
 const rows=legacy.parseCad('TYPE|LAYER|LENGTH|AREA|NAME|ATTR\nLWPOLYLINE|A|14|12||\nCIRCLE|B|6.2832|3.1416||\nINSERT|C|0|0|300x500|\n#SUMMARY\nLAYER|COUNT|TOTAL_LENGTH\nA|1|14');
 assert.equal(rows.length,3);near(rows[0].len,14);near(rows[0].area,12);near(rows[1].area,3.1416);assert.deepEqual(rows[2].sec,{a:0.3,b:0.5});
 assert.deepEqual(legacy.parseCad(''),[]);
});
