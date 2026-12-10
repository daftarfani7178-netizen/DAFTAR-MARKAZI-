import test from 'node:test';import assert from 'node:assert/strict';import cad from '../shared/cad-table-grid.cjs';
import grid from '../shared/grid-core.cjs';
import takeoff from '../shared/takeoff-library.cjs';
import exporter from '../desktop/grid-export.cjs';
const l=(a,b)=>({a:[...a,0],b:[...b,0]}),raw={lines:[l([0,0],[4,0]),l([0,1],[4,1]),l([0,2],[4,2]),l([0,0],[0,2]),l([2,0],[2,1]),l([4,0],[4,2])],texts:[{p:[2,1.5,0],text:'عنوان',rotation:0},{p:[1,.5,0],text:'16',rotation:0}]},expected={cells:[['عنوان',''],['16','']],merges:[[0,0,0,1]],kind:'geometry'};
test('line grid preserves merge, text and empty cell',()=>assert.deepEqual(cad.readCadTable(raw),expected));
test('rotated line grid preserves exact position',()=>{const a=.37,rot=p=>[p[0]*Math.cos(a)-p[1]*Math.sin(a)+10,p[0]*Math.sin(a)+p[1]*Math.cos(a)+20,p[2]];assert.deepEqual(cad.readCadTable({lines:raw.lines.map(l=>({a:rot(l.a),b:rot(l.b)})),texts:raw.texts.map(t=>({...t,p:rot(t.p),rotation:a}))}),expected)});
test('rotated table joins border pieces between intersections and rejects a gap',()=>{
 const a=.37,rot=p=>[p[0]*Math.cos(a)-p[1]*Math.sin(a)+10,p[0]*Math.sin(a)+p[1]*Math.cos(a)+20,p[2]];
 const input=start=>({lines:[l([0,0],[1.3,0]),l([start,0],[4,0]),...raw.lines.slice(1)].map(l=>({a:rot(l.a),b:rot(l.b)})),texts:raw.texts.map(t=>({...t,p:rot(t.p),rotation:a}))});
 assert.deepEqual(cad.readCadTable(input(1.3)),expected);
 assert.throws(()=>cad.readCadTable(input(1.4)),/CAD_PARTIAL_BORDER/);
});
test('native merged table and incomplete grid',()=>{assert.deepEqual(cad.readCadTable({native:expected}),{...expected,kind:'TABLE'});assert.throws(()=>cad.readCadTable({...raw,lines:raw.lines.slice(1)}));assert.throws(()=>cad.readCadTable({...raw,texts:[...raw.texts,raw.texts[1]]}))});
test('bar blocks and disconnected diagonals keep their cell without becoming table borders',()=>{
 const input={...raw,lines:[{...l([2.3,.15],[3.8,.8]),handle:'c3'},...raw.lines],figures:[{p:[3,.45,0],name:'Shape C',handle:'a10'}],texts:[...raw.texts,{p:[.8,.2,0],rotation:0,text:'A\\PB',multiline:true}]};
 const result=cad.readCadTable(input);
 assert.deepEqual(result.cells,[['عنوان',''],['16\nA\nB','']]);assert.deepEqual(result.merges,expected.merges);
 assert.deepEqual(result.figures,{'1,1':[{name:'Shape C',handle:'A10'},{name:'LINE',handle:'C3'}]});
 assert.throws(()=>cad.readCadTable({...input,figures:[{p:[5,.4,0],name:'Off-grid',handle:'a10'}]}),/OUTSIDE/);
});

test('CAD figure paths remain in their cell and survive workbook validation',()=>{
 const figure={p:[3,.5,0],name:'actual shape',handle:'F1',paths:[[[2.5,.25,0],[3.5,.75,0]]]};
 const result=cad.readCadTable({...raw,figures:[figure]});
 assert.deepEqual(result.cells,expected.cells);
 assert.deepEqual(result.merges,expected.merges);
 assert.deepEqual(result.figures['1,1'][0].geometry,{aspect:2,paths:[[[.25,.75],[.75,.25]]]});
 const g=grid.createGrid(),sheet=g.validateSheet({...g.sheet(),...result});
 assert.deepEqual(sheet.figures['1,1'][0].geometry,result.figures['1,1'][0].geometry);
 const library=takeoff.createTakeoffLibrary(g),w={sheets:[sheet],project:'P',title:'T'};
 const saved=library.snapshot(w,'exact',{rows:[],pending:true},'test-cad-001',1,'2026-12-09');
 assert.deepEqual(library.validateRecords([saved])[0].workbook.sheets[0].figures,sheet.figures);
 assert.match(exporter.renderGridPdf({workbook:w}),/<polyline points="/);
});
test('CAD figure geometry is rotation invariant, including translation',()=>{
 const a=.37,rot=p=>[p[0]*Math.cos(a)-p[1]*Math.sin(a)+10,p[0]*Math.sin(a)+p[1]*Math.cos(a)+20,p[2]];
 const figure={p:[3,.5,0],name:'shape',handle:'F1',paths:[[[2.5,.25,0],[3.5,.75,0]]]};
 const input={lines:raw.lines.map(l=>({a:rot(l.a),b:rot(l.b)})),texts:raw.texts.map(t=>({...t,p:rot(t.p),rotation:a})),figures:[{...figure,p:rot(figure.p),paths:figure.paths.map(line=>line.map(rot))}]};
 const geom=cad.readCadTable(input).figures['1,1'][0].geometry;
 assert.ok(Math.abs(geom.aspect-2)<1e-6);
 assert.deepEqual(geom.paths,[[[.25,.75],[.75,.25]]]);
});
test('out-of-cell and unsupported geometry keep reference and text, no fabricated path',()=>{
 const f={p:[3,.5,0],name:'<script>',handle:'F1',paths:[[[2.5,.25,0],[4.5,.75,0]]]};
 const result=cad.readCadTable({...raw,figures:[f]});
 assert.equal(result.figures['1,1'][0].warning,'OUTSIDE_CELL');
 assert.equal(result.figures['1,1'][0].geometry,undefined);
 assert.deepEqual(result.cells,expected.cells);
 const unsupported=cad.readCadTable({...raw,figures:[{p:f.p,name:f.name,handle:f.handle,warning:'UNSUPPORTED_GEOMETRY'}]});
 assert.equal(unsupported.figures['1,1'][0].warning,'UNSUPPORTED_GEOMETRY');
 const g=grid.createGrid();
 assert.throws(()=>g.figureGeometry({aspect:1,paths:[[[0,0],[2,1]]]}));
 assert.throws(()=>g.figureGeometry({aspect:1,paths:[[[0,0],['<script>',1]]]}));
 assert.doesNotMatch(exporter.renderGridPdf({workbook:{sheets:[{...g.sheet(),...unsupported}]}}),/<script>/);
});

test('AFTER line-drawn table preserves both total-label and value merges through workbook and XLSX report',()=>{
 const lines=[];for(let y=0;y<=6;y++)lines.push(l([0,y],[4,y]));for(const x of [0,2,4])lines.push(l([x,0],[x,6]));for(const x of [1,3])lines.push(l([x,1],[x,6])); // upper detail rows and three footer rows; last row two merged halves
 const texts=[{p:[.5,5.5,0],text:'Pos',rotation:0},{p:[1.5,5.5,0],text:'سایز',rotation:0},{p:[2.5,5.5,0],text:'T12',rotation:0},{p:[3.5,5.5,0],text:'T16',rotation:0},{p:[1,.5,0],text:'وزن کل(کیلوگرم)',rotation:0},{p:[3,.5,0],text:'20 Kg.',rotation:0}];
 const data=cad.readCadTable({lines,texts});assert.deepEqual(data.merges,[[5,0,5,1],[5,2,5,3]]);assert.deepEqual(data.cells[5],['وزن کل(کیلوگرم)','','20 Kg.','']);
 const g=grid.createGrid(),s=g.validateSheet({...g.sheet(),...data}),out=exporter.exportSheets({unified:true,workbook:{sheets:[s]}}).out[0],row=out.rows.findIndex(v=>v[0]==='وزن کل(کیلوگرم)');
 assert.ok(out.merges.some(m=>m.join(',')===[row,0,row,1].join(',')));assert.ok(out.merges.some(m=>m.join(',')===[row,2,row,3].join(',')));
 assert.match(exporter.renderGridPdf({unified:true,workbook:{sheets:[s]}}),/colspan="2"/);
});

test('CAD physical order is left-to-right regardless of reversed line endpoints',()=>{const lines=[l([6,0],[0,0]),l([6,1],[0,1]),l([0,0],[0,1]),l([1,1],[1,0]),l([4,0],[4,1]),l([6,1],[6,0])],texts=[{p:[.5,.5,0],text:'POS',rotation:0},{p:[2,.5,0],text:'SHAPE',rotation:0},{p:[5,.5,0],text:'WEIGHT',rotation:0}];assert.deepEqual(cad.readCadTable({lines,texts}).cells,[['POS','SHAPE','WEIGHT']])});

test('large dense line table retains dimensions and physical cell positions',()=>{
 const rows=500,cols=50,lines=[];
 for(let y=0;y<=rows;y++)lines.push(l([0,y],[cols,y]));
 for(let x=0;x<=cols;x++)lines.push(l([x,0],[x,rows]));
 const data=cad.readCadTable({lines,texts:[{p:[.5,rows-.5,0],text:'001',rotation:0},{p:[cols-.5,.5,0],text:'آخر',rotation:0}]});
 assert.equal(data.cells.length,rows);assert.equal(data.cells[0].length,cols);
 assert.equal(data.cells[0][0],'001');assert.equal(data.cells.at(-1).at(-1),'آخر');assert.equal(data.merges.length,0);
});
test('native grid can retain a 1000 row by 20 column table',()=>{
 const cells=Array.from({length:1000},()=>Array(20).fill(''));cells[999][19]='۰۱۲';
 const data=cad.readCadTable({native:{cells,merges:[]}});
 assert.equal(data.cells.length,1000);assert.equal(data.cells[999][19],'۰۱۲');
});

test('independent rotated AFTER geometry reaches verified preview and weight summary with merged cells',async()=>{
 const {createTableSession}=await import('../desktop/cad-table-session.cjs');
 const {createRebarReports}=await import('../shared/rebar-reports.cjs');
 const g=grid.createGrid(),report=createRebarReports(g);
 // Two merged label columns, two diameter columns; final value spans both.
 const lines=[];
 for(let y=0;y<=5;y++)lines.push(l([0,y],[4,y]));
 for(const x of [0,2,4])lines.push(l([x,0],[x,5]));
 lines.push(l([3,1],[3,5]));
 const rows=[['شرح','T۱۲','T۱۶'],['طول کل (متر طول)','۱۲','۶'],['وزن واحد(کیلوگرم)','۰.۸۸۸','۱.۵۷۸'],['وزن کل به تفکیک سایز(کیلوگرم)','۱۰.۶۵۶','۹.۴۶۸'],['وزن کل(کیلوگرم)','۲۰.۱۲۴ Kg.','']];
 const a=.37,rot=p=>[p[0]*Math.cos(a)-p[1]*Math.sin(a)+10,p[0]*Math.sin(a)+p[1]*Math.cos(a)+20,p[2]];
 const table={lines:lines.map(e=>({a:rot(e.a),b:rot(e.b)})),texts:rows.flatMap((row,r)=>row.flatMap((text,c)=>text?[{p:rot([c===0?1:c===1?r===4?3:2.5:3.5,4.5-r,0]),text,rotation:a}]:[]))};
 const raw={version:1,mode:'table',status:'done',requestId:'req',documentId:'A'.repeat(64),drawing:'synthetic-summary.dwg',insunits:4,secureLoad:2,tableHandles:['A'],table};
 const session=createTableSession(async()=>({raw:structuredClone(raw),requestId:'req'}));
 const p=await session.read();assert.equal(p.status,'done');assert.deepEqual(p.merges,[[4,1,4,2]]);
 assert.deepEqual(await session.verify(p.cadScope),{status:'ready'});
 const sheet=g.validateSheet({...g.sheet('AFTER'),cells:p.cells,merges:p.merges});
 const result=report.summarize({sheets:[sheet]});
 assert.equal(result.pending,false);assert.equal(result.totalKg,20.124);
 assert.deepEqual(result.rows.map(x=>[x.diameter,x.kg,x.pieces]),[[12,10.656,null],[16,9.468,null]]);
 const changed=await session.read();raw.table.texts.find(x=>x.text==='۱۰.۶۵۶').text='۹۹';
 assert.equal((await session.verify(changed.cadScope)).code,'SELECTION_CHANGED');
});
