'use strict';
const {planarNet}=require('./planar-net.cjs');
const {createExactEngine}=require('./exact-geometry.cjs');
const engine=createExactEngine();
const finite=(v,name,min=0)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||Math.abs(v)>1e9)throw Error('Invalid '+name);return v};
const positive=(v,name)=>{finite(v,name);if(v<=0)throw Error('Invalid '+name);return v};
const text=(v,name,max=120)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\x00-\x1f]/.test(v))throw Error('Invalid '+name);return v.trim()};
function polygonRows(input){if(!Array.isArray(input)||!input.length||input.length>64)throw Error('Invalid polygons');return input.map((p,i)=>{if(!p||!['outer','opening'].includes(p.role)||!Array.isArray(p.points))throw Error('Invalid boundary');return {handle:(i+1).toString(16),elevation:0,points:p.points.map(v=>{if(!Array.isArray(v)||v.length!==2||v.some(n=>typeof n!=='number'||!Number.isFinite(n)||Math.abs(n)>1e7))throw Error('Invalid coordinate');return v}),role:p.role}})}
function measurePolygons(input){const p=polygonRows(input);return planarNet(p,p.filter(x=>x.role==='opening').map(x=>x.handle))}
function wallGeometry(input){const g=measurePolygons(input.polygons),t=positive(input.thickness,'thickness');return {...g,volume:g.netArea*t}}
function roomGeometry(input){const p=polygonRows(input.polygons);if(p.filter(x=>x.role==='outer').length!==1)throw Error('One room outer boundary required');const outer=p.find(x=>x.role==='outer'),g=planarNet(p,p.filter(x=>x.role==='opening').map(x=>x.handle)),h=positive(input.height,'height'),deduct=finite(input.wallDeduct??0,'wall openings'),doors=finite(input.doorWidth??0,'door width');const perimeter=outer.points.reduce((sum,v,i)=>sum+Math.hypot(v[0]-outer.points[(i+1)%outer.points.length][0],v[1]-outer.points[(i+1)%outer.points.length][1]),0);if(deduct>perimeter*h||doors>perimeter)throw Error('Deduction exceeds room');return {...g,perimeter,wallGross:perimeter*h,wallNet:perimeter*h-deduct,skirting:perimeter-doors}}
function network(input){
 if(!Array.isArray(input.nodes)||!input.nodes.length||input.nodes.length>1000||!Array.isArray(input.edges)||!input.edges.length||input.edges.length>2000)throw Error('Invalid network size');
 const nodes=new Map(),edges=new Set(),groups=new Map(),adj=new Map(),pairs=new Set();
 for(const n of input.nodes){const id=text(n.id,'node');if(nodes.has(id)||!Array.isArray(n.xyz)||n.xyz.length!==3||n.xyz.some(v=>typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>1e7))throw Error('Invalid or duplicate node');nodes.set(id,n.xyz);adj.set(id,[])}
 for(const e of input.edges){const id=text(e.id,'edge'),a=nodes.get(e.from),b=nodes.get(e.to),system=text(e.system,'system'),spec=text(e.spec,'specification');if(edges.has(id)||!a||!b||e.from===e.to)throw Error('Invalid edge');edges.add(id);const pair=JSON.stringify([[e.from,e.to].sort(),system,spec]);if(pairs.has(pair))throw Error('Duplicate edge; use separate specification/system for distinct parallel routes');pairs.add(pair);
 const length=positive(Math.hypot(...a.map((v,i)=>v-b[i])),'edge length'),multiplicity=e.multiplicity??1,extra=finite(e.extra??0,'extra length');if(!Number.isSafeInteger(multiplicity)||multiplicity<1||multiplicity>10000)throw Error('Invalid multiplicity');
 const key=JSON.stringify([system,spec]),g=groups.get(key)??{system,spec,length:0,conductorLength:0,edges:0};g.length+=length;g.conductorLength+=(length+extra)*multiplicity;g.edges++;groups.set(key,g);const v=a.map((x,i)=>(b[i]-x)/length);adj.get(e.from).push({system,spec,v});adj.get(e.to).push({system,spec,v:v.map(x=>-x)});
 }
 const candidates=[];for(const [id,list] of adj){const systems=new Map();for(const e of list){const a=systems.get(e.system)??[];a.push(e);systems.set(e.system,a)}for(const [system,e] of systems){let type=null;if(e.length>=3)type='branch';else if(e.length===2){const dot=e[0].v.reduce((s,v,i)=>s+v*e[1].v[i],0);if(e[0].spec!==e[1].spec)type='transition';else if(dot>-.999999)type='bend'}if(type)candidates.push({node:id,system,type,degree:e.length})}}
 return {groups:[...groups.values()],candidates}; // no connection inferred from crossing coordinates
}
function calculateGeometry(request){if(!request||typeof request!=='object')throw Error('Invalid request');if(request.op==='wall')return wallGeometry(request);if(request.op==='room')return roomGeometry(request);if(request.op==='network')return network(request);if(request.op==='primitive'){if(!['area','prism','cylinder','lengthMass','lineCount','perimeterArea','slopedArea'].includes(request.method))throw Error('Invalid primitive');return engine.calculate({method:request.method,data:request.data,count:1,waste:0})}throw Error('Invalid geometry operation')}
module.exports={calculateGeometry,measurePolygons,wallGeometry,roomGeometry,network};
