import test from 'node:test';import assert from 'node:assert/strict';import xlsx from '../shared/exact-xlsx.cjs';import lock from '../desktop/modal-scroll-lock.cjs';import groups from '../desktop/grouped-actions.cjs';import grid from '../desktop/rebar-grid.cjs';import preview from '../desktop/workbook-preview.cjs';
test('Excel display precision does not round stored numeric values or change identifiers',()=>{const b=Buffer.from(xlsx.buildExactXlsx([{name:'report',report:true,rows:[['code','weight'],['001',125.123456]]},{name:'grid',grid:true,rows:[['001',18.56789]],styles:{'0,1':{format:'number',decimals:8}},merges:[]} ]));const str=b.toString('utf8');assert.ok(str.includes('formatCode="#,##0.##"'));assert.ok(str.includes('<v>125.123456</v>'));assert.ok(str.includes('<v>18.56789</v>'));assert.ok(str.includes('>001</t>'));assert.ok(!str.includes('formatCode="#,##0.######"'));});
test('injected UI scripts parse for the supported modules',()=>{for(const id of ['rebar','concrete','checklists-permit','checklists-asbuilt-shop','correspondence']){assert.doesNotThrow(()=>new Function(lock.modalLockScript(id)));assert.doesNotThrow(()=>new Function(groups.groupedActionsScript(id)))}assert.doesNotThrow(()=>new Function(grid.gridRendererScript()));});
test('Excel whole-number reports use the integer format without rounding payloads',()=>{
 const bytes=Buffer.from(xlsx.buildExactXlsx([{name:'Rows',report:true,rows:[['Code','Count'],['001',4],['002',5.00003],['003',4.25]]}])).toString('utf8');
 assert.match(bytes,/<c r="B4" s="8"><v>4<\/v>/);
 assert.match(bytes,/<c r="B5" s="7"><v>5\.00003<\/v>/);
 assert.match(bytes,/<c r="B6" s="6"><v>4\.25<\/v>/);
 assert.match(bytes,/<xf numFmtId="3" fontId="0" fillId="4"/);
 for(const id of ['checklists-permit','correspondence'])assert.doesNotThrow(()=>new Function(preview.workbookPreviewScript(id)));
});
