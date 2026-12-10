'use strict';
const assert=require('node:assert/strict');
const {createExactCad}=require('../desktop/exact-cad.cjs');
(async()=>{
 assert.equal(process.platform,'win32');
 const cad=createExactCad();
 // Hosted CI has no AutoCAD installed. This is a real executable/IPC smoke,
 // not a test of CAD itself. Two attempts also check that BUSY is released.
 for(let i=0;i<2;i++){
  const result=await cad.probe();
  assert.deepEqual(result,{status:'error',code:'NOT_CONNECTED'});
 }
 console.log('WINDOWS CAD EXECUTABLE NO-CAD SMOKE PASS');
})().catch(e=>{console.error(e);process.exitCode=1});
