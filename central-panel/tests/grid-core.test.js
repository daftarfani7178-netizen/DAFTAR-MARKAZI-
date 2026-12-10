import test from 'node:test';import assert from 'node:assert/strict';import grid from '../shared/grid-core.cjs';
const g=grid.createGrid();
test('rectangular paste preserves blank, quoted and Persian cells',()=>{const s=g.paste(g.sheet(),1,1,g.parseTSV('پوز\t16\t\t2.5\r\n"شرح\tمتن"\t12\t=2*3\t=SUM(C2:C3)'));assert.equal(s.cells[1][3],'');assert.equal(s.cells[2][1],'شرح\tمتن');assert.equal(g.evaluate(s)(2,3),6);assert.equal(g.evaluate(s)(2,4),28)});
test('formula references, cycles, IF and SUMIF',()=>{const s=g.sheet();s.cells[0]=['16','2','=A1*B1','=SUMIF(A1:A1,16,C1:C1)','=IF(B1>0,C1,1/0)','=F1'];const e=g.evaluate(s);assert.equal(e(0,2),32);assert.equal(e(0,3),32);assert.equal(e(0,4),32);assert.equal(e(0,5),'#CYCLE!')});
test('MIN and MAX handle a nearly full 2500 by 200 sheet',()=>{
 const s=g.sheet();s.cells=Array.from({length:2500},()=>Array(200).fill('1'));
 s.cells[2499][0]='-4';s.cells[2499][199]='75';
 const args='(A2:GR2500)';s.cells[0][0]='=MIN'+args;s.cells[0][1]='=MAX'+args;
 const evaluate=g.evaluate(s);
 assert.equal(evaluate(0,0),-4);assert.equal(evaluate(0,1),75);
});
test('weight aggregation validates explicit units',()=>{const s=g.sheet();s.cells=[['قطر','وزن'],['16','2'],['16','3'],['12','1']];const r=g.summary(s,{start:1,diameter:0,mode:'weight',weight:1,weightUnit:'t',waste:5});assert.equal(r.rows[1].kg,5000);assert.equal(r.rows[1].orderKg,5250);assert.equal(r.errors.length,0)});
test('unsupported functions are rejected even in an unused IF branch',()=>{const s=g.sheet();s.cells=[['=IF(1,42,WEBSERVICE("test"))','=ROUND(1.005,2)','=ROUND(0.49999999999,0)','=#REF!']];const e=g.evaluate(s);assert.equal(e(0,0),'#NAME?');assert.equal(e(0,1),1.01);assert.equal(e(0,2),0);assert.equal(e(0,3),'#REF!')});
test('Excel clipboard restores wholly blank edge columns and rows without using HTML cell content',()=>{
 const format='<meta name=ProgId content=Excel.Sheet><table><col span=4><tr><td>ignored</td></tr><tr><td></td></tr><tr><td><script>invalid</script></td></tr></table>';
 assert.deepEqual(g.clipboardMatrix('\t001\r\n\t2.5\r\n',format),[['','001','',''],['','2.5','',''],['','','','']]);
 assert.deepEqual(g.clipboardMatrix('99',format.replace('Excel.Sheet','Other.Sheet')),[['99']]);
});

test('merging cells cannot hide CAD figure references or their geometry',()=>{
 const s=g.sheet();s.figures={'0,1':[{name:'بار',handle:'B',geometry:{aspect:2,paths:[[[0,0],[1,1]]]}}]};
 assert.throws(()=>g.mergeRange(s,[0,0,0,1]),/شکل CAD/);
 assert.ok(s.figures['0,1'][0].geometry);
 const merged=g.mergeRange(s,[0,1,0,2]);assert.deepEqual(merged.merges,[[0,1,0,2]]);assert.deepEqual(merged.figures['0,1'][0].geometry,s.figures['0,1'][0].geometry);
});

test('Excel clipboard spans preserve both horizontal and vertical merges, using only TSV values',()=>{const html='<meta name=ProgId content=Excel.Sheet><table><tr><td rowspan=2 style="background-color:#e4be72">ignored</td><td colspan=2>ignored</td></tr><tr><td>x</td><td>y</td></tr></table>';const data=g.clipboardTable('A\tB\t\r\n\tC\tD',html);assert.deepEqual(data.cells,[['A','B',''],['','C','D']]);assert.deepEqual(data.merges,[[0,0,1,0],[0,1,0,2]]);assert.equal(data.styles['0,0'].fill,'#e4be72');assert.throws(()=>g.clipboardTable('A\tB\tX\r\n\tC\tD',html),/ناسازگار/)});

test('lazy initial size and expanded logical capacity preserve four-digit references',()=>{
 const initial=g.sheet();assert.equal(initial.cells.length,30);assert.equal(initial.cells[0].length,12);
 const s=g.paste(initial,2499,199,[['=1+2']]);assert.equal(s.cells.length,2500);assert.equal(s.cells[0].length,200);assert.equal(g.address(2499,199),'GR2500');assert.equal(g.evaluate(s)(2499,199),3);assert.deepEqual(g.pos('GR2500'),[2499,199]);assert.throws(()=>g.paste(initial,2500,0,[['x']]));
 const q=g.paste(g.sheet(),1000,0,[['8','=A1001*2']]);assert.equal(g.evaluate(q)(1000,1),16);assert.equal(g.shiftFormula('=A1001',1,0),'=A1002');
});

test('legacy imported padding compacts without moving cells or removing referenced blanks',()=>{
 const s=g.sheet();s.cells[0][0]='POS';s.cells[1][1]='=SUM(C2:E2)';s.cells[2][2]='12';s.merges=[[2,2,2,3]];s.styles['3,1']={bold:true};const x=g.compactImportedSheet(s);assert.equal(x.cells.length,4);assert.equal(x.cells[0].length,5);assert.equal(x.cells[0][0],'POS');assert.equal(x.cells[1][1],'=SUM(C2:E2)');assert.deepEqual(x.merges,[[2,2,2,3]]);assert.equal(g.compactImportedSheet(g.sheet()).cells[0].length,12);assert.equal(g.compactImportedSheet({...x,rtl:true}).rtl,true);const expanded={...x,cells:x.cells.map(row=>[...row,''])};assert.equal(g.compactImportedSheet(expanded).cells[0].length,6);
});

test('known CAD rectangle keeps real empty edge cells when direction changes',()=>{const sh={...g.sheet(),importedTable:true,cells:[['POS',''],['001',''],['','']]};const mirrored=g.compactImportedSheet({...sh,rtl:true});assert.deepEqual(mirrored.cells,sh.cells);assert.equal(mirrored.rtl,true);});

test('one merge action expands multiple previously merged rows, toggles off and preserves outside cells',()=>{
 let s=g.sheet();s.cells[1][1]='first';s.cells[1][4]='outside';
 for(let r=1;r<=3;r++)s=g.mergeRange(s,[r,1,r,3]);
 assert.deepEqual(g.mergePlan(s,[1,1,3,1]),{mode:'merge',range:[1,1,3,3],discardCount:0});
 s=g.toggleMerge(s,[1,1,3,1]);assert.deepEqual(s.merges,[[1,1,3,3]]);assert.equal(s.cells[1][1],'first');assert.equal(s.cells[1][4],'outside');
 s=g.toggleMerge(s,[2,2,2,2]);assert.deepEqual(s.merges,[]);assert.equal(s.cells[1][1],'first');
});
test('merge toggle expands chained overlaps and requires confirmation before losing non-anchor data',()=>{
 let s=g.sheet();s.cells[0][0]='first';s.cells[1][0]='second';s=g.mergeRange(s,[0,0,0,2]);s=g.mergeRange(s,[1,0,1,3]);
 assert.equal(g.mergePlan(s,[0,0,1,0]).discardCount,1);
 assert.throws(()=>g.toggleMerge(s,[0,0,1,0]),/تأیید/);
 const merged=g.toggleMerge(s,[0,0,1,0],{discard:true});assert.deepEqual(merged.merges,[[0,0,1,3]]);assert.equal(merged.cells[0][0],'first');assert.equal(merged.cells[1][0],'');assert.equal(s.cells[1][0],'second');
 s.figures['2,0']=[{name:'Bar',handle:'A'}];assert.throws(()=>g.mergePlan(s,[0,0,2,0]),/شکل CAD/);
});
