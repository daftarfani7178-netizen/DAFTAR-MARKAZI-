import test from 'node:test';
import assert from 'node:assert/strict';
import imp from '../shared/warehouse-import.cjs';
const m=imp.createWarehouseImport(),db={materials:[],orders:[],arrivals:[],usages:[]};
const mat={cells:[['PartNo','PartNoDsc','UntName','PartGrpDsc'],['۰۰۱','میلگرد','کیلوگرم','فلز']]};
test('explicit headers, text codes and atomic append only import',()=>{
 const rows=m.parse([mat],'materials');assert.equal(rows[0].code,'001');
 const a=m.prepare(db,'materials',rows,{},()=> 'm');assert.equal(a.materials.length,1);assert.equal(db.materials.length,0);
 assert.throws(()=>m.prepare(a,'materials',rows,{},()=> 'm2'),/قبلاً/);
 const r=m.parse([{cells:[['کد کالا','شرح کالا','واحد','مقدار'],['001','میلگرد','تن','۱٫۲۵']]}],'arrivals');assert.equal(r[0].qty,1.25);
 assert.throws(()=>m.prepare(a,'arrivals',r,{date:'1405/09/26',hash:'h'},()=> 'a'),/کد یا واحد رسید/);
 assert.equal(a.arrivals.length,0);
 const valid=r.map(row=>({...row,unit:'کیلوگرم'}));
 const b=m.prepare(a,'arrivals',valid,{date:'1405/09/26',hash:'h',fileName:'x.xlsx'},()=> 'a');assert.equal(b.arrivals[0].items[0].unit,'کیلوگرم');
 assert.throws(()=>m.prepare(b,'arrivals',valid,{date:'1405/09/26',hash:'h'},()=> 'b'),/قبلاً/);
});
test('reject incomplete, formula and ambiguous imports rather than guessing',()=>{
 assert.throws(()=>m.parse([{cells:[['code','name'],['1','میلگرد']]}],'materials'));
 assert.throws(()=>m.parse([mat,mat],'materials'));
 assert.throws(()=>m.parse([{cells:[['code','name','unit','qty'],['001','میلگرد','kg','=1+2']]}],'arrivals'));
 assert.throws(()=>m.parse([{cells:[['code','name','unit'],['001','میلگرد','kg'],['۰۰۱','میلگرد','kg']]}],'materials'));
});

test('Rev-02 reduction approvals and kg only',()=>{
 const cells=Array.from({length:17},()=>Array(10).fill(''));
 for(const start of [0,7,14]){cells[start][0]='گروه '+start;['10','12','16','18','22','28','32'].forEach((x,i)=>cells[start][i+2]=x)}
 for(const r of [1,2,3,4,8,9,10,11,15])cells[r][1]='مقطع '+r;
 cells[1][2]='100';cells[1][3]='50';cells[6][2]='80';cells[6][3]='0';
 const matrix=m.parseMatrix([{cells,merges:[[0,0,6,0],[7,0,13,0],[14,0,16,0]]}]);
 const data={...db,materials:[{id:'k',code:'0010',name:'میلگرد',unit:'کیلوگرم'}]};
 const run=approvedReductions=>m.prepareMatrix(data,matrix,'waste',{10:'k'},{approvedReductions,no:'QA',date:'1405/09/26',destination:'تست',hash:'qa'},()=> 'o');
 assert.throws(()=>run([]),/C7[\s\S]*D7/);
 assert.throws(()=>run(['C7']),/D7/);
 const order=run(['C7','D7']).orders.at(-1);
 assert.equal(order.items[0].qty,80);
 assert.deepEqual(order.dmApprovedReductions.map(r=>r.delta),[20,50]);
 data.materials[0].unit='متر';
 assert.throws(()=>run(['C7','D7']),/کیلوگرم/);
});

test('Rev-02 matrix requires explicit material/unit mapping and imports orders, not receipts',()=>{
 const cells=Array.from({length:17},()=>Array(10).fill('')),sizes=['10','12','16','18','22','28','32'];
 for(const [start,end] of [[0,6],[7,13],[14,16]]){cells[start][0]='گروه '+start;sizes.forEach((x,i)=>cells[start][i+2]=x);cells[end][2]='10.5';cells[end][9]='999'}
 for(const r of [1,2,3,4,8,9,10,11,15]){cells[r][1]='مقطع '+r;cells[r][2]='2';cells[r][9]='999'}
 cells[5][2]='999';cells[12][2]='999';
 const sh={cells,merges:[[0,0,6,0],[7,0,13,0],[14,0,16,0]]},matrix=m.parseMatrix([sh]);
 for(const kind of ['materials','arrivals']){
  assert.deepEqual(m.parseRequest([sh],kind),{matrix});
 }
 assert.deepEqual(m.parseRequest([mat],'materials'),{rows:m.parse([mat],'materials')});
 const data={...db,materials:[{id:'m10',code:'0010',name:'میلگرد',spec:'10',unit:'kg'}]};
 assert.throws(()=>m.matrixRows(data,matrix,'net',{}),/سایز/);
 const rows=m.matrixRows(data,matrix,'net',{'10':'m10'});assert.equal(rows.length,9);assert.equal(rows.reduce((s,r)=>s+r.qty,0),18);
 const waste=m.matrixRows(data,matrix,'waste',{'10':'m10'});assert.equal(waste.length,3);assert.deepEqual(waste.map(r=>r.dmMatrixSource.cell),['C7','C14','C17']);assert.equal(waste.reduce((s,r)=>s+r.qty,0),31.5);
 const meta={no:'QA-01',date:'1405/09/26',destination:'آزمایش',hash:'h',fileName:'qa.xlsx'},out=m.prepareMatrix(data,matrix,'net',{'10':'m10'},meta,()=> 'o');
 assert.equal(out.orders.length,1);assert.equal(out.arrivals.length,0);assert.equal(out.usages.length,0);assert.equal(data.orders.length,0);
 assert.throws(()=>m.prepareMatrix(out,matrix,'waste',{'10':'m10'},{...meta,no:'QA-02'},()=> 'o2'),/تکراری/);
 assert.throws(()=>m.parseMatrix([{...sh,merges:[]}]),/ادغام/);
});
