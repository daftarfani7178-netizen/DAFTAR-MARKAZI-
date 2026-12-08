import test from 'node:test';import assert from 'node:assert/strict';import grid from '../shared/grid-core.cjs';import exportGrid from '../desktop/grid-export.cjs';import xlsx from '../shared/exact-xlsx.cjs';
test('grid export keeps formulas, Persian numeric values, merges, format, paper and summary',()=>{
 const g=grid.createGrid(),s=g.sheet('لیستوفر');s.cells=[['عنوان','','وزن'],['16','۲٫۵','=A2*B2']];s.merges=[[0,0,0,1]];s.styles={'0,0':{bold:true,fill:'#eef0ff',font:'Calibri'},'1,2':{format:'number',decimals:3,align:'right'}};s.rtl=true;
 const raw={workbook:{project:'P',title:'T',sheets:[s]},summary:[{diameter:16,kg:40,orderKg:42}],paper:'A3',orientation:'portrait'};
 const sheets=exportGrid.exportSheets(raw).out;assert.equal(sheets[0].rows[1][1],2.5);assert.equal(sheets[0].rows[1][2],40);
 const b=Buffer.from(xlsx.buildExactXlsx(sheets));let p=0;const files={};while(b.readUInt32LE(p)===0x04034b50){const n=b.readUInt16LE(p+26),l=b.readUInt32LE(p+18);files[b.subarray(p+30,p+30+n).toString()]=b.subarray(p+30+n,p+30+n+l).toString();p+=30+n+l}
 assert.ok(files['xl/worksheets/sheet1.xml'].includes('<f>A2*B2</f><v>40</v>'));assert.ok(files['xl/worksheets/sheet1.xml'].includes('ref="A1:B1"'));assert.ok(files['xl/worksheets/sheet1.xml'].includes('paperSize="8" orientation="portrait"'));assert.ok(files['xl/styles.xml'].includes('Calibri'));assert.ok(files['xl/worksheets/sheet2.xml']);assert.ok(exportGrid.renderGridPdf(raw).includes('colspan="2"'));
});
test('range export retains empty extent and shape references and rejects partial merges',()=>{
 const g=grid.createGrid(),s=g.sheet('Range');s.cells=[['outside','',''],['001','=1+2',''],['title','','']];s.merges=[[2,0,2,1]];s.figures={'1,0':[{name:'Bar C',handle:'9A',drawing:'sample.dwg'}]};
 const raw={workbook:{sheets:[s]},sheets:['Range'],range:['A2','C3']};
 const {out}=exportGrid.exportSheets(raw);assert.deepEqual(out[0].rows,[['001',3,''],['title','','']]);assert.deepEqual(out[0].formulas,{});assert.deepEqual(out[0].merges,[[1,0,1,1]]);assert.deepEqual(out[1].rows[1],['Range','A1','A2','Bar C','9A','sample.dwg']);
 assert.throws(()=>exportGrid.exportSheets({...raw,range:['B2','C3']}),/ادغام/);
});
