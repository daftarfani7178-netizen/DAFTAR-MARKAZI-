import test from 'node:test';
import assert from 'node:assert/strict';
import {planPages} from '../src/modules/total-print-layout.js';
const group=(parent,heights)=>({parent,heights});
test('ordinary groups remain intact and oversized deductions continue with parent identity',()=>{
 const gs=[group('1',[20,20]),group('2',[35,30]),group('3',[30,30,30,30,30,30]),group('4',[20])];
 const pages=planPages(gs,100,15);
 assert.deepEqual(pages[0].map(x=>x.group.parent),['1']);assert.deepEqual(pages[1].map(x=>x.group.parent),['2']);
 const segments=pages.flat().filter(x=>x.group===gs[2]);assert.ok(segments.length>1);assert.equal(segments[0].continued,false);assert.ok(segments.slice(1).every(x=>x.continued));assert.equal(segments.reduce((a,s)=>a+s.end-s.start,0),6);
 assert.equal(pages.flat().reduce((a,s)=>a+s.end-s.start,0),11);
});
test('single extremely tall row is retained rather than looping or dropping content',()=>{const p=planPages([group('10',[200,20])],100,15);assert.equal(p.length,2);assert.equal(p[0][0].end,1);assert.equal(p[1][0].continued,true)});
