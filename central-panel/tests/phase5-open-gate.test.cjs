const fs=require('fs'),path=require('path'),os=require('os'),assert=require('node:assert/strict'),crypto=require('crypto');
const test=require('node:test');
const desk=path.resolve(__dirname,'../desktop');
const req=name=>require(path.join(desk,name+'.cjs'));
test('keep the last available basis of legacy approvals when a contract is edited in place',()=>{
 const {statementFinanceScript}=req('statement-finance-ui');
 const contract={id:'base',items:[{id:'x',qty:10,price:125}],pay:{}};
 const approved={id:'old',contractId:'base',seq:1,no:1,status:'approved',riz:[{itemId:'x',count:2}]};
 const db={statements:[approved],contracts:[contract]};
 const Store={get:()=>db,contractById:()=>contract,upsertContract:c=>c};
 const U={parseNum:x=>Number(x||0),round:(x,n=0)=>Number(x.toFixed(n))};
 require('node:vm').runInNewContext(statementFinanceScript(),{
  window:{U,Store,App:{rerender(){}}},document:{addEventListener(){}},structuredClone
 });
 assert.equal(approved.dmApprovedPeriod,undefined);
 contract.items[0].price=210;
 Store.upsertContract(contract);
 assert.equal(Store.stCalc(contract,approved).grossApproved,250);
 assert.equal(Store.stCalc(contract,{...approved,id:'next',seq:2,status:'draft'}).grossApproved,420);
});
test('a renamed takeoff row follows its own history across reordered revisions',()=>{
 const model=require('../shared/statement-takeoff.cjs').createStatementTakeoff();
 const dmProjectRef={projectId:'p',locationId:'p'},catalog={nodes:[{id:'p',parent:null}]};
 const net=label=>({kind:'net',label,unit:'m',value:21});
 const record={id:'r',dmProjectRef,revision:3,rows:[net('B'),net('D')],
  history:[{rows:[net('A'),net('B')]},{rows:[net('C'),net('B')]}]};
 const [b,d]=model.candidates([record],{dmProjectRef},catalog);
 const ref={recordId:'r',key:JSON.stringify(['net','A','m']),revision:1};
 assert.equal(model.sameRow(ref,d),true);
 assert.equal(model.sameRow(ref,b),false);
 record.rows=[net('X'),net('Y')];
 const [uncertain]=model.candidates([record],{dmProjectRef},catalog,true);
 assert.throws(()=>model.sameRow({...ref,key:JSON.stringify(['net','B','m'])},uncertain),/مرجع/);
});

test('restore the archived attachment bytes after an attachment-only change', async t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'phase5-gate-'));
 t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
 const {archive,activeRoot}=req('central-archive');
 const {DatabaseSync}=require('node:sqlite');
 const payload=JSON.stringify({settings:{},contracts:[],statements:[],contractors:[],inquiries:[]});
 const central={status:()=>({rows:[{source:'contracts',revision:1}],failed:[]}),copy(file){
  const db=new DatabaseSync(file);
  db.exec('CREATE TABLE snapshots(source TEXT, digest TEXT, payload TEXT)');
  db.prepare('INSERT INTO snapshots VALUES(?,?,?)').run('contracts',crypto.createHash('sha256').update(payload).digest('hex'),payload);
  db.close();
 }};
 const {createContractFiles}=req('contract-files');
 const scope={entity:'statement',id:'phase-five'};
 const store=base=>createContractFiles(path.join(base,'pilot-data','contracts','attachments'));
 const file=path.join(home,'bill.pdf');
 fs.writeFileSync(file,'%PDF-1.7\nPhase Five');
 const record=await store(home).add(scope,file);
 const a=archive(home,central);
 const first=a.backup();
 fs.writeFileSync(file,'%PDF-1.7\nSecond attachment');
 await store(home).add(scope,file);
 a.automatic(central.status());
 const total=a.list().length;
 await store(home).remove(scope,record.id);
 a.automatic(central.status());
 assert.equal(a.list().length,total+1);
 a.restore(first);
 const saved=store(activeRoot(home));
 assert.equal((await saved.list(scope)).length,1);
 assert.equal((await saved.read(scope,record.id)).bytes.toString(),'%PDF-1.7\nPhase Five');
});
test('approval fixes rates, ignores draft recoveries and prevents duplicate renumbering',()=>{
 const {statementFinanceScript}=req('statement-finance-ui');
 const db={statements:[],contracts:[]},c={id:'c',items:[{id:'i',qty:20,price:12}],pay:{advance:11,advanceRecoveryPct:50}};
 db.contracts.push(c);
 const U={parseNum:x=>Number(x||0),round:(x,n=0)=>Number(x.toFixed(n))};
 const store={get:()=>db,contractById:()=>c,upsertStatement(s){if(!db.statements.includes(s))db.statements.push(s);return s}};
 const win={U,Store:store,App:{rerender(){}}};
 require('node:vm').runInNewContext(statementFinanceScript(),{window:win,document:{addEventListener(){}},structuredClone,UI:{toast(){}}});
 const row=(id,n)=>({contractId:'c',id,no:n,seq:n,status:'draft',riz:[{itemId:'i',count:1}]});
 const a=row('x',1),b=row('y',2),d=row('z',3);
 for(const s of [a,b,d])store.upsertStatement(s);
 b.status='approved';store.upsertStatement(b);c.items[0].price=30;
 assert.equal(store.stCalc(c,b).payable,6);
 const r=store.stCalc(c,d);
 assert.equal(r.prevGross,12);assert.equal(r.advanceRecovery,5);
 d.no=d.seq=1;
 assert.throws(()=>store.upsertStatement(d),/تکراری/);
 assert.equal(d.seq,3);
});
test('order unit mismatch and normalized reference across revisions',()=>{
 const api=require('../shared/warehouse-import.cjs').createWarehouseImport();
 const db={materials:[{code:'M',unit:'kg'}],arrivals:[],orders:[{id:'o',items:[{code:'M',unit:'t'}]}]};
 assert.throws(()=>api.prepare(db,'arrivals',[{code:'M',unit:'kg',qty:1}],{date:'2026-01-01',hash:'h',orderId:'o'},()=>1),/واحد/);
 assert.equal(db.arrivals.length,0);
 const takeoff=require('../shared/statement-takeoff.cjs').createStatementTakeoff();
 assert.ok(takeoff.sameRow({recordId:'i',key:JSON.stringify(['net','شيشه  يک','متر'])},{recordId:'i',key:JSON.stringify(['net','شیشهیک','m'])}));
});
test('reject an ambiguous comma in a receipt before preparing any warehouse rows',()=>{
 const importer=require('../shared/warehouse-import.cjs').createWarehouseImport();
 const sheet=qty=>[{cells:[['code','name','unit','qty'],['A','bar','kg',qty]]}];
 assert.throws(()=>importer.parse(sheet('۱,۵'),'arrivals'),/جداکننده/);
 assert.equal(importer.parse(sheet('۱٬۲۵۰٫۳۷۵'),'arrivals')[0].qty,1250.375);
});
test('recover from a stalled native startup and receive a new handle on the next launch',async t=>{
 const {EventEmitter}=require('node:events');
 const win=Object.assign(new EventEmitter(),{getNativeWindowHandle:()=>Buffer.alloc(8),isDestroyed:()=>false,isMinimized:()=>false});
 win.webContents=Object.assign(new EventEmitter(),{executeJavaScript:async()=>({theme:'dark',active:{id:'coupler',width:360,height:360,x:0,y:0}}),getZoomFactor:()=>1});
 const children=[];
 const fakeFs={async access(){},async mkdir(){},async writeFile(){},async unlink(){},async readFile(){return children.length===1?'':'55|507'}};
 const command=(file,args,opts,cb)=>cb(null,'');
 const load=name=>name==='node:fs/promises'?fakeFs:name==='node:child_process'?{execFile:command,spawn(){
  const child=Object.assign(new EventEmitter(),{exitCode:null,killed:false,kill(){this.killed=true;return true}});
  children.push(child);
  return child;
 }}:require(name);
 const mod={exports:{}};
 const source=fs.readFileSync(path.join(desk,'native-cad-tools.cjs'),'utf8');
 require('node:vm').runInNewContext(source,{module:mod,require:load,__dirname:desk,process:{platform:'win32',env:{}},
  setTimeout:fn=>queueMicrotask(fn),setInterval:()=>({unref(){}}),clearInterval(){},Buffer});
 const host=mod.exports.createNativeCadTools({win,profileRoot:'dummy'});
 t.after(()=>host.dispose());
 assert.equal((await host.open('coupler','dark')).status,'failed');
 assert.equal(children[0].killed,true);
 assert.equal((await host.open('coupler','dark')).status,'opened');
 children[0].emit('exit');
 assert.equal((await host.open('coupler','dark')).status,'running');
 assert.equal(children.length,2);
 children[1].emit('exit');
 assert.equal(await host.closeAll(),true);
});
test('preserve grouped textual weights per diameter through exact summary and contract transfer',()=>{
 const grid=require('../shared/grid-core.cjs').createGrid();
 const reports=require('../shared/rebar-reports.cjs').createRebarReports(grid);
 const {exactRebarSources}=require('../shared/statement-rebar.cjs');
 const detail=grid.validateSheet({...grid.sheet('F'),cells:[['diameter mm','total weight kg'],
  ['Ø۱۲','۱٬۲۳۴٫۵'],['١٢','٠٫٢٥'],['T۲۰','٢٬١١١٫٧٥'],['۲۰','۰']]});
 const summary=reports.summarize({sheets:[detail]});
 assert.deepEqual(summary.errors,[]);
 assert.equal(summary.totalKg,3346.5);
 const [ref]=exactRebarSources([{kind:'exact',id:'m',workbook:{dmProjectRef:{projectId:'p'}},summary:summary.rows,revision:4}]);
 assert.deepEqual(ref.rows.map(x=>x.value),[1234.75,2111.75]);
 assert.throws(()=>grid.reportNumber('۷,۵۰'),/جداکننده/);
});
test('retain the project and geometry on mixed-discipline copies and block deleting a legacy source',async()=>{
 const {CATALOG}=await import('../src/modules/total-takeoff-model.js');
 const {copySelected,deleteSelected}=await import('../src/modules/takeoff-library-actions.js');
 const dmProjectRef={projectId:'p',locationId:'floor'};
 const records=['wall','finish','mechanical','electrical'].map((group,i)=>({
  id:'old-'+i,item:CATALOG.find(x=>x.group===group).id,revision:i+5,history:[{revision:1}],
  dmProjectRef,sources:[{kind:'record',sourceId:'legacy',revision:3}]
 }));
 records.push({id:'legacy',item:records[0].item});
 const initial={records,advancedJobs:[]};
 let n=0;
 const next=copySelected(initial,records.slice(0,4).map(x=>x.id),()=>'new-'+(++n),'now');
 assert.equal(new Set(next.records.map(row=>row.id)).size,9);
 for(const [i,row] of next.records.slice(5).entries()){
  assert.deepEqual(row.dmProjectRef,dmProjectRef);
  assert.deepEqual(row.sources,records[i].sources);
  assert.equal(row.revision,1);
  assert.equal(records[i].revision,i+5);
  assert.notEqual(row.sources,records[i].sources);
 }
 assert.throws(()=>deleteSelected(next,['legacy']),/وابسته/);
 assert.equal(initial.records.length,5);
});
