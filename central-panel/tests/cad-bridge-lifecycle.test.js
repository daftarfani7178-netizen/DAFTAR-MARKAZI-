import test from 'node:test';
import assert from 'node:assert/strict';
import {PassThrough} from 'node:stream';
import {createExactCad} from '../desktop/exact-cad.cjs';
const doc='A'.repeat(64);
const status=(id)=>({version:1,requestId:id,mode:'status',status:'ready',drawing:'sample.dwg',cadVersion:'24.3s',documentId:doc,insunits:4,secureLoad:2});
function fake(action){
 return (_file,args,options)=>{
  const stderr=new PassThrough();
  const result=new Promise((resolve,reject)=>{
   const hold=setTimeout(()=>reject(Error('test runner stalled')),1000);
   const finish=(fn,value)=>{clearTimeout(hold);fn(value)};
   options.signal.addEventListener('abort',()=>finish(reject,Error('aborted')),{once:true});
   action({args,options,stderr,resolve:v=>finish(resolve,{stdout:JSON.stringify(v)}),reject:e=>finish(reject,e)});
  });
  result.child={stderr};return result;
 };
}
test('connection timeout and disconnect return failures and release busy state',async()=>{
 let call=0;
 const cad=createExactCad({platform:'win32',connectionMs:15,runReader:fake(({args,stderr,resolve})=>{
  call++;
  if(call===1){queueMicrotask(()=>stderr.write('PICKING\n'));return;}
  if(call===2){resolve({code:'READ_FAILED'});return;}
  resolve(status(args[0]));
 }),pickMs:20});
 const first=cad.table();assert.equal((await cad.probe()).code,'BUSY');
 assert.equal((await first).code,'TIMEOUT');
 assert.equal((await cad.probe()).code,'READ_FAILED');
 assert.equal((await cad.probe()).status,'ready');
});
test('interactive pick deadline is replaced by the extraction deadline',async()=>{
 const cad=createExactCad({platform:'win32',connectionMs:100,pickMs:100,tableExtractionMs:20,runReader:fake(({stderr})=>{
  queueMicrotask(()=>stderr.write('PICKING\nEXTRACTING\n'));
 })});
 assert.equal((await cad.table()).code,'TIMEOUT');
});
