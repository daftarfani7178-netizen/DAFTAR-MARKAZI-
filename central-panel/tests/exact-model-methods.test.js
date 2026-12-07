import test from 'node:test';
import assert from 'node:assert/strict';
import geometry from '../shared/exact-geometry.cjs';
import catalog from '../shared/exact-models.cjs';
import project from '../shared/exact-project.cjs';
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
test('catalog labels are distinct within each model after Persian normalization',()=>{
 const norm=s=>s.normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d\s\p{P}]+/gu,'').toLowerCase();
 for(const m of catalog)assert.equal(new Set(m.items.map(i=>norm(i.label))).size,m.items.length,m.id);
 assert.equal(catalog.reduce((sum,m)=>sum+m.items.length,0),401);
});
test('same member cannot be counted twice through known alternative takeoff methods',()=>{
 const tools=project.createProjectTools(e,catalog);
 const row={model:'hollowCore',label:'پانل پیش‌ساخته',member:'A',mark:'P1',reference:'D1',source:'factory',unit:'عدد'};
 const alternative={...row,label:'تعداد پانل با عرض مفید'};
 assert.equal(tools.conflictingRow([row],alternative),0);
 assert.equal(tools.conflictingRow([row],alternative,0),-1);
 assert.equal(tools.conflictingRow([row],{...alternative,member:'B'}),-1);
 assert.equal(tools.conflictingRow([row],{...row,label:'بتن کارخانه‌ای پانل',unit:'m³'}),-1);
});
