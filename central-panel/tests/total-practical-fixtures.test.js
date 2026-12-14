import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import kit from './total-practical-fixtures.cjs';
test('synthetic CAD fixture contains only named, independent, metric reference entities',()=>{
 const d=kit.cadDxf().toString('ascii'),pairs=d.trim().split(/\r?\n/);assert.equal(pairs.length%2,0);
 assert.match(d,/AC1009/);assert.doesNotMatch(d,/APPLOAD|LISP|XREF/i);
 assert.equal((d.match(/\r\n0\r\nCIRCLE\r\n/g)||[]).length,2);assert.equal((d.match(/\r\n0\r\nPOLYLINE\r\n/g)||[]).length,4);assert.equal((d.match(/\r\n0\r\nLINE\r\n/g)||[]).length,1);
 assert.equal((d.match(/\r\n42\r\n1\r\n/g)||[]).length,2);
 for(const g of kit.geometry)assert.ok(d.includes(g.layer));
 assert.equal(kit.expected.unitlessScale,.001);assert.equal(kit.expected.combinedCircles,5*Math.PI);assert.equal(kit.expected.hatchNet,26);
});
test('acceptance preparation writes isolated fixture and independent expected values, no production paths',async()=>{
 const {dir,result}=await kit.prepare();try{assert.equal(path.basename(dir).startsWith('dm-total-practical-'),true);assert.equal(result.fixtureOnly,true);assert.equal(result.excel.status,'NOT RUN');assert.deepEqual(await fs.readFile(result.geometryFile),kit.cadDxf());assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir,'expected.json'),'utf8')),result)}finally{await fs.rm(dir,{recursive:true,force:true})}
});
test('native Excel probe is read-only, refuses busy Office, verifies every reference cell',async()=>{
 const file='synthetic-report.xlsx';let calls=0;
 const execute=async(exe,args,options)=>{calls++;assert.equal(options.env.DM_QA_BOOK,file);const script=Buffer.from(args.at(-1),'base64').toString('utf16le');assert.match(script,/AutomationSecurity=3/);assert.match(script,/Workbooks.Open\(\$env:DM_QA_BOOK,0,\$true\)/);assert.match(script,/Close\(\$false\)/);assert.doesNotMatch(script,/Stop-Process|GetActiveObject/);return JSON.stringify({rows:150002,columns:33,firstNet:14,totalNet:700000,readOnly:true})};
 assert.equal((await kit.nativeExcel(file,{platform:'win32',execute})).status,'PASS');assert.equal(calls,1);
 assert.equal((await kit.nativeExcel(file,{platform:'win32',execute:async()=> 'OFFICE_BUSY'})).status,'NOT TESTED');
 assert.equal((await kit.nativeExcel(file,{platform:'linux',execute})).status,'NOT TESTED');
 await assert.rejects(()=>kit.nativeExcel(file,{platform:'win32',execute:async()=>JSON.stringify({rows:150002,columns:33,firstNet:14,totalNet:699999,readOnly:true})}));
});
