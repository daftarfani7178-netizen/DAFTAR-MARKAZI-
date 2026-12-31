import {systemRoom,report} from './modules/system-room.js';
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/500.css';
import '@fontsource/vazirmatn/600.css';
import '@fontsource/vazirmatn/700.css';
import './styles/tokens.css';
import {teamPanel} from './modules/team.js';
import {projectProgress} from './modules/project-progress.js';
import numericFit from '../shared/numeric-fit.cjs';
import './styles/shell.css';
import './styles/design-system.css';
import './styles/pilot.css';
import './styles/takeoff-overview.css';
import './styles/total-takeoff.css';
import './styles/total-transfer.css';
import './styles/office-glass.css';
import './styles/control-room.css';
import {createNativeCadWorkspace} from './modules/native-cad-workspace.js';
import {createTotalTakeoff} from './modules/total-takeoff.js';
import {isPilot,createPilotHost} from './modules/pilot-host.js';
import {iconMarkup as ico,sectionIconMarkup} from './design-system/icons.js';
import {createDesignSystem} from './design-system/gallery.js';
import {MODULES,TOP_LEVEL_MODULES,ROUTES,findModule,isChecklist,TAKEOFF_GROUP,TAKEOFF_LIBRARY,TAKEOFF_SECTIONS,TAKEOFF_CATEGORIES,TAKEOFF_LIBRARY_CATEGORIES,isTakeoff,SEARCH_MODULES} from './modules/registry.js';
import {normalizeState,navigate,favorite,searchModules} from './core/state.js';
import {readPreferences,writePreferences} from './core/storage.js';
const app=document.querySelector('#app');
let state=readPreferences(localStorage,ROUTES),timer;
const views=new Map(),routeHistory=[];let currentEntry='home';
const fa=n=>new Intl.NumberFormat('fa-IR').format(n);
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
function button(text,cls,action){const b=node('button',cls,text);b.type='button';b.addEventListener('click',action);return b}
function title(id){if(['attribute-maker','coupler'].includes(id))return 'ابزار / '+findModule(id).label;if(isTakeoff(id)&&id!==TAKEOFF_GROUP.id)return TAKEOFF_GROUP.label+' / '+findModule(id).label;return id==='dashboard'?'داشبورد مرکزی':id==='settings'?'تنظیمات پنل':id==='design-system'?'سیستم طراحی':(id==='systems'?'سامانه‌ها':isChecklist(id)?'مکاتبه‌گر / '+findModule(id).label:findModule(id)?.label)||'داشبورد مرکزی'}
app.innerHTML='<aside class="sidebar"><div class="brand"><div class="logo">DF</div><div class="brand-copy"><strong>دفتر مرکزی</strong><small>فضای کار مهندسی</small></div></div><nav id="nav" aria-label="ناوبری اصلی"></nav><div id="foot"></div></aside><div class="shell"><header><div class="crumb"><button class="icon" id="collapse" aria-label="جمع کردن منو">'+ico('panel')+'</button><span class="root-label">دفتر مرکزی /</span><strong id="route-title"></strong></div><div class="tools"><div class="search-wrap"><label class="search">'+ico('search')+'<input id="query" type="search" autocomplete="off" placeholder="جست‌وجوی سراسری" aria-label="جست‌وجوی سراسری" aria-controls="results" aria-expanded="false"><kbd>Ctrl K</kbd></label><div id="results" hidden></div></div><button id="theme" class="icon" aria-label="تغییر تم">'+ico('moon')+'</button></div></header><main id="workspace" tabindex="-1"></main><footer><span><i></i> هسته پنل · دفتر مرکزی</span><span id="runtime">نسخه توسعه</span></footer></div><div id="toast" role="status" aria-live="polite" hidden></div><dialog id="reset"><form method="dialog"><h2>بازنشانی تنظیمات پنل</h2><p>فقط تنظیمات همین پوسته بازنشانی می‌شوند؛ داده برنامه‌های اصلی تغییری نمی‌کند.</p><div class="actions"><button class="btn" value="cancel">انصراف</button><button class="btn primary" value="confirm">بازنشانی</button></div></form></dialog>';
const $=id=>document.getElementById(id),workspace=$('workspace'),input=$('query'),results=$('results'),dialog=$('reset');
const pilots=createPilotHost({report,workspace,getRoute:()=>state.route,isObscured:()=>!results.hidden||dialog.open,notify:text=>notify(text),navigate:id=>go(id)});
window.centralPanel?.onOrderSource?.(async row=>{
 if(state.route!=='warehouse'||!row?.recordId)return;
 await go('total-takeoff','library');
 if(state.route==='total-takeoff')views.get('total-takeoff')?.openOrderSource(row);
});
window.centralPanel?.onPilotSearch?.(()=>{input.focus();input.select()});
function notify(text){const n=$('toast');n.textContent=text;n.hidden=false;clearTimeout(timer);timer=setTimeout(()=>n.hidden=true,3200)}
function persist(){if(!writePreferences(localStorage,state))notify('ذخیره تنظیمات پوسته ممکن نبود.')}
const appearanceKey='dm.office.material.v1';
const finishes={ambient:'شیشه‌ای · شفاف',frost:'شیشه مات · نرم',minimal:'یکدست · بدون شفافیت',satin:'ساتن · طیف رنگی'};
const palettes=[['اقیانوس','#2365cd'],['یشمی','#087963'],['فیروزه‌ای','#007789'],['زیتونی','#596c2d'],['کهربایی','#985900'],['سفالی','#ae472d'],['تمشکی','#af355f'],['آلویی','#894090'],['زنبقی','#664cc8'],['نیلی','#454fbf']];
function readAppearance(){
 try{return JSON.parse(localStorage.getItem(appearanceKey))||{}}catch{return {}}
}
const look=readAppearance();
let material=Object.hasOwn(finishes,look.tint)?look.tint:'ambient';
let accent=palettes.some(([,color])=>color===look.accent)?look.accent:palettes[0][1];
let image=typeof look.image==='string'&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(look.image)?look.image:'';
let glass=Number.isFinite(look.glass)?Math.max(0,Math.min(100,look.glass)):46;
let opacity=Number.isFinite(look.opacity)?Math.min(100,Math.max(0,look.opacity)):35;
let blur=Number.isFinite(look.blur)?Math.min(32,Math.max(0,look.blur)):4;
function syncAppearance(){
 const root=document.documentElement;
 root.dataset.tint=material;
 root.style.setProperty('--glass-fill',(100-glass*.55)+'%');
 root.style.setProperty('--glass-blur',Math.round(glass*.34)+'px');

 root.style.setProperty('--office-color',accent);
 root.style.setProperty('--wallpaper',image?'url("'+image+'")':'none');
 root.style.setProperty('--wall-alpha',opacity/100);
 root.style.setProperty('--wall-blur',blur+'px');
 root.toggleAttribute('data-wallpaper',!!image);
 pilots.sync();
}
function appearancePicker(){
 const row=node('div','setting-row office-picker');
 const swatches=node('div','swatches'),controls=node('div','office-options');
 const select=node('select');
 select.setAttribute('aria-label','جنس سطوح');
 for(const [value,name] of Object.entries(finishes))select.add(new Option(name,value));
 select.value=material;
 function save(){
  syncAppearance();
  for(const b of swatches.children)b.setAttribute('aria-pressed',String(b.dataset.color===accent));
  try{localStorage.setItem(appearanceKey,JSON.stringify({tint:material,accent,image,opacity,blur,glass}))}
  catch{notify('فضای ذخیره‌سازی ظاهر کافی نیست')}
 }
 for(const [name,color] of palettes){
  const b=button(name,'swatch',()=>{accent=color;save()});
  b.dataset.color=color;b.style.setProperty('--swatch',color);
  b.setAttribute('aria-pressed',String(color===accent));swatches.append(b);
 }
 select.onchange=()=>{material=select.value;save()};
 const file=node('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';file.hidden=true;
 const upload=button('انتخاب تصویر','btn',()=>file.click());
 const remove=button('حذف تصویر','btn',()=>{image='';save();updateFields()});
 file.onchange=async()=>{
  const source=file.files[0];file.value='';
  if(!source)return;
  upload.disabled=true;
  try{
   const bitmap=await createImageBitmap(source);
   const scale=Math.min(1,1920/Math.max(bitmap.width,bitmap.height));
   const canvas=node('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
   image=canvas.toDataURL('image/jpeg',.82);save();updateFields();
  }catch{notify('خواندن تصویر انجام نشد')}finally{upload.disabled=false}
 };
 const fields=[];
 function slider(name,max,value,change){
  const label=node('label','wall-control'),range=node('input'),out=node('output');
  range.type='range';range.setAttribute('aria-label',name);range.max=max;range.value=value;
  const display=()=>out.textContent=Number(range.value).toLocaleString('fa-IR')+(max===100?'٪':' پیکسل');
  range.oninput=()=>{change(Number(range.value));display();syncAppearance()};
  range.onchange=save;display();fields.push(range);
  label.append(node('span','',name),range,out);return label;
 }
 const hint=node('small','muted');
 function updateFields(){remove.disabled=!image;hint.textContent=image?'تغییرات روی تصویر پس‌زمینه اعمال می‌شود.':'برای مشاهده شدت و تاری تصویر، ابتدا عکس انتخاب کنید.';for(const field of fields.slice(1))field.disabled=!image}
 controls.append(select,upload,remove,file,button('پیش‌فرض','btn',()=>{
  material=select.value='ambient';accent=palettes[0][1];image='';opacity=35;blur=4;
  fields.forEach((field,i)=>{field.value=[46,35,4][i];field.oninput()});save();updateFields();
 }));
 row.append(node('strong','','رنگ پنل'),swatches,controls,slider('شدت شیشه',100,glass,v=>{glass=v;if(material==='minimal')material=select.value='ambient'}),hint,slider('شدت تصویر',100,opacity,v=>opacity=v),slider('تاری تصویر',32,blur,v=>blur=v));
 updateFields();return row;
}
function applyTheme(){const dark=state.theme==='dark'||state.theme==='system'&&matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.dataset.theme=dark?'dark':'light';document.documentElement.dataset.density=state.density;app.classList.toggle('collapsed',state.collapsed);$('collapse').setAttribute('aria-expanded',String(!state.collapsed));syncAppearance()}
function nav(m,child=false,action=()=>go(m.id)){const b=button('', 'nav-item'+(child?' nav-child':''),action);b.dataset.route=m.id;b.title=m.label;b.innerHTML=sectionIconMarkup(m.id,m.icon);b.append(node('span','nav-label',m.label));if(state.route===m.id||(m.id==='correspondence'&&isChecklist(state.route))){b.classList.add('active');b.setAttribute('aria-current','page')}else if((m.id==='tools'&&['attribute-maker','coupler'].includes(state.route))||(m.id===TAKEOFF_GROUP.id&&isTakeoff(state.route)))b.classList.add('active-parent');return b}
function navGroup(parent,label,items){if(!items.length)return;if(label)parent.append(node('p','nav-heading',label));for(const m of items)parent.append(nav(m))}
function renderNav(){const n=$('nav');n.replaceChildren();navGroup(n,'',[{id:'dashboard',label:'داشبورد مرکزی',icon:'dashboard'}]);navGroup(n,'علاقه‌مندی‌ها',state.favorites.map(findModule).filter(Boolean));n.append(node('p','nav-heading','سامانه‌های دفتر فنی'));for(const m of TOP_LEVEL_MODULES)n.append(nav(m));$('foot').replaceChildren(nav({id:'design-system',label:'سیستم طراحی',icon:'palette'}),nav({id:'settings',label:'تنظیمات پنل',icon:'settings'}));$('route-title').textContent=title(state.route)}
function head(t,desc){const h=node('div','page-head');h.append(node('h1','',t));if(desc)h.title=desc;return h}
function card(m){const n=node('article','module-card'),top=node('div','card-top'),symbol=node('div','symbol');n.dataset.module=m.id;symbol.innerHTML=sectionIconMarkup(m.id,m.icon);const star=button('','icon star',()=>{state=favorite(state,m.id,ROUTES);persist();renderNav();views.get('systems')?.querySelector('.system-room').refresh();views.get('dashboard')?.querySelector('.system-room')?.refresh();refreshTakeoff();notify(state.favorites.includes(m.id)?'به علاقه‌مندی‌ها اضافه شد.':'از علاقه‌مندی‌ها حذف شد.')});star.innerHTML=ico('star');star.setAttribute('aria-label','علاقه‌مندی: '+m.label);star.setAttribute('aria-pressed',String(state.favorites.includes(m.id)));star.classList.toggle('selected',state.favorites.includes(m.id));top.append(symbol,star);
 const open=button('','open-module',()=>go(m.id));open.append(node('strong','',m.label),node('span','muted',m.description));const bottom=node('div','card-bottom');bottom.append(node('span','tag',m.kind==='group'?'گروه ابزارها':m.kind==='library'?'کتابخانه میلگرد فعال':m.kind==='native'?'متره و ثبت احجام':isPilot(m.id)?'اجرای آزمایشی داخلی':'در انتظار انتقال · فاز '+fa(m.phase)));const a=node('span','arrow');a.innerHTML=ico('arrow');bottom.append(a);open.append(bottom);n.append(top,open);return n}
function continuation(){
 const section=node('section','section');section.append(node('h2','','ادامه کار'));
 const row=node('div','recent');section.append(row);section.hidden=true;
 if(window.centralPanel?.workItems)window.centralPanel.workItems().then(items=>{
  if(!section.isConnected||state.route!=='dashboard'||!Array.isArray(items)||!items.length)return;
  for(const item of items){if(!['rebar','correspondence'].includes(item.module)||!['exact','drafts'].includes(item.entry))continue;
   const b=button('','takeoff-resume',()=>go(item.module,item.module==='correspondence'&&/^correspondence:[a-f0-9-]{36}$/.test(item.id)?'drafts:'+item.id.slice('correspondence:'.length):item.entry));b.dataset.workId=item.id;b.append(node('strong','',item.title),node('small','muted',item.kind));row.append(b)}
  section.hidden=!row.children.length;
 }).catch(()=>{});
 return section;
}
function dashboard(){const v=node('section','page');v.append(head('داشبورد مرکزی','یک محیط کاری برای تمام ابزارهای دفتر فنی'));v.append(projectProgress({node,button,go,report}),systemRoom({node,button,go,card},true));if(window.centralPanel?.team)v.append(teamPanel());
 const notice=node('div','notice');notice.append(node('strong','','هسته یکپارچه دفتر مرکزی'),node('p','muted','داده‌های آزمایشی این پنل از سوابق عملیاتی مستقل‌اند.'));v.append(notice,continuation());
 if(state.recent.length){const recent=node('section','section');recent.append(node('h2','','آخرین فضاهای بازشده'));const row=node('div','recent');for(const m of state.recent.map(findModule).filter(Boolean))row.append(nav(m));recent.append(row);v.append(recent)}

 return v}
function backButton(){const b=button('بازگشت','btn route-back',goBack);b.setAttribute('aria-label','بازگشت به مرحله قبل');b.innerHTML=ico('arrow')+'<span>بازگشت</span>';return b}
function categoryCard(module,action,description=module.description,items=[]){
 const card=button('','takeoff-category-card',action);card.dataset.category=module.id;card.dataset.accent=module.accent||'cyan';
 const symbol=node('span','takeoff-category-icon');symbol.innerHTML=sectionIconMarkup(module.id,module.icon);
 const list=node('span','takeoff-category-list');for(const item of items)list.append(node('span','',item));
 const enter=node('span','takeoff-category-go','ورود به بخش');enter.insertAdjacentHTML('beforeend',ico('arrow'));
 card.append(symbol,node('h3','',module.label),node('p','',description),list,enter);return card
}
function toolsHome(){
 const page=node('section','page takeoff-page'),overview=node('div','takeoff-overview');
 const grid=node('div','takeoff-category-grid takeoff-overview-grid tools-grid');
 for(const [id,description,items] of [
  ['attribute-maker','ساخت و ویرایش برچسب میلگرد از متن نقشه',['اتریبیوت','خاموت','لیستوفر']],
  ['coupler','برداشت از نقشه و محاسبهٔ کوپلر و رزوه',['تحلیل هندسه','رزوه','گزارش']]
 ])grid.append(categoryCard(findModule(id),()=>go(id),description,items));
 overview.append(head('ابزار','ابزارهای تخصصی AutoCAD'),grid);page.append(overview);return page
}
function takeoffHome(){
 const v=node('section','page takeoff-page'),overview=node('div','takeoff-overview'),hero=node('header','takeoff-overview-hero'),heading=node('div');
 heading.append(node('h1','','متره و برآورد'),node('p','','دسترسی دسته‌بندی‌شده به ابزارهای مهندسی موجود'));hero.append(heading);
 const last=state.recent.map(findModule).find(module=>TAKEOFF_SECTIONS.includes(module)&&module.id!=='total-takeoff');
 if(last){
  const recent=button('','takeoff-resume',()=>go(last.id,'resume'));recent.dataset.resume=last.id;const label=node('span','takeoff-resume-label'),arrow=node('span','takeoff-route-arrow');label.append(node('small','','آخرین ابزار بازشده'),node('strong','',last.label));arrow.innerHTML=ico('arrow');recent.append(label,arrow);hero.append(recent)
 }
 const tools=node('section','takeoff-overview-tools'),grid=node('div','takeoff-category-grid takeoff-overview-grid');
 const structure=TAKEOFF_CATEGORIES.find(m=>m.id==='takeoff-saze');
 grid.append(categoryCard(structure,()=>go(structure.id),structure.description));
 for(const [id,label,description,icon,accent] of [
  ['wall','سفت‌کاری','آجر، بلوک و دیوار','box','amber'],
  ['finish','نازک‌کاری','کف، دیوار، نما و سقف','ruler','violet'],
  ['mechanical','تأسیسات مکانیکی','لوله، تهویه و تجهیزات','link','cyan'],
  ['electrical','تأسیسات برقی','سیم، کابل و تجهیزات','calculator','amber']
 ]){const module={id:'total-'+id,label,description,icon,accent};grid.append(categoryCard(module,()=>go('total-takeoff','group:'+id),description));}
 tools.append(grid);
 const library=node('section','takeoff-overview-library'),libraryInfo=node('div'),folder=node('span','takeoff-workflow-icon');folder.innerHTML=ico('folder');
 libraryInfo.append(node('h2','','کتابخانه متره و برآورد'),node('p','','دسترسی به کتابخانه‌های موجود بر اساس دسته'));
 const openLibrary=button('کتابخانه متره و برآورد','btn',()=>go('total-takeoff','library'));openLibrary.dataset.takeoffLibrary='';
 library.append(folder,libraryInfo,openLibrary);overview.append(hero,continuation(),tools,library);v.append(overview);return v
}
function takeoffCategory(module){
 const v=node('section','page takeoff-category-page'),overview=node('div','takeoff-overview');
 const header=head(module.label,module.description);overview.append(header);
 const tools={
  'takeoff-saze':[
   {id:'rebar',label:'متره میلگرد',description:'متره سرانگشتی و متره دقیق، لیستوفر',icon:'ruler',entry:'home'},
   {id:'concrete',label:'متره سطح و سطوح سازه',description:'سطح نمایان قالب و بتن',icon:'cube',entry:'surface'},
   {id:'concrete',label:'حجم بتن',description:'محاسبه حجم و سفارش بتن',icon:'cube',entry:'volume'}
  ],
  'takeoff-saft':[
   {id:'concrete',label:'سفت‌کاری',description:'قابلیت موجود زیرکار، بلوکاژ، عایق و کفسازی',icon:'box',entry:'saft'},
   {id:'concrete',label:'تیغه‌چینی',description:'قابلیت موجود تیغه‌ها و پارتیشن‌ها',icon:'box',entry:'tigh'}
  ],
  'takeoff-nazok':[{id:'concrete',label:'نازک‌کاری',description:'ابزار موجود اندود و پوشش',icon:'ruler',entry:'nazok'}]
 }[module.id];
 const grid=node('div','takeoff-category-grid');
 for(const tool of tools){const c=categoryCard({...tool,accent:module.accent},()=>go(tool.id,tool.entry),tool.description);c.dataset.openTakeoff=tool.id;c.dataset.takeoffEntry=tool.entry;grid.append(c)}
 overview.append(grid);v.append(overview);return v
}
function takeoffLibrary(module=TAKEOFF_LIBRARY){
 const v=node('section','page takeoff-library-page');v.append(head(module.label,'دسترسی به سوابق ثبت‌شده بر اساس نوع متره.'));
 const grid=node('div','takeoff-category-grid');
 if(module.id===TAKEOFF_LIBRARY.id){for(const group of TAKEOFF_LIBRARY_CATEGORIES)grid.append(categoryCard(group,()=>go(group.id),'کتابخانه‌های مربوط به '+group.label.replace('کتابخانه ','')))}
 else if(module.id==='takeoff-library-saze'){
  const entry=categoryCard({id:'rebar-library',label:'کتابخانه متره میلگرد',description:'متره دقیق و سرانگشتی، جستجو، نسخه‌ها و گزارش‌های ذخیره‌شده',icon:'folder',accent:'cyan'},()=>go('rebar','library'));
  entry.classList.add('open-module');entry.dataset.openRebarLibrary='';grid.append(entry);
  for(const label of ['کتابخانه متره سطح و سطوح سازه','کتابخانه حجم بتن']){const card=node('article','module-card');card.append(node('h3','',label),node('p','muted','زیرساخت کتابخانه مستقل هنوز متصل نشده است.'));grid.append(card)}
 }else v.append(node('p','footnote','برای این دسته هنوز زیرساخت کتابخانه مستقل وجود ندارد؛ هیچ داده یا رکورد صوری ایجاد نشده است.'));
 v.append(grid);return v
}
function refreshTakeoff(){if(state.route!==TAKEOFF_GROUP.id)return;const old=views.get(TAKEOFF_GROUP.id);if(!old)return;const next=takeoffHome(),scroll=old.scrollTop;next.hidden=state.route!==TAKEOFF_GROUP.id;old.replaceWith(next);views.set(TAKEOFF_GROUP.id,next);next.scrollTop=scroll}
function refreshDashboard(){if(state.route!=='dashboard'||!views.has('dashboard'))return;const old=views.get('dashboard'),next=dashboard(),scroll=old.scrollTop;next.hidden=state.route!=='dashboard';old.replaceWith(next);views.set('dashboard',next);next.scrollTop=scroll}
function placeholder(m){const v=node('section','page');v.append(head(m.label,m.description));const box=node('div','placeholder'),symbol=node('div','symbol large');symbol.innerHTML=ico(m.icon);box.append(symbol,node('h2','','فضای کاری '+m.label),node('p','muted','رابط و موتور اصلی در فاز '+fa(m.phase)+' منتقل خواهند شد.'),node('span','tag','هنوز به برنامه اصلی متصل نیست'));v.append(box,node('p','footnote','هیچ فیلد، تب، متن، محاسبه یا داده‌ای از برنامه اصلی تغییر نکرده است.'));return v}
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
function settings(){const v=node('section','page');v.append(head('تنظیمات پنل','ظاهر، خروجی و پایگاه محلی'));const box=node('div','settings');box.append(node('h2','','ظاهر'),appearancePicker());for(const [key,label,options] of [['theme','تم پنل',[['light','روشن'],['dark','تاریک'],['system','مطابق سیستم']]],['density','تراکم نمایش',[['normal','معمولی'],['compact','متراکم']]]]){const row=node('label','setting-row');row.append(node('span','',label));const select=node('select','');for(const [value,name] of options){const opt=node('option','',name);opt.value=value;opt.selected=state[key]===value;select.append(opt)}select.addEventListener('change',()=>{state={...state,[key]:select.value};applyTheme();persist();notify('تنظیمات پوسته ذخیره شد.')});row.append(select);box.append(row)}const output=node('label','setting-row');output.append(node('span','','پس از ساخت فایل خروجی (Excel، PDF، سایر فایل‌ها) باز شود'));const open=node('input','');open.id='output-open-after';open.type='checkbox';open.disabled=true;output.append(open);box.append(node('h2','','خروجی فایل'),output);if(window.centralPanel?.outputSetting){window.centralPanel.outputSetting().then(v=>{open.checked=v;open.disabled=false}).catch(()=>notify('تنظیم خروجی در دسترس نیست'));open.onchange=async()=>{open.disabled=true;try{await window.centralPanel.outputSetting(open.checked);notify('تنظیم باز کردن خروجی ذخیره شد.')}catch{open.checked=!open.checked;notify('ذخیره تنظیم ناموفق بود.')}finally{open.disabled=false}}}box.append(fontSettings());
 if(window.centralPanel?.centralStatus){
  const status=node('p',''),names={'office-tasks-v1':'وظایف و کنترل کیفیت','project-weights-v1':'وزن‌های پروژه',contracts:'قراردادها و صورت‌وضعیت',warehouse:'مصالح','dm-concrete-transfer-v1':'بتن و سطوح','dm-total-takeoff-v1':'متره کل','dm-detail-v1':'جزئیات','dm-takeoff-library-rebar-v1':'کتابخانه میلگرد','dm-grid-rebar-v1':'جدول میلگرد','dm-bend-shapes-v1':'اشکال خم'};
  const refresh=async retry=>{
   sync.disabled=true;status.textContent='در حال بررسی…';
   try{
    const r=await window.centralPanel.centralStatus(retry);
    status.textContent=r.failed.length?'همگام‌سازی ناقص است. منبع را بررسی کنید و دوباره تلاش کنید. '+r.failed.map(k=>names[k]||k).join('، '):'بررسی موفق • '+r.rows.length+' منبع دارای داده از '+r.sources+' منبع';
    for(const row of r.rows)status.append(node('div','',(names[row.source]||row.source)+' • نسخه '+row.revision+' • '+new Date(row.updated).toLocaleString('fa-IR')));
   }catch{status.textContent='پایگاه محلی در دسترس نیست.'}finally{sync.disabled=false}
  };
  const sync=button('همگام‌سازی مجدد','btn',()=>refresh(true));
  box.append(node('h2','','پایگاه مرکزی محلی'),node('p','','فایل‌های اصلی مرجع هستند. همگام‌سازی فقط نسخهٔ محلی پایگاه را به‌روز می‌کند.'),status,sync);
  refresh(false);
  if(window.centralPanel.centralArchive){
   const versions=node('select',''),api=window.centralPanel.centralArchive;
   const list=async()=>{
    const names=await api('list'),selected=versions.value;
    versions.replaceChildren(new Option('انتخاب پشتیبان',''));
    for(const name of names){
     const [time,type]=name.split('-');
     versions.add(new Option(new Date(Number(time)).toLocaleString('fa-IR')+' • '+({manual:'دستی',auto:'خودکار',before:'پیش از بازیابی'})[type],name));
    }
    if(names.includes(selected))versions.value=selected;
   };
   const execute=async op=>{
    if(op==='restore'&&(!versions.value||!window.confirm('تغییرات باز را ذخیره کنید. داده‌های پشتیبان در پوشه‌ای جدید فعال و برنامه مجدداً اجرا شود؟ نسخه قبلی محفوظ می‌ماند.')))return;
    save.disabled=restore.disabled=true;
    try{
     await api(op,versions.value);
     if(op==='backup'){await list();notify('پشتیبان محلی ثبت شد.')}
    }catch{notify('عملیات کامل نشد. وضعیت ذخیره، فضای دیسک و سلامت پشتیبان را بررسی کنید.')}
    finally{save.disabled=restore.disabled=false}
   };
   const save=button('ثبت پشتیبان','btn',()=>execute('backup')),restore=button('بازیابی و اجرای مجدد','btn',()=>execute('restore'));
   box.append(node('h2','','پشتیبان یکپارچه'),node('p','','داده‌های مرکزی، وزن‌ها، وظایف، سوابق کنترل کیفیت و پیوست‌های قرارداد و کارگاه. حساب‌های محلی و پرونده‌های مکاتبات جدا هستند. هر پنج دقیقه تغییرات بررسی و شش نسخهٔ خودکار آخر نگهداری می‌شود.'),save,versions,restore);
   box.append(button('به‌روزرسانی فهرست پشتیبان‌ها','btn',()=>list().catch(()=>notify('خطای خواندن پشتیبان‌ها'))));
   list().catch(()=>notify('خطای خواندن پشتیبان‌ها'));
  }
 }box.append(button('بازنشانی تنظیمات پنل','btn',()=>{dialog.returnValue='';dialog.showModal()}));v.append(box);return v}
function systems(){
 const v=node('section','page');
 v.append(systemRoom({node,button,go,card},true));return v;
}
document.addEventListener('dm-system-update',()=>{
 views.get(state.route)?.querySelector('.system-room')?.refresh();
});
function show(){if(!views.has(state.route)){const v=state.route==='dashboard'?dashboard():state.route==='systems'?systems():state.route==='tools'?toolsHome():state.route===TAKEOFF_GROUP.id?takeoffHome():state.route===TAKEOFF_LIBRARY.id?takeoffLibrary():TAKEOFF_CATEGORIES.some(m=>m.id===state.route)?takeoffCategory(findModule(state.route)):TAKEOFF_LIBRARY_CATEGORIES.some(m=>m.id===state.route)?takeoffLibrary(findModule(state.route)):state.route==='total-takeoff'?createTotalTakeoff({notify,navigate:go}):state.route==='settings'?settings():state.route==='design-system'?createDesignSystem({notify}):isPilot(state.route)?pilots.create(findModule(state.route)):['attribute-maker','coupler'].includes(state.route)?createNativeCadWorkspace(findModule(state.route),report):placeholder(findModule(state.route));views.set(state.route,v);workspace.append(v)}if(state.route==='settings'&&window.centralPanel?.outputSetting){const box=document.getElementById('output-open-after');if(box)window.centralPanel.outputSetting().then(v=>box.checked=v).catch(()=>{})}for(const [id,v] of views)v.hidden=id!==state.route;if(state.route==='systems')views.get('systems').querySelector('.system-room').refresh();pilots.sync();views.get(state.route)?.openNative?.()}
function closeSearch(){input.value='';results.hidden=true;input.setAttribute('aria-expanded','false');pilots.sync()}
function fadePrevious(){
 const page=views.get(state.route);
 if(!page||page.hidden||!page.matches('.page')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const rect=page.getBoundingClientRect(),copy=page.cloneNode(true);
 copy.inert=true;copy.setAttribute('aria-hidden','true');
 copy.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
 Object.assign(copy.style,{position:'fixed',pointerEvents:'none',zIndex:3,top:rect.top+'px',left:rect.left+'px',width:rect.width+'px',height:rect.height+'px',margin:'0',overflow:'hidden'});
 document.body.append(copy);copy.scrollTop=page.scrollTop;
 const exit=copy.animate([{opacity:1},{opacity:0,transform:'translateY(-10px)'}],{duration:240,easing:'cubic-bezier(.55,.055,.675,.19)'});
 exit.onfinish=exit.oncancel=()=>copy.remove();
}
function animateRoute(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const page=views.get(state.route);
 if(!page||page.hidden)return;
 // Animate sibling surfaces together so nested content never fades twice.
 const surfaces=[...page.querySelectorAll('.page-head,.module-card,.takeoff-card,.pilot-bar,.tm,.project-progress,.system-room,.notice,.recent,.takeoff-category-card,.pp-card,.work-history')];
 const items=surfaces.filter(item=>!surfaces.some(parent=>parent!==item&&parent.contains(item)));
 if(!items.length)items.push(page);
 items.forEach((item,i)=>item.animate([
  {opacity:0,transform:'translateY(14px) scale(.985)'},
  {opacity:1,transform:'none'}
 ],{duration:600,delay:60+45*Math.min(i,10),fill:'backwards',easing:'cubic-bezier(.22,1,.36,1)'}));
}
function revealTheme(apply){
 if(document.hidden||!document.startViewTransition||matchMedia('(prefers-reduced-motion: reduce)').matches){apply();return}
 const {left,top,width,height}=$('theme').getBoundingClientRect();
 const x=left+width/2,y=top+height/2;
 const radius=Math.hypot(Math.max(innerWidth-x,x),Math.max(innerHeight-y,y));
 const change=document.startViewTransition(apply);
 change.finished?.catch(()=>{});
 change.ready.then(()=>{
  document.documentElement.animate({clipPath:['circle(0px at '+x+'px '+y+'px)','circle('+radius+'px at '+x+'px '+y+'px)']},
   {duration:620,easing:'cubic-bezier(.25,.65,.25,1)',pseudoElement:'::view-transition-new(root)'});
 }).catch(()=>{});

}
let contractLeaving=false;
function go(id,entry='home',back=false,approved=false){const oldLibraries={'takeoff-library':'','takeoff-library-saze':'structure','takeoff-library-saft':'wall','takeoff-library-nazok':'finish'};if(Object.hasOwn(oldLibraries,id)){entry='library:'+oldLibraries[id];id='total-takeoff'}if(!ROUTES.includes(id))return;if(['contracts','warehouse'].includes(state.route)&&id!==state.route&&!approved&&window.centralPanel?.pilotBack){if(contractLeaving)return;const leaving=state.route;contractLeaving=true;return window.centralPanel.pilotBack(leaving,'leave').then(blocked=>{if(!blocked&&state.route===leaving)go(id,entry,back,true)}).catch(()=>notify('خروج انجام نشد')).finally(()=>{contractLeaving=false})}if(state.route==='total-takeoff')views.get(state.route)?.leave?.();if(!back&&(id!==state.route||entry!==currentEntry)){routeHistory.push({id:state.route,entry:currentEntry});if(routeHistory.length>60)routeHistory.shift()}if(id!==state.route)fadePrevious();currentEntry=entry;pilots.hide();state=navigate(state,id,ROUTES);persist();closeSearch();renderNav();if(id==='dashboard')refreshDashboard();if(id===TAKEOFF_GROUP.id)refreshTakeoff();show();if(id==='total-takeoff'){report(id,'ready');views.get(id)?.resetHome();if(entry.startsWith('group:'))views.get(id)?.openGroup(entry.slice(6));else if(entry==='library'||entry.startsWith('library:'))views.get(id)?.openLibrary(entry.slice(8));}if(isPilot(id))pilots.openEntry(id,entry);animateRoute();workspace.focus({preventScroll:true});renderBack()}
let returning=false;
async function goBack(){
 if(returning)return;
 returning=true;
 const id=state.route;
 try{
  if(views.get(id)?.back?.())return;
  if(isPilot(id)&&window.centralPanel?.pilotBack&&await window.centralPanel.pilotBack(id,currentEntry))return;
  if(id!==state.route)return;
  const previous=routeHistory.pop();
  if(previous)go(previous.id,previous.entry,true);
  else if(id!=='dashboard')go('dashboard','home',true);
 }catch(e){notify('بازگشت انجام نشد · '+e.message)}
 finally{returning=false}
}
function renderBack(){let b=document.getElementById('shell-back');if(!b){b=backButton();b.id='shell-back';document.querySelector('.crumb').prepend(b)}b.hidden=!routeHistory.length&&state.route==='dashboard'}
if(window.centralPanel?.team){
 const alerts=button('اعلان‌ها','',async()=>{
  await go('dashboard');
  if(state.route==='dashboard')await views.get('dashboard').querySelector('.tm')?.search(null);
 });
 alerts.id='team-alerts';$('theme').before(alerts);
}
async function searchRecords(){
 const query=input.value.trim();closeSearch();
 await go('dashboard');
 if(state.route==='dashboard')await views.get('dashboard').querySelector('.tm')?.search(query);
}
function renderSearch(){results.replaceChildren();
 if(window.centralPanel?.team&&input.value.trim())results.append(button('جست‌وجو در اطلاعات پروژه‌ها','nav-item',searchRecords));const matches=searchModules(SEARCH_MODULES,input.value);if(!matches.length&&!results.childElementCount)results.append(node('p','muted','ابزاری پیدا نشد.'));for(const m of matches)results.append(nav(m));results.hidden=false;input.setAttribute('aria-expanded','true');pilots.hide()}
input.addEventListener('input',renderSearch);input.addEventListener('focus',renderSearch);input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const m=searchModules(SEARCH_MODULES,input.value)[0];if(m)go(m.id);else if(window.centralPanel?.team&&input.value.trim())searchRecords()}if(e.key==='Escape'){closeSearch();input.blur()}});
document.addEventListener('click',e=>{if(!e.target.closest('.search-wrap'))closeSearch()});document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!dialog.open){e.preventDefault();input.focus();input.select()}if(e.key==='Escape'&&!dialog.open)closeSearch()});
$('collapse').addEventListener('click',()=>{state={...state,collapsed:!state.collapsed};applyTheme();persist()});
$('theme').addEventListener('click',()=>revealTheme(()=>{state={...state,theme:document.documentElement.dataset.theme==='dark'?'light':'dark'};applyTheme();persist();if(views.has('settings')){const old=views.get('settings'),v=settings();v.hidden=state.route!=='settings';old.replaceWith(v);views.set('settings',v)}}));
const resetScrollLock=()=>{workspace.style.overflow=dialog.open?'hidden':'';workspace.style.overscrollBehavior=dialog.open?'none':''};new MutationObserver(resetScrollLock).observe(dialog,{attributes:true,attributeFilter:['open']});
dialog.addEventListener('close',()=>{resetScrollLock();if(dialog.returnValue!=='confirm')return;state=normalizeState(null,ROUTES);
 material='ambient';glass=46;accent=palettes[0][1];image='';opacity=35;blur=4;
 try{localStorage.removeItem(appearanceKey)}catch{notify('بازنشانی ظاهر ذخیره نشد')}
 for(const [id,v] of views)if(!isPilot(id)){v.remove();views.delete(id)}applyTheme();go('dashboard');notify('تنظیمات پوسته بازنشانی شد.')});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(state.theme==='system')applyTheme()});applyTheme();renderNav();if(state.route==='takeoff-library'||state.route.startsWith('takeoff-library-'))go(state.route,'home',true);else {show();animateRoute()}renderBack();numericFit.installNumericFit();
if(window.centralPanel?.info)window.centralPanel.info().then(info=>{$('runtime').textContent='نسخه '+info.version+' · '+info.platform}).catch(()=>{$('runtime').textContent='اطلاعات نسخه در دسترس نیست'});
else $('runtime').textContent='پیش‌نمایش مرورگر · فقط پوسته';
