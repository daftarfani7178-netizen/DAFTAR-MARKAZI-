import assert from 'node:assert/strict';
import {report} from '../src/modules/detail-model.js';
import exporter from '../shared/total-report-xlsx.cjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const started=performance.now(),rows=Array.from({length:50000},(_,i)=>{
 const id='parent-'+i,base={id,method:'wall',scale:'m',n:'1',factor:'1',l:'6',h:'3',code:'QA',desc:'دیوار آزمایشی',discipline:'نازک‌کاری'};
 return {...base,cuts:[0,1].map(j=>({id:id+'-cut-'+j,parent:id,method:'wall',scale:'m',n:'1',factor:'1',l:'1',h:'2',desc:'کسری',scope:'once'}))};
});
const data=report('QA','R1',rows,[]);assert.equal(data.length,150002);assert.equal(data.at(-1)[29],700000);assert.equal(data[1][29],14);
const gen=performance.now(),bytes=exporter.buildTotalReport(data,'Tahoma'),built=performance.now();
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dm-large-xlsx-')),file=path.join(dir,'report.xlsx');fs.writeFileSync(file,bytes);
console.log(JSON.stringify({file,rows:data.length,columns:data[0].length,net:data.at(-1)[29],bytes:bytes.length,reportMs:Math.round(gen-started),generateMs:Math.round(built-gen),writeMs:Math.round(performance.now()-built),peakRssKiB:process.resourceUsage().maxRSS}));
console.log('DM_STRESS_PATH='+file);
