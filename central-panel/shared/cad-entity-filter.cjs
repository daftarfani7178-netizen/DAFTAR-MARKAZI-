'use strict';
const types=Object.freeze({length:Object.freeze(['LINE','LWPOLYLINE','POLYLINE','ARC','CIRCLE','LINEAR_DIMENSION','REGION','HATCH']),area:Object.freeze(['LWPOLYLINE','POLYLINE','CIRCLE','ELLIPSE','SPLINE','HATCH','REGION'])});
function normalizeTypes(mode,raw){if(raw===undefined)return undefined;const allowed=types[mode];if(!allowed||!Array.isArray(raw)||!raw.length||raw.length>allowed.length||new Set(raw).size!==raw.length||raw.some(t=>typeof t!=='string'||!allowed.includes(t)))throw Error('INVALID_REQUEST');return allowed.filter(t=>raw.includes(t))}
module.exports={types,normalizeTypes};
