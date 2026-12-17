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
 const b=m.prepare(a,'arrivals',r,{date:'1405/09/26',hash:'h',fileName:'x.xlsx'},()=> 'a');assert.equal(b.arrivals[0].items[0].unit,'تن');
 assert.throws(()=>m.prepare(b,'arrivals',r,{date:'1405/09/26',hash:'h'},()=> 'b'),/قبلاً/);
});
test('reject incomplete, formula and ambiguous imports rather than guessing',()=>{
 assert.throws(()=>m.parse([{cells:[['code','name'],['1','میلگرد']]}],'materials'));
 assert.throws(()=>m.parse([mat,mat],'materials'));
 assert.throws(()=>m.parse([{cells:[['code','name','unit','qty'],['001','میلگرد','kg','=1+2']]}],'arrivals'));
 assert.throws(()=>m.parse([{cells:[['code','name','unit'],['001','میلگرد','kg'],['۰۰۱','میلگرد','kg']]}],'materials'));
});
