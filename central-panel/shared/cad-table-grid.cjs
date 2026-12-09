'use strict';
const {createGrid}=require('./grid-core.cjs');
function readCadTable(raw){
 const g=createGrid();
 const cadText=v=>v.replace(/\\(\\|P|~)/g,(_m,c)=>c==='P'?'\n':c==='~'?' ':c);
 if(raw.native){const s=g.validateSheet({...g.sheet(),cells:g.matrix(raw.native.cells),merges:raw.native.merges||[]});return {cells:s.cells,merges:s.merges,kind:'TABLE'}}
 const lines=raw.lines,texts=raw.texts,figures=raw.figures??[];if(!Array.isArray(lines)||lines.length<4||lines.length>4000||!Array.isArray(texts)||texts.length>2000||!Array.isArray(figures)||figures.length>2000)throw Error('CAD_GRID_LIMIT');
 const point=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
 if(lines.some(l=>!point(l.a)||!point(l.b))||texts.some(t=>!point(t.p)||typeof t.text!=='string'||t.text.length>4000||!Number.isFinite(t.rotation)))throw Error('CAD_INVALID_GEOMETRY');
 if(figures.some(f=>!point(f.p)||typeof f.name!=='string'||!f.name.trim()||f.name.length>256||/[\x00-\x1f]/.test(f.name)||typeof f.handle!=='string'||!/^[a-f0-9]{1,32}$/i.test(f.handle)))throw Error('CAD_INVALID_FIGURE');
 if(new Set(figures.map(figure=>figure.handle.toUpperCase())).size!==figures.length)throw Error('CAD_INVALID_FIGURE');
 const origin=lines[0].a,extent=Math.max(...lines.flatMap(l=>[Math.hypot(l.a[0]-origin[0],l.a[1]-origin[1]),Math.hypot(l.b[0]-origin[0],l.b[1]-origin[1])]));
 if(!Number.isFinite(extent)||extent<=0)throw Error('CAD_INVALID_GEOMETRY');const tol=Math.max(1e-8,extent*1e-7);
 if([...lines.flatMap(l=>[l.a,l.b]),...texts.map(t=>t.p),...figures.map(f=>f.p)].some(p=>Math.abs(p[2]-origin[2])>tol))throw Error('CAD_NONPLANAR');
 const length=l=>Math.hypot(l.b[0]-l.a[0],l.b[1]-l.a[1]);const first=lines.reduce((a,b)=>length(a)>=length(b)?a:b);if(length(first)<=tol)throw Error('CAD_INVALID_GEOMETRY');
 const angle=Math.atan2(first.b[1]-first.a[1],first.b[0]-first.a[0]),delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
 const candidates=Array.from({length:4},(_,i)=>angle+i*Math.PI/2),scores=candidates.map(a=>texts.reduce((s,t)=>s+(Math.abs(delta(t.rotation,a))<.04?1:0),0));
 let axis=candidates[scores.indexOf(Math.max(...scores))];if(!Math.max(...scores)){axis=angle;while(axis>Math.PI/2)axis-=Math.PI;while(axis<=-Math.PI/2)axis+=Math.PI;}
 const project=p=>{const x=p[0]-origin[0],y=p[1]-origin[1];return [x*Math.cos(axis)+y*Math.sin(axis),x*Math.sin(axis)-y*Math.cos(axis)]};
 const hs=[],vs=[],interior=[];for(const l of lines){const a=project(l.a),b=project(l.b),dx=Math.abs(a[0]-b[0]),dy=Math.abs(a[1]-b[1]);if(dx<=tol&&dy<=tol)continue;if(dy<=tol)hs.push({at:(a[1]+b[1])/2,lo:Math.min(a[0],b[0]),hi:Math.max(a[0],b[0])});else if(dx<=tol)vs.push({at:(a[0]+b[0])/2,lo:Math.min(a[1],b[1]),hi:Math.max(a[1],b[1])});else interior.push({a,b,handle:l.handle})}
 const unique=a=>a.sort((a,b)=>a-b).filter((x,i,arr)=>i===0||Math.abs(x-arr[i-1])>tol);
 const X=unique(vs.map(l=>l.at)),Y=unique(hs.map(l=>l.at)),W=X.length-1,H=Y.length-1;if(W<1||H<1||W>g.C||H>g.R)throw Error('CAD_GRID_LIMIT');
 const edge=(ls,at,lo,hi)=>{const spans=ls.filter(l=>Math.abs(l.at-at)<=tol&&l.hi>lo+tol&&l.lo<hi-tol).map(l=>[Math.max(lo,l.lo),Math.min(hi,l.hi)]).sort((a,b)=>a[0]-b[0]);if(!spans.length)return false;let end=lo;for(const [a,b] of spans){if(a>end+tol)throw Error('CAD_PARTIAL_BORDER');end=Math.max(end,b)}if(end<hi-tol)throw Error('CAD_PARTIAL_BORDER');return true};
 // Individual fragments can join between intersections. The per-cell edge check
 // validates their combined coverage and rejects gaps.
 if(hs.some(l=>l.lo<X[0]-tol||l.hi>X[W]+tol)||vs.some(l=>l.lo<Y[0]-tol||l.hi>Y[H]+tol))throw Error('CAD_PARTIAL_BORDER');
 const parent=Array.from({length:W*H},(_,i)=>i);function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i}const join=(a,b)=>parent[root(b)]=root(a);
 const vertical=Array.from({length:H},(_,r)=>X.map(x=>edge(vs,x,Y[r],Y[r+1]))),horizontal=Y.map(y=>Array.from({length:W},(_,c)=>edge(hs,y,X[c],X[c+1])));
 for(let r=0;r<H;r++)for(let c=0;c<W;c++){if((r===0&&!horizontal[r][c])||(r===H-1&&!horizontal[r+1][c])||(c===0&&!vertical[r][c])||(c===W-1&&!vertical[r][c+1]))throw Error('CAD_OPEN_BORDER');const id=r*W+c;if(c+1<W&&!vertical[r][c+1])join(id,id+1);if(r+1<H&&!horizontal[r+1][c])join(id,id+W)}
 const groups=new Map();for(let r=0;r<H;r++)for(let c=0;c<W;c++){const k=root(r*W+c);if(!groups.has(k))groups.set(k,[]);groups.get(k).push([r,c])}
 const merges=[],cells=g.empty(H,W),owners=new Map();for(const [k,pts] of groups){const rs=pts.map(p=>p[0]),cs=pts.map(p=>p[1]),r=Math.min(...rs),c=Math.min(...cs),r1=Math.max(...rs),c1=Math.max(...cs);if(pts.length!==(r1-r+1)*(c1-c+1))throw Error('CAD_NONRECTANGULAR_MERGE');for(let y=r;y<=r1;y++)for(let x=c;x<=c1;x++)if((x<c1&&vertical[y][x+1])||(y<r1&&horizontal[y+1][x]))throw Error('CAD_AMBIGUOUS_MERGE');owners.set(k,[r,c]);if(pts.length>1)merges.push([r,c,r1,c1])}
 function locate(a,v){if(v<=a[0]+tol||v>=a[a.length-1]-tol)throw Error('CAD_TEXT_OUTSIDE');return a.slice(0,-1).map((x,i)=>i).filter(i=>v>=a[i]-tol&&v<=a[i+1]+tol)}
 function owner(x,y){const rs=locate(Y,y),cs=locate(X,x),ids=new Set(rs.flatMap(r=>cs.map(c=>root(r*W+c))));if(ids.size!==1)throw Error('CAD_TEXT_ON_BORDER');return [...ids][0]}
 const content=new Map();for(const t of texts){const [x,y]=project(t.p),k=owner(x,y);if(!content.has(k))content.set(k,[]);const parts=content.get(k);if(parts.some(p=>Math.hypot(x-p.x,y-p.y)<=tol))throw Error('CAD_OVERLAPPING_TEXT');parts.push({x,y,text:t.multiline===true?cadText(t.text):t.text})}
 for(const [k,parts] of content){const [r,c]=owners.get(k);parts.sort((a,b)=>a.y-b.y||a.x-b.x);const sorted=[];for(const part of parts){const band=sorted.at(-1);if(band&&part.y-band[0].y<=tol)band.push(part);else sorted.push([part]);}cells[r][c]=sorted.map(band=>band.sort((a,b)=>a.x-b.x).map(part=>part.text).join(' ')).join('\n');if(cells[r][c].length>4000)throw Error('CAD_GRID_LIMIT');}
 const markers={};for(const figure of figures){const key=owners.get(owner(...project(figure.p))).join(',');(markers[key]??=[]).push({name:figure.name,handle:figure.handle.toUpperCase()});}
 for(const figure of interior){
  if(typeof figure.handle!=='string'||!/^[a-f0-9]{1,32}$/i.test(figure.handle))throw Error('CAD_NONORTHOGONAL');
  const a=owner(...figure.a),b=owner(...figure.b);if(a!==b)throw Error('CAD_NONORTHOGONAL');
  const key=owners.get(a).join(',');(markers[key]??=[]).push({name:'LINE',handle:figure.handle.toUpperCase()});
 }
 return {cells,merges,kind:'geometry',...(Object.keys(markers).length?{figures:markers}:{})};
}
module.exports={readCadTable};
