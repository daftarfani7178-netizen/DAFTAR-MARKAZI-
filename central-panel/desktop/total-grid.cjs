'use strict';
const {createGrid}=require('../shared/grid-core.cjs');
const grid=createGrid(),MAX_ROWS=100,MAX_COLS=40;
function validate(raw){if(!Array.isArray(raw)||!raw.length||raw.length>MAX_ROWS||!Array.isArray(raw[0])||raw[0].length<1||raw[0].length>MAX_COLS||raw.some(r=>!Array.isArray(r)||r.length!==raw[0].length||r.some(v=>typeof v!=='string'||v.length>1000)))throw Error('جدول نامعتبر یا بزرگ‌تر از سقف مجاز');return raw}
function sheet(cells){return grid.validateSheet({...grid.sheet('متره کل'),cells:validate(cells)})}
function range(cells,r){if(!Array.isArray(r)||r.length!==4||r.some(x=>!Number.isInteger(x)||x<0)||r[0]>r[2]||r[1]>r[3]||r[2]>=cells.length||r[3]>=cells[0].length)throw Error('محدوده نامعتبر');return r}
function importExcel(bytes){const {excelParts,readExcelFile}=require('./excel-file.cjs'),{DOMParser}=require('@xmldom/xmldom');const parts=excelParts(bytes);return readExcelFile(parts,grid,DOMParser).map(({sheet:s,warnings,hasDrawing})=>{if(s.cells.length>MAX_ROWS||s.cells[0].length>MAX_COLS)return {name:s.name,error:'ابعاد شیت بیش از ظرفیت است'};if(s.merges.length||warnings||hasDrawing||s.cells.some((r,i)=>r.some((v,j)=>v.startsWith('=')&&s.styles[i+','+j]?.format==='text')))return {name:s.name,error:'شیت دارای ادغام، تصویر، فرمول پشتیبانی‌نشده یا متن مشابه فرمول است؛ ابتدا آن را به جدول ساده تبدیل کنید'};return {name:s.name,cells:validate(s.cells),rtl:s.rtl===true}})}
function totalGrid(request){
 if(request?.op==='xlsx')return importExcel(request.bytes);
 if(request?.op==='copy'){const cells=validate(request.cells),[r,c,z,w]=range(cells,request.range);return grid.tsv(cells.slice(r,z+1).map(row=>row.slice(c,w+1)))}
 if(request?.op==='row'){const s=sheet(request.cells);if(typeof request.remove!=='boolean'||(!request.remove&&s.cells.length>=MAX_ROWS))throw Error('ظرفیت جدول');return validate(grid.structure(s,'row',request.index,request.remove).cells)}
 if(request?.op==='fill'){const cells=validate(request.cells).map(r=>r.slice()),[r,c,z,w]=range(cells,request.range);if(!['down','right'].includes(request.direction))throw Error('جهت نامعتبر');for(let y=r;y<=z;y++)for(let x=c;x<=w;x++){if(request.direction==='down'&&y!==r)cells[y][x]=grid.shiftFormula(cells[r][x],y-r,0);if(request.direction==='right'&&x!==c)cells[y][x]=grid.shiftFormula(cells[y][c],0,x-c)}return cells}
 if(request?.op==='parse'){if(typeof request.text!=='string'||request.text.length>1000000)throw Error('متن ورودی نامعتبر');return validate(grid.parseTSV(request.text))}if(request?.op==='evaluate'){const cells=validate(request.cells),sheet=grid.validateSheet({...grid.sheet('متره کل'),cells}),evaluate=grid.evaluate(sheet);return cells.map((r,i)=>r.map((v,j)=>v.startsWith('=')?evaluate(i,j):v))}throw Error('عملیات جدول نامعتبر')}
module.exports={totalGrid};
