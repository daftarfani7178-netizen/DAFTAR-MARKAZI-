import test from 'node:test';import assert from 'node:assert/strict';import grid from '../shared/grid-core.cjs';import reports from '../shared/rebar-reports.cjs';
const g=grid.createGrid(),r=reports.createRebarReports(g);
const make=(cells,name='لیستوفر')=>g.validateSheet({...g.sheet(name),cells});
test('automatic totals for explicit Persian diameter and total kg columns, ignoring final total row',()=>{
 const s=make([['پوز','قطر mm','وزن کل kg'],['001','Ø16','12.5'],['002','16','7.5'],['003','12','4'],['جمع کل','','24']]);
 const x=r.summarize({sheets:[s]});assert.deepEqual(x.rows.map(a=>[a.diameter,a.kg]),[[12,4],[16,20]]);assert.equal(x.pending,false);
});
test('length and count compute kg, ton converts to kg, and ambiguous units are rejected',()=>{
 const s=make([['diameter mm','cut length m','quantity'],['16','2','3']]);assert.ok(Math.abs(r.summarize({sheets:[s]}).rows[0].kg-Math.PI*.016**2/4*7850*6)<1e-9);
 const t=make([['قطر mm','وزن کل تن'],['12','0.5']],'B');assert.equal(r.summarize({sheets:[t]}).rows[0].kg,500);
 const bad=make([['قطر','وزن'],['16','7']],'C');const mixed=r.summarize({sheets:[t,bad]});assert.equal(mixed.pending,true);assert.equal(mixed.rows.length,0);
 assert.equal(r.summarize({sheets:[t,bad],mapping:{C:{include:false}}}).rows[0].kg,500);
});
test('quick report retains actual detailed rows, auxiliary data, and full numeric precision in one workbook',()=>{
 const data={t:{id:'test',name:'سقف'},totalArea:10,waste:0,totals:{total:7.123456789,len:3,m2:.7},rows:[{name:'شبکه',size:16,method:'bar',m2:.7,total:7.123456789,lenTotal:3}],bySize:[{size:16,total:7.123456789,lenTotal:3}],auxRows:[]};
 const b=r.quickBook(data,{}, {bar:'میلگرد'},'P','T');assert.equal(b.workbook.sheets.length,1);assert.ok(b.workbook.sheets[0].cells.some(row=>row.includes('شبکه')));assert.equal(b.summary.rows[0].kg,7.123456789);assert.ok(b.workbook.quickSnapshot.reportRows.some(row=>row.includes(7.123456789)));
});

test('unit mass must not be mistaken for total weight and a total label in the diameter column is excluded',()=>{const a=make([['قطر mm','وزن واحد kg'],['16','5']]);assert.equal(r.summarize({sheets:[a]}).pending,true);const b=make([['قطر mm','وزن کل kg'],['16','5'],['جمع کل','5']]);assert.equal(r.summarize({sheets:[b]}).rows[0].kg,5)});

test('AFTER size columns and merged total labels are interpreted without manual mapping',()=>{const s=make([['Pos','سایز میلگرد','طول','تعداد','T12','T16','T28','T32'],['1','T12','1.2','10','12','','',''],['2','T16','2','3','','6','',''],['طول کل (متر طول)','','','','12','6','0','0'],['وزن واحد(کیلوگرم)','','','','0.888','1.578','4.834','6.313'],['وزن کل به تفکیک سایز(کیلوگرم)','','','','10.656','9.468','0','0'],['وزن کل(کیلوگرم)','','','','20.124 Kg.','','','']]);s.merges=[[3,0,3,3],[4,0,4,3],[5,0,5,3],[6,0,6,3],[6,4,6,7]];const v=r.summarize({sheets:[s]});assert.equal(v.pending,false);assert.deepEqual(v.rows.map(x=>[x.diameter,x.kg,x.pieces]),[[12,10.656,10],[16,9.468,3],[28,0,0],[32,0,0]]);const total=r.sumRows(v.rows).at(-1);assert.deepEqual(total.slice(0,3),['جمع کل',13,18]);assert.ok(Math.abs(total[3]-20.124)<1e-9);s.cells[5][4]='999';assert.equal(r.summarize({sheets:[s]}).pending,true)});

test('multiple AFTER blocks in one sheet aggregate independently without double counting footer rows',()=>{
 const a=[['Pos','سایز میلگرد','تعداد','T12','T16'],['1','T12','10','12',''],['طول کل (متر طول)','','','12','0'],['وزن واحد(کیلوگرم)','','','0.888','1.578'],['وزن کل به تفکیک سایز(کیلوگرم)','','','10.656','0'],['وزن کل(کیلوگرم)','','','11 Kg.','']];
 const b=[['Pos','سایز میلگرد','تعداد','T12','T16'],['1','T16','3','','6'],['طول کل (متر طول)','','','0','6'],['وزن واحد(کیلوگرم)','','','0.888','1.578'],['وزن کل به تفکیک سایز(کیلوگرم)','','','0','9.468'],['وزن کل(کیلوگرم)','','','9 Kg.','']];
 const v=r.summarize({sheets:[make([...a,[],...b])]});assert.equal(v.pending,false);assert.deepEqual(v.rows.map(x=>[x.diameter,x.kg,x.pieces]),[[12,10.656,10],[16,9.468,3]]);
 const wrong=make(a.map(row=>row.slice()));wrong.cells[5][3]='12 Kg.';assert.equal(r.summarize({sheets:[wrong]}).pending,true);
});

test('an AFTER detail row accepts an unprefixed numeric bar diameter',()=>{
 const s=make([
  ['Pos','سایز میلگرد','تعداد','T12'],
  ['1','12','10','12'],
  ['طول کل (متر طول)','','','12'],
  ['وزن واحد(کیلوگرم)','','','0.888'],
  ['وزن کل به تفکیک سایز(کیلوگرم)','','','10.656']
 ]);
 const v=r.summarize({sheets:[s]});
 assert.equal(v.pending,false);
 assert.deepEqual(v.rows.map(row=>[row.diameter,row.pieces,row.length,row.kg]),[[12,10,12,10.656]]);
});

test('AutoRebar English CAD tables use Spec., No. and the emitted WEIGTH footer',()=>{
 const s=make([
  ['Pos','Spec.','Shape','L/A','No.','T12','T16'],
  ['1','T12','','1','12','12',''],
  ['2','T16','','2','3','','6'],
  ['TOTAL LENGTH OR AREA (m/m2)','','','','','12','6'],
  ['UNIT WEIGTH (Kg)','','','','','0.888','1.578'],
  ['WEIGTH (Kg)','','','','','10.66','9.47'],
  ['GRAND TOTAL (Kg)','','','','','20 Kg.','']
 ]);
 const result=r.summarize({sheets:[s]});
 assert.equal(result.pending,false);
 assert.deepEqual(result.rows.map(x=>[x.diameter,x.pieces,x.length,x.kg]),[[12,12,12,10.66],[16,3,6,9.47]]);
 s.cells[5][5]='11.66';
 assert.equal(r.summarize({sheets:[s]}).pending,true);
});

test('explicit sheet selection aggregates exact weights only from selected valid sheets',()=>{
 const a=make([['قطر mm','وزن کل kg'],['16','20.125'],['12','2.25']],'A');
 const b=make([['قطر mm','وزن کل kg'],['16','3.375'],['12','1.25']],'B');
 const invalid=make([['unknown','other'],['1','999']],'C');
 const w={sheets:[a,b,invalid]};
 const sum=r.summarize(w,['A','B']);assert.equal(sum.pending,false);
 assert.deepEqual(sum.rows.map(x=>[x.diameter,x.kg]),[[12,3.5],[16,23.5]]);
 assert.equal(r.sumRows(sum.rows).at(-1)[3],27);
 assert.equal(r.summarize(w,['B']).rows.find(x=>x.diameter===16).kg,3.375);
 assert.equal(r.summarize(w,[]).pending,true);
 assert.equal(r.summarize(w,['A','C']).pending,true);
});

test('AFTER summary preserves the validated explicit final weights across blocks, not just a single detail section',()=>{
 const a=[['Pos','سایز میلگرد','تعداد','T12'],['1','12','10','12'],['طول کل (متر طول)','','','12'],['وزن واحد(کیلوگرم)','','','0.888'],['وزن کل به تفکیک سایز(کیلوگرم)','','','10.656'],['وزن کل(کیلوگرم)','','','11 Kg.']];
 const b=a.map(row=>row.slice());b[5][3]='11 Kg.';
 const v=r.summarize({sheets:[make([...a,[],...b])]});assert.equal(v.pending,false);assert.equal(v.totalKg,22);assert.equal(v.declared,true);assert.ok(Math.abs(v.rows[0].kg-21.312)<1e-8);
});

test('independent AFTER summary without detail headers uses explicit size weights and leaves pieces unknown',()=>{
 const s=make([['شرح','T12','T16'],['طول کل (متر طول)','12','6'],['وزن واحد(کیلوگرم)','0.888','1.578'],['وزن کل به تفکیک سایز(کیلوگرم)','10.656','9.468'],['وزن کل(کیلوگرم)','20.124 Kg.','']]);
 const result=r.summarize({sheets:[s]});assert.equal(result.pending,false);assert.equal(result.totalKg,20.124);
 assert.deepEqual(result.rows.map(x=>[x.diameter,x.kg,x.length,x.pieces]),[[12,10.656,12,null],[16,9.468,6,null]]);
 s.cells[3][1]='99';assert.equal(r.summarize({sheets:[s]}).pending,true);
});
test('standalone AFTER summary requires explicit numeric weights, units and unambiguous rows',()=>{
 for(const cells of [
  [['شرح','T12','T16'],['وزن کل به تفکیک سایز(کیلوگرم)','10','']],
  [['شرح','T12','T16'],['وزن کل به تفکیک سایز','10','5']],
  [['شرح','T12','T16'],['unrecognized','2','3'],['وزن کل به تفکیک سایز(کیلوگرم)','10','5']],
  [['شرح','T12','T12'],['وزن کل به تفکیک سایز(کیلوگرم)','10','5']]
 ])assert.equal(r.summarize({sheets:[make(cells)]}).pending,true);
});

test('independent AFTER summary accepts diameter label, English WEIGTH and explicit grand total',()=>{
 const a=make([['قطر','T12','T16'],['طول کل (متر طول)','12','6'],['وزن واحد(کیلوگرم)','0.888','1.578'],['وزن کل به تفکیک سایز(کیلوگرم)','10.656','9.468'],['وزن کل(کیلوگرم)','20.124 Kg.','']]);
 const b=make([['Description','T12','T16'],['TOTAL LENGTH (m)','12','6'],['UNIT WEIGTH (Kg)','0.888','1.578'],['WEIGTH (Kg)','10.66','9.47'],['GRAND TOTAL (Kg)','20 Kg.','']],'English');
 for(const s of [a,b]){const result=r.summarize({sheets:[s]});assert.equal(result.pending,false);assert.equal(result.rows[0].pieces,null)}
 a.cells[4][1]='unknown';assert.equal(r.summarize({sheets:[a]}).pending,true);
});
test('matching independent summary and detail cannot silently double count',()=>{
 const a=make([['قطر mm','وزن کل kg'],['12','10.656'],['16','9.468']],'Detail');
 const b=make([['شرح','T12','T16'],['وزن کل به تفکیک سایز(کیلوگرم)','10.656','9.468']],'Summary');
 const book={sheets:[a,b]};assert.equal(r.summarize(book).pending,true);
 assert.equal(r.summarize(book,['Summary']).pending,false);
 assert.equal(r.summarize(book,['Detail']).pending,false);
 b.cells[1][1]='30';assert.equal(r.summarize(book).pending,false);
});

test('reported real CAD weights reconcile with rounded grand total in reconstructed independent AFTER summary',()=>{
 const s=make([['Description','T12','T16','T18','T22','T28'],['WEIGTH (Kg)','7,217.47','192.20','7,289.10','5,936.97','7,966.43'],['GRAND TOTAL (Kg)','28602 Kg.','','','','']],'Standalone fixture');
 s.merges=[[2,1,2,5]];
 const result=r.summarize({sheets:[s]});
 assert.equal(result.pending,false);assert.equal(result.declared,true);assert.equal(result.totalKg,28602);
 assert.deepEqual(result.rows.map(x=>[x.diameter,x.kg]),[[12,7217.47],[16,192.20],[18,7289.10],[22,5936.97],[28,7966.43]]);
 assert.ok(Math.abs(result.rows.reduce((sum,x)=>sum+x.kg,0)-28602.17)<1e-8);
 s.cells[2][1]='28603 Kg.';assert.equal(r.summarize({sheets:[s]}).pending,true);
});
