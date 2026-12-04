import {COLOR_TOKENS} from './model.js';
import {icon,iconNames} from './icons.js';
import {element,button,iconButton,badge,panel,field,choice,alertBox,progress,stateView,tabs,dataTable,overlay} from './components.js';
const fa=n=>new Intl.NumberFormat('fa-IR').format(n);
function row(...children){const r=element('div','dm-flex');r.append(...children);return r}
function paragraph(text){return element('p','dm-caption',text)}
export function createDesignSystem({notify=()=>{}}={}){
 const page=element('section','page dm-gallery');const title=element('div','page-head');title.append(element('span','dm-caption','دفتر مرکزی / استاندارد طراحی'),element('h1','','سیستم طراحی'),paragraph('گالری تعاملی کامپوننت‌های مشترک · فارسی، راست‌چین، وزیرمتن و سازگار با تم و تراکم پنل.'));page.append(title,alertBox('محیط نمونه','تمام فیلدها، جدول و نمودار این صفحه صرفاً آموزشی هستند و هیچ داده عملیاتی خوانده یا ذخیره نمی‌شود.','info'));
 const colors=panel('رنگ‌ها و توکن‌ها','رنگ‌های معنایی؛ با تغییر تم پوسته به‌روز می‌شوند.');const palette=element('div','dm-swatches');
 for(const [label,key] of COLOR_TOKENS){const sw=element('div','dm-swatch'),sample=element('div','dm-swatch-color');sample.style.backgroundColor='var('+key+')';const name=element('code','',key);name.dir='ltr';sw.append(sample,element('strong','',label),name);palette.append(sw)}colors.append(palette);
 const typography=panel('تایپوگرافی و اندازه','وزن‌های ۴۰۰، ۵۰۰، ۶۰۰، ۷۰۰؛ اعداد مهندسی و مسیرها جهت مستقل دارند.');
 for(const [label,cls,size] of [['عنوان صفحه','dm-type-title','24px'],['عنوان ماژول','dm-type-module','20px'],['عنوان بخش','dm-type-section','16px'],['متن کنترل','dm-type-control','14px'],['متن جدول','dm-type-table','12–13px'],['توضیح جزئی','dm-caption','11–12px']]){const r=element('div','dm-type-row');r.append(element('span',cls,label),element('code','',size));typography.append(r)}
 const numeric=element('div','dm-example-code','Ø16 · 125.75 kg · C:\\Projects\\Example');numeric.dir='ltr';typography.append(numeric);
 const spacing=panel('فاصله، حاشیه و تراکم','شبکه ۴ پیکسلی؛ اندازه‌ها با بزرگ‌نمایی سیستم سازگارند.');const steps=element('div','dm-steps');for(const n of [4,8,12,16,20,24,32,40,48]){const s=element('div','dm-step');const bar=element('span','');bar.style.inlineSize=n+'px';s.append(bar,element('code','',String(n)));steps.append(s)}spacing.append(steps);
 const foundation=element('div','dm-stack');foundation.append(colors,typography,spacing);
 const controls=element('div','dm-stack');
 const buttons=panel('دکمه‌ها و عملیات','عملیات اصلی، ثانویه، کم‌اهمیت، خطرناک و وضعیت غیرفعال/در حال پردازش.');
 buttons.append(row(button('ثبت نمونه',{variant:'primary',iconName:'tick',onClick:()=>notify('عملیات نمونه انجام شد.')}),button('خروجی نمونه',{iconName:'download',onClick:()=>notify('این فقط نمونه دکمه خروجی است.')}),button('جزئیات',{variant:'ghost',onClick:()=>notify('دکمه جزئیات نمونه')}),button('حذف نمونه',{variant:'danger',iconName:'trash',onClick:()=>overlay({title:'تأیید حذف نمونه',body:'هیچ داده واقعی حذف نمی‌شود.',onConfirm:()=>notify('تأیید نمونه ثبت شد.')})})),row(button('کوچک',{size:'sm',onClick:()=>notify('دکمه کوچک')}),button('معمولی',{onClick:()=>notify('دکمه معمولی')}),button('بزرگ',{size:'lg',onClick:()=>notify('دکمه بزرگ')}),button('غیرفعال',{disabled:true}),button('در حال پردازش',{busy:true}),iconButton('جستجوی نمونه','search',()=>notify('آیکون جستجو انتخاب شد.'))));
 const forms=panel('فیلدها، انتخاب و اعتبارسنجی','فیلد فارسی، عدد لاتین، انتخاب، تاریخ، توضیح و پیام خطای مرتبط.');
 const form=element('form','dm-form');form.noValidate=true;const grid=element('div','dm-form-grid');
 const name=field({label:'عنوان نمونه',required:true,placeholder:'عنوان را وارد کنید',help:'فیلد آموزشی الزامی'});
 const qty=field({label:'مقدار نمونه',type:'number',value:'12.50',ltr:true,help:'واحد نمونه: کیلوگرم'});qty.control.step='0.01';qty.control.min='0';
 const select=field({label:'نوع نمونه',type:'select',options:[{label:'انتخاب کنید',value:''},{label:'نوع الف',value:'a'},{label:'نوع ب',value:'b'}],required:true});
 const date=field({label:'تاریخ نمونه (میلادی)',type:'date',ltr:true});
 const desc=field({label:'توضیحات نمونه',type:'textarea',placeholder:'توضیح کوتاه'});
 const disabled=field({label:'شناسه فقط‌خواندنی',value:'DEMO-001',disabled:true,ltr:true});
 for(const x of [name,qty,select,date,desc,disabled])grid.append(x.element);
 const check=choice('گزینه نمونه فعال',{checked:true}),ra=choice('نمای معمولی',{type:'radio',name:'demo-mode',checked:true}),rb=choice('نمای متراکم',{type:'radio',name:'demo-mode'});
 form.append(grid,row(check.element,ra.element,rb.element));
 const submit=button('بررسی فرم نمونه',{variant:'primary'});submit.type='submit';form.append(row(submit,button('پاک کردن خطاها',{onClick:()=>[name,qty,select].forEach(x=>x.setError())})));
 form.addEventListener('submit',e=>{e.preventDefault();const issues=[[name,!name.control.value.trim()?'عنوان الزامی است.':''],[qty,qty.control.validity.badInput||qty.control.value!==''&&!qty.control.validity.valid?'مقدار عددی معتبر وارد کنید.':''],[select,!select.control.value?'نوع نمونه را انتخاب کنید.':'']];issues.forEach(([x,msg])=>x.setError(msg));const first=issues.find(x=>x[1]);if(first)first[0].control.focus();else notify('فرم نمونه معتبر است؛ ذخیره عملیاتی انجام نشد.')});forms.append(form);
 const icons=panel('آیکون‌ها','Lucide؛ آیکون تزئینی از فناوری کمکی پنهان و دکمه آیکونی دارای نام قابل دسترس است.');const iconGrid=element('div','dm-icon-grid');for(const id of iconNames){const cell=element('div','dm-icon-sample');cell.append(icon(id),element('code','',id));iconGrid.append(cell)}icons.append(iconGrid);
 controls.append(buttons,forms,icons);
 const data=element('div','dm-stack');const table=panel('جدول و فهرست داده','داده آموزشی؛ جستجو، مرتب‌سازی ستون‌ها، نمایش وضعیت و جزئیات داخلی.');
 const rows=[{id:'D-001',title:'نمونه الف',qty:12.5,status:'در انتظار',tone:'warning'},{id:'D-002',title:'نمونه ب',qty:24,status:'تکمیل',tone:'success'},{id:'D-003',title:'نمونه ج',qty:6,status:'متوقف',tone:'danger'},{id:'D-004',title:'نمونه د',qty:18,status:'در حال بررسی',tone:'info'}];
 table.append(dataTable({caption:'جدول داده آموزشی',rows,columns:[{key:'id',label:'شناسه',ltr:true,sortable:true},{key:'title',label:'عنوان',sortable:true},{key:'qty',label:'مقدار (kg)',ltr:true,sortable:true},{key:'status',label:'وضعیت',sortable:true,render:(v,r)=>badge(v,r.tone)}],onRowAction:r=>overlay({title:'جزئیات '+r.title,body:'شناسه نمونه: '+r.id+' | مقدار: '+r.qty+' kg',drawer:true,confirmLabel:'متوجه شدم'})}));
 const statuses=panel('وضعیت‌ها و پیشرفت','رنگ و متن هم‌زمان برای تفکیک وضعیت؛ نوار پیشرفت فقط برای مقادیر معتبر.');
 statuses.append(row(badge('خنثی'),badge('موفق','success'),badge('هشدار','warning'),badge('خطا','danger'),badge('اطلاع','info')),progress(64,'پیشرفت آموزشی'),progress(100,'نمونه تکمیل‌شده'));
 const chart=panel('الگوی نمودار','صرفاً داده آموزشی؛ ۳ مقدار هم‌واحد و بدون اتصال به داشبورد واقعی.');const bars=element('div','dm-chart');for(const [i,[label,value]] of [['نمونه الف',24],['نمونه ب',18],['نمونه ج',12]].entries()){const line=element('div','dm-chart-row'),track=element('div','dm-chart-track'),bar=element('span','dm-chart-bar');bar.style.inlineSize=(value/30*100)+'%';bar.style.backgroundColor='var(--dm-chart-'+(i+1)+')';bar.setAttribute('aria-hidden','true');track.append(bar);line.append(element('span','',label),track,element('strong','',fa(value)+' kg'));bars.append(line)}chart.append(bars,paragraph('مقیاس نمونه: ۰ تا ۳۰ کیلوگرم؛ نمودارهای واقعی و Chart.js در فاز شش.'));
 data.append(table,statuses,chart);
 const feedback=element('div','dm-stack');const messages=panel('پیام‌ها و بازخورد','بازخورد داخل پنل، بدون بازکردن پنجره مستقل.');
 messages.append(alertBox('ثبت نمونه موفق','عملیات آموزشی پایان یافت.','success'),alertBox('نیاز به بررسی','ورودی نمونه را کنترل کنید.','warning'),alertBox('خطای نمونه','هیچ داده‌ای تغییر نکرده است.','danger'),alertBox('راهنما','اطلاعات تکمیلی در همین فضای کاری.','info'));
 const overlays=panel('دیالوگ و پنل کشویی','حفظ تمرکز، بستن با Escape و تأیید داخلی.');
 overlays.append(row(button('باز کردن دیالوگ',{onClick:()=>overlay({title:'دیالوگ نمونه',body:'این پنجره درون همان برنامه است.',onConfirm:()=>notify('دیالوگ نمونه تأیید شد.')})}),button('باز کردن پنل جزئیات',{onClick:()=>overlay({title:'جزئیات نمونه',body:paragraph('پنل کشویی از سمت چپ فضای RTL باز می‌شود؛ بدون پنجره جدید سیستم‌عامل.'),drawer:true,onConfirm:()=>notify('پنل نمونه تأیید شد.')})}),button('نمایش پیام',{onClick:()=>notify('این یک اعلان داخلی نمونه است.')})));
 const states=panel('حالت‌های بارگذاری، خالی و خطا','عدم نمایش داده ساختگی در نبود داده.');const stateGrid=element('div','dm-state-grid');stateGrid.append(stateView('empty',{message:'هنوز داده‌ای ثبت نشده است.'}),stateView('loading',{message:'نمونه حالت در انتظار پاسخ'}),stateView('error',{message:'نمونه خطای اتصال',actionLabel:'تلاش مجدد',onAction:()=>notify('تلاش مجدد نمونه؛ سرویس واقعی متصل نیست.')}));states.append(stateGrid);feedback.append(messages,overlays,states);
 page.append(tabs([{label:'مبانی طراحی',content:foundation},{label:'دکمه‌ها و فرم‌ها',content:controls},{label:'جدول و نمودار',content:data},{label:'بازخورد و پنل‌ها',content:feedback}]));
 return page;
}
