import test from 'node:test';
import assert from 'node:assert/strict';
import engine from '../shared/exact-geometry.cjs';
import catalog from '../shared/exact-models.cjs';
const {calculate}=engine.createExactEngine();
const q=(method,data,count=1,waste=0,unit)=>calculate({method,data,count,waste,unit});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
test('all 20 model checklists have unique ids and supported geometry',()=>{
 assert.equal(catalog.length,20);assert.equal(new Set(catalog.map(x=>x.id)).size,20);
 for(const m of catalog){assert.ok(engine.createExactEngine().fields[m.geometry]);assert.ok(m.bars.length&&m.materials.length)}
});
test('explicit faces and opening reveals',()=>{
 near(q('face',{length:2,width:1,height:3,longFaces:2,shortFaces:1,deduct:1}).quantity,14);
 near(q('reveal',{length:2,height:1,depth:.3,horizontal:2,vertical:2}).quantity,1.8);
 near(q('area',{length:5,width:4,deduct:2}).quantity,18);
});
test('prism cylinder net profile and real void count',()=>{
 near(q('prism',{length:2,width:3,height:4,deduct:4}).quantity,20);
 near(q('cylinder',{diameter:1,length:4}).quantity,Math.PI);
 near(q('profile',{section:.4,length:5,deduct:.2}).quantity,1.8);
 near(q('voided',{length:5,width:4,height:.3,voidCount:10,voidVolume:.1,deduct:.2}).quantity,4.8);
});
test('two-direction ribs subtract intersection exactly once',()=>{
 const d={length:5,width:4,height:.4,topping:.1,nx:2,wx:.2,ny:3,wy:.2,solidExtra:0,deduct:0};
 near(q('ribbed',d).quantity,3.248);
 near(q('ribbed',{...d,ny:0,wy:0}).quantity,2.6);
 assert.throws(()=>q('ribbed',{...d,nx:30}));
 assert.throws(()=>q('ribbed',{...d,solidExtra:99}));
});
test('BBS explicit cut and centerline bend, quantities and waste',()=>{
 const bar=q('bar',{diameter:16,cut:2,mass:0},10,5);near(bar.totalLength,20);near(bar.quantity,20*Math.PI*.016**2/4*7850);near(bar.withWaste,bar.quantity*1.05);
 const bent=q('bent',{diameter:12,straight:2,radius:50,angle:180,extra:.1,mass:1},2);
 near(bent.cut,2.1+.05*Math.PI);near(bent.quantity,2*bent.cut);
});
test('reject negative, fractional counts, blank inputs and excess deductions',()=>{
 assert.throws(()=>q('manual',{quantity:1},-1,0,'kg'));assert.throws(()=>q('manual',{quantity:1},1.2,0,'kg'));
 assert.throws(()=>q('area',{length:'',width:4,deduct:0}));
 assert.throws(()=>q('area',{length:1,width:1,deduct:2}));
 assert.throws(()=>q('manual',{quantity:2},1,101,'kg'));
 assert.throws(()=>q('face',{length:1,width:2,height:3,longFaces:3,shortFaces:0,deduct:0}));
 near(q('manual',{quantity:2},0,0,'عدد').quantity,0);
});

test('actual bar centerline spacing and repetition, no guessed cover',()=>{
 const r=q('spacedBar',{diameter:16,cut:4,extent:3,spacing:.2,perStation:1,mass:1.58},2);
 assert.equal(r.pieces,32);near(r.totalLength,128);near(r.quantity,128*1.58);
 const x=q('spacedBar',{diameter:12,cut:2,extent:1.01,spacing:.25,perStation:2,mass:1});
 assert.equal(x.pieces,12);near(x.totalLength,24);
 assert.throws(()=>q('spacedBar',{diameter:12,cut:2,extent:1,spacing:0,perStation:1,mass:1}));
});
test('explicit line and grid counts for spacers, studs and other pieces',()=>{
 assert.equal(q('gridCount',{extentX:4,spacingX:1,extentY:3,spacingY:1,perStation:1},2).pieces,40);
 assert.equal(q('lineCount',{extent:0,spacing:.25,perStation:2},3).pieces,6);
});
