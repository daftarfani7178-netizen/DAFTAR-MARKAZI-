import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,duplicate,measure,validate,approve,report,totals,compare} from '../src/modules/detail-model.js';
import {CATALOG} from '../src/modules/total-takeoff-model.js';
import {family} from '../src/modules/takeoff-catalog.js';
import session from '../desktop/total-cad-session.cjs';
import xlsx from '../shared/exact-xlsx.cjs';
const row=(method='wall',props={})=>({...blank(),code:'F1',desc:'اندود',method,l:'20',h:'3',w:'4',...props});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
for(const [kind,inputs,expected] of [
 ['floor',{l:5,w:4},20],['volume',{l:5,w:4,h:2},40],['wall',{l:'۵۰۰',h:'۳۰۰',scale:'cm',n:3,factor:2},90],
 ['line',{l:5200,scale:'mm',n:2},10.4],['area',{a:200000,scale:'cm'},20],['mass',{l:3,k:2.5},7.5],
 ['weight',{k:300},300],['count',{n:13},13]
])test('Typed measurement '+kind,()=>near(measure(row(kind,inputs)).net,expected));
test('Door pair, window and repeated openings retain a parent',()=>{
 const r=row();
 r.cuts.push({...blank(r),desc:'در',l:'.9',h:'2.1',n:2});near(measure(r).net,56.22);
 r.cuts.push({...blank(r),desc:'پنجره',l:2,h:1.2},{...blank(r),desc:'بازشو',l:'.5',h:'.5',n:2});
 near(measure(r).net,53.32);
 const b=duplicate(r);assert.notEqual(r.id,b.id);assert.equal(b.cuts[0].parent,b.id);
 b.cuts[0].scope='each';b.n=3;near(measure(b).deducted,14.24);
 b.cuts[0].scope='some';b.cuts[0].times=2;near(measure(b).deducted,10.46);
 b.cuts[0].times=4;assert.throws(()=>measure(b));near(measure(r).deducted,6.68);
 const rows=report('QA','R1',[r],[]);assert.ok(rows.every(x=>x.length===33));assert.equal(rows[2][12],r.id);
 near(rows[1][29],53.32);assert.ok(xlsx.buildExactXlsx([{name:'QA',report:true,rows}]).length>1000);
});
test('Invalid units, negative nets, orphan or duplicated IDs are rejected',()=>{
 const r=row();assert.throws(()=>validate([r,r]));assert.throws(()=>measure(row('mass')));
 r.cuts=[{...blank(r),desc:'X',l:90,h:1}];assert.throws(()=>measure(r));
 r.cuts[0].l=2;r.cuts[0].method='line';assert.throws(()=>measure(r));
 r.cuts[0].method='wall';r.cuts[0].parent='unknown';assert.throws(()=>measure(r));
});
test('Project revision snapshots survive JSON round-trip and preserve changed, deleted and added rows',()=>{
 const r=row(),s=approve({history:[],draft:[r,duplicate(r)]},0);
 assert.throws(()=>approve(s,1));r.l=7;assert.equal(s.history[0].rows[0].l,'20');
 const draft=[r,row('line')];assert.deepEqual(compare(draft,s.history[0].rows).map(c=>c[0]),['ویرایش','افزوده','حذف']);
 const next=JSON.parse(JSON.stringify(approve({...s,draft},1)));assert.equal(next.history.length,2);
 assert.throws(()=>approve({...next,draft},1));assert.throws(()=>approve({...next,draft},2));
});
test('Location totals respect units, materials and rules at scale',()=>{
 const rows=Array.from({length:10000},(_,i)=>row('line',{l:5,unit:String(i%10),floor:String(i%5)}));
 assert.equal(totals(rows,['unit']).length,10);near(totals(rows)[0].net,50000);
 assert.equal(totals([...rows,row('area',{a:2}),row('line',{rule:'Q'}),row('line',{material:'PVC'})]).length,4);
});
test('Area routing rechecks preselection, rejects drawing changes and consumes tokens once',async()=>{
 const calls=[],data={status:'done',candidates:[{handle:'FF',area:20}],drawing:'Area.dwg',documentId:'A'.repeat(64),selection:'b'.repeat(64),value:20,unit:'m²',preselected:true};
 const api=session.createTotalCadSession({read:async opts=>{calls.push(opts);return {...data}},cancel(){}});
 const p=await api.preview({mode:'area'});assert.equal(calls[0].pick,true);assert.equal(p.source.parts[0].area,20);
 data.documentId='B'.repeat(64);assert.equal((await api.verify(p.token)).code,'SELECTION_CHANGED');assert.equal(calls[1].directCurrent,true);
 assert.equal((await api.verify(p.token)).code,'STALE_SELECTION');
 data.preselected=false;const q=await api.preview({mode:'area'});assert.equal((await api.verify(q.token)).status,'ready');assert.deepEqual(calls.at(-1).selected.handles,['FF']);
});
test('Calculator families preserve search across all four disciplines',()=>assert.ok(CATALOG.every(x=>family(x))));
