// Print pagination uses the measured table row heights at the actual A4
// landscape content width. Oversized groups are continued without changing data.
export function planPages(groups,budget,continuationHeight=28){
 if(!Number.isFinite(budget)||budget<=continuationHeight)throw Error('ارتفاع قابل چاپ کافی نیست');
 const pages=[];let page=[],remaining=budget;
 const flush=()=>{if(page.length)pages.push(page);page=[];remaining=budget};
 for(const group of groups){
  const total=group.heights.reduce((a,b)=>a+b,0);
  if(total<=budget){if(total>remaining)flush();page.push({group,start:0,end:group.heights.length,continued:false});remaining-=total;continue}
  if(page.length)flush();
  let start=0;
  while(start<group.heights.length){
   const continued=start>0;let end=start,used=continued?continuationHeight:0;
   while(end<group.heights.length&&(used+group.heights[end]<=budget||end===start)){used+=group.heights[end];end++}
   page.push({group,start,end,continued});remaining=Math.max(0,budget-used);start=end;
   if(start<group.heights.length)flush();
  }
 }
 flush();return pages;
}
export async function prepareTotalPrint(){
 const source=document.querySelector('.total-takeoff:not([hidden]) .total-print[data-detail-report]');
 if(!source)return 0;
 document.querySelector('.total-paginated')?.remove();
 const original=source.querySelector('table'),root=document.createElement('div');root.className='total-print total-paginated';root.setAttribute('aria-hidden','true');source.after(root);
 try{
  await document.fonts.ready;
  const shell=()=>{const section=document.createElement('section');section.className='total-print-page';const title=source.querySelector('h2').cloneNode(true),table=document.createElement('table');table.className='dm-table';table.append(original.tHead.cloneNode(true));section.append(title,table);return {section,table,title}};
  const sample=shell();root.append(sample.section);
  const groups=[...original.tBodies].map((body,index)=>({index,parent:body.dataset.parent||'',rows:[...body.rows],heights:[]}));
  for(const g of groups){const b=sample.table.createTBody();for(const row of g.rows)b.append(row.cloneNode(true));g.copy=b}
  const ruler=document.createElement('div');ruler.style.height='190mm';sample.section.append(ruler);
  const available=ruler.getBoundingClientRect().height; ruler.remove();
  const heading=sample.title.getBoundingClientRect().height+sample.table.tHead.getBoundingClientRect().height+22;
  const budget=Math.floor(available-heading-14);
  for(const g of groups){g.heights=[...g.copy.rows].map(row=>Math.ceil(row.getBoundingClientRect().height)+1);delete g.copy}
  const marker=sample.table.createTBody().insertRow().insertCell();marker.colSpan=original.tHead.rows[0].cells.length;marker.textContent='ادامه کسورات ردیف ۹۹۹۹۹';marker.className='total-continuation';
  const continuationHeight=Math.ceil(marker.getBoundingClientRect().height)+3;
  const pages=planPages(groups,budget,continuationHeight);
  root.replaceChildren();
  for(const [i,segments] of pages.entries()){
   const {section,table,title}=shell();title.append(' · '+(i+1)+' / '+pages.length);
   for(const s of segments){
    const b=table.createTBody();
    if(s.continued){const c=b.insertRow().insertCell();c.colSpan=original.tHead.rows[0].cells.length;c.className='total-continuation';c.textContent='ادامه کسورات ردیف '+s.group.parent}
    for(const row of s.group.rows.slice(s.start,s.end))b.append(row.cloneNode(true));
    if(s.group.heights.slice(s.start,s.end).some(h=>h>budget))b.classList.add('total-oversized-row');
   }
   root.append(section);
  }
  source.classList.add('total-print-original');return pages.length;
 }catch(e){root.remove();throw e}
}
export function clearTotalPrint(){document.querySelector('.total-paginated')?.remove();document.querySelector('.total-print-original')?.classList.remove('total-print-original')}
