import test from 'node:test';
import assert from 'node:assert/strict';
import {distribution,metricKey,comparableMetrics} from '../src/modules/takeoff-distribution.js';
test('distinct types preserve comparable units and percentages without superseded records',()=>{
 const q=(value,unit='m²',label='سطح خالص')=>({value,unit,label,kind:'net'});
 const records=[{id:'a',title:'40',rows:[q(30),q(9,'m³','حجم')]},{id:'b',title:'80',draft:true,rows:[q(70)]},{id:'old',title:'old',superseded:true,rows:[q(900)]},{id:'different',title:'different',rows:[q(200,'m²','سطح ناخالص')]}];
 const d=distribution(records,metricKey(q(0)));assert.equal(d.total,100);assert.deepEqual(d.entries.map(e=>e.percent),[30,70]);assert.equal(comparableMetrics(records).length,3);assert.equal(distribution([{id:'z',rows:[q(0)]}],metricKey(q(0))).entries[0].percent,0);
});
