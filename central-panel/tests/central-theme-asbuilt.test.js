import test from 'node:test';
import assert from 'node:assert/strict';
import theme from '../desktop/pilot-theme.cjs';
import central from '../desktop/central-theme.cjs';
import perf from '../desktop/asbuilt-performance.cjs';
import registry from '../shared/pilot-registry.json' with {type:'json'};
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
test('one central theme for all registered pilots, independent native attributes cannot select palette',()=>{
 for(const {id} of registry)for(const mode of ['light','dark']){const css=theme.pilotTheme(id,mode);assert.ok(css.includes('color-scheme:'+mode+'!important'));assert.ok(!css.includes('[data-theme="light"]'));assert.doesNotThrow(()=>new Function(central.centralThemeScript(id,mode)))}
});
test('asbuilt grouped count and renderer script',()=>{
 const a={s:'x'},b={s:'y'},c={s:'x'};assert.deepEqual([...perf.groupItems([a,b,c])],[['x',[a,c]],['y',[b]]]);assert.doesNotThrow(()=>new Function(perf.asbuiltPerformanceScript()));
});
test('actual legacy checklist: optimized list produces identical markup for both tabs and filters',()=>{
 const repo=fileURLToPath(new URL('../../',import.meta.url)),file=registry.find(m=>m.id==='checklists-asbuilt-shop').path;
 const html=readFileSync(resolve(repo,file),'utf8').replace(/\r\n/g,'\n'),script=html.slice(html.indexOf('<script>')+8,html.lastIndexOf('</script>')),boot=script.slice(0,script.indexOf('/* ---------- events ---------- */'));
 const box={innerHTML:''},doc={getElementById:()=>box};
 const a=new Function('document',boot+'\nstate=buildSeed();return {renderList,visible,items,sections,secMap,esc,STATUS,ui,state};')(doc);
 const fast=new Function('document','visible','items','secMap','esc','STATUS','ui','return ('+perf.fastRenderList.toString()+')')(doc,a.visible,a.items,a.secMap,a.esc,a.STATUS,a.ui);
 for(const tab of ['shop','asbuilt']){a.ui.tab=tab;
 a.items()[0].st='ok';a.items()[0].note='یادداشت آزمایشی';a.items()[1].st='bad';a.items()[2].st='na';a.ui.open[a.items()[0].id]=true;
 for(const f of ['all','open','done','issue','note']){a.ui.f=f;for(const q of ['','بتن','ناموجودxyz']){a.ui.q=q;a.renderList();const before=box.innerHTML;fast();assert.equal(box.innerHTML,before)}}}
});
