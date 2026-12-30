// Isolated, revision-aware return from the warehouse to the original takeoff.
const {app,webContents}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'dm-origin-'));
app.setPath('userData',profile);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function wait(check,name){
 for(let i=0;i<105;i++){const v=await check();if(v)return v;await sleep(90)}
 throw Error('Timeout: '+name);
}
async function start(){
 const m=await import('../src/modules/total-takeoff-model.js');
 const key='dm-total-takeoff-v1',pid=randomUUID(),id=randomUUID();
 const ref={projectId:pid,locationId:pid}, project='پروژه آزمایش بازگشت';
 const catalog={version:1,nodes:[{id:pid,name:project,parent:null,kind:'project',archived:false}]};
 const src={item:m.CATALOG.find(row=>row.method==='line').id,project,dmProjectRef:ref,inputs:{length:12}};
 let state=m.register(m.empty(),src,id,'2026-01-02');
 const ledger=kind=>path.join(profile,'pilot-data',kind,'ledger');
 const contracts=require('../desktop/contract-ledger.cjs').createContractLedger(ledger('contracts'));
 const warehouse=require('../desktop/warehouse-ledger.cjs').createWarehouseLedger(ledger('warehouse'));
 const storage=require('../desktop/grid-storage.cjs').createGridStorage(path.join(profile,'total-takeoff-store'));
 const put=()=>storage.handle({op:'set',key,value:JSON.stringify(state)});
 contracts.handle({op:'save',expected:0,data:JSON.stringify({contracts:[],contractors:[],inquiries:[],statements:[],settings:{},dmProjects:catalog})});
 put();
 const transfers=require('../desktop/engineering-transfers.cjs').createTransfers(null,storage,contracts);
 const dmSource=transfers.choices('total')[0];
 const order={id:randomUUID(),no:'QA-01',date:'1405/10/08',dmProjectRef:ref,destination:project,
  items:[{code:'QA',name:'نمونه',unit:'m',qty:12,dmSource}]};
 warehouse.handle({op:'save',expected:0,data:JSON.stringify({v:2,settings:{},materials:[],arrivals:[],orders:[order],usages:[]})});
 state=m.register(state,{...src,editId:id,inputs:{length:16}},randomUUID(),'2026-01-03');
 state=m.cloneRecord(state,id,randomUUID(),'2026-01-04');
 put();
 const row=transfers.orderSource(order,0);
 assert.deepEqual([row.recordId,row.value,row.revision],[id,16,2]);
 assert.throws(()=>transfers.orderSource({...order,dmProjectRef:{...ref,locationId:randomUUID()}},0));
 require('../desktop/main.cjs');
 const page=async test=>wait(()=>webContents.getAllWebContents().find(w=>test(w.getURL())&&!w.isLoading()),'page');
 const main=await page(s=>s.endsWith('/dist/index.html'));
 const run=(wc,s)=>wc.executeJavaScript(s);
 await wait(()=>run(main,`!!document.querySelector('[data-route="warehouse"]')`),'warehouse link');
 await run(main,`document.querySelector('[data-route="warehouse"]').click()`);
 const wh=await page(s=>s.includes('/app/index.html')&&!s.includes('/dist/'));
 await wait(()=>run(wh,"!!window.dmWarehouseSaved"),'warehouse store');
 await run(wh,"location.hash='orders';void 0");
 await wait(()=>run(wh,"!!document.querySelector('[data-order-origin]')"),'source action');
 await run(wh,"document.querySelector('[data-order-origin]').click()");
 await wait(()=>run(wh,"!!document.querySelector('#dm-order-origin .btn-primary:not([hidden])')"),'current source');
 const preview=await run(wh,"document.querySelector('#dm-order-origin').innerText");
 assert.match(preview,/12 m/);assert.match(preview,/16 m/);
 await run(wh,"document.querySelector('#dm-order-origin .btn-primary').click()");
 const text=await wait(()=>run(main,"document.querySelector('.total-record-dialog[open]')?.innerText"),'record');
 assert.match(text,/مبدأ سفارش/);assert.match(text,/۱۶/);
 assert.equal(JSON.parse(warehouse.handle({op:'load'}).data).orders[0].items[0].qty,12);
 console.log('Warehouse origin verified: v1=12, v2=16, independent copy ignored');
}
setTimeout(()=>app.exit(2),35000);
start().then(()=>app.exit(0)).catch(e=>{console.error(e);app.exit(1)});
