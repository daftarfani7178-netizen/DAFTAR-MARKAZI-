import test from 'node:test';
import assert from 'node:assert/strict';
import core from '../shared/grid-core.cjs';
const g=core.createGrid();
test('CAD text warnings match the evaluated value, explicit conversion keeps leading zero IDs by default',()=>{
 const a=g.cadCellType('۱۲',{format:'text'});
 assert.equal(a.warning,true);
 assert.equal(g.cadCellType('۱۲',{format:'text'},'cell-number').numeric,true);
 assert.equal(g.cadCellType('0012',{},'numeric').patch.format,'text');
 assert.equal(g.cadCellType('0012',{},'cell-number').numeric,true);
 assert.equal(g.cadCellType('1234567890123456',{},'cell-number').patch.format,'text');
 assert.equal(g.cadCellType('=1+2',{},'numeric').patch.format,'text');
 assert.equal(g.cadCellType('12',{}).warning,false);
 assert.equal(g.cadCellType('1e2',{}).warning,true);
});
