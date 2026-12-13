'use strict';
const {createGrid}=require('../shared/grid-core.cjs');
const grid=createGrid(),MAX_ROWS=100,MAX_COLS=40;
function validate(raw){if(!Array.isArray(raw)||!raw.length||raw.length>MAX_ROWS||!Array.isArray(raw[0])||raw[0].length<1||raw[0].length>MAX_COLS||raw.some(r=>!Array.isArray(r)||r.length!==raw[0].length||r.some(v=>typeof v!=='string'||v.length>1000)))throw Error('جدول نامعتبر یا بزرگ‌تر از سقف مجاز');return raw}
function totalGrid(request){if(request?.op==='parse'){if(typeof request.text!=='string'||request.text.length>1000000)throw Error('متن ورودی نامعتبر');return validate(grid.parseTSV(request.text))}if(request?.op==='evaluate'){const cells=validate(request.cells),sheet=grid.validateSheet({...grid.sheet('متره کل'),cells}),evaluate=grid.evaluate(sheet);return cells.map((r,i)=>r.map((v,j)=>v.startsWith('=')?evaluate(i,j):v))}throw Error('عملیات جدول نامعتبر')}
module.exports={totalGrid};
