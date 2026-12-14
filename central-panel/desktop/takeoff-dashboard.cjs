'use strict';

const dashboardCss=String.raw`
 @media screen{
 dialog.dm-takeoff-dashboard{--takeoff-ink:var(--dm-accent);--takeoff-soft:var(--dm-accent-soft);box-sizing:border-box;direction:rtl;width:100%;height:100%;max-width:none;max-height:none;margin:auto;padding:0;overflow:auto;overscroll-behavior:contain;border:0;background:var(--dm-bg);color:var(--dm-text);font:14px/1.65 var(--dm-font,Tahoma,sans-serif)}
 #dm-concrete-landing{--takeoff-ink:var(--dm-success,var(--dm-accent));--takeoff-soft:var(--dm-success-soft,var(--dm-accent-soft))}
 dialog.dm-takeoff-dashboard::backdrop{background:var(--dm-bg)}
 .dm-takeoff-dashboard *{box-sizing:border-box}
 .dm-takeoff-frame{width:min(100%,1150px);margin-inline:auto;padding:clamp(14px,3vw,30px);display:grid;gap:16px;container-type:inline-size}
 .dm-takeoff-hero{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px;min-block-size:120px;padding:19px clamp(14px,3vw,26px);border:1px solid var(--dm-border);border-radius:13px;background:linear-gradient(110deg,var(--takeoff-soft),var(--dm-surface) 68%)}
 .dm-takeoff-hero::before{content:'';position:absolute;inset:0;z-index:-1;opacity:.55;mask-image:linear-gradient(to right,#000,transparent 70%);background-image:linear-gradient(var(--dm-border) 1px,transparent 1px),linear-gradient(90deg,var(--dm-border) 1px,transparent 1px);background-size:22px 22px;pointer-events:none}
 .dm-takeoff-hero h2{font-size:clamp(21px,3vw,30px);line-height:1.3;margin:0;color:var(--dm-text)}
 .dm-takeoff-hero h2:focus{outline:none}
 .dm-takeoff-context{display:block;margin-block-start:5px;color:var(--dm-muted);overflow-wrap:anywhere}
 .dm-takeoff-dashboard button{color:var(--dm-text);font:inherit;cursor:pointer}
 button.dm-takeoff-library{border:1px solid var(--dm-border);border-radius:8px;padding:8px 12px;background:var(--dm-surface)}
 .dm-takeoff-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0}
 .dm-takeoff-metric,button.dm-takeoff-action,.dm-takeoff-actions,.dm-takeoff-recent{min-width:0;border:1px solid var(--dm-border);border-radius:11px;background:var(--dm-surface);padding:13px 16px}
 .dm-takeoff-metric{display:grid;grid-row:span 2;grid-template-rows:subgrid;gap:4px;min-block-size:93px}
 .dm-takeoff-metric dt{font-size:13px;font-weight:700}.dm-takeoff-metric dd{margin:0;font-size:27px;line-height:1.35;font-weight:700;color:var(--takeoff-ink);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
 .dm-takeoff-metric small{margin-inline-start:5px;font-size:12px;font-weight:500;color:var(--dm-muted)}
 .dm-takeoff-work{display:grid;grid-template-columns:minmax(245px,.84fr) minmax(0,1.16fr);gap:14px;align-items:stretch}
 .dm-takeoff-actions{display:grid;align-content:start;gap:8px}
 .dm-takeoff-actions h3,.dm-takeoff-recent h3{font-size:15px;margin:0 0 5px;color:var(--dm-text)}
 button.dm-takeoff-action{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;text-align:start;align-content:center;min-height:72px}
 .dm-takeoff-action strong{font-size:15px;color:var(--takeoff-ink)}
 .dm-takeoff-action small{grid-column:1;font-size:12px;color:var(--dm-muted)}
 .dm-takeoff-action span{grid-column:2;grid-row:1/3;align-self:center;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;color:var(--takeoff-ink);background:var(--takeoff-soft)}
 .dm-takeoff-dashboard button:hover,.dm-takeoff-dashboard button:focus-visible{background:var(--takeoff-soft);border-color:var(--takeoff-ink)}
 .dm-takeoff-dashboard button:focus-visible{outline:2px solid var(--takeoff-ink);outline-offset:2px}
 .dm-takeoff-recent {min-block-size:182px}
 .dm-takeoff-recent h3{margin-block-end:10px}
 .dm-takeoff-recent ul{padding:0;margin:0;list-style:none}
 .dm-takeoff-recent li{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:4px 14px;padding:9px 0;border-block-start:1px solid var(--dm-border)}
 .dm-takeoff-recent li :is(bdi,span){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 .dm-takeoff-recent li span{text-align:end}
 .dm-takeoff-recent li bdi{text-align:right;font-weight:600}.dm-takeoff-recent span,.dm-takeoff-recent p{font-size:12px;color:var(--dm-muted);margin:0}
 .dm-takeoff-recent p{padding:12px 0;border-block-start:1px solid var(--dm-border)}
 @container (width < 580px){.dm-takeoff-work{grid-template-columns:minmax(0,1fr)}.dm-takeoff-recent{min-block-size:0}}
 @container (width < 390px){.dm-takeoff-metrics,.dm-takeoff-recent li{grid-template-columns:minmax(0,1fr)}.dm-takeoff-metric{min-block-size:0}.dm-takeoff-recent li span{text-align:start}}
 }
 @media print{dialog.dm-takeoff-dashboard{display:none!important}}
`;

function createTakeoffDashboard({id,title,actions,library,read},css){
 const element=(tag,cls,content)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(content!==undefined)node.textContent=content;
  return node
 };
 const format=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2});
 const style=element('style','',css);
 document.head.append(style);
 const dialog=element('dialog','dm-takeoff-dashboard');
 dialog.id=id;dialog.setAttribute('aria-labelledby',id+'-title');
 dialog.addEventListener('cancel',event=>event.preventDefault());
 const frame=element('div','dm-takeoff-frame'),hero=element('div','dm-takeoff-hero'),heading=element('div');
 const titleNode=element('h2','',title),context=element('bdi','dm-takeoff-context');
 titleNode.id=id+'-title';titleNode.tabIndex=-1;
 heading.append(titleNode,context);hero.append(heading);
 function entry(item,cls){
  const button=element('button',cls);button.type='button';button.dataset.takeoffEntry=item.key;
  button.addEventListener('click',item.open);
  return button
 }
 if(library){
  const button=entry(library,'dm-takeoff-library');button.textContent=library.label;hero.append(button)
 }
 const metrics=element('dl','dm-takeoff-metrics'),actionRow=element('section','dm-takeoff-actions');
 actionRow.append(element('h3','','روش متره'));
 for(const action of actions){
  const button=entry(action,'dm-takeoff-action'),arrow=element('span','','←');
  button.setAttribute('aria-label',action.label);arrow.setAttribute('aria-hidden','true');
  button.append(element('strong','',action.label),element('small','',action.note),arrow);actionRow.append(button)
 }
 const recent=element('section','dm-takeoff-recent'),work=element('div','dm-takeoff-work');
 work.append(actionRow,recent);frame.append(hero,metrics,work);dialog.append(frame);document.body.append(dialog);
 function show(){
  const data=read();
  context.textContent=data.context;
  metrics.replaceChildren(...data.metrics.map(({key,label,value,unit})=>{
   const card=element('div','dm-takeoff-metric');card.dataset.metric=key;
   const quantity=element('dd','',value===null?'—':format.format(value));
   if(value!==null&&unit)quantity.append(element('small','',unit));
   card.append(element('dt','',label),quantity);
   return card
  }));
  recent.replaceChildren(element('h3','',data.recentTitle));
  if(data.items.length){
   const list=element('ul');
   for(const item of data.items){
    const row=element('li'),label=element('bdi','',item.name),details=element('span','',item.details);
    label.title=item.name;details.title=item.details;row.append(label,details);list.append(row)
   }
   recent.append(list)
  }else recent.append(element('p','',data.empty));
  if(!dialog.open){dialog.showModal();titleNode.focus({preventScroll:true})}
 }
 return {dialog,show}
}

module.exports={dashboardCss,createTakeoffDashboard};
