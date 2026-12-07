import test from 'node:test';
import assert from 'node:assert/strict';
import polygons from '../shared/planar-net.cjs';
const {planarNet}=polygons;
const rect=(handle,x,y,w,h,elevation=0)=>({handle,elevation,points:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
test('overlap union and explicit opening subtraction',()=>{
 near(planarNet([rect('A',0,0,4,4),rect('B',2,0,4,4)]).netArea,24);
 const r=planarNet([rect('A',0,0,5,4),rect('B',1,1,2,1)],['B']);near(r.netArea,18);near(r.openingArea,2);
 near(planarNet([rect('A',0,0,5,4),rect('B',1,1,2,2),rect('C',2,1,2,2)],['B','C']).netArea,14);
});
test('disjoint, touching, contained and slanted boundaries',()=>{
 near(planarNet([rect('A',0,0,2,2),rect('B',3,0,2,2)]).netArea,8);
 near(planarNet([rect('A',0,0,2,2),rect('B',2,0,2,2)]).netArea,8);
 near(planarNet([rect('A',0,0,4,4),rect('B',1,1,2,2)]).netArea,16);
 const a={handle:'A',elevation:0,points:[[0,0],[4,0],[0,4]]},b={handle:'B',elevation:0,points:[[0,0],[4,0],[4,4]]};near(planarNet([a,b]).netArea,12);
});
test('reject noncoplanar, invalid opening, self-intersection and repeated vertices',()=>{
 assert.throws(()=>planarNet([rect('A',0,0,5,4),rect('B',4,3,2,2)],['B']));
 assert.throws(()=>planarNet([rect('A',0,0,5,4),rect('B',1,1,2,1,1)]));
 assert.throws(()=>planarNet([rect('A',0,0,5,4)],['A']));
 assert.throws(()=>planarNet([rect('A',0,0,5,4)],['B']));
 assert.throws(()=>planarNet([{handle:'A',elevation:0,points:[[0,0],[3,3],[0,3],[3,0]]}]));
 assert.throws(()=>planarNet([{handle:'A',elevation:0,points:[[0,0],[1,0],[1,0],[0,1]]}]));
});
