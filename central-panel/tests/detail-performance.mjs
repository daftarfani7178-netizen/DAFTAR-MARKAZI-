// Synthetic data only. Run explicitly using node tests/detail-performance.mjs.
import {blank,measure,totals,approve,report} from '../src/modules/detail-model.js';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import storage from '../desktop/grid-storage.cjs';
import excel from '../shared/exact-xlsx.cjs';
import assert from 'node:assert/strict';
const key='dm-detail-v1',store=storage.createGridStorage(mkdtempSync(join(tmpdir(),'dm-perf-')));
for(const size of [1000,10000,50000]){
 const metrics={size};
 function time(k,f){const t=performance.now(),out=f();metrics[k]=Math.round(performance.now()-t);return out}
 const rows=Array.from({length:size},(_,i)=>{
  const r={...blank(),l:'6',h:'3',w:'4',desc:i%2?'دیوار':'کف',method:i%2?'wall':'floor',code:String(i%12),block:String(i%4),floor:String(i%25),unit:String(i%8)};
  if(i%2)r.cuts=[{...blank(r),desc:'در',l:'۱',h:'۲',n:'۲'}];return r;
 });
 const sum=time('calc',()=>rows.reduce((n,x)=>n+measure(x).net,0));
 assert.equal(sum,size*19);
 time('aggregate',()=>totals(rows,['block','floor','unit']));
 time('filter',()=>rows.filter(x=>x.floor==='4'));
 time('sort',()=>rows.slice().sort((a,b)=>a.unit.localeCompare(b.unit)));
 const p=approve({history:[],draft:rows},0);rows[0].l='7';const project=approve({...p,draft:rows},1);
 time('save',()=>store.handle({op:'set',key,value:JSON.stringify({version:1,projects:[project]})}));
 time('load',()=>JSON.parse(store.handle({op:'get',key})));
 const data=time('report',()=>report('QA','R2',rows,['block','floor']));
 if(size===1000)time('xlsx',()=>excel.buildExactXlsx([{name:'QA',report:true,rows:data}]));
 metrics.rssMiB=Math.round(process.memoryUsage().rss/1048576);console.log(JSON.stringify(metrics));
 store.handle({op:'remove',key});
}
