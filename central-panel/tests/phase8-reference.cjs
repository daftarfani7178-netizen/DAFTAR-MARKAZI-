'use strict';
const assert=require('node:assert/strict');
const engine=require('../shared/exact-geometry.cjs').createExactEngine();
// Independent net quantities for one item. Lengths SI except bar diameter and bend radii.
const data={
 length:5,width:4,height:2,deduct:.5,longFaces:2,shortFaces:1,horizontal:1,vertical:2,depth:.25,
 diameter:2,voidCount:3,voidVolume:.25,topping:.2,nx:2,wx:.5,ny:2,wy:.25,solidExtra:.1,dx:.4,dy:.2,
 extentX:1.1,extentY:.9,spacingX:.5,spacingY:.3,cutX:2,cutY:3,mass:1.5,section:2,
 top:2,bottom:5,startWidth:1,startHeight:2,endWidth:3,endHeight:4,run:3,rise:4,perimeter:18,area:32,
 firstWidth:1.4,nextWidth:1.2,axisDiameter:3/Math.PI,turns:2,pitch:4,extra:.25,quantity:23,
 cut:4,extent:.81,spacing:.2,perStation:2,straight:2,radius:200,angle:180,bends:'200:90;100:180'
};
const expected={
 area:19.5,face:27.5,reveal:2.25,prism:39.5,cylinder:5*Math.PI,voided:38.75,
 ribbed:4+6.5*1.8-.4,ribbedUnequal:4+2+.4-.1-.5,meshRect:30,
 profile:9.5,trapezoid:34.5,tapered:5*(2+3+4/3)-.5,netLength:4.5,slopedArea:19.5,
 perimeterArea:35.5,lengthMass:7.5,areaMass:48,sheetCount:4,spiral:15.375,manual:23,
 spacedBar:72,lineCount:12,gridCount:32,bar:6,bent:3.375+.3*Math.PI,bentMulti:3.375+.3*Math.PI
};
assert.deepEqual(Object.keys(engine.fields).sort(),Object.keys(expected).sort());
for(const [method,value] of Object.entries(expected)){
 const r=engine.calculate({method,data,count:1,waste:0,unit:'m'});
 assert(Math.abs(r.quantity-value)<1e-9,method+' '+r.quantity+' vs '+value);
}
console.log('26 independent quantity references OK');
