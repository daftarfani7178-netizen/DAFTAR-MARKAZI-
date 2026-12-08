import test from 'node:test';
import assert from 'node:assert/strict';
import theme from '../desktop/pilot-theme.cjs';
test('all five pilot themes expose explicit numeric borders and bold units',()=>{
 for(const id of ['rebar','concrete','checklists-permit','checklists-asbuilt-shop','correspondence'])for(const mode of ['light','dark']){
 const css=theme.pilotTheme(id,mode);assert.ok(css.includes('input[type=number]:not([hidden])'));assert.ok(css.includes('font-weight:700!important'));assert.ok(css.includes('border:1px solid var(--dm-control-border)'));assert.ok(css.includes(mode==='light'?'#858078':'#97938b'));
 }
});
