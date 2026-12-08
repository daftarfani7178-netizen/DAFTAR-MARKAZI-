'use strict';
const {createGrid}=require('../shared/grid-core.cjs');
const {createTakeoffLibrary}=require('../shared/takeoff-library.cjs');
const {buildExactXlsx}=require('../shared/exact-xlsx.cjs');
const {showPdfPreview}=require('./pdf-preview.cjs');
const setting=(...args)=>require('./output-preferences.cjs').setting(...args);
const openProduced=(...args)=>require('./output-preferences.cjs').openProduced(...args);
const fs=require('node:fs/promises'),path=require('node:path');
const g=createGrid(),lib=createTakeoffLibrary(g);
const {readCadTable}=require('../shared/cad-table-grid.cjs');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function exportSheets(raw){const w=lib.workbook(raw.workbook),out=[];for(const sh of w.sheets){const ev=g.evaluate(sh);let maxR=0,maxC=0;for(let r=0;r<sh.cells.length;r++)for(let c=0;c<sh.cells[r].length;c++)if(sh.cells[r][c]!==''||sh.styles[r+','+c]){maxR=Math.max(maxR,r);maxC=Math.max(maxC,c)}for(const m of sh.merges){maxR=Math.max(maxR,m[2]);maxC=Math.max(maxC,m[3])}
 const rows=sh.cells.slice(0,maxR+1).map((row,r)=>row.slice(0,maxC+1).map((v,c)=>{const st=sh.styles[r+','+c],x=ev(r,c);if(st?.format==='text')return v;if(v.startsWith('=')){if(typeof x==='number'&&Number.isFinite(x))return x;return String(x)}if(typeof x==='number'&&Number.isFinite(x))return x;return v}));
 const formulas={};for(let r=0;r<rows.length;r++)for(let c=0;c<rows[r].length;c++){const v=sh.cells[r][c];if(v.startsWith('=')&&typeof rows[r][c]==='number'&&sh.styles[r+','+c]?.format!=='text'&&/^[\x20-\x7e]+$/.test(v)&&!/[!\[\]@]/.test(v))formulas[r+','+c]=v.slice(1)}
 out.push({name:sh.name.replace(/[\[\]:*?\/\\]/g,'_').slice(0,31)||'Sheet',rows,grid:true,styles:sh.styles,formulas,merges:sh.merges,rtl:sh.rtl,freeze:sh.freeze,widths:sh.widths,heights:sh.heights,orientation:raw.orientation,paper:raw.paper});
 }
 const sum=raw.summary||[];if(!Array.isArray(sum)||sum.length>100||sum.some(r=>![r.diameter,r.kg,r.orderKg].every(Number.isFinite)||r.kg<0||r.orderKg<r.kg))throw Error('خلاصه نامعتبر');
 if(sum.length){let name='خلاصه سفارش';while(out.some(s=>s.name===name))name+=' ۱';out.push({name,report:true,title:'خلاصه سفارش میلگرد',subtitle:'پروژه: '+w.project,rows:[['قطر mm','خالص kg','سفارش kg','طول m','قطعه','معادل شاخه'],...sum.map(r=>[r.diameter,r.kg,r.orderKg,r.length??'',r.pieces??'',r.equivalentBars??''])]})}
 if(new Set(out.map(s=>s.name.toLowerCase())).size!==out.length)throw Error('نام شیت خروجی تکراری');return {w,out}}
function renderGridPdf(raw){const {w,out}=exportSheets(raw);const body=out.map(s=>{const covered=new Set(),starts=new Map();for(const m of s.merges||[]){starts.set(m[0]+','+m[1],m);for(let r=m[0];r<=m[2];r++)for(let c=m[1];c<=m[3];c++)if(r!==m[0]||c!==m[1])covered.add(r+','+c)}
 const rows=s.rows.map((row,r)=>'<tr>'+row.map((v,c)=>{const k=r+','+c;if(covered.has(k))return '';const m=starts.get(k),st=s.styles?.[k]||{},attr=(m?' rowspan="'+(m[2]-r+1)+'" colspan="'+(m[3]-c+1)+'"':'');const styles=[st.bold?'font-weight:bold':'',st.italic?'font-style:italic':'',st.underline?'text-decoration:underline':'',st.color?'color:'+st.color:'',st.fill?'background:'+st.fill:'',st.align?'text-align:'+st.align:'',st.direction?'direction:'+st.direction:'',st.vertical?'vertical-align:'+st.vertical:'',st.size?'font-size:'+st.size+'px':''].filter(Boolean).join(';');let value=v;if(typeof v==='number'&&st.format==='percent')value=(v*100).toFixed(st.decimals??2)+'%';else if(typeof v==='number'&&st.format==='number')value=v.toFixed(st.decimals??2);return '<td'+attr+' style="'+styles+'">'+esc(value)+'</td>'}).join('')+'</tr>').join('');
 return '<section><h2>'+esc(s.name)+'</h2><table dir="'+(s.rtl===false?'ltr':'rtl')+'">'+rows+'</table></section>'}).join('');
 return '<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>body{font:11px Tahoma,sans-serif;color:#1d1c1a}h1{font-size:21px;background:#4b5bd6;color:white;padding:12px}h2{font-size:15px}table{width:100%;table-layout:fixed;border-collapse:collapse}td{border:1px solid #d6d3cd;padding:4px;white-space:pre-wrap;overflow-wrap:anywhere;vertical-align:middle}tr{break-inside:avoid}section+section{break-before:page}</style><h1>دفتر فنی | '+esc(w.title||'متره دقیق')+'</h1><p>'+esc(w.project)+' | '+esc(w.location)+' | '+esc(w.reference)+'</p>'+body+'</html>'}
function gridHandlers(win){
 const {app,dialog,clipboard,session,WebContentsView}=require('electron');let busy=false;
 return new Map([
 ['grid-output-setting',setting],
 ['grid-clipboard',p=>{if(p?.read===true)return clipboard.readText().slice(0,2*1024*1024+1);if(typeof p?.write==='string'&&p.write.length<=2*1024*1024){clipboard.writeText(p.write);return true}throw Error('Clipboard limit')}],
 ['grid-preview-xlsx',raw=>{if(!raw||Buffer.byteLength(JSON.stringify(raw))>8*1024*1024)throw Error('Preview limit');return exportSheets(raw).out}],
 ['grid-export',async raw=>{if(busy)return {status:'busy'};busy=true;let view;try{if(!raw||Buffer.byteLength(JSON.stringify(raw))>12*1024*1024||!['xlsx','pdf','json'].includes(raw.type))throw Error('Invalid export');
 const name=raw.type==='json'?'rebar-library-backup.json':'rebar-takeoff.'+raw.type;
 if(raw.type==='pdf'){const html=renderGridPdf(raw),ses=session.fromPartition('dm-grid-report');ses.setPermissionCheckHandler(()=>false);ses.setPermissionRequestHandler((_w,_p,cb)=>cb(false));ses.webRequest.onBeforeRequest((req,cb)=>cb({cancel:!req.url.startsWith('data:text/html;base64,')}));view=new WebContentsView({webPreferences:{session:ses,sandbox:true,nodeIntegration:false,javascript:false}});await view.webContents.loadURL('data:text/html;base64,'+Buffer.from(html).toString('base64'));const pdf=await view.webContents.printToPDF({pageSize:raw.paper==='A3'?'A3':'A4',landscape:raw.orientation!=='portrait',printBackground:true,margins:{top:.4,bottom:.4,left:.4,right:.4}});return await showPdfPreview(win,pdf,name)}
 let bytes;if(raw.type==='xlsx')bytes=buildExactXlsx(exportSheets(raw).out);else{lib.workbook(raw.workbook);bytes=Buffer.from(JSON.stringify({version:1,workbook:raw.workbook,records:raw.records,legacy:raw.legacy},null,2),'utf8')}
 const result=await dialog.showSaveDialog(win,{title:'ذخیره خروجی',defaultPath:path.join(app.getPath('documents'),name),filters:[{name:raw.type.toUpperCase(),extensions:[raw.type]}]});if(result.canceled||!result.filePath)return {status:'cancelled'};if(path.extname(result.filePath).toLowerCase()!=='.'+raw.type)throw Error('پسوند نامعتبر');await fs.writeFile(result.filePath,bytes);const openError=await openProduced(result.filePath);return {status:'done',openError}
 }finally{if(view&&!view.webContents.isDestroyed())view.webContents.close();busy=false}}],
 ['grid-read-json',async()=>{const r=await dialog.showOpenDialog(win,{title:'انتخاب فایل جدول یا پشتیبان',properties:['openFile'],filters:[{name:'JSON',extensions:['json']}]});if(r.canceled||!r.filePaths.length)return null;const p=r.filePaths[0],st=await fs.stat(p);if(!st.isFile()||st.size>12*1024*1024||path.extname(p).toLowerCase()!=='.json')throw Error('فایل نامعتبر');const raw=JSON.parse((await fs.readFile(p,'utf8')).replace(/^\ufeff/,''));if(raw.native||raw.lines)return {cad:true,drawing:path.basename(p),...readCadTable(raw)};return raw}]
 ])
}
module.exports={gridHandlers,exportSheets,renderGridPdf};
