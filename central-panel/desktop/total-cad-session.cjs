'use strict';
// Native total takeoff uses the existing exact CAD reader and its validation contract.
// Preview/verify is a one-use transaction; renderer cannot supply document IDs or handles.
const {randomBytes}=require('node:crypto');
const {normalizeTypes}=require('../shared/cad-entity-filter.cjs');
const error=code=>({status:'error',code});
function createTotalCadSession(cad){
 let generation=0,pending=null,running=false;const waiters=[];
 function finish(){running=false;for(const resolve of waiters.splice(0))resolve({status:'cancelled'})}
 function cancel(){generation++;pending=null;if(running){cad.cancel();return {status:'cancelling'}}return {status:'cancelled'}}
 function settle(){return running?new Promise(resolve=>waiters.push(resolve)):Promise.resolve({status:'cancelled'})}
 async function preview(raw){
  if(running)return error('BUSY');
  const {mode,unitless}=raw??{};
  if(!['length','area','blocks','polygons','routes'].includes(mode)||(unitless!==undefined&&![.001,.01,1].includes(unitless)))return error('INVALID_REQUEST');
  let types;try{types=normalizeTypes(mode,raw?.types)}catch{return error('INVALID_REQUEST')}
  pending=null;const epoch=++generation;running=true;
  try{
   const specialized=['blocks','polygons','routes'].includes(mode);
   const r=await (specialized?cad.totalSelection({mode,unitless}):cad.read({mode,unitless,pick:true,safePick:true,...(types?{types}:{})}));
   if(epoch!==generation)return {status:'cancelled'};
   if(r.status!=='done')return r;
   if(specialized){if(!Array.isArray(r.items)||!r.items.length||! /^[A-F0-9]{64}$/.test(r.documentId)||! /^[a-f0-9]{64}$/.test(r.selection))return error('INVALID_RESPONSE');const source={kind:'cad-specialized',mode,documentId:r.documentId,drawing:r.drawing,selection:r.selection,items:r.items};const token=randomBytes(16).toString('hex');pending={token,mode,unitless,source};return {status:'preview',token,source}}
   const list=mode==='length'?r.lines:r.candidates,handles=list?.map(x=>x.handle);
   if(!Array.isArray(handles)||!handles.length||handles.length>512||new Set(handles).size!==handles.length||handles.some(h=>! /^[A-F0-9]{1,32}$/.test(h))||! /^[A-F0-9]{64}$/.test(r.documentId)||! /^[a-f0-9]{64}$/.test(r.selection)||!Number.isFinite(r.value)||r.value<=0||r.unit!==(mode==='area'?'m²':'m')||typeof r.drawing!=='string')return error('INVALID_RESPONSE');
   const source={kind:'cad',mode,...(r.unitless?{unitless:true}:{}),...(r.metersPerUnit?{metersPerUnit:r.metersPerUnit}:{}),...(r.polygons?{polygons:r.polygons}:{}),documentId:r.documentId,drawing:r.drawing,handles,parts:list,selection:r.selection,unit:r.unit,value:r.value};
   const token=randomBytes(16).toString('hex');pending={token,mode,unitless,source,preselected:r.preselected,types};
   return {status:'preview',token,source};
  }catch{return epoch!==generation?{status:'cancelled'}:error('READ_FAILED')}finally{finish()}
 }
 async function verify(token,handles){
  if(running)return error('BUSY');if(!pending||pending.token!==token)return error('STALE_SELECTION');
  const p=pending;pending=null;if(handles!==undefined&&((p.mode!=='length'&&!p.source.polygons)||!Array.isArray(handles)||!handles.length||handles.length>p.source.handles.length||new Set(handles).size!==handles.length||handles.some(h=>!p.source.handles.includes(h))))return error('INVALID_REQUEST');const epoch=++generation;running=true;
  try{
   const {mode,unitless,source:s}=p;const specialized=['blocks','polygons','routes'].includes(mode);const r=await (specialized?cad.totalSelection({mode,unitless}):cad.read({mode,unitless,selection:s.selection,...(p.types?{types:p.types}:{}),...(mode==='area'&&p.preselected?{directCurrent:true}:{selected:{documentId:s.documentId,handles:s.handles}})}));
   if(epoch!==generation)return {status:'cancelled'};
   if(r.status!=='done')return r;
   if(r.documentId!==s.documentId||r.selection!==s.selection||(!specialized&&(r.unit!==s.unit||r.value!==s.value)))return error('SELECTION_CHANGED');
   if(handles!==undefined){const parts=s.parts.filter(x=>handles.includes(x.handle));const value=mode==='area'?require('../shared/planar-net.cjs').planarNet(s.polygons.filter(x=>handles.includes(x.handle.toUpperCase()))).netArea*s.metersPerUnit**2:parts.reduce((a,x)=>a+x.length,0);if(!Number.isFinite(value)||value<=0)return error('INVALID_RESPONSE');return {status:'ready',source:{...s,handles:parts.map(x=>x.handle),parts,value}}}return {status:'ready',source:s};
  }catch{return epoch!==generation?{status:'cancelled'}:error('READ_FAILED')}finally{finish()}
 }
 return {preview,verify,cancel,settle,get engaged(){return running||pending!==null}};
}
module.exports={createTotalCadSession};
