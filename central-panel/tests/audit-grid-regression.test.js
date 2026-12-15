import test from 'node:test';
import assert from 'node:assert/strict';
import grid from '../shared/grid-core.cjs';
const g=grid.createGrid();
test('independent formula budget and repeated range',()=>{const sh=g.validateSheet({name:'budget',cells:Array.from({length:2500},(_,i)=>['1',i<85?'=SUM(A1:A2500)':i===85?'=1+1':''])});const ev=g.evaluate(sh);for(let i=0;i<85;i++)assert.equal(ev(i,1),2500);assert.equal(ev(85,1),2)});
test('Excel exponent precedence, SUMIF wildcard and two argument form',()=>{const sh=g.validateSheet({name:'test',cells:[['B-1','10','=SUMIF(A1:A2,"B-*",B1:B2)','=2^3^2','=SUMIF(B1:B2,">0")'],['B-2','20']]});const ev=g.evaluate(sh);assert.equal(ev(0,2),30);assert.equal(ev(0,3),64);assert.equal(ev(0,4),30);assert.equal(g.normalizeFormula('=۱+۲+IF(A1="۱۲",۳,۴)'),'=1+2+IF(A1="۱۲",3,4)')});
