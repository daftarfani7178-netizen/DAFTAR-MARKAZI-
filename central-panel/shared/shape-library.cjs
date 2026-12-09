'use strict';
const {createGrid}=require('./grid-core.cjs');
function createShapeLibrary(g){
 const validName=v=>typeof v==='string'&&v.trim()&&v.length<=120&&!/[\x00-\x1f]/.test(v);
 const near=(a,b)=>Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(a),Math.abs(b));
 function sameShape(a,b){
  if(a.name.toLowerCase()!==b.name.toLowerCase()||!near(a.geometry.aspect,b.geometry.aspect))return false;
  const left=a.geometry.paths,right=b.geometry.paths;
  return left.length===right.length&&left.every((line,i)=>line.length===right[i].length&&
   line.every(([x,y],j)=>near(x,right[i][j][0])&&near(y,right[i][j][1])));
 }
 function validate(raw){if(!Array.isArray(raw)||raw.length>512)throw Error('حداکثر ۵۱۲ شکل خم');const ids=new Set();let points=0;
  return raw.map(v=>{if(!v||!validName(v.name)||typeof v.id!=='string'||!/^[a-f0-9]{8,64}$/i.test(v.id)||ids.has(v.id))throw Error('شناسه یا نام شکل نامعتبر');ids.add(v.id);const geometry=g.figureGeometry(v.geometry);points+=geometry.paths.reduce((n,p)=>n+p.length,0);if(points>100000)throw Error('حجم کل هندسه شکل‌ها بیش از حد است');return {id:v.id,name:v.name.trim(),geometry}});
 }
 function normalize(raw){if(!Array.isArray(raw)||raw.length>512)throw Error('Invalid CAD shapes');return raw.map(shape=>{
  if(!shape||!validName(shape.name)||!Array.isArray(shape.paths)||!shape.paths.length||shape.paths.length>128||!/^[a-f0-9]{1,32}$/i.test(shape.handle||''))throw Error('Invalid CAD shape');
  const pts=shape.paths.flat();if(pts.length>4096||pts.some(p=>!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)))throw Error('Invalid CAD paths');
  const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),zs=pts.map(p=>p[2]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),extent=Math.max(maxX-minX,maxY-minY);
  if(extent<=0||Math.max(...zs)-Math.min(...zs)>Math.max(1e-8,extent*1e-7))throw Error('Nonplanar CAD shape');
  const width=Math.max(extent*.03,maxX-minX),height=Math.max(extent*.03,maxY-minY),cx=(minX+maxX)/2,cy=(minY+maxY)/2;
  const geo=g.figureGeometry({aspect:width/height,paths:shape.paths.map(path=>path.map(p=>[Math.max(0,Math.min(1,.5+(p[0]-cx)/width)),Math.max(0,Math.min(1,.5-(p[1]-cy)/height))]))});
  return {name:shape.name,geometry:geo,handle:shape.handle.toUpperCase()};
 })}
 return {validate,normalize,sameShape};
}
const normalizeCadShapes=raw=>createShapeLibrary(createGrid()).normalize(raw);
module.exports={createShapeLibrary,normalizeCadShapes};
