'use strict';
const path=require('node:path');const {createGridStorage}=require('./grid-storage.cjs');const {createGrid}=require('../shared/grid-core.cjs');const {createTakeoffLibrary}=require('../shared/takeoff-library.cjs');
function readStructure(userData,storage=createGridStorage(path.join(userData,'rebar-grid-store'))){const raw=storage.handle({op:'get',key:'dm-takeoff-library-rebar-v1'});if(!raw)return [];const records=createTakeoffLibrary(createGrid()).validateRecords(JSON.parse(raw));return records.map(r=>({id:r.id,revision:r.revision,kind:r.kind,project:r.workbook.project,title:r.workbook.title,location:r.workbook.location,reference:r.workbook.reference,created:r.created,summary:r.summary}))}
module.exports={readStructure};
