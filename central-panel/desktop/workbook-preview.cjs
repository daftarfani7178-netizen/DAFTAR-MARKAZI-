'use strict';

// Read the workbook that will be saved. Templates and Excel formulas are never
// rewritten by the preview. Only bounded XML data from the ZIP is rendered.
async function inspectWorkbook(input){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input);
 if(bytes.length<22||bytes.length>16*1024*1024)throw Error('حجم فایل برای پیش‌نمایش قابل قبول نیست.');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
 const decoder=new TextDecoder(),parts=new Map();
 const searchStart=Math.max(0,bytes.length-65557);
 let footer=bytes.length-22;
 for(;footer>=searchStart;footer--){
  if(u32(footer)===0x06054b50&&footer+22+u16(footer+20)===bytes.length)break;
 }
 if(footer<searchStart||u16(footer+10)>2000)throw Error('فایل Excel قابل خواندن نیست.');
 const end=u32(footer+16)+u32(footer+12);
 if(end>footer)throw Error('بستهٔ فایل Excel نامعتبر است.');
 for(let i=u32(footer+16);i<end;){
  if(i+46>end||u32(i)!==0x02014b50)throw Error('فهرست شیت‌های فایل Excel نامعتبر است.');
  const nameEnd=i+46+u16(i+28),next=nameEnd+u16(i+30)+u16(i+32);
  if(next>end)throw Error('فهرست شیت‌های فایل Excel ناقص است.');
  parts.set(decoder.decode(bytes.subarray(i+46,nameEnd)),{method:u16(i+10),size:u32(i+20),full:u32(i+24),start:u32(i+42)});
  i=next;
 }
 const parser=new DOMParser();
 async function get(name){
  const part=parts.get(name);
  if(!part||part.full>8*1024*1024||part.start+30>bytes.length||u32(part.start)!==0x04034b50)throw Error('بخش لازم برای پیش‌نمایش Excel پیدا نشد.');
  const i=part.start+30+u16(part.start+26)+u16(part.start+28),z=i+part.size;
  if(z>bytes.length||![0,8].includes(part.method))throw Error('فشرده‌سازی فایل Excel ناشناخته است.');
  let source;
  if(part.method===0)source=decoder.decode(bytes.subarray(i,z));
  else {
   const reader=new Blob([bytes.subarray(i,z)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
   let total=0;source='';
   for(;;){const {value,done}=await reader.read();if(done)break;total+=value.length;
    if(total>part.full){await reader.cancel();throw Error('اندازهٔ بخش Excel نامعتبر است.')}
    source+=decoder.decode(value,{stream:true});
   }
   source+=decoder.decode();
  }
  if(/<!DOCTYPE/i.test(source))throw Error('ساختار Excel معتبر نیست.');
  const doc=parser.parseFromString(source,'application/xml');
  if(doc.getElementsByTagName('parsererror').length||doc.doctype)throw Error('ساختار Excel معتبر نیست.');
  return doc;
 }
 const find=(element,name)=>[...element.getElementsByTagNameNS('*',name)];
 const inline=(element)=>find(element,'t').map(node=>node.textContent).join('');
 const workbook=await get('xl/workbook.xml'),rels=await get('xl/_rels/workbook.xml.rels');
 const relationship=new Map(find(rels,'Relationship').map(r=>[r.getAttribute('Id'),r]));
 const shared=parts.has('xl/sharedStrings.xml')?find(await get('xl/sharedStrings.xml'),'si').map(inline):[];
 const styles=parts.has('xl/styles.xml')?await get('xl/styles.xml'):null;
 const formats=new Map([[1,'0'],[2,'0.00'],[3,'#,##0'],[4,'#,##0.00'],[9,'0%'],[10,'0.00%']]);
 for(const n of styles?find(styles,'numFmt'):[])formats.set(+n.getAttribute('numFmtId'),n.getAttribute('formatCode'));
 const styleIds=styles?find(styles,'cellXfs')[0]?.children:[];
 const numeric=(value,cell)=>{
  const code=formats.get(+styleIds?.[+cell.getAttribute('s')]?.getAttribute('numFmtId'));
  const m=/^([#,0]+)(?:\.([0#]{1,12}))?(%)?$/.exec(code||'');
  if(!m)return String(value);
  const digits=m[2]||'',minimumFractionDigits=[...digits].filter(c=>c==='0').length;
  return value.toLocaleString('en-US',{useGrouping:m[1].includes(','),style:m[3]?'percent':'decimal',minimumFractionDigits,maximumFractionDigits:digits.length});
 };
 const pos=s=>{const m=/^([A-Z]{1,3})(\d+)$/.exec(s||'');if(!m)return null;return [+m[2]-1,[...m[1]].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1]};
 const pending=find(workbook,'sheet'),sheets=[],rowLimit=100,colLimit=32;
 for(const sheet of pending.slice(0,8)){
  const id=[...sheet.attributes].find(a=>a.localName==='id')?.value,rel=relationship.get(id);
  const target=rel?.getAttribute('Target');
  if(!target||rel.getAttribute('TargetMode')==='External')continue;
  const name=target.startsWith('/')?target.slice(1):'xl/'+target;
  if(!/^xl\/[\w./-]+\.xml$/.test(name)||name.split('/').includes('..'))continue;
  const doc=await get(name),table=new Map(),merges=[];
  let lastR=0,lastC=0,truncated=pending.length>8;
  for(const cell of find(doc,'c')){
   const p=pos(cell.getAttribute('r'));if(!p)continue;
   const [r,c]=p;if(r>=rowLimit||c>=colLimit){truncated=true;continue}
   const type=cell.getAttribute('t'),value=find(cell,'v')[0]?.textContent,formula=find(cell,'f')[0]?.textContent;
   const text=type==='s'?shared[+value]??'':type==='inlineStr'?inline(cell):type==='b'?value==='1'?'TRUE':'FALSE':(!type||type==='n')&&value!==undefined&&Number.isFinite(Number(value))?numeric(Number(value),cell):value??(formula?'='+formula:'');
   table.set(r+','+c,text);lastR=Math.max(lastR,r);lastC=Math.max(lastC,c);
  }
  for(const cell of find(doc,'mergeCell')){
   const [a,b]=cell.getAttribute('ref').split(':').map(pos);
   if(!a||!b||a[0]>=rowLimit||a[1]>=colLimit)continue;
   const r=Math.min(b[0],rowLimit-1),c=Math.min(b[1],colLimit-1);
   merges.push([a[0],a[1],r,c]);lastR=Math.max(lastR,r);lastC=Math.max(lastC,c);
  }
  const rows=Array.from({length:lastR+1},(_,r)=>Array.from({length:lastC+1},(_,c)=>table.get(r+','+c)??''));
  sheets.push({name:sheet.getAttribute('name'),rows,merges,truncated,rtl:find(doc,'sheetView')[0]?.getAttribute('rightToLeft')==='1'});
 }
 if(!sheets.length)throw Error('هیچ شیت قابل پیش‌نمایش پیدا نشد.');
 return sheets;
}

function installWorkbookPreview(id,inspect){
 let showing=false;
 const create=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
 async function preview(bytes,save){
  if(showing)return;showing=true;
  let ready=false,updating=false;
  const pane=create('dialog');pane.className='dm-workbook-preview';
  pane.style.cssText='width:min(1060px,94vw);max-height:88vh;overflow:auto;padding:18px;direction:rtl;background:var(--dm-surface,#fff);color:var(--dm-text,#222);border:1px solid var(--dm-border,#ccc);border-radius:10px;font:inherit';
  const close=create('button','بازگشت'),go=create('button','ذخیره XLSX');
  close.type=go.type='button';close.className=go.className='btn';
  const bar=create('div');bar.style.cssText='display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px';
  const status=create('p','در حال خواندن فایل Excel…');go.disabled=true;
  bar.append(go,close);
  pane.append(create('h2','پیش‌نمایش محتوای Excel'),bar,status);
  const prefs=window.api?.gridOutputSetting;
  if(prefs){
   const label=create('label'),open=create('input');open.type='checkbox';open.disabled=true;
   label.append(open,' پس از ساخت فایل خروجی، آن را باز کن');bar.append(label);
   prefs().then(v=>{open.checked=v;open.disabled=false}).catch(()=>{label.hidden=true});
   open.onchange=async()=>{updating=true;open.disabled=true;go.disabled=true;try{open.checked=await prefs(open.checked)}catch(error){open.checked=!open.checked;status.textContent=error.message}finally{updating=false;open.disabled=false;go.disabled=!ready}};
  }
  pane.addEventListener('close',()=>{showing=false;pane.remove()},{once:true});
  close.onclick=()=>pane.close();
  go.onclick=async()=>{
   go.disabled=true;
   try{await save();if(pane.open)pane.close()}catch(error){status.textContent=error.message;go.disabled=false}
  };
  document.body.append(pane);pane.showModal();
  try{
   const sheets=await inspect(await bytes());
   if(!pane.open)return;
   status.textContent='';
   for(const sh of sheets){
    const title=create('h3',sh.name),table=create('table');
    table.style.cssText='width:100%;border-collapse:collapse;margin:8px 0 20px;table-layout:auto';
    table.dir=sh.rtl?'rtl':'ltr';
    const covered=new Set(),starts=new Map();for(const [r,c,y,x] of sh.merges){starts.set(r+','+c,[y-r+1,x-c+1]);for(let i=r;i<=y;i++)for(let j=c;j<=x;j++)if(i!==r||j!==c)covered.add(i+','+j)}
    for(const [r,row] of sh.rows.entries()){
     const tr=create('tr');for(const [c,text] of row.entries()){const k=r+','+c;if(covered.has(k))continue;
      const td=create(r?'td':'th',text),span=starts.get(k);if(span)[td.rowSpan,td.colSpan]=span;
      td.style.cssText='border:1px solid var(--dm-border,#ccc);padding:5px;white-space:pre-wrap;overflow-wrap:anywhere;text-align:start';
      tr.append(td);
     }table.append(tr);
    }
    pane.append(title,table);
    if(sh.truncated)pane.append(create('p','پیش‌نمایش به ابتدای این فایل محدود است. فایل خروجی شامل تمام داده‌هاست.'));
   }
  }catch{
   status.textContent='نمایش محتوای این قالب ممکن نشد. می‌توانید فایل را در Excel باز کنید.';
  }finally{
   ready=true;go.disabled=updating;
  }
 }
 if(id==='checklists-permit'){
  const confirmed=new WeakSet();
  document.addEventListener('click',event=>{
   const a=event.target.closest?.('a[download]');
   if(!a||confirmed.has(a)||!a.href.startsWith('blob:')||!a.download.toLowerCase().endsWith('.xlsx'))return;
   event.preventDefault();
   const file=a.download;
   const blob=fetch(a.href).then(response=>response.arrayBuffer()).then(async bytes=>new Blob([await window.api.prepareWorkbook(new Uint8Array(bytes))],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
   blob.catch(()=>{});
   void preview(async()=>new Uint8Array(await (await blob).arrayBuffer()),async()=>{
    const url=URL.createObjectURL(await blob),anchor=create('a');
    anchor.href=url;anchor.download=file;confirmed.add(anchor);document.body.append(anchor);anchor.click();anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
   });
  },true);
 }else if(id==='correspondence'){
  const button=document.getElementById('btnExport'),original=doExport;
  button.removeEventListener('click',original);
  doExport=()=>{if(state.format!=='xlsx')return original();if(exporting||showing)return;
   const doc=buildDoc(),templateId=state.tplByFormat?.xlsx||null;
   return preview(()=>window.api.previewWorkbook({doc,templateId}),original);
  };
  button.addEventListener('click',doExport);
 }
}

const workbookPreviewScript=id=>'('+installWorkbookPreview.toString()+')('+JSON.stringify(id)+','+inspectWorkbook.toString()+');';
module.exports={workbookPreviewScript};
