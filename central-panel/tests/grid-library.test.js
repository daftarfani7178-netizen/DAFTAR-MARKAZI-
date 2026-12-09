import test from 'node:test';import assert from 'node:assert/strict';import core from '../shared/grid-core.cjs';import library from '../shared/takeoff-library.cjs';
const g=core.createGrid(),lib=library.createTakeoffLibrary(g);
test('copy formula respects relative and absolute references and quoted text',()=>assert.equal(g.shiftFormula('=$B$2*C2+"A1"',2,1),'=$B$2*D4+"A1"'));
test('structural edits move formulas, shrink ranges, and reject unsupported cross-sheet references',()=>{
 const s=g.sheet();s.cells=[['2','=$A$1*2'],['3','=SUM(A1:A2)'],['4','=A2']];
 const inserted=g.structure(s,'row',0,false);assert.equal(inserted.cells[1][1],'=$A$2*2');
 const removed=g.structure(s,'row',1,true);assert.equal(removed.cells[1][1],'=#REF!');assert.equal(g.evaluate(removed)(0,1),4);
 const range=g.structure(s,'row',0,true);assert.equal(range.cells[0][1],'=SUM(A1:A1)');
 s.cells[0][0]='=Other!A1';assert.throws(()=>g.structure(s,'row',0,true));
});
test('versioned library keeps independent snapshots and rejects empty weight',()=>{const w={project:'P',title:'T',sheets:[g.sheet()]};const sum={rows:[{diameter:16,kg:100,orderKg:105}],errors:[]};const a=lib.snapshot(w,'exact',sum,'abcde-12345',1,'2026-12-08');const b=lib.snapshot(w,'exact',sum,'abcde-12345',2,'2026-12-08');assert.equal(lib.validateRecords(lib.append([a],b)).length,2);assert.throws(()=>lib.append([a],a));assert.throws(()=>lib.snapshot(w,'exact',{rows:[],errors:[]},'abcde-12345',1,'2026-12-08'))});
test('order and statement drafts link quantities to their takeoff versions',()=>{
 const records=[{id:'takeoff-01',revision:1},{id:'takeoff-02',revision:2}],line={takeoffId:'takeoff-01',revision:1,diameter:16,unit:'kg',amount:20,orderId:'ABC'};
 const input=[line,{...line,takeoffId:'takeoff-02',revision:2},{...line,orderId:'XYZ'}];
 assert.equal(lib.allocations(input,records,'order').length,3);assert.throws(()=>lib.allocations([...input,line],records,'order'),/تکراری/);
 const statement={...line,statementId:'S1',contractId:'C1',contractorId:'P1',period:'2026-12',previous:20,current:14};
 assert.equal(lib.allocations([statement],records,'statement')[0].cumulative,34);
 assert.throws(()=>lib.allocations([{...statement,statementId:'S2'},statement],records,'statement'),/تکراری/);
 assert.deepEqual(lib.orderBalance({...records[0],summary:[{diameter:16,orderKg:50}]},input,records),[{diameter:16,requiredKg:50,assignedKg:40,remainingKg:10,excessKg:0}]);
});

test('exact table draft saves without weight mapping but cannot be used for order balance',()=>{const w={project:'P',title:'T',sheets:[g.sheet()]};const r=lib.snapshot(w,'exact',{rows:[],errors:[],pending:true},'draft-123456',1,'2026-12-08');assert.equal(lib.validateRecords([r])[0].summaryPending,true);assert.throws(()=>lib.orderBalance(r,[],[r]));assert.throws(()=>lib.snapshot(w,'quick',{rows:[],pending:true},'draft-123456',1,'2026-12-08'));});

test('30-sheet capacity keeps every empty sheet at 30 by 12',()=>{const sheets=Array.from({length:30},(_,i)=>g.sheet('Sheet '+i)),w=lib.workbook({sheets});assert.equal(w.sheets.length,30);assert.ok(w.sheets.every(s=>s.cells.length===30&&s.cells[0].length===12));assert.throws(()=>lib.workbook({sheets:[...sheets,g.sheet('Extra')]}))});
