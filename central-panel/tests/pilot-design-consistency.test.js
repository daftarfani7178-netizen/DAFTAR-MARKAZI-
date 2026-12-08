import test from 'node:test';
import assert from 'node:assert/strict';
import theme from '../desktop/pilot-theme.cjs';
test('five pilots retain shared tokens and focus treatment in both themes',()=>{
 for(const id of ['rebar','concrete','checklists-permit','checklists-asbuilt-shop','correspondence'])for(const mode of ['light','dark']){const css=theme.pilotTheme(id,mode);assert.ok(css.startsWith('@media screen'));assert.ok(css.includes('--dm-font'));assert.ok(css.includes(':focus-visible'));assert.ok(css.includes('--dm-accent-solid'))}
});
test('both takeoff pilots style actual legacy controls and cards',()=>{
 for(const id of ['rebar','concrete']){const css=theme.pilotTheme(id,'light');for(const s of ['.input-wrap input','.type-card.active','.summary-strip','.kpi-value','.panel-body','.cad-run'])assert.ok(css.includes(s),s)}
});
