'use strict';
function installCorrespondenceUI(){
 if(document.documentElement.dataset.dmCorrespondence==='1')return;
 document.documentElement.dataset.dmCorrespondence='1';
 const get=id=>document.getElementById(id),make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
 const picker=get('btnTplAdd'),drop=get('tplDrop'),preview=get('previewFrame'),hint=get('paperHint'),dockMeta=get('dockMeta');
 if(!picker||!drop||!preview)throw Error('Unexpected correspondence renderer');
 const style=make('style');style.textContent=`
@media screen{
.titlebar,.toolbar,.dock,.sidebar,.arch-head,.tpl-tabs{background:var(--dm-sidebar)!important;border-color:var(--dm-border)!important;box-shadow:none!important;backdrop-filter:none!important}
.titlebar{min-height:48px;padding:8px 16px}
.titlebar .brand-mark{background:var(--dm-accent-solid)!important;color:var(--dm-accent-contrast)!important;box-shadow:none!important;border-radius:8px!important}
.titlebar .brand-name,.fields-head h2,.arch-head h1{color:var(--dm-text)!important;font-weight:700}
.titlebar .brand-sub,.fields-kicker,.paper-hint,.dock-label,.dock-meta,.arch-meta,.tpl-sub,.tpl-help-body,.tpl-help-note{color:var(--dm-muted)!important}
.nav-item,.nav-sub-item,.tbtn,.mini-btn,.icon-btn,.seg button,.tpl-actions button,.arch-actions .act{border-radius:var(--dm-radius)!important;box-shadow:none!important}
.nav-item.on,.nav-sub-item.on,.seg button.on,.tbtn.on,.mini-btn.open{background:var(--dm-accent-soft)!important;color:var(--dm-accent)!important}
.nav-item.on::before{background:var(--dm-accent)!important}
.nav-item:hover,.nav-sub-item:hover,.tbtn:hover,.icon-btn:hover,.mini-btn:hover{background:var(--dm-hover)!important;color:var(--dm-text)!important}
.nav-badge,.arch-kind,.tpl-badge{background:var(--dm-accent-soft)!important;color:var(--dm-accent)!important;border-color:var(--dm-border)!important}
.side-foot,.fields-head,.paper-bar,.dock-tpl,.tpl-tab,.tpl-actions{border-color:var(--dm-border)!important}
.fields-card,.tpl-card,.arch-row,.modal,.tpl-help,.tpl-drop,.empty,.toast{background:var(--dm-surface)!important;color:var(--dm-text)!important;border-color:var(--dm-border)!important;border-radius:var(--dm-radius-card)!important;box-shadow:none!important}
.tpl-card:hover,.arch-row:hover{transform:none!important;border-color:var(--dm-accent)!important;background:var(--dm-hover)!important}
.tpl-thumb,.seg,.search-box,.tpl-token-list code,.tpl-pad{background:var(--dm-sidebar)!important;color:var(--dm-text)!important;border-color:var(--dm-control-border)!important}
.tpl-thumb img{object-fit:contain!important;opacity:1!important;background:#fff!important}
.tpl-drop.over{background:var(--dm-accent-soft)!important;border-color:var(--dm-accent)!important}
.tpl-drop-ico,.tpl-help-note b,.tpl-help summary::before{color:var(--dm-accent)!important}
.tpl-drop-txt strong,.tpl-name,.arch-title{color:var(--dm-text)!important}
.tpl-drop-txt span{color:var(--dm-muted)!important}
.tpl-tab.on{border-bottom-color:var(--dm-accent)!important;color:var(--dm-accent)!important}
.fl input:not([type=checkbox]):not([type=radio]),.fl textarea,.fl select,.tselect,.tpl-pad,.tpl-rename,.att-row input,.path-row input{background:var(--dm-surface)!important;border:1px solid var(--dm-control-border)!important;color:var(--dm-text)!important;min-height:var(--dm-control-height)!important;box-shadow:none!important;border-radius:var(--dm-radius)!important}
.search-box input{background:transparent!important;color:var(--dm-text)!important;border:0!important}
.btn,.tpl-actions button,.arch-actions .act{box-shadow:none!important;transform:none!important}
.btn.ghost,.tpl-actions button,.arch-actions .act,.dm-add-template{background:var(--dm-surface)!important;color:var(--dm-text)!important;border:1px solid var(--dm-border)!important}
.btn.primary,.tpl-actions button.use{background:var(--dm-accent-solid)!important;color:var(--dm-accent-contrast)!important;border-color:var(--dm-accent-solid)!important;box-shadow:none!important}
.btn.danger,.tpl-actions button.del,.arch-actions .act.del{color:var(--dm-danger)!important;background:var(--dm-danger-soft)!important;border-color:var(--dm-border)!important}
.paper{background:var(--dm-surface)!important;color:var(--dm-text)!important;border:1px solid var(--dm-border)!important;border-radius:4px!important;box-shadow:none!important}
.editor{background:transparent!important;color:var(--dm-text)!important;caret-color:var(--dm-text);font-family:var(--dm-font)!important;outline:none!important}.editor:empty::before{color:var(--dm-muted)!important}.editor table td,.editor table th{border-color:var(--dm-control-border)!important}
.preview-stage{background:var(--dm-sidebar)!important;border-color:var(--dm-border)!important;border-radius:var(--dm-radius-card)!important}
.preview-note{color:var(--dm-muted)!important}
.scroll,.arch-scroll,.tpl-scroll{padding:16px var(--dm-page-pad) 24px}
.fields-card,.paper-wrap,.preview-shell{max-width:1080px}
.arch-list{max-width:none}
.dock-inner,.dock-left,.dock-right{flex-wrap:wrap;gap:8px}
.dock-meta{max-width:240px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;direction:rtl}
.dock-tpl{margin:0;padding:0 10px;border-inline-start:1px solid var(--dm-border);border-inline-end:0;max-width:100%;flex-wrap:wrap}
.dm-add-template{height:31px;padding:0 9px;border-radius:var(--dm-radius);font:inherit;font-size:11px;white-space:nowrap}
.dm-template-detail{font-size:11px;color:var(--dm-muted);line-height:1.6}
.dm-template-detail.warn{color:var(--dm-warning)}
.dm-template-note{font-size:12px;color:var(--dm-muted);padding:8px 0;line-height:1.8}
.dm-preview-error{color:var(--dm-danger);font-size:12px}
.dm-real-preview{display:flex;flex-direction:column;align-items:center;gap:12px;width:100%;padding:12px;box-sizing:border-box}
.dm-real-preview-controls{display:flex;align-items:center;flex-wrap:wrap;gap:8px;justify-content:center}
.dm-real-preview-controls button,.dm-library-search{border:1px solid var(--dm-control-border);background:var(--dm-surface);color:var(--dm-text);border-radius:var(--dm-radius);padding:6px 10px;font:inherit}
.dm-real-preview-scroll{width:100%;overflow:auto;max-height:65vh;text-align:center}
.dm-real-preview img{display:block;background:white;margin:0 auto;max-width:none;height:auto;box-shadow:0 2px 14px #0002}
.dm-real-preview img[hidden]{display:none}
.dm-real-preview-controls button:disabled{opacity:.45}
.dm-template-active{padding:9px 12px!important}
.dm-template-active h3{font-size:13px}.dm-custom-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:6px}.dm-writing-tools{display:grid;gap:12px}.dm-writing-tools section{border:1px solid var(--dm-border);border-radius:8px;padding:10px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}.dm-writing-tools h3{width:100%;margin:0;font-size:14px}.dm-writing-tools textarea{width:100%;min-height:75px;background:var(--dm-surface);color:var(--dm-text);border:1px solid var(--dm-control-border);font:inherit;padding:8px;border-radius:8px}
.dm-template-active p{font-size:12px;color:var(--dm-muted);margin:0}
.dm-library-search{min-width:160px;flex:1}
.tpl-thumb.dm-schematic{min-height:120px;display:grid;place-items:center;position:relative}
.dm-schema-sheet{display:flex;flex-direction:column;gap:7px;width:76px;height:96px;padding:9px;background:var(--dm-surface);border:1px solid var(--dm-control-border);border-radius:4px;box-shadow:0 2px 5px #0001;direction:rtl}
.dm-schema-sheet i{height:4px;background:var(--dm-control-border);border-radius:2px;display:block}
.dm-schema-sheet i:first-child{width:55%;background:var(--dm-accent);opacity:.75}
.dm-schema-sheet i:nth-child(3n){width:75%}
.dm-schema-sheet i:last-child{margin-top:auto;width:38%;align-self:end}
.dm-schema-sheet.xlsx{display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(5,1fr);gap:2px}
.dm-schema-sheet.xlsx i{height:auto;width:auto!important;margin:0;align-self:stretch;border-radius:1px}
.dm-schema-sheet.xlsx i:nth-child(-n+3){background:var(--dm-accent);opacity:.65}
.dm-schema-sheet.pdf i:first-child{width:100%}
.dm-schema-sheet.pdf i:nth-child(2){width:50%;margin-bottom:9px}
.dm-tpl-layout-tag{position:absolute;bottom:7px;inset-inline-end:8px;font-size:10px;color:var(--dm-muted)}
.dm-pdf-region-list{max-height:190px;overflow:auto}
.dm-template-editor .dm-design-page{aspect-ratio:auto!important}
.dm-template-editor .dm-design-page img{display:block;height:auto!important}.dm-design-page.dm-region-pick{touch-action:none;cursor:crosshair;user-select:none}.dm-design-page.dm-region-pick img{pointer-events:none}.dm-pdf-selection{position:absolute;border:2px dashed var(--dm-accent);background:#5669d522;pointer-events:none}

.dm-tpl-library-sub{display:grid;grid-template-rows:0fr;opacity:0;overflow:hidden;transition:grid-template-rows .18s ease,opacity .18s ease}
.dm-tpl-library-sub.open{grid-template-rows:1fr;opacity:1}
.dm-tpl-library-sub>div{min-height:0;overflow:hidden}
.dm-tpl-library-sub button{width:100%;text-align:start}
.dm-library-categories{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}
.dm-library-categories button,.dm-template-active button,.dm-tpl-category{background:var(--dm-surface)!important;color:var(--dm-text)!important;border:1px solid var(--dm-control-border)!important;border-radius:var(--dm-radius);font:inherit;padding:7px 10px}
.dm-library-categories button.on,.dm-tpl-library-sub button.on{background:var(--dm-accent-soft)!important;color:var(--dm-accent)!important}
.dm-template-active{background:var(--dm-surface);color:var(--dm-text);border:1px solid var(--dm-border);border-radius:var(--dm-radius-card);padding:14px;margin:0 auto 12px;max-width:1080px}
.dm-template-active[hidden]{display:none!important}
.dm-template-active .dm-active-source{overflow:auto;max-height:280px;border:1px solid var(--dm-border);padding:10px;margin-top:10px;white-space:pre-wrap;overflow-wrap:anywhere}
.dm-template-active .dm-active-source img{display:block;max-height:340px;max-width:100%;margin:auto;object-fit:contain}
.dm-template-active table{border-collapse:collapse;width:100%;direction:ltr}
.dm-template-active th,.dm-template-active td{border:1px solid var(--dm-border);padding:6px;white-space:pre-wrap;text-align:start}
.dm-template-active .dm-active-source button{white-space:pre-wrap;text-align:start;max-width:100%}
.dm-template-active h3{margin:0 0 6px}
.dm-template-active .dm-active-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.tpl-drop{min-height:156px!important;border:2px dashed var(--dm-control-border)!important;display:flex!important;justify-content:center!important;align-items:center!important;flex-direction:column!important;text-align:center!important;gap:10px!important}
.tpl-drop.over{border-color:var(--dm-accent)!important}
.tpl-drop-txt strong{font-size:16px!important;font-weight:700!important}
#letterSub{display:grid!important;grid-template-rows:0fr;opacity:0;overflow:hidden;transition:grid-template-rows .18s ease,opacity .18s ease;pointer-events:none}
#letterSub.open{grid-template-rows:1fr;opacity:1;pointer-events:auto}
#letterSub>div{min-height:0;overflow:hidden}
.dm-template-editor{background:var(--dm-surface);color:var(--dm-text);border:1px solid var(--dm-border);border-radius:12px;padding:18px;width:min(1120px,94vw);max-height:90vh;overflow:auto;font:inherit;direction:rtl;margin:auto}
.dm-template-editor::backdrop{background:#0008}
.dm-template-editor button,.dm-template-editor input,.dm-template-editor select{font:inherit;border:1px solid var(--dm-control-border);background:var(--dm-surface);color:var(--dm-text);border-radius:6px;padding:7px;max-width:100%}
.dm-template-editor .primary{background:var(--dm-accent-solid);color:var(--dm-accent-contrast)}
.dm-template-editor .dm-design-layout{display:grid;grid-template-columns:minmax(230px,1fr) minmax(0,2fr);gap:14px}
.dm-template-editor .dm-design-source{border:1px solid var(--dm-border);border-radius:8px;padding:8px;overflow:auto;max-height:52vh}
.dm-template-editor .dm-design-row{display:flex;align-items:center;gap:8px;margin:8px 0;flex-wrap:wrap}
.dm-template-editor .dm-design-source button{display:block;width:100%;text-align:start;margin:4px 0;white-space:pre-wrap;overflow-wrap:anywhere}
.dm-template-editor .dm-design-source table{border-collapse:collapse;direction:ltr;width:100%}
.dm-template-editor .dm-design-source td,.dm-template-editor .dm-design-source th{border:1px solid var(--dm-border);padding:5px;min-width:75px}
.dm-template-editor .dm-design-source td button{min-height:32px}
.dm-template-editor .dm-design-page{position:relative;width:min(100%,420px);aspect-ratio:210/297;margin:auto;background:white}
.dm-template-editor .dm-design-page img{width:100%;height:100%;object-fit:fill}
.dm-template-editor .dm-design-region{position:absolute;border:2px dashed #4b5bd6;background:#4b5bd622;color:#1d2e94;display:grid;place-items:center;pointer-events:none}
@media(max-width:760px){.dm-template-editor .dm-design-layout{grid-template-columns:1fr}}
@media(max-width:940px){.dock-inner{align-items:flex-start}.dock-left{width:100%}.dock-tpl{padding:0;border:0}.dock-right{width:100%;justify-content:space-between}.scroll,.arch-scroll,.tpl-scroll{padding:12px}}
@media(prefers-reduced-motion:reduce){.tpl-card,.nav-item,.tpl-actions button{transition:none!important}}
}
`;document.head.append(style);
 for(const b of document.querySelectorAll('button[title]'))if(!b.getAttribute('aria-label')&&b.title)b.setAttribute('aria-label',b.title);
 picker.lastChild.textContent=' آپلود فرمت';
 // One primary file-picker action and a distinct drag-and-drop target.
 drop.removeEventListener('click',pickTemplates);drop.style.cursor='default';
 const dropTitle=drop.querySelector('strong');if(dropTitle)dropTitle.textContent='فرمت خودت را در اینجا بنداز';
 const docHint=hint;if(docHint)docHint.textContent='فونت از تنظیمات مرکزی دفتر فنی';
 preview.setAttribute('sandbox','allow-same-origin');
 const templateNav=document.querySelector('.nav-item[data-view=templates] .nav-txt');if(templateNav)templateNav.textContent='کتابخانه';
 const templateTitle=get('viewTemplates')?.querySelector('h1');if(templateTitle)templateTitle.textContent='کتابخانه قالب‌های خروجی';
 const add=make('button','آپلود فرمت','dm-add-template');add.type='button';add.addEventListener('click',()=>{tplState.kind=state.format;openLibrary(editorCategory())});get('selTemplate').after(add);
 const note=make('p','','dm-template-note');drop.after(note);
 const external=make('button','ادامه در برنامه اصلی','dm-add-template'),resume=make('button','بازگشت / ثبت نهایی','dm-add-template');
 for(const b of [external,resume])b.type='button';add.after(external,resume);
 external.onclick=()=>externalEditor();resume.onclick=()=>manageDrafts();

 const browse=make('button','انتخاب فایل از ویندوز','btn ghost');browse.type='button';browse.onclick=()=>picker.click();drop.append(browse);
 const parent=document.querySelector('.nav-parent[data-view=letter]'),sub=get('letterSub');
 if(parent&&sub){const inner=make('div');inner.append(...sub.childNodes);sub.append(inner);let expanded=state.view==='letter';
  const sync=()=>{sub.classList.toggle('open',expanded);parent.classList.toggle('open',expanded);parent.setAttribute('aria-expanded',String(expanded));sub.inert=!expanded};
  const navOriginal=updateNav;updateNav=function(){navOriginal();sync()};
  parent.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();expanded=!expanded;sync()},true);
  sub.addEventListener('click',e=>{if(e.target.closest('.nav-sub-item')){expanded=true;sync()}},true);sync();
 }
 const categoryLabels={letter:'نامه‌ها',tq:'استعلام فنی (TQ)',minutes:'صورت‌جلسه‌ها',shared:'قالب‌های مشترک'};
 const categoryOf=t=>Object.hasOwn(categoryLabels,t?.category)?t.category:'shared';
 const editorCategory=()=>Object.hasOwn(categoryLabels,state.view)&&state.view!=='shared'?state.view:(state.lastEditor?.kind||'minutes');
 const scopeKey=(kind,sub)=>kind==='letter'?'letter:'+(sub||state.sub):kind;
 const validEditor=kind=>['letter','tq','minutes'].includes(kind);
 let libraryCategory='shared',libraryExpanded=false;
 const librarySearch=make('input',undefined,'dm-library-search');librarySearch.placeholder='جستجوی نام قالب';librarySearch.setAttribute('aria-label','جستجوی قالب‌ها');librarySearch.oninput=()=>renderTemplates();
 const libraryButton=templateNav.closest('button'),libMenu=make('div',undefined,'dm-tpl-library-sub'),libInner=make('div'),categoryBar=make('div',undefined,'dm-library-categories');
 libraryButton.setAttribute('aria-expanded','false');libraryButton.append(make('span','‹','nav-caret'));libMenu.append(libInner);libraryButton.after(libMenu);get('tplTabs').before(categoryBar,librarySearch);
 const activeCard=make('section',undefined,'dm-template-active'),activeTitle=make('h3'),activeDescription=make('p'),activeCustom=make('div',undefined,'dm-custom-fields');
 activeCard.id='dm-active-template';activeCard.hidden=true;activeCard.append(activeTitle,activeDescription,activeCustom);get('paper').before(activeCard);
 const prefKey='dm-correspondence-template-scopes-v1',defaultKey='dm-correspondence-template-defaults-v1',formats=['docx','xlsx','pdf'],legacyPrefs={...state.tplByFormat};let scoped={},defaults={};
 try{const raw=JSON.parse(localStorage.getItem(defaultKey)||'{}');if(raw&&typeof raw==='object'&&!Array.isArray(raw))defaults=raw}catch{}
 try{const raw=JSON.parse(localStorage.getItem(prefKey)||'{}');if(raw&&typeof raw==='object'&&!Array.isArray(raw))scoped=raw}catch{}
 function selection(kind,sub){const k=scopeKey(kind,sub),saved=scoped[k]||defaults[kind],out={docx:'',xlsx:'',pdf:''};for(const f of formats)out[f]=typeof saved?.templates?.[f]==='string'?saved.templates[f]:!saved&&typeof legacyPrefs[f]==='string'?legacyPrefs[f]:'';return {templates:out,format:formats.includes(saved?.format)?saved.format:null}}
 const legacySave=tplPrefsSave;
 tplPrefsSave=function(){legacySave();if(!validEditor(state.view))return;scoped[scopeKey(state.view,state.sub)]={templates:{...state.tplByFormat},format:state.format};try{localStorage.setItem(prefKey,JSON.stringify(scoped))}catch{}};
 function restoreScope(kind,sub){const p=selection(kind,sub);state.tplByFormat=p.templates;if(p.format)state.format=p.format;for(const b of get('formatSeg').querySelectorAll('button'))b.classList.toggle('on',b.dataset.fmt===state.format)}
 restoreScope(editorCategory(),state.sub);
 function syncCategory(){libraryButton.setAttribute('aria-expanded',String(libraryExpanded));libraryButton.classList.toggle('open',libraryExpanded);libMenu.classList.toggle('open',libraryExpanded);libMenu.inert=!libraryExpanded;for(const b of [...libInner.children,...categoryBar.children]){const on=b.dataset.category===libraryCategory;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))}}
 function openLibrary(category){if(!Object.hasOwn(categoryLabels,category))return;if(libraryCategory!==category)librarySearch.value='';libraryCategory=category;libraryExpanded=true;syncCategory();activate('templates')}
 for(const [id,label] of Object.entries(categoryLabels)){for(const [container,cls] of [[libInner,'nav-sub-item'],[categoryBar,'']]){const b=make('button',label,cls);b.type='button';b.dataset.category=id;b.onclick=()=>openLibrary(id);container.append(b)}}
 libraryButton.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();if(state.view==='templates'){libraryExpanded=!libraryExpanded;syncCategory();return}openLibrary(editorCategory())},true);
 const baseActivate=activate;
 activate=function(kind,sub){if(validEditor(kind)){if(validEditor(state.view))tplPrefsSave();restoreScope(kind,sub||state.sub)}baseActivate(kind,sub);if(validEditor(kind)){refreshTemplateSelect();updateDockMeta()}else activeCard.hidden=true;syncCategory()};
 const rawOfKind=tplOfKind;
 tplOfKind=function(kind){const category=state.view==='templates'?libraryCategory:editorCategory();return rawOfKind(kind).filter(t=>categoryOf(t)===category||(state.view!=='templates'&&categoryOf(t)==='shared')).filter(t=>state.view!=='templates'||(t.name+' '+t.fileName).toLocaleLowerCase().includes(librarySearch.value.trim().toLocaleLowerCase()))};
 const useOriginal=useTemplate;
 useTemplate=function(t){const category=categoryOf(t),kind=category==='shared'?editorCategory():category,sub=kind==='letter'?(state.lastEditor?.kind==='letter'?state.lastEditor.sub:state.sub||'contractor'):null;if(kind==='letter'){const letter=document.querySelector('#letterSub [data-sub="'+sub+'"]');if(letter)letter.click();else activate(kind,sub)}else activate(kind,sub);state.format=t.kind;state.tplByFormat[t.kind]=t.id;for(const b of get('formatSeg').querySelectorAll('button'))b.classList.toggle('on',b.dataset.fmt===state.format);tplPrefsSave();refreshTemplateSelect();updateDockMeta();saveLocal();setMode('preview');toast('قالب انتخاب شد',t.name,'ok')};
 function showActiveTemplate(){
  const t=validEditor(state.view)?currentTemplate():null;activeCard.hidden=false;activeCustom.replaceChildren();
  if(!validEditor(state.view)){activeCard.hidden=true;return}
  activeTitle.textContent=t?'قالب فعال | '+t.name:'قالب فعال | آماده دفتر مرکزی';
  activeDescription.textContent=t?categoryLabels[categoryOf(t)]+' · '+t.kind.toUpperCase()+' — قالب اختصاصی، با حفظ چیدمان فایل؛ متن را در همین صفحه بنویسید.':'قالب آماده برنامه؛ متن و مشخصات مکاتبه در چیدمان استاندارد دفتر مرکزی قرار می‌گیرند.';
  if(t?.nativeOnly)activeDescription.textContent+=' این فرمت در برنامه اصلی ویرایش می‌شود. برای تکمیل داخلی، نسخه بدون ماکرو DOCX/XLSX وارد کنید.';
  else if(t&&t.kind!=='pdf'&&!t.hasBody&&!t.design?.mappings?.some(m=>m.field==='متن'))activeDescription.textContent+=' محل متن را یک‌بار در تنظیم قالب مشخص کنید؛ یا در برنامه اصلی ادامه دهید.';
  if(t?.design?.customFields?.length){for(const name of t.design.customFields){const label=make('label',undefined,'fl'),input=make('input');input.type='text';input.maxLength=20000;input.value=state.fields.customFields?.[t.id]?.[name]||'';input.oninput=()=>{const all=state.fields.customFields||{},values=all[t.id]||{};state.fields.customFields={...all,[t.id]:{...values,[name]:input.value}};saveLocalSoon();markDirty()};label.append(make('span',name),input);activeCustom.append(label)}}
  if(docHint)docHint.textContent=t?'فونت و ظاهر خروجی از قالب انتخاب‌شده؛ رنگ محیط تابع تم برنامه':'فونت از تنظیمات مرکزی دفتر فنی';
 }
 const originalTemplates=renderTemplates;
 let capabilities={nativePdf:false,fileDrop:true};
 const updateNotes=()=>{const kind=tplState.kind;note.textContent=kind==='docx'?'Word: DOCX/DOTX برای تکمیل داخلی؛ DOC/DOT/DOCM/DOTM/RTF/ODT/OTT برای برنامه اصلی.':kind==='xlsx'?'Excel: XLSX/XLTX برای تکمیل داخلی؛ XLS/XLT/XLSM/XLTM/XLSB/ODS/OTS برای برنامه اصلی.':capabilities.nativePdf?'PDF: صفحات اصلی فایل حفظ می‌شوند. محدوده‌های نوشتن روی هر صفحه را در تنظیم قالب تعیین کنید.':'برای سربرگ تصویری PNG یا JPG را وارد کنید.'};
 function schematic(kind){const th=make('div',undefined,'tpl-thumb dm-schematic'),sheet=make('div',undefined,'dm-schema-sheet '+kind);sheet.setAttribute('aria-hidden','true');for(let n=0;n<(kind==='xlsx'?15:7);n++)sheet.append(make('i'));th.append(sheet,make('span',kind.toUpperCase(),'dm-tpl-layout-tag'));th.setAttribute('aria-label','نمای شماتیک قالب؛ نه محتوای واقعی');return th}
 tplCard=function(t){
  const card=make('article',undefined,'tpl-card'),body=make('div',undefined,'tpl-body'),name=make('div',t.name,'tpl-name'),acts=make('div',undefined,'tpl-actions');
  name.title=t.name;body.append(name,make('div',t.fileName+' · '+fmtSize(t.size),'tpl-sub'));card.append(schematic(t.kind),body,acts);
  const button=(label,fn,cls='')=>{const b=make('button',label,cls);b.type='button';b.onclick=fn;acts.append(b);return b};
  const configured=t.kind==='pdf'||t.hasBody||t.design?.mappings?.some(m=>m.field==='متن');
  if(t.nativeOnly)body.append(make('small','فرمت اصلی محفوظ است — ویرایش در برنامه اصلی','dm-template-detail warn'));else if(t.kind!=='pdf')body.append(make('small',configured?'محل متن مشخص است':'محل متن را در تنظیم قالب تعیین کنید','dm-template-detail'+(configured?'':' warn')));
  const category=make('select',undefined,'dm-tpl-category');category.setAttribute('aria-label','دسته کتابخانه');for(const [id,label] of Object.entries(categoryLabels)){const o=make('option',label);o.value=id;category.append(o)}category.value=categoryOf(t);
  category.onchange=async()=>{try{const r=await window.api.tplSetCategory({id:t.id,category:category.value});if(!r?.ok)throw Error(r?.error||'انتقال ناموفق');tplState.list=r.list;renderTemplates();refreshTemplateSelect()}catch(e){category.value=categoryOf(t);toast('انتقال ناموفق',e.message,'err')}};body.append(category);
  button('استفاده',()=>useTemplate(t),'use');button('تنظیم قالب',()=>openTemplateEditor(t));button('تغییر نام',()=>startRenameTemplate(t,name),'ren');
  button('تکثیر',async()=>{try{const r=await window.api.tplDuplicate({id:t.id});if(!r?.ok)throw Error(r?.error||'تکثیر ناموفق');tplState.list=r.list;updateTplCount();renderTemplates()}catch(e){toast('تکثیر ناموفق',e.message,'err')}});
  button('پیش‌فرض بخش',()=>{const cat=categoryOf(t)==='shared'?editorCategory():categoryOf(t);const before=defaults[cat]||{templates:{}};defaults[cat]={format:t.kind,templates:{...before.templates,[t.kind]:t.id}};try{localStorage.setItem(defaultKey,JSON.stringify(defaults))}catch{}toast('قالب پیش‌فرض ثبت شد',categoryLabels[cat],'ok');renderTemplates()});
  button('حذف',()=>deleteTemplate(t),'del');
  if(t.kind==='pdf'&&t.ext==='pdf'&&!capabilities.nativePdf)body.append(make('small','نمایش PDF مستقیم در این سیستم فعال نیست','dm-template-detail warn'));
  return card;
 };
 renderTemplates=function(){originalTemplates();if(!librarySearch.value.trim()){const grid=get('tplGrid'),builtin=make('article',undefined,'tpl-card'),body=make('div',undefined,'tpl-body'),acts=make('div',undefined,'tpl-actions'),use=make('button','استفاده','use');use.type='button';const kind=tplState.kind;use.onclick=()=>{const cat=libraryCategory==='shared'?editorCategory():libraryCategory;activate(cat,cat==='letter'?state.sub:null);state.format=kind;state.tplByFormat[kind]='';for(const b of get('formatSeg').querySelectorAll('button'))b.classList.toggle('on',b.dataset.fmt===kind);tplPrefsSave();refreshTemplateSelect();updateDockMeta();setMode('edit')};body.append(make('div','قالب آماده دفتر مرکزی','tpl-name'),make('small','اختیاری · چیدمان استاندارد برنامه','dm-template-detail'));acts.append(use);builtin.append(schematic(kind),body,acts);grid.append(builtin);get('tplEmpty').hidden=true}updateNotes();syncCategory();const sum=get('tplSummary');if(sum)sum.textContent=categoryLabels[libraryCategory]+' | '+faNum(tplOfKind(tplState.kind).length)+' قالب '+TPL_KIND_LABEL[tplState.kind]};
 const baseTplOfKind=tplOfKind;

 const nativeName=()=>({docx:'Word',xlsx:'Excel',pdf:'PDF'})[state.format];
 function currentTemplate(){return tplState.list.find(t=>t.id===state.tplByFormat?.[state.format]&&t.kind===state.format)}
 function simpleDialog(title){const p=make('dialog',undefined,'dm-template-editor');p.append(make('h2',title));document.body.append(p);p.addEventListener('close',()=>p.remove(),{once:true});return p}
 function dialogAction(p,label,fn,primary=false){const b=make('button',label,primary?'primary':'');b.type='button';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn()}catch(e){const status=p.querySelector('[role=status]');if(status)status.textContent=e.message;else toast('عملیات ناموفق',e.message,'err')}finally{b.disabled=false}};return b}
 async function externalEditor(){
  if(!['letter','minutes','tq'].includes(state.view))return;
  const doc=buildDoc(),format=state.format,t=currentTemplate(),p=simpleDialog('ادامه در '+nativeName()),status=make('p','');status.setAttribute('role','status');
  p.append(make('p','یک کپی کاری جداگانه در برنامه اصلی باز می‌شود. پس از ویرایش، همان فایل را ذخیره و برنامه را ببندید؛ سپس از گزینه بازگشت و ثبت نهایی استفاده کنید. فایل قالب اصلی تغییر نمی‌کند.'));
  if(format==='pdf')p.append(make('p','ویرایش PDF وابسته به برنامه نصب‌شده است؛ PDF Reader ممکن است فقط نمایش دهد.'));
  const start=async original=>{persistCurrent();const r=await window.api.draftStart({doc,format,templateId:t?.id||null,original});if(!r?.ok){status.textContent=r?.error||'بازکردن ناموفق بود.';if(r?.draft)status.textContent+=' کپی کاری ذخیره شد؛ از بازگشت استفاده کنید.';return}if(t?.nativeOnly){status.textContent='مسیر کپی کاری: '+r.path+' — فایل را در همین مسیر و با همین پسوند ذخیره کنید. برای استفاده داخلی، یک نسخه DOCX/XLSX جداگانه ذخیره و وارد کنید.';return}p.close();toast('کپی کاری آماده شد','پس از ذخیره و بستن برنامه اصلی، بازگشت و ثبت نهایی را بزنید.','ok')};
  const actions=make('div',undefined,'dm-design-row');actions.append(dialogAction(p,'بازکردن نسخه تکمیل‌شده',()=>start(false),true));if(t&&(t.kind!=='pdf'||t.ext==='pdf'))actions.append(dialogAction(p,'بازکردن کپی قالب اصلی',()=>start(true),!!t.nativeOnly));if(t?.nativeOnly){p.append(make('p','برای این قالب، کپی اصلی را باز کنید؛ در Office از File > Open یا Save As استفاده کنید. ماکروهای نامطمئن را فعال نکنید.'));actions.firstChild.disabled=true}actions.append(dialogAction(p,'انصراف',()=>p.close()));p.append(actions,status);p.showModal();
 }
 async function manageDrafts(){
  const p=simpleDialog('پیش‌نویس‌های برنامه اصلی'),status=make('p',''),list=make('div');status.setAttribute('role','status');p.append(make('p','بعد از ذخیره و بستن فایل در برنامه اصلی، ثبت نهایی را بزنید. نام فایل طبق تنظیمات نام‌گذاری دفتر مرکزی پیشنهاد می‌شود؛ محتوای ویرایش‌شده دوباره تولید نمی‌شود.'),list,status,dialogAction(p,'بازگشت',()=>p.close()));
  const refresh=async()=>{const ds=await window.api.draftList();list.replaceChildren();if(!ds.length)list.append(make('p','پیش‌نویس خارجی وجود ندارد.'));for(const d of ds){const row=make('div',undefined,'dm-design-row');row.append(make('strong',(d.subject||d.templateName||'پیش‌نویس')+' | '+(d.ext||d.format).toUpperCase()));
   row.append(dialogAction(p,'ادامه ویرایش',async()=>{const r=await window.api.draftOpen({id:d.id});if(!r?.ok)throw Error(r?.error||'بازکردن ناموفق بود.');if(d.nativeOnly)status.textContent='مسیر کپی کاری: '+r.path}));
   row.append(dialogAction(p,'بازبینی و ثبت نهایی',async()=>{
    const review=simpleDialog('بازبینی نسخه ذخیره‌شده'),message=make('p','در حال خواندن فایل ذخیره‌شده…'),nav=make('div',undefined,'dm-design-row'),image=make('img'),fields=make('div',undefined,'dm-custom-fields');message.setAttribute('role','status');image.style.cssText='display:block;max-width:100%;height:auto;margin:auto;background:white';image.hidden=true;
    review.append(make('p','ابتدا فایل را در برنامه اصلی ذخیره و ببندید. مشخصات زیر فقط در نام‌گذاری و آرشیو اثر دارند، نه محتوای فایل.'),message,fields,nav,image);let data=null,index=0,reviewed=false,inputs={};
    const show=async n=>{if(!data||n<0||n>=data.pages)return;const r=await window.api.previewPage({id:data.id,page:n});if(!r?.ok)throw Error(r?.error||'نمایش صفحه ناموفق');index=n;message.textContent='صفحه '+(index+1)+' از '+data.pages;image.src=r.dataUrl;image.hidden=false;reviewed=true;commit.disabled=false};
    const back=dialogAction(review,'قبلی',()=>show(index-1)),forward=dialogAction(review,'بعدی',()=>show(index+1));
    const commit=dialogAction(review,'ثبت نسخه بازبینی‌شده',async()=>{if(!reviewed&&!confirm('پیش‌نمایش داخل برنامه در دسترس نیست. آیا نسخه ذخیره‌شده را در برنامه اصلی بازبینی کرده‌اید؟'))return;const metadata=Object.fromEntries(Object.entries(inputs).map(([k,n])=>[k,n.value]));let r=await window.api.draftFinish({id:d.id,reviewHash:data?.reviewHash,metadata});if(r?.unchanged){if(!confirm('فایل نسبت به نسخه اولیه تغییر نکرده است. همین نسخه ثبت شود؟'))return;r=await window.api.draftFinish({id:d.id,reviewHash:data?.reviewHash,metadata,allowUnchanged:true})}if(r?.canceled)return;if(!r?.ok)throw Error(r?.error||'ثبت ناموفق بود.');renderArchiveList(r.list||[]);status.textContent='فایل ویرایش‌شده ثبت شد: '+r.path;review.close();await refresh()},true);
    const retry=dialogAction(review,'تلاش دوباره پیش‌نمایش',()=>reviewFile());commit.disabled=true;nav.append(back,forward,retry,commit,dialogAction(review,'بازگشت',()=>review.close()));review.showModal();
    for(const [k,label] of Object.entries({subject:'موضوع',number:'شماره',date:'تاریخ',project:'پروژه',recipient:'گیرنده'})){const l=make('label',undefined,'fl'),n=make('input');n.maxLength=1000;n.value=d.metadata?.[k]||'';inputs[k]=n;l.append(make('span',label),n);fields.append(l)}
    async function reviewFile(){reviewed=false;commit.disabled=true;image.hidden=true;back.disabled=forward.disabled=true;data=null;message.textContent='در حال خواندن فایل ذخیره‌شده…';try{data=await window.api.draftPreview({id:d.id});if(!data?.ok)throw Error(data?.error||'پیش‌نمایش ناموفق');await show(0);back.disabled=forward.disabled=false}catch(e){message.textContent=e.message+' — پس از خروج کامل Office، دوباره تلاش کنید؛ یا پس از بازبینی دستی، ثبت کنید.';commit.disabled=!data?.reviewHash;}}retry.disabled=true;try{await reviewFile()}finally{retry.disabled=false}
   },true));
   row.append(dialogAction(p,'حذف پیش‌نویس',async()=>{if(!confirm('کپی کاری حذف شود؟ ابتدا برنامه اصلی را ببندید.'))return;const r=await window.api.draftDiscard({id:d.id});if(!r?.ok)throw Error(r?.error||'حذف ناموفق بود.');await refresh()}));list.append(row)}};
  p.showModal();try{await refresh()}catch(e){status.textContent=e.message}
 }
 async function openTemplateEditor(t){
  if(t.nativeOnly){const p=simpleDialog('فرمت اصلی | '+t.name);p.append(make('p','این فایل با پسوند '+t.ext.toUpperCase()+' و بدون تغییر در کتابخانه ذخیره شده است. برای ویرایش از گزینه استفاده و ادامه در برنامه اصلی بهره ببرید. برای تنظیم محل فیلدها و پیش‌نمایش داخلی، در Office یک نسخه DOCX یا XLSX بدون ماکرو ذخیره و وارد کنید.'),dialogAction(p,'بازگشت',()=>p.close()));p.showModal();return}
  let result;try{result=await window.api.tplInspect({id:t.id});if(!result?.ok)throw Error(result?.error||'قالب قابل خواندن نیست.')}catch(e){toast('پیش‌نمایش قالب ناموفق بود',e.message,'err');return}
  t=result.template;const source=result.source,config=JSON.parse(JSON.stringify(t.design||{preserveFont:true,mappings:[]}));config.mappings??=[];config.customFields??=[];
  const p=make('dialog',undefined,'dm-template-editor'),title=make('h2','تنظیم قالب | '+t.name),layout=make('div',undefined,'dm-design-layout'),controls=make('div'),view=make('div',undefined,'dm-design-source'),status=make('p',''),actions=make('div',undefined,'dm-design-row');
  const action=(label,fn,primary=false)=>{const b=make('button',label,primary?'primary':'');b.type='button';b.onclick=async()=>{try{await fn()}catch(e){status.textContent=e.message}};return b};
  const row=(label,input)=>{const r=make('label',undefined,'dm-design-row');r.append(make('span',label),input);controls.append(r);return input};
  p.append(title,layout,status,actions);layout.append(controls,view);document.body.append(p);p.addEventListener('close',()=>p.remove(),{once:true});
  const font=make('input');font.type='checkbox';font.checked=config.preserveFont!==false;
  if(t.kind!=='pdf')row('حفظ فونت اصلی قالب',font);
  let render=()=>{},field,loc,choose;
  if(t.kind!=='pdf'){const anchorNote=make('p',t.kind==='docx'?'کنترل‌های متنی Word با Tag مانند DM_Body، DM_Subject یا DM_Number خودکار تکمیل می‌شوند.':'محدوده‌های نام‌دار تک‌سلولی Excel مانند DM_Body، DM_Subject یا DM_Number خودکار تکمیل می‌شوند.');controls.append(anchorNote);for(const a of source.anchors||[])controls.append(make('p',a.name+' ← '+a.field+(a.supported?'':' — '+(a.reason||'پشتیبانی نمی‌شود')),'dm-template-detail'+(a.supported?'':' warn')))}
  const baseFields=result.fields.filter(f=>!config.customFields.includes(f)),fieldMenus=[];
  const refill=()=>{for(const sel of fieldMenus){const before=sel.value;sel.replaceChildren();for(const name of [...baseFields,...config.customFields]){const o=make('option',name);o.value=name;sel.append(o)}if([...sel.options].some(o=>o.value===before))sel.value=before}};
  const fieldSelect=()=>{const sel=make('select');fieldMenus.push(sel);refill();return sel};
  const newField=make('input');newField.placeholder='نام فیلد اختصاصی';newField.maxLength=60;row('فیلد اختصاصی',newField);controls.append(action('افزودن فیلد',()=>{const name=newField.value.trim();if(!name||/[{}\n\r]/.test(name)||baseFields.includes(name)||config.customFields.includes(name)||config.customFields.length>=20||['__proto__','constructor','prototype'].includes(name))throw Error('نام فیلد نامعتبر یا تکراری است.');config.customFields.push(name);newField.value='';refill();customList()}));const customBox=make('div');controls.append(customBox);function customList(){customBox.replaceChildren();for(const name of config.customFields){const r=make('div',undefined,'dm-design-row');r.append(make('span',name),action('حذف فیلد',()=>{if(!confirm('فیلد و محل‌های تعریف‌شده آن حذف شوند؟'))return;config.customFields=config.customFields.filter(x=>x!==name);config.mappings=config.mappings.filter(x=>x.field!==name);if(config.regions)config.regions=config.regions.filter(x=>x.field!==name);refill();customList();render()}));customBox.append(r)}}customList();
  if(t.kind==='pdf'){
   config.margins??={top:t.padTop||1,right:.72,bottom:.78,left:.72};
   const page=make('div',undefined,'dm-design-page'),img=make('img'),overlays=make('div');img.src=source.dataUrl;page.append(img,overlays);view.append(page);
   if(t.ext==='pdf'&&source.pages?.length){
    const pageSel=make('select');source.pages.forEach((_,i)=>{const o=make('option','صفحه '+(i+1));o.value=String(i);pageSel.append(o)});row('صفحه',pageSel);
    const f=fieldSelect();f.value='متن';row('فیلد',f);
    const numbers={};for(const [key,label,val] of [['x','از چپ (%)',10],['y','از بالا (%)',18],['w','عرض (%)',80],['h','ارتفاع (%)',60],['fontSize','اندازه فونت (pt)',12]]){const n=make('input');n.type='number';n.min=key==='fontSize'?'6':'0';n.max=key==='fontSize'?'48':'100';n.step='0.5';n.value=String(val);numbers[key]=n;row(label,n)}
    controls.append(make('p','موقعیت هر فیلد را به درصد صفحه اصلی تعیین کنید. با افزودن ناحیه، فقط همان فیلد درج می‌شود؛ بدون ناحیه سفارشی، متن در حاشیه‌های فعلی صفحه اول قرار می‌گیرد.'));
    const list=make('div',undefined,'dm-pdf-region-list');controls.append(list);let serial=0;
    page.classList.add('dm-region-pick');const pick=make('div',undefined,'dm-pdf-selection');pick.hidden=true;page.append(pick);controls.append(make('p','برای انتخاب سریع، روی تصویر صفحه کلیک کرده و محدوده را بکشید؛ سپس «افزودن ناحیه» را بزنید.'));
    let start=null;const point=e=>{const b=page.getBoundingClientRect();return [Math.min(1,Math.max(0,(e.clientX-b.left)/b.width)),Math.min(1,Math.max(0,(e.clientY-b.top)/b.height))]};
    const move=e=>{if(!start)return;const [x,y]=point(e),r={x:Math.min(x,start[0]),y:Math.min(y,start[1]),w:Math.abs(x-start[0]),h:Math.abs(y-start[1])};for(const k of ['x','y','w','h'])numbers[k].value=String(Math.round(r[k]*10000)/100);pick.hidden=false;Object.assign(pick.style,{left:(r.x*100)+'%',top:(r.y*100)+'%',width:(r.w*100)+'%',height:(r.h*100)+'%'})};
    page.onpointerdown=e=>{if(e.button!==0)return;start=point(e);page.setPointerCapture(e.pointerId);move(e)};page.onpointermove=move;page.onpointerup=e=>{move(e);start=null};page.onpointercancel=()=>{start=null;pick.hidden=true};
    render=()=>{overlays.replaceChildren();list.replaceChildren();const pi=Number(pageSel.value);for(const r of config.regions||[]){if(r.page===pi){const mark=make('div',r.field,'dm-design-region');mark.style.left=(100*r.x)+'%';mark.style.top=(100*r.y)+'%';mark.style.width=(100*r.w)+'%';mark.style.height=(100*r.h)+'%';overlays.append(mark)}const line=make('div',undefined,'dm-design-row');line.append(make('span',r.field+' — صفحه '+(r.page+1)),action('حذف',()=>{config.regions=config.regions.filter(x=>x!==r);render()}));list.append(line)}};
    controls.append(action('افزودن ناحیه',()=>{const r={field:f.value,page:Number(pageSel.value),fontSize:Number(numbers.fontSize.value)};for(const k of ['x','y','w','h'])r[k]=Number(numbers[k].value)/100;if(Object.values(r).some(x=>typeof x==='number'&&!Number.isFinite(x))||r.x<0||r.y<0||r.w<.02||r.h<.01||r.x+r.w>1||r.y+r.h>1)throw Error('ناحیه باید داخل صفحه باشد.');config.regions=[...(config.regions||[]),r];pick.hidden=true;render()},true));
    pageSel.onchange=async()=>{pick.hidden=true;const seq=++serial,pi=Number(pageSel.value);try{const r=await window.api.tplPage({id:t.id,page:pi});if(seq!==serial)return;if(!r?.ok)throw Error(r?.error||'نمایش صفحه ناموفق');img.src=r.dataUrl;render()}catch(e){status.textContent=e.message}};render();
   }else{
    const region=make('div','ناحیه متن','dm-design-region');overlays.append(region);controls.append(make('p','سربرگ تصویری؛ حاشیه‌ها برحسب اینچ هستند.'));
    render=()=>{const m=config.margins;for(const [k,total] of Object.entries({top:11.6929,bottom:11.6929,left:8.2677,right:8.2677}))region.style[k]=(100*m[k]/total)+'%'};
    for(const [key,label] of Object.entries({top:'بالا',right:'راست',bottom:'پایین',left:'چپ'})){const n=make('input');n.type='number';n.min='.1';n.max='5';n.step='.05';n.value=String(config.margins[key]);n.oninput=()=>{config.margins[key]=Number(n.value);render()};row(label,n)}
   }
  }else{
   controls.append(make('p',t.kind==='docx'?'پیش‌نمایش محتوای واقعی بندهای Word (نه صفحه‌بندی کامل Word). با انتخاب بند، محتوای همان بند با فیلد جایگزین می‌شود.':'پیش‌نمایش سلول‌های واقعی Excel؛ سلول آغازین ادغام را انتخاب کنید. سلول فرمول‌دار قابل جایگزینی نیست.'));
   field=fieldSelect();row('فیلد نامه',field);
   loc=make('p','محل موردنظر را انتخاب کنید.');controls.append(loc);let selected=null;
   const mappings=make('div');controls.append(mappings);
   const updateMappings=()=>{mappings.replaceChildren();for(const m of config.mappings){const r=make('div',undefined,'dm-design-row');r.append(make('span',m.field+' ← '+(t.kind==='docx'?'بند '+(m.paragraph+1):source.sheets.find(s=>s.part===m.part)?.name+'!'+m.cell)),action('حذف',()=>{config.mappings=config.mappings.filter(x=>x!==m);updateMappings()}));mappings.append(r)}};
   const assign=()=>{if(!selected)throw Error('ابتدا محل را انتخاب کنید.');const f=field.value,next=config.mappings.filter(m=>m.field!==f);if(next.some(m=>t.kind==='docx'?m.paragraph===selected.paragraph:m.part===selected.part&&m.cell===selected.cell))throw Error('این محل قبلاً به فیلد دیگری اختصاص یافته است.');config.mappings=[...next,{field:f,...selected}];updateMappings()};
   controls.append(action('اختصاص فیلد به محل انتخاب‌شده',assign,true));
   if(t.kind==='docx'){for(const a of source.paragraphs){const b=action((a.index+1)+' | '+(a.text||'بند خالی'),()=>{selected={paragraph:a.index};loc.textContent='بند '+(a.index+1)+' انتخاب شد.'});b.disabled=!a.selectable;view.append(b)}if(source.truncated)view.append(make('p','نمایش و نگاشت به ۶۰۰ بند نخست محدود است.'))}
   else{const sheet=make('select');for(const a of source.sheets){const o=make('option',a.name);o.value=a.part;sheet.append(o)}row('شیت قالب',sheet);const address=make('input');address.placeholder='A1';row('نشانی سلول',address);
    const selectCell=()=>{const cell=address.value.trim().toUpperCase();if(!/^[A-Z]{1,3}[1-9]\d{0,6}$/.test(cell))throw Error('نشانی معتبر مانند B3 وارد کنید.');selected={part:sheet.value,cell};loc.textContent=sheet.selectedOptions[0]?.textContent+'!'+cell};
    controls.append(action('انتخاب نشانی',selectCell));
    const col=n=>{let s='';for(;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s};
    render=()=>{view.replaceChildren();selected=null;loc.textContent='محل موردنظر را انتخاب کنید.';const sh=source.sheets.find(x=>x.part===sheet.value);if(!sh)return;const cells=new Map(sh.cells.map(c=>[c.address,c]));const table=make('table'),head=make('tr');head.append(make('th',''));for(let c=1;c<=12;c++)head.append(make('th',col(c)));table.append(head);
     for(let r=1;r<=30;r++){const tr=make('tr');tr.append(make('th',String(r)));for(let c=1;c<=12;c++){const key=col(c)+r,td=make('td'),a=cells.get(key),b=action(a?.text||'—',()=>{address.value=key;selectCell()});b.title=key;b.disabled=!!a?.formula;td.append(b);tr.append(td)}table.append(tr)}view.append(make('p','۳۰ سطر و ۱۲ ستون اول؛ برای سایر سلول‌ها نشانی را وارد کنید.'),table);
     if(sh.merges.length)view.append(make('p','ادغام‌ها: '+sh.merges.slice(0,30).join('، ')))};
    sheet.onchange=render;
   }updateMappings();
  }
  const save=async()=>{config.preserveFont=font.checked;const r=await window.api.tplSetDesign({id:t.id,design:config});if(!r?.ok)throw Error(r?.error||'ذخیره تنظیمات ناموفق بود.');tplState.list=r.list;renderTemplates();refreshTemplateSelect();status.textContent='تنظیمات ذخیره شد.'};
  actions.append(action('نمایش فایل اصلی',async()=>{const k=categoryOf(t)==='shared'?editorCategory():categoryOf(t),r=await window.api.previewDocument({doc:{kind:k,subKind:k==='letter'?'internal':null,fields:{},blocks:[]},format:t.kind,templateId:t.id,sourceOnly:true});if(!r?.ok)throw Error(r?.error||'پیش‌نمایش ناموفق');const pane=simpleDialog('اصل قالب | '+t.name),img=make('img'),label=make('p',''),nav=make('div',undefined,'dm-design-row');img.style.cssText='max-width:100%;height:auto;display:block;margin:auto;background:#fff';let index=0;const show=async n=>{if(n<0||n>=r.pages)return;const data=await window.api.previewPage({id:r.id,page:n});if(!data?.ok)throw Error(data?.error||'صفحه قابل خواندن نیست.');index=n;label.textContent=(n+1)+' / '+r.pages;img.src=data.dataUrl};nav.append(dialogAction(pane,'قبلی',()=>show(index-1)),dialogAction(pane,'بعدی',()=>show(index+1)),dialogAction(pane,'بازگشت',()=>pane.close()));pane.append(nav,label,img);pane.showModal();try{await show(0)}catch(e){label.textContent=e.message}}),action('ذخیره تنظیمات',save,true),action('خروجی آزمایشی',async()=>{await save();const r=await window.api.tplTrial({id:t.id});if(r?.ok)status.textContent='فایل آزمایشی ذخیره شد: '+r.path;else if(!r?.canceled)throw Error(r?.error||'خروجی آزمایشی ناموفق بود.')}),action('بازگشت',()=>p.close()));
  render();p.showModal();
 }

 const originalSelect=refreshTemplateSelect;
 refreshTemplateSelect=function(){if(!validEditor(state.view))return;originalSelect();if(state.format==='pdf'&&!capabilities.nativePdf){const sel=get('selTemplate');for(const op of [...sel.options])if(baseTplOfKind('pdf').some(t=>t.id===op.value&&t.ext==='pdf'))op.remove();if(!sel.value&&state.tplByFormat?.pdf){state.tplByFormat.pdf='';tplPrefsSave()}}void showActiveTemplate()};
 const rawLoad=loadTemplates;
 loadTemplates=async function(){try{const result=await window.api.tplList();if(result?.capabilities)capabilities=result.capabilities;if(capabilities.extensions){TPL_ACCEPT.docx=capabilities.extensions.docx;TPL_ACCEPT.xlsx=capabilities.extensions.xlsx}TPL_ACCEPT.pdf=capabilities.nativePdf?['pdf','png','jpg','jpeg']:['png','jpg','jpeg'];tplState.list=result.list||[];tplState.limit=result.limit||100;updateTplCount();renderTemplates();refreshTemplateSelect()}catch(e){await rawLoad();toast('بارگذاری قالب‌ها ناموفق بود',e.message,'err')}};
 const oldPick=pickTemplates;
 // Native chooser errors used to disappear silently when the backend rejected the request.
 picker.removeEventListener('click',oldPick);picker.addEventListener('click',async()=>{if(picker.disabled)return;picker.disabled=true;try{const result=await window.api.tplPick({kind:tplState.kind,category:libraryCategory});if(result?.ok){if(result.added?.length)tplState.kind=result.added[0].kind;handleTplAdd(result)}else if(!result?.canceled)toast('افزودن قالب انجام نشد',result?.error||'خطای نامشخص','err')}catch(e){toast('افزودن قالب انجام نشد',e.message,'err')}finally{picker.disabled=false}});
 let dropping=false;
 document.addEventListener('dragover',e=>{if([...e.dataTransfer?.types||[]].includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy'}},true);
 document.addEventListener('drop',async e=>{const files=[...e.dataTransfer?.files||[]];if(!files.length)return;e.preventDefault();e.stopImmediatePropagation();drop.classList.remove('over');if(dropping)return;dropping=true;picker.disabled=true;
  try{if(files.length>10||files.some(f=>f.size>16*1024*1024||!f.size)||files.reduce((a,f)=>a+f.size,0)>32*1024*1024)throw Error('حداکثر ۱۰ فایل، هر فایل ۱۶ مگابایت و مجموع ۳۲ مگابایت.');
   const kind=null; // infer Word/Excel/PDF from validated file extension, independent of selected tab
   if(state.view!=='templates')openLibrary(editorCategory());
   const entries=await Promise.all(files.map(async f=>({name:f.name,bytes:new Uint8Array(await f.arrayBuffer())})));
   const result=await window.api.tplAddBytes({kind,category:libraryCategory,files:entries});if(!result?.ok)throw Error(result?.error||'ورود ناموفق بود');if(!kind&&result.added?.length)tplState.kind=result.added[0].kind;handleTplAdd(result);
  }catch(error){toast('افزودن قالب انجام نشد',error.message,'err')}finally{picker.disabled=false;dropping=false}
 },true);
 // Only one writing editor and one preview of the actual print-ready document.
 const originalBuild=buildDoc;
 buildDoc=function(){const doc=originalBuild();if(state.format==='pdf'&&state.tplByFormat?.pdf)doc.previewTemplateId=state.tplByFormat.pdf;return doc};
 const previewNote=get('previewShell')?.querySelector('.preview-note'),stage=get('previewStage');
 const framePage=get('previewPage');framePage.hidden=true;framePage.style.display='none';
 const real=make('div',undefined,'dm-real-preview'),bar=make('div',undefined,'dm-real-preview-controls'),scroller=make('div',undefined,'dm-real-preview-scroll'),pageImg=make('img');pageImg.alt='صفحه واقعی سند';pageImg.hidden=true;scroller.append(pageImg);real.append(bar,scroller);stage.append(real);
 const command=(label,fn)=>{const b=make('button',label);b.type='button';b.onclick=fn;bar.append(b);return b};
 let previewSerial=0,previewTimer,prepared=null,pageIndex=0,zoom=1,pageSerial=0,sourceMode=false;
 const prev=command('صفحه قبل',()=>void displayPage(pageIndex-1)),counter=make('span','—');bar.append(counter);
 const next=command('صفحه بعد',()=>void displayPage(pageIndex+1)),smaller=command('−',()=>{zoom=Math.max(.4,zoom-.15);scalePage()}),larger=command('+',()=>{zoom=Math.min(3,zoom+.15);scalePage()}),fit=command('اندازه صفحه',()=>{zoom=1;scalePage()});
 const reload=command('به‌روزرسانی پیش‌نمایش',()=>refreshComposition(false)),original=command('نمایش اصل قالب',()=>refreshComposition(true));
 const savePdf=command('ذخیره PDF پیش‌نمایش',async()=>{if(!prepared||prepared.sourceOnly)return;try{const r=await window.api.savePreviewPdf({id:prepared.id});if(r?.ok)toast('PDF پیش‌نمایش ذخیره شد',r.path,'ok');else if(!r?.canceled)throw Error(r?.error||'ذخیره ناموفق')}catch(e){toast('ذخیره ناموفق',e.message,'err')}});
 const printPdf=command('بازکردن برای چاپ',async()=>{if(!prepared)return;try{const r=await window.api.openPreviewPdf({id:prepared.id});if(!r?.ok)throw Error(r?.error||'بازکردن ناموفق')}catch(e){toast('بازکردن PDF ناموفق بود',e.message,'err')}});
 const full=command('نمای بزرگ',()=>{const p=simpleDialog('پیش‌نمایش سند');const img=make('img');img.src=pageImg.src;img.style.cssText='display:block;margin:auto;max-width:100%;height:auto;background:#fff';p.append(img,dialogAction(p,'بازگشت',()=>p.close()));p.showModal()});
 function scalePage(){const max=Math.max(120,scroller.clientWidth-24);if(pageImg.naturalWidth)pageImg.style.width=Math.round(Math.min(max,pageImg.naturalWidth)*zoom)+'px'}
 window.addEventListener('resize',scalePage);pageImg.onload=scalePage;
 function controls(){prev.disabled=!prepared||pageIndex<=0;next.disabled=!prepared||pageIndex>=prepared.pages-1;counter.textContent=prepared?(pageIndex+1)+' / '+prepared.pages:'—';savePdf.disabled=!prepared||prepared.sourceOnly;printPdf.disabled=!prepared||pageImg.hidden;full.disabled=!prepared||pageImg.hidden;original.disabled=!currentTemplate()||currentTemplate().nativeOnly||state.format==='pdf'&&currentTemplate().ext!=='pdf';smaller.disabled=larger.disabled=fit.disabled=!prepared}
 function clearPreview(message){prepared=null;pageSerial++;pageImg.hidden=true;pageImg.removeAttribute('src');previewNote.textContent=message;previewNote.classList.remove('dm-preview-error');controls()}
 async function displayPage(index){if(!prepared||index<0||index>=prepared.pages)return;const seq=++pageSerial,id=prepared.id;pageImg.hidden=true;pageIndex=index;controls();try{const r=await window.api.previewPage({id,page:index});if(seq!==pageSerial||prepared?.id!==id)return;if(!r?.ok)throw Error(r?.error||'نمایش صفحه ناموفق بود');pageImg.src=r.dataUrl;pageImg.hidden=false;controls()}catch(e){if(seq===pageSerial){previewNote.textContent=e.message;previewNote.classList.add('dm-preview-error')}}}
 function refreshComposition(sourceOnly=false){
  if(state.mode!=='preview'||get('viewEditor').hidden)return;
  const serial=++previewSerial,format=state.format,template=state.tplByFormat?.[format]||'',doc=buildDoc();sourceMode=sourceOnly===true;
  clearTimeout(previewTimer);clearPreview('در حال ساخت پیش‌نمایش واقعی سند…');reload.disabled=true;
  previewTimer=setTimeout(async()=>{try{
   let r;try{r=await window.api.previewDocument({doc,format,templateId:template||null,sourceOnly:sourceMode})}
   catch(e){if(!sourceMode&&template&&/محل.*(?:فیلد|متن)/.test(e.message)){r=await window.api.previewDocument({doc,format,templateId:template,sourceOnly:true})}else throw e}
   if(serial!==previewSerial||state.mode!=='preview'||state.format!==format||(state.tplByFormat?.[format]||'')!==template)return;
   if(!r?.ok)throw Error(r?.error||'پیش‌نمایش قابل تولید نیست.');prepared=r;pageIndex=0;zoom=1;previewNote.textContent=r.sourceOnly?'اصل قالب؛ متن جدید هنوز درج نشده است. محل متن را در کتابخانه تعیین کنید یا در برنامه اصلی ادامه دهید.':'پیش‌نمایش چاپ همان نسخه خروجی؛ '+(format==='pdf'?'PDF واقعی':'موتور '+nativeName());controls();await displayPage(0);
  }catch(e){if(serial===previewSerial){clearPreview(e.message);previewNote.classList.add('dm-preview-error')}}finally{if(serial===previewSerial)reload.disabled=false}},120);
 }
 function markDirty(){if(state.mode==='preview'){previewSerial++;clearTimeout(previewTimer);clearPreview('اطلاعات تغییر کرده‌اند؛ برای نمایش نسخه جدید، پیش‌نمایش را به‌روز کنید.');reload.disabled=false}}
 setMode=function(mode){state.mode=mode;const isPreview=mode==='preview';get('paper').hidden=isPreview;get('previewShell').hidden=!isPreview;for(const b of get('modeSeg').querySelectorAll('button'))b.classList.toggle('on',b.dataset.mode===mode);get('toolbar').style.opacity=isPreview?'.55':'1';get('toolbar').style.pointerEvents=isPreview?'none':'auto';if(isPreview)refreshComposition(false);else{previewSerial++;clearTimeout(previewTimer);clearPreview('');reload.disabled=false}};
 document.addEventListener('input',e=>{if(e.target.closest('#fieldsCard')||e.target===editor)markDirty()});
 get('formatSeg').addEventListener('click',()=>{tplPrefsSave();showActiveTemplate();if(state.mode==='preview')refreshComposition(false)});
 get('selTemplate').addEventListener('change',()=>{showActiveTemplate();if(currentTemplate()||state.mode==='preview')setMode('preview')});
 controls();
 // Optional local writing aids; no network and no automatic change to existing letters.
 const toolsKey='dm-correspondence-writing-aids-v1';
 const writingData=()=>{try{const x=JSON.parse(localStorage.getItem(toolsKey)||'{}');return {recipients:Array.isArray(x.recipients)?x.recipients.slice(0,100):[],profiles:Array.isArray(x.profiles)?x.profiles.slice(0,50):[],phrases:Array.isArray(x.phrases)?x.phrases.slice(0,100):[]}}catch{return {recipients:[],profiles:[],phrases:[]}}};
 const storeWriting=x=>localStorage.setItem(toolsKey,JSON.stringify(x));
 const aids=make('button','ابزارهای نگارش','btn ghost');aids.type='button';get('fieldsCard').querySelector('.fields-head')?.append(aids);
 aids.onclick=()=>{if(!validEditor(state.view))return;const p=simpleDialog('ابزارهای نگارش'),wrap=make('div',undefined,'dm-writing-tools'),status=make('p','');status.setAttribute('role','status');p.append(wrap,status);const data=writingData();
  const apply=()=>{renderFields();showActiveTemplate();updateDockMeta();persistCurrent();markDirty()};
  const group=title=>{const section=make('section');section.append(make('h3',title));wrap.append(section);return section};
  const options=(select,list,label)=>{select.replaceChildren();for(const [i,item] of list.entries()){const o=make('option',label(item));o.value=String(i);select.append(o)}};
  const r=group('گیرندگان پرتکرار'),recipient=make('input'),rs=make('select');recipient.placeholder='نام گیرنده';recipient.maxLength=500;recipient.value=state.fields.recipient||'';const redrawR=()=>options(rs,data.recipients,x=>x);redrawR();
  r.append(recipient,dialogAction(p,'ذخیره گیرنده',()=>{const v=recipient.value.trim();if(!v)throw Error('گیرنده را وارد کنید.');if(!data.recipients.includes(v))data.recipients.unshift(v);data.recipients=data.recipients.slice(0,100);storeWriting(data);redrawR()}),rs,dialogAction(p,'استفاده',()=>{if(rs.value==='')return;state.fields.recipient=data.recipients[+rs.value];apply();p.close()}),dialogAction(p,'حذف',()=>{if(rs.value==='')return;data.recipients.splice(+rs.value,1);storeWriting(data);redrawR()}));
  const project=group('اطلاعات ثابت پروژه'),pn=make('input'),ps=make('select'),keys=['project','org','orgSub','sender','senderTitle'];pn.placeholder='نام پروفایل پروژه';pn.value=state.fields.project||'';pn.maxLength=100;const redrawP=()=>options(ps,data.profiles,x=>x.name);redrawP();
  project.append(pn,dialogAction(p,'ذخیره مشخصات فعلی',()=>{const name=pn.value.trim();if(!name)throw Error('نام پروفایل را وارد کنید.');const fields={};for(const k of keys)fields[k]=String(state.fields[k]||'').slice(0,1000);data.profiles=[{name,fields},...data.profiles.filter(x=>x.name!==name)].slice(0,50);storeWriting(data);redrawP()}),ps,dialogAction(p,'بارگذاری مشخصات',()=>{const x=data.profiles[+ps.value];if(!x||ps.value==='')return;if(!confirm('مشخصات ثابت فعلی با پروفایل انتخابی جایگزین شود؟'))return;for(const k of keys)state.fields[k]=x.fields[k]||'';apply();p.close()}),dialogAction(p,'حذف',()=>{if(ps.value==='')return;data.profiles.splice(+ps.value,1);storeWriting(data);redrawP()}));
  const phrase=group('عبارت‌های اداری آماده'),pt=make('textarea'),ph=make('select');pt.placeholder='عبارت مورد استفاده مجدد را بنویسید';pt.maxLength=3000;const redrawH=()=>options(ph,data.phrases,x=>x.slice(0,65));redrawH();
  phrase.append(pt,dialogAction(p,'ذخیره عبارت',()=>{const v=pt.value.trim();if(!v)throw Error('متن عبارت خالی است.');if(!data.phrases.includes(v))data.phrases.unshift(v);data.phrases=data.phrases.slice(0,100);storeWriting(data);redrawH()}),ph,dialogAction(p,'درج در متن',()=>{const v=data.phrases[+ph.value];if(!v||ph.value==='')return;p.close();setMode('edit');editor.focus();const node=make('p',v);editor.append(node);persistCurrent();updateDockMeta()}),dialogAction(p,'حذف',()=>{if(ph.value==='')return;data.phrases.splice(+ph.value,1);storeWriting(data);redrawH()}));
  const seq=group('پیشنهاد شماره مکاتبه'),prefix=make('input');prefix.placeholder='پیشوند دلخواه، مثال PRJ-TQ-';prefix.maxLength=60;
  seq.append(prefix,dialogAction(p,'پیشنهاد شماره بعدی',async()=>{const pre=prefix.value.trim();if(!pre)throw Error('ابتدا پیشوند شماره‌گذاری را وارد کنید.');const normalize=s=>String(s||'').replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))),items=await window.api.archiveList();let max=0;for(const x of items){const n=normalize(x.number);if(x.kind===state.view&&String(x.doc?.fields?.project||'')===String(state.fields.project||'')&&n.startsWith(normalize(pre))&&/^\d+$/.test(n.slice(normalize(pre).length))){const q=Number(n.slice(normalize(pre).length));if(Number.isSafeInteger(q))max=Math.max(max,q)}}const number=pre+String(max+1).padStart(3,'0');if(confirm('شماره پیشنهادی: '+number+' — این شماره رزرو سازمانی نیست. ثبت شود؟')){state.fields.number=number;apply();p.close()}}));
  p.append(dialogAction(p,'بازگشت',()=>p.close()));p.showModal();
 };
 // Explicit default applies when a new document is started, while draft-specific selections are retained.
 get('btnNew').addEventListener('click',async e=>{if(!validEditor(state.view))return;e.preventDefault();e.stopImmediatePropagation();
  if(editor.innerText.trim()&&!(await confirmDialog({title:'سند جدید',text:'محتوای فعلی این بخش پاک شود و سند تازه‌ای شروع شود؟',actions:[{label:'انصراف',value:false,kind:'ghost'},{label:'شروع سند جدید',value:true,kind:'primary'}]})))return;
  delete store[keyOf()];state.fields=defaultsFor(state.view,state.sub);state.attendees=[];editor.innerHTML='';const pref=defaults[state.view];if(pref){state.tplByFormat={docx:'',xlsx:'',pdf:'',...pref.templates};state.format=pref.format;for(const b of get('formatSeg').querySelectorAll('button'))b.classList.toggle('on',b.dataset.fmt===state.format);tplPrefsSave()}renderFields();refreshTemplateSelect();setMode('edit');updateDockMeta();saveLocal();toast('سند جدید آماده است','','info');
 },true);
 const baseDock=updateDockMeta;let nameTimer,nameSerial=0;
 updateDockMeta=function(){baseDock();if(get('viewEditor').hidden)return;const serial=++nameSerial,format=state.format;clearTimeout(nameTimer);nameTimer=setTimeout(async()=>{try{const result=await window.api.previewName({doc:buildDoc()});if(serial===nameSerial&&result?.ok&&state.format===format){dockMeta.textContent='فایل: '+result.name+'.'+format;dockMeta.title=result.name+'.'+format}}catch{}},200)};
 const baseReopen=reopenFromArchive;
 reopenFromArchive=async function(it){if(it?.externalEdited){const yes=await confirmDialog({title:'سند ویرایش‌شده در برنامه اصلی',text:'محتوای نهایی داخل فایل ثبت‌شده است، نه پیش‌نویس متنی. فایل اصلی باز شود؟',actions:[{label:'انصراف',value:false,kind:'ghost'},{label:'بازکردن فایل',value:true,kind:'primary'}]});if(yes){const r=await window.api.archiveOpen({id:it.id});if(!r?.ok)toast('بازکردن ناموفق بود',r?.error||'','err')}return}if(!it?.doc){baseReopen(it);return}const key=it.doc.kind==='letter'?'letter:'+it.doc.subKind:it.doc.kind;const current=store[key];if(current?.html&&current.html!==it.doc.html){const yes=await confirmDialog({title:'بازکردن سند بایگانی',text:'پیش‌نویس فعلی این نوع سند جایگزین می‌شود. ادامه می‌دهید؟',actions:[{label:'انصراف',value:false,kind:'ghost'},{label:'بازکردن',value:true,kind:'primary'}]});if(!yes)return}baseReopen(it);if(['docx','xlsx','pdf'].includes(it.format)){state.format=it.format;for(const b of get('formatSeg').querySelectorAll('button'))b.classList.toggle('on',b.dataset.fmt===state.format);if(it.templateId&&tplState.list.some(t=>t.id===it.templateId&&t.kind===it.format&&(categoryOf(t)==='shared'||categoryOf(t)===it.doc.kind)))state.tplByFormat[it.format]=it.templateId;else state.tplByFormat[it.format]='';tplPrefsSave();refreshTemplateSelect()}setMode('edit');persistCurrent();updateDockMeta()};
 const baseArchiveRow=archiveRow;
 archiveRow=function(it){const row=baseArchiveRow(it);for(const b of row.querySelectorAll('button[title]'))b.setAttribute('aria-label',b.title);return row};
 // Escape or backdrop cancellation must not trigger an export. Suppress global
 // shortcuts outside the editor and close secondary views by double-click.
 document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&['s','p'].includes(e.key.toLowerCase())&&(get('viewEditor').hidden||document.querySelector('.modal-backdrop:not([hidden]),dialog[open]'))){e.preventDefault();e.stopImmediatePropagation()}},true);
 document.addEventListener('dblclick',e=>{const target=e.target;if(target?.classList?.contains('modal-backdrop')&&target.id!=='confirmModal'){target.hidden=true;return}if(target instanceof HTMLDialogElement&&target.open&&target.classList.contains('dm-workbook-preview')){const rect=target.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)target.close()}});
 void loadTemplates();updateDockMeta();showActiveTemplate();
}
function correspondenceRendererScript(){return '('+installCorrespondenceUI.toString()+')();'}
module.exports={correspondenceRendererScript,installCorrespondenceUI};
