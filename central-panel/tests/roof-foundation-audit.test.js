import test from 'node:test';
import assert from 'node:assert/strict';
import geometry from '../shared/exact-geometry.cjs';
import quick from '../desktop/rebar-quick-audit.cjs';
const e=geometry.createExactEngine(),q=(method,data,count=1)=>e.calculate({method,data,count,waste:0});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
test('unequal rib depths subtract only shared minimum depth',()=>{
 const r=q('ribbedUnequal',{length:10,width:8,topping:.4,nx:2,wx:.5,dx:.2,ny:2,wy:.6,dy:.4,deduct:0});
 near(r.quantity,32+2+3.84-.24);
 assert.throws(()=>q('ribbedUnequal',{length:10,width:8,topping:.4,nx:20,wx:.5,dx:.2,ny:0,wy:0,dy:0,deduct:0}));
});
test('rectangular mesh uses separate cut lengths and directional centerline counts',()=>{
 const r=q('meshRect',{diameter:12,extentX:4,extentY:3,spacingX:.2,spacingY:.25,cutX:4.2,cutY:3.2,mass:.888},2);
 assert.equal(r.pieces,68);near(r.totalLength,2*(13*4.2+21*3.2));near(r.quantity,r.totalLength*.888);
});
test('quick auxiliary length units and rectangular waffle density',()=>{
 const row={key:'joist',unit:'عدد',qty:2};assert.equal(quick.quickAux('joistPre',{},[row])[0].unit,'m');assert.equal(row.unit,'عدد');
 assert.equal(quick.quickAux('hollowCore',{},[{key:'concrete',name:'حجم بتن'}])[0].name,'حجم تقریبی بتن کارخانه‌ای پانل');
 near(quick.waffleDensity({waffleW:50,waffleL:80,ribW:10,ribSpacing:60}),100/60+100/90);
 assert.equal(quick.waffleDensity({waffleW:50,waffleL:80,ribW:10,ribSpacing:65}),null);
});
