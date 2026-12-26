import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const catalog = JSON.parse(readFileSync(new URL('../../3-att maker/source/Assets/reference-shapes.json', import.meta.url), 'utf8'));

test('reference block Z is identifiable without an invented calculation', () => {
  const found = catalog.shapes.filter(shape => shape.code === 'Z');
  assert.equal(found.length, 1);
  const z = found[0];
  assert.equal(z.geometry.LINE, 3);
  assert.deepEqual(z.referenceDimensions.map(({ tag, value }) => [tag, value]),
    [['L1', '200'], ['L2', '400'], ['L1', '200']]);
  assert.equal(z.suggestedDefinition, undefined);
  assert.equal(z.sampleSumStatus, 'incomplete-or-variable');
});

test('reference shape codes remain unique', () => {
  const codes = catalog.shapes.map(shape => shape.code.toUpperCase());
  assert.equal(new Set(codes).size, codes.length);
});

test('active reference shapes use the matching drawing-derived mappings', () => {
  const active = JSON.parse(readFileSync(new URL('../../3-att maker/source/Assets/reference-active.json', import.meta.url), 'utf8'));
  const excluded = new Set(['C', 'L', 'TI', 'TL', 'TU']);
  const expected = catalog.shapes.filter(shape => shape.suggestedDefinition && !excluded.has(shape.code));
  assert.equal(active.length, 31);
  assert.equal(new Set(active.map(shape => shape.code)).size, active.length);
  assert.deepEqual(active.map(shape => shape.code), expected.map(shape => shape.code));
  for (const shape of active) {
    const source = expected.find(item => item.code === shape.code);
    assert.equal(shape.notation, source.notation);
    assert.equal(shape.mapping, source.suggestedDefinition.DimensionMapping);
    assert.equal(shape.segments, source.suggestedDefinition.LengthSegments);
  }
});
