'use strict';
// Validation boundary only: does NOT start AutoCAD, load LISP, or trust arbitrary files.
function createCadContract(){
 const factors={1:.0254,2:.3048,4:.001,5:.01,6:1,7:1000,8:2.54e-8,9:2.54e-5,10:.9144,11:1e-10,12:1e-9,13:1e-6,14:.1,15:10,16:100,21:1200/3937,22:100/3937,23:3600/3937,24:6336000/3937};
 const linear=new Set(['LINE','LWPOLYLINE','POLYLINE','ARC','CIRCLE','ELLIPSE','SPLINE','LINEAR_DIMENSION','REGION','HATCH']);
 const surface=new Set(['LWPOLYLINE','POLYLINE','CIRCLE','ELLIPSE','SPLINE','HATCH','REGION']);
 const number=(v,k)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Invalid '+k);return v};
 const text=(v,k,max=256)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\x00-\x1f]/.test(v))throw Error('Invalid '+k);return v};
 function measure(raw,expected){
  if(!raw||raw.version!==1||!['length','area'].includes(raw.mode)||!Array.isArray(raw.entities)||raw.entities.length>10000)throw Error('Invalid CAD response');
  const requestId=text(raw.requestId,'request ID',128),documentId=text(raw.documentId,'document ID',512);
  if(expected&&(requestId!==expected.requestId||documentId!==expected.documentId||raw.mode!==expected.mode))throw Error('Stale or wrong CAD response');
  if(raw.status==='cancelled'||raw.status==='empty'){if(raw.entities.length)throw Error('Unexpected entities');return {status:raw.status,requestId,documentId,mode:raw.mode}}
  if(raw.status!=='done'||!raw.entities.length)throw Error('No valid CAD selection');
  let factor;
  if(raw.insunits===0){if(![.001,.01,1,.0254,.3048].includes(raw.confirmedMetersPerUnit))throw Error('Unitless drawing requires confirmed units');factor=raw.confirmedMetersPerUnit}
  else{if(!Number.isInteger(raw.insunits)||!Object.hasOwn(factors,raw.insunits))throw Error('Unsupported drawing units');factor=factors[raw.insunits];if(raw.confirmedMetersPerUnit!==undefined&&raw.confirmedMetersPerUnit!==factor)throw Error('Conflicting units')}
  const seen=new Map();
  for(const e of raw.entities){if(!e||typeof e.handle!=='string'||!/^[0-9a-f]{1,32}$/i.test(e.handle))throw Error('Invalid handle');const handle=e.handle.toUpperCase(),type=e.type;
   if(raw.mode==='length'&&!linear.has(type))throw Error('Unsupported linear entity');
   if(raw.mode==='area'&&(!surface.has(type)||e.closed!==true))throw Error('Not a valid closed area entity');
   const value=number(raw.mode==='length'?e.length:e.area,'measurement');
   const old=seen.get(handle);if(old&&(old.type!==type||old.value!==value))throw Error('Conflicting duplicate handle');if(!old)seen.set(handle,{handle,type,value});
  }
  const entities=[...seen.values()],gross=entities.reduce((s,e)=>s+e.value,0);let value=gross;
  if(raw.mode==='area'){
   if(entities.length>1||raw.areaResult!==undefined){
    const result=raw.areaResult;
    if(!result||!['cad-boolean-net','verified-disjoint','planar-linear-net'].includes(result.method)||!Array.isArray(result.handles))throw Error('Multiple surfaces require explicit union/net area');
    const handles=result.handles.map(h=>typeof h==='string'?h.toUpperCase():'');if(handles.length!==seen.size||new Set(handles).size!==seen.size||handles.some(h=>!seen.has(h)))throw Error('Area result does not match selection');
    value=number(result.netArea,'net area');if(value>gross+1e-9*Math.max(1,gross))throw Error('Net area exceeds gross');
    if(result.method==='verified-disjoint'&&Math.abs(value-gross)>1e-9*Math.max(1,gross))throw Error('Disjoint area does not match sum');
   }
   value*=factor*factor;
  }else value*=factor;
  number(value,'converted value');
  const integer=Math.round(value);
  if(Math.abs(value-integer)<=Number.EPSILON*Math.abs(value)*4)value=integer;
  return {status:'done',mode:raw.mode,unit:raw.mode==='area'?'m²':'m',value,requestId,documentId,uniqueCount:entities.length,duplicateCount:raw.entities.length-entities.length,metersPerUnit:factor};
 }
 return {measure};
}
module.exports={createCadContract};
