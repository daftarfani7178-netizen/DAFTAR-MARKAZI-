'use strict';
const projects=require('../shared/contract-projects.cjs').createProjectModel();
const tools=require('../shared/exact-project.cjs').createProjectTools(require('../shared/exact-geometry.cjs').createExactEngine(),require('../shared/exact-models.cjs'));
const model=require('../shared/statement-takeoff.cjs').createStatementTakeoff();
const key='dm-concrete-transfer-v1';
function createTransfers(storage,takeoffStorage,ledger){
 const catalog=()=>projects.validate(ledger.projectCatalog());
 function records(kind){
  if(kind==='concrete')return JSON.parse(takeoffStorage.handle({op:'get',key})||'[]');
  if(kind==='exact-rebar'){
   const raw=storage.handle({op:'get',key:'dm-takeoff-library-rebar-v1'});
   const library=require('../shared/takeoff-library.cjs').createTakeoffLibrary(require('../shared/grid-core.cjs').createGrid());
   return require('../shared/statement-rebar.cjs').exactRebarSources(raw?library.validateRecords(JSON.parse(raw)):[]);
  }
  if(kind!=='total')throw Error('نوع متره نامعتبر');
  const state=JSON.parse(takeoffStorage.handle({op:'get',key:'dm-total-takeoff-v1'})||'{"version":1,"records":[]}');
  if(state.version!==1||!Array.isArray(state.records)||state.records.length>5000||state.records.some(r=>!r.id||!Number.isSafeInteger(r.revision)||!Array.isArray(r.rows)))throw Error('کتابخانه متره نامعتبر');
  return state.records;
 }
 function publish({project,locationId}){
  const p=tools.parse(project);
  if(!p.dmProjectRef)throw Error('ابتدا پروژه دفترچه را انتخاب کنید');
  const ref=projects.reference(catalog(),p.dmProjectRef.projectId,locationId);
  const rows=tools.totals(p.rows).filter(r=>['m²','m³'].includes(r.unit)&&r.quantity>0).map(r=>({
   label:r.label+' · '+(r.source==='site'?'کارگاه':r.source),unit:r.unit,kind:'net',value:r.quantity
  }));
  if(!rows.length)throw Error('سطح یا حجم مثبت ثبت نشده است');
  const list=records('concrete'),id='concrete:'+ref.locationId,i=list.findIndex(r=>r.id===id);
  if(i>=0&&JSON.stringify(list[i].rows)===JSON.stringify(rows))return list[i].revision;
  const record={id,revision:(list[i]?.revision||0)+1,dmProjectRef:ref,project:ref.project,space:ref.site,description:'بتن و سطوح',rows};
  if(i<0)list.push(record);else list[i]=record;
  takeoffStorage.handle({op:'set',key,value:JSON.stringify(list)});
  return record.revision;
 }
 function choices(kind){
  const db=catalog(),list=records(kind);
  const grouped=new Map();
  for(const r of list){
   const ref=r.dmProjectRef;if(!ref)continue;
   if(!grouped.has(ref.projectId))grouped.set(ref.projectId,[]);
   grouped.get(ref.projectId).push(r);
  }
  return [...grouped].flatMap(([projectId,group])=>{
   const byId=new Map(group.map(r=>[r.id,r]));
   return model.candidates(group,{dmProjectRef:{projectId,locationId:projectId}},db,true)
    .map(row=>{
     const r=byId.get(row.recordId),base=r.rows[row.index-2];
     const net=r.rows[row.index-1];
     let theoretical=row.value;
     if(row.kind==='order'){
      if(base?.kind==='consumption'&&base.unit===row.unit&&net?.kind==='waste')theoretical=base.value;
      else if(net?.kind==='net'&&net.unit===row.unit)theoretical=net.value;
     }
     return {...row,theoretical,source:kind,dmProjectRef:r.dmProjectRef};
    });
  });
 }
 function orderSource(order,index){
  const item=order?.items?.[index],ref=item?.dmSource,place=order?.dmProjectRef;
  if(!Number.isSafeInteger(index)||index<0||!ref||!place?.projectId||!place.locationId)throw Error('سفارش به ردیف متره متصل نیست');
  const source=ref.source||'total';
  const matches=choices(source).filter(row=>row.dmProjectRef.projectId===place.projectId&&
   row.dmProjectRef.locationId===place.locationId&&row.recordId===ref.recordId&&model.sameRow(ref,row));
  if(matches.length!==1)throw Error('ردیف یکتای متره در محل این سفارش پیدا نشد. حذف، جایگزینی یا تغییر محل را بررسی کنید.');
  const row=matches[0];
  if(row.revision<ref.revision||model.unit(item.unit)!==model.unit(row.unit))throw Error('نسخه یا واحد متره با سفارش سازگار نیست');
  return row;
 }
 return {records,publish,choices,orderSource};
}
module.exports={createTransfers};
