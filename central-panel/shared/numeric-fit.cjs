'use strict';
// Screen-only typography. Preserve exact text, digits, units, stored data and print styles.
function installNumericFit(){
 if(window.dmNumericFit)return;
 const selector='.metric > .value,.kpi .val,.dm-takeoff-metric dd,.total-result-row strong,.total-kpi strong';
 const cells='.tbl td,.dm-table td,.total-analysis-table td';
 const numeric=/^\s*[+\-−(]?[0-9۰-۹٠-٩][0-9۰-۹٠-٩.,٫٬،\u00a0\u202f /:%٪−+\-()]*\s*$/u;
 const style=document.createElement('style');
 style.textContent='@media screen{'+selector.replace(/,/g,',')+'{min-inline-size:0;max-inline-size:100%;white-space:nowrap!important;overflow-wrap:normal!important;word-break:normal!important;font-variant-numeric:tabular-nums;box-sizing:border-box}.metric>.value,.kpi .val,.dm-takeoff-metric dd,.total-kpi strong{display:block}.total-result-row strong{flex:0 1 58%;text-align:end;min-width:0}.total-result-row>span{min-width:0;overflow-wrap:anywhere}.dm-numeric-fit{font-size:var(--dm-number-fit-size)!important}.dm-numeric-overflow{overflow-x:auto;scrollbar-width:thin}.dm-numeric-cell{white-space:nowrap!important;overflow-wrap:normal!important;word-break:normal!important;font-variant-numeric:tabular-nums}.dm-input[type=number],.input[type=number],input[dir=ltr]{font-variant-numeric:tabular-nums}}';
 document.head.append(style);
 const nodes=new Set(),owners=new Set();let frame=0,dirty=true,fontsReady=false;
 const resize=new ResizeObserver(()=>queue(false));
 function queue(scan=true){dirty||=scan;if(!frame)frame=requestAnimationFrame(run)}
 function collect(){
  for(const n of nodes)if(!n.isConnected)nodes.delete(n);
  for(const n of document.querySelectorAll(selector))nodes.add(n);
  const next=new Set([...nodes].map(n=>n.parentElement).filter(Boolean));
  for(const n of owners)if(!next.has(n)){resize.unobserve(n);owners.delete(n)}
  for(const n of next)if(!owners.has(n)){owners.add(n);resize.observe(n)}
  // Do not touch spreadsheet editors, document previews or printed sheets.
  for(const cell of document.querySelectorAll(cells)){
   if(cell.closest('#dm-grid-dialog,.preview-doc,.total-print,.total-paginated,#print-host'))continue;
   const value=cell.textContent.trim();
   cell.classList.toggle('dm-numeric-cell',numeric.test(value)&&!cell.querySelector('input,select,button,textarea'));
  }
 }
 function width(n){const r=document.createRange();r.selectNodeContents(n);return r.getBoundingClientRect().width}
 function fit(n){
  if(!n.isConnected||!n.getClientRects().length||n.clientWidth===0)return;
  n.classList.remove('dm-numeric-fit','dm-numeric-overflow');n.style.removeProperty('--dm-number-fit-size');
  const cs=getComputedStyle(n),max=parseFloat(cs.fontSize),available=n.clientWidth-parseFloat(cs.paddingLeft||0)-parseFloat(cs.paddingRight||0);
  if(!Number.isFinite(max)||available<=0)return;
  const measured=width(n);if(measured<=available+.2)return;
  let low=Math.min(max,10),high=max;
  const set=size=>{n.style.setProperty('--dm-number-fit-size',size+'px');n.classList.add('dm-numeric-fit')};
  set(low);
  if(width(n)>available+.2){n.classList.add('dm-numeric-overflow');return}
  for(let i=0;i<9;i++){const mid=(low+high)/2;set(mid);if(width(n)<=available-.2)low=mid;else high=mid}
  set(Math.floor(low*10)/10);
 }
 function run(){frame=0;if(dirty){dirty=false;collect()}for(const n of nodes)fit(n)}
 // Child/text changes are sufficient; ignore our own style/class writes.
 const relevant=selector+','+cells;
 new MutationObserver(records=>{
  for(const r of records){
   if(r.type==='attributes'){queue(false);return}
   const target=r.target.nodeType===1?r.target:r.target.parentElement;
   if(target?.closest(relevant)||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches(relevant)||n.querySelector(relevant)))){queue();return}
  }
 }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','open']});
 window.addEventListener('resize',()=>queue(false));
 window.addEventListener('dm-font-catalog-change',()=>queue(false));
 document.fonts?.addEventListener('loadingdone',()=>queue(false));
 document.fonts?.ready.then(()=>{fontsReady=true;queue(false)});
 window.dmNumericFit=()=>{dirty=true;if(frame)cancelAnimationFrame(frame);run()};
 queue();
}
const numericFitScript=()=>'('+installNumericFit.toString()+')();';
module.exports={installNumericFit,numericFitScript};
