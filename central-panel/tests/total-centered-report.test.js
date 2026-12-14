import test from 'node:test';
import assert from 'node:assert/strict';
import {DOMParser} from '@xmldom/xmldom';
import total from '../shared/total-report-xlsx.cjs';
import xlsx from '../shared/exact-xlsx.cjs';
function parts(bytes){const b=Buffer.from(bytes),files=new Map();for(let p=0;b.readUInt32LE(p)===0x04034b50;){const n=b.readUInt16LE(p+26),l=b.readUInt32LE(p+18),x=b.readUInt16LE(p+28);files.set(b.subarray(p+30,p+30+n).toString(),b.subarray(p+30+n+x,p+30+n+x+l).toString());p+=30+n+x+l}return files}
function parse(bytes){const p=parts(bytes),doc=s=>new DOMParser().parseFromString(p.get(s),'text/xml');return {styles:[...Array.from(doc('xl/styles.xml').getElementsByTagName('cellXfs')[0].childNodes)].filter(x=>x.nodeName==='xf'),sheet:doc('xl/worksheets/sheet1.xml')}}
test('total report centers every physical cell including text, blanks, whole and decimal numbers in both variants',()=>{
 for(const width of [12,33]){
  const data=[Array.from({length:width},(_,i)=>'عنوان '+i),Array.from({length:width},(_,i)=>['نمونه',20,3.6,''][i%4]),Array.from({length:width},(_,i)=>[0,150,'شرح',2.125][i%4])];
  const {styles,sheet}=parse(total.buildTotalReport(data,'Vazirmatn'));const cells=Array.from(sheet.getElementsByTagName('c'));
  assert.equal(cells.length,width*3+(width===12?2:0));
  for(const c of cells){const xf=styles[Number(c.getAttribute('s'))],a=xf.getElementsByTagName('alignment')[0];assert.equal(a.getAttribute('horizontal'),'center',c.getAttribute('r'));assert.equal(a.getAttribute('vertical'),'center',c.getAttribute('r'));const v=c.getElementsByTagName('v')[0];if(v){assert.ok(['3','164'].includes(xf.getAttribute('numFmtId')));assert.ok([20,3.6,0,150,2.125].includes(Number(v.textContent)))}}
  assert.equal(sheet.getElementsByTagName('sheetView')[0].getAttribute('rightToLeft'),'1');
 }
});
test('legacy report keeps its original numeric and title alignment',()=>{const {styles,sheet}=parse(xlsx.buildExactXlsx([{name:'Legacy',report:true,rows:[['text','number'],['x',3.6]]}]));const cell=Array.from(sheet.getElementsByTagName('c')).find(c=>c.getAttribute('r')==='B4');assert.equal(styles[Number(cell.getAttribute('s'))].getElementsByTagName('alignment')[0].getAttribute('horizontal'),'right')});

test('total workbook fits all columns including late rows and wraps long text without fixed tall rows',()=>{const rows=[Array(12).fill('عنوان'),Array(12).fill('کوتاه'),...Array.from({length:105},()=>Array(12).fill('x')),Array.from({length:12},(_,i)=>i===5?'متن '.repeat(80):i===6?'a'.repeat(30):'x')];const {sheet}=parse(total.buildTotalReport(rows));const cols=Array.from(sheet.getElementsByTagName('col')).map(c=>Number(c.getAttribute('width')));assert.ok(cols[5]>cols[6]&&cols[6]>cols[0]);const rr=Array.from(sheet.getElementsByTagName('row'));assert.ok(Number(rr.at(-1).getAttribute('ht'))>Number(rr[3].getAttribute('ht')));assert.ok(Number(rr[3].getAttribute('ht'))<=24)});
