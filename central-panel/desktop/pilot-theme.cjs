'use strict';
// Screen-only adapter: no legacy source, partition, DOM or print changes.
const {readFileSync}=require('node:fs');
const path=require('node:path');
const tokens=readFileSync(path.join(__dirname,'../src/styles/tokens.css'),'utf8');
const vars=(selector)=>{const start=tokens.indexOf(selector+' {');if(start<0)throw Error('Missing design tokens');return (tokens.slice(start,tokens.indexOf('}',start)).match(/--dm-[\w-]+\s*:[^;{}]+;/g)||[]).join('')};
const light=vars(':root'),dark=vars(':root[data-theme=dark]');
const maps={
 'checklists-permit':'bg:bg panel:surface ink:text muted:muted line:border navy:text blue:accent soft:sidebar green:success gold:warning shadow:shadow',
 'checklists-asbuilt-shop':'bg:bg bg2:sidebar panel:surface panel2:sidebar line:border line2:control-border tx:text tx2:muted tx3:muted desc:muted green:success amber:warning red:danger blue:accent chip:sidebar hover:hover sel:accent-soft gold:accent gold-soft:accent shadow:shadow radius:radius-card radius-sm:radius',
 'rebar':'bg:bg panel:surface panel-2:sidebar line:border line-2:control-border txt:text muted:muted dim:muted accent:accent accent-2:accent accent-deep:accent-solid amber:warning green:success radius:radius-card',
 'concrete':'bg:bg panel:surface panel-2:sidebar line:border line-2:control-border txt:text muted:muted dim:muted accent:accent accent-2:accent accent-deep:accent-solid amber:warning green:success radius:radius-card card:surface card-2:sidebar thead:sidebar btn-bg:surface chip-bg:sidebar toast-bg:surface strip-bg:surface list-txt:muted td-txt:text code-txt:accent shadow-panel:shadow overlay-bg:overlay',
 'correspondence':'bg:bg bg-2:sidebar panel:surface panel-2:sidebar panel-3:hover line:border line-2:border txt:text dim:muted mute:muted accent:accent accent-2:accent accent-soft:accent-soft gold:warning ok:success danger:danger radius:radius-card shadow:shadow'
};
const surface='background:var(--dm-surface)!important;border-color:var(--dm-border)!important;color:var(--dm-text)!important;border-radius:var(--dm-radius-card)!important;';
const field='background:var(--dm-surface)!important;color:var(--dm-text)!important;border-color:var(--dm-control-border)!important;border-radius:var(--dm-radius)!important;';
const active='background:var(--dm-accent-soft)!important;border-color:var(--dm-accent)!important;color:var(--dm-accent)!important;';
const primary='background:var(--dm-accent-solid)!important;color:var(--dm-accent-contrast)!important;border-color:var(--dm-accent-solid)!important;';
const rules={
 'checklists-permit':[
 ['body','background:var(--dm-bg)!important;color:var(--dm-text)!important;'],['.sidebar,.main,.tablewrap,.pinfo,.modal-card,.empty,.preset,.preview',surface],['.sidebar','background:var(--dm-sidebar)!important;'],['.hero,.btn.primary,.logo',primary],['.hero::after','background:none!important;'],['.btn:not(.primary):not(.ghost),.field input,.search input',field],['.sec.active',active],['.chip,thead th,tr.group td','background:var(--dm-sidebar)!important;color:var(--dm-text)!important;'],['tr.item.checked td','background:var(--dm-success-soft)!important;'],['tr.item.checked .txt','color:var(--dm-success)!important;']],
 'checklists-asbuilt-shop':[['.btn.gold,.logo',primary],['.item,.stat,.modal',surface],['.sec.on,.seg button.on',active],['.search input,.note textarea,.field input,.field select,.field textarea',field]],
 'rebar':[['body','background:var(--dm-bg)!important;'],['.panel,.type-card,.item,.kpi,.sub-panel,.table-wrap,.spacer-calc',surface],['.summary-strip,thead th,tfoot td,.panel-head','background:var(--dm-sidebar)!important;color:var(--dm-text)!important;'],['.mini,.btn:not(.warn):not(.ghost),.lap-cell input,.waste-box input',field],['.type-card.active,.mode-btn.active,.chip-btn.on,.kpi.primary',active],['.brand-mark',primary],['tbody tr:hover td','background:var(--dm-hover)!important;']],
 'concrete':[['body','background:var(--dm-bg)!important;'],['.panel,.home-card,.type-card,.item,.kpi,.sub-panel,.modal,.table-wrap',surface],['.panel-head,.summary-strip,thead th,tfoot td','background:var(--dm-sidebar)!important;color:var(--dm-text)!important;'],['.mini,.btn:not(.warn):not(.ghost),.cad-actions select',field],['.type-card.active:not(.amber),.mode-btn.active,.kpi.primary:not(.amber)',active],['.brand-mark',primary],['tbody tr:hover td','background:var(--dm-hover)!important;']],
 'correspondence':[['.titlebar,.toolbar,.sidebar,.dock','background:var(--dm-sidebar)!important;color:var(--dm-text)!important;'],['.fields-card,.modal,.tpl-card,.arch-row',surface],['.fl input:not([type=checkbox]):not([type=radio]),.fl textarea,.fl select,.tselect,.att-row input,.path-row input,.search-box input',field],['.nav-item.on,.nav-sub-item.on,.seg button.on,.tbtn.on',active],['.btn.primary,.brand-mark',primary],['.fl select option,.tselect option','background:var(--dm-surface)!important;color:var(--dm-text)!important;']]
};
function pilotTheme(id,theme){
 if(!Object.hasOwn(maps,id))throw Error('Unknown pilot theme');
 const mapping=maps[id].split(' ').map(x=>{const [a,b]=x.split(':');return '--'+a+':var(--dm-'+b+')!important;'}).join('');
 const native=id==='checklists-asbuilt-shop'||id==='concrete';
 const scope=':root:is(:not([data-theme]),[data-theme="light"],[data-theme="dark"])';
 const root=native?scope+'{'+light+(theme==='dark'?dark:'')+mapping+'}'+':root[data-theme="light"]{'+light+'}'+':root[data-theme="dark"]{'+dark+'}':':root{'+light+(theme==='dark'?dark:'')+mapping+'}';
 const scoped=rules[id].map(([sel,decl])=>(native?sel.split(',').map(s=>scope+' '+s).join(','):sel)+'{'+decl+'}').join('');
 return '@media screen{'+root+scoped+'}';
}
module.exports={pilotTheme};
