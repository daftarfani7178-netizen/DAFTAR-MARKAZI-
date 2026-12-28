import test from 'node:test';
import assert from 'node:assert/strict';
import {MODULES,TOP_LEVEL_MODULES,TAKEOFF_GROUP,TAKEOFF_LIBRARY,TAKEOFF_SECTIONS,SEARCH_MODULES,ROUTES,findModule,isTakeoff} from '../src/modules/registry.js';
import {normalizeState,navigate,favorite,searchModules} from '../src/core/state.js';
import policy from '../desktop/pilot-policy.cjs';
test('takeoff overview replaces duplicate top-level entries without changing pilot identity',()=>{
 assert.equal(TOP_LEVEL_MODULES.filter(x=>x.group==='takeoff').length,1);
 assert.equal(TOP_LEVEL_MODULES.find(x=>x.group==='takeoff'),TAKEOFF_GROUP);
 assert.deepEqual(TAKEOFF_SECTIONS.map(x=>x.id),['rebar','concrete','total-takeoff']);
 assert.equal(MODULES.length,10);assert.equal(new Set(ROUTES).size,ROUTES.length);
 for(const id of ['takeoff','takeoff-library','rebar','concrete','total-takeoff']){assert.ok(ROUTES.includes(id));assert.ok(isTakeoff(id));assert.equal(findModule(id).id,id)}
 assert.ok(policy.lookup('rebar'));assert.ok(policy.lookup('concrete'));assert.equal(policy.lookup('takeoff'),undefined);assert.equal(policy.lookup('takeoff-library'),undefined);
});
test('existing route favorites and recent data survive the new hierarchy',()=>{
 let s=normalizeState({route:'concrete',favorites:['rebar','concrete'],recent:['concrete','rebar']},ROUTES);
 assert.equal(s.route,'concrete');assert.deepEqual(s.favorites,['rebar','concrete']);
 s=navigate(s,TAKEOFF_GROUP.id,ROUTES);s=favorite(s,TAKEOFF_LIBRARY.id,ROUTES);
 assert.deepEqual(s.recent,['takeoff','concrete','rebar']);assert.ok(s.favorites.includes('takeoff-library'));
 assert.ok(searchModules(SEARCH_MODULES,'متره و برآورد').some(x=>x.id==='takeoff'));
});
