import test from 'node:test';
import assert from 'node:assert/strict';
import xlsx from '../shared/exact-xlsx.cjs';
import geometry from '../shared/exact-geometry.cjs';
import catalog from '../shared/exact-models.cjs';
import project from '../shared/exact-project.cjs';
test('OOXML contains two sheets, numeric quantities, inline text and central directory',()=>{
 const b=Buffer.from(xlsx.buildExactXlsx([{name:'متره',rows:[['شرح','وزن'],['=2+2 & <',12.5]]},{name:'خلاصه',rows:[['مقدار'],[20]]}]));
 let pos=0;const files=new Map();while(b.readUInt32LE(pos)===0x04034b50){const n=b.readUInt16LE(pos+26),l=b.readUInt32LE(pos+18),name=b.subarray(pos+30,pos+30+n).toString();files.set(name,b.subarray(pos+30+n,pos+30+n+l).toString());pos+=30+n+l}
 assert.equal(files.size,6);assert.equal(b.readUInt32LE(pos),0x02014b50);assert.equal(b.readUInt32LE(b.length-22),0x06054b50);
 const sheet=files.get('xl/worksheets/sheet1.xml');assert.ok(sheet.includes('=2+2 &amp; &lt;'));assert.ok(sheet.includes('<v>12.5</v>'));assert.ok(!sheet.includes('<f>'));assert.ok(files.has('xl/worksheets/sheet2.xml'));
 assert.ok(sheet.includes('workbookViewId="0"'));assert.ok(files.get('xl/workbook.xml').includes('<bookViews><workbookView/></bookViews>'));
});
test('steel totals separate diameter and kg/m',()=>{
 const pt=project.createProjectTools(geometry.createExactEngine(),catalog);
 const r={model:'waffle',method:'bar',label:'mesh',member:'A',mark:'1',shape:'straight',reference:'S1',source:'site',unit:'kg',count:2,waste:0,data:{diameter:16,cut:2,mass:0}};
 const p=pt.parse({version:1,name:'test',rows:[r,{...r,data:{...r.data,diameter:12}},{...r,data:{...r.data,mass:1.6}}]});assert.equal(pt.totals(p.rows).length,3);assert.equal(pt.table(p).length,4);
});

test('bounded width handles empty, ragged and 150002 rows',()=>{assert.equal(xlsx.matrixWidth([]),1);assert.equal(xlsx.matrixWidth([[1,2]]),2);assert.equal(xlsx.matrixWidth([[],[1],[1,2,3]]),3);assert.equal(xlsx.matrixWidth(Array.from({length:150002},(_,i)=>i===150001?Array(33):[1])),33)});
test('total report enforces existing row limit and applies font at generation, no second Office package pass',async()=>{
 const {validateRows,buildTotalReport}= (await import('../shared/total-report-xlsx.cjs')).default;
 const row=Array(33).fill('');assert.throws(()=>validateRows([]));assert.throws(()=>validateRows(Array(160001).fill(row)));assert.doesNotThrow(()=>validateRows(Array(160000).fill(row)));assert.throws(()=>validateRows([row,[NaN]]));
 const data=[row.map((_,i)=>'column '+i),row.map((_,i)=>i===29?700000:'')],bytes=Buffer.from(buildTotalReport(data,'B Nazanin'));
 assert.ok(bytes.includes(Buffer.from('dimension ref="A1:AG2"')));assert.ok(bytes.includes(Buffer.from('<c r="AD2"')));assert.ok(bytes.includes(Buffer.from('<v>700000</v>')));assert.ok(bytes.includes(Buffer.from('<name val="B Nazanin"/>')));
});
