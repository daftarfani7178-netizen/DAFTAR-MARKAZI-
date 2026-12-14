'use strict';
const {buildExactXlsx}=require('./exact-xlsx.cjs');
function validateRows(rows){
 if(!Array.isArray(rows)||rows.length<1||rows.length>160000||![12,33].includes(rows[0]?.length)||rows.some(r=>!Array.isArray(r)||r.length!==rows[0].length||r.some(v=>typeof v==='number'?!Number.isFinite(v):typeof v!=='string'||v.length>(rows[0].length===33?18000:1000))))throw Error('Invalid report rows');
}
function buildTotalReport(rows,fontFamily='Tahoma'){
 validateRows(rows);const detail=rows[0].length===33;
 return buildExactXlsx([{name:'متره کل',report:true,centerReport:true,reportTitles:!detail,title:'متره کل',rows,widths:detail?rows[0].map((_,i)=>[9,12,13,30,32].includes(i)?38:15):[20,12,18,30,23,24,10,16,32,10,16,38]}],{fontFamily});
}
module.exports={validateRows,buildTotalReport};
