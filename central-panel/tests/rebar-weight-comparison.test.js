import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import quick from '../desktop/rebar-quick-audit.cjs';
import registry from '../shared/pilot-registry.json' with {type:'json'};
const repo=fileURLToPath(new URL('../../',import.meta.url));
const archive=readFileSync(resolve(repo,registry.find(m=>m.id==='rebar').archive));
const header=JSON.parse(archive.subarray(16,16+archive.readUInt32LE(12)).toString('utf8'));
const file=header.files.renderer.files['app.js'];
const start=8+archive.readUInt32LE(4)+Number(file.offset);
const source=archive.subarray(start,start+file.size).toString('utf8');
const stripped=source.replace(/\binit\(\);\s*$/,'');
assert.notEqual(stripped,source);
const legacy=new Function('document',stripped+'\nreturn {TYPES,state,defaultsFor,compute,syncAutoCounts,AUTOS}')({querySelector:()=>null});

const original=legacy.AUTOS.twoPerRib2;
const apply=()=>{legacy.AUTOS.twoPerRib2=(p,A)=>{const d=quick.waffleDensity(p);return d===null?original(p,A):A*2*d}};
const close=(a,b)=>assert.ok(Number.isFinite(b)&&Math.abs(a-b)<1e-7,a+' != '+b);
test('all 20 legacy models retain row weights across five controlled area/waste cases',()=>{
 try{for(const t of legacy.TYPES)for(const [A,area,waste,mode] of [[1,100,0,'area'],[10,1500,5,'area'],[25,2400,10,'lw'],[5,0,0,'area'],[1,20000,7,'area']]){
 const d=legacy.defaultsFor(t);Object.assign(legacy.state,{typeId:t.id,params:d.params,items:d.items,spacers:d.spacers,unitArea:A,totalArea:area,areaMode:mode,length:mode==='lw'?60:0,width:mode==='lw'?40:0,waste,lapCm:{12:60,16:80}});
 legacy.AUTOS.twoPerRib2=original;legacy.syncAutoCounts();const x=legacy.compute();apply();legacy.syncAutoCounts();const y=legacy.compute();close(x.totals.total,y.totals.total);for(let i=0;i<x.rows.length;i++)close(x.rows[i].total,y.rows[i].total);
 }}finally{legacy.AUTOS.twoPerRib2=original}
});
test('rectangular waffle changes only automatic bottom bar row as intended',()=>{
 const d=legacy.defaultsFor(legacy.TYPES.find(t=>t.id==='waffle'));Object.assign(legacy.state,{typeId:'waffle',params:{...d.params,waffleL:80},items:d.items,spacers:d.spacers,unitArea:10,totalArea:1500,areaMode:'area',waste:0,lapCm:{}});
 try{legacy.AUTOS.twoPerRib2=original;legacy.syncAutoCounts();const x=legacy.compute();apply();legacy.syncAutoCounts();const y=legacy.compute();close(x.totals.total,17690.62126642772);close(y.totals.total,16716.547192353646);for(let i=1;i<x.rows.length;i++)close(x.rows[i].total,y.rows[i].total)}finally{legacy.AUTOS.twoPerRib2=original}
});
