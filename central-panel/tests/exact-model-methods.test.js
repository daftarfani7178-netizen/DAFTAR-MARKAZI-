import test from 'node:test';
import assert from 'node:assert/strict';
import geometry from '../shared/exact-geometry.cjs';
import catalog from '../shared/exact-models.cjs';
const e=geometry.createExactEngine(),q=(method,data,count=1)=>e.calculate({method,data,count,waste:0});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
test('all 20 model catalogs have item-level suggested methods and units without quantities',()=>{
 assert.equal(catalog.length,20);
 for(const m of catalog){assert.equal(m.items.length,m.bars.length+m.materials.length);for(const i of m.items){assert.ok(e.fields[i.method]);assert.ok(['site','factory'].includes(i.source));assert.ok(i.method!=='manual'||['m','m²','m³','kg','عدد'].includes(i.unit));assert.equal(Object.hasOwn(i,'quantity'),false)}}
});
test('spiral centerline actual turns and pitch; product mass',()=>{
 const r=q('spiral',{diameter:10,axisDiameter:.6,turns:12.5,pitch:.15,extra:.2,mass:.617},2);
 near(r.cut,12.5*Math.hypot(Math.PI*.6,.15)+.2);near(r.quantity,2*r.cut*.617);assert.equal(r.pieces,2);
 near(q('lengthMass',{length:6,mass:2.5},3).quantity,45);
 near(q('areaMass',{area:12,mass:7.2}).quantity,86.4);
});
test('effective sheet width, net length, sloping and perimeter surface',()=>{
 assert.equal(q('sheetCount',{width:4,firstWidth:1,nextWidth:.75}).pieces,5);
 assert.equal(q('sheetCount',{width:.5,firstWidth:1,nextWidth:.75},2).pieces,2);
 near(q('netLength',{length:10,deduct:2}).quantity,8);
 near(q('slopedArea',{run:4,rise:3,width:2,deduct:1}).quantity,9);
 near(q('perimeterArea',{perimeter:14,height:.5,deduct:1}).quantity,6);
 assert.throws(()=>q('sheetCount',{width:4,firstWidth:1,nextWidth:0}));
 assert.throws(()=>q('spiral',{diameter:10,axisDiameter:.6,turns:0,pitch:.15,extra:0,mass:0}));
});
