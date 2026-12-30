'use strict';
// Measure report projection only. Source rows already reside in memory.
const assert=require('node:assert/strict');
const {report}=require('../desktop/management-reports.cjs');
const rows=Array.from({length:150013},(_,i)=>({id:'p',title:'کالا '+i,qty:i,unit:'kg',type:'رسید'}));
const team={handle(op,consume){
 if(op==='list')return {projects:[{id:'p',name:'پروژه'}],users:[],tasks:[]};
 if(op==='reports')return {projects:[]};
 if(op==='documents')return [];
 if(op==='quality')return {records:[]};
 if(op==='extra'){
  if(typeof consume==='function'){for(const row of rows)consume(row);return {rows:[],warnings:[]}}
  return {rows,warnings:[]};
 }
 throw Error(op);
}};
async function run(){
 global.gc?.();const start=process.memoryUsage().heapUsed,when=performance.now();
 if(!process.argv.includes('--filtered')){
 const result=await report(team,{offset:150000},'page');
 const duration=performance.now()-when;
 global.gc?.();
 console.log(JSON.stringify({ms:Math.round(duration),retainedBytes:process.memoryUsage().heapUsed-start,page:result.rows.length,total:result.total,allocated:result.all?.length||0}));
 assert.equal(result.total,150013);assert.equal(result.rows.length,13);
 assert.equal(result.rows.at(-1)[7],150012);
 assert(!result.all,'Preview allocated the full export');
 }
 const matches=rows.filter(item=>item.title.includes('15000'));
 const filtered=await report(team,{query:'کالا ۱۵۰۰۰',columns:[7,8],offset:3},'page');
 assert.deepEqual(filtered.rows[0],[matches[3].qty,'kg']);
 await assert.rejects(report(team,{},'export'),/۱۰۰/);
 const short=await report(team,{query:'کالا ۱۵۰۰۰',columns:[7,8]},'export');
 assert.equal(short.total,matches.length);assert.equal(short.all.length,matches.length);console.log('Filtered offset, export limits and results OK');
}
run().catch(e=>{console.error(e.message.slice(0,120));process.exitCode=1});
