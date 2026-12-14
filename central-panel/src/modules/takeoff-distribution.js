// Compare one quantity (label, kind, unit) at a time; never add unlike quantities.
export const metricKey=q=>JSON.stringify([q.kind,q.label,q.unit]);
export function distribution(records,key){
 const entries=[];
 for(const r of records){if(r.superseded)continue;const q=r.rows.find(q=>metricKey(q)===key);if(!q||!Number.isFinite(q.value)||q.value<0)continue;entries.push({id:r.id,label:r.title,value:q.value,unit:q.unit,draft:!!r.draft})}
 const total=entries.reduce((sum,e)=>sum+e.value,0);
 return {total,entries:entries.map(e=>({...e,percent:total?100*e.value/total:0}))};
}
export function comparableMetrics(records){
 const map=new Map();for(const r of records)if(!r.superseded)for(const q of r.rows)if(['net','geometry','consumption','order','payment'].includes(q.kind)&&Number.isFinite(q.value)&&q.value>=0)map.set(metricKey(q),q);
 return [...map.values()].sort((a,b)=>(a.kind==='net'?0:a.kind==='geometry'?1:2)-(b.kind==='net'?0:b.kind==='geometry'?1:2));
}
