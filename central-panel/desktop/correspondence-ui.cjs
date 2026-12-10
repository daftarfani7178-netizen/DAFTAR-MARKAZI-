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
@media(max-width:940px){.dock-inner{align-items:flex-start}.dock-left{width:100%}.dock-tpl{padding:0;border:0}.dock-right{width:100%;justify-content:space-between}.scroll,.arch-scroll,.tpl-scroll{padding:12px}}
@media(prefers-reduced-motion:reduce){.tpl-card,.nav-item,.tpl-actions button{transition:none!important}}
}
`;document.head.append(style);
 for(const b of document.querySelectorAll('button[title]'))if(!b.getAttribute('aria-label')&&b.title)b.setAttribute('aria-label',b.title);
 picker.lastChild.textContent=' افزودن قالب';
 // One primary file-picker action and a distinct drag-and-drop target.
 drop.removeEventListener('click',pickTemplates);drop.style.cursor='default';
 const dropTitle=drop.querySelector('strong');if(dropTitle)dropTitle.textContent='فایل قالب را اینجا رها کنید';
 const docHint=hint;if(docHint)docHint.textContent='فونت از تنظیمات مرکزی دفتر فنی';
 preview.setAttribute('sandbox','allow-same-origin');
 const templateNav=document.querySelector('.nav-item[data-view=templates] .nav-txt');if(templateNav)templateNav.textContent='قالب‌ها';
 const templateTitle=get('viewTemplates')?.querySelector('h1');if(templateTitle)templateTitle.textContent='کتابخانه قالب‌های خروجی';
 const add=make('button','افزودن قالب','dm-add-template');add.type='button';add.addEventListener('click',()=>{tplState.kind=state.format;activate('templates')});get('selTemplate').after(add);
 const note=make('p','','dm-template-note');drop.after(note);
 const originalTemplates=renderTemplates;
 let capabilities={nativePdf:false,fileDrop:true};
 const updateNotes=()=>{const kind=tplState.kind;if(kind==='docx')note.textContent='Word: نشانه‌های جایگذاری را در فایل DOCX قرار دهید. بدون نشانه متن، متن سند به انتهای فایل افزوده می‌شود.';else if(kind==='xlsx')note.textContent='Excel: قالب باید نشانه‌ای مانند {{متن}} یا {{موضوع}} داشته باشد. متن کامل فقط در محل {{متن}} درج می‌شود.';else note.textContent=capabilities.nativePdf?'PDF یا PNG/JPG: صفحه اول PDF هنگام ثبت به تصویر سربرگ تبدیل می‌شود. حاشیه بالا را برای محل متن تنظیم کنید.':'PDF: در این سیستم از تصویر PNG یا JPG سربرگ استفاده کنید؛ صدور PDF همچنان فعال است.';};
 const cardOriginal=tplCard;
 tplCard=function(t){const card=cardOriginal(t),body=card.querySelector('.tpl-body');
  if(t.kind==='docx'||t.kind==='xlsx'){const detail=make('small',t.hasBody===true?'جای متن کامل مشخص است':t.kind==='docx'?'متن در صورت نبود نشانه به انتهای سند افزوده می‌شود':t.hasTokens?'فقط جایگذاری نشانه‌های موجود؛ بدون متن کامل':'قالب قدیمی؛ نشانه‌های جایگذاری را کنترل کنید','dm-template-detail'+(t.kind==='xlsx'&&!t.hasBody?' warn':''));body?.append(detail)}
  if(t.kind==='pdf'&&t.ext==='pdf'&&!capabilities.nativePdf){card.querySelector('.tpl-actions .use').disabled=true;body?.append(make('small','تبدیل PDF مستقیم در این سیستم فعال نیست','dm-template-detail warn'))}
  return card;
 };
 renderTemplates=function(){originalTemplates();updateNotes()};
 const baseTplOfKind=tplOfKind;
 const originalSelect=refreshTemplateSelect;
 refreshTemplateSelect=function(){originalSelect();if(state.format==='pdf'&&!capabilities.nativePdf){const sel=get('selTemplate');for(const op of [...sel.options])if(baseTplOfKind('pdf').some(t=>t.id===op.value&&t.ext==='pdf'))op.remove();if(!sel.value&&state.tplByFormat?.pdf){state.tplByFormat.pdf='';tplPrefsSave()}}};
 const rawLoad=loadTemplates;
 loadTemplates=async function(){try{const result=await window.api.tplList();if(result?.capabilities)capabilities=result.capabilities;TPL_ACCEPT.pdf=capabilities.nativePdf?['pdf','png','jpg','jpeg']:['png','jpg','jpeg'];tplState.list=result.list||[];tplState.limit=result.limit||100;updateTplCount();renderTemplates();refreshTemplateSelect()}catch(e){await rawLoad();toast('بارگذاری قالب‌ها ناموفق بود',e.message,'err')}};
 const oldPick=pickTemplates;
 // Native chooser errors used to disappear silently when the backend rejected the request.
 picker.removeEventListener('click',oldPick);picker.addEventListener('click',async()=>{if(picker.disabled)return;picker.disabled=true;try{const result=await window.api.tplPick({kind:tplState.kind});if(result?.ok)handleTplAdd(result);else if(!result?.canceled)toast('افزودن قالب انجام نشد',result?.error||'خطای نامشخص','err')}catch(e){toast('افزودن قالب انجام نشد',e.message,'err')}finally{picker.disabled=false}});
 let dropping=false;
 document.addEventListener('dragover',e=>{if([...e.dataTransfer?.types||[]].includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy'}},true);
 document.addEventListener('drop',async e=>{const files=[...e.dataTransfer?.files||[]];if(!files.length)return;e.preventDefault();e.stopImmediatePropagation();drop.classList.remove('over');if(dropping)return;dropping=true;picker.disabled=true;
  try{if(files.length>10||files.some(f=>f.size>16*1024*1024||!f.size)||files.reduce((a,f)=>a+f.size,0)>32*1024*1024)throw Error('حداکثر ۱۰ فایل، هر فایل ۱۶ مگابایت و مجموع ۳۲ مگابایت.');
   const kind=drop.contains(e.target)?tplState.kind:null;
   if(state.view!=='templates')activate('templates');
   const entries=await Promise.all(files.map(async f=>({name:f.name,bytes:new Uint8Array(await f.arrayBuffer())})));
   const result=await window.api.tplAddBytes({kind,files:entries});if(!result?.ok)throw Error(result?.error||'ورود ناموفق بود');if(!kind&&result.added?.length)tplState.kind=result.added[0].kind;handleTplAdd(result);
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
 get('formatSeg').addEventListener('click',refreshComposition);
 get('selTemplate').addEventListener('change',refreshComposition);
 const baseDock=updateDockMeta;let nameTimer,nameSerial=0;
 updateDockMeta=function(){baseDock();if(get('viewEditor').hidden)return;const serial=++nameSerial,format=state.format;clearTimeout(nameTimer);nameTimer=setTimeout(async()=>{try{const result=await window.api.previewName({doc:buildDoc()});if(serial===nameSerial&&result?.ok&&state.format===format){dockMeta.textContent='فایل: '+result.name+'.'+format;dockMeta.title=result.name+'.'+format}}catch{}},200)};
 const baseReopen=reopenFromArchive;
 reopenFromArchive=async function(it){if(!it?.doc){baseReopen(it);return}const key=it.doc.kind==='letter'?'letter:'+it.doc.subKind:it.doc.kind;const current=store[key];if(current?.html&&current.html!==it.doc.html){const yes=await confirmDialog({title:'بازکردن سند بایگانی',text:'پیش‌نویس فعلی این نوع سند جایگزین می‌شود. ادامه می‌دهید؟',actions:[{label:'انصراف',value:false,kind:'ghost'},{label:'بازکردن',value:true,kind:'primary'}]});if(!yes)return}baseReopen(it);if(['docx','xlsx','pdf'].includes(it.format)){state.format=it.format;for(const b of get('formatSeg').querySelectorAll('button'))b.classList.toggle('on',b.dataset.fmt===state.format);if(it.templateId&&tplState.list.some(t=>t.id===it.templateId&&t.kind===it.format))state.tplByFormat[it.format]=it.templateId;else state.tplByFormat[it.format]='';tplPrefsSave();refreshTemplateSelect()}setMode('edit');persistCurrent();updateDockMeta()};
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
