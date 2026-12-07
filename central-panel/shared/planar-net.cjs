'use strict';
// Exact-in-model planar linear polygon union and subtraction by vertical decomposition.
// No approximation of bulges, ellipses, splines, or nonplanar boundaries.
function planarNet(polygons,openingHandles=[]){
 if(!Array.isArray(polygons)||!polygons.length||polygons.length>64||!Array.isArray(openingHandles))throw Error('Invalid polygon selection');
 const handles=new Set(),holes=new Set(openingHandles.map(h=>String(h).toUpperCase()));
 if(holes.size!==openingHandles.length)throw Error('Duplicate opening handle');
 const origin=polygons[0]?.points?.[0];if(!Array.isArray(origin)||origin.length!==2||!origin.every(Number.isFinite))throw Error('Invalid origin');
 let scale=0,z=null,totalVertices=0;
 const P=polygons.map(p=>{
  const handle=String(p.handle).toUpperCase();if(!/^[A-F0-9]{1,32}$/.test(handle)||handles.has(handle))throw Error('Invalid polygon handle');handles.add(handle);
  if(!Number.isFinite(p.elevation)||!Array.isArray(p.points)||p.points.length<3||p.points.length>256)throw Error('Invalid polygon');
  if(z===null)z=p.elevation;else if(Math.abs(z-p.elevation)>1e-8)throw Error('Noncoplanar polygons');
  totalVertices+=p.points.length;if(totalVertices>512)throw Error('Polygon complexity limit');
  const pts=p.points.map(v=>{if(!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite))throw Error('Invalid vertex');const x=v[0]-origin[0],y=v[1]-origin[1];scale=Math.max(scale,Math.abs(x),Math.abs(y));return [x,y]});
  return {handle,pts,hole:holes.has(handle)};
 });
 if([...holes].some(h=>!handles.has(h))||P.every(p=>p.hole)||!Number.isFinite(scale)||scale<=0)throw Error('Invalid opening selection');
 // Normalize to the selected extent for stable orientation tests.
 for(const p of P)p.pts=p.pts.map(([x,y])=>[x/scale,y/scale]);
 const eps=1e-11, cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const near=(a,b)=>Math.abs(a-b)<=eps;
 const on=(a,b,c)=>Math.abs(cross(a,b,c))<=eps&&c[0]>=Math.min(a[0],b[0])-eps&&c[0]<=Math.max(a[0],b[0])+eps&&c[1]>=Math.min(a[1],b[1])-eps&&c[1]<=Math.max(a[1],b[1])+eps;
 function intersects(a,b,c,d){const u=cross(a,b,c),v=cross(a,b,d),w=cross(c,d,a),q=cross(c,d,b);return ((u>eps&&v< -eps||u< -eps&&v>eps)&&(w>eps&&q< -eps||w< -eps&&q>eps))||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)}
 const E=[],xs=[];
 for(const p of P){
  const pts=p.pts,n=pts.length;let area=0;
  for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n],c=pts[(i+2)%n];if(Math.hypot(a[0]-b[0],a[1]-b[1])<=eps)throw Error('Repeated vertex');
   if(Math.abs(cross(a,b,c))<=eps&&(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])<0)throw Error('Backtracking edge');
   area+=a[0]*b[1]-a[1]*b[0];xs.push(a[0]);E.push({a,b,p,i});
  }
  if(Math.abs(area)<=eps)throw Error('Degenerate polygon');
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){if(j===i+1||(i===0&&j===n-1))continue;if(intersects(pts[i],pts[(i+1)%n],pts[j],pts[(j+1)%n]))throw Error('Self-intersecting polygon')}
 }
 // All vertices and cross-polygon edge crossings partition the x-axis into
 // intervals with fixed ordering of linear edges. Midpoint integration is exact.
 for(let i=0;i<E.length;i++)for(let j=i+1;j<E.length;j++){
  const {a,b,p}=E[i],{a:c,b:d,p:q}=E[j];if(p===q)continue;
  const ux=b[0]-a[0],uy=b[1]-a[1],vx=d[0]-c[0],vy=d[1]-c[1],det=ux*vy-uy*vx;
  if(Math.abs(det)<=eps)continue;
  const dx=c[0]-a[0],dy=c[1]-a[1],t=(dx*vy-dy*vx)/det,s=(dx*uy-dy*ux)/det;
  if(t>0&&t<1&&s>0&&s<1)xs.push(a[0]+t*ux);
 }
 xs.sort((a,b)=>a-b);const cuts=xs.filter((x,i)=>i===0||!near(x,xs[i-1]));if(cuts.length>10000)throw Error('Intersection complexity limit');
 let net=0,outer=0,opening=0,inside=0;
 for(let k=1;k<cuts.length;k++){
  const dx=cuts[k]-cuts[k-1];if(dx<=eps)continue;const x=(cuts[k]+cuts[k-1])/2,events=[];
  for(const p of P){const y=[];for(let i=0;i<p.pts.length;i++){const a=p.pts[i],b=p.pts[(i+1)%p.pts.length];if(x>Math.min(a[0],b[0])&&x<Math.max(a[0],b[0]))y.push(a[1]+(x-a[0])/(b[0]-a[0])*(b[1]-a[1]))}
   y.sort((a,b)=>a-b);if(y.length%2)throw Error('Invalid cross section');for(let i=0;i<y.length;i+=2){events.push([y[i],p.hole?0:1,p.hole?1:0],[y[i+1],p.hole?0:-1,p.hole?-1:0])}
  }
  events.sort((a,b)=>a[0]-b[0]);let o=0,h=0,last=events[0]?.[0]??0;
  for(const [y,do_,dh] of events){const v=(y-last)*dx;if(o>0)outer+=v;if(h>0)opening+=v;if(o>0&&h>0)inside+=v;if(o>0&&h===0)net+=v;o+=do_;h+=dh;last=y}
 }
 if(opening-inside>1e-9*Math.max(1,outer,opening))throw Error('Opening outside outer surface');
 const factor=scale*scale;const result={netArea:net*factor,outerArea:outer*factor,openingArea:inside*factor};if(!Object.values(result).every(Number.isFinite))throw Error('Invalid area');return result;
}
module.exports={planarNet};
