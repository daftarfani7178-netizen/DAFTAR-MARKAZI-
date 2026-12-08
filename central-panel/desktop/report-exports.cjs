'use strict';
const {buildExactXlsx}=require('../shared/exact-xlsx.cjs');
function installReportExports(id,build){
 const report=(name,rows,subtitle,widths)=>({name,report:true,title:name,subtitle,rows,widths});
 function saveFile(name,sheets){const url=URL.createObjectURL(new Blob([build(sheets)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
 function download(name,sheets){
 const p=document.createElement('dialog');p.style.cssText='max-width:94vw;max-height:90vh;width:1000px;overflow:auto;background:var(--dm-surface,#fff);color:var(--dm-text,#222);border:1px solid var(--dm-border,#ddd);border-radius:10px;padding:18px;direction:rtl;font-family:var(--dm-font,Tahoma)';
 const heading=document.createElement('h2');heading.textContent='پیش‌نمایش گزارش Excel';p.append(heading);const save=document.createElement('button'),cancel=document.createElement('button');save.textContent='ذخیره XLSX';cancel.textContent='انصراف';save.className=cancel.className='btn';save.onclick=()=>{try{saveFile(name,sheets);p.close()}catch(e){toast('خروجی ناموفق: '+e.message)}};cancel.onclick=()=>p.close();p.append(save,cancel);
 const label=document.createElement('label'),open=document.createElement('input');open.type='checkbox';open.disabled=true;label.append(open,' پس از ساخت فایل خروجی، آن را باز کن');p.append(label);window.api.gridOutputSetting().then(value=>{open.checked=value;open.disabled=false}).catch(()=>{});open.onchange=async()=>{open.disabled=save.disabled=true;try{open.checked=await window.api.gridOutputSetting(open.checked)}catch{open.checked=!open.checked;toast('ثبت تنظیم خروجی ناموفق بود.')}finally{open.disabled=save.disabled=false}};
 for(const sh of sheets){const h=document.createElement('h3'),sub=document.createElement('p'),t=document.createElement('table');h.textContent=sh.title||sh.name;sub.textContent=sh.subtitle||'';t.style.cssText='width:100%;min-width:0;table-layout:fixed;border-collapse:collapse';for(const [i,r] of sh.rows.entries()){const tr=document.createElement('tr');for(const v of r){const td=document.createElement(i===0?'th':'td');td.textContent=String(v??'');td.style.cssText='border:1px solid var(--dm-border,#ddd);padding:6px;white-space:pre-wrap;overflow-wrap:anywhere';if(i===0){td.style.backgroundColor='#eef0ff';td.style.color='#1d1c1a'}tr.append(td)}t.append(tr)}p.append(h,sub,t)}document.body.append(p);p.addEventListener('close',()=>p.remove());p.showModal();
 }
 if(id==='rebar'){
  const b=document.getElementById('btnCsv'),excel=document.createElement('button');excel.type='button';excel.className=b.className;excel.textContent='خروجی Excel';b.after(excel);
  excel.addEventListener('click',()=>{try{const d=compute(),sub=d.t.name+' | مساحت '+d.totalArea+' m² | پرت '+d.waste+'٪';
   const sheets=[report('خلاصه میلگرد',[['شرح','مقدار','واحد'],['مساحت',d.totalArea,'m²'],['وزن کل',d.totals.total,'kg'],['وزن کل',d.totals.total/1000,'تن'],['طول کل',d.totals.len,'m'],['وزن در سطح',d.totals.m2,'kg/m²']],sub,[32,20,12]),
   report('ریز اقلام',[['شرح','قطر mm','روش','وزن در m²','وزن کل kg','طول کل m'],...d.rows.map(r=>[r.name,r.size,METHOD_LABEL[r.method],r.m2,r.total,r.lenTotal])],sub,[40,12,22,18,18,18]),
   report('تفکیک قطر',[['قطر mm','جرم واحد kg/m','طول کل m','وزن در m²','وزن کل kg','شاخه ۱۲ متری'],...d.bySize.map(r=>[r.size,wUnit(r.size),r.lenTotal,r.m2,r.total,Math.ceil(r.lenTotal/12)])],sub),
   report('مصالح جانبی',[['شرح','واحد','مقدار در m²','مقدار کل','قیمت واحد تومان','هزینه تومان','ملاحظات'],...(d.auxRows||[]).map(r=>[r.name,r.unit,r.qty,r.total,Number(state.auxPrices[r.key])||0,r.total*(Number(state.auxPrices[r.key])||0),r.note||''])],sub,[36,12,17,17,20,20,42]),
   report('اسپیسر و کوپلر',[['شرح','نوع','ارتفاع mm','فاصله cm','تعداد خالص','تعداد کل','قیمت تومان','هزینه تومان'],...(d.spacerRows||[]).map(r=>[r.name,r.type,r.h,r.mode==='rib'?r.rib+' × '+r.spacer:r.sx+' × '+r.sy,r.raw,r.total,r.price,r.cost]),['کوپلر مکانیکی','کوپلر','','',d.coupler.base,d.coupler.count,d.coupler.price,d.coupler.cost]],sub)];
   download('rebar-'+d.t.id+'.xlsx',sheets);
  }catch(e){toast('خروجی Excel ناموفق: '+e.message)}});
 }else if(id==='concrete'){
  const b=document.getElementById('btnXlsx');b.removeEventListener('click',exportXlsx);
  b.addEventListener('click',()=>{try{const sheets=buildSheets().map((s,i)=>{const raw=s.rows.map(r=>r.map(c=>typeof c==='object'&&c!==null?c.v:c));const rows=raw.slice(i===0?3:1);if(i>0)for(let k=1;k<rows.length-1;k++){const r=rows[k];if(s.name&&String(rows[0][7]).includes('kg')){for(const j of [7,8]){const n=Number(String(r[j]).replace(/[,٬]/g,''));if(Number.isFinite(n)&&String(r[j]).trim())r[j]=n}}}return report(s.name,rows,'پروژه: '+(state.project||'—'),s.widths)});download('concrete-takeoff.xlsx',sheets)}catch(e){toast('خروجی Excel ناموفق: '+e.message)}});
 }
}
function reportExportScript(id){return '('+installReportExports.toString()+')('+JSON.stringify(id)+','+buildExactXlsx.toString()+');'}
module.exports={reportExportScript};
