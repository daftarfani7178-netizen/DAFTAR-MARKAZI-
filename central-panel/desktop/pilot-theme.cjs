'use strict';
// Screen-only adapter: no legacy source, partition, DOM or print changes.
const {readFileSync}=require('node:fs');
const path=require('node:path');
const tokens=readFileSync(path.join(__dirname,'../src/styles/tokens.css'),'utf8');
const officeGlass=readFileSync(path.join(__dirname,'../src/styles/office-glass.css'),'utf8');
const vars=(selector)=>{const start=tokens.indexOf(selector+' {');if(start<0)throw Error('Missing design tokens');return (tokens.slice(start,tokens.indexOf('}',start)).match(/--dm-[\w-]+\s*:[^;{}]+;/g)||[]).join('')};
const light=vars(':root'),dark=vars(':root[data-theme=dark]');
const fontRoot=path.dirname(require.resolve('@fontsource/vazirmatn/package.json'));
const screenFonts=[400,600,700].map(weight=>readFileSync(path.join(fontRoot,weight+'.css'),'utf8').replace(
 /src: url\(\.\/(files\/[\w-]+\.woff2)\)[^;]*;/g,
 (_match,file)=>'src:url(data:font/woff2;base64,'+readFileSync(path.join(fontRoot,file)).toString('base64')+") format('woff2');",
)).join('');
const contractTheme=require('./contract-theme.cjs');
const maps={
 'contracts':contractTheme.mapping,
 'warehouse':contractTheme.mapping,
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
const outsideSheet=':not(:where(#dm-grid-dialog *, .dm-grid-export *))';
const checklistDivider='color-mix(in srgb,var(--dm-control-border) 45%,var(--dm-border))';
const rules={
 'contracts':contractTheme.rules,
 'warehouse':contractTheme.rules,
 'checklists-permit':[
 ['body','background:var(--dm-bg)!important;color:var(--dm-text)!important;'],['.sidebar,.main,.tablewrap,.pinfo,.modal-card,.empty,.preset,.preview',surface],['.sidebar','background:var(--dm-sidebar)!important;'],['.hero,.btn.primary,.logo',primary],['.hero::after','background:none!important;'],['.btn:not(.primary):not(.ghost),.field input,.search input',field],
 ['.sec:not(.active):is(:hover,:focus-visible),.btn.ghost:not(:disabled):is(:hover,:focus-visible),tr.item:not(.checked):is(:hover,:focus-within) td','background:var(--dm-hover)!important;color:var(--dm-text)!important;'],
 ['.sec.active',active],
 ['.chip,thead th,tr.group td','background:var(--dm-sidebar)!important;color:var(--dm-text)!important;'],
 ['.search kbd,.sec-count','background:var(--dm-sidebar)!important;color:var(--dm-muted)!important;'],
 ['.sec.done .sec-count','background:var(--dm-success-soft)!important;color:var(--dm-success)!important;'],
 ['.field span,.field input::placeholder,.search input::placeholder,.sec:not(.active) .sec-code,.pinfo-hint,.switch','color:var(--dm-muted)!important;'],
 ['.crumb b,.chip b,.btn.ghost','color:var(--dm-text)!important;'],
 ['.list,.scroll','scrollbar-color:var(--dm-control-border) transparent!important;'],
 ['.tablewrap,.pinfo,.pinfo-head,.preview div,thead th,tbody td','border-color:'+checklistDivider+'!important;'],
 ['tr.item .txt','color:var(--dm-text)!important;'],
 ['td.num,tr.group td::before','color:var(--dm-muted)!important;'],
 ['tr.item.checked td','background:var(--dm-success-soft)!important;'],
 ['tr.item.checked:is(:hover,:focus-within) td','background:color-mix(in srgb,var(--dm-success-soft) 72%,var(--dm-hover))!important;'],
 ['tr.item.checked .txt','color:var(--dm-success)!important;'],
 ['.pill','background:var(--dm-info-soft)!important;color:var(--dm-info)!important;'],
 ['td.chk input,.switch input','accent-color:var(--dm-accent-solid)!important;']],
 'checklists-asbuilt-shop':[
 ['.btn.gold,.logo',primary],['.item,.stat,.modal',surface],['.sec.on,.seg button.on',active],['.search input,.note textarea,.field input,.field select,.field textarea',field],
 ['.item,.item .code,.item .chip','border-color:'+checklistDivider+'!important;'],
 ['.group-h .ln','background:linear-gradient(90deg,transparent,'+checklistDivider+')!important;'],
 ['.item .itop h3','color:var(--dm-text)!important;'],
 ['.item .idesc','color:var(--dm-muted)!important;'],
 ['.item:is(:hover,:focus-within)','background:var(--dm-hover)!important;border-color:var(--dm-control-border)!important;'],
 ['.item.done,.st.on[data-k=ok]','border-color:var(--dm-success)!important;'],
 ['.item.warn,.st.on[data-k=warn]','border-color:var(--dm-warning)!important;'],
 ['.item.bad,.st.on[data-k=bad]','border-color:var(--dm-danger)!important;'],
 ['.st.on[data-k=ok]','background:var(--dm-success-soft)!important;color:var(--dm-success)!important;'],
 ['.st.on[data-k=warn]','background:var(--dm-warning-soft)!important;color:var(--dm-warning)!important;'],
 ['.st.on[data-k=bad]','background:var(--dm-danger-soft)!important;color:var(--dm-danger)!important;'],
 ['.st.on[data-k=na]','background:var(--dm-sidebar)!important;color:var(--dm-text)!important;']],
 'rebar':[['body','background:var(--dm-bg)!important;'],['.panel,.type-card,.item,.kpi,.sub-panel,.table-wrap,.spacer-calc',surface],['.summary-strip,thead th,tfoot td,.panel-head','background:var(--dm-sidebar)!important;color:var(--dm-text)!important;'],['.mini,.btn:not(.warn):not(.ghost),.lap-cell input,.waste-box input',field],['.type-card.active,.mode-btn.active,.chip-btn.on,.kpi.primary',active],['.brand-mark',primary],['tbody tr:hover td'+outsideSheet,'background:var(--dm-hover)!important;']],
 'concrete':[['body','background:var(--dm-bg)!important;'],['.panel,.home-card,.type-card,.item,.kpi,.sub-panel,.modal,.table-wrap',surface],['.panel-head,.summary-strip,thead th,tfoot td','background:var(--dm-sidebar)!important;color:var(--dm-text)!important;'],['.mini,.btn:not(.warn):not(.ghost),.cad-actions select',field],['.type-card.active:not(.amber),.mode-btn.active,.kpi.primary:not(.amber)',active],['.brand-mark',primary],['tbody tr:hover td','background:var(--dm-hover)!important;']],
 'correspondence':[['.titlebar,.toolbar,.sidebar,.dock','background:var(--dm-sidebar)!important;color:var(--dm-text)!important;'],['.fields-card,.modal,.tpl-card,.arch-row',surface],['.fl input:not([type=checkbox]):not([type=radio]),.fl textarea,.fl select,.tselect,.att-row input,.path-row input,.search-box input',field],['.nav-item.on,.nav-sub-item.on,.seg button.on,.tbtn.on',active],['.btn.primary,.brand-mark',primary],['.fl select option,.tselect option','background:var(--dm-surface)!important;color:var(--dm-text)!important;']]
};
const sharedRules=[
 ['button,h1,h2,h3,h4,h5,label,nav,.brand-mark,.brand-text,.field-label,.type-card,.home-card,.kpi-label,.mode-switch,.toolbar','user-select:none;'],
 ['input,textarea,[contenteditable=true],td,th,.dm-file-info strong,.dmc-pattern-preview','user-select:text;'],

 ['body','background:var(--dm-bg)!important;color:var(--dm-text)!important;font-family:var(--dm-font)!important;font-size:var(--dm-fs-body)!important;'],
 ['button,input,select,textarea:not(:where(#dm-grid-dialog td.dm-editing textarea))','font-family:var(--dm-font)!important;'],
 ['button:focus-visible:not(:where(#dm-grid-dialog .dm-sheet-tabs button)),input:focus-visible:not(:where(#dm-grid-dialog .dm-tab-renaming input)),select:focus-visible,textarea:focus-visible:not(:where(#dm-grid-dialog td.dm-editing textarea))','outline:2px solid var(--dm-accent)!important;outline-offset:2px;'],
 ['button:not(:disabled):hover:not(:where(#dm-grid-dialog .dm-sheet-tabs button))','border-color:var(--dm-accent)!important;'],
 ['thead th','font-weight:600!important;'],
];
const numericRules=[
 ['input[type=number]:not([hidden])','border:1px solid var(--dm-control-border)!important;border-radius:var(--dm-radius)!important;background:var(--dm-surface)!important;color:var(--dm-text)!important;min-height:var(--dm-control-height)!important;font-size:var(--dm-fs-control)!important;font-weight:600!important;box-sizing:border-box!important;'],
 ['input[type=number]:focus','border-color:var(--dm-accent)!important;outline:2px solid var(--dm-accent)!important;outline-offset:1px!important;'],
 ['input[type=number][readonly]','background:var(--dm-sidebar)!important;'],
 ['.input-wrap:has(input[type=number])','border:1px solid var(--dm-control-border)!important;border-radius:var(--dm-radius)!important;background:var(--dm-surface)!important;'],
 ['.input-wrap:has(input[type=number]) input[type=number]','border:0!important;background:transparent!important;'],
 ['.input-wrap:focus-within','border-color:var(--dm-accent)!important;outline:2px solid var(--dm-accent)!important;outline-offset:1px!important;'],
 ['.input-wrap .unit,.field .unit','color:var(--dm-text)!important;font-size:var(--dm-fs-control)!important;font-weight:700!important;white-space:nowrap!important;padding-inline:8px!important;'],
 ['.field-label','font-weight:600!important;'],
];
const takeoffRules=[
 ['.dm-quick-audit-note','background:var(--dm-warning-soft)!important;color:var(--dm-warning)!important;border:1px solid var(--dm-border)!important;border-radius:var(--dm-radius)!important;padding:10px 12px!important;font-size:var(--dm-fs-sm)!important;margin:0 0 12px!important;'],
 ['.app-header,.container,.summary-inner','max-width:none!important;padding-inline:var(--dm-page-pad)!important;'],
 ['.app-header','padding-block:16px!important;background:var(--dm-bg)!important;gap:var(--dm-gap)!important;'],
 ['.brand-mark','inline-size:42px!important;block-size:42px!important;border-radius:var(--dm-radius-card)!important;box-shadow:none!important;background:var(--dm-accent-solid)!important;color:var(--dm-accent-contrast)!important;'],
 ['.brand-mark svg','inline-size:24px!important;block-size:24px!important;'],
 ['.brand-text h1','font-size:var(--dm-fs-module)!important;color:var(--dm-text)!important;font-weight:700!important;'],
 ['.brand-text p,.panel-title p,.type-desc,.field-hint,.unit,.kpi-sub,.sum-item span,.spacer-note,.aux-note','color:var(--dm-muted)!important;font-size:var(--dm-fs-sm)!important;'],
 ['.container','padding-block:var(--dm-gap) 24px!important;'],
 ['.panel,.sub-panel,.home-card,.type-card,.item,.kpi,.lap-block,.spacer-calc,.help,.modal,.table-wrap','box-shadow:none!important;border-radius:var(--dm-radius-card)!important;'],
 ['.panel','margin-bottom:var(--dm-gap)!important;'],
 ['.panel-head','padding:12px 16px!important;background:var(--dm-surface)!important;border-color:var(--dm-border)!important;'],
 ['.panel-body','padding:16px!important;'],
 ['.panel-title h2,.sub-panel h3','font-size:var(--dm-fs-section)!important;color:var(--dm-text)!important;'],
 ['.step-num,.type-ico,.hc-ico','background:var(--dm-accent-soft)!important;color:var(--dm-accent)!important;border-color:var(--dm-border)!important;box-shadow:none!important;'],
 ['.type-ico','border-radius:var(--dm-radius)!important;'],
 ['.type-grid,.geom-grid,.item-fields,.kpis,.results-grid,.home-grid','gap:var(--dm-gap)!important;'],
 ['.type-card,.home-card','padding:12px!important;background:var(--dm-surface)!important;color:var(--dm-text)!important;border-color:var(--dm-border)!important;transform:none!important;'],
 ['.type-card.active,.type-card.active.amber,.type-card.active .type-tag,.chip-btn.on,.mode-btn.active,#subTabs[data-accent] .mode-btn.active','background:var(--dm-accent-soft)!important;color:var(--dm-accent)!important;border-color:var(--dm-accent)!important;box-shadow:none!important;'],
 ['.type-tag,.chip,.hc-badge,.auto-badge','background:var(--dm-sidebar)!important;color:var(--dm-muted)!important;border-color:var(--dm-border)!important;'],
 ['.type-name,.home-card h3','color:var(--dm-text)!important;font-weight:600!important;'],
 ['.input-wrap input,.text-input,.select,.mini,.lap-cell input,.waste-box input,.cad-actions select','background:var(--dm-surface)!important;color:var(--dm-text)!important;border:1px solid var(--dm-control-border)!important;border-radius:var(--dm-radius)!important;min-height:var(--dm-control-height)!important;box-shadow:none!important;'],
 ['.input-wrap input[readonly]','background:var(--dm-sidebar)!important;'],
 ['.field-label,.field label','color:var(--dm-muted)!important;font-weight:500!important;'],
 ['.btn,.icon-btn,.mini-btn,.chip-btn,.mode-btn,.back-btn,.cad-cfg,.modal-x','background:var(--dm-surface)!important;color:var(--dm-text)!important;border-color:var(--dm-border)!important;border-radius:var(--dm-radius)!important;box-shadow:none!important;transform:none!important;'],
 ['.btn:not(.small):not(.icon-only),.mode-btn,.back-btn','min-height:var(--dm-control-height)!important;'],
 ['.btn.warn,.icon-btn.danger','color:var(--dm-danger)!important;background:var(--dm-danger-soft)!important;border-color:var(--dm-danger)!important;'],
 ['.cad-run','background:var(--dm-accent-solid)!important;color:var(--dm-accent-contrast)!important;border-color:var(--dm-accent-solid)!important;box-shadow:none!important;border-radius:var(--dm-radius)!important;'],
 ['.summary-strip','background:var(--dm-surface)!important;backdrop-filter:none!important;border-color:var(--dm-border)!important;'],
 ['.kpi,.kpi.primary,.kpi.amber','background:var(--dm-surface)!important;color:var(--dm-text)!important;border-color:var(--dm-border)!important;'],
 ['.kpi.primary','border-inline-start:3px solid var(--dm-accent)!important;'],
 ['.kpi-value,.kpi.primary .kpi-value','font-size:var(--dm-fs-kpi)!important;color:var(--dm-text)!important;'],
 ['.kpi::after,.home-card::before','background:none!important;box-shadow:none!important;'],
 ['.mode-switch,.lap-block,.help,.spacer-calc,.cad-result,.coupler-out>div,.waste-box','background:var(--dm-sidebar)!important;border-color:var(--dm-border)!important;'],
 ['.item,.sub-panel,.modal,.table-wrap','background:var(--dm-surface)!important;color:var(--dm-text)!important;border-color:var(--dm-border)!important;'],
 ['thead th,tfoot td','background:var(--dm-sidebar)!important;color:var(--dm-text)!important;border-color:var(--dm-border)!important;'],
 ['tbody td'+outsideSheet+',.exec-row','color:var(--dm-text)!important;border-color:var(--dm-border)!important;'],
 ['.bar','background:var(--dm-sidebar)!important;'],['.bar>i','background:var(--dm-accent)!important;'],
 ['.toast','background:var(--dm-surface)!important;color:var(--dm-text)!important;border-color:var(--dm-border)!important;box-shadow:var(--dm-shadow)!important;'],
 ['.overlay','background:var(--dm-overlay)!important;'],
 ['.hc-go,.hc-list span::before,.type-card:hover .type-ico,.type-card.active .type-ico,.type-card.active .type-tag','color:var(--dm-accent)!important;'],
 ['.home-card[data-accent] .hc-go,.home-card[data-accent] .hc-ico','color:var(--dm-accent)!important;'],
 ['.item-out b,.exec-row b.hi,.sum-item:first-child b','color:var(--dm-accent)!important;'],
 ['.item-out b.amber,.exec-row b.amber','color:var(--dm-warning)!important;'],
 ['.item-out b.green,.exec-row b.green','color:var(--dm-success)!important;'],
];
function pilotTheme(id,theme){
 if(!Object.hasOwn(maps,id))throw Error('Unknown pilot theme');
 const mapping=maps[id].split(' ').map(x=>{const [a,b]=x.split(':');return '--'+a+':var(--dm-'+b+')!important;'}).join('');
 const takeoff=id==='rebar'||id==='concrete';
 // Central panel is the only theme authority, including legacy custom palettes.
 const root=':root{color-scheme:'+(theme==='dark'?'dark':'light')+'!important;'+light+(theme==='dark'?dark:'')+mapping+'}';
 const perf=id==='checklists-asbuilt-shop'?[
  ['.item','content-visibility:auto;contain-intrinsic-size:auto 112px;transition:none!important;box-shadow:none!important;'],
  ['.item:hover','box-shadow:none!important;'],
  ['.sec,.st,.bar>i,.iconbtn,.tab','transition:none!important;'],
  ['header','background:var(--dm-surface)!important;'],
  ['header::after','background:none!important;'],
  ['.toolbar','background:var(--dm-bg)!important;']
 ]:[];
 const scoped=[...sharedRules,...rules[id],...(takeoff?takeoffRules:[]),...numericRules,...perf].map(([sel,decl])=>sel+'{'+decl+'}').join('');
 return '@media screen{'+screenFonts+root+scoped+'}'+officeGlass.replace(':root[data-theme=dark]',theme==='dark'?':root:root':':root:not(*)');
}
module.exports={pilotTheme};
