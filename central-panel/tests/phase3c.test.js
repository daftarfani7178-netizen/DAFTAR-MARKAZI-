import test from 'node:test';
import assert from 'node:assert/strict';
import {MODULES,TOP_LEVEL_MODULES,CHECKLIST_SECTIONS,ROUTES,isChecklist} from '../src/modules/registry.js';
import theme from '../desktop/pilot-theme.cjs';
test('executive checklist is nested within correspondence',()=>{
 assert.deepEqual(TOP_LEVEL_MODULES.map(m=>m.id).sort(),['contracts','warehouse','tools','takeoff','correspondence'].sort());
 assert.deepEqual(CHECKLIST_SECTIONS.map(x=>x.id),['checklists-permit','correspondence']);
 assert.ok(CHECKLIST_SECTIONS.every(x=>ROUTES.includes(x.id)));
 assert.ok(isChecklist('checklists-permit')&&!ROUTES.includes('checklists-asbuilt-shop')&&ROUTES.includes('systems'));
 assert.equal(MODULES.length,9);
 assert.equal(TOP_LEVEL_MODULES.filter(x=>x.group==='checklists').length,0);
 assert.equal(TOP_LEVEL_MODULES.filter(x=>x.id==='tools').length,1);
 for(const id of ['attribute-maker','coupler']){
  assert.ok(ROUTES.includes(id));
  assert.ok(!TOP_LEVEL_MODULES.some(x=>x.id===id));
 }
});
test('all five screen-only theme adapters, no print or layout overrides',()=>{
 for(const id of ['checklists-permit','checklists-asbuilt-shop','rebar','concrete','correspondence']){
  for(const mode of ['light','dark']){
   const css=theme.pilotTheme(id,mode);
   assert.ok(css.startsWith('@media screen{'));
   assert.ok(css.includes('--dm-accent:'));
   assert.equal(/(?:^|[;{])\s*(?:display|visibility|pointer-events|position|width|height)\s*:/.test(css),false);
   assert.equal(css.includes('@media print'),false);
  }
 }
 assert.throws(()=>theme.pilotTheme('unregistered','light'));
 for(const mode of ['light','dark']){const css=theme.pilotTheme('warehouse',mode);assert.ok(css.startsWith('@media screen{'));assert.equal(css.includes('@media print'),false);assert.ok(css.includes('--dm-accent:'))}
});
