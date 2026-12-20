import test from 'node:test';
import assert from 'node:assert/strict';
import engine from '../shared/statement-finance.cjs';
const U={parseNum:v=>Number(v||0),round:(n,d=0)=>Math.round(n*10**d)/10**d},m=engine.createStatementFinance(U);
const c={id:'c',items:[{id:'i',price:1000,qty:100}],pay:{retentionPct:10,advance:1000,advanceRecoveryPct:20,vatPct:10}};
const st=(id,seq,qty,status='approved')=>({id,contractId:'c',seq,no:seq,status,riz:[{itemId:'i',count:qty}],deductions:{}});
test('explicit zero dimensions do not turn into one',()=>{
 assert.equal(m.rizQty({count:3,len:0}),0);assert.equal(m.rizQty({count:3,coef:0}),0);assert.equal(m.rizQty({count:3,len:''}),3);assert.equal(m.rizQty({}),0);
});
test('period amount equals cumulative minus prior, advance recovery capped, draft excluded from approved KPI',()=>{
 const a=st('a',1,4),b=st('b',2,3),d=st('d',3,2,'draft'),all=[a,b,d],r=m.calc(c,b,all);
 assert.deepEqual([r.prevGross,r.grossApproved,r.cumGross,r.periodAmount,r.advanceRecovery,r.retention,r.net,r.vat,r.payable],[4000,3000,7000,3000,200,300,2500,250,2750]);
 assert.equal(m.calc(c,d,all).advanceRecovery,0);
 assert.deepEqual(m.cumulative(c,all),{approved:7000,claimed:9000,proposed:9000,count:3,approvedCount:2,lastDate:''});
});
test('sum of rounded period claims matches cumulative and signed deductions are not invented',()=>{
 const contract={...c,items:[{id:'i',price:3,qty:100}],pay:{}},a=st('a',1,.5),b=st('b',2,.5),r=m.calc(contract,b,[a,b]);assert.deepEqual([r.prevGross,r.grossApproved,r.cumGross,r.periodAmount],[2,2,4,2]);
});

test('quantity addendum respects locked periods and original prices',()=>{
 const a=m.amendment(c,c.items[0],[st('s',1,10),st('t',2,3,'draft')],-10);
 const next={...c,addenda:[{amountDelta:1},a]};
 assert.equal(a.amountDelta,-10000);
 assert.equal(m.period(next,st('s',1,10))[0].contractQty,100);
 assert.equal(m.period(next,st('t',2,3))[0].contractAmount,90000);
 assert.throws(()=>m.amendment(next,c.items[0],[st('s',1,10)],-91));
});
