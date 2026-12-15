import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {exportSheets} from '../desktop/grid-export.cjs';
test('export flags actual formula errors, preserves formula-looking text and reports source addresses',()=>{
 const workbook={sheets:[{name:'QA',cells:[['=1/0','=#REF!','=1/0','12'],['=۱+۲','x','','']],styles:{'0,2':{format:'text'}}}],active:0};
 const s=exportSheets({workbook}).out[0];
 assert.equal(s.formulaErrors.count,2);assert.ok(s.formulaErrors.examples.includes('QA!A1 #DIV/0!'));assert.equal(s.formulas['1,0'],'1+2');assert.equal(s.rows[0][2],'=1/0');
 const range=exportSheets({workbook,sheets:['QA'],range:['B1','C1'],unified:true}).out[0];
 assert.equal(range.formulaErrors.count,1);assert.ok(range.formulaErrors.examples[0].startsWith('QA!B1'));
});
test('offline warehouse failed writes never report saved and retry keeps single record',async()=>{
 const code=fs.readFileSync(new URL('../../2-انبار/app/js/store.js',import.meta.url),'utf8');
 let disk=null,fail=true,seq=0;
 const win={U:{uid:()=>String(++seq)}};
 vm.runInNewContext(code,{window:win,fetch:()=>Promise.reject(Error('offline')),localStorage:{getItem:()=>disk,setItem:(_k,v)=>{if(fail)throw Error('quota');disk=v}},setTimeout,clearTimeout});
 await new Promise(resolve=>win.Store.init(resolve));
 const entry={id:'same',no:'1'};win.Store.upsert('orders',entry);
 assert.equal(win.Store.saveState(),'error');assert.equal(disk,null);assert.equal(win.Store.getColl('orders').length,1);
 fail=false;win.Store.upsert('orders',entry);
 assert.equal(win.Store.saveState(),'saved');assert.equal(JSON.parse(disk).orders.length,1);
});
