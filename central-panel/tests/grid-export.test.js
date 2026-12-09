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

function unpackCadXlsx(bytes){
 const b=Buffer.from(bytes),files=new Map();let p=0;
 while(b.readUInt32LE(p)===0x04034b50){const n=b.readUInt16LE(p+26),len=b.readUInt32LE(p+18),start=p+30+n;files.set(b.subarray(p+30,start).toString(),b.subarray(start,start+len));p=start+len}
 return files;
}
test('compact XLSX prints consecutive AFTER totals together without shrinking tall reports',()=>{
 const g=grid.createGrid(),sheet=g.sheet('AFTER');
 const build=rowCount=>{
  sheet.cells=[['Pos','T12'],...Array.from({length:rowCount},(_,i)=>[String(i+1),'9']),['TOTAL LENGTH (m)','9'],['UNIT WEIGHT (Kg)','0.89'],['WEIGHT (Kg)','8.01'],['GRAND TOTAL (Kg)','8.01']];
  const {out}=exportGrid.exportSheets({unified:true,workbook:{sheets:[sheet]},paper:'A3',orientation:'landscape'});
  return unpackCadXlsx(xlsx.buildExactXlsx(out)).get('xl/worksheets/sheet1.xml').toString();
 };
 assert.match(build(22),/fitToHeight="1"/);
 assert.match(build(75),/fitToHeight="0"/);
});
test('XLSX embeds actual geometry as a PNG with correct cell anchor and preserves values',()=>{
 const g=grid.createGrid(),s=g.sheet('Bars');s.cells=[['001',''],['title','=1+2']];s.merges=[[0,0,0,1]];
 s.figures={'0,0':[{name:'Actual <shape>',handle:'ABC',geometry:{aspect:2,paths:[[[.2,.8],[.5,.2],[.8,.8]]]}}]};
 const {out}=exportGrid.exportSheets({workbook:{sheets:[s]}});
 const f=unpackCadXlsx(xlsx.buildExactXlsx(out));
 const sheet=f.get('xl/worksheets/sheet1.xml').toString(),drawing=f.get('xl/drawings/drawing1.xml').toString();
 assert.ok(sheet.includes('<drawing r:id="rIdDrawing"/>'));assert.ok(sheet.includes('ref="A1:B1"'));assert.ok(sheet.includes('>001</t>'));assert.ok(sheet.includes('<f>1+2</f><v>3</v>'));
 assert.ok(drawing.includes('<xdr:col>0</xdr:col>'));assert.ok(drawing.includes('<xdr:row>0</xdr:row>'));assert.ok(drawing.includes('Actual &lt;shape&gt; ABC'));
 assert.ok(f.get('xl/drawings/_rels/drawing1.xml.rels').toString().includes('../media/cad1.png'));
 const png=f.get('xl/media/cad1.png');assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
 assert.equal(png.readUInt32BE(16),256);assert.equal(png.readUInt32BE(20),128);
 assert.ok(f.get('[Content_Types].xml').toString().includes('ContentType="image/png"'));
});
test('XLSX range export remaps picture anchors and does not fabricate unsupported pictures',()=>{
 const g=grid.createGrid(),s=g.sheet('Bars');s.cells=[['',''],['','001'],['','']];
 s.figures={'1,1':[{name:'A',handle:'1',geometry:{aspect:1,paths:[[[0,0],[1,1]]]}}],'2,1':[{name:'B',handle:'2',warning:'UNSUPPORTED_GEOMETRY'}]};
 const {out}=exportGrid.exportSheets({workbook:{sheets:[s]},sheets:['Bars'],range:['B2','B3']});
 const f=unpackCadXlsx(xlsx.buildExactXlsx(out)),drawing=f.get('xl/drawings/drawing1.xml').toString();
 assert.ok(drawing.includes('<xdr:col>0</xdr:col>'));assert.ok(drawing.includes('<xdr:row>0</xdr:row>'));
 assert.equal([...f.keys()].filter(n=>n.endsWith('.png')).length,1);
 assert.ok(f.get('xl/worksheets/sheet2.xml').toString().includes('UNSUPPORTED_GEOMETRY'));
});

test('unified report uses one worksheet for details, CAD references, metadata and summary, relocates formulas',()=>{
 const g=grid.createGrid(),a=g.sheet('A'),b=g.sheet('B');a.cells=[['16','2','=A1*B1']];b.cells=[['12','4','=A1*B1']];
 a.figures={'0,0':[{name:'Shape',handle:'ABC',geometry:{aspect:1,paths:[[[0,0],[1,1]]]}}]};
 const raw={unified:true,workbook:{project:'P',title:'T',sheets:[a,b]},summary:[{diameter:16,kg:32,orderKg:32},{diameter:12,kg:48,orderKg:48}]};
 const {out}=exportGrid.exportSheets(raw);assert.equal(out.length,1);const s=out[0],ar=s.rows.findIndex(r=>r[0]===16&&r[1]===2),br=s.rows.findIndex(r=>r[0]===12&&r[1]===4);
 assert.equal(s.formulas[ar+',2'],'A'+(ar+1)+'*B'+(ar+1));assert.equal(s.formulas[br+',2'],'A'+(br+1)+'*B'+(br+1));
 assert.equal(s.figures[ar+',0'][0].handle,'ABC');assert.ok(!s.rows.some(r=>r[0]==='خلاصه وزن میلگرد بر اساس قطر'));assert.equal(s.styles[ar+',2'].align,'center');assert.equal(s.styles[ar+',2'].font,'Tahoma');
 const f=unpackCadXlsx(xlsx.buildExactXlsx(out));assert.ok(f.has('xl/worksheets/sheet1.xml'));assert.ok(!f.has('xl/worksheets/sheet2.xml'));assert.match(f.get('xl/styles.xml').toString(),/horizontal="center" vertical="center"/);
 const pdf=exportGrid.renderGridPdf(raw);assert.doesNotMatch(pdf,/خلاصه وزن میلگرد بر اساس قطر/);assert.match(pdf,/ریز متره \| B/);assert.match(pdf,/<polyline points="/);
});

test('wide consolidated PDF splits columns without stretching outside the page, Excel stays single-sheet',()=>{const g=grid.createGrid(),s=g.sheet('Wide');s.cells=[Array.from({length:20},(_,i)=>'ستون '+(i+1))];const raw={unified:true,workbook:{sheets:[s]},summary:[]};const pdf=exportGrid.renderGridPdf(raw);assert.equal((pdf.match(/<section>/g)||[]).length,2);assert.match(pdf,/<col style="width:[0-9.]+%"/);assert.match(pdf,/ستون 20/);assert.equal(exportGrid.exportSheets(raw).out.length,1)});

test('PDF keeps adjacent original AFTER totals in one page-break group',()=>{
 const g=grid.createGrid(),s=g.sheet('AFTER');
 s.cells=[['تعداد','T12'],['10','12'],['طول کل (متر طول)','12'],['وزن واحد(کیلوگرم)','0.888'],
  ['وزن کل به تفکیک سایز(کیلوگرم)','10.656'],['وزن کل(کیلوگرم)','11 Kg.']];
 const pdf=exportGrid.renderGridPdf({unified:true,workbook:{sheets:[s]}});
 const group=pdf.match(/<tbody class="takeoff-totals">([^]*?)<\/tbody>/)?.[1]||'';
 assert.equal((group.match(/<tr>/g)||[]).length,4);
 assert.match(group,/طول کل.*وزن واحد.*وزن کل به تفکیک سایز.*11 Kg\./s);
 assert.match(group,/<td[^>]*dir="auto"[^>]*>11 Kg\.<\/td>/);
 assert.match(pdf,/\.takeoff-totals\{break-inside:avoid\}/);
});

test('PDF keeps the original English CAD footer and its rounded grand total together',()=>{
 const g=grid.createGrid(),s=g.sheet('AutoRebar');
 s.cells=[['Spec.','T12'],['12','12'],['TOTAL LENGTH OR AREA (m/m2)','12'],
  ['UNIT WEIGTH (Kg)','0.888'],['WEIGTH (Kg)','10.66'],['GRAND TOTAL (Kg)','11 Kg.']];
 const pdf=exportGrid.renderGridPdf({unified:true,workbook:{sheets:[s]}});
 const group=pdf.match(/<tbody class="takeoff-totals">([^]*?)<\/tbody>/)?.[1]||'';
 assert.equal((group.match(/<tr>/g)||[]).length,4);
 assert.match(group,/TOTAL LENGTH OR AREA.*UNIT WEIGTH.*WEIGTH.*GRAND TOTAL.*11 Kg\./s);
});

test('unified report preserves merged footer and color, with medium outlines and no internal merge borders',()=>{const g=grid.createGrid(),s=g.sheet('AFTER');s.cells=[['T12','',''],['وزن کل','12 Kg.','']];s.merges=[[1,1,1,2]];s.styles={'1,1':{fill:'#e4be72',color:'#2a2723'}};const raw={unified:true,workbook:{sheets:[s]}};const sh=exportGrid.exportSheets(raw).out[0],r=sh.rows.findIndex(v=>v[0]==='وزن کل');assert.ok(sh.merges.some(m=>m.join(',')===[r,1,r,2].join(',')));assert.equal(sh.styles[r+',1'].fill,'#e4be72');assert.equal(sh.styles[r+',2'].fill,'#e4be72');assert.equal(sh.styles[r+',1'].borderEdges.right,'none');assert.equal(sh.styles[r+',2'].borderEdges.right,'thin');assert.match(exportGrid.renderGridPdf(raw),/background:#e4be72/);const z=unpackCadXlsx(xlsx.buildExactXlsx([sh]));assert.match(z.get('xl/styles.xml').toString(),/style="medium"/)});

test('AFTER border pattern has thin inner grid and heavier transitions into footer and total row',()=>{const g=grid.createGrid(),s=g.sheet('AFTER');s.cells=[['Pos','سایز میلگرد','T12','T16'],['1','T12','10',''],['طول کل (متر طول)','','10','0'],['وزن واحد(کیلوگرم)','','0.888','1.578'],['وزن کل به تفکیک سایز(کیلوگرم)','','8.88','0'],['وزن کل(کیلوگرم)','','8.88 Kg.','']];s.merges=[[2,0,2,1],[3,0,3,1],[4,0,4,1],[5,0,5,1],[5,2,5,3]];const sh=exportGrid.exportSheets({unified:true,workbook:{sheets:[s]}}).out[0],r=sh.rows.findIndex(v=>v[0]==='طول کل (متر طول)');assert.equal(sh.styles[r+',0'].borderEdges.top,'medium');assert.equal(sh.styles[(r+1)+',1'].borderEdges.right,'medium');assert.equal(sh.styles[(r+1)+',2'].borderEdges.left,'medium');assert.equal(sh.styles[(r+3)+',2'].borderEdges.right,'none');assert.equal(sh.styles[(r+3)+',3'].borderEdges.bottom,'medium');assert.equal(sh.styles[(r-1)+',1'].borderEdges.left,'thin');});

test('consolidated report preserves physical left-to-right column order and repeats header without CAD audit section',()=>{
 const g=grid.createGrid(),a=g.validateSheet({...g.sheet('A'),cells:[['POS','SHAPE','T12']],figures:{'0,1':[{name:'shape',handle:'ABC',drawing:'secret.dwg',geometry:{aspect:1,paths:[[[0,0],[1,1]]]}}]}}),b=g.validateSheet({...g.sheet('B'),cells:[['POS','SIZE','T16']]});
 const s=exportGrid.exportSheets({unified:true,workbook:{title:'Project',sheets:[a,b]}}).out[0];
 assert.equal(s.rtl,false);assert.equal(s.rows.filter(row=>String(row[0]).startsWith('دفتر فنی |')).length,2);assert.equal(s.rows.filter(row=>row[0]==='POS').length,2);assert.ok(!s.rows.flat().includes('secret.dwg'));assert.ok(!s.rows.flat().includes('مراجع شکل‌های CAD'));
 assert.match(exportGrid.renderGridPdf({unified:true,workbook:{sheets:[a,b]}}),/<table dir="ltr">/);
});
