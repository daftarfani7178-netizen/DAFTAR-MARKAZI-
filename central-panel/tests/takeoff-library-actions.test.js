import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,empty,register} from '../src/modules/total-takeoff-model.js';
import {copySelected,deleteSelected} from '../src/modules/takeoff-library-actions.js';

const area=CATALOG.find(x=>x.method==='area').id;
const base=()=>register(empty(),{item:area,project:'fixture',inputs:{area:12,deduct:0}},'a','time');
test('bulk copy keeps source unchanged and copies project and quantities',()=>{
 const before=base(),copy=copySelected(before,['a'],()=> 'b','later');
 assert.equal(before.records.length,1);assert.equal(copy.records.length,2);
 assert.equal(copy.records[1].project,before.records[0].project);
 assert.deepEqual(copy.records[1].rows,before.records[0].rows);
 assert.equal(copy.records[1].id,'b');assert.equal(copy.records[1].revision,1);
 assert.throws(()=>copySelected(before,['a','missing'],()=> 'b','later'));
});
test('deletion refuses linked projects, reference sources, drafts and advanced jobs',()=>{
 const s=base();
 for(const linked of [
  {...s,records:[{...s.records[0],dmProjectRef:{projectId:'p'}}]},
  {...s,records:[...s.records,{id:'dependent',sources:[{kind:'record',sourceId:'a'}]}]},
  {...s,draft:{sources:[{kind:'record',sourceId:'a'}]}},
  {...s,advancedJobs:[{recordIds:['a']}]}])assert.throws(()=>deleteSelected(linked,['a']));
 assert.equal(s.records.length,1);assert.equal(deleteSelected(s,['a']).records.length,0);
});
