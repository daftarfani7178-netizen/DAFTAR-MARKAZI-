import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {decodeCadJson}=require('../desktop/cad-json.cjs');
test('standalone CAD JSON reads UTF-8 and explicitly tagged Windows-1256',()=>{
  const modern={native:{cells:[['سلام']],merges:[]}};
  assert.deepEqual(decodeCadJson(Buffer.from(JSON.stringify(modern))),modern);
  const old=Buffer.concat([Buffer.from('{"legacyEncoding":"ANSI_1256","native":{"cells":[["'),Buffer.from([0xd3,0xe1,0xc7,0xe3]),Buffer.from('"]],"merges":[]}}')]);
  assert.equal(decodeCadJson(old).native.cells[0][0],'سلام');
  assert.throws(()=>decodeCadJson(Buffer.from([0xff])));
  assert.throws(()=>decodeCadJson(Buffer.from('{"legacyEncoding":"ANSI_1256","unrelated":true}')));
});
test('LISP source respects native load policy and supports legacy file open',()=>{
  const table=fs.readFileSync(new URL('../cad/DM_TABLE_READ.lsp',import.meta.url),'utf8');
  assert.doesNotMatch(table,/\(getvar\s+"SECURELOAD"\)/i);
  assert.match(table,/\(open fn "w"\)/);
  assert.match(table,/\(open fn "w" "utf8"\)/);
  const main=fs.readFileSync(new URL('../../5-حجم بتن و سطح نمایان/برنامه متره بتن (ویندوز)/resources/app/main.js',import.meta.url),'utf8');
  assert.doesNotMatch(main,/SECURELOAD/i);
  assert.match(main,/LISP_LOAD_BLOCKED/);
});

test('central table tools only expose direct CAD action, not standalone LISP import',()=>{
 const grid=fs.readFileSync(new URL('../desktop/rebar-grid.cjs',import.meta.url),'utf8');
 assert.doesNotMatch(grid,/ورود فایل لیسپ JSON/);
 assert.match(grid,/gridCadRead\(/);
 assert.match(grid,/gridCadVerify\(/);
});

test('tracked CAD sources do not write protected CAD variables',()=>{
 const files=['../../3-att maker/source/Ac/Acad.cs','../../6-کوپلر/FUD-CuplerThread-src/acad.py','../../5-حجم بتن و سطح نمایان/برنامه متره بتن (ویندوز)/resources/app/main.js','../../5-حجم بتن و سطح نمایان/برنامه متره بتن (ویندوز)/resources/app/cad/MetreCAD.lsp','../cad/DM_TABLE_READ.lsp','../desktop/exact-cad-reader.cs','../desktop/exact-cad-regions.cs'];
 for(const file of files){const source=fs.readFileSync(new URL(file,import.meta.url),'utf8');assert.doesNotMatch(source,/(?:setvar|SetVariable)\s*\(?\s*\\?["'](?:SECURELOAD|TRUSTEDPATHS|LISPSYS)/i,file)}
});

test('legacy concrete request files are unique and only completed runs can be read',()=>{
 const main=fs.readFileSync(new URL('../../5-حجم بتن و سطح نمایان/برنامه متره بتن (ویندوز)/resources/app/main.js',import.meta.url),'utf8');
 const lisp=fs.readFileSync(new URL('../../5-حجم بتن و سطح نمایان/برنامه متره بتن (ویندوز)/resources/app/cad/MetreCAD.lsp',import.meta.url),'utf8');
 assert.match(main,/mkdtempSync\(path\.join\(os\.tmpdir\(\),'dm-cad-'\)\)/);
 assert.match(main,/readCadStatus\(run\)/);
 assert.match(main,/DRAWING_CHANGED/);
 assert.doesNotMatch(main,/metre-status\.txt|metre-cad\.txt|metre-sent\.txt/);
 assert.match(lisp,/\(defun mc:run \(data status modes selection/);
 assert.match(lisp,/\(setq \*mc-bridge-version\* 3\)/);
});
