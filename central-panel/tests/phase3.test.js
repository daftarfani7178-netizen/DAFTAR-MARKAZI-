import test from 'node:test';
import assert from 'node:assert/strict';
import naming from '../desktop/correspondence-naming.cjs';
import registry from '../shared/pilot-registry.json' with {type:'json'};
test('five phase-three pilots have independent partitions and fixed baselines',()=>{const phase3=registry.filter(m=>!['contracts','warehouse'].includes(m.id));assert.deepEqual(phase3.map(m=>m.id).sort(),['checklists-asbuilt-shop','checklists-permit','concrete','correspondence','rebar']);assert.deepEqual(registry.filter(m=>!phase3.includes(m)).map(m=>m.id).sort(),['contracts','warehouse']);assert.equal(new Set(registry.map(m=>m.partition)).size,registry.length);assert.ok(registry.every(m=>/^[a-f0-9]{40}$/.test(m.blob)));assert.equal(registry.find(m=>m.id==='rebar').archive.endsWith('app.asar'),true)});
test('original correspondence naming logic',()=>{const {buildBaseName,DEFAULT_NAME_PATTERNS}=naming;assert.equal(buildBaseName({kind:'letter',fields:{subject:'نمونه',date:'1405/09/13'}},{fileLabel:'نامه',title:'نمونه'},DEFAULT_NAME_PATTERNS),'نامه - نمونه - 1405-09-13');assert.equal(buildBaseName({kind:'tq',fields:{}},{fileLabel:'استعلام فنی'},DEFAULT_NAME_PATTERNS),'استعلام فنی')});
