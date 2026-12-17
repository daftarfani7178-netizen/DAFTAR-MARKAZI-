import test from 'node:test';
import assert from 'node:assert/strict';
import engine from '../shared/warehouse-balance.cjs';
const U={norm:v=>String(v).trim().toLowerCase(),toEn:v=>String(v).replace(/[۰-۹]/g,x=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(x))),parseNum:Number,round:(n,d)=>Number(n.toFixed(d)),jJDN:v=>Number(v)};
const b=engine.createWarehouseBalance(U);
const item=(unit,qty,code='۰۰۱')=>({code,name:'میلگرد',spec:'16',unit,qty});
const db={materials:[item('کیلوگرم',0)],orders:[{items:[item('کیلوگرم',100),item('تن',2)]}],arrivals:[{items:[item('کیلوگرم',60),item('تن',1)]}],usages:[item('کیلوگرم',10),item('تن',0.25)]};
test('mixed unit stock stays separate with identical material code',()=>{
 const rows=b.rows(db);assert.equal(rows.length,2);
 const kg=rows.find(r=>r.unit==='کیلوگرم'),t=rows.find(r=>r.unit==='تن');
 assert.deepEqual([kg.ordered,kg.arrived,kg.consumed,kg.onSite,kg.remaining],[100,60,10,50,40]);
 assert.deepEqual([t.ordered,t.arrived,t.consumed,t.onSite,t.remaining],[2,1,.25,.75,1]);
 assert.equal(b.stock(db,'میلگرد','16','001','تن'),.75);
 assert.equal(b.stock(db,'میلگرد','16','001','کیلوگرم'),50);
 assert.equal(b.stock(db,'میلگرد','16','001'),null);
 assert.equal(b.stock(db,'میلگرد','16','1','کیلوگرم'),0,'leading zero identity is preserved');
});
test('missing units, different codes and unnamed-code specifications do not contaminate stock',()=>{
 const d={materials:[],orders:[],arrivals:[{items:[item('',500),item('کیلوگرم',20,'1'),{...item('کیلوگرم',3,''),spec:'18'},{...item('کیلوگرم',4,''),spec:'16'}]}],usages:[]};
 assert.equal(b.rows(d).length,4);assert.equal(b.stock(d,'میلگرد','16','001','کیلوگرم'),0);
 assert.equal(b.stock(d,'میلگرد','18','','کیلوگرم'),3);assert.equal(b.stock(d,'میلگرد','16','','کیلوگرم'),4);
 assert.equal(b.stock(d,'میلگرد','16','001',''),null);
});
