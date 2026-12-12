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
.paper{background:#fff!important;color:#1f252d!important;border:1px solid var(--dm-border)!important;border-radius:4px!important;box-shadow:none!important}
.editor{color:#1f252d!important;font-family:var(--dm-font)!important;outline:none!important}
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
 const external=make('button','ادامه در برنامه اصلی','dm-add-template'),resume=make('button','بازگشت از برنامه اصلی / ثبت نهایی','dm-add-template'),fill=make('button','نوشتن روی قالب','dm-add-template');
 for(const b of [external,resume,fill])b.type='button';add.after(fill,external,resume);
 external.onclick=()=>externalEditor();resume.onclick=()=>manageDrafts();fill.onclick=()=>fillTemplate();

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
 const libraryButton=templateNav.closest('button'),libMenu=make('div',undefined,'dm-tpl-library-sub'),libInner=make('div'),categoryBar=make('div',undefined,'dm-library-categories');
 libraryButton.setAttribute('aria-expanded','false');libraryButton.append(make('span','‹','nav-caret'));libMenu.append(libInner);libraryButton.after(libMenu);get('tplTabs').before(categoryBar);
 const activeCard=make('section',undefined,'dm-template-active'),activeTitle=make('h3'),activeDescription=make('p'),activeSource=make('div',undefined,'dm-active-source'),activeActions=make('div',undefined,'dm-active-actions');
 activeCard.id='dm-active-template';activeCard.hidden=true;activeCard.append(activeTitle,activeDescription,activeActions,activeSource);get('paper').before(activeCard);
 const activeFill=make('button','تکمیل متن و فیلدهای قالب'),activeNative=make('button','ادامه در برنامه اصلی');activeFill.type=activeNative.type='button';activeFill.onclick=()=>fillTemplate();activeNative.onclick=()=>externalEditor();activeActions.append(activeFill,activeNative);
 const prefKey='dm-correspondence-template-scopes-v1',formats=['docx','xlsx','pdf'],legacyPrefs={...state.tplByFormat};let scoped={};
 try{const raw=JSON.parse(localStorage.getItem(prefKey)||'{}');if(raw&&typeof raw==='object'&&!Array.isArray(raw))scoped=raw}catch{}
 function selection(kind,sub){const k=scopeKey(kind,sub),saved=scoped[k],out={docx:'',xlsx:'',pdf:''};for(const f of formats)out[f]=typeof saved?.templates?.[f]==='string'?saved.templates[f]:!saved&&typeof legacyPrefs[f]==='string'?legacyPrefs[f]:'';return {templates:out,format:formats.includes(saved?.format)?saved.format:null}}
 const legacySave=tplPrefsSave;
 tplPrefsSave=function(){legacySave();if(!validEditor(state.view))return;scoped[scopeKey(state.view,state.sub)]={templates:{...state.tplByFormat},format:state.format};try{localStorage.setItem(prefKey,JSON.stringify(scoped))}catch{}};
 function restoreScope(kind,sub){const p=selection(kind,sub);state.tplByFormat=p.templates;if(p.format)state.format=p.format;for(const b of get('formatSeg').querySelectorAll('button'))b.classList.toggle('on',b.dataset.fmt===state.format)}
 restoreScope(editorCategory(),state.sub);
 function syncCategory(){libraryButton.setAttribute('aria-expanded',String(libraryExpanded));libraryButton.classList.toggle('open',libraryExpanded);libMenu.classList.toggle('open',libraryExpanded);libMenu.inert=!libraryExpanded;for(const b of [...libInner.children,...categoryBar.children]){const on=b.dataset.category===libraryCategory;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))}}
 function openLibrary(category){if(!Object.hasOwn(categoryLabels,category))return;libraryCategory=category;libraryExpanded=true;syncCategory();activate('templates')}
 for(const [id,label] of Object.entries(categoryLabels)){for(const [container,cls] of [[libInner,'nav-sub-item'],[categoryBar,'']]){const b=make('button',label,cls);b.type='button';b.dataset.category=id;b.onclick=()=>openLibrary(id);container.append(b)}}
 libraryButton.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();if(state.view==='templates'){libraryExpanded=!libraryExpanded;syncCategory();return}openLibrary(editorCategory())},true);
 const baseActivate=activate;
 activate=function(kind,sub){if(validEditor(kind)){if(validEditor(state.view))tplPrefsSave();restoreScope(kind,sub||state.sub)}baseActivate(kind,sub);if(validEditor(kind)){refreshTemplateSelect();updateDockMeta()}else activeCard.hidden=true;syncCategory()};
 const rawOfKind=tplOfKind;
 tplOfKind=function(kind){const category=state.view==='templates'?libraryCategory:editorCategory();return rawOfKind(kind).filter(t=>categoryOf(t)===category||(state.view!=='templates'&&categoryOf(t)==='shared'))};
 const useOriginal=useTemplate;
 useTemplate=function(t){const category=categoryOf(t),kind=category==='shared'?editorCategory():category,sub=kind==='letter'?(state.lastEditor?.kind==='letter'?state.lastEditor.sub:state.sub||'contractor'):null;if(kind==='letter'){const letter=document.querySelector('#letterSub [data-sub="'+sub+'"]');if(letter)letter.click();else activate(kind,sub)}else activate(kind,sub);state.format=t.kind;state.tplByFormat[t.kind]=t.id;for(const b of get('formatSeg').querySelectorAll('button'))b.classList.toggle('on',b.dataset.fmt===state.format);tplPrefsSave();refreshTemplateSelect();updateDockMeta();saveLocal();toast('قالب انتخاب شد',t.name,'ok')};
 let sourceSerial=0;
 async function showActiveTemplate(){
  const serial=++sourceSerial,t=validEditor(state.view)?currentTemplate():null;activeCard.hidden=!t;if(!t){activeSource.replaceChildren();return}
  activeTitle.textContent='قالب فعال | '+t.name;activeDescription.textContent=categoryLabels[categoryOf(t)]+' · '+t.kind.toUpperCase()+' — محتوای قالب در همین محیط بارگذاری شده است.';
  activeSource.replaceChildren(make('p','در حال خواندن قالب…'));
  try{const r=await window.api.tplInspect({id:t.id});if(serial!==sourceSerial||!validEditor(state.view)||currentTemplate()?.id!==t.id)return;if(!r?.ok)throw Error(r?.error||'قالب خوانده نشد.');
   activeSource.replaceChildren();
   if(t.kind==='pdf'){const img=make('img');img.alt=t.name;img.src=r.source.dataUrl;activeSource.append(img);activeDescription.textContent+=' صفحه اول سربرگ؛ ویرایش آزاد در برنامه اصلی.'}
   else if(t.kind==='docx'){for(const a of r.source.paragraphs.slice(0,100)){const f=t.design?.mappings?.find(m=>m.paragraph===a.index)?.field;const line=make('div',a.text||' ');if(f||/\{\{[^{}]+\}\}/.test(a.text)){const b=make('button',(f?f+' — ':'')+(a.text||'بند خالی'));b.type='button';b.onclick=()=>fillTemplate();line.replaceChildren(b)}activeSource.append(line)}activeDescription.textContent+=' پیش‌نمایش بندها، نه صفحه‌بندی کامل Word.'}
   else{for(const sh of r.source.sheets.slice(0,8)){activeSource.append(make('strong',sh.name));const tbl=make('table'),cells=new Map(sh.cells.map(c=>[c.address,c.text]));const mappings=new Map((t.design?.mappings||[]).filter(m=>m.part===sh.part).map(m=>[m.cell,m.field]));for(let row=1;row<=Math.min(15,Math.max(1,...sh.cells.slice(0,3000).map(c=>Number(c.address.match(/\d+$/)?.[0]||1))));row++){const tr=make('tr');tr.append(make('th',String(row)));for(let col=0;col<10;col++){const addr=String.fromCharCode(65+col)+row,txt=cells.get(addr)||'',field=mappings.get(addr),td=make('td');if(field||/\{\{[^{}]+\}\}/.test(txt)){const b=make('button',field||txt);b.type='button';b.title=addr;b.onclick=()=>fillTemplate();td.append(b)}else td.textContent=txt;tr.append(td)}tbl.append(tr)}activeSource.append(tbl)}activeDescription.textContent+=' نمونه سلول‌ها؛ چیدمان دقیق در Excel.'}
  }catch(e){if(serial===sourceSerial)activeSource.replaceChildren(make('p',e.message))}
 }
 const originalTemplates=renderTemplates;
 let capabilities={nativePdf:false,fileDrop:true};
 const updateNotes=()=>{const kind=tplState.kind;if(kind==='docx')note.textContent='Word: نشانه‌های جایگذاری را در فایل DOCX قرار دهید. بدون نشانه متن، متن سند به انتهای فایل افزوده می‌شود.';else if(kind==='xlsx')note.textContent='Excel: فایل XLSX را وارد کنید؛ نشانه‌ها یا محل فیلدها را در تنظیم قالب مشخص کنید. متن کامل فقط در محل متن درج می‌شود.';else note.textContent=capabilities.nativePdf?'PDF یا PNG/JPG: صفحه اول PDF هنگام ثبت به تصویر سربرگ تبدیل می‌شود. حاشیه بالا را برای محل متن تنظیم کنید.':'PDF: در این سیستم از تصویر PNG یا JPG سربرگ استفاده کنید؛ صدور PDF همچنان فعال است.';};
 const cardOriginal=tplCard;
 tplCard=function(t){const card=cardOriginal(t),body=card.querySelector('.tpl-body');
  if(t.kind==='docx'||t.kind==='xlsx'){const detail=make('small',(t.hasBody===true||t.design?.mappings?.some(m=>m.field==='متن'))?'جای متن کامل مشخص است':t.kind==='docx'?'متن در صورت نبود نشانه به انتهای سند افزوده می‌شود':(t.hasTokens||t.design?.mappings?.length)?'فقط جایگذاری فیلدهای موجود؛ بدون متن کامل':'ابتدا محل فیلدها را تنظیم کنید','dm-template-detail'+(t.kind==='xlsx'&&!t.hasBody&&!t.design?.mappings?.some(m=>m.field==='متن')?' warn':''));body?.append(detail)}
  const category=make('select',undefined,'dm-tpl-category');category.setAttribute('aria-label','دسته کتابخانه');for(const [id,label] of Object.entries(categoryLabels)){const o=make('option',label);o.value=id;category.append(o)}category.value=categoryOf(t);category.onchange=async()=>{const next=category.value;try{const r=await window.api.tplSetCategory({id:t.id,category:next});if(!r?.ok)throw Error(r?.error||'انتقال ناموفق');tplState.list=r.list;renderTemplates();refreshTemplateSelect();toast('قالب به '+categoryLabels[next]+' منتقل شد','','ok')}catch(e){category.value=categoryOf(t);toast('انتقال ناموفق',e.message,'err')}};body?.append(category);
  const configure=make('button','تنظیم و پیش‌نمایش قالب');configure.type='button';configure.onclick=()=>openTemplateEditor(t);card.querySelector('.tpl-actions')?.prepend(configure);
  if(t.kind==='pdf'&&t.ext==='pdf'&&!capabilities.nativePdf){card.querySelector('.tpl-actions .use').disabled=true;body?.append(make('small','تبدیل PDF مستقیم در این سیستم فعال نیست','dm-template-detail warn'))}
  return card;
 };
 renderTemplates=function(){originalTemplates();updateNotes();syncCategory();const sum=get('tplSummary');if(sum)sum.textContent=categoryLabels[libraryCategory]+' | '+faNum(tplOfKind(tplState.kind).length)+' قالب '+TPL_KIND_LABEL[tplState.kind]};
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
  const start=async original=>{persistCurrent();const r=await window.api.draftStart({doc,format,templateId:t?.id||null,original});if(!r?.ok){status.textContent=r?.error||'بازکردن ناموفق بود.';if(r?.draft)status.textContent+=' کپی کاری ذخیره شد؛ از بازگشت استفاده کنید.';return}p.close();toast('کپی کاری آماده شد','پس از ذخیره و بستن برنامه اصلی، بازگشت و ثبت نهایی را بزنید.','ok')};
  const actions=make('div',undefined,'dm-design-row');actions.append(dialogAction(p,'بازکردن نسخه تکمیل‌شده',()=>start(false),true));if(t?.ext===format)actions.append(dialogAction(p,'بازکردن کپی قالب اصلی',()=>start(true)));actions.append(dialogAction(p,'انصراف',()=>p.close()));p.append(actions,status);p.showModal();
 }
 async function manageDrafts(){
  const p=simpleDialog('پیش‌نویس‌های برنامه اصلی'),status=make('p',''),list=make('div');status.setAttribute('role','status');p.append(make('p','بعد از ذخیره و بستن فایل در برنامه اصلی، ثبت نهایی را بزنید. نام فایل طبق تنظیمات نام‌گذاری دفتر مرکزی پیشنهاد می‌شود؛ محتوای ویرایش‌شده دوباره تولید نمی‌شود.'),list,status,dialogAction(p,'بازگشت',()=>p.close()));
  const refresh=async()=>{const ds=await window.api.draftList();list.replaceChildren();if(!ds.length)list.append(make('p','پیش‌نویس خارجی وجود ندارد.'));for(const d of ds){const row=make('div',undefined,'dm-design-row');row.append(make('strong',(d.subject||d.templateName||'پیش‌نویس')+' | '+d.format.toUpperCase()));
   row.append(dialogAction(p,'ادامه ویرایش',async()=>{const r=await window.api.draftOpen({id:d.id});if(!r?.ok)throw Error(r?.error||'بازکردن ناموفق بود.')}));
   row.append(dialogAction(p,'ثبت نهایی',async()=>{let r=await window.api.draftFinish({id:d.id});if(r?.unchanged){if(!confirm('فایل نسبت به نسخه اولیه تغییر نکرده است. همین نسخه ثبت شود؟'))return;r=await window.api.draftFinish({id:d.id,allowUnchanged:true})}if(r?.canceled)return;if(!r?.ok)throw Error(r?.error||'ثبت ناموفق بود.');renderArchiveList(r.list||[]);status.textContent='فایل ویرایش‌شده ثبت شد: '+r.path;await refresh()},true));
   row.append(dialogAction(p,'حذف پیش‌نویس',async()=>{if(!confirm('کپی کاری حذف شود؟ ابتدا برنامه اصلی را ببندید.'))return;const r=await window.api.draftDiscard({id:d.id});if(!r?.ok)throw Error(r?.error||'حذف ناموفق بود.');await refresh()}));list.append(row)}};
  p.showModal();try{await refresh()}catch(e){status.textContent=e.message}
 }
 async function fillTemplate(){
  const t=currentTemplate();if(!t){toast('ابتدا قالب را انتخاب کنید','','info');return}
  const r=await window.api.tplInspect({id:t.id});if(!r?.ok){toast('قالب قابل خواندن نیست',r?.error||'','err');return}
  const p=simpleDialog('نوشتن روی قالب | '+t.name),layout=make('div',undefined,'dm-design-layout'),fields=make('div'),source=make('div',undefined,'dm-design-source'),status=make('p','');status.setAttribute('role','status');p.append(layout,status);layout.append(fields,source);
  const keyMap={'شماره':'number','تاریخ':'date','موضوع':'subject','گیرنده':'recipient','گیرنده‌عطف':'recipientAttn','پروژه':'project','رشته':'discipline','محل':'place','شرکت':'org','واحد':'orgSub','امضا':'sender','سمت':'senderTitle','اولویت':'priority','پیوست':'attachment','رونوشت':'cc'};
  const vals=new Map(),doc=buildDoc(),bodyText=editor.innerText||'';
  const addField=f=>{if(vals.has(f))return vals.get(f);const k=keyMap[f],n=make(f==='متن'?'textarea':'input');if(!k&&f!=='متن')return null;n.value=f==='متن'?bodyText:state.fields[k]||'';n.setAttribute('aria-label',f);const label=make('label',undefined,'dm-design-row');label.append(make('span',f),n);fields.append(label);vals.set(f,n);return n};
  const focusField=f=>{const n=addField(f);n?.focus()};
  const mappings=r.template.design?.mappings||[],tokenFields=text=>[...String(text||'').matchAll(/\{\{([^{}]+)\}\}/g)].map(m=>m[1]).filter(f=>r.fields.includes(f));
  fields.append(make('p','مقادیر را وارد کنید؛ محل‌های مشخص‌شده در قالب هنگام ساخت خروجی پر می‌شوند. برای تایپ آزاد در هر نقطه از فایل، از برنامه اصلی استفاده کنید.'));
  if(t.kind==='docx'){for(const a of r.source.paragraphs){const f=mappings.find(m=>m.paragraph===a.index)?.field||tokenFields(a.text)[0];const b=make('button',(a.index+1)+' | '+(a.text||'بند خالی')+(f?' ← '+f:''));b.type='button';b.disabled=!f;b.onclick=()=>focusField(f);source.append(b);if(f)addField(f)}}
  else if(t.kind==='xlsx'){for(const sh of r.source.sheets){source.append(make('h3',sh.name));const map=new Map(mappings.filter(m=>m.part===sh.part).map(m=>[m.cell,m.field]));for(const c of sh.cells){const f=map.get(c.address)||tokenFields(c.text)[0];if(!f)continue;const b=make('button',c.address+' | '+(c.text||'—')+' ← '+f);b.type='button';b.onclick=()=>focusField(f);source.append(b);addField(f);map.delete(c.address)}for(const [cell,f] of map){const b=make('button',cell+' ← '+f);b.onclick=()=>focusField(f);source.append(b);addField(f)}}}
  else{const page=make('div',undefined,'dm-design-page'),img=make('img'),region=make('div','ناحیه متن','dm-design-region'),m=r.template.design?.margins||{top:t.padTop||1,right:.72,bottom:.78,left:.72};img.src=r.source.dataUrl;for(const [k,total] of Object.entries({top:11.6929,bottom:11.6929,left:8.2677,right:8.2677}))region.style[k]=(100*m[k]/total)+'%';page.append(img,region);source.append(page);for(const f of ['شماره','تاریخ','موضوع','گیرنده'])addField(f)}
  addField('متن');
  const initial=JSON.stringify(doc),apply=()=>{if(JSON.stringify(buildDoc())!==initial)throw Error('سند جاری تغییر کرده است. دوباره باز کنید.');for(const [f,n] of vals){if(f==='متن'){if(n.value!==bodyText){editor.replaceChildren();for(const line of n.value.split('\n')){const para=make('p',line);editor.append(para)}}}else state.fields[keyMap[f]]=n.value}renderFields();updateDockMeta();persistCurrent();p.close()};
  const actions=make('div',undefined,'dm-design-row');actions.append(dialogAction(p,'ثبت متن در سند',apply,true),dialogAction(p,'بازگشت',()=>p.close()));p.append(actions);p.showModal();
 }
 async function openTemplateEditor(t){
  let result;try{result=await window.api.tplInspect({id:t.id});if(!result?.ok)throw Error(result?.error||'قالب قابل خواندن نیست.')}catch(e){toast('پیش‌نمایش قالب ناموفق بود',e.message,'err');return}
  t=result.template;const source=result.source,config=JSON.parse(JSON.stringify(t.design||{preserveFont:false,mappings:[]}));config.mappings??=[];
  const p=make('dialog',undefined,'dm-template-editor'),title=make('h2','تنظیم قالب | '+t.name),layout=make('div',undefined,'dm-design-layout'),controls=make('div'),view=make('div',undefined,'dm-design-source'),status=make('p',''),actions=make('div',undefined,'dm-design-row');
  const action=(label,fn,primary=false)=>{const b=make('button',label,primary?'primary':'');b.type='button';b.onclick=async()=>{try{await fn()}catch(e){status.textContent=e.message}};return b};
  const row=(label,input)=>{const r=make('label',undefined,'dm-design-row');r.append(make('span',label),input);controls.append(r);return input};
  p.append(title,layout,status,actions);layout.append(controls,view);document.body.append(p);p.addEventListener('close',()=>p.remove(),{once:true});
  const font=make('input');font.type='checkbox';font.checked=!!config.preserveFont;
  if(t.kind!=='pdf')row('حفظ فونت اصلی قالب',font);
  let render=()=>{},field,loc,choose;
  if(t.kind==='pdf'){
   config.margins??={top:t.padTop||1,right:.72,bottom:.78,left:.72};
   const page=make('div',undefined,'dm-design-page'),img=make('img'),region=make('div','ناحیه متن', 'dm-design-region');img.src=source.dataUrl;page.append(img,region);view.append(page);
   controls.append(make('p','ناحیه متن روی صفحه اول PDF؛ حاشیه‌ها برحسب اینچ هستند.'));
   render=()=>{const m=config.margins;for(const [k,total] of Object.entries({top:11.6929,bottom:11.6929,left:8.2677,right:8.2677}))region.style[k]=(100*m[k]/total)+'%'};
   for(const [key,label] of Object.entries({top:'بالا',right:'راست',bottom:'پایین',left:'چپ'})){const n=make('input');n.type='number';n.min='.1';n.max='5';n.step='.05';n.value=String(config.margins[key]);n.oninput=()=>{config.margins[key]=Number(n.value);render()};row(label,n)}
  }else{
   controls.append(make('p',t.kind==='docx'?'پیش‌نمایش محتوای واقعی بندهای Word (نه صفحه‌بندی کامل Word). با انتخاب بند، محتوای همان بند با فیلد جایگزین می‌شود.':'پیش‌نمایش سلول‌های واقعی Excel؛ سلول آغازین ادغام را انتخاب کنید. سلول فرمول‌دار قابل جایگزینی نیست.'));
   field=make('select');for(const f of result.fields){const o=make('option',f);o.value=f;field.append(o)}row('فیلد نامه',field);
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
  actions.append(action('ذخیره تنظیمات',save,true),action('خروجی آزمایشی',async()=>{await save();const r=await window.api.tplTrial({id:t.id});if(r?.ok)status.textContent='فایل آزمایشی ذخیره شد: '+r.path;else if(!r?.canceled)throw Error(r?.error||'خروجی آزمایشی ناموفق بود.')}),action('بازگشت',()=>p.close()));
  render();p.showModal();
 }

 const originalSelect=refreshTemplateSelect;
 refreshTemplateSelect=function(){if(!validEditor(state.view))return;originalSelect();if(state.format==='pdf'&&!capabilities.nativePdf){const sel=get('selTemplate');for(const op of [...sel.options])if(baseTplOfKind('pdf').some(t=>t.id===op.value&&t.ext==='pdf'))op.remove();if(!sel.value&&state.tplByFormat?.pdf){state.tplByFormat.pdf='';tplPrefsSave()}}void showActiveTemplate()};
 const rawLoad=loadTemplates;
 loadTemplates=async function(){try{const result=await window.api.tplList();if(result?.capabilities)capabilities=result.capabilities;TPL_ACCEPT.pdf=capabilities.nativePdf?['pdf','png','jpg','jpeg']:['png','jpg','jpeg'];tplState.list=result.list||[];tplState.limit=result.limit||100;updateTplCount();renderTemplates();refreshTemplateSelect()}catch(e){await rawLoad();toast('بارگذاری قالب‌ها ناموفق بود',e.message,'err')}};
 const oldPick=pickTemplates;
 // Native chooser errors used to disappear silently when the backend rejected the request.
 picker.removeEventListener('click',oldPick);picker.addEventListener('click',async()=>{if(picker.disabled)return;picker.disabled=true;try{const result=await window.api.tplPick({kind:tplState.kind,category:libraryCategory});if(result?.ok)handleTplAdd(result);else if(!result?.canceled)toast('افزودن قالب انجام نشد',result?.error||'خطای نامشخص','err')}catch(e){toast('افزودن قالب انجام نشد',e.message,'err')}finally{picker.disabled=false}});
 let dropping=false;
 document.addEventListener('dragover',e=>{if([...e.dataTransfer?.types||[]].includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy'}},true);
 document.addEventListener('drop',async e=>{const files=[...e.dataTransfer?.files||[]];if(!files.length)return;e.preventDefault();e.stopImmediatePropagation();drop.classList.remove('over');if(dropping)return;dropping=true;picker.disabled=true;
  try{if(files.length>10||files.some(f=>f.size>16*1024*1024||!f.size)||files.reduce((a,f)=>a+f.size,0)>32*1024*1024)throw Error('حداکثر ۱۰ فایل، هر فایل ۱۶ مگابایت و مجموع ۳۲ مگابایت.');
   const kind=drop.contains(e.target)?tplState.kind:null;
   if(state.view!=='templates')openLibrary(editorCategory());
   const entries=await Promise.all(files.map(async f=>({name:f.name,bytes:new Uint8Array(await f.arrayBuffer())})));
   const result=await window.api.tplAddBytes({kind,category:libraryCategory,files:entries});if(!result?.ok)throw Error(result?.error||'ورود ناموفق بود');if(!kind&&result.added?.length)tplState.kind=result.added[0].kind;handleTplAdd(result);
  }catch(error){toast('افزودن قالب انجام نشد',error.message,'err')}finally{picker.disabled=false;dropping=false}
 },true);
 // The previous PDF-looking preview ignored the selected template. Keep a truthful
 // HTML composition preview and render the selected PDF letterhead in it.
 const originalBuild=buildDoc;
 buildDoc=function(){const doc=originalBuild();if(state.format==='pdf'&&state.tplByFormat?.pdf)doc.previewTemplateId=state.tplByFormat.pdf;return doc};
 const previewNote=get('previewShell')?.querySelector('.preview-note');
 let previewSerial=0,previewTimer;
 function refreshComposition(){
  if(state.mode!=='preview'||get('viewEditor').hidden)return;
  const serial=++previewSerial,format=state.format,template=state.tplByFormat?.[format]||'';
  previewNote.classList.remove('dm-preview-error');
  previewNote.textContent=format==='pdf'?'پیش‌نمایش چیدمان PDF و سربرگ انتخاب‌شده؛ صفحه‌بندی نهایی در فایل خروجی است.':format==='xlsx'?'پیش‌نمایش متن سند؛ پیش‌نمایش شیت واقعی هنگام صدور Excel نمایش داده می‌شود.':'پیش‌نمایش متن سند؛ چیدمان نهایی قالب Word در فایل DOCX است.';
  clearTimeout(previewTimer);previewTimer=setTimeout(async()=>{
   try{const html=await window.api.previewHtml(buildDoc());if(serial!==previewSerial||state.mode!=='preview'||state.format!==format||(state.tplByFormat?.[format]||'')!==template)return;preview.onload=()=>{try{const height=preview.contentDocument?.documentElement.scrollHeight;if(height>200)preview.dataset.h=String(height)}catch{}fitPreview()};preview.srcdoc=html}
   catch(e){if(serial===previewSerial){preview.srcdoc='';previewNote.textContent=e.message;previewNote.classList.add('dm-preview-error')}}
  },150);
 }
 // The legacy mode handler calls a private debounced default preview; replace it
 // with the same view changes, using the format-aware preview above.
 setMode=function(mode){state.mode=mode;const isPreview=mode==='preview';get('paper').hidden=isPreview;get('previewShell').hidden=!isPreview;for(const b of get('modeSeg').querySelectorAll('button'))b.classList.toggle('on',b.dataset.mode===mode);get('toolbar').style.opacity=isPreview?'.55':'1';get('toolbar').style.pointerEvents=isPreview?'none':'auto';if(isPreview)refreshComposition();else{previewSerial++;clearTimeout(previewTimer)}};
 document.addEventListener('input',e=>{if(state.mode==='preview'&&e.target.closest('#fieldsCard'))refreshComposition()});
 get('formatSeg').addEventListener('click',()=>{tplPrefsSave();refreshComposition();void showActiveTemplate()});
 get('selTemplate').addEventListener('change',()=>{refreshComposition();void showActiveTemplate()});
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
 void loadTemplates();updateDockMeta();
}
function correspondenceRendererScript(){return '('+installCorrespondenceUI.toString()+')();'}
module.exports={correspondenceRendererScript,installCorrespondenceUI};
