'use strict';
// Shared report source for the renderer, persisted library and export service.
function createRebarReports(g){
 const normalize=v=>String(v??'').normalize('NFKC').replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[‌‍]/g,' ').trim().toLowerCase();
 const diameter=h=>/(قطر|سایز|diameter|\bsize\b|^ø$|^φ$)/i.test(h);
 const weight=h=>/(وزن|weight|mass)/i.test(h)&&!/(واحد طول|واحد وزن|وزن\s*(?:واحد|هر|تکی)|جرم\s*واحد|per\s*bar|each|متر طول|کیلو.*متر|kg\s*\/\s*m|unit|per\s*m|\bunit mass\b|متر مربع|در سطح|m²|m2)/i.test(h);
 const totalWeight=h=>/(کل|مجموع|total)/i.test(h);
 const unit=h=>/\bkg\b|کیلو\s*گرم|کیلوگرم|\bkilogram/i.test(h)?'kg':/\btonne?s?\b|\bt\b|\bton\b|تن/.test(h)?'t':null;
 const len=h=>/(طول\s*(برش|شاخه|میلگرد|هر)|cut\s*length|bar\s*length|^length\b|^طول\b)/i.test(h)&&!/(کل|مجموع|total)/.test(h);
 const lengthUnit=h=>/\bmm\b|میلی\s*متر/.test(h)?'mm':/\bcm\b|سانتی\s*متر/.test(h)?'cm':/\bm\b|\(متر\)|\[متر\]|^طول.*متر$/.test(h)?'m':null;
 const quantity=h=>/(^تعداد|^عدد$|\bqty\b|\bquantity\b|\bpieces\b|\bcount\b)/i.test(h)&&!/(شاخه|معادل)/.test(h);
 const isFooter=row=>row.some(v=>/^(?:جمع(?:\s*کل)?|مجموع(?:\s*کل)?|خلاصه(?:\s*میلگرد)?|grand\s*total|total)\s*[:：]?$/i.test(normalize(v)));
 const nonempty=s=>s.cells.some(row=>row.some(v=>String(v).trim()!==''))||Object.keys(s.figures||{}).length>0;
 function detect(s){
  const choices=[];
  for(let r=0;r<Math.min(40,s.cells.length-1);r++){
   const h=s.cells[r].map(normalize),find=fn=>h.flatMap((v,i)=>fn(v)?[i]:[]),ds=find(diameter);
   if(ds.length!==1)continue;
   let ws=find(weight);const total=ws.filter(i=>totalWeight(h[i]));if(total.length===1)ws=total;
   const ls=find(len),qs=find(quantity),d=ds[0],du=lengthUnit(h[d])||'mm';
   const base={start:r+1,diameter:d,diameterUnit:du,waste:0};
   if(ws.length===1&&unit(h[ws[0]]))choices.push({...base,mode:'weight',weight:ws[0],weightUnit:unit(h[ws[0]])});
   else if(!ws.length&&ls.length===1&&qs.length===1&&lengthUnit(h[ls[0]]))choices.push({...base,mode:'length',length:ls[0],lengthUnit:lengthUnit(h[ls[0]]),quantity:qs[0]});
  }
  if(choices.length!==1)return null;
  const c=choices[0];let end=s.cells.length-1;while(end>=c.start&&s.cells[end].every(v=>!String(v).trim()))end--;
  for(let r=c.start;r<=end;r++)if(isFooter(s.cells[r])&&(!String(s.cells[r][c.diameter]||'').trim()||isFooter([s.cells[r][c.diameter]]))){end=r-1;break}
  return end>=c.start?{...c,end}:null;
 }
 function afterSummary(s){
  const ev=g.evaluate(s),dia=h=>{const m=/^(?:t|ø|φ|d|میلگرد)\s*(\d{1,3}(?:\.\d+)?)\s*(?:mm)?$/i.exec(normalize(h));return m&&Number(m[1])>0&&Number(m[1])<=100?Number(m[1]):null};
  const perSizeWeight=h=>/وزن\s*(?:کل|مجموع).*(?:تفکیک|سایز|قطر)|(?:total\s*weight|weight\s*total).*?(?:size|diameter)/i.test(h);
  const englishWeight=h=>/^weig(?:ht|th)\s*\((?:kg|t)\)$/.test(h);
  let heads=s.cells.flatMap((row,i)=>{
   const headers=row.map(normalize),cols=headers.flatMap((v,c)=>dia(v)!==null?[[c,dia(v)]]:[]);
   const englishLayout=headers.includes('spec.')&&headers.includes('l/a')&&headers.includes('no.');
   const detailHeader=englishLayout||(headers.some(diameter)&&(headers.some(quantity)||headers.some(len)||headers.some(h=>/^(?:pos\.?|پوز|ردیف)$/.test(h))));
   return cols.length&&new Set(cols.map(a=>a[1])).size===cols.length&&detailHeader?[{i,cols,headers,englishLayout}]:[];
  });
  // A separately selected AFTER summary contains size columns, but no POS
  // or quantity/detail header. Only recognize a clear per-size weight footer.
  // Do not treat a second summary as an extra block when detail heads exist.
  if(!heads.length){
   const candidates=s.cells.flatMap((row,i)=>{
    const headers=row.map(normalize),cols=headers.flatMap((v,c)=>dia(v)!==null?[[c,dia(v)]]:[]);
    return cols.length&&new Set(cols.map(a=>a[1])).size===cols.length?[{i,cols,headers,englishLayout:false,summaryOnly:true}]:[];
   });
   if(candidates.length!==1)return null;
   const tail=s.cells.slice(candidates[0].i+1).map(row=>row.map(normalize));
   const english=tail.some(row=>row.some(englishWeight))&&tail.some(row=>row.some(h=>/^grand\s*total\s*\((?:kg|t)\)$/.test(h)));
   if(!english&&!tail.some(row=>row.some(perSizeWeight)))return null;
   heads=[{...candidates[0],englishLayout:english}];
  }
  const rows=[],errors=[],totals=[];
  for(let block=0;block<heads.length;block++){
   const result=afterBlock(heads[block],heads[block+1]?.i??s.cells.length);rows.push(...result.rows);errors.push(...result.errors);if(!result.errors.length)totals.push({kg:result.totalKg??result.rows.reduce((n,x)=>n+x.kg,0),declared:result.totalKg!==undefined});
  }
  return {rows:errors.length?[]:rows,errors,totalKg:errors.length?null:totals.reduce((a,x)=>a+x.kg,0),declared:!errors.length&&totals.some(x=>x.declared),summaryOnly:heads.every(h=>h.summaryOnly===true)};
  function afterBlock({i,cols,headers,englishLayout,summaryOnly=false},end){
  const find=fn=>s.cells.flatMap((row,r)=>r>i&&r<end&&row.some(v=>fn(normalize(v)))?[r]:[]);
  const weights=find(h=>perSizeWeight(h)||englishLayout&&englishWeight(h));
  if(weights.length!==1)return {rows:[],errors:[{row:i+1,error:'ردیف وزن تفکیکی این جدول یکتا نیست یا یافت نشد.'}]};
  const wr=weights[0],lr=find(h=>/طول\s*کل|total\s*length/i.test(h)).filter(r=>r<wr),mr=find(h=>/وزن\s*واحد|unit\s*weig(?:ht|th)/i.test(h)).filter(r=>r<wr);
  const ds=headers.flatMap((v,c)=>diameter(v)||englishLayout&&v==='spec.'?[c]:[]);
  const qs=headers.flatMap((v,c)=>quantity(v)||englishLayout&&v==='no.'?[c]:[]);
  const rowLabel=s.cells[wr].map(normalize).find(h=>/وزن|weig(?:ht|th)/.test(h))||'',factor=unit(rowLabel)==='t'?1000:unit(rowLabel)==='kg'?1:null;
  if(!factor)return {rows:[],errors:[{row:wr+1,error:'واحد وزن تفکیکی مشخص نیست.'}]};
  try{
   const number=(r,c,blank=false)=>{const v=ev(r,c);if(String(v).trim()===''&&blank)return 0;if(String(v).trim()==='')throw Error('سلول جمع خالی است');const n=g.reportNumber(v);if(!Number.isFinite(n)||n<0)throw Error('جمع نامعتبر');return n};
   if(summaryOnly){
    if(lr.length>1||mr.length>1)throw Error('ردیف طول کل یا وزن واحد در خلاصه یکتا نیست.');
    for(let y=i+1;y<wr;y++)if(!lr.includes(y)&&!mr.includes(y)&&s.cells[y].some(v=>String(v).trim()))throw Error('ساختار جدول خلاصه مستقل نامشخص است.');
   }
   const result=cols.map(([c,diameter])=>{
    const kg=number(wr,c,!summaryOnly)*factor,length=lr.length===1?number(lr[0],c,!summaryOnly):null;
    if(length!==null&&mr.length===1){const m=number(mr[0],c,!summaryOnly);if(Math.abs(kg-length*m)>Math.max(.02,.0001*kg))throw Error('وزن تفکیکی با طول کل و وزن واحد سازگار نیست.')}
    if(length!==null&&!summaryOnly){let detail=0;for(let y=i+1;y<lr[0];y++)detail+=number(y,c,true);if(Math.abs(detail-length)>Math.max(.02,.0001*length))throw Error('طول کل با ریز متره سازگار نیست.')}
    let pieces=null;
    if(!summaryOnly&&lr.length===1&&ds.length===1&&qs.length===1){
     pieces=0;
     for(let y=i+1;y<lr[0];y++){
      const line=number(y,c,true);if(!line)continue;
      const value=normalize(ev(y,ds[0]));
      const size=dia(value)??(/^\d+(?:\.\d+)?$/.test(value)?Number(value):null);
      const count=number(y,qs[0]);
      if(size!==diameter||!Number.isSafeInteger(count)||count<=0)throw Error('سایز یا تعداد ردیف '+(y+1)+' با ستون طول میلگرد سازگار نیست.');
      pieces+=count;
     }
    }
    return {diameter,kg,orderKg:kg,length,pieces};
   });
   let totalKg;const overall=find(h=>/^وزن\s*کل\s*(?:\(|$)|^grand\s*total/i.test(h)).filter(r=>r>wr);
   if(summaryOnly&&overall.length>1)throw Error('جمع کل خلاصه مستقل یکتا نیست.');
   if(overall.length===1){
    const values=s.cells[overall[0]].flatMap((v,c)=>{
     const raw=normalize(ev(overall[0],c));
     const match=/^([\d,٬٫.]+)\s*(?:kg\.?|کیلوگرم|t|تن)?$/.exec(raw);
     if(!match)return [];
     const value=g.reportNumber(match[1]);
     return [[value,raw.replace(/[,٬]/g,'').replace(/٫/g,'.')]];
    });
    if(values.length===1){const [value,x]=values[0],declared=unit(x)||unit(s.cells[overall[0]].map(normalize).join(' '));if(declared){const actual=result.reduce((a,v)=>a+v.kg,0),target=value*(declared==='t'?1000:1),tolerance=(declared==='t'?1000:1)*(.5*10**(-((/^\d+\.(\d+)/.exec(x)?.[1]||'').length))+.000001);if(Math.abs(actual-target)>Math.max(tolerance,.02))throw Error('وزن کل با جمع وزن‌های تفکیکی سازگار نیست.');totalKg=target;}}
    if(summaryOnly&&totalKg===undefined)throw Error('مقدار یا واحد جمع کل خلاصه مستقل معتبر نیست.');
   }
   return {rows:result,errors:[],totalKg};
  }catch(e){return {rows:[],errors:[{row:wr+1,error:e.message}]}}
  }
 }
 function summarize(w,names=w.sheets.map(s=>s.name)){
  const groups=new Map(),errors=[],mappings={},sources=[];let included=0,totalKg=0,declared=false;
  for(const s of w.sheets.filter(sh=>names.includes(sh.name))){
   const manual=w.mapping?.[s.name];
   if(manual?.include===false||!nonempty(s))continue;
   const after=afterSummary(s),cfg=detect(s);
   if(!after&&!cfg){errors.push({sheet:s.name,error:'ستون قطر و وزن کل همراه با واحد، یا طول برش و تعداد، مشخص نیست.'});continue}
   if(cfg)mappings[s.name]=cfg;
   try{const result=after||g.summary(s,cfg);if(result.errors.length){errors.push(...result.errors.map(e=>({...e,sheet:s.name})));continue}if(!result.rows.length){errors.push({sheet:s.name,error:'ردیف معتبر میلگرد یافت نشد.'});continue}included++;totalKg+=result.totalKg??result.rows.reduce((n,x)=>n+x.kg,0);declared=declared||result.declared===true;
    sources.push({name:s.name,summaryOnly:result.summaryOnly===true,rows:result.rows});
    for(const v of result.rows){const x=groups.get(v.diameter)||{diameter:v.diameter,kg:0,orderKg:0,length:0,pieces:0};x.kg+=v.kg;x.orderKg+=v.orderKg;for(const k of ['length','pieces'])x[k]=x[k]===null||v[k]===null?null:x[k]+v[k];groups.set(v.diameter,x)}
   }catch(e){errors.push({sheet:s.name,error:e.message})}
  }
  // No guessed deduplication: identical independent summaries could refer to
  // the same detail table OR to distinct work. Ask the user to select sheets.
  const signature=rows=>JSON.stringify(rows.filter(x=>x.kg>0).map(x=>[x.diameter,Math.round(x.kg*100)/100]).sort((a,b)=>a[0]-b[0]));
  for(const a of sources.filter(x=>x.summaryOnly)){const key=signature(a.rows);if(key!=='[]'&&sources.some(b=>b.name!==a.name&&signature(b.rows)===key))errors.push({sheet:a.name,error:'خلاصه مستقل با وزن شیت دیگری یکسان است؛ برای جلوگیری از دوباره‌شماری فقط شیت‌های مستقل را انتخاب کنید.'});}
  if([...groups.values()].some(x=>![x.kg,x.orderKg].every(Number.isFinite)||[x.length,x.pieces].some(v=>v!==null&&!Number.isFinite(v))))errors.push({sheet:'جمع کل',error:'مجموع خارج از محدوده عددی است.'});
  const rows=[...groups.values()].sort((a,b)=>a.diameter-b.diameter).map(x=>({...x,equivalentBars:x.length===null?null:Math.ceil(x.length/12)}));
  return {rows:errors.length?[]:rows,errors,pending:errors.length>0||!included,mappings,totalKg:errors.length?null:totalKg,declared};
 }
 const sumRows=rows=>[['قطر mm','تعداد قطعه','طول کل m','وزن کل kg'],...rows.map(x=>[x.diameter,x.pieces??'',x.length??'',x.kg]),['جمع کل',rows.every(x=>x.pieces!==null&&x.pieces!==undefined)?rows.reduce((a,x)=>a+x.pieces,0):'',rows.every(x=>x.length!==null&&x.length!==undefined)?rows.reduce((a,x)=>a+x.length,0):'',rows.reduce((a,x)=>a+x.kg,0)]];
 function quickBook(data,state,labels,project='',title=data.t.name){
  const rows=[],styles={},merges=[],heights={},widths={0:200,1:110,2:130,3:120,4:140,5:140,6:170,7:160},width=8;
  const typed=v=>typeof v==='number'?(Number.isFinite(v)?v:(()=>{throw Error('مقدار گزارش نامعتبر')})()):String(v??'');
  function section(label,head,body){
   const r=rows.length;rows.push([label,...Array(width-1).fill('')]);merges.push([r,0,r,width-1]);heights[r]=34;styles[r+',0']={bold:true,fill:'#4b5bd6',color:'#ffffff',align:'center'};
   rows.push([...head,...Array(width-head.length).fill('')]);for(let c=0;c<width;c++)styles[(r+1)+','+c]={bold:true,fill:'#eef0ff',color:'#1d1c1a',align:'center',wrap:true};
   for(const values of body){const i=rows.length;rows.push([...values.map(typed),...Array(width-values.length).fill('')]);for(let c=0;c<width;c++)styles[i+','+c]={align:'center',vertical:'middle',wrap:true,...(i%2===0?{fill:'#fbfaf8'}:{})};heights[i]=Math.min(160,Math.max(30,...values.map((v,c)=>Math.ceil(String(v??'').length/Math.max(10,Math.floor(widths[c]/9)))*19)))}
  }
  section('متره سرانگشتی — '+title,['پروژه','مدل','مساحت m²','پرت ٪','وزن کل kg','طول کل m','وزن kg/m²'],[[project,data.t.name,data.totalArea,data.waste??state.waste??0,data.totals.total,data.totals.len,data.totals.m2]]);
  section('ریز متره میلگرد',['شرح','قطر mm','روش','وزن kg/m²','وزن کل kg','طول کل m'],data.rows.map(r=>[r.name,r.size,labels[r.method]||r.method,r.m2,r.total,r.lenTotal]));
  if(data.auxRows?.length)section('مصالح جانبی',['شرح','واحد','مقدار در m²','مقدار کل','قیمت واحد تومان','هزینه تومان','ملاحظات'],data.auxRows.map(r=>{const price=Number(state.auxPrices?.[r.key])||0;return [r.name,r.unit,r.qty,r.total,price,r.total*price,r.note||'']}));
  if(data.spacerRows?.length||data.coupler)section('اسپیسر و کوپلر',['شرح','نوع','ارتفاع mm','فاصله cm','تعداد خالص','تعداد کل','قیمت تومان','هزینه تومان'],[...(data.spacerRows||[]).map(r=>[r.name,r.type,r.h,r.mode==='rib'?r.rib+' × '+r.spacer:r.sx+' × '+r.sy,r.raw,r.total,r.price,r.cost]),...(data.coupler?[['کوپلر مکانیکی','کوپلر','','',data.coupler.base,data.coupler.count,data.coupler.price,data.coupler.cost]]:[])]);
  const summary={rows:data.bySize.map(r=>({diameter:Number(r.size),kg:r.total,orderKg:r.total,length:r.lenTotal,pieces:null,equivalentBars:Math.ceil(r.lenTotal/12)})),errors:[]};
  const sh=g.validateSheet({...g.sheet('متره میلگرد'),cells:rows.map(row=>row.map(String)),styles,merges,widths,heights,rtl:true});
  return {workbook:{version:1,sheets:[sh],active:0,project,title,location:'',reference:'',mapping:{},quickSnapshot:{model:data.t.id,rows:data.rows,reportRows:rows,parameters:state.params||{},formState:JSON.parse(JSON.stringify(state)),area:data.totalArea,waste:data.waste??state.waste,totals:data.totals,auxiliary:data.auxRows||[],spacers:data.spacerRows||[],coupler:data.coupler||{}}},summary};
 }
 return {detect,afterSummary,summarize,sumRows,quickBook};
}
module.exports={createRebarReports};
