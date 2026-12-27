import {cloneRecord,itemOf} from './total-takeoff-model.js';

// Preserve linked project and geometry references; these records must be managed
// from their source workflows until reference-aware deletion is available.
export function selectedRecords(state,ids){
 const wanted=new Set(ids);
 if(!wanted.size||wanted.size!==ids.length)throw Error('ردیف معتبر انتخاب کنید');
 const rows=state.records.filter(r=>wanted.has(r.id));
 if(rows.length!==wanted.size)throw Error('بعضی ردیف‌ها دیگر موجود نیستند');
 return rows;
}
export function copySelected(state,ids,newId,now){
 let next=state;
 for(const row of selectedRecords(state,ids))next=cloneRecord(next,row.id,newId(),now);
 return next;
}
export function deleteSelected(state,ids){
 const rows=selectedRecords(state,ids),wanted=new Set(ids);
 const linked=[...state.records,state.draft,...(state.typeDrafts||[])].filter(Boolean).some(r=>(r.sources||[]).some(s=>s.kind==='record'&&wanted.has(s.sourceId)));
 if(rows.some(r=>r.dmProjectRef||r.superseded||itemOf(r.item).method==='manualMass'||state.advancedJobs.some(j=>j.recordIds.includes(r.id)))||linked)throw Error('حذف ردیف وابسته به پروژه، برداشت تخصصی، نسخه مرجع یا هندسه مجاز نیست');
 return {...state,records:state.records.filter(r=>!wanted.has(r.id))};
}
