import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/500.css';
import '@fontsource/vazirmatn/600.css';
import '@fontsource/vazirmatn/700.css';
import './styles/tokens.css';
import './styles/shell.css';
import './styles/design-system.css';
import './styles/pilot.css';
import './styles/takeoff-overview.css';
import {isPilot,createPilotHost} from './modules/pilot-host.js';
import {iconMarkup as ico} from './design-system/icons.js';
import {createDesignSystem} from './design-system/gallery.js';
import {MODULES,TOP_LEVEL_MODULES,ROUTES,findModule,isChecklist,TAKEOFF_GROUP,TAKEOFF_LIBRARY,TAKEOFF_SECTIONS,isTakeoff,SEARCH_MODULES} from './modules/registry.js';
import {normalizeState,navigate,favorite,searchModules} from './core/state.js';
import {readPreferences,writePreferences} from './core/storage.js';
const app=document.querySelector('#app');
let state=readPreferences(localStorage,ROUTES),timer;
const views=new Map();let takeoffExpanded=isTakeoff(state.route);
const fa=n=>new Intl.NumberFormat('fa-IR').format(n);
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
function button(text,cls,action){const b=node('button',cls,text);b.type='button';b.addEventListener('click',action);return b}
function title(id){if(isTakeoff(id)&&id!==TAKEOFF_GROUP.id)return TAKEOFF_GROUP.label+' / '+findModule(id).label;return id==='dashboard'?'داشبورد مرکزی':id==='settings'?'تنظیمات پنل':id==='design-system'?'سیستم طراحی':(id==='checklists-asbuilt-shop'?'چک لیست و پرمیت / ازبیلت و شاپ':findModule(id)?.label)||'داشبورد مرکزی'}
app.innerHTML='<aside class="sidebar"><div class="brand"><div class="logo">DF</div><div class="brand-copy"><strong>دفتر مرکزی</strong><small>فضای کار مهندسی</small></div></div><nav id="nav" aria-label="ناوبری اصلی"></nav><div id="foot"></div></aside><div class="shell"><header><div class="crumb"><button class="icon" id="collapse" aria-label="جمع کردن منو">'+ico('panel')+'</button><span class="root-label">دفتر مرکزی /</span><strong id="route-title"></strong></div><div class="tools"><div class="search-wrap"><label class="search">'+ico('search')+'<input id="query" type="search" autocomplete="off" placeholder="جستجوی ابزارها" aria-label="جستجوی ابزارها" aria-controls="results" aria-expanded="false"><kbd>Ctrl K</kbd></label><div id="results" hidden></div></div><button id="theme" class="icon" aria-label="تغییر تم">'+ico('moon')+'</button></div></header><main id="workspace" tabindex="-1"></main><footer><span><i></i> هسته پنل · فاز سه</span><span id="runtime">نسخه توسعه</span></footer></div><div id="toast" role="status" aria-live="polite" hidden></div><dialog id="reset"><form method="dialog"><h2>بازنشانی تنظیمات پنل</h2><p>فقط تنظیمات همین پوسته بازنشانی می‌شوند؛ داده برنامه‌های اصلی تغییری نمی‌کند.</p><div class="actions"><button class="btn" value="cancel">انصراف</button><button class="btn primary" value="confirm">بازنشانی</button></div></form></dialog>';
const $=id=>document.getElementById(id),workspace=$('workspace'),input=$('query'),results=$('results'),dialog=$('reset');
const pilots=createPilotHost({workspace,getRoute:()=>state.route,isObscured:()=>!results.hidden||dialog.open,notify:text=>notify(text),navigate:id=>go(id)});
window.centralPanel?.onPilotSearch?.(()=>{input.focus();input.select()});
function notify(text){const n=$('toast');n.textContent=text;n.hidden=false;clearTimeout(timer);timer=setTimeout(()=>n.hidden=true,3200)}
function persist(){if(!writePreferences(localStorage,state))notify('ذخیره تنظیمات پوسته ممکن نبود.')}
function applyTheme(){const dark=state.theme==='dark'||state.theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.dataset.theme=dark?'dark':'light';document.documentElement.dataset.density=state.density;app.classList.toggle('collapsed',state.collapsed);$('collapse').setAttribute('aria-expanded',String(!state.collapsed));pilots.sync()}
function nav(m,child=false,action=()=>go(m.id)){const b=button('', 'nav-item'+(child?' nav-child':''),action);b.dataset.route=m.id;b.title=m.label;b.innerHTML=ico(m.icon);b.append(node('span','nav-label',m.label));if(state.route===m.id||(m.id==='checklists-permit'&&isChecklist(state.route))){b.classList.add('active');b.setAttribute('aria-current','page')}else if(m.id===TAKEOFF_GROUP.id&&isTakeoff(state.route))b.classList.add('active-parent');return b}
function navGroup(parent,label,items){if(!items.length)return;if(label)parent.append(node('p','nav-heading',label));for(const m of items)parent.append(nav(m))}
function renderNav(){const n=$('nav');n.replaceChildren();navGroup(n,'',[{id:'dashboard',label:'داشبورد مرکزی',icon:'dashboard'}]);navGroup(n,'علاقه‌مندی‌ها',state.favorites.map(findModule).filter(Boolean));n.append(node('p','nav-heading','سامانه‌های دفتر فنی'));for(const m of TOP_LEVEL_MODULES){const b=m.id===TAKEOFF_GROUP.id?nav(m,false,()=>toggleTakeoff()):nav(m);n.append(b);if(m.id===TAKEOFF_GROUP.id){b.setAttribute('aria-expanded',String(isTakeoff(state.route)&&takeoffExpanded));const caret=node('span','nav-group-caret');caret.innerHTML=ico('chevron');b.append(caret);if(isTakeoff(state.route)){const sub=node('div','nav-subgroup'),inner=node('div','nav-subgroup-content');sub.setAttribute('role','group');sub.setAttribute('aria-label',TAKEOFF_GROUP.label);for(const child of [...TAKEOFF_SECTIONS,TAKEOFF_LIBRARY])inner.append(nav(child,true));sub.append(inner);n.append(sub);setTakeoffExpanded(takeoffExpanded)}}}$('foot').replaceChildren(nav({id:'design-system',label:'سیستم طراحی',icon:'palette'}),nav({id:'settings',label:'تنظیمات پنل',icon:'settings'}));$('route-title').textContent=title(state.route)}
function setTakeoffExpanded(expanded){takeoffExpanded=expanded;const nav=document.querySelector('#nav [data-route=takeoff][aria-expanded]'),sub=document.querySelector('#nav .nav-subgroup');nav?.setAttribute('aria-expanded',String(expanded));if(sub){sub.classList.toggle('expanded',expanded);sub.inert=!expanded;sub.setAttribute('aria-hidden',String(!expanded))}}
function toggleTakeoff(){
 if(state.route===TAKEOFF_GROUP.id){setTakeoffExpanded(!takeoffExpanded);return}
 const entering=!isTakeoff(state.route);
 go(TAKEOFF_GROUP.id);
 if(!entering){setTakeoffExpanded(true);return}
 setTakeoffExpanded(false);
 requestAnimationFrame(()=>requestAnimationFrame(()=>{if(isTakeoff(state.route))setTakeoffExpanded(true)}))
}
function head(t,desc){const h=node('div','page-head');h.append(node('span','muted','دفتر مرکزی / محیط کار'),node('h1','',t),node('p','muted',desc));return h}
function card(m){const n=node('article','module-card'),top=node('div','card-top'),symbol=node('div','symbol');symbol.innerHTML=ico(m.icon);const star=button('','icon star',()=>{state=favorite(state,m.id,ROUTES);persist();renderNav();refreshDashboard();refreshTakeoff();notify(state.favorites.includes(m.id)?'به علاقه‌مندی‌ها اضافه شد.':'از علاقه‌مندی‌ها حذف شد.')});star.innerHTML=ico('star');star.setAttribute('aria-label','علاقه‌مندی: '+m.label);star.setAttribute('aria-pressed',String(state.favorites.includes(m.id)));star.classList.toggle('selected',state.favorites.includes(m.id));top.append(symbol,star);
 const open=button('','open-module',()=>go(m.id));open.append(node('strong','',m.label),node('span','muted',m.description));const bottom=node('div','card-bottom');bottom.append(node('span','tag',m.kind==='group'?'۲ ابزار تخصصی متصل':m.kind==='library'?'کتابخانه میلگرد فعال':isPilot(m.id)?'اجرای آزمایشی داخلی':'در انتظار انتقال · فاز '+fa(m.phase)));const a=node('span','arrow');a.innerHTML=ico('arrow');bottom.append(a);open.append(bottom);n.append(top,open);return n}
function dashboard(){const v=node('section','page');v.append(head('داشبورد مرکزی','یک محیط کاری برای تمام ابزارهای دفتر فنی؛ بدون پنجره مستقل.'));const metrics=node('div','metrics');for(const [label,value,detail] of [['گروه‌های نرم‌افزاری',fa(new Set(MODULES.map(m=>m.group)).size),'ساختار موجود'],['فضاهای کاری',fa(MODULES.length),'ثبت‌شده در پوسته'],['ماژول عملیاتی','—','اتصال در فازهای بعد']]){const n=node('div','metric');n.append(node('span','muted',label),node('strong','value',value),node('small','muted',detail));metrics.append(n)}v.append(metrics);
 const notice=node('div','notice');notice.append(node('strong','','هسته یکپارچه دفتر مرکزی'),node('p','muted','پنج فضای کاری فاز سه در حالت آزمایشی داخلی در دسترس‌اند؛ اطلاعات عملیاتی قبلی هنوز منتقل نشده‌اند.'));v.append(notice);
 if(state.recent.length){const recent=node('section','section');recent.append(node('h2','','آخرین فضاهای بازشده'));const row=node('div','recent');for(const m of state.recent.map(findModule).filter(Boolean))row.append(nav(m));recent.append(row);v.append(recent)}
 const section=node('section','section');section.append(node('h2','','سامانه‌های دفتر فنی'));const grid=node('div','grid');for(const m of TOP_LEVEL_MODULES)grid.append(card(m));section.append(grid);v.append(section);
 const analytics=node('section','section');analytics.append(node('h2','','نمای مدیریتی'));const empty=node('div','empty');empty.append(node('strong','','داده‌های مدیریتی هنوز متصل نیستند'),node('p','muted','نمودارهای واقعی در فاز شش، پس از اتصال منابع و تأیید شاخص‌ها نمایش داده می‌شوند.'));analytics.append(empty);v.append(analytics);return v}
function takeoffHome(){
 const v=node('section','page takeoff-page'),overview=node('div','takeoff-overview');
 const hero=node('header','takeoff-overview-hero'),heading=node('div');
 heading.append(node('h1','','داشبورد متره و برآورد'),node('p','','محاسبات میلگرد، حجم بتن و سطوح پروژه'));
 hero.append(heading);
 const last=state.recent.map(findModule).find(module=>TAKEOFF_SECTIONS.includes(module));
 if(last){
  const resume=button('','takeoff-resume',()=>go(last.id));
  resume.dataset.resume=last.id;
  const label=node('span','takeoff-resume-label'),arrow=node('span','takeoff-route-arrow');
  label.append(node('small','','ادامهٔ کار'),node('strong','',last.label));arrow.innerHTML=ico('arrow');
  resume.append(label,arrow);hero.append(resume)
 }
 const tools=node('section','takeoff-overview-tools'),grid=node('div','takeoff-overview-grid');
 const workflows={
  rebar:[['برآورد سرانگشتی','میلگرد سقف و فونداسیون'],['متره دقیق','لیستوفر، Excel و برداشت جدول از AutoCAD']],
  concrete:[['برآورد سریع','حجم بتن، سطح نمایان و قالب‌بندی'],['متره دقیق','اقلام نقشه و جمع جداگانهٔ سطح و حجم']]
 };
 tools.append(node('h2','','ابزارهای متره'),grid);
 for(const module of TAKEOFF_SECTIONS){
  const panel=node('article','takeoff-workflow'),top=node('div','takeoff-workflow-header');
  panel.dataset.takeoffTool=module.id;
  const symbol=node('span','takeoff-workflow-icon');symbol.innerHTML=ico(module.icon);
  top.append(symbol,node('h3','',module.label));
  const modes=node('dl','takeoff-workflow-modes');
  for(const [label,description] of workflows[module.id]){
   const mode=node('div');mode.append(node('dt','',label),node('dd','',description));modes.append(mode)
  }
  const open=button('','takeoff-workflow-link',()=>go(module.id));
  open.dataset.openTakeoff=module.id;open.append(node('span','','باز کردن '+module.label));
  const arrow=node('span','takeoff-route-arrow');arrow.innerHTML=ico('arrow');open.append(arrow);
  panel.append(top,modes,open);grid.append(panel)
 }
 const library=node('section','takeoff-overview-library'),libraryInfo=node('div'),folder=node('span','takeoff-workflow-icon');
 folder.innerHTML=ico(TAKEOFF_LIBRARY.icon);
 libraryInfo.append(node('h2','','کتابخانهٔ متره‌ها'),node('p','','نسخه‌ها و گزارش‌های ثبت‌شدهٔ مترهٔ دقیق و سرانگشتی میلگرد'));
 const openLibrary=button('باز کردن کتابخانه میلگرد','btn',()=>go('rebar','library'));
 openLibrary.dataset.takeoffLibrary='';
 library.append(folder,libraryInfo,openLibrary);
 overview.append(hero,tools,library);v.append(overview);return v
}
function takeoffLibrary(){
 const v=node('section','page takeoff-library-page');v.append(head(TAKEOFF_LIBRARY.label,'دسترسی به سوابق ثبت‌شده بر اساس نوع متره.'));
 const row=node('section','section'),grid=node('div','grid takeoff-grid'),entry=node('article','module-card');
 const symbol=node('div','symbol');symbol.innerHTML=ico('folder');entry.append(symbol);
 const open=button('','open-module',()=>go('rebar','library'));open.append(node('strong','','کتابخانه متره میلگرد'),node('span','muted','متره دقیق و سرانگشتی، جستجو، نسخه‌ها و گزارش‌های ذخیره‌شده'));const bottom=node('div','card-bottom');bottom.append(node('span','tag','کتابخانه فعال'),node('span','arrow'));bottom.lastChild.innerHTML=ico('arrow');open.append(bottom);entry.append(open);grid.append(entry);row.append(grid);v.append(row);
 v.append(node('p','footnote','کتابخانه بتن و سایر انواع متره هنوز به این سامانه متصل نشده‌اند؛ هیچ رکوردی از منابع دیگر ساخته یا منتقل نمی‌شود.'));
 v.append(button('بازگشت به متره و برآورد','btn',()=>go(TAKEOFF_GROUP.id)));return v;
}
function refreshTakeoff(){const old=views.get(TAKEOFF_GROUP.id);if(!old)return;const next=takeoffHome(),scroll=old.scrollTop;next.hidden=state.route!==TAKEOFF_GROUP.id;old.replaceWith(next);views.set(TAKEOFF_GROUP.id,next);next.scrollTop=scroll}
function refreshDashboard(){if(!views.has('dashboard'))return;const old=views.get('dashboard'),next=dashboard(),scroll=old.scrollTop;next.hidden=state.route!=='dashboard';old.replaceWith(next);views.set('dashboard',next);next.scrollTop=scroll}
function placeholder(m){const v=node('section','page');v.append(head(m.label,m.description));const box=node('div','placeholder'),symbol=node('div','symbol large');symbol.innerHTML=ico(m.icon);box.append(symbol,node('h2','','فضای کاری '+m.label),node('p','muted','رابط و موتور اصلی در فاز '+fa(m.phase)+' منتقل خواهند شد.'),node('span','tag','هنوز به برنامه اصلی متصل نیست'),button('بازگشت به داشبورد','btn',()=>go('dashboard')));v.append(box,node('p','footnote','هیچ فیلد، تب، متن، محاسبه یا داده‌ای از برنامه اصلی تغییر نکرده است.'));return v}
function fontSettings(){
 const section=node('section','font-settings');section.append(node('h2','','مدیریت فونت‌ها'));
 const note=node('p','muted','فونت‌های محلی فقط در این سیستم نگهداری می‌شوند. برای نمایش صحیح در Microsoft Office، خانواده انتخاب‌شده باید در ویندوز نیز نصب شده باشد.');section.append(note);
 const row=node('label','setting-row'),select=node('select',''),list=node('div','');row.append(node('span','','فونت پیش‌فرض کل برنامه'),select);section.append(row);
 const add=button('افزودن فونت TTF / OTF','btn',async()=>{add.disabled=true;try{const r=await window.centralPanel.fonts('import');render(r);if(r.status==='done')notify('فونت محلی اضافه شد.')}catch(e){notify(e.message)}finally{add.disabled=false}});section.append(add,list);
 function render(r){select.replaceChildren();list.replaceChildren();for(const f of r.fonts){const o=node('option','',f.family);o.value=f.family;o.selected=f.family===r.defaultFont;select.append(o);list.append(node('p','muted',f.family+' — '+(f.source==='imported'?'افزوده‌شده ('+(f.faces||1)+' سبک)':f.source==='bundled'?'همراه برنامه':'پیش‌فرض / سیستم')))}}
 select.onchange=async()=>{select.disabled=true;try{render(await window.centralPanel.fonts('default',select.value));notify('فونت پیش‌فرض ذخیره شد.')}catch(e){notify(e.message)}finally{select.disabled=false}};
 if(window.centralPanel?.fonts)window.centralPanel.fonts('list').then(render).catch(e=>notify(e.message));else{select.disabled=true;add.disabled=true}
 return section;
}
function settings(){const v=node('section','page');v.append(head('تنظیمات پنل','فقط تنظیمات پوسته مرکزی'));const box=node('div','settings');box.append(node('h2','','ظاهر'));for(const [key,label,options] of [['theme','تم پنل',[['light','روشن'],['dark','تاریک'],['system','مطابق سیستم']]],['density','تراکم نمایش',[['normal','معمولی'],['compact','متراکم']]]]){const row=node('label','setting-row');row.append(node('span','',label));const select=node('select','');for(const [value,name] of options){const opt=node('option','',name);opt.value=value;opt.selected=state[key]===value;select.append(opt)}select.addEventListener('change',()=>{state={...state,[key]:select.value};applyTheme();persist();notify('تنظیمات پوسته ذخیره شد.')});row.append(select);box.append(row)}const output=node('label','setting-row');output.append(node('span','','پس از ساخت فایل خروجی (Excel، PDF، سایر فایل‌ها) باز شود'));const open=node('input','');open.id='output-open-after';open.type='checkbox';open.disabled=true;output.append(open);box.append(node('h2','','خروجی فایل'),output);if(window.centralPanel?.outputSetting){window.centralPanel.outputSetting().then(v=>{open.checked=v;open.disabled=false}).catch(()=>notify('تنظیم خروجی در دسترس نیست'));open.onchange=async()=>{open.disabled=true;try{await window.centralPanel.outputSetting(open.checked);notify('تنظیم باز کردن خروجی ذخیره شد.')}catch{open.checked=!open.checked;notify('ذخیره تنظیم ناموفق بود.')}finally{open.disabled=false}}}box.append(fontSettings());box.append(button('بازنشانی تنظیمات پنل','btn',()=>{dialog.returnValue='';dialog.showModal()}));v.append(box);return v}
function show(){if(!views.has(state.route)){const v=state.route==='dashboard'?dashboard():state.route===TAKEOFF_GROUP.id?takeoffHome():state.route===TAKEOFF_LIBRARY.id?takeoffLibrary():state.route==='settings'?settings():state.route==='design-system'?createDesignSystem({notify}):isPilot(state.route)?pilots.create(findModule(state.route)):placeholder(findModule(state.route));views.set(state.route,v);workspace.append(v)}if(state.route==='settings'&&window.centralPanel?.outputSetting){const box=document.getElementById('output-open-after');if(box)window.centralPanel.outputSetting().then(v=>box.checked=v).catch(()=>{})}for(const [id,v] of views)v.hidden=id!==state.route;pilots.sync()}
function closeSearch(){input.value='';results.hidden=true;input.setAttribute('aria-expanded','false');pilots.sync()}
function go(id,entry){if(!ROUTES.includes(id))return;if(isTakeoff(id)&&(!isTakeoff(state.route)||id!==TAKEOFF_GROUP.id))takeoffExpanded=true;else if(!isTakeoff(id))takeoffExpanded=false;pilots.hide();state=navigate(state,id,ROUTES);persist();closeSearch();renderNav();refreshDashboard();refreshTakeoff();show();if(id==='rebar'&&entry==='library')pilots.openLibrary();workspace.focus({preventScroll:true})}
function renderSearch(){results.replaceChildren();const matches=searchModules(SEARCH_MODULES,input.value);if(!matches.length)results.append(node('p','muted','ابزاری پیدا نشد.'));for(const m of matches)results.append(nav(m));results.hidden=false;input.setAttribute('aria-expanded','true');pilots.hide()}
input.addEventListener('input',renderSearch);input.addEventListener('focus',renderSearch);input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const m=searchModules(SEARCH_MODULES,input.value)[0];if(m)go(m.id)}if(e.key==='Escape'){closeSearch();input.blur()}});
document.addEventListener('click',e=>{if(!e.target.closest('.search-wrap'))closeSearch()});document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!dialog.open){e.preventDefault();input.focus();input.select()}if(e.key==='Escape'&&!dialog.open)closeSearch()});
$('collapse').addEventListener('click',()=>{state={...state,collapsed:!state.collapsed};applyTheme();persist()});
$('theme').addEventListener('click',()=>{state={...state,theme:document.documentElement.dataset.theme==='dark'?'light':'dark'};applyTheme();persist();if(views.has('settings')){const old=views.get('settings'),v=settings();v.hidden=state.route!=='settings';old.replaceWith(v);views.set('settings',v)}});
const resetScrollLock=()=>{workspace.style.overflow=dialog.open?'hidden':'';workspace.style.overscrollBehavior=dialog.open?'none':''};new MutationObserver(resetScrollLock).observe(dialog,{attributes:true,attributeFilter:['open']});
dialog.addEventListener('close',()=>{resetScrollLock();if(dialog.returnValue!=='confirm')return;state=normalizeState(null,ROUTES);for(const [id,v] of views)if(!isPilot(id)){v.remove();views.delete(id)}applyTheme();go('dashboard');notify('تنظیمات پوسته بازنشانی شد.')});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(state.theme==='system')applyTheme()});applyTheme();renderNav();show();
if(window.centralPanel?.info)window.centralPanel.info().then(info=>{$('runtime').textContent='نسخه '+info.version+' · '+info.platform}).catch(()=>{$('runtime').textContent='اطلاعات نسخه در دسترس نیست'});
else $('runtime').textContent='پیش‌نمایش مرورگر · فقط پوسته';
