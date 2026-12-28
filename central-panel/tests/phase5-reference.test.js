import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const catalog = JSON.parse(readFileSync(new URL('../../3-att maker/source/Assets/reference-shapes.json', import.meta.url), 'utf8'));

test('the shipped catalog only offers built-in or active shapes', () => {
  const active = JSON.parse(readFileSync(new URL('../../3-att maker/source/Assets/reference-active.json', import.meta.url), 'utf8'));
  const builtins = ['C', 'L', 'TI', 'TL', 'TU', 'TO'];
  const codes = catalog.shapes.map(shape => shape.code.toUpperCase());
  assert.deepEqual(new Set(codes), new Set([...builtins, ...active.map(shape => shape.code)]));
  for (const code of ['A', 'BS', 'CH', 'OV', 'TNN', 'Z']) assert.ok(!codes.includes(code));
});

test('reference shape codes remain unique', () => {
  const codes = catalog.shapes.map(shape => shape.code.toUpperCase());
  assert.equal(new Set(codes).size, codes.length);
});

test('active reference shapes use the matching drawing-derived mappings', () => {
  const active = JSON.parse(readFileSync(new URL('../../3-att maker/source/Assets/reference-active.json', import.meta.url), 'utf8'));
  const excluded = new Set(['C', 'L', 'TI', 'TL', 'TU']);
  const expected = catalog.shapes.filter(shape => shape.suggestedDefinition && !excluded.has(shape.code));
  const reviewed = new Set(['BD','BF','BXV','BY','CHO','CI','E','LV','N','NN','OT','OTH','Q','SHW','SHW1','SHW2','US','UUV','V1']);
  const mappings = {
    BNE:['','remaining,remaining','L1'], BV:['d1,d2','d1,d2'],
    BZ:['d1','d1,d1,remaining,remaining','L2'], KHA:['d1,d2,d3','d1,d1,d2,d2,d3'],
    U2:['d1','d1,remaining,remaining','L2']
  };
  for (const [code, fields] of Object.entries(mappings)) {
    const entry = active.find(x => x.code === code);
    assert.ok(entry,code);
    assert.equal(entry.notation,catalog.shapes.find(x => x.code === code).notation);
    assert.deepEqual([entry.mapping,entry.segments,entry.remainingTag].slice(0,fields.length),fields);
    reviewed.add(code);
  }
  assert.equal(active.length, expected.length + reviewed.size);
  assert.equal(new Set(active.map(shape => shape.code)).size, active.length);
  assert.deepEqual(active.find(shape => shape.code === 'BD'), {code:'BD', notation:'BD,200,100', mapping:'d2,d1', segments:'d1,d2,remaining', remainingTag:'L3'});
  for (const shape of active.filter(shape => shape.segments.split(',').includes('remaining'))) {
    assert.match(shape.remainingTag, /^L[1-9][0-9]?$/);
  }
  assert.deepEqual(active.filter(shape => !reviewed.has(shape.code)).map(shape => shape.code), expected.map(shape => shape.code));
  for (const shape of active) {
    if (reviewed.has(shape.code)) continue;
    const source = expected.find(item => item.code === shape.code);
    assert.equal(shape.notation, source.notation);
    assert.equal(shape.mapping, source.suggestedDefinition.DimensionMapping);
    assert.equal(shape.segments, source.suggestedDefinition.LengthSegments);
  }
});
