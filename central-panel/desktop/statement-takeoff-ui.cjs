'use strict';
const {createStatementTakeoff}=require('../shared/statement-takeoff.cjs');
function installStatementTakeoff(createModel){
 const model=createModel(),store=window.Store,view=document.getElementById('view');
 if(!view||!window.api?.statementTakeoff)return;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const btn=(text,fn,cls='btn btn-ghost')=>{const n=el('button',text,cls);n.type='button';n.onclick=fn;return n};
 const field=(label,input)=>{const n=el('label',undefined,'field');n.append(el('span',label),input);return n};
 const select=()=>el('select',undefined,'select');
 const opt=(s,label,value='')=>s.add(new Option(label,value));
 async function open(rebar=false,concrete=false){
  const kind=concrete?'concrete':rebar?'exact-rebar':'total';
  const list=statementId=>window.api.statementTakeoff(kind!=='total'?{source:kind,op:'list',statementId}:statementId);
  const title=concrete?'ورود از بتن و سطوح':rebar?'ورود از متره دقیق میلگرد':'ورود از متره کل';
  if(document.querySelector('dialog[open]'))return;
  document.getElementById('dm-statement-takeoff')?.remove();
  if(!window.dmContractFlush?.()){UI.toast('ابتدا ذخیره قراردادها را بررسی کنید','err');return}
  const d=el('dialog',undefined,'dm-contract-files');d.id='dm-statement-takeoff';
  const header=el('header',undefined,'dm-cf-header');header.append(el('h2',title),btn('بازگشت',()=>d.close()));
  const controls=el('div',undefined,'dm-st-link-controls'),st=select(),it=select(),source=select(),preview=el('p','','dm-cf-status'),status=el('p','','dm-cf-status');
  st.dataset.stLinkStatement='';it.dataset.stLinkItem='';source.dataset.stLinkSource='';
  const apply=btn('ثبت در ریز متره',async()=>{
   try{
    apply.disabled=true;st.disabled=it.disabled=source.disabled=true;status.textContent='';
    const old=source.value===''?null:choices[Number(source.value)];if(!old||!it.value||!st.value)throw Error('همه فیلدها را انتخاب کنید');
    const request={source:kind,statementId:st.value,itemId:it.value,recordId:old.recordId,revision:old.revision,index:old.index,key:old.key};
    const previous=statements().find(s=>s.id===st.value)?.riz?.find(r=>r.itemId===it.value&&r.dmTakeoffRef?.recordId===old.recordId&&r.dmTakeoffRef.key===old.key);
    if(previous&&previous.dmTakeoffRef.revision<old.revision){
     if(!confirm('جایگزینی مقدار '+previous.count+' نسخه '+previous.dmTakeoffRef.revision+' با '+old.value+' '+old.unit+' نسخه '+old.revision+' در همین پیش‌نویس؟')){apply.disabled=false;st.disabled=it.disabled=source.disabled=false;return}
     request.replaceId=previous.id;request.previousRevision=previous.dmTakeoffRef.revision;
    }
    const fresh=await list(request.statementId);
    if(!d.open)return;
    const matching=fresh.find(x=>x.recordId===old.recordId&&x.revision===old.revision&&x.key===old.key&&x.index===old.index&&x.value===old.value&&x.unit===old.unit);
    if(!matching)throw Error('مرجع تغییر کرده است؛ دوباره انتخاب کنید');
    // Main process prepares the exact saved quantity against the committed contract snapshot.
    const row=await window.api.statementTakeoff(request);
    if(!d.open)return;
    if(row.dmTakeoffRef.value!==old.value)throw Error('مقدار مرجع تغییر کرده است؛ دوباره انتخاب کنید');
    const db=store.get(),target=db.statements.find(x=>x.id===request.statementId);
    if(!target||target.status!=='draft'||!window.dmContractFlush?.())throw Error('صورت‌وضعیت تغییر کرده است');
    const before=JSON.parse(JSON.stringify(db)),next={...target,riz:request.replaceId?target.riz.map(r=>r.id===request.replaceId?row:r):[...(target.riz||[]),row]};
    db.statements=db.statements.map(x=>x.id===target.id?next:x);
    if(!window.dmContractFlush?.()){for(const k of Object.keys(db))delete db[k];Object.assign(db,before);throw Error('ذخیره ناموفق؛ ردیف ثبت نشد')}
    d.close();window.Statements.open(next.id);UI.toast('ردیف متره ثبت شد','ok');
   }catch(e){status.textContent=e.message.split('Error: ').pop();apply.disabled=false;st.disabled=it.disabled=source.disabled=false}
  },'btn btn-primary');
  apply.dataset.stLinkApply='';apply.disabled=true;
  controls.append(field('صورت‌وضعیت',st),field('آیتم قرارداد',it),field(rebar?'وزن خالص به تفکیک سایز (بدون پرت)':'مقدار ثبت‌شده',source));
  d.append(header,controls,preview,status,apply);document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal();
  const statements=()=>store.get().statements.filter(s=>s.status==='draft'&&store.contractById(s.contractId)?.dmProjectRef);
  opt(st,'انتخاب کنید');for(const s of statements()){const c=store.contractById(s.contractId);opt(st,[c.no,c.subject,'صورت‌وضعیت '+s.no].filter(Boolean).join(' / '),s.id)}
  let choices=[],generation=0;
  function update(){
   source.replaceChildren();opt(source,'انتخاب کنید');
   const item=store.contractById(statements().find(x=>x.id===st.value)?.contractId)?.items?.find(x=>x.id===it.value);
   for(const [i,q] of choices.entries())if(item&&model.unit(q.unit)===model.unit(item.unit))opt(source,[q.label,q.description,q.location,Math.round(q.value*1000)/1000+' '+q.unit,'v'+q.revision].filter(Boolean).join(' · '),String(i));
   apply.disabled=true;preview.textContent='';
  }
  st.onchange=async()=>{const g=++generation;it.replaceChildren();opt(it,'انتخاب کنید');choices=[];update();status.textContent='';
   const c=store.contractById(statements().find(x=>x.id===st.value)?.contractId);if(!c)return;
   for(const x of c.items||[])if(!rebar||model.unit(x.unit)==='kg')opt(it,x.desc+' ('+x.unit+')',x.id);
   try{const rows=await list(st.value);if(g===generation&&d.open){choices=rows;update();if(rebar&&it.options.length===1)status.textContent='قرارداد آیتم کیلوگرمی ندارد';else if(!rows.length)status.textContent=rebar?'متره دقیق دارای خلاصه وزن و محل منطبق با قرارداد یافت نشد':'متره ثبت‌شده سازگار با محل قرارداد یافت نشد'}}catch(e){if(g===generation)status.textContent=e.message}
  };
  it.onchange=update;
  source.onchange=()=>{const q=source.value===''?null:choices[Number(source.value)];preview.textContent=q?'مقدار دوره: '+new Intl.NumberFormat('fa-IR',{maximumFractionDigits:3}).format(Math.round(q.value*1000)/1000)+' '+q.unit:'';apply.disabled=!q};
  update();
 }
 function amend(){
  if(document.querySelector('dialog[open]'))return;
  const d=el('dialog',undefined,'dm-contract-files'),cs=select(),items=select(),delta=el('input'),msg=el('p');
  d.id='dm-amend';delta.type='number';delta.step='0.001';delta.className='input';
  opt(cs,'انتخاب کنید');
  for(const c of store.get().contracts)if(c.status!=='canceled'&&c.items?.length)opt(cs,[c.no,c.subject].join(' / '),c.id);
  cs.onchange=()=>{
   items.replaceChildren();opt(items,'انتخاب کنید');
   for(const i of store.contractById(cs.value)?.items||[])opt(items,[i.code,i.desc,i.unit].filter(Boolean).join(' / '),i.id);
  };
  const submit=btn('بررسی و ثبت الحاقیه',()=>{
   try{
    if(!window.dmContractFlush())throw Error('ذخیره قبلی کامل نشده است');
    const c=store.contractById(cs.value),it=c?.items.find(i=>i.id===items.value);
    if(!it||c.status==='canceled'||!delta.checkValidity())throw Error('قرارداد، آیتم و تغییر مقدار را بررسی کنید');
    const a=store.quantityAmendment(c,it,store.get().statements,delta.valueAsNumber);
    const note=it.desc+' از '+a.before+' به '+a.after+' '+it.unit+' از دوره '+a.dmQuantity.fromSeq;
    if(!confirm(note+'، تغییر مبلغ '+a.amountDelta+' ریال. ثبت شود؟'))return;
    const prev=c.addenda;
    c.addenda=[...(prev||[]),{...a,no:String((prev||[]).length+1),id:crypto.randomUUID(),date:U.jStr(U.todayJ()),daysDelta:0,note}];
    if(!window.dmContractFlush()){c.addenda=prev;throw Error('ذخیره ناموفق بود')}
    d.close();App.rerender();UI.toast('الحاقیه ثبت شد','ok');
   }catch(e){msg.textContent=e.message}
  },'btn btn-primary');
  const fields=el('div',undefined,'dm-st-link-controls');
  fields.append(field('قرارداد',cs),field('آیتم',items),field('افزایش (+) یا کاهش (−)',delta));
  d.append(el('h2','الحاقیه مقدار قرارداد'),fields,msg,submit,btn('انصراف',()=>d.close()));
  document.body.append(d);d.onclose=()=>d.remove();d.showModal();
 }
 function enhance(){
  const anchor=view.querySelector('#st-save,#btn-new-st,#btn-new-empty');
  if(anchor&&!document.getElementById('dm-statement-takeoff-open')){const b=btn('ورود از متره کل',()=>open());const bar=btn('ورود از متره دقیق میلگرد',()=>open(true));bar.id='dm-statement-rebar-open';b.id='dm-statement-takeoff-open';const concrete=btn('ورود از بتن و سطوح',()=>open(false,true));concrete.id='dm-statement-concrete-open';const a=btn("الحاقیه مقدار",amend);a.id="dm-amend-open";anchor.after(b,bar,concrete,a)}
  // A source-linked row is a historical snapshot, not editable geometry; remove and explicitly re-import if needed.
  const linked=new Map(store.get().statements.flatMap(s=>(s.riz||[]).filter(r=>r.dmTakeoffRef).map(r=>[r.id,r])));
  for(const input of view.querySelectorAll('#riz-tbl input[data-r]'))if(linked.has(input.dataset.r)){input.readOnly=true;input.title='مقدار ثبت‌شده از متره؛ برای اصلاح، ردیف را حذف و دوباره وارد کنید';if(input.dataset.k==='count')input.value=window.U.fmtNum(linked.get(input.dataset.r).count,3)}
 }
 const style=el('style');style.textContent='@media screen{.dm-st-link-controls{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin:14px 0}.dm-st-link-controls>.field{display:grid;gap:5px;min-width:0}.dm-st-link-controls select{width:100%;min-width:0;max-width:100%;height:36px}}';document.head.append(style);
 new MutationObserver(enhance).observe(view,{childList:true,subtree:true});enhance();
}
const statementTakeoffScript=()=>'('+installStatementTakeoff.toString()+')('+createStatementTakeoff.toString()+');';
module.exports={statementTakeoffScript};
