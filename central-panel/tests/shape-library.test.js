import test from 'node:test';import assert from 'node:assert/strict';import shape from '../shared/shape-library.cjs';import grid from '../shared/grid-core.cjs';
test('normalize actual CAD bend path without altering shape aspect or flipping axes',()=>{const out=shape.normalizeCadShapes([{name:'Bend',handle:'A1',paths:[[[10,20,0],[14,20,0],[14,22,0]]]}]);assert.equal(out[0].geometry.aspect,2);assert.deepEqual(out[0].geometry.paths,[[[0,1],[1,1],[1,0]]]);const l=shape.createShapeLibrary(grid.createGrid());assert.equal(l.validate([{...out[0],id:'abcdef12'}]).length,1);assert.throws(()=>l.validate([{...out[0],id:'../file'}]));});

test('bend copies with negligible rounding differences deduplicate, while orientation variants remain',()=>{
 const library=shape.createShapeLibrary(grid.createGrid());
 const base={name:'N',geometry:{aspect:2,paths:[[[0,1],[1,1],[1,0]]]}};
 const copy={name:'n',geometry:{aspect:2.00000001,paths:[[[0,1],[0.99999999,1],[1,0.00000001]]]}};
 const mirror={name:'N',geometry:{aspect:2,paths:[[[1,1],[0,1],[0,0]]]}};
 assert.equal(library.sameShape(base,copy),true);
 assert.equal(library.sameShape(base,mirror),false);
});
