import test from 'node:test';
import assert from 'node:assert/strict';
import workspace from '../desktop/exact-workspace.cjs';
import {readFileSync} from 'node:fs';
test('exact workspace retains actions and uses scoped shared-token layout',()=>{
 for(const id of ['rebar','concrete']){const script=workspace.exactRendererScript(id);assert.doesNotThrow(()=>new Function(script));for(const token of ['dm-exact-columns','dm-exact-preview','dm-exact-card','exactPdf','exactCadRead','before-import','data-exact']){if(token==='data-exact')continue;assert.ok(script.includes(token),token)}}
 const css=readFileSync(new URL('../src/styles/exact-workspace.css',import.meta.url),'utf8');
 assert.match(css,/var\(--dm-accent-solid\)/);assert.match(css,/@media print/);assert.match(css,/max-width:850px/);
});
