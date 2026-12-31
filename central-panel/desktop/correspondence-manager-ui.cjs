'use strict';
function installManager(){
 if(document.getElementById('dm-correspondence-manager'))return;
 const api=window.api,make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n},labels={checklist:'چک‌لیست اجرایی',permit:'پرمیت',minutes:'صورت‌جلسات',letter:'نامه‌ها',tq:'استعلام فنی TQ',shared:'مشترک'},formats=['docx','xlsx'];
 const letterKinds={contractor:'ارسال به پیمانکار',employer:'ارسال به کارفرما',consultant:'ارسال به مشاور',internal:'نامه داخلی',external:'نامه خارجی / سایر'};
 const documentKinds=['minutes','tq','letter','checklist','permit'];
 const sectionNotes={
  checklist:'تهیه، ویرایش و بایگانی چک‌لیست اجرایی',
  permit:'تهیه و ثبت مجوز کار و سوابق آن',
  minutes:'قالب‌ها، پیش‌نویس‌ها و صورت‌جلسه‌های ثبت‌شده',
  tq:'استعلام‌های فنی، پیش‌نویس‌ها و سوابق بایگانی',
  letter:'وضعیت نامه‌ها بر اساس مسیر ارسال'
 };
 const fieldSchemas={
  minutes:{subject:'موضوع جلسه',number:'شماره صورت‌جلسه',date:'تاریخ جلسه',project:'پروژه',place:'محل برگزاری',timeStart:'ساعت شروع',timeEnd:'ساعت پایان',chairman:'رئیس جلسه',secretary:'دبیر جلسه',recipient:'گیرنده / ابلاغ به',org:'سازمان برگزارکننده',sender:'تنظیم‌کننده صورت‌جلسه'},
  checklist:{subject:'موضوع بازرسی',number:'شماره چک‌لیست',date:'تاریخ',project:'پروژه',discipline:'رشته تخصصی',place:'محل اجرا',drawingRef:'مرجع نقشه',reference:'بازنگری',sender:'تهیه‌کننده',recipient:'مرجع بررسی'},
  permit:{subject:'شرح فعالیت',number:'شماره پرمیت',date:'تاریخ',project:'پروژه',discipline:'رشته تخصصی',place:'محل کار',reference:'مرجع چک‌لیست',sender:'درخواست‌کننده',recipient:'مرجع صدور'},
  tq:{subject:'موضوع استعلام فنی',number:'شماره TQ',date:'تاریخ استعلام',project:'پروژه',discipline:'رشته تخصصی',drawingRef:'شماره / مرجع نقشه',place:'محور / طبقه / موقعیت',priority:'اولویت استعلام',recipient:'مرجع پاسخ‌دهنده',reference:'شماره مدرک مرجع',org:'سازمان درخواست‌کننده',sender:'تهیه‌کننده'},
  letter:{subject:'موضوع نامه',number:'شماره نامه',date:'تاریخ نامه',project:'پروژه',recipient:'گیرنده نامه',recipientAttn:'به توجه / عطف به شخص',reference:'عطف به نامه شماره',org:'سازمان فرستنده',sender:'نام امضاکننده',senderTitle:'سمت امضاکننده',priority:'اولویت نامه',discipline:'رشته مرتبط',place:'محل / موقعیت مرتبط'}
 };
 const root=make('main',undefined,'dmc');root.id='dm-correspondence-manager';root.dir='rtl';
 const style=make('style');style.textContent=String.raw`
 body > :not(#dm-correspondence-manager):not(script):not(style){display:none!important}
 #dm-correspondence-manager{position:fixed;inset:0;display:grid;grid-template-columns:218px minmax(0,1fr);background:var(--dm-bg,#f5f6f8);color:var(--dm-text,#263244);font:inherit;overflow:hidden}
 #dm-correspondence-manager *{box-sizing:border-box}
 .dmc-nav{padding:18px 12px;display:flex;flex-direction:column;gap:6px;background:var(--dm-sidebar);border-inline-end:1px solid var(--dm-border);overflow:auto}
 .dmc-nav h2{font-size:17px;margin:0 6px 3px}.dmc-nav p{font-size:12px;color:var(--dm-muted);margin:0 6px 20px}
 .dmc button,.dmc input,.dmc select,.dmc textarea{font:inherit;color:var(--dm-text);background:var(--dm-surface);border:1px solid var(--dm-control-border,var(--dm-border));border-radius:8px;padding:9px 12px;min-width:0}
 .dmc button{cursor:pointer}.dmc button:hover{background:var(--dm-hover)}.dmc button:disabled{opacity:.55;cursor:default}.dmc button:focus-visible,.dmc input:focus-visible,.dmc textarea:focus-visible{outline:2px solid var(--dm-accent);outline-offset:2px}
 .dmc-nav button{text-align:start;background:transparent;border-color:transparent;min-height:42px;flex-shrink:0}.dmc-nav button:hover{background:var(--dm-hover)}.dmc-nav button.on,.dmc-tabs button.on{background:var(--dm-accent-soft);color:var(--dm-accent);font-weight:700}.dmc-nav button.on{border-inline-start-color:var(--dm-accent)}
 .dmc-nav-group{display:grid;grid-template-rows:0fr;transition:grid-template-rows .2s ease;min-height:0;flex-shrink:0}.dmc-nav-group.expanded{grid-template-rows:1fr}.dmc-nav-group-inner{overflow:hidden;display:flex;flex-direction:column;gap:3px}.dmc-nav-group button{padding-inline-start:22px}.dmc-letter-group button{padding-inline-start:36px;font-size:12px}.dmc-nav-toggle{display:flex;justify-content:space-between;align-items:center;gap:6px}.dmc-nav-toggle::after{content:'▾';transition:transform .2s}.dmc-nav-toggle[aria-expanded=false]::after{transform:rotate(90deg)}
 .dmc-pattern{border:1px solid var(--dm-border);border-radius:10px;padding:14px;display:grid;gap:10px}.dmc-pattern h3{margin:0}.dmc-token-palette,.dmc-pattern-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.dmc-pattern-row{min-height:70px;border:1px dashed var(--dm-control-border,var(--dm-border));border-radius:9px;padding:9px;background:var(--dm-bg)}.dmc-pattern-item{display:inline-flex;align-items:center;border:1px solid var(--dm-border);border-radius:7px;background:var(--dm-surface);overflow:hidden;gap:0}.dmc-pattern-item button{border:0;border-radius:0;padding:5px 7px;font-size:12px}.dmc-pattern-item .dmc-token{background:var(--dm-accent-soft);color:var(--dm-accent);cursor:grab;font-weight:700}.dmc-pattern-item .dmc-literal{cursor:grab;color:var(--dm-muted)}.dmc-token-palette button{padding:5px 9px;font-size:12px;cursor:grab}.dmc-pattern-controls{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.dmc-pattern-controls input{flex:1;min-width:120px}.dmc-pattern-preview{overflow-wrap:anywhere;line-height:1.7}
 .dmc-pattern-row.over{background:var(--dm-accent-soft)}
 .dmc-pattern-slot{flex:none;border:1px dashed var(--dm-accent);border-radius:7px;opacity:.65}
 .dmc-pattern-item .dmc-token,.dmc-pattern-item .dmc-literal,.dmc-token-palette button{touch-action:none;user-select:none}
 .dmc-pattern.dragging,.dmc-pattern.dragging *{cursor:grabbing!important;user-select:none}
 .dmc .dmc-pattern-ghost{position:fixed;z-index:10;inset:0 auto auto 0;pointer-events:none;display:grid;place-items:center;white-space:nowrap;padding:0;background:var(--dm-accent-soft);color:var(--dm-accent);border-color:var(--dm-accent);font-size:12px;font-weight:700;box-shadow:0 5px 14px #0003}
 @media(prefers-reduced-motion:reduce){.dmc-nav-group,.dmc-nav-toggle::after{transition:none}}
 .dmc-library-letter-group .dmc-nav-group-inner{display:flex;flex-direction:row;flex-wrap:wrap;gap:6px;min-height:0}.dmc-delete-dialog{background:var(--dm-surface);color:var(--dm-text);border:1px solid var(--dm-border);border-radius:12px;max-width:560px;padding:20px;direction:rtl}.dmc-delete-dialog::backdrop{background:#0006}.dmc h2>button[data-view=home]{font-weight:700;padding:4px 6px}.dmc button,.dmc h1,.dmc h2,.dmc h3,.dmc label,.dmc-nav,.dmc-muted{user-select:none}.dmc input,.dmc textarea,.dmc [contenteditable],.dmc-file-info strong,.dmc-pattern-preview{user-select:text}
 .dmc-pattern{gap:6px;padding:10px}.dmc-pattern-row{min-height:42px;padding:6px;gap:5px}.dmc-pattern-item[data-separator]{overflow:visible}.dmc-pattern-item[data-separator]::before{content:attr(data-separator);color:var(--dm-muted);padding:0 5px;white-space:pre}.dmc-token-palette{gap:4px}.dmc-pattern-controls{gap:5px}.dmc-pattern-preview{margin:0}.dmc-pattern>label{display:flex;flex-direction:row;align-items:center;gap:8px}.dmc-pattern>label input[hidden]{display:none}
 .dmc-main{min-width:0;overflow:auto;padding:22px 26px 32px}.dmc-header{display:flex;justify-content:space-between;align-items:center;gap:14px;margin-bottom:18px}.dmc-header h1{margin:0;font-size:24px}.dmc-header p{margin:5px 0;color:var(--dm-muted);font-size:13px}
 .dmc-bar,.dmc-tabs{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0}.dmc-card{background:var(--dm-surface);border:1px solid var(--dm-border);border-radius:12px;padding:16px;min-width:0}.dmc-card h3{margin:0 0 8px;font-size:15px}
 .dmc-dashboard{--dash-ink:var(--dm-accent);--dash-soft:var(--dm-accent-soft);display:grid;gap:16px;container-type:inline-size}
 .dmc-dashboard[data-kind=minutes],.dmc-dashboard-section[data-kind=minutes]{--dash-ink:var(--dm-success);--dash-soft:var(--dm-success-soft)}
 .dmc-dashboard[data-kind=tq],.dmc-dashboard-section[data-kind=tq]{--dash-ink:var(--dm-info);--dash-soft:var(--dm-info-soft)}
 .dmc-dashboard-hero{position:relative;isolation:isolate;overflow:hidden;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;min-block-size:112px;padding:18px 22px;border:1px solid var(--dm-border);border-radius:13px;background:linear-gradient(110deg,var(--dash-soft),var(--dm-surface) 70%)}
 .dmc-dashboard-hero::before{content:'';position:absolute;inset:0;z-index:-1;opacity:.55;mask-image:linear-gradient(to right,#000,transparent 68%);background-image:linear-gradient(var(--dm-border) 1px,transparent 1px),linear-gradient(90deg,var(--dm-border) 1px,transparent 1px);background-size:22px 22px;pointer-events:none}
 .dmc-dashboard-hero h1{font-size:clamp(21px,3vw,29px);line-height:1.4;margin:0}.dmc-dashboard-hero p{margin:4px 0 0}
 .dmc-dashboard-hero-actions{display:flex;gap:8px;flex-wrap:wrap}
 .dmc-dashboard-hero-actions button{border-color:var(--dm-border)}
 .dmc-dashboard-summary,.dmc-dashboard-details,.dmc-dashboard-routes,.dmc-destinations{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0;align-items:stretch}
 .dmc-dashboard-routes,.dmc-destinations{grid-auto-rows:1fr}
 .dmc-destinations{grid-template-columns:repeat(2,minmax(0,1fr))}
 .dmc-dashboard .dmc-card{padding:14px 16px}
 .dmc-dashboard-stat{display:grid;grid-row:span 3;grid-template-rows:subgrid;gap:5px;min-block-size:106px;overflow-wrap:anywhere}
 .dmc-dashboard-stat dt{font-weight:700;font-size:13px}.dmc-dashboard-stat dd{margin:0}
 .dmc-dashboard-count{font-size:28px;line-height:1.2;font-weight:700;color:var(--dash-ink);font-variant-numeric:tabular-nums}
 .dmc-dashboard-formats{display:flex;flex-wrap:wrap;gap:0 12px}
 .dmc-dashboard h2{font-size:15px;margin:0 0 9px}
 .dmc-dashboard button.dmc-dashboard-section,.dmc-dashboard button.dmc-dashboard-action{border:1px solid var(--dm-border);display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto 1fr;gap:4px 9px;align-items:start;text-align:start;padding:12px 14px;min-block-size:72px;overflow-wrap:anywhere}
 .dmc-dashboard button.dmc-dashboard-section:hover,.dmc-dashboard button.dmc-dashboard-action:hover{background:var(--dash-soft);border-color:var(--dash-ink)}
 .dmc-dashboard-section strong,.dmc-dashboard-action strong{color:var(--dash-ink)}
 .dmc-dashboard-arrow{grid-column:2;grid-row:1/3;align-self:center;color:var(--dash-ink);display:grid;place-items:center;width:27px;height:27px;border-radius:50%;background:var(--dash-soft)}
 .dmc-dashboard-list{list-style:none;margin:0;padding:0}
 .dmc-dashboard-list li{display:grid;grid-template-rows:20px 18px;gap:3px;padding:8px 0;border-top:1px solid var(--dm-border);min-width:0}
 .dmc-dashboard-list :is(bdi,span){display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 .dmc-dashboard-list bdi{font-size:13px;font-weight:600;text-align:right}
 .dmc-dashboard-empty{margin:0;padding:10px 0;border-top:1px solid var(--dm-border)}
 .dmc-dashboard-more{margin-block-start:8px}
 .dmc-dashboard-details .dmc-card{min-block-size:132px}
 @container (width < 640px){.dmc-dashboard-summary,.dmc-dashboard-details,.dmc-dashboard-routes{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @container (width < 380px){.dmc-dashboard-summary,.dmc-dashboard-details,.dmc-dashboard-routes,.dmc-destinations{grid-template-columns:minmax(0,1fr)}.dmc-dashboard-stat,.dmc-dashboard-details .dmc-card{min-block-size:0}}
 .dmc-primary{background:var(--dm-accent-solid)!important;color:var(--dm-accent-contrast,#fff)!important;border-color:transparent!important;font-weight:700}
 .dmc-muted{color:var(--dm-muted);font-size:12px;line-height:1.7}.dmc-status{min-height:25px;font-size:13px;color:var(--dm-muted);margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere}.dmc-status:empty{display:none}.dmc-status.err{color:var(--dm-danger)}
 .dmc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:14px}.dmc-template{display:flex;flex-direction:column;gap:8px}.dmc-template h3{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-height:1.25;overflow:hidden;overflow-wrap:anywhere;margin:0}
 .dmc-template-head{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex:0 0 58px;overflow:hidden}.dmc-template-head>div{min-width:0}.dmc-template-head .dmc-muted{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.dmc .dmc-remove{color:var(--dm-danger);padding:5px 8px;flex-shrink:0}
 .dmc-thumb{height:190px;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;overflow:hidden;background:var(--dm-bg);border:1px solid var(--dm-border);border-radius:8px;cursor:pointer}.dmc-thumb img{display:block;width:100%;height:100%;min-width:0;min-height:0;object-fit:contain;background:#fff}.dmc-template>.dmc-thumb{flex:0 0 190px}.dmc-template>.dmc-thumb img{object-position:center top}.dmc-thumb span{font-size:12px;color:var(--dm-muted);padding:12px;text-align:center;overflow-wrap:anywhere}
 .dmc-drop{border:2px dashed var(--dm-control-border,var(--dm-border));border-radius:12px;min-height:150px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:15px;margin:12px 0}.dmc-drop.over{background:var(--dm-accent-soft)}
 .dmc-detail{display:grid;grid-template-columns:minmax(220px,1fr) minmax(260px,1.1fr);gap:16px}.dmc-detail-preview{min-height:380px;height:min(68vh,650px)}.dmc-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.dmc-fields label,.dmc-settings label{display:flex;flex-direction:column;gap:5px;font-size:12px}.dmc-wide{grid-column:1/-1}
 .dmc-file{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 0;border-bottom:1px solid var(--dm-border)}.dmc-file strong{display:block;overflow-wrap:anywhere}.dmc-file-info{flex:1;min-width:180px}
 .dmc-ai{display:grid;grid-template-columns:1fr 1fr;gap:14px;min-height:440px}.dmc-ai textarea{width:100%;min-height:380px;resize:vertical;line-height:1.9;direction:rtl}.dmc-settings{display:grid;gap:14px}.dmc-badge{padding:3px 7px;border-radius:5px;background:var(--dm-accent-soft);color:var(--dm-accent);font-size:11px}
 @media(max-width:760px){#dm-correspondence-manager{grid-template-columns:150px minmax(0,1fr)}.dmc-main{padding:12px}.dmc-detail,.dmc-ai{grid-template-columns:1fr}.dmc-fields{grid-template-columns:1fr}.dmc-grid{grid-template-columns:repeat(auto-fill,minmax(145px,1fr))}}
 `;
 document.head.append(style);document.body.append(root);
 const nav=make('aside',undefined,'dmc-nav'),main=make('section',undefined,'dmc-main');root.append(nav,main);
 nav.append(make('h2','مکاتبه‌گر'),make('p','دستیار مدیریت مکاتبات'));
 let view='home',section=null,category='minutes',libraryLetterExpanded=false,libraryLetterKind=null,letterKind='internal',letterFilter='all',correspondenceExpanded=true,lettersExpanded=false,detailOrigin=null,selected=null,templates=[],archive=[],drafts=[],prefs=null,search='',fileCategory='all',templateFormat='all',archiveSearch='',epoch=0,thumbEpoch=0,working=false,polling=false,aiInput='',aiOutput='',cancelPatternDrag=null,dashboardState='loading';
 const faNumber=new Intl.NumberFormat('fa-IR');
 const thumbs=new Map(),pendingThumbs=new Map(),thumbRetries=new Map(),metadata=new Map(),buttons=new Map(),status=make('div','','dmc-status');
 const text=(s,err=false)=>{status.textContent=String(s||'');status.classList.toggle('err',err)};
 const button=(label,fn,primary=false)=>{const b=make('button',label,primary?'dmc-primary':'');b.type='button';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}catch(e){text(e.message,true)}finally{b.disabled=false}};return b};
 function requireOk(r){if(!r?.ok)throw Error(r?.error||'عملیات انجام نشد.');return r}
 function title(h,sub){const head=make('header',undefined,'dmc-header'),group=make('div');group.append(make('h1',h));if(sub)group.append(make('p',sub));head.append(group);main.append(head);return head}
 const trail=[];
 window.dmCorrespondenceBack=()=>{
  const popup=root.querySelector('dialog[open]');
  if(popup){popup.close('cancel');return true}
  if(selected){selected=null;if(detailOrigin){({view,category,letterKind}=detailOrigin);detailOrigin=null}render();return true}
  const prior=trail.pop();
  if(!prior&&view==='home')return false;
  if(prior)({view,section,category,letterKind,fileCategory,letterFilter,search,archiveSearch}=prior);
  else {view='home';section=null}
  render();refreshView();return true;
 };
 let focusedDraft=null;
 root.addEventListener('dm:focus-draft',e=>{if(typeof e.detail!=='string'||!/^[a-f0-9-]{36}$/.test(e.detail))return;navTo('drafts');focusedDraft=e.detail;render()});
 function navTo(v,context=null){
  focusedDraft=null;
  if(v==='home')trail.length=0;
  else if(v!==view||section!==context){trail.push({view,section,category,letterKind,fileCategory,letterFilter,search,archiveSearch});if(trail.length>60)trail.shift()}
  view=v;section=context;selected=null;detailOrigin=null;search='';
  if(context){category=context.category;if(context.subKind)letterKind=context.subKind}
  if(v==='files'){fileCategory=context?.category||'all';letterFilter=context?.subKind||'all';archiveSearch=''}
  if(v==='library'||v==='templates')templateFormat='all';if(v==='library'){libraryLetterExpanded=false;libraryLetterKind=null;if(category==='letter')category='minutes'}
  render();main.scrollTop=0;
  if(['home','overview','section','files','drafts'].includes(v))refreshView()
 }
 function openSection(kind,subKind=null){
  correspondenceExpanded=true;
  if(subKind)lettersExpanded=true;
  navTo('section',{category:kind,subKind})
 }
 function sectionTitle(context=section){return letterKinds[context.subKind]||labels[context.category]}
 function matchesSection(item,context){
  return !context||item.kind===context.category&&(!context.subKind||(item.subKind||item.doc?.subKind)===context.subKind)
 }
 function inTemplateCategory(template,kind,includeShared,subKind=null){
  if(template.category==='shared')return includeShared||kind==='shared';
  if(template.category!==kind)return false;
  if(kind!=='letter')return true;
  if(includeShared)return !template.subKind||!subKind||template.subKind===subKind;
  return (template.subKind||null)===subKind
 }
 function dashboardButton(label,description,action,cls){
  const entry=button('',action),arrow=make('span','←','dmc-dashboard-arrow');
  entry.classList.add(cls);entry.setAttribute('aria-label',label);
  arrow.setAttribute('aria-hidden','true');
  entry.append(make('strong',label),arrow,make('span',description,'dmc-muted'));
  return entry
 }
 function showDashboard(context=null){
  const dashboard=make('div',undefined,'dmc-dashboard');
  dashboard.dataset.kind=context?.category||'all';dashboard.dataset.dashboard=view;
  const hero=make('header',undefined,'dmc-dashboard-hero'),heading=make('div');
  const name=context?'داشبورد '+sectionTitle(context):'مکاتبه‌گر';
  const description=context?.subKind?'سوابق و پیش‌نویس‌های '+sectionTitle(context):
   context?sectionNotes[context.category]:view==='home'?'نمای کلی فرمت‌ها، پیش‌نویس‌ها و بایگانی':'وضعیت صورت‌جلسات، استعلام‌های فنی و نامه‌ها';
  heading.append(make('h1',name),make('p',description,'dmc-muted'));hero.append(heading);
  if(view==='home'&&dashboardState==='ready'){
   const management=make('div',undefined,'dmc-dashboard-hero-actions');
   const draftsLink=button('مدیریت پیش‌نویس‌ها',()=>navTo('drafts')),settingsLink=button('تنظیمات نام‌گذاری',()=>navTo('settings'));draftsLink.dataset.view='drafts';settingsLink.dataset.view='settings';management.append(draftsLink,settingsLink);
   hero.append(management)
  }
  dashboard.append(hero);main.append(dashboard);
  if(dashboardState!=='ready'){
   if(dashboardState==='loading')dashboard.append(make('p','در حال خواندن وضعیت مکاتبات…','dmc-muted'));
   return
  }
  const pending=drafts.filter(d=>matchesSection(d,context));
  const issued=archive.filter(a=>matchesSection(a,context));
  const available=context?templates.filter(t=>inTemplateCategory(t,context.category,true,context.subKind)):templates;
  const summary=make('dl',undefined,'dmc-dashboard-summary');
  function metric(key,label,count,description){
   const card=make('div',undefined,'dmc-card dmc-dashboard-stat'),value=make('dd',faNumber.format(count),'dmc-dashboard-count'),note=make('dd',undefined,'dmc-muted');
   card.dataset.metric=key;
   note.append(description);card.append(make('dt',label),value,note);
   summary.append(card)
  }
  function countBy(items,field,value){return faNumber.format(items.filter(item=>item[field]===value).length)}
  const archiveCounts=[['letter','نامه'],['minutes','صورت‌جلسه'],['tq','استعلام فنی'],['checklist','چک‌لیست'],['permit','پرمیت']].map(([kind,label])=>countBy(archive,'kind',kind)+' '+label);
  metric('archive','بایگانی‌شده',issued.length,context?'فایل‌های صادرشدهٔ این بخش':archiveCounts.join(' · '));
  const templateCounts=make('span',undefined,'dmc-dashboard-formats');
  for(const [kind,label] of [['docx','Word'],['xlsx','Excel']]){
   const count=make('bdi',label+' '+countBy(available,'kind',kind));count.dir='ltr';templateCounts.append(count)
  }
  metric('templates',context?'فرمت‌های قابل استفاده':'فرمت‌های ثبت‌شده',available.length,templateCounts);
  metric('drafts','در حال تکمیل',pending.length,context?'پیش‌نویس‌های همین بخش':countBy(pending,'kind','letter')+' نامهٔ نیازمند تکمیل');
  dashboard.append(summary);
  if(context){
   const destinations=make('div',undefined,'dmc-destinations');
   const library=dashboardButton('کتابخانه فرمت‌ها','قالب‌های اختصاصی و مشترک برای تهیهٔ سند',()=>navTo('templates',context),'dmc-dashboard-action');
   const files=dashboardButton('فایل‌های ساخته‌شده','سوابق صادرشده و بایگانی این بخش',()=>navTo('files',context),'dmc-dashboard-action');
   library.dataset.destination='library';files.dataset.destination='files';
   destinations.append(library,files);dashboard.append(destinations)
  }
  const routes=!context?documentKinds.map(category=>({category})):
   context.category==='letter'&&!context.subKind?Object.keys(letterKinds).map(subKind=>({category:'letter',subKind})):[];
  if(routes.length){
   const areas=make('section'),shortcuts=make('div',undefined,'dmc-dashboard-routes');
   areas.append(make('h2',context?'مسیرهای ارسال نامه':'وضعیت بخش‌های مکاتبات'),shortcuts);
   for(const route of routes){
    const closed=archive.filter(a=>matchesSection(a,route)).length,open=drafts.filter(d=>matchesSection(d,route)).length;
    const entry=dashboardButton(sectionTitle(route),faNumber.format(closed)+' بایگانی‌شده · '+faNumber.format(open)+' در حال تکمیل',()=>{
     if(route.category==='letter')lettersExpanded=true;
     openSection(route.category,route.subKind)
    },'dmc-dashboard-section');
    entry.dataset.kind=route.category;entry.dataset.sectionLink=route.subKind||route.category;
    shortcuts.append(entry)
   }
   dashboard.append(areas)
  }
  const details=make('div',undefined,'dmc-dashboard-details');
  function recent(key,label,items,empty,describe){
   const card=make('section',undefined,'dmc-card');
   card.dataset.overview=key;card.append(make('h2',label));
   if(items.length){
    const list=make('ul',undefined,'dmc-dashboard-list');
    for(const item of items.slice(0,5)){
     const {name,meta}=describe(item),entry=make('li');
     const label=make('bdi',name),details=make('span',meta.filter(Boolean).join(' · '),'dmc-muted');
     label.title=name;details.title=details.textContent;entry.append(label,details);list.append(entry)
    }
    card.append(list);
    if(key==='pending'){
     const more=button('پیش‌نویس‌های '+(context?'این بخش':'مکاتبه‌گر'),()=>navTo('drafts',context));
     more.classList.add('dmc-dashboard-more');card.append(more)
    }
   }else card.append(make('p',empty,'dmc-muted dmc-dashboard-empty'));
   details.append(card)
  }
  recent('pending','نیازمند تکمیل',pending,'پیش‌نویس بازی برای تکمیل وجود ندارد.',d=>({
   name:d.subject||d.baseName||d.templateName||'بدون موضوع',
   meta:[letterKinds[d.subKind]||labels[d.kind],d.metadata?.number]
  }));
  recent('issued','آخرین فایل‌های بایگانی‌شده',issued,'هنوز فایلی بایگانی نشده است.',a=>({
   name:a.doc?.fields?.subject||a.title||a.fileName,
   meta:[letterKinds[a.subKind||a.doc?.subKind]||labels[a.kind],a.date]
  }));
  recent('templates','آخرین فرمت‌های ثبت‌شده',available,'هنوز فرمت Word یا Excel ثبت نشده است.',t=>({
   name:t.name||t.fileName,
   meta:[labels[t.category||'shared'],(t.ext||t.kind).toUpperCase()]
  }));
  dashboard.append(details)
 }
 function group(){const outer=make('div',undefined,'dmc-nav-group'),inner=make('div',undefined,'dmc-nav-group-inner');outer.append(inner);return {outer,inner}}
 const correspondenceGroup=group(),letterGroup=group();letterGroup.outer.classList.add('dmc-letter-group');
 function navButton(key,label,target,fn=()=>navTo(key)){const b=button(label,fn);b.dataset.view=key;buttons.set(key,b);target.append(b);return b}
 const homeLink=nav.querySelector('h2');homeLink.replaceChildren(button('مکاتبه‌گر',()=>navTo('home')));homeLink.firstElementChild.dataset.view='home';homeLink.firstElementChild.title='بازگشت به صفحه اصلی مکاتبه‌گر';
 const correspondenceToggle=button('مکاتبات',()=>{correspondenceExpanded=!correspondenceExpanded;syncNav()});correspondenceToggle.classList.add('dmc-nav-toggle');correspondenceToggle.dataset.view='correspondence';nav.append(correspondenceToggle,correspondenceGroup.outer);
 navButton('minutes',labels.minutes,correspondenceGroup.inner,()=>openSection('minutes'));
 for(const key of ['checklist','permit'])navButton(key,labels[key],correspondenceGroup.inner,()=>openSection(key));
 navButton('tq',labels.tq,correspondenceGroup.inner,()=>openSection('tq'));
 const letterToggle=navButton('letter',labels.letter,correspondenceGroup.inner,()=>{lettersExpanded=!lettersExpanded;syncNav()});letterToggle.classList.add('dmc-nav-toggle');
 correspondenceGroup.inner.append(letterGroup.outer);
 const letterButtons=new Map();
 for(const [key,label] of Object.entries(letterKinds)){const b=button(label,()=>openSection('letter',key));b.dataset.letterKind=key;letterButtons.set(key,b);letterGroup.inner.append(b)}
 for(const [key,label] of [['library','کتابخانه قالب‌ها'],['files','فایل‌های ساخته‌شده'],['ai','اصلاح متن با AI']])navButton(key,label,nav);
 function syncNav(){
  const activeCategory=selected?category:section?.category;
  correspondenceToggle.classList.toggle('on',view==='overview'||!!activeCategory);
  correspondenceToggle.setAttribute('aria-expanded',String(correspondenceExpanded));
  correspondenceGroup.outer.classList.toggle('expanded',correspondenceExpanded);
  correspondenceGroup.inner.inert=!correspondenceExpanded;
  letterToggle.setAttribute('aria-expanded',String(lettersExpanded));
  letterGroup.outer.classList.toggle('expanded',lettersExpanded);
  letterGroup.inner.inert=!lettersExpanded;
  for(const [key,b] of buttons)b.classList.toggle('on',key===view||key===activeCategory||key==='library'&&view==='templates');
  for(const [key,b] of letterButtons)b.classList.toggle('on',activeCategory==='letter'&&key===(selected?letterKind:section?.subKind))
 }
 const input=(placeholder,value='',fn)=>{const n=make('input');n.placeholder=placeholder;n.value=value;n.oninput=()=>fn?.(n.value);return n};
 async function refresh(){const [r,a,d,s]=await Promise.all([api.tplList(),api.archiveList(),api.draftList(),api.getSettings()]);templates=(r.list||[]).filter(t=>formats.includes(t.kind));archive=(a||[]).filter(t=>formats.includes(t.format));drafts=(d||[]).filter(t=>formats.includes(t.format));prefs=s;dashboardState='ready';return r}
 function refreshView(){
  const requestedView=view,firstLoad=dashboardState!=='ready';
  void refresh().then(()=>{if(!selected&&(firstLoad||view===requestedView))render()}).catch(e=>{
   if(dashboardState!=='ready'){dashboardState='failed';if(['home','overview','section'].includes(view))render()}
   text(e.message,true)
  })
 }
 function filtered(){return templates.filter(t=>inTemplateCategory(t,category,view!=='library',view==='library'?libraryLetterKind:section?.subKind||null)&&(templateFormat==='all'||t.kind===templateFormat)&&(!search||(t.name+' '+t.fileName).toLowerCase().includes(search.toLowerCase())))}
 function tabs(items,value,fn){const row=make('div',undefined,'dmc-tabs');for(const [k,v] of items){const b=button(v,()=>fn(k));b.classList.toggle('on',k===value);b.dataset.key=k;row.append(b)}return row}
 async function upload(kind=null,files=null){
  if(working)return;working=true;
  try{let r;if(files){if(files.length>10||files.some(f=>!f.size||f.size>16*1024*1024)||files.reduce((a,f)=>a+f.size,0)>32*1024*1024)throw Error('حداکثر ۱۰ فایل، هر فایل ۱۶ مگابایت و مجموع ۳۲ مگابایت.');const allowed=new Set(['docx','dotx','doc','dot','docm','dotm','rtf','odt','ott','xlsx','xltx','xls','xlt','xlsm','xltm','xlsb','ods','ots']);if(files.some(f=>!allowed.has(f.name.split('.').pop().toLowerCase())))throw Error('فقط فایل Word یا Excel وارد کنید.');r=await api.tplAddBytes({kind:null,category,subKind:category==='letter'?(view==='library'?libraryLetterKind:section?.subKind||null):null,files:await Promise.all(files.map(async f=>({name:f.name,bytes:new Uint8Array(await f.arrayBuffer())})))})}else r=await api.tplPick({kind,category,subKind:category==='letter'?(view==='library'?libraryLetterKind:section?.subKind||null):null,officeOnly:true});
   if(r?.canceled)return;requireOk(r);await refresh();render();text((r.added||[]).length+' قالب اضافه شد.'+(r.errors?.length?' '+r.errors.map(e=>e.file+': '+e.error).join(' | '):''),!!r.errors?.length)
  }finally{working=false}
 }
 function dropArea(){const d=make('div',undefined,'dmc-drop');d.id='dmc-drop';d.append(make('strong','فرمت خودت را در اینجا بنداز'),make('span','Word و Excel · قالب خام، بدون نیاز به نشانه‌گذاری','dmc-muted'));const bar=make('div',undefined,'dmc-bar');bar.append(button('انتخاب Word',()=>upload('docx')),button('انتخاب Excel',()=>upload('xlsx')));d.append(bar);d.ondragover=e=>{e.preventDefault();d.classList.add('over')};d.ondragleave=()=>d.classList.remove('over');d.ondrop=e=>{e.preventDefault();e.stopPropagation();d.classList.remove('over');upload(null,[...e.dataTransfer.files]).catch(e=>text(e.message,true))};return d}
 function putThumb(box,result){box.replaceChildren();if(result?.ok){const img=make('img');img.alt='تصویر واقعی صفحه اول قالب';img.src=result.dataUrl;box.append(img)}else box.append(make('span',result?.error||'در انتظار پیش‌نمایش واقعی Office'))}
 async function thumbOne(t,box,force=false){
  if(!force&&thumbs.has(t.id)){putThumb(box,thumbs.get(t.id));return}
  box.replaceChildren(make('span','در حال ساخت تصویر صفحه اول…'));
  let pending=pendingThumbs.get(t.id);
  if(!pending){
   pending=api.managerThumb({id:t.id}).catch(e=>({ok:false,error:e.message})).finally(()=>pendingThumbs.delete(t.id));
   pendingThumbs.set(t.id,pending);
  }
  const result=await pending;
  if(templates.some(template=>template.id===t.id))thumbs.set(t.id,result);
  if(!result?.retryable)thumbRetries.delete(t.id);
  if(box.isConnected)putThumb(box,result);
 }
 async function retryThumbnails(immediate=false){
  if(document.hidden)return;
  for(const box of main.querySelectorAll('.dmc-thumb[data-template]')){
   const id=box.dataset.template;
   if(!box.isConnected||!thumbs.get(id)?.retryable||pendingThumbs.has(id))continue;
   const retry=thumbRetries.get(id)||{count:0,next:0};
   if(!immediate&&(retry.count>=3||retry.next>Date.now()))continue;
   const template=templates.find(t=>t.id===id);
   if(template){
    const count=retry.count+1;
    thumbRetries.set(id,{count,next:Date.now()+4000*count});
    await thumbOne(template,box,true);
   }
  }
 }
 function selectTemplate(t){detailOrigin={view,category,letterKind};selected=t;category=t.category==='shared'?(labels[category]&&category!=='shared'?category:'minutes'):t.category;correspondenceExpanded=true;if(category==='letter'){lettersExpanded=true;letterKind=t.subKind||section?.subKind||libraryLetterKind||letterKind}render()}
 function removeButton(template){
  const remove=button('حذف',async()=>{
   if(!confirm('قالب «'+template.name+'» از کتابخانه حذف شود؟ فایل اصلی و نسخه‌های صادرشده محفوظ می‌مانند.'))return;
   requireOk(await api.tplRemove({id:template.id}));
   thumbs.delete(template.id);
   thumbRetries.delete(template.id);
   await refresh();
   render();
   text('قالب «'+template.name+'» از کتابخانه حذف شد.');
  });
  remove.classList.add('dmc-remove');
  remove.setAttribute('aria-label','حذف قالب '+template.name);
  return remove;
 }
 function cards(){
  const grid=make('div',undefined,'dmc-grid'),jobs=[];
  for(const t of filtered()){
   const card=make('article',undefined,'dmc-card dmc-template'),pic=make('div',undefined,'dmc-thumb');
   const head=make('div',undefined,'dmc-template-head'),info=make('div');
   const name=make('h3',t.name);name.title=t.name;
   info.append(name,make('span',t.ext.toUpperCase()+' · '+(t.category==='letter'?(letterKinds[t.subKind]||'نامه / مشترکات'):labels[t.category||'shared']),'dmc-muted'));
   head.append(info,removeButton(t));
   pic.dataset.template=t.id;pic.onclick=()=>selectTemplate(t);pic.tabIndex=0;
   pic.setAttribute('role','button');pic.setAttribute('aria-label','انتخاب '+t.name);
   pic.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectTemplate(t)}};
   putThumb(pic,thumbs.get(t.id));
   if(!thumbs.has(t.id))jobs.push([t,pic]);
   card.append(head,pic,button('انتخاب قالب',()=>selectTemplate(t),true));
   if(view==='library'||view==='templates'){
    const bar=make('div',undefined,'dmc-bar');
    bar.append(button('تکثیر',async()=>{requireOk(await api.tplDuplicate({id:t.id}));await refresh();render()}),button('تغییر نام',async()=>{
     const existing=card.querySelector('.dmc-rename');
     if(existing){existing.remove();return}
     const form=make('div',undefined,'dmc-rename dmc-bar'),name=input('نام قالب',t.name);
     form.append(name,button('ذخیره نام',async()=>{if(!name.value.trim())return;requireOk(await api.tplRename({id:t.id,name:name.value.trim()}));await refresh();render()},true),button('انصراف',()=>form.remove()));
     card.append(form);name.focus();
    }));
    card.append(bar);
   }
   grid.append(card);
  }
  if(!grid.children.length)grid.append(make('p','قالبی در این بخش وجود ندارد.','dmc-muted'));
  main.append(grid);
  const ticket=++thumbEpoch;void(async()=>{for(const [t,box] of jobs){if(ticket!==thumbEpoch||!box.isConnected)break;await thumbOne(t,box)}})();
 }
 function documentMeta(t){const k=category+':'+(category==='letter'?letterKind+':':'')+t.id;if(!metadata.has(k))metadata.set(k,{...Object.fromEntries(Object.keys(fieldSchemas[category]).map(key=>[key,''])),date:new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),org:prefs?.org||'',sender:prefs?.sender||'',senderTitle:prefs?.senderTitle||''});return metadata.get(k)}
 function docFor(t){return {kind:category,subKind:category==='letter'?letterKind:null,fields:{...documentMeta(t)},blocks:[]}}
 function fieldLabel(key){if(category==='letter'&&key==='recipient')return ({contractor:'نام شرکت پیمانکار',employer:'نام کارفرما / دستگاه اجرایی',consultant:'نام مهندسین مشاور',internal:'واحد یا شخص گیرنده',external:'نام سازمان / شخص گیرنده'})[letterKind];return fieldSchemas[category][key]}
 function detail(t){title(t.name,'قالب خام · همه ویرایش‌ها در '+(t.kind==='docx'?'Word':'Excel'));const layout=make('div',undefined,'dmc-detail'),left=make('section',undefined,'dmc-card'),right=make('section',undefined,'dmc-card');left.append(make('h3','صفحه اول فایل اصلی'));const pic=make('div',undefined,'dmc-thumb dmc-detail-preview');putThumb(pic,thumbs.get(t.id));left.append(pic,button('به‌روزرسانی تصویر',()=>thumbOne(t,pic,true)),button('نمای بزرگ',()=>{const r=thumbs.get(t.id);if(!r?.ok)throw Error('ابتدا تصویر واقعی قالب را تولید کنید.');const pane=make('dialog');pane.style.cssText='max-width:90vw;max-height:90vh;background:var(--dm-surface);border:1px solid var(--dm-border);border-radius:12px;color:var(--dm-text);padding:12px';const img=make('img');img.src=r.dataUrl;img.alt='صفحه اول قالب';img.style.cssText='display:block;max-width:85vw;max-height:75vh;object-fit:contain;background:white';pane.append(img,button('بازگشت',()=>pane.close()));root.append(pane);pane.addEventListener('close',()=>pane.remove(),{once:true});pane.showModal()}));if(!thumbs.has(t.id))void thumbOne(t,pic);right.append(make('h3','مشخصات صدور و نام‌گذاری'),make('p','این اطلاعات فقط برای نام فایل و آرشیو هستند؛ محتوای خام قالب تغییر نمی‌کند.','dmc-muted'));const m=documentMeta(t),fields=make('div',undefined,'dmc-fields'),namePreview=make('p','','dmc-muted');let serial=0;const updateName=async()=>{const seq=++serial;try{const r=await api.previewName({doc:docFor(t)});if(seq===serial)namePreview.textContent='نام پیشنهادی: '+(r.name||'')+'.'+(t.nativeOnly?t.ext:t.kind)}catch{}};if(category==='letter'){const l=make('label','مسیر ارسال نامه','dmc-wide'),s=make('select');s.dataset.field='subKind';for(const [k,v] of Object.entries(letterKinds)){const o=make('option',v);o.value=k;s.append(o)}s.value=letterKind;s.disabled=!!t.subKind;s.onchange=()=>{const previous=documentMeta(t);letterKind=s.value;const next=documentMeta(t);for(const k of ['subject','number','date','project','org','sender','senderTitle'])if(!next[k]||k==='date')next[k]=previous[k];render()};l.append(s);fields.append(l)}for(const k of Object.keys(fieldSchemas[category])){const label=fieldLabel(k)+(k==='subject'?' *':''),l=make('label',label),n=input(label,m[k]||'',v=>{m[k]=v;void updateName()});if(k==='discipline'&&['permit','checklist'].includes(category)){
 const options=make('datalist');options.id='dcc-disciplines';
 for(const text of ['سازه','سفت‌کاری','نازک‌کاری','تأسیسات مکانیکی','تأسیسات برقی'])options.append(new Option(text,text));
 n.setAttribute('list',options.id);fields.append(options)
}n.dataset.field=k;n.maxLength=500;if(k==='subject'||k==='recipient')l.className='dmc-wide';l.append(n);fields.append(l)}right.append(fields,namePreview,button('ویرایش و صدور جدید',async()=>{const r=await api.managerStart({templateId:t.id,doc:docFor(t)});if(!r?.ok){if(r?.draft){await refresh();view='drafts';selected=null;render()}throw Error(r?.error||'بازکردن Office ناموفق بود.')}await refresh();view='drafts';selected=null;render();text('کپی کاری آماده است. در Office ذخیره و ببندید؛ پس از بسته‌شدن، مشخصات نهایی را برای بایگانی تأیید کنید.')},true));layout.append(left,right);main.append(layout);void updateName()}
 function archiveDeleteButton(a){const b=button('🗑',()=>{const pane=make('dialog',undefined,'dmc-delete-dialog');pane.append(make('h3','حذف «'+a.fileName+'»'),make('p','فقط سابقه را حذف کنید یا فایل را نیز به سطل بازیافت منتقل کنید. قالب خام و سایر مکاتبات محفوظ می‌مانند.','dmc-muted'));const perform=async deleteFile=>{requireOk(await api.archiveRemove({id:a.id,deleteFile}));pane.close();await refresh();render();text(deleteFile?'فایل و سابقه حذف شدند.':'فقط سابقه حذف شد؛ فایل روی دیسک محفوظ است.')};const actions=make('div',undefined,'dmc-bar');actions.append(button('حذف فقط سابقه',()=>perform(false)),button('حذف فایل و سابقه',()=>perform(true)),button('انصراف',()=>pane.close()));pane.append(actions);root.append(pane);pane.addEventListener('close',()=>pane.remove(),{once:true});pane.showModal()});b.classList.add('dmc-remove');b.title='حذف فایل یا سابقه';b.setAttribute('aria-label','حذف '+a.fileName);return b}
 function showFiles(){title('فایل‌های ساخته‌شده','جستجو و دسترسی به مکاتبات بر اساس نوع و موضوع');main.append(tabs([['all','همه'],...Object.entries(labels).filter(([k])=>k!=='shared')],fileCategory,k=>{fileCategory=k;letterFilter='all';render()}));if(fileCategory==='letter')main.append(tabs([['all','همه نامه‌ها'],...Object.entries(letterKinds)],letterFilter,k=>{letterFilter=k;render()}));const q=input('جستجوی موضوع، شماره، پروژه یا گیرنده',archiveSearch,v=>{archiveSearch=v;draw()});main.append(q);const list=make('div',undefined,'dmc-card');main.append(list);function draw(){list.replaceChildren();const rows=archive.filter(a=>(fileCategory==='all'||a.kind===fileCategory)&&(fileCategory!=='letter'||letterFilter==='all'||(a.subKind||a.doc?.subKind)===letterFilter)&&(!archiveSearch||[a.title,a.doc?.fields?.subject,a.number,a.fileName,a.doc?.fields?.project,a.doc?.fields?.recipient,letterKinds[a.subKind||a.doc?.subKind]].join(' ').toLowerCase().includes(archiveSearch.toLowerCase())));const groups=new Map();for(const a of rows){const subject=a.doc?.fields?.subject||a.title||'بدون موضوع',k=a.kind+' | '+(a.kind==='letter'?(letterKinds[a.subKind||a.doc?.subKind]||'نامه')+' / ':'')+subject;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(a)}for(const [k,items] of groups){const group=make('section');group.append(make('h3',labels[items[0].kind]+' / '+k.split(' | ').slice(1).join(' | ')));for(const a of items){const row=make('div',undefined,'dmc-file'),info=make('div',undefined,'dmc-file-info');info.append(make('strong',a.fileName),make('span',(a.ext||a.format).toUpperCase()+' · '+(a.date||'')+' · '+(a.number||''),'dmc-muted'));row.append(info,button('باز کردن',async()=>requireOk(await api.archiveOpen({id:a.id}))),button('نمایش در پوشه',async()=>requireOk(await api.archiveReveal({id:a.id}))),archiveDeleteButton(a));group.append(row)}list.append(group)}if(!rows.length)list.append(make('p','فایل ساخته‌شده‌ای یافت نشد.','dmc-muted'))}draw()}
 function showDrafts(){
  title(section?'در حال ویرایش · '+sectionTitle():'در حال ویرایش','پس از ذخیره و بستن Office، مشخصات نهایی و نام فایل را تأیید کنید.');
  const box=make('div',undefined,'dmc-card'),visible=drafts.filter(d=>matchesSection(d,section)&&(!focusedDraft||d.id===focusedDraft));if(focusedDraft)main.append(button('نمایش همه پیش‌نویس‌ها',()=>{focusedDraft=null;render()}));
  for(const d of visible){
   const row=make('div',undefined,'dmc-file'),info=make('div',undefined,'dmc-file-info');
   info.append(make('strong',d.baseName||d.subject||d.templateName),make('span',(d.ext||d.format).toUpperCase()+' · '+(d.managed?'در انتظار ثبت نسخه ذخیره‌شده':'پیش‌نویس قدیمی'),'dmc-muted'));
   async function finalize(pickExternal=false){
    if(!d.managed){let r=await api.draftFinish({id:d.id});if(r?.unchanged){if(!confirm('نسخه بدون تغییر ثبت شود؟'))return;r=await api.draftFinish({id:d.id,allowUnchanged:true})}requireOk(r);await refresh();render();return}
    const r=await api.managerFinish({id:d.id,review:true,pickExternal});if(r?.cancelled)return;requireOk(r);
    const pane=make('dialog',undefined,'dmc-card');pane.style.cssText='max-width:min(760px,90vw);max-height:90vh;overflow:auto;background:var(--dm-surface);color:var(--dm-text)';
    pane.append(make('h3','تأیید مشخصات نهایی'),make('p',r.fileName,'dmc-muted'));if(r.dataUrl){const img=make('img');img.src=r.dataUrl;img.alt='پیش‌نمایش صفحه اول نسخه ذخیره‌شده';img.style.cssText='max-width:100%;max-height:32vh;object-fit:contain';pane.append(img)}else pane.append(make('p','پیش‌نمایش تصویری در دسترس نیست؛ نسخه اصلی را پیش از ثبت بررسی کنید.','dmc-muted'));
    const meta={...d.metadata},fields=make('div',undefined,'dmc-fields');for(const [key,label] of [['subject','موضوع'],['number','شماره'],['date','تاریخ'],['project','پروژه'],['recipient','گیرنده']]){const l=make('label',label),n=input(label,meta[key]||'',v=>meta[key]=v);l.append(n);fields.append(l);meta[key]||=''}pane.append(fields);
    if(r.unchanged)pane.append(make('p','محتوا نسبت به قالب اولیه تغییر نکرده است. ثبت یعنی تأیید همین نسخه.','dmc-muted'));
    pane.append(button('تأیید و ثبت نهایی',async()=>{const result=requireOk(await api.managerFinish({id:d.id,token:r.token,metadata:meta,allowUnchanged:r.unchanged}));pane.close();await refresh();render();text('فایل ثبت شد: '+result.path)},true),button('انصراف',()=>pane.close()));root.append(pane);pane.addEventListener('close',()=>pane.remove(),{once:true});pane.showModal()
   }
   row.append(info,button('ادامه ویرایش',async()=>{const r=requireOk(await api.draftOpen({id:d.id}));text('مسیر فایل کاری: '+(r.path||''))}),button('ثبت نسخه ذخیره‌شده',()=>finalize(),true),...(d.managed?[button('انتخاب فایل Save As',()=>finalize(true))]:[]),button('انصراف و حذف کپی',async()=>{
    if(!confirm('کپی کاری حذف شود؟ قالب خام و فایل‌های صادرشده باقی می‌مانند.'))return;
    requireOk(await api.draftDiscard({id:d.id}));await refresh();render()
   }));
   box.append(row)
  }
  if(!visible.length)box.append(make('p',focusedDraft?'این پیش‌نویس موجود نیست یا قبلاً بایگانی شده است؛ فایل‌های ساخته‌شده را بررسی کنید.':'فایل در حال ویرایش وجود ندارد.','dmc-muted'));
  main.append(box)
 }
 function showAI(){title('اصلاح متن با AI','محیط مستقل برای بازنویسی مکاتبات اداری؛ بدون تغییر فایل Word یا Excel.');const grid=make('div',undefined,'dmc-ai'),a=make('div',undefined,'dmc-card'),b=make('div',undefined,'dmc-card'),source=make('textarea'),result=make('textarea');source.placeholder='متن اولیه مکاتبه را اینجا وارد کنید…';source.value=aiInput;source.oninput=()=>aiInput=source.value;result.placeholder='متن بازنویسی‌شده پس از اتصال موتور هوش مصنوعی در اینجا نمایش داده می‌شود.';result.value=aiOutput;result.readOnly=true;a.append(make('h3','متن اولیه'),source);b.append(make('h3','متن اصلاح‌شده'),result);const run=button('اصلاح متن',()=>text('هنوز هیچ موتور هوش مصنوعی متصل نشده است.',true),true);run.disabled=true;const bar=make('div',undefined,'dmc-bar');bar.append(run,button('پاک‌سازی متن',()=>{aiInput=aiOutput='';source.value=result.value=''}));main.append(grid);grid.append(a,b);main.append(bar,make('p','موتور هوش مصنوعی: متصل نیست. هیچ متنی به سرویس خارجی ارسال نمی‌شود.','dmc-muted'))}
 const tokenFields={'نوع':null,'شماره':'number','تاریخ':'date','موضوع':'subject','گیرنده':'recipient','گیرنده‌عطف':'recipientAttn','پروژه':'project','رشته':'discipline','محل':'place','شرکت':'org','امضا':'sender','اولویت':'priority','ساعت':null,'مرجع نقشه':'drawingRef','شماره مرجع':'reference','رئیس جلسه':'chairman','دبیر جلسه':'secretary','ساعت شروع':'timeStart','ساعت پایان':'timeEnd','سمت':'senderTitle'};
 const defaultPatterns={checklist:'{نوع} {شماره} - {تاریخ}',permit:'{نوع} {شماره} - {تاریخ}',minutes:'{نوع} {شماره} - {تاریخ}',letter:'{نوع} - {موضوع} - {تاریخ}',tq:'{نوع} {شماره} - {تاریخ}'};
 function patternEditor(kind,initial,initialSeparator=null){
  const panel=make('section',undefined,'dmc-pattern'),palette=make('div',undefined,'dmc-token-palette'),row=make('div',undefined,'dmc-pattern-row'),preview=make('p',undefined,'dmc-muted dmc-pattern-preview');
  panel.dataset.pattern=kind;row.setAttribute('aria-label','ردیف چیدمان '+labels[kind]);
  const tokenLabel=t=>fieldSchemas[kind][tokenFields[t]]||t;
  const parse=value=>(String(value).match(/\{[^{}]*\}|[^{}]+|[{}]/g)||[]).map(raw=>/^\{[^{}]*\}$/.test(raw)?{token:raw.slice(1,-1).trim(),raw}:{raw});
  let items=parse(initial||defaultPatterns[kind]),serial=0,suppressClick=false,separator=typeof initialSeparator==='string'?initialSeparator:null;
  const value=()=>items.map(item=>item.raw).join('');
  const sample={subject:kind==='minutes'?'هماهنگی اجرایی':kind==='tq'?'جزئیات اتصال':'درخواست مصالح',number:'021',date:'۱۴۰۵/۰۹/۲۲',project:'پروژه نمونه',recipient:'شرکت نمونه',recipientAttn:'مهندس نمونه',discipline:'سازه',place:'طبقه دوم',org:'دفتر فنی',sender:'مهندس نمونه',priority:'عادی',drawingRef:'S-102',reference:'REF-01',chairman:'رئیس نمونه',secretary:'دبیر نمونه',timeStart:'۱۰:۰۰',timeEnd:'۱۲:۰۰',senderTitle:'مدیر پروژه'};
  const announce=async()=>{const seq=++serial;try{const r=await api.previewName({doc:{kind,subKind:kind==='letter'?letterKind:null,fields:sample,blocks:[]},patterns:{[kind]:value()},separators:{[kind]:separator}});if(seq===serial)preview.textContent='نمونه نام فایل: '+r.name}catch{if(seq===serial)preview.textContent='پیش‌نمایش نام در دسترس نیست.'}};
  const change=fn=>{const copy=items.slice();fn(copy);if(copy.map(x=>x.raw).join('').length>1000){text('حداکثر طول الگوی نام‌گذاری ۱۰۰۰ نویسه است.',true);return}items=copy;draw()};
  const insert=(token,index=items.length)=>change(a=>{const chip={token,raw:'{'+token+'}'},prev=a[index-1],next=a[index];a.splice(index,0,...(separator===null&&prev?.token?[{raw:' - '}]:[]),chip,...(separator===null&&next?.token?[{raw:' - '}]:[]))});
  const tokenIndices=a=>a.map((item,i)=>item.token!==undefined?i:-1).filter(i=>i>=0);
  function moveItem(a,from,to){
   if(a[from].token===undefined){
    const [item]=a.splice(from,1);
    a.splice(to-Number(from<to),0,item);
    return
   }
   const slots=tokenIndices(a),ordered=slots.map(i=>a[i]);
   const target=slots.filter(i=>i<to&&i!==from).length;
   const [item]=ordered.splice(slots.indexOf(from),1);
   ordered.splice(target,0,item);
   slots.forEach((i,j)=>a[i]=ordered[j])
  }
  function removeItem(a,index){const token=a[index]?.token!==undefined;a.splice(index,1);if(token){const separator=x=>x&&x.token===undefined&&/^[\s\-–—_]+$/.test(x.raw);if(separator(a[index]))a.splice(index,1);else if(separator(a[index-1]))a.splice(index-1,1)}}
  panel.addEventListener('pointerdown',()=>{if(!cancelPatternDrag)suppressClick=false},true);
  panel.addEventListener('click',event=>{
   if(!suppressClick||event.detail===0)return;
   suppressClick=false;event.preventDefault();event.stopPropagation()
  },true);
  function drag(handle,{token,index}){
   handle.addEventListener('pointerdown',start=>{
    if(start.button!==0||!start.isPrimary||cancelPatternDrag)return;
    const {pointerId,clientX,clientY}=start;
    const handleBounds=handle.getBoundingClientRect();
    const controller=new AbortController(),options={signal:controller.signal};
    let ghost,slot,nodes,lines,rowWidth,position=null,lastPoint=null;
    const cancel=()=>finish(false);
    cancelPatternDrag=cancel;
    function measure(){
     const bounds=row.getBoundingClientRect();
     rowWidth=bounds.width;lines=[];
     for(const [i,chip] of nodes.entries()){
      const rect=chip.getBoundingClientRect(),y=(rect.top+rect.bottom)/2-bounds.top;
      const last=lines.at(-1);
      if(!last||Math.abs(last.y-y)>3)lines.push({y,centers:[]});
      lines.at(-1).centers.push({i,x:(rect.left+rect.right)/2-bounds.left})
     }
    }
    function targetAt(x,y){
     const bounds=row.getBoundingClientRect();
     if(x<bounds.left||x>bounds.right||y<bounds.top||y>bounds.bottom)return null;
     if(!lines.length)return 0;
     const relativeY=y-bounds.top;
     const line=lines.reduce((closest,next)=>Math.abs(next.y-relativeY)<Math.abs(closest.y-relativeY)?next:closest);
     return line.centers.find(center=>x-bounds.left>center.x)?.i??line.centers.at(-1).i+1
    }
    function showPosition(next){
     const animate=!matchMedia('(prefers-reduced-motion: reduce)').matches;
     const before=animate?nodes.map(chip=>chip.isConnected?chip.getBoundingClientRect():null):[];
     for(const chip of nodes)for(const animation of chip.getAnimations())animation.cancel();
     const layout=nodes.slice();
     if(next!==null){
      if(index===undefined)layout.splice(next,0,slot);
      else{
       const ordered=items.slice();
       moveItem(ordered,index,next);
       layout.splice(0,layout.length,...ordered.map(item=>item===items[index]?slot:nodes[items.indexOf(item)]))
      }
     }
     row.classList.toggle('over',next!==null);
     row.replaceChildren(...(layout.length?layout:[make('span','فیلدها را اینجا رها کنید','dmc-muted')]));
     before.forEach((rect,i)=>{
      const chip=nodes[i];
      if(!rect||!chip.isConnected)return;
      const after=chip.getBoundingClientRect(),dx=rect.left-after.left,dy=rect.top-after.top;
      if(dx||dy)chip.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],{duration:155,easing:'ease-out'})
     })
    }
    function place(event){
     ghost.style.transform='translate('+(handleBounds.left+event.clientX-clientX)+'px,'+(handleBounds.top+event.clientY-clientY)+'px)';
     if(row.getBoundingClientRect().width!==rowWidth){
      for(const chip of nodes)for(const animation of chip.getAnimations())animation.cancel();
      row.replaceChildren(...nodes);measure();position=undefined
     }
     const next=targetAt(event.clientX,event.clientY);
     lastPoint={x:event.clientX,y:event.clientY};
     if(next!==position){position=next;showPosition(next)}
    }
    function move(event){
     if(event.pointerId!==pointerId)return;
     if(!(event.buttons&1)){cancel();return}
     if(!ghost){
      if(Math.hypot(event.clientX-clientX,event.clientY-clientY)<5)return;
      panel.setPointerCapture(pointerId);
      nodes=Array.from(row.querySelectorAll('.dmc-pattern-item'));
      // Measure the resting layout so opening the gap cannot move the hit targets.
      measure();
      slot=make('span',undefined,'dmc-pattern-slot');
      const bounds=nodes[index]?.getBoundingClientRect()||handleBounds;
      slot.style.width=bounds.width+'px';slot.style.height=bounds.height+'px';
      slot.setAttribute('aria-hidden','true');
      ghost=make('span',handle.textContent,'dmc-pattern-ghost');
      ghost.style.width=handleBounds.width+'px';ghost.style.height=handleBounds.height+'px';
      ghost.setAttribute('aria-hidden','true');root.append(ghost);
      panel.classList.add('dragging');suppressClick=true
     }
     event.preventDefault();place(event)
    }
    function finish(commit){
     controller.abort();cancelPatternDrag=null;
     if(panel.hasPointerCapture(pointerId))panel.releasePointerCapture(pointerId);
     if(!ghost)return;
     const destination=position;
     ghost.remove();panel.classList.remove('dragging');
     showPosition(null);
     if(!commit||destination===null)return;
     if(index===undefined)insert(token,destination);
     else change(a=>moveItem(a,index,destination))
    }
    window.addEventListener('pointermove',move,options);
    window.addEventListener('pointerup',event=>{
     if(event.pointerId!==pointerId)return;
     if(ghost){
      // A drop at the last displayed target must not be reinterpreted by the animated gap.
      const r=row.getBoundingClientRect(),inside=event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>=r.top&&event.clientY<=r.bottom;
      if(!lastPoint||lastPoint.x!==event.clientX||lastPoint.y!==event.clientY||!inside)place(event);
      if(!inside)position=null;
     }
     finish(true)
    },{...options,capture:true});
    const cancelPointer=event=>{if(event.pointerId===pointerId)cancel()};
    window.addEventListener('pointercancel',cancelPointer,options);
    panel.addEventListener('lostpointercapture',event=>{if(!event.buttons)cancelPointer(event)},options);
    window.addEventListener('blur',cancel,options);
    window.addEventListener('keydown',event=>{
     if(event.key==='Escape'&&ghost){event.preventDefault();cancel()}
    },options)
   })
  }
  function draw(){
   row.replaceChildren();items.forEach((item,index)=>{const chip=make('span',undefined,'dmc-pattern-item');chip.dataset.index=String(index);
    const caption=item.token?tokenLabel(item.token):item.raw.trim()||'فاصله',handle=button(caption,()=>{});handle.className=item.token?'dmc-token':'dmc-literal';handle.title='برای جابه‌جایی بکشید';if(item.token)handle.dataset.token=item.token;drag(handle,{index});
    if(separator!==null&&index>0&&separator!==''){chip.dataset.separator=separator.trim()||'␣'}
    const remove=button('×',()=>change(a=>removeItem(a,index)));remove.setAttribute('aria-label','حذف '+caption+' از چیدمان');chip.append(handle,remove);row.append(chip)
   });if(!items.length)row.append(make('span','فیلدها را اینجا رها کنید','dmc-muted'));void announce();
  }
  panel.append(make('h3','نام‌گذاری '+labels[kind]),make('p','فیلد را به ردیف بکشید یا روی آن کلیک کنید. برای تغییر ترتیب فقط دکمه را بکشید. ترتیب از راست به چپ است.','dmc-muted'));
  for(const [token,key] of Object.entries(tokenFields)){if(key&&!fieldSchemas[kind][key]&&!items.some(i=>i.token===token))continue;const b=button(tokenLabel(token),()=>insert(token));b.dataset.paletteToken=token;drag(b,{token});palette.append(b)}
  const separators=[['legacy','حفظ الگوی قبلی',null],['dot','نقطه','.'],['dash','خط تیره','-'],['underscore','خط زیرین','_'],['space','فاصله',' '],['dashSpace','خط تیره با فاصله',' - '],['underscoreSpace','خط زیرین با فاصله',' _ '],['none','بدون جداکننده',''],['custom','سفارشی',undefined]];
  const sepLabel=make('label','جداکننده فیلدهای نام فایل'),sepSelect=make('select'),custom=input('جداکننده سفارشی','');sepSelect.dataset.separatorKind=kind;custom.maxLength=12;
  for(const [key,label] of separators){const o=make('option',label);o.value=key;sepSelect.append(o)}
  function syncSeparator(){const known=separators.find(x=>x[2]===separator);sepSelect.value=known?.[0]||'custom';custom.hidden=!!known;custom.value=known?'':separator||''}
  function setSeparator(next){if(next!==null&&(typeof next!=='string'||next.length>12||/[\\/:*?"<>|{}\x00-\x1f]/.test(next))){text('جداکننده شامل نویسه غیرمجاز ویندوز است.',true);return false}
   if(separator===null&&next!==null)items=items.filter(i=>i.token!==undefined||!/^[\s._–—-]+$/.test(i.raw));
   if(separator!==null&&next===null){const old=separator;items=items.flatMap((i,index)=>index&&old?[{raw:old},i]:[i]);}
   separator=next;draw();return true}
  sepSelect.onchange=()=>{const entry=separators.find(x=>x[0]===sepSelect.value);if(entry[0]==='custom'){custom.hidden=false;custom.focus();if(!custom.value)custom.value='+';if(!setSeparator(custom.value))syncSeparator()}else{setSeparator(entry[2]);custom.hidden=true}};
  custom.oninput=()=>setSeparator(custom.value);sepLabel.append(sepSelect,custom);syncSeparator();
  const controls=make('div',undefined,'dmc-pattern-controls'),literal=input('متن ثابت','');literal.maxLength=100;controls.append(literal,button('افزودن متن ثابت',()=>{if(!literal.value.trim()||/[{}\\/:*?"<>|\x00-\x1f]/.test(literal.value)){text('متن ثابت معتبر نیست.',true);return}change(a=>a.push({raw:literal.value}))}),button('بازنشانی پیش‌فرض',()=>{separator=null;items=parse(defaultPatterns[kind]);syncSeparator();draw()}));
  panel.append(sepLabel,palette,row,controls,preview);draw();return {panel,value,separator:()=>separator};
 }
 function showSettings(){title('تنظیمات','قواعد نام‌گذاری و مسیر ذخیره فایل‌ها');const box=make('div',undefined,'dmc-card dmc-settings'),editors={};for(const k of documentKinds){editors[k]=patternEditor(k,prefs?.namePatterns?.[k]||defaultPatterns[k],prefs?.nameSeparators?.[k]??null);box.append(editors[k].panel)}const dir=make('p',prefs?.outputDir||'پوشه پیش‌فرض دفتر مرکزی','dmc-muted');box.append(dir,button('انتخاب پوشه خروجی',async()=>{const r=await api.pickFolder();if(r)dir.textContent=r}),button('ذخیره تنظیمات',async()=>{const namePatterns=Object.fromEntries(Object.entries(editors).map(([k,v])=>[k,v.value()]));if(Object.values(namePatterns).some(v=>!v.trim()))throw Error('چیدمان نام‌گذاری نباید خالی باشد.');prefs=await api.saveSettings({namePatterns,nameSeparators:Object.fromEntries(Object.entries(editors).map(([k,v])=>[k,v.separator()]))});text('تنظیمات ذخیره شد.')},true));main.append(box)}
 function showTemplates(){
  title('کتابخانه فرمت‌ها',section?sectionTitle():'قالب مورد نظر را برای ویرایش در Word یا Excel انتخاب کنید.');
  if(view==='library'){
   const overview=make('section',undefined,'dm-stock-summary');
   overview.append(make('strong','وضعیت کل کتابخانه مکاتبات'));
   for(const [label,items,tone] of [['قالب‌ها',templates,'accent'],['پیش‌نویس‌ها',drafts,'warning'],['فایل‌های ساخته‌شده',archive,'success']]){
    const cell=make('div',label+' · '+items.length.toLocaleString('fa-IR')),track=make('div'),bar=make('i');
    bar.style.width=100*items.length/Math.max(1,templates.length,drafts.length,archive.length)+'%';
    bar.style.background='var(--dm-'+tone+')';track.append(bar);cell.append(track);overview.append(cell)
   }
   overview.append(make('small','مقایسه تعداد سوابق · ساخت فایل به معنی ابلاغ نیست.'));
   if(dashboardState==='ready')main.append(overview);
   const navigation=make('div',undefined,'dmc-tabs'),letterMenu=group();letterMenu.outer.classList.add('dmc-library-letter-group');
   for(const k of ['minutes','tq','checklist','permit','shared']){const b=button(labels[k],()=>{category=k;search='';render()});b.dataset.key=k;b.classList.toggle('on',category===k);navigation.append(b)}
   const letter=button('نامه‌ها',()=>{libraryLetterExpanded=!libraryLetterExpanded;letterMenu.outer.classList.toggle('expanded',libraryLetterExpanded);letterMenu.inner.inert=!libraryLetterExpanded;letter.setAttribute('aria-expanded',String(libraryLetterExpanded))});letter.dataset.key='letter';letter.classList.add('dmc-nav-toggle');letter.classList.toggle('on',category==='letter');letter.setAttribute('aria-expanded',String(libraryLetterExpanded));navigation.append(letter);
   for(const [k,label] of [['common','مشترکات'],...Object.entries(letterKinds)]){const b=button(label,()=>{category='letter';libraryLetterKind=k==='common'?null:k;search='';render()});b.dataset.libraryLetterKind=k;b.classList.toggle('on',category==='letter'&&(libraryLetterKind||'common')===k);letterMenu.inner.append(b)}
   letterMenu.outer.classList.toggle('expanded',libraryLetterExpanded);letterMenu.inner.inert=!libraryLetterExpanded;main.append(navigation,letterMenu.outer)
  }
  const bar=make('div',undefined,'dmc-bar');
  bar.append(tabs([['all','همه'],['docx','Word'],['xlsx','Excel']],templateFormat,k=>{templateFormat=k;render()}),input('جستجوی قالب',search,v=>{search=v;main.querySelector('.dmc-grid')?.remove();cards()}),button('بازخوانی کتابخانه',async()=>{await refresh();thumbs.clear();render()}));
  main.append(bar,dropArea());cards()
 }
 function render(){
  cancelPatternDrag?.();epoch++;thumbEpoch++;syncNav();main.replaceChildren();
  if(selected)detail(selected);
  else if(view==='home'||view==='overview')showDashboard();
  else if(view==='section')showDashboard(section);
  else if(view==='files')showFiles();
  else if(view==='drafts')showDrafts();
  else if(view==='ai')showAI();
  else if(view==='settings')showSettings();
  else showTemplates();
  main.prepend(status);status.setAttribute('role','status')
 }
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&['s','p'].includes(e.key.toLowerCase())){e.preventDefault();e.stopImmediatePropagation()}},true);
 document.addEventListener('dragover',e=>{if(e.dataTransfer?.types?.includes('Files'))e.preventDefault()},true);
 document.addEventListener('drop',e=>{if(e.dataTransfer?.files?.length&&!root.contains(e.target)){e.preventDefault();e.stopImmediatePropagation()}},true);
 const poll=async()=>{if(polling||working||!drafts.some(d=>d.managed))return;polling=true;try{const r=await api.managerPoll();if(r?.issued?.length){await refresh();if(['home','overview','section','drafts','files'].includes(view))render();text(r.issued.length+' فایل به‌صورت خودکار صادر و بایگانی شد.')}else if(view==='drafts'&&r?.status?.some(s=>s.state==='ready'))text('نسخه ذخیره‌شده آماده تأیید نهایی است.');else if(view==='drafts'&&r?.status?.some(s=>s.error))text(r.status.find(s=>s.error).error,true)}catch(e){if(view==='drafts')text(e.message,true)}finally{polling=false}};
 setInterval(()=>{void poll();void retryThumbnails()},3000);window.addEventListener('focus',poll);window.addEventListener('focus',()=>retryThumbnails(true));
 render();refreshView();
}
function correspondenceRendererScript(){return '('+installManager.toString()+')();'}
module.exports={correspondenceRendererScript,installManager};
