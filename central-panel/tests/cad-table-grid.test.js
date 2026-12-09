import test from 'node:test';import assert from 'node:assert/strict';import cad from '../shared/cad-table-grid.cjs';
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
