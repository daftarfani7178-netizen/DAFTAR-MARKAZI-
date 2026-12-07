import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import catalog from '../shared/exact-models.cjs';
import geometry from '../shared/exact-geometry.cjs';
import report from '../desktop/exact-report.cjs';
import registry from '../shared/pilot-registry.json' with { type: 'json' };

const engine = geometry.createExactEngine();
const repo = fileURLToPath(new URL('../../', import.meta.url));
const archive = readFileSync(resolve(repo, registry.find(m => m.id === 'rebar').archive));
const header = JSON.parse(archive.subarray(16, 16 + archive.readUInt32LE(12)).toString('utf8'));
const entry = header.files.renderer.files['app.js'];
const start = 8 + archive.readUInt32LE(4) + Number(entry.offset);
const source = archive.subarray(start, start + entry.size).toString('utf8');
const legacy = new Function('document', source.replace(/\binit\(\);\s*$/, '') + '\nreturn {TYPES,defaultsFor}')({ querySelector: () => null });

const prism = (length, width, height, deduct = 0) => ({ length, width, height, deduct });
const profile = (section, length, deduct = 0) => ({ section, length, deduct });
const ribbed = (length, width, height, topping, nx, wx, ny = 0, wy = 0) =>
  ({ length, width, height, topping, nx, wx, ny, wy, solidExtra: 0, deduct: 0 });
const cases = [
  ['joistPre', ribbed(6, 4, .25, .05, 6, .1), 1.92],
  ['joistTruss', ribbed(5, 4, .24, .06, 5, .12), 1.74],
  ['joistEPS', ribbed(7, 4, .30, .05, 6, .12), 2.66],
  ['kermit', profile(.48, 6, .08), 2.8],
  ['metalDeck', profile(.38, 8, .04), 3],
  ['waffle', ribbed(6, 6, .34, .07, 8, .15, 8, .15), 6.0192],
  ['cobiax', { ...prism(5, 4, .3, .08), voidCount: 32, voidVolume: .06 }, 4],
  ['solid1', prism(6, 3, .2, .6), 3],
  ['solid2', prism(5, 4, .25, .4), 4.6],
  ['joistClay', ribbed(5, 4, .25, .05, 6, .1), 1.6],
  ['roofix', profile(.29, 5, .05), 1.4],
  ['hollowCore', profile(.135, 8), 1.08],
  ['waffleOne', ribbed(6, 5, .32, .06, 8, .16), 3.7968],
  ['foundIsolated', prism(2, 2.5, .5), 2.5],
  ['foundStrip', prism(10, .9, .5), 4.5],
  ['foundCombined', profile(.90, 5), 4.5],
  ['foundRaft', prism(9, 7, .65, .95), 40],
  ['foundRaftBeam', ribbed(10, 8, .60, .40, 2, .50, 2, .60), 35.68],
  ['foundPileCap', prism(3, 2.5, 1.1, .25), 8],
  ['foundTie', prism(8, .4, .55), 1.76],
];
for (const [id, data, expected] of cases) {
  test('exact model control — ' + id, () => {
    const model = catalog.find(m => m.id === id);
    const reference = legacy.TYPES.find(m => m.id === id);
    assert.ok(reference && legacy.defaultsFor(reference).items.length > 0);
    assert.ok(model.bars.length > 0 && model.materials.length > 0);
    const result = engine.calculate({ method: model.geometry, count: 1, waste: 0, data });
    assert.equal(result.unit, 'm³');
    assert.ok(Math.abs(result.quantity - expected) < 1e-9, result.quantity + ' != ' + expected);
  });
}

test('trapezoid and linearly tapered rectangle cross sections', () => {
  const volume = (method, data) => engine.calculate({ method, count: 1, waste: 0, data }).quantity;
  assert.equal(volume('trapezoid', { top: 1, bottom: 3, height: 2, length: 4, deduct: 1 }), 15);
  // End areas 2 and 12; midpoint area 6; length 3; deduction 1.
  assert.equal(volume('tapered', { startWidth: 2, startHeight: 1, endWidth: 4, endHeight: 3, length: 3, deduct: 1 }), 18);
});

test('distinct centerline bend radii and explicit cut length are supported', () => {
  const row = { method: 'bentMulti', count: 2, waste: 10,
    data: { diameter: 16, straight: 2, bends: '40:90;80:180', extra: .1, mass: 1.58 } };
  const result = engine.calculate(row);
  assert.ok(Math.abs(result.cut - (2.1 + .1 * Math.PI)) < 1e-12);
  assert.ok(result.withWaste > result.quantity);
  assert.throws(() => engine.calculate({ ...row, data: { ...row.data, bends: '40:361' } }));
  assert.equal(engine.calculate({ ...row, method: 'bar', data: { diameter: 16, cut: 4, mass: 1.58 } }).cut, 4);
});

test('exact PDF HTML validates the project and treats project labels as text', () => {
  const html = report.renderExactReport({ version: 1, name: '<img src="https://example.invalid">', rows: [{
    model: 'solid1', label: '<script>', member: '', mark: 'P01', shape: '', reference: 'T-1',
    source: 'site', method: 'prism', count: 1, waste: 0, data: prism(2, 3, 4, 4),
  }] });
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /<td>20<\/td>/);
  assert.doesNotMatch(html, /<script>|<img /);
  assert.throws(() => report.renderExactReport({ version: 1, name: '', rows: [] }));
});
