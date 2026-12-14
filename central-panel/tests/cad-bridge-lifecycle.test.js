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

test('cancel during connection or extraction aborts reader and permits a new request',async()=>{
 for(const extracting of [false,true]){
  let call=0,ready;
  const gate=new Promise(resolve=>{ready=resolve});
  const cad=createExactCad({platform:'win32',connectionMs:500,tableExtractionMs:500,runReader:fake(({args,stderr,resolve})=>{
   if(++call>1){resolve(status(args[0]));return;}
   queueMicrotask(()=>{if(extracting)stderr.write('PICKING\nEXTRACTING\n');ready()});
  })});
  const first=cad.table();await gate;cad.cancel();
  assert.deepEqual(await first,{status:'cancelled'});
  assert.equal((await cad.probe()).status,'ready');
 }
});
test('cancel during CAD-owned pick waits for CAD to release selection and discards late success',async()=>{
 let call=0,ready,release;
 const gate=new Promise(resolve=>{ready=resolve});
 const cad=createExactCad({platform:'win32',connectionMs:500,pickMs:500,runReader:fake(({args,stderr,resolve})=>{
  if(++call>1){resolve(status(args[0]));return;}
  release=()=>resolve({code:'SELECTION_CANCELLED'});queueMicrotask(()=>{stderr.write('PICKING\n');ready()});
 })});
 const first=cad.table();await gate;cad.cancel();assert.equal((await cad.probe()).code,'BUSY');
 release();assert.deepEqual(await first,{status:'cancelled'});assert.equal((await cad.probe()).status,'ready');
});
test('stale response ID and process failure are rejected; the next request works',async()=>{
 let call=0;
 const cad=createExactCad({platform:'win32',runReader:fake(({args,resolve,reject})=>{
  switch(++call){case 1:resolve(status('wrong'));break;case 2:reject(Object.assign(Error('missing reader'),{code:'ENOENT'}));break;case 3:resolve({code:'NOT_CONNECTED'});break;default:resolve(status(args[0]));}
 })});
 assert.equal((await cad.probe()).code,'INVALID_RESPONSE');
 assert.equal((await cad.probe()).code,'READER_MISSING');
 assert.equal((await cad.probe()).code,'NOT_CONNECTED');
 assert.equal((await cad.probe()).status,'ready');
});

test('real child process watchdog terminates stalled reader and next request succeeds',async()=>{
 const {execFile}=await import('node:child_process');
 const {promisify}=await import('node:util');
 const invoke=promisify(execFile);
 let calls=0,closed;
 const cad=createExactCad({platform:'win32',connectionMs:5000,pickMs:100,runReader:(_file,args,opts)=>{
   const first=++calls===1;
   const script=first?"process.stderr.write('PICKING\\n');setInterval(()=>{},1000)":"process.stdout.write(JSON.stringify("+JSON.stringify(status(args[0]))+"))";
   const reading=invoke(process.execPath,['-e',script],opts);
   if(first)closed=new Promise(resolve=>reading.child.once('close',resolve));
   return reading;
 }});
 assert.equal((await cad.table()).code,'TIMEOUT');
 await closed;
 assert.equal((await cad.probe()).status,'ready');
});

test('total safe pick timeout/cancel does not kill the reader while AutoCAD owns selection',async()=>{
 for(const cancel of [false,true]){
  let ready,release,signal,call=0;const gate=new Promise(r=>ready=r);
  const cad=createExactCad({platform:'win32',connectionMs:500,pickMs:25,extractionMs:500,runReader:fake(({args,stderr,resolve,options})=>{
   if(++call>1){resolve(status(args[0]));return}
   signal=options.signal;release=()=>{stderr.write('EXTRACTING\\n'.replace('\\n','\n'));resolve({code:'SELECTION_CANCELLED'})};
   queueMicrotask(()=>{stderr.write('PICKING\n');ready()});
  })});
  const first=cad.read({mode:'length',pick:true,safePick:true});await gate;if(cancel)cad.cancel();
  await new Promise(r=>setTimeout(r,60));assert.equal(signal.aborted,false);assert.equal((await cad.probe()).code,'BUSY');
  release();assert.deepEqual(await first,cancel?{status:'cancelled'}:{status:'error',code:'TIMEOUT'});assert.equal((await cad.probe()).status,'ready');
 }
});
