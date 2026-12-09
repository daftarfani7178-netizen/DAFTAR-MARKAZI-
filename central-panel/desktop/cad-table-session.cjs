'use strict';
const {createHash,randomBytes}=require('node:crypto');
const {readCadTable}=require('../shared/cad-table-grid.cjs');
const {tableScope}=require('../shared/cad-table-scope.cjs');
const error=code=>({status:'error',code});
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const header=(raw,id)=>raw?.version===1&&raw.requestId===id&&raw.mode==='table'&&['done','empty'].includes(raw.status);
function selection(raw){
 const scope=tableScope(raw),handles=raw?.tableHandles;
 if(!scope||!Array.isArray(handles)||!handles.length||handles.length>2000||
    !handles.every(h=>typeof h==='string'&&/^[a-f0-9]{1,32}$/i.test(h)))return null;
 const normalized=handles.map(h=>h.toUpperCase());
 if(new Set(normalized).size!==normalized.length)return null;
 const argument=scope.documentId+':'+normalized.join(',');
 if(argument.length>27000)return null;
 return {scope,argument};
}
function sameScope(a,b){return a.documentId===b.documentId&&a.insunits===b.insunits&&a.secureLoad===b.secureLoad}
function createTableSession(query){
 let pending=null,generation=0;
 function cancel(){pending=null;generation++}
 async function read(){
  cancel();const epoch=generation;
  const {raw,requestId,error:failure}=await query('table-pick');
  if(epoch!==generation)return {status:'cancelled'};
  if(failure)return failure;
  if(!header(raw,requestId))return error('INVALID_RESPONSE');
  if(raw.status==='empty')return {status:'empty'};
  const selected=selection(raw);if(!selected)return error('INVALID_RESPONSE');
  try{
   const data=readCadTable(raw.table),token=randomBytes(16).toString('hex');
   pending={token,...selected,fingerprint:digest(raw.table)};
   return {status:'done',drawing:raw.drawing,cadScope:{...selected.scope,token},...data};
  }catch(e){return error(e.message)}
 }
 async function verify(expected){
  const scope=tableScope(expected);
  if(!scope||typeof expected.token!=='string'||! /^[a-f0-9]{32}$/.test(expected.token))return error('INVALID_REQUEST');
  const ticket=pending;
  if(!ticket||ticket.token!==expected.token||!sameScope(ticket.scope,scope))return error('STALE_TABLE');
  // One use: a retry requires a new preview. Renderer cannot choose object handles.
  pending=null;const epoch=++generation;
  const {raw,requestId,error:failure}=await query('table-verify',ticket.argument);
  if(epoch!==generation)return {status:'cancelled'};
  if(failure)return failure;
  if(!header(raw,requestId)||raw.status!=='done')return error('INVALID_RESPONSE');
  const selected=selection(raw);if(!selected)return error('INVALID_RESPONSE');
  if(!sameScope(ticket.scope,selected.scope))return error('DRAWING_CHANGED');
  if(selected.argument!==ticket.argument||digest(raw.table)!==ticket.fingerprint)return error('SELECTION_CHANGED');
  return {status:'ready'};
 }
 return {read,verify,cancel};
}
module.exports={createTableSession};
