import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import fixture from './phase3-acceptance-fixtures.cjs';
import cad from '../shared/cad-table-grid.cjs';
import grid from '../shared/grid-core.cjs';
import reports from '../shared/rebar-reports.cjs';
const require=createRequire(import.meta.url),{readOfficeZip}=require('../desktop/office-font.cjs');
test('derived independent AFTER fixture preserves reported weights and declared rounded total',()=>{
 const table=cad.readCadTable(fixture.geometry()),g=grid.createGrid(),r=reports.createRebarReports(g),sheet=g.validateSheet({...g.sheet('AFTER'),cells:table.cells,merges:table.merges}),result=r.afterSummary(sheet);
 assert.deepEqual(result.errors,[]);assert.equal(result.summaryOnly,true);assert.deepEqual(result.rows.map(x=>[x.diameter,x.kg]),fixture.expected.weights);assert.equal(result.totalKg,28602);assert.ok(table.merges.length>=1);
 const dxf=fixture.dxf().toString('ascii');assert.equal((dxf.match(/\r\nLINE\r\n/g)||[]).length,fixture.geometry().lines.length);assert.equal((dxf.match(/\r\nTEXT\r\n/g)||[]).length,fixture.geometry().texts.length);assert.match(dxf,/28602 Kg\./);
});
test('acceptance samples have real Office packages, source placeholders and filled output',()=>{
 for(const [format,f] of Object.entries(fixture.officeFixtures())){const part=format==='docx'?'word/document.xml':'xl/worksheets/sheet1.xml',get=b=>readOfficeZip(b).find(e=>e.name===part).data.toString('utf8');assert.match(get(f.source),/\{\{متن\}\}/);assert.match(get(f.filled),/آزمایش متن فارسی و English 123/);assert.doesNotMatch(get(f.filled),/\{\{متن\}\}/);if(format==='docx'){assert.match(get(f.source),/w:orient="landscape"/);assert.match(get(f.filled),/w:orient="landscape"/)}}
});
test('prepared acceptance directory is isolated, includes provenance and source hashes',async()=>{
 const {dir,report}=await fixture.prepare();try{assert.equal(report.fixtureOnly,true);assert.match(report.after.provenance,/not an original/);assert.equal(report.native.status,'NOT RUN');assert.equal(Object.keys(report.hashes).length,5);assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir,'expected.json'),'utf8')),report)}finally{await fs.rm(dir,{recursive:true,force:true})}
});
