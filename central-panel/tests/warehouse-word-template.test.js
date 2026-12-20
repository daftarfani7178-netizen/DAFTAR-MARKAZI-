import test from 'node:test';
import assert from 'node:assert/strict';
import {DOMParser} from '@xmldom/xmldom';
import engine from '../desktop/warehouse-word-template.cjs';
const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const all=(n,t)=>Array.from(n.getElementsByTagNameNS(W,t));
const doc=entries=>new DOMParser().parseFromString(entries.find(e=>e.name==='word/document.xml').data.toString(),'application/xml');
const widths=[[603,1597,1597,1627,317,317,344,868,1124,633,1744],[603,1596,1597,1628,477,503,867,1124,633,1744]];
function fixture(){
 const make=i=>{
  const row=(spans,values)=>'<w:tr>'+spans.map((span,j)=>'<w:tc><w:tcPr>'+(span>1?'<w:gridSpan w:val="'+span+'"/>':'')+'</w:tcPr><w:p><w:r><w:t>'+String(values[j]||'')+'</w:t></w:r></w:p></w:tc>').join('')+'</w:tr>';
  const meta=i?[3,2,4,1]:[3,3,4,1],item=i?[1,3,2,1,3]:[1,3,3,1,3],sign=i?[2,2,4,2]:[2,3,4,2];
  return '<w:tbl><w:tblPr><w:bidiVisual/></w:tblPr><w:tblGrid>'+widths[i].map(v=>'<w:gridCol w:w="'+v+'"/>').join('')+'</w:tblGrid>'+row(meta,['نام درخواست کننده: قبلی','نام واحد: قبلی','تاریخ درخواست: قبلی','شماره درخواست: قبلی'])+row(item,['ردیف','شرح کالا','تعداد درخواستی','واحد','محل مصرف'])+Array.from({length:8},()=>row(item,['1','SAMPLE','99','kg','old'])).join('')+row(sign,['درخواست کننده:','تأیید مسئول واحد:','تأیید سرپرست کارگاه:','تصویب مدیر پروژه:'])+row(sign,['','','',''])+'</w:tbl>';
 };
 return [{name:'word/document.xml',data:Buffer.from('<w:document xmlns:w="'+W+'"><w:body>'+make(0)+'<w:p/>'+make(1)+'<w:sectPr><w:headerReference/><w:pgSz w:w="11906" w:h="8391" w:orient="landscape"/></w:sectPr></w:body></w:document>')},{name:'word/header1.xml',data:Buffer.from('<w:hdr xmlns:w="'+W+'"><w:p><w:r><w:t>header</w:t></w:r></w:p></w:hdr>')}];
}
const order=n=>({no:'QA-TEST',date:'1405/09/26',requester:'کاربر',unitName:'فنی',destination:'محل',items:Array.from({length:n},(_,i)=>({name:'قلم '+(i+1),spec:'16',qty:i+1,unit:i%2?'تن':'کیلوگرم',dest:'بخش '+(i+1)}))});
test('template variant, header, grid spans and eight slots are preserved; no sample rows leak',()=>{
 for(const variant of [0,1])for(const count of [1,8,9,17]){
  const src=fixture(),copy=engine.fillTemplate(src,order(count),variant),d=doc(copy),tables=all(d,'tbl');
  assert.equal(tables.length,Math.ceil(count/8));assert.deepEqual(copy[1].data,src[1].data);
  assert.ok(src[0].data.toString().includes('SAMPLE'));assert.ok(!copy[0].data.toString().includes('SAMPLE'));
  for(const t of tables){assert.equal(all(t,'tr').length,12);assert.equal(all(t,'gridSpan').length,38);assert.deepEqual(all(t,'gridCol').map(x=>Number(x.getAttributeNS(W,'w'))),widths[variant])}
  assert.equal(all(d,'t').filter(t=>/^قلم \d+ \/ 16$/.test(t.textContent)).length,count);
  assert.equal(all(d,'br').length,Math.ceil(count/8)-1);
 }
});
test('unknown layout and external links rejected',()=>{
 const src=fixture();assert.throws(()=>engine.fillTemplate(src,order(1),2));
 const x=src.map(e=>({...e,data:Buffer.from(e.data.toString().replace('8391','16838'))}));assert.throws(()=>engine.fillTemplate(x,order(1),0),/قالب/);
 assert.throws(()=>engine.fillTemplate([...src,{name:'word/_rels/document.xml.rels',data:Buffer.from('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship TargetMode="External" Target="https://example.com"/></Relationships>')}],order(1),0),/خارجی/);
});

test('strip unused empty Word bibliography only, keep blocking other custom XML',()=>{
 const bib='http://schemas.openxmlformats.org/officeDocument/2006/bibliography';
 const ds='http://schemas.openxmlformats.org/officeDocument/2006/customXml';
 const part=(name,s)=>({name:'customXml/'+name,data:Buffer.from(s)});
 const parts=[
  part('item1.xml','<Sources xmlns="'+bib+'"/>'),
  part('itemProps1.xml','<d:datastoreItem xmlns:d="'+ds+'"><d:schemaRefs><d:schemaRef d:uri="'+bib+'"/></d:schemaRefs></d:datastoreItem>'),
  part('_rels/item1.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="itemProps1.xml" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXmlProps"/></Relationships>')
 ];
 assert.ok(!engine.fillTemplate([...fixture(),...parts],order(9),0).some(e=>e.name.startsWith('customXml/')));
 for(const bad of ['<Sources xmlns="'+bib+'"><Source/></Sources>','<Sources/>']){
  assert.throws(()=>engine.inspect([...fixture(),part('item1.xml',bad),...parts.slice(1)]),/محتوای فعال/);
 }
});
