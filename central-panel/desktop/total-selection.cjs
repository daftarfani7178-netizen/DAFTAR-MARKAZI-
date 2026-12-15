'use strict';
const {createHash}=require('node:crypto');
const {planarNet}=require('../shared/planar-net.cjs');
const factors={1:.0254,2:.3048,4:.001,5:.01,6:1,7:1000,8:2.54e-8,9:2.54e-5,10:.9144,11:1e-10,12:1e-9,13:1e-6,14:.1,15:10,16:100,21:1200/3937,22:100/3937,23:3600/3937,24:6336000/3937};
const fail=()=>{throw Error('Invalid CAD selection')};
const safe=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max&&!/[\x00-\x1f]/.test(v);
function validateTotalSelection(raw,requestId,mode,unitless){
 if(raw?.version!==1||raw.requestId!==requestId||raw.mode!=='total-'+mode||!['done','empty'].includes(raw.status)||! /^[A-F0-9]{64}$/.test(raw.documentId)||!safe(raw.drawing,256)||!Array.isArray(raw.items)||raw.items.length>512||((raw.status==='empty')!==(!raw.items.length)))fail();
 if(raw.status==='empty')return {status:'empty'};
 const factor=mode==='blocks'?1:raw.insunits===0?unitless:factors[raw.insunits];if(!factor)return {status:'error',code:'UNITLESS'};
 const seen=new Set(),point=(p,n)=>{if(!Array.isArray(p)||p.length!==n||p.some(x=>typeof x!=='number'||!Number.isFinite(x)||Math.abs(x*factor)>1e7))fail();return p.map(x=>x*factor)};
 const items=raw.items.map(e=>{if(!e||! /^[A-F0-9]{1,32}$/.test(e.handle)||seen.has(e.handle))fail();seen.add(e.handle);if(mode==='blocks'){if(!safe(e.name,256)||!e.attributes||typeof e.attributes!=='object'||Array.isArray(e.attributes)||Object.keys(e.attributes).length>64||Object.entries(e.attributes).some(([k,v])=>!safe(k,128)||typeof v!=='string'||v.length>512))fail();const paths=e.preview;
 if(paths!=null&&(!Array.isArray(paths)||paths.length>128||paths.some(line=>!Array.isArray(line)||line.length<2||line.length>4096||line.some(pt=>!Array.isArray(pt)||pt.length!==2||!pt.every(Number.isFinite)))))fail();
 return {handle:e.handle,name:e.name,...(paths?{paths}:{}),attributes:Object.fromEntries(Object.entries(e.attributes).sort(([a],[b])=>a.localeCompare(b)))}}
 if(mode==='polygons'){if(!Number.isFinite(e.elevation)||!Array.isArray(e.points)||e.points.length<3||e.points.length>256)fail();const p={handle:e.handle,elevation:e.elevation*factor,points:e.points.map(x=>point(x,2))};planarNet([p]);return p}
 if(!safe(e.layer,256))fail();const from=point(e.from,3),to=point(e.to,3);if(Math.hypot(...from.map((x,i)=>x-to[i]))===0)fail();return {handle:e.handle,layer:e.layer,from,to}
 }).sort((a,b)=>a.handle.localeCompare(b.handle));
 if(mode==='polygons'&&(items.length>64||items.reduce((n,p)=>n+p.points.length,0)>512||items.some(p=>Math.abs(p.elevation-items[0].elevation)>1e-8)))fail();
 const fingerprint=createHash('sha256').update(JSON.stringify([raw.documentId,raw.insunits,factor,mode,items])).digest('hex');return {status:'done',mode,documentId:raw.documentId,drawing:raw.drawing,selection:fingerprint,items};
}
module.exports={validateTotalSelection};
