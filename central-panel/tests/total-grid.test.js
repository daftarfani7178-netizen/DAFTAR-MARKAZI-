import xlsx from '../shared/exact-xlsx.cjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,newBatch,batchPaste,batchPreview,registerBatch,empty,register} from '../src/modules/total-takeoff-model.js';
import grid from '../desktop/total-grid.cjs';
import storage from '../desktop/grid-storage.cjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const item=CATALOG.find(x=>x.method==='line').id;
test('shared grid evaluates pasted formulas and batch registers atomically',()=>{let b=newBatch(item,'P');const values=grid.totalGrid({op:'parse',text:'1\tA\tTYPE\tDWG\t\t2\n2\tB\tTYPE\tDWG\t\t=F1*3'});b=batchPaste(b,0,0,values);const p=batchPreview(b,grid.totalGrid({op:'evaluate',cells:b.cells}));assert.equal(p.length,2);assert.equal(p[1].rows[0].value,6);let s=registerBatch(empty(),p,['a','b'],'t');assert.equal(s.records.length,2);assert.equal(s.records[1].formulas.length,'=F1*3');assert.equal(s.batchDraft,null);b.cells[1][5]='=1/0';const bad=batchPreview(b,grid.totalGrid({op:'evaluate',cells:b.cells}));assert.ok(bad[1].error);assert.throws(()=>registerBatch(s,bad,['c','d'],'t'));assert.equal(s.records.length,2)});
test('batch retains single draft and enforces row bounds',()=>{let b=newBatch(item,'P');assert.throws(()=>batchPaste(b,99,0,[['x'],['y']]));b=batchPaste(b,0,5,[['2']]);const p=batchPreview(b,grid.totalGrid({op:'evaluate',cells:b.cells}));const draft={item,inputs:{length:'8'}};const s=registerBatch({...empty(),draft,batchDraft:b},p,['a'],'t');assert.deepEqual(s.draft,draft);assert.equal(s.batchDraft,null)});
test('new storage namespace round trips independently',()=>{const dir=mkdtempSync(join(tmpdir(),'dm-total-'));try{const store=storage.createGridStorage(dir);assert.equal(store.handle({op:'get',key:'dm-total-takeoff-v1'}),null);store.handle({op:'set',key:'dm-total-takeoff-v1',value:'{"version":1}'});assert.equal(store.handle({op:'get',key:'dm-total-takeoff-v1'}),'{"version":1}');assert.equal(store.handle({op:'get',key:'dm-grid-rebar-v1'}),null);assert.throws(()=>store.handle({op:'set',key:'../escape',value:'{}'}))}finally{rmSync(dir,{recursive:true,force:true})}});

test('typed grid preserves formula references on fill and row insertion',()=>{const cells=[['2','=A1*3'],['',''],['','']];const filled=grid.totalGrid({op:'fill',cells,range:[0,0,2,1],direction:'down'});assert.equal(filled[2][1],'=A3*3');assert.equal(grid.totalGrid({op:'evaluate',cells:filled})[2][1],6);const inserted=grid.totalGrid({op:'row',cells:filled,index:0,remove:false});assert.equal(inserted[1][1],'=A2*3');assert.equal(grid.totalGrid({op:'copy',cells,range:[0,0,0,1]}),'2\t=A1*3')});
test('bounded xlsx import uses shared safe Office reader',()=>{const bytes=xlsx.buildExactXlsx([{name:'DATA',grid:true,rows:[['P',2],['Q',4]]}]);const r=grid.totalGrid({op:'xlsx',bytes});assert.equal(r[0].name,'DATA');assert.deepEqual(r[0].cells,[['P','2'],['Q','4']]);});
