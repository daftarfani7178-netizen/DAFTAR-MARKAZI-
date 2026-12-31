
export const GROUPS=Object.freeze({wall:'سفت‌کاری و تیغه‌چینی',finish:'نازک‌کاری',mechanical:'تأسیسات مکانیکی',electrical:'تأسیسات برقی'});
const f=(key,label,unit,optional=false)=>({key,label,unit,optional});
const L=f('length','طول واقعی','m'), H=f('height','ارتفاع','m'), W=f('width','عرض','m'), T=f('thickness','ضخامت','m'), A=f('area','سطح ناخالص','m²'), D=f('deduct','کسورات هندسی بدون همپوشانی','m²',true), N=f('count','تعداد','عدد'), rate=f('rate','مصرف مستند به ازای واحد','kg/m²'), waste=f('waste','پرت فرضی خرید','٪',true);
const methods={
 wall:[L,H,T,D,f('blockLength','طول مدول بلوک با بند','m'),f('blockHeight','ارتفاع مدول بلوک با بند','m'),waste],
 room:[L,W,H,D,f('doorWidth','عرض در قابل کسر از قرنیز','m',true)],
 area:[A,D], layer:[A,D,T], material:[A,D,rate,waste],
 paint:[A,D,f('coats','تعداد دست','عدد'),f('coverage','پوشش مستند هر لیتر در یک دست','m²/L'),waste],
 tile:[A,D,f('pieceArea','مساحت مدول قطعه','m²'),waste],
 line:[L], volume:[L,W,H], count:[N], weight:[L,f('mass','جرم واحد مستند','kg/m'),waste],
 pipe:[L,f('diameter','قطر خارجی واقعی','m'),f('insulation','ضخامت عایق','m',true)],
 duct:[L,W,H,T,f('density','چگالی ورق','kg/m³'),waste],
 roundDuct:[L,f('diameter','قطر خارجی','m'),T,f('density','چگالی ورق','kg/m³'),waste],
 wire:[L,f('vertical','طول قائم خارج از مسیر افقی','m',true),f('conductors','تعداد هادی مستقل یا کابل مستقل','عدد'),f('extra','اضافه‌طول هر هادی / کابل','m',true),waste],
 roll:[A,D,f('coverage','پوشش مفید هر رول یا بسته پس از همپوشانی','m²'),waste],
 support:[L,f('spacing','حداکثر فاصله مصوب بین ساپورت‌ها','m'),f('mass','جرم هر ساپورت','kg',true)],
 masonryJoints:[A,D,T,f('blockLength','طول واقعی قطعه بدون بند','m'),f('blockHeight','ارتفاع واقعی قطعه بدون بند','m'),f('headJoint','ضخامت بند قائم','m',true),f('bedJoint','ضخامت بند افقی','m',true),waste],
 ceilingGrid:[L,W,f('primarySpacing','حداکثر فاصله پروفیل باربر طبق طرح','m'),f('secondarySpacing','حداکثر فاصله پروفیل پانل‌خور طبق طرح','m'),f('hangerSpacing','حداکثر فاصله آویز طبق طرح','m'),f('primaryEdge','فاصله اولین و آخرین محور باربر از لبه','m',true),f('secondaryEdge','فاصله اولین و آخرین محور پانل‌خور از لبه','m',true),f('hangerEdge','فاصله آویز انتهایی از لبه','m',true),f('hangerLength','طول واقعی هر آویز','m'),f('pieceArea','مساحت مفید هر پنل','m²'),waste],
 cove:[L,W,H], core:[N,f('diameter','قطر واقعی سوراخ','m'),f('depth','عمق سوراخ','m')],
 layered:[A,D,f('layers','تعداد لایه','عدد'),f('coverage','پوشش مفید هر رول پس از همپوشانی','m²'),waste],
 dowel:[N,f('length','طول هر قطعه','m'),f('mass','جرم واحد طول مستند','kg/m'),waste],
 mix:[f('volume','حجم عملیات یا مخلوط','m³'),f('rate','مصرف مستند به ازای حجم','kg/m³'),waste],
 trench:[L,f('width','عرض خالص داخلی ترنچ','m'),f('height','ارتفاع دیوار داخلی','m'),f('thickness','ضخامت هر دیواره','m'),f('baseThickness','ضخامت کف زیر دو دیواره و فضای داخلی','m')],
 slope:[L,W,f('startThickness','ضخامت ابتدای مسیر','m',true),f('endThickness','ضخامت انتهای مسیر','m',true)],
 strip:[L,W,T],
 reveal:[W,H,f('depth','عمق بغل بازشو','m'),f('horizontal','تعداد لبه افقی (۰ تا ۲)','عدد',true),f('verticalEdges','تعداد لبه قائم (۰ تا ۲)','عدد',true)], frame:[W,H,f('horizontal','تعداد لبه افقی (۰ تا ۲)','عدد',true),f('verticalEdges','تعداد لبه قائم (۰ تا ۲)','عدد',true),f('mass','جرم واحد طول','kg/m',true)], stairs:[N,W,f('tread','کف پله','m'),f('riser','ارتفاع پیشانی','m')], grout:[A,D,f('tileLength','طول واقعی قطعه','m'),f('tileWidth','عرض واقعی قطعه','m'),f('joint','عرض بند','m'),f('depth','عمق پرشده بند','m'),f('density','چگالی مؤثر ملات','kg/m³'),waste], roundElbow:[f('diameter','قطر خارجی کانال','m'),f('radius','شعاع محور خم','m'),f('angle','زاویه خم (درجه)','deg'),T,f('density','چگالی ورق','kg/m³'),waste], manualPayment:[f('quantity','مقدار پرداخت مستند','m²',true)], manualMass:[f('quantity','وزن ثبت‌شده','kg'),f('orderQuantity','وزن سفارش ثبت‌شده','kg',true)], measuredWall:[A,D,T], measuredRoom:[A,D,f('perimeter','محیط واقعی دیوارهای پیرامون','m'),H,f('wallDeduct','کسورات دیوار','m²',true),f('doorWidth','عرض در قابل کسر','m',true)], transition:[f('startWidth','عرض ابتدا','m'),f('startHeight','ارتفاع ابتدا','m'),f('endWidth','عرض انتها','m'),f('endHeight','ارتفاع انتها','m'),L,T,f('density','چگالی ورق','kg/m³'),waste]
};
export const CATALOG=Object.freeze([
 ...[['wall','wall','دیوارچینی آجر'],['wall','wall','بلوک سیمانی'],['wall','wall','بلوک سفالی'],['wall','wall','بلوک AAC / هبلکس'],['wall','wall','بلوک لیکا'],['wall','layer','دیوار سنگی یا لایه مستقل'],['wall','area','دیوار خشک — سطح پوشش'],['wall','material','ملات / چسب با نرخ مستند'],['wall','weight','میلگرد بستر'],['wall','weight','وال‌پست و وادار'],['wall','line','نعل درگاه و درز اجرایی'],['wall','count','بست و اتصال'],['wall','area','بازشو'],['wall','layer','عایق میان دیوار'],['wall','volume','ترنچ ماسونری / بلوکاژ (هر لایه)'],
 ['finish','room','متره فضا و اتاق مستطیلی'],['finish','layer','زیرسازی کف / شیب‌بندی با ضخامت یکنواخت'],['finish','tile','کاشی، سرامیک، سنگ و موزاییک'],['finish','roll','پارکت، لمینت و کف‌پوش بسته‌ای'],['finish','material','اپوکسی، هاردنر و چسب کاشی'],['finish','line','قرنیز و آب‌چکان'],['finish','material','گچ، بتونه، بندکشی با نرخ مستند'],['finish','layer','اندود سیمانی و ملات'],['finish','paint','رنگ دیوار و سقف'],['finish','area','گچ سقف، نما و سقف کاذب — سطح'],['finish','tile','پنل سقف کاذب / دیوارپوش'],['finish','support','آویز / ساپورت در مسیر مستقیم'],['finish','weight','زیرسازی فلزی نما و پیش‌فریم'],['finish','roll','ایزوگام و عایق رولی'],['finish','layer','عایق حرارتی و صوتی'],['finish','count','در، پنجره، یراق و کرگیری'],['finish','line','کاتر زنی و درزبندی'],['finish','area','سطوح پله و نمای شیشه‌ای'],
 ['mechanical','pipe','لوله آب سرد، گرم و برگشت'],['mechanical','pipe','فاضلاب، ونت و آب باران'],['mechanical','pipe','گاز، آتش‌نشانی، گرمایش و سرمایش'],['mechanical','duct','کانال چهارگوش مستقیم'],['mechanical','roundDuct','کانال گرد مستقیم'],['mechanical','line','کانال انعطاف‌پذیر / رایزر'],['mechanical','count','اتصالات، شیرآلات و دمپر'],['mechanical','count','پمپ، فن، مخزن و تجهیزات بهداشتی'],['mechanical','support','بست و ساپورت مسیر مستقیم'],['mechanical','area','عایق کانال / سطح هوابندی'],['mechanical','count','غلاف و دودبندی عبور تأسیسات'],
 ['electrical','wire','سیم روشنایی، پریز و ارت'],['electrical','wire','کابل قدرت، فرمان و جریان ضعیف'],['electrical','line','لوله برق PVC، فلزی و خرطومی'],['electrical','line','سینی، نردبان کابل و ترانکینگ'],['electrical','line','رایزر برق'],['electrical','count','کلید، پریز، چراغ و تابلو'],['electrical','count','اعلام حریق، شبکه، تلفن و دوربین'],['electrical','count','اتصالات، کابلشو، گلند و جعبه تقسیم'],['electrical','support','ساپورت سینی در مسیر مستقیم'],
 ['wall','masonryJoints','ملات بندهای کامل دیوارچینی مدولار'],['wall','trench','ترنچ ماسونری مستقیم — دو دیواره و کف'],['wall','dowel','داول و قطعات تقویتی با تعداد مصوب'],['wall','strip','نوار پلی‌استایرن و جداساز درز'],['wall','volume','بلوکاژ — لایه مستقل مصالح'],
 ['finish','ceilingGrid','زیرسازی سقف کاذب دوطرفه مستطیلی'],['finish','cove','ماهیچه‌کشی با مقطع مثلثی'],['finish','core','کرگیری — تعداد و حجم هندسی سوراخ'],['finish','layered','عایق رولی چندلایه با همپوشانی'],['finish','mix','الیاف و افزودنی کف صنعتی با نرخ مستند'],['finish','slope','شیب‌بندی مستطیلی با تغییر خطی ضخامت'],['finish','strip','کاتر زنی و شیار — طول و حجم هندسی'],['finish','material','پرایمر عایق و سخت‌کننده کف'],['finish','area','رابیتس یا مش پوشش — سطح خالص'],['finish','layer','لایه ملات محافظ عایق'],['mechanical','layer','ملات یا ماده دودبند روی رابیتس'],['mechanical','dowel','میلگرد ساپورت کف داکت'],['mechanical','area','رابیتس کف داکت'],['wall','measuredWall','دیوار نامنظم با سطح ناخالص و کسورات واقعی'],['finish','measuredRoom','فضای نامنظم با محیط و سطح واقعی'],['mechanical','transition','تبدیل کانال چهارگوش هم‌محور'],['electrical','line','طول واقعی هادی‌های مستقل شبکه'],['mechanical','line','مسیر واقعی مکانیکی شبکه'],['electrical','line','مسیر واقعی برقی شبکه'],['mechanical','count','تعداد تجهیزات از نقشه'],['electrical','count','تعداد تجهیزات برقی از نقشه'],['finish','count','تعداد عناصر معماری از نقشه'],['wall','count','تعداد اجزای سفت‌کاری از نقشه'],['wall','weight','وزن مصالح سازه مرجع — طول و جرم واحد'],['wall','manualMass','وزن ثبت‌شده میلگرد از کتابخانه سازه'],['wall','reveal','بغل بازشو و سطح برگشت دیوار'],['wall','volume','نعل درگاه منشوری'],['wall','layer','لایه‌های دیوار دوجداره — هر لایه'],['finish','grout','بندکشی کاشی و سرامیک — مدل مدولار'],['finish','stairs','کف و پیشانی پله‌های هم‌اندازه'],['finish','frame','چهارچوب در و پنجره'],['finish','tile','نمای خشک / کامپوزیت — تعداد پنل نظری'],['finish','tile','نمای آجری — قطعه مدولار'],['finish','area','کاغذ دیواری و پوشش رولی — سطح خالص'],['finish','roll','رول پوشش با سطح مفید تأییدشده'],['finish','frame','کلاف چوبی یا فلزی کابینت و کمد'],['finish','weight','نرده و دست‌انداز'],['finish','material','قیر و چسب عایق با نرخ مصوب'],['finish','reveal','کاشی یا سنگ دور بازشو'],['mechanical','roundElbow','زانوی گرد کانال با شعاع محور معلوم'],['mechanical','count','زانو، سه‌راهی، تبدیل و فلنج تأییدشده'],['mechanical','line','لوله مدفون و مسیر ترانشه'],['mechanical','volume','حجم لایه ترانشه یا غلاف منشوری'],['electrical','count','دتکتور، شستی، آژیر و روشنایی اضطراری'],['electrical','count','تجهیزات ارت و سرکابل'],['electrical','line','کابل شبکه / دوربین هر لینک مستقل'],['wall','manualPayment','مقدار پرداخت سطح طبق قاعده ثبت‌شده']].map(([group,method,label],i)=>Object.freeze({id:'item-'+(i+1),group,method,label,fields:methods[method]}))
]);
export function itemOf(id){const item=CATALOG.find(x=>x.id===id);if(!item)throw Error('آیتم نامعتبر');return item}
export function number(value,label,optional=false){
 const s=String(value??'').trim().replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace('٫','.');
 if(optional&&!s)return 0;
 if(!/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s))throw Error(label+' باید عدد غیرمنفی باشد');
 const n=Number(s);if(!Number.isFinite(n)||n>1e9||(!optional&&n<=0))throw Error(label+' خارج از محدوده است');return n;
}
export function calculate(id,raw){
 const item=itemOf(id),d={};for(const field of item.fields){const n=number(raw?.[field.key],field.label,field.optional);if(field.unit==='عدد'&&!Number.isSafeInteger(n))throw Error(field.label+' باید صحیح باشد');d[field.key]=n}
 if((d.waste??0)>100)throw Error('پرت باید بین صفر و ۱۰۰ درصد باشد');
 const rows=[];const add=(label,unit,value,kind='geometry')=>{if(!Number.isFinite(value)||value<0)throw Error('نتیجه نامعتبر');rows.push({label,unit,value,kind})};
 const net=(gross,deduct=0)=>{if(deduct>gross)throw Error('کسورات بیشتر از سطح ناخالص است');add('سطح ناخالص','m²',gross);add('سطح کسورات','m²',deduct);return gross-deduct};
 const order=(label,unit,value,integer=false)=>{add(label+' نظری',unit,value,'consumption');const q=value*(1+(d.waste??0)/100);add('پرت '+label,unit,q-value,'waste');add('سفارش '+label,unit,integer?Math.ceil(q):q,'order')};
 const {length:l,height:h,width:w,thickness:t,area:a,deduct=0,diameter:dia,insulation:i}=d;
 switch(item.method){
 case 'wall':{const n=net(l*h,deduct);add('سطح خالص دیوار','m²',n,'net');add('حجم خالص دیوار','m³',n*t,'net');add('سطح دو وجه بدون بغل بازشو','m²',2*n);order('قطعه مدولار تقریبی','عدد',n/(d.blockLength*d.blockHeight),true);break}
 case 'room':{const p=2*(l+w),n=net(p*h,deduct);if(d.doorWidth>p)throw Error('عرض در از محیط بیشتر است');add('کف و سقف تخت (هرکدام)','m²',l*w);add('محیط','m',p);add('سطح خالص دیوارها','m²',n,'net');add('قرنیز خالص','m',p-d.doorWidth,'net');break}
 case 'area':case 'layer':case 'material':case 'paint':case 'tile':case 'roll':{const n=net(a,deduct);add('سطح خالص','m²',n,'net');if(item.method==='layer')add('حجم خالص','m³',n*t,'net');if(item.method==='material')order('مصالح','kg',n*d.rate);if(item.method==='paint')order('رنگ','L',n*d.coats/d.coverage);if(item.method==='tile')order('قطعه مدولار تقریبی','عدد',n/d.pieceArea,true);if(item.method==='roll')order('بسته یا رول تقریبی','عدد',n/d.coverage,true);break}
 case 'line':add('طول','m',l);break;
 case 'volume':add('حجم','m³',l*w*h);break;
 case 'count':add('تعداد','عدد',d.count);break;
 case 'weight':add('طول','m',l);order('جرم','kg',l*d.mass);break;
 case 'pipe':add('طول لوله','m',l);add('سطح خارجی لوله','m²',Math.PI*dia*l);if(i){add('حجم عایق حلقوی','m³',Math.PI*((dia/2+i)**2-(dia/2)**2)*l);add('سطح خارجی عایق','m²',Math.PI*(dia+2*i)*l)}break;
 case 'duct':case 'roundDuct':{const s=(item.method==='duct'?2*(w+h):Math.PI*dia)*l;add('طول مسیر','m',l);add('سطح ورق بدون درز و فلنج','m²',s);order('جرم ورق نظری','kg',s*t*d.density);break}
 case 'wire':{const path=l+d.vertical;add('طول مسیر','m',path);order('هادی یا کابل مستقل','m',(path+d.extra)*d.conductors);break}
 case 'support':{const n=Math.ceil(l/d.spacing)+1;add('تعداد نظری با فرض ساپورت در دو انتها','عدد',n,'consumption');if(d.mass)add('جرم نظری ساپورت','kg',n*d.mass,'consumption');break}
 case 'masonryJoints':{const n=net(a,deduct),mod=(d.blockLength+d.headJoint)*(d.blockHeight+d.bedJoint),pieces=n/mod;add('حجم هندسی خالص دیوار','m³',n*t,'net');order('قطعه مدولار تقریبی','عدد',pieces,true);add('حجم ملات بند کامل در تمام ضخامت','m³',Math.max(0,n*t-pieces*d.blockLength*d.blockHeight*t),'consumption');break}
 case 'ceilingGrid':{const stations=(span,edge,spacing)=>{if(2*edge>span)throw Error('فاصله از لبه بیش از نیم دهانه است');const x=(span-2*edge)/spacing;return Math.ceil(Math.max(0,x-1e-12*Math.max(1,x)))+1};const primary=stations(w,d.primaryEdge,d.primarySpacing),secondary=stations(l,d.secondaryEdge,d.secondarySpacing),hangers=primary*stations(l,d.hangerEdge,d.hangerSpacing);add('سطح سقف تخت','m²',l*w);add('طول پروفیل باربر','m',primary*l,'consumption');add('طول پروفیل پانل‌خور','m',secondary*w,'consumption');add('تعداد آویز','عدد',hangers,'consumption');add('طول کل آویزها','m',hangers*d.hangerLength,'consumption');add('پروفیل پیرامونی','m',2*(l+w),'consumption');order('پنل تقریبی','عدد',l*w/d.pieceArea,true);break}
 case 'cove':add('طول ماهیچه','m',l);add('حجم مقطع مثلثی','m³',l*w*h/2);break;
 case 'core':add('تعداد سوراخ','عدد',d.count);add('حجم استوانه‌ای سوراخ‌ها','m³',Math.PI*dia**2/4*d.depth*d.count);break;
 case 'layered':{const n=net(a,deduct);add('سطح خالص','m²',n,'net');add('سطح مجموع لایه‌ها','m²',n*d.layers,'consumption');order('رول تقریبی','عدد',n*d.layers/d.coverage,true);break}
 case 'dowel':add('تعداد قطعات','عدد',d.count);add('طول مجموع قطعات','m',l*d.count);order('جرم قطعات','kg',l*d.count*d.mass);break;
 case 'mix':add('حجم عملیات','m³',d.volume);order('مصالح','kg',d.volume*d.rate);break;
 case 'trench':add('طول ترنچ','m',l);add('حجم دو دیواره بدون دیوار انتهایی','m³',2*l*h*t);add('حجم کف زیر دیواره‌ها','m³',l*(w+2*t)*d.baseThickness);add('سطح بدنه داخلی دو طرف','m²',2*l*h);add('سطح خالص کف داخلی','m²',l*w);break;
 case 'slope':if(d.startThickness===0&&d.endThickness===0)throw Error('ضخامت ابتدا و انتها نمی‌توانند هر دو صفر باشند');add('سطح افقی','m²',l*w);add('حجم شیب‌بندی خطی','m³',l*w*(d.startThickness+d.endThickness)/2);add('سطح شیبدار','m²',Math.hypot(l,d.endThickness-d.startThickness)*w);break;
 case 'strip':add('طول نوار یا شیار','m',l);add('سطح مقطع در پلان','m²',l*w);add('حجم هندسی','m³',l*w*t);break;
 case 'measuredWall':{const n=net(a,deduct);add('سطح خالص دیوار','m²',n,'net');add('حجم خالص دیوار','m³',n*t,'net');break}
 case 'measuredRoom':{const n=net(a,deduct),gross=d.perimeter*h;if(d.wallDeduct>gross||d.doorWidth>d.perimeter)throw Error('کسورات فضا نامعتبر');add('کف و سقف تخت (هرکدام)','m²',n,'net');add('محیط خارجی','m',d.perimeter);add('سطح ناخالص دیوار','m²',gross);add('سطح خالص دیوار','m²',gross-d.wallDeduct,'net');add('قرنیز خالص','m',d.perimeter-d.doorWidth,'net');break}
 case 'transition':{const x=Math.hypot(l,(d.endHeight-d.startHeight)/2),y=Math.hypot(l,(d.endWidth-d.startWidth)/2),s=(d.startWidth+d.endWidth)*x+(d.startHeight+d.endHeight)*y;add('سطح گسترده بدون درز و فلنج','m²',s);order('جرم ورق','kg',s*t*d.density);break}
 case 'reveal':if(d.horizontal>2||d.verticalEdges>2)throw Error('تعداد لبه باید ۰ تا ۲ باشد');add('سطح بغل بازشو','m²',(w*d.horizontal+h*d.verticalEdges)*d.depth);break;
 case 'frame':if(d.horizontal>2||d.verticalEdges>2)throw Error('تعداد لبه باید ۰ تا ۲ باشد');{const n=w*d.horizontal+h*d.verticalEdges;add('طول چهارچوب','m',n);if(d.mass)add('جرم چهارچوب','kg',n*d.mass,'consumption')}break;
 case 'stairs':add('سطح کف پله','m²',d.count*w*d.tread);add('سطح پیشانی','m²',d.count*w*d.riser);break;
 case 'grout':{const n=net(a,deduct),module=(d.tileLength+d.joint)*(d.tileWidth+d.joint),fraction=1-d.tileLength*d.tileWidth/module;add('حجم بند نظری','m³',n*fraction*d.depth,'consumption');order('ملات بند', 'kg',n*fraction*d.depth*d.density);break}
 case 'roundElbow':{if(d.angle>360||d.radius<=dia/2)throw Error('شعاع یا زاویه خم نامعتبر');const path=d.radius*d.angle*Math.PI/180,s=Math.PI*dia*path;add('طول محور خم','m',path);add('سطح نظری خم گرد بدون درز','m²',s);order('جرم ورق','kg',s*t*d.density);break}
 case 'manualPayment':add('مقدار پرداخت مستند','m²',d.quantity,'payment');break;
 case 'manualMass':if(d.orderQuantity&&d.orderQuantity<d.quantity)throw Error('وزن سفارش کمتر از مقدار خالص');add('وزن خالص ثبت‌شده','kg',d.quantity,'net');if(d.orderQuantity)add('وزن سفارش ثبت‌شده','kg',d.orderQuantity,'order');break;
 default:throw Error('روش نامعتبر')
 }
 return {inputs:d,rows};
}
export const STORAGE_KEY='daftar-markazi.total-takeoff.v1';
export const empty=()=>({version:1,records:[],draft:null,batchDraft:null,profiles:[],advancedDraft:null,advancedJobs:[]});
const str=(v,max=300)=>String(v??'').trim().slice(0,max);
const qtyUnits=['m','m²','m³','kg','L','عدد','بسته','رول'];
export function cleanProfile(raw){
 const item=itemOf(raw.item),name=str(raw.name),reference=str(raw.reference),id=str(raw.id,80),version=Number(raw.version);
 if(!id||!name||!reference||!Number.isSafeInteger(version)||version<1)throw Error('نام، مرجع و نسخه سیستم الزامی است');
 const inputs={};for(const f of item.fields)if(raw.inputs?.[f.key]!==undefined&&String(raw.inputs[f.key]).trim()!=='')inputs[f.key]=String(number(raw.inputs[f.key],f.label,f.optional));
 const entries=(a,rule)=>{if(!Array.isArray(a)||a.length>30)throw Error('حداکثر ۳۰ جزء یا قاعده');return a.map(r=>{const label=str(r.label),basis=str(r.basis),unit=str(r.unit,20),source=str(r.source||reference),rate=number(r.rate,'ضریب'),waste=rule?0:number(r.waste,'پرت',true);if(!label||!basis||!qtyUnits.includes(unit)||!source||waste>100)throw Error('مشخصات جزء یا قاعده نامعتبر');return {label,basis,unit,source,rate,waste}})};
 return {id,item:item.id,name,reference,version,inputs,components:entries(raw.components??[],false),rules:entries(raw.rules??[],true)};
}
export function putProfile(state,raw){const p=cleanProfile(raw);if(new Set([...p.components.map(x=>'c:'+x.label),...p.rules.map(x=>'r:'+x.label)]).size!==p.components.length+p.rules.length)throw Error('شرح جزء یا ردیف پرداخت تکراری است');if(state.profiles.some(x=>x.id===p.id&&x.version===p.version))throw Error('نسخه تکراری');if(state.profiles.length>=1000)throw Error('ظرفیت بانک پر است');return {...state,profiles:[...state.profiles,p]}}
export function applyProfile(raw,profile){const p=cleanProfile(profile),d=cleanDraft(raw);if(d.item!==p.item)throw Error('سیستم نامتناسب');for(const [k,v] of Object.entries(p.inputs)){d.inputs[k]=v;d.sources=d.sources.filter(x=>x.target!==k);delete d.formulas[k]}d.profile=p;d.specification=p.name;return d}
// Field semantics are explicit: dimensions use one entity, routes may sum
// lengths, surface/deductions use actual area. No CAD inference for rates.
export function cadFieldMode(item,key){
 const f=item.fields.find(x=>x.key===key);if(!f)return null;
 if(f.unit==='m²'&&['area','deduct','wallDeduct'].includes(key))return 'area';
 if(f.unit==='عدد'&&key==='count'&&item.method==='count')return 'blocks';
 if(f.unit==='m'&&['length','width','height','perimeter','vertical','doorWidth','depth','startWidth','startHeight','endWidth','endHeight'].includes(key))return key==='length'&&item.method==='dowel'?null:'length';
 return null;
}
export const singleCadDimension=key=>!['area','deduct','wallDeduct','length','perimeter','vertical','doorWidth','count'].includes(key);
export function contextualCadSource(item,target,raw){
 const mode=cadFieldMode(item,target);
 if(!mode||raw?.mode!==mode)throw Error('مرجع CAD نامعتبر است');
 if(mode==='blocks'){
  if(raw.kind!=='cad-specialized'||!Array.isArray(raw.items)||raw.items.length<1||raw.items.length>512||raw.items.some(x=>!x||typeof x.handle!=='string'||typeof x.name!=='string'))throw Error('بلوک معتبر برای شمارش انتخاب نشده است');
  return {...raw,kind:'cad',unit:'عدد',value:raw.items.length,handles:raw.items.map(x=>x.handle),parts:raw.items.map(x=>({type:'BLOCK',handle:x.handle,name:x.name,paths:x.paths}))};
 }
 if(raw.kind!=='cad')throw Error('نوع برداشت CAD معتبر نیست');
 if(singleCadDimension(target)&&(raw.handles?.length!==1||raw.parts?.length!==1||!['LINE','LINEAR_DIMENSION'].includes(raw.parts[0].type)))throw Error('برای این بعد فقط یک LINE یا اندازه خطی/هم‌راستا انتخاب کنید');
 return raw;
}
export function componentSuggestions(item){
 const map={wall:['ملات بنایی','چسب بلوک','سیمان','ماسه','میلگرد بستر','بست دیوار'],finish:['پرایمر','بتونه','گچ','ملات','چسب کاشی','پودر بندکشی','زیرلایه','رنگ','پیچ و اتصال'],mechanical:['زانو','سه‌راهی','تبدیل','شیر','فلنج','بست','ساپورت','عایق'],electrical:['لوله برق','جعبه تقسیم','گلند','کابلشو','بست','ساپورت','اتصال']};
 return map[item.group]||[];
}
function cleanComponents(raw){
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>30)throw Error('حداکثر ۳۰ جزء مستقل مجاز است');
 return raw.map(x=>({label:str(x?.label,180),basis:str(x?.basis,180),unit:str(x?.unit,20),rate:str(x?.rate,60),waste:str(x?.waste,60),source:str(x?.source,300)}));
}
export const CUT_SCOPES=Object.freeze({once:'یک بار',each:'هر تکرار والد',some:'چند تکرار مشخص',group:'کل گروه'});
function cleanCuts(raw){
 if(raw===undefined)return [];
 if(!Array.isArray(raw)||raw.length>500)throw Error('حداکثر ۵۰۰ کسری');
 return raw.map(c=>({id:str(c?.id,80),desc:str(c?.desc,300),area:str(c?.area,60),n:str(c?.n||'1',60),factor:str(c?.factor||'1',60),scope:str(c?.scope||'once',20),times:str(c?.times,60)}));
}
export function scopedDeduction(cuts,n){
 const seen=new Set();let total=0;
 for(const c of cuts){
  if(!c.id||seen.has(c.id)||!c.desc||!Object.hasOwn(CUT_SCOPES,c.scope))throw Error('شناسه، شرح یا دامنه کسری نامعتبر است');
  seen.add(c.id);const a=number(c.area,'سطح کسری'),count=number(c.n,'تعداد کسری'),factor=number(c.factor,'ضریب کسری'),times=c.scope==='each'?n:c.scope==='some'?number(c.times,'تکرار مشمول'):1;
  if(!Number.isSafeInteger(count)||!Number.isSafeInteger(times)||times>n)throw Error('تعداد کسری یا تکرار مشمول نامعتبر است');
  total+=a*count*factor*times;
 }
 if(!Number.isFinite(total))throw Error('مجموع کسورات نامعتبر است');
 return total;
}
function scaleRows(rows,factor){
 if(factor===1)return rows.slice();
 return rows.map(q=>{
  let value=q.value*factor;
  if(q.kind==='order'&&q.unit==='عدد'&&q.label.startsWith('سفارش ')){
   const label=q.label.slice('سفارش '.length),a=rows.find(x=>x.label===label+' نظری'&&x.kind==='consumption'),b=rows.find(x=>x.label==='پرت '+label&&x.kind==='waste');
   if(a&&b)value=Math.ceil((a.value+b.value)*factor);
  }
  if(!Number.isFinite(value)||value<0||q.unit==='عدد'&&['geometry','net','order'].includes(q.kind)&&!Number.isSafeInteger(value))throw Error('تعداد یا ضریب ترکیبی معتبر نیست');
  return {...q,value};
 });
}
export function calculateDraft(raw){const d=cleanDraft(raw),p=d.profile,n=number(d.identical||'1','تعداد مشابه'),f=number(d.coefficient||'1','ضریب');if(!Number.isSafeInteger(n))throw Error('تعداد مشابه باید صحیح باشد');const multiplier=n*f;if(!Number.isFinite(multiplier))throw Error('ضریب ترکیبی نامعتبر');const inputs={...d.inputs};if(d.scopedCuts.length){if(!Object.hasOwn(inputs,'deduct'))throw Error('این مدل کسری سطحی ندارد');if(number(inputs.deduct,'کسری مستقیم',true)!==0)throw Error('برای جلوگیری از کسر دوباره، کسری مستقیم را صفر کنید');inputs.deduct=scopedDeduction(d.scopedCuts,n)/multiplier;}const r=calculate(d.item,inputs),areaSource=d.sources.find(s=>s.target==='area'&&s.areaBasis==='net'),base=scaleRows(r.rows.map(q=>areaSource&&q.label==='سطح ناخالص'?{...q,label:'سطح برداشت خالص'}:areaSource&&q.label==='سطح کسورات'?{...q,label:'کسورات اضافی'}:q),multiplier),rows=[...base];for(const [type,list] of [['component',p?.components||[]],['payment',p?.rules||[]]])for(const x of list){const candidates=base.filter(q=>q.label===x.basis&&['geometry','net','consumption'].includes(q.kind));if(candidates.length!==1)throw Error('مبنای سیستم یافت نشد: '+x.basis);const q=candidates[0].value*x.rate;if(!Number.isFinite(q)||q<0)throw Error('مقدار سیستم نامعتبر');if(type==='payment')rows.push({label:x.label,unit:x.unit,value:q,kind:'payment'});else{rows.push({label:x.label+' نظری',unit:x.unit,value:q,kind:'consumption'},{label:'پرت '+x.label,unit:x.unit,value:q*x.waste/100,kind:'waste'},{label:'سفارش '+x.label,unit:x.unit,value:x.unit==='عدد'?Math.ceil(q*(1+x.waste/100)):q*(1+x.waste/100),kind:'order'})}}const seen=new Set((p?.components||[]).map(x=>x.label));
 for(const x of d.components){
  if(!x.label||!x.source||!qtyUnits.includes(x.unit)||seen.has(x.label)||rows.some(q=>q.label===x.label+' نظری'))throw Error('نام یکتا، واحد و مرجع مصرف جزء الزامی است');
  seen.add(x.label);
  const rate=number(x.rate,'مقدار / نرخ '+x.label),waste=number(x.waste,'پرت '+x.label,true);if(waste>100)throw Error('پرت بیش از ۱۰۰ درصد');
  const basis=x.basis==='__direct__'?1:(()=>{const candidates=rows.filter(q=>q.label===x.basis&&['geometry','net','consumption'].includes(q.kind));if(candidates.length!==1)throw Error('مبنای جزء یافت نشد: '+x.basis);return candidates[0].value})();
  const q=basis*rate,extra=q*waste/100,order=x.unit==='عدد'?Math.ceil(q+extra):q+extra;
  if(![q,extra,order].every(Number.isFinite)||x.basis==='__direct__'&&x.unit==='عدد'&&!Number.isSafeInteger(rate))throw Error('مقدار جزء معتبر نیست');
  rows.push({label:x.label+' نظری',unit:x.unit,value:q,kind:'consumption',source:x.source},{label:'پرت '+x.label,unit:x.unit,value:extra,kind:'waste',source:x.source},{label:'سفارش '+x.label,unit:x.unit,value:order,kind:'order',source:x.source});
 }
 return {...r,rows}}
export function sameProject(a,b){
 const x=a.dmProjectRef?.projectId,y=b.dmProjectRef?.projectId;
 return x||y?x===y:a.project?.trim()===b.project?.trim();
}
function checkProjectLinks(state,d){
 for(const s of d.sources||[])if(s.kind==='record'){
  const source=state.records.find(r=>r.id===s.sourceId);
  if(source&&!sameProject(d,source))throw Error('مرجع متعلق به پروژه دیگری است. مقدار را دستی وارد کنید یا مرجع همین پروژه را انتخاب کنید.');
 }
}
export function refreshLinks(state,record){checkProjectLinks(state,record);let d=cleanDraft({...record,editId:record.id});for(const s of d.sources){if(s.kind!=='record')continue;const source=state.records.find(r=>r.id===s.sourceId);if(!source||source.superseded)throw Error('منبع حذف یا جایگزین شده: '+s.sourceId);const matches=source.rows.map((q,i)=>({q,i})).filter(({q})=>q.label===s.label&&q.unit===s.unit&&(!s.rowKind||q.kind===s.rowKind));if(matches.length!==1)throw Error('مبنای مرجع حذف یا مبهم شده است');if(source.revision===s.revision)continue;if(s.target==='area'&&matches[0].q.kind==='net'&&(number(d.inputs.deduct,'کسورات',true)>0||d.scopedCuts.length))throw Error('پیش از تازه‌سازی مرجع خالص، کسورات فعال را بررسی کنید');d=linkGeometry(d,s.target,source,matches[0].i)}return d}
export function linkStatus(state,record){return (record.sources||[]).filter(s=>s.kind==='record').map(s=>({sourceId:s.sourceId,old:s.revision,current:state.records.find(r=>r.id===s.sourceId&&!r.superseded)?.revision??null,label:s.label,ambiguous:state.records.some(r=>r.id===s.sourceId&&!sameProject(record,r))||(state.records.find(r=>r.id===s.sourceId)?.rows||[]).filter(q=>q.label===s.label&&q.unit===s.unit&&(!s.rowKind||q.kind===s.rowKind)).length!==1})).filter(s=>s.current!==s.old||s.ambiguous)}

function sourcesOf(raw,item,inputs){
 const out=[];for(const s of (Array.isArray(raw)?raw:[]).slice(0,10)){
  if(!s||!(s.kind==='cad'?cadFieldMode(item,s.target):['area','length'].includes(s.target))||out.some(x=>x.target===s.target)||item.fields.find(f=>f.key===s.target)?.unit!==s.unit||!Number.isFinite(s.value)||s.value<=0||Number(inputs[s.target])!==s.value)continue;
  const base={kind:s.kind,target:s.target,unit:s.unit,value:s.value};if(s.target==='area'&&['gross','net'].includes(s.areaBasis)){base.areaBasis=s.areaBasis;if(s.covered){const c=s.covered;try{const direct=str(c.direct,60),cuts=cleanCuts(c.cuts);number(direct,'کسورات قبلی',true);base.covered={direct,cuts}}catch{throw Error('سابقه کسورات برداشت نامعتبر است')}}}
  if(['record','snapshot'].includes(s.kind)&&s.sourceId&&Number.isSafeInteger(s.revision)&&s.revision>0)out.push({...base,sourceId:str(s.sourceId,80),revision:s.revision,label:str(s.label,180),...(['net','geometry'].includes(s.rowKind)?{rowKind:s.rowKind}:{})});
  else if(s.kind==='cad'&&s.mode===cadFieldMode(item,s.target)&&(s.mode!=='blocks'||Number.isSafeInteger(s.value)&&s.value===s.handles?.length)&&/^[A-F0-9]{64}$/.test(s.documentId)&&/^[a-f0-9]{64}$/.test(s.selection)&&Array.isArray(s.handles)&&s.handles.length>0&&s.handles.length<=512&&(!singleCadDimension(s.target)||s.handles.length===1)&&new Set(s.handles).size===s.handles.length&&s.handles.every(h=>typeof h==='string'&&/^[A-F0-9]{1,32}$/.test(h)))out.push({...base,mode:s.mode,documentId:s.documentId,selection:s.selection,drawing:str(s.drawing,256),handles:[...s.handles]});
 }
 return out;
}
export function cleanDraft(raw){const item=itemOf(raw.item);const inputs={};for(const f of item.fields)inputs[f.key]=str(raw.inputs?.[f.key],60);const cadUnits=Object.fromEntries(item.fields.filter(f=>['m','m²'].includes(f.unit)&&typeof raw.cadUnits?.[f.key]==='string').map(f=>[f.key,str(raw.cadUnits[f.key],12)]));return {item:item.id,inputs,...(Object.keys(cadUnits).length?{cadUnits}:{}),project:str(raw.project),block:str(raw.block),floor:str(raw.floor),unit:str(raw.unit),...(/^[a-f0-9-]{36}$/.test(raw.dmProjectRef?.projectId||'')&&/^[a-f0-9-]{36}$/.test(raw.dmProjectRef?.locationId||'')?{dmProjectRef:{projectId:raw.dmProjectRef.projectId,locationId:raw.dmProjectRef.locationId}}:{}),code:str(raw.code),description:str(raw.description),identical:str(raw.identical||'1',60),coefficient:str(raw.coefficient||'1',60),components:cleanComponents(raw.components),scopedCuts:cleanCuts(raw.scopedCuts),space:str(raw.space),specification:str(raw.specification),reference:str(raw.reference),note:str(raw.note,1000),sources:sourcesOf(raw.sources,item,inputs),profile:raw.profile?cleanProfile(raw.profile):null,formulas:Object.fromEntries(item.fields.filter(f=>typeof raw.formulas?.[f.key]==='string'&&raw.formulas[f.key].startsWith('=')).map(f=>[f.key,str(raw.formulas[f.key],1000)])),editId:raw.editId?str(raw.editId,80):null}}
function useSource(raw,target,s){const d=cleanDraft(raw),field=itemOf(d.item).fields.find(f=>f.key===target);if(!field||field.unit!==s.unit||!Number.isFinite(s.value)||s.value<=0||!(s.kind==='cad'?cadFieldMode(itemOf(d.item),target):['area','length'].includes(target)))throw Error('مرجع هندسی ناسازگار است');d.inputs[target]=String(s.value);delete d.formulas[target];d.sources=d.sources.filter(x=>x.target!==target);d.sources.push({...s,target});const result=cleanDraft(d);if(!result.sources.some(x=>x.target===target))throw Error('اطلاعات مرجع ناقص است');return result}
export const hasAreaBasis=(item,target)=>target==='area'&&item.fields.some(f=>f.key==='area')&&item.fields.some(f=>f.key==='deduct');
function deductionAmounts(d){
 const n=number(d.identical,'تعداد مشابه'),factor=number(d.coefficient,'ضریب'),direct=number(d.inputs.deduct,'کسورات مستقیم',true);
 if(!Number.isSafeInteger(n)||!Number.isFinite(n*factor))throw Error('تعداد یا ضریب نامعتبر');
 if(d.scopedCuts.length&&direct!==0)throw Error('کسورات مستقیم و مستقل نباید هم‌زمان اعمال شوند');
 const total=d.scopedCuts.length?scopedDeduction(d.scopedCuts,n):direct*n*factor;
 if(!Number.isFinite(total))throw Error('مجموع کسورات نامعتبر');
 return {n,factor,total,per:total/(n*factor)};
}
export function previewCadArea(raw,target,s,choice){
 const d=cleanDraft(raw),item=itemOf(d.item);
 if(!hasAreaBasis(item,target)||s?.mode!=='area'||s.unit!=='m²'||!Number.isFinite(s.value)||s.value<=0||s.value>1e9)throw Error('سطح برداشت نامعتبر است');
 const basis=choice?.areaBasis;if(!['gross','net'].includes(basis))throw Error('ناخالص یا خالص بودن سطح را مشخص کنید');
 const previous=d.sources.find(x=>x.target==='area'&&x.covered)?.covered;
 let covered=previous,restored=false;
 if(choice.restoreCovered){
  if(basis!=='gross'||!previous||number(d.inputs.deduct,'کسورات مستقیم',true)!==0||d.scopedCuts.length)throw Error('بازگرداندن کسورات فقط با سطح ناخالص و بدون کسورات فعال مجاز است');
  d.inputs.deduct=previous.direct;d.scopedCuts=cleanCuts(previous.cuts);covered=undefined;restored=true;
 }
 const old=deductionAmounts(d);
 if(basis==='net'){
  if(old.total>0||d.scopedCuts.length){if(previous)throw Error('سابقه کسورات قبلی و کسورات تازه هر دو وجود دارند؛ ابتدا برداشت ناخالص و کسورات را بررسی کنید تا سابقه قبلی از بین نرود');covered={direct:d.inputs.deduct,cuts:cleanCuts(d.scopedCuts)};}
  d.inputs.deduct='0';d.scopedCuts=[];delete d.formulas.deduct;d.sources=d.sources.filter(x=>x.target!=='deduct');
 }
 const applied=deductionAmounts(d),net=s.value-applied.per;
 if(net<0)throw Error('کسورات بیشتر از سطح برداشت است');
 return {draft:d,areaBasis:basis,covered,restored,previousDeduction:old.total,appliedDeduction:applied.total,area:s.value,net,totalArea:s.value*applied.n*applied.factor,totalNet:net*applied.n*applied.factor};
}
export function applyCadSource(raw,target,s,choice){s=contextualCadSource(itemOf(raw.item),target,s);let d;if(hasAreaBasis(itemOf(raw.item),target)){const p=previewCadArea(raw,target,s,choice);d=useSource(p.draft,target,{...s,areaBasis:p.areaBasis,...(p.covered?{covered:p.covered}:{})})}else d=useSource(raw,target,s);if(!d.reference)d.reference=s.drawing;return d}
export function linkGeometry(raw,target,record,index){const d=cleanDraft(raw),q=record?.rows?.[index];if(!q||record.superseded||record.rows.filter(x=>x.label===q.label&&x.unit===q.unit&&x.kind===q.kind).length!==1||!['net','geometry'].includes(q.kind)||q.label.includes('کسورات')||record.id===d.editId||((d.project||d.dmProjectRef)&&!sameProject(d,record)))throw Error('مرجع ثبت‌شده ناسازگار است');if(!d.project&&record.dmProjectRef)d.dmProjectRef={...record.dmProjectRef};d.project ||= record.project;const linked=useSource(d,target,{kind:'record',sourceId:record.id,revision:record.revision,label:q.label,rowKind:q.kind,unit:q.unit,value:q.value});if(target==='area'&&q.kind==='net'&&Object.hasOwn(linked.inputs,'deduct')){if(linked.scopedCuts.length)throw Error('سطح مرجع خالص است؛ ابتدا کسورات مستقل را بررسی کنید');linked.inputs.deduct='0';}return linked}

export function load(storage){const raw=storage.getItem(STORAGE_KEY);if(!raw)return empty();const s=JSON.parse(raw);if(s.version!==1||!Array.isArray(s.records)||s.records.length>5000)throw Error('ساختار کتابخانه متره کل نامعتبر است');const ids=new Set();for(const r of s.records){if(!r.id||ids.has(r.id)||!Number.isSafeInteger(r.revision)||r.revision<1||!Array.isArray(r.rows)||!r.rows.length||r.rows.some(x=>!Number.isFinite(x.value)||x.value<0||typeof x.label!=='string'||typeof x.unit!=='string'))throw Error('رکورد نامعتبر');ids.add(r.id);itemOf(r.item)}const base={version:1,records:s.records,draft:s.draft?cleanDraft(s.draft):null,batchDraft:s.batchDraft?cleanBatch(s.batchDraft):null,profiles:(Array.isArray(s.profiles)?s.profiles:[]).map(cleanProfile),advancedDraft:s.advancedDraft??null,advancedJobs:Array.isArray(s.advancedJobs)?s.advancedJobs:[]};if(s.incomplete!==undefined){
 if(!Array.isArray(s.incomplete))throw Error('فهرست کارهای ناقص نامعتبر است');
 base.incomplete=s.incomplete.map(job=>{
  if(job?.advanced&&typeof job.advanced==='object')return job;
  if(!Array.isArray(job?.types)||!job.types.length)throw Error('متره ناقص قابل بازیابی نیست');
  return {...job,types:job.types.map(cleanDraft)}
 })
}if(s.typeDrafts!==undefined){if(!base.draft||!Array.isArray(s.typeDrafts)||s.typeDrafts.length<1||s.typeDrafts.length>99||!Number.isInteger(s.typeIndex)||s.typeIndex<0||s.typeIndex>s.typeDrafts.length)throw Error('پیش‌نویس تیپ‌ها نامعتبر است');const drafts=[...s.typeDrafts];drafts.splice(s.typeIndex,0,base.draft);return withTypeDrafts(base,drafts,s.typeIndex)}return base}
export function typeDrafts(state,active=state.draft){if(!active)return [];const drafts=[...(state.typeDrafts||[])];drafts.splice(state.typeIndex||0,0,active);return drafts}
export function withTypeDrafts(state,raw,index=0){
 const {typeDrafts:old,typeIndex:oldIndex,...base}=state;
 if(!Array.isArray(raw)||raw.length>100||raw.length&&(!Number.isInteger(index)||index<0||index>=raw.length))throw Error('ظرفیت یا ترتیب تیپ‌ها نامعتبر است');
 if(!raw.length)return {...base,draft:null};
 const drafts=raw.map(cleanDraft),ids=drafts.map(d=>d.editId).filter(Boolean);
 if(drafts.some(d=>d.item!==drafts[0].item)||new Set(ids).size!==ids.length)throw Error('تیپ‌ها باید از یک مدل و بدون تکرار شناسه باشند');
 const [draft]=drafts.splice(index,1);
 return {...base,draft,...(drafts.length?{typeDrafts:drafts,typeIndex:index}:{})};
}
export function registerTypeDrafts(state,active,ids,now){
 const drafts=typeDrafts(state,active);
 if(!drafts.length||ids.length!==drafts.length)throw Error('تیپی برای ثبت وجود ندارد');
 let next=withTypeDrafts(state,[]);
 for(let i=0;i<drafts.length;i++){try{next=register(next,drafts[i],ids[i],now)}catch(e){throw Error('تیپ '+(i+1)+': '+e.message)}}
 return next;
}
export function persist(storage,state){storage.setItem(STORAGE_KEY,JSON.stringify(state));return state}
export function register(state,raw,id,now){const d=cleanDraft(raw);if(!d.project)throw Error('نام پروژه الزامی است');checkProjectLinks(state,d);const method=itemOf(d.item).method;if(method==='manualPayment'&&(!d.specification||!d.reference&&!d.note))throw Error('کد ردیف و مرجع پرداخت الزامی است');const result=calculateDraft(d),old=state.records.find(r=>r.id===d.editId);if(old&&!sameProject(old,d)&&state.records.some(r=>!r.superseded&&r.sources?.some(s=>s.kind==='record'&&s.sourceId===old.id)))throw Error('این ردیف مرجع پروژهٔ فعلی است و نمی‌تواند به پروژه دیگری منتقل شود.');if(old?.superseded)throw Error('نسخه جایگزین‌شده فقط برای مشاهده است');if(old){const visit=(id,seen=new Set())=>{if(id===old.id)throw Error('وابستگی چرخه‌ای مجاز نیست');if(seen.has(id))return;seen.add(id);const source=state.records.find(r=>r.id===id);for(const s of source?.sources||[])if(s.kind==='record')visit(s.sourceId,seen)};for(const s of d.sources)if(s.kind==='record')visit(s.sourceId)}if(d.editId&&!old)throw Error('رکورد ویرایش یافت نشد');if(!old&&state.records.length>=5000)throw Error('ظرفیت کتابخانه پر است');if(!old&&state.records.some(r=>r.id===id))throw Error('شناسه تکراری');const history=old?[...(old.history??[]),Object.fromEntries(Object.entries(old).filter(([k])=>k!=='history'))]:[];if(history.length>100)throw Error('سقف نسخه‌های این رکورد پر شده است');const record={...d,...(old?.copiedFrom?{copiedFrom:old.copiedFrom}:{}),editId:null,id:old?.id??id,revision:(old?.revision??0)+1,formulaVersion:1,created:old?.created??now,updated:now,rows:result.rows,history};return {...state,draft:null,records:old?state.records.map(r=>r.id===old.id?record:r):[...state.records,record]}}
export function cloneRecord(state,id,newId,now){const old=state.records.find(r=>r.id===id);if(!old||old.superseded||itemOf(old.item).method==='manualMass'||state.advancedJobs.some(j=>j.request?.op==='structure'&&j.recordIds.includes(id))||!newId||state.records.some(r=>r.id===newId)||state.records.length>=5000)throw Error('تکثیر رکورد ممکن نیست');const copy={...structuredClone(old),id:newId,revision:1,created:now,updated:now,history:[]};
 // Snapshot the linked inputs. Retain their dimensions, net deductions and provenance.
 copy.copiedFrom={id:old.id,revision:old.revision};
 for(const link of copy.sources||[])if(link.kind==='record')link.kind='snapshot';
 return {...state,records:[...state.records,copy]}}
const dimensions={measuredWall:['thickness'],transition:['startWidth','startHeight','endWidth','endHeight','thickness','density'],roundElbow:['diameter','radius','angle','thickness','density'],grout:['tileLength','tileWidth','joint','depth','density'],frame:['mass'],wall:['thickness','blockLength','blockHeight'],masonryJoints:['thickness','blockLength','blockHeight','headJoint','bedJoint'],pipe:['diameter','insulation'],duct:['width','height','thickness','density'],roundDuct:['diameter','thickness','density'],weight:['mass'],material:['rate'],paint:['coats','coverage'],tile:['pieceArea'],roll:['coverage'],layered:['layers','coverage'],dowel:['mass'],mix:['rate'],layer:['thickness'],strip:['width','thickness']};
export function aggregate(records){const totals=new Map();for(const r of records.filter(x=>!x.superseded)){const item=itemOf(r.item),spec=r.specification||'',sig=(dimensions[item.method]||[]).map(k=>Number(r.inputs?.[k]||0));const separate=!spec&&!['room','area','volume','slope','cove','trench','measuredRoom'].includes(item.method);for(const q of r.rows){const key=JSON.stringify([r.dmProjectRef?.projectId||null,r.project,r.block||'',r.floor,r.unit||'',r.code||'',r.description||'',r.item,spec,sig,r.profile?[r.profile.id,r.profile.version]:null,separate?r.id:null,q.kind,q.label,q.unit]);const v=totals.get(key)??{project:r.project,block:r.block||'',floor:r.floor,unitLocation:r.unit||'',code:r.code||'',item:item.label,specification:spec||(separate?'نامشخص · رکورد مستقل':''),...q,value:0};v.value+=q.value;totals.set(key,v)}}return [...totals.values()]}
export function reportSpecification(r){const item=itemOf(r.item);const type=(dimensions[item.method]||[]).flatMap(key=>{const field=item.fields.find(f=>f.key===key),n=Number(r.inputs?.[key]);return field&&Number.isFinite(n)&&n>0?[field.label+' '+n+' '+field.unit]:[]});return [r.specification,...type].filter(Boolean).join(' · ')}
export function reportRows(records){return [['پروژه','طبقه','فضا','عملیات','تیپ / مشخصات','مرجع','نسخه','نوع مقدار','شرح مقدار','واحد','مقدار','توضیح'],...records.filter(x=>!x.superseded).flatMap(r=>r.rows.map(q=>[r.project,r.floor,r.space,itemOf(r.item).label,reportSpecification(r),r.reference,r.revision,q.kind,q.label,q.unit,q.value,[r.note,r.block?'بلوک '+r.block:'',r.unit?'واحد '+r.unit:'',r.code?'آیتم '+r.code:'',r.description,r.identical&&r.identical!=='1'?'تعداد مشابه '+r.identical:'',r.coefficient&&r.coefficient!=='1'?'ضریب '+r.coefficient:'',q.source?'مرجع جزء '+q.source:'',r.profile?'سیستم '+r.profile.name+' v'+r.profile.version+' · '+r.profile.reference:'',r.copiedFrom?'کپی مستقل · '+r.copiedFrom.id+' v'+r.copiedFrom.revision:'',...(r.sources||[]).map(s=>s.kind==='cad'?'CAD '+s.drawing+' · '+s.handles.join(',')+(s.areaBasis?' · برداشت '+(s.areaBasis==='gross'?'ناخالص':'خالص'):'')+(s.covered?' · سابقه کسورات لحاظ‌شده در برداشت خالص':''):(s.kind==='snapshot'?'مقدار ثابت · ':'')+s.label+' · '+s.sourceId+' v'+s.revision)].filter(Boolean).join(' | ').slice(0,1000)]))]}

export const MAX_BATCH_ROWS=100;
const META=[{key:'floor',label:'طبقه'},{key:'space',label:'فضا / محور'},{key:'specification',label:'تیپ / مشخصات'},{key:'reference',label:'نقشه / Revision'},{key:'note',label:'توضیحات'}];
export function batchColumns(id){return [...META,...itemOf(id).fields.map(x=>({...x,label:x.label+' ('+x.unit+')',numeric:true}))]}
export function cleanBatch(raw){const item=itemOf(raw.item),cols=batchColumns(item.id);if(!Array.isArray(raw.cells)||!raw.cells.length||raw.cells.length>MAX_BATCH_ROWS||raw.cells.some(r=>!Array.isArray(r)||r.length!==cols.length||r.some(v=>typeof v!=='string'||v.length>1000)))throw Error('پیش‌نویس گروهی نامعتبر');return {item:item.id,project:str(raw.project),cells:raw.cells.map(r=>[...r]),rtl:raw.rtl!==false}}
export function newBatch(item,project=''){return cleanBatch({item,project,cells:Array.from({length:10},()=>Array(batchColumns(item).length).fill(''))})}
export function batchPaste(raw,row,col,values){const b=cleanBatch(raw),width=batchColumns(b.item).length;if(!Number.isInteger(row)||!Number.isInteger(col)||row<0||col<0||!Array.isArray(values)||!values.length||row+values.length>MAX_BATCH_ROWS||values.some(r=>!Array.isArray(r)||col+r.length>width||r.some(v=>typeof v!=='string'||v.length>1000)))throw Error('محدوده ورود گروهی نامعتبر');while(b.cells.length<row+values.length)b.cells.push(Array(width).fill(''));for(let i=0;i<values.length;i++)for(let j=0;j<values[i].length;j++)b.cells[row+i][col+j]=values[i][j];return b}
export function batchPreview(raw,values){const b=cleanBatch(raw),cols=batchColumns(b.item);if(!b.project)throw Error('نام پروژه الزامی است');if(!Array.isArray(values)||values.length!==b.cells.length||values.some(r=>!Array.isArray(r)||r.length!==cols.length))throw Error('نتیجه جدول نامعتبر');const result=[];for(let i=0;i<b.cells.length;i++){const row=b.cells[i];if(!row.some(v=>v.trim()))continue;try{const d={item:b.item,project:b.project,inputs:{},formulas:{}};for(let j=0;j<cols.length;j++){const c=cols[j],raw=row[j];if(c.numeric){if(raw.startsWith('=')){const v=values[i][j];if(typeof v!=='number'||!Number.isFinite(v))throw Error(c.label+' · فرمول نامعتبر');d.inputs[c.key]=String(v);d.formulas[c.key]=raw}else d.inputs[c.key]=raw}else d[c.key]=raw}const draft=cleanDraft(d),calc=calculate(draft.item,draft.inputs);result.push({row:i+1,draft,rows:calc.rows})}catch(e){result.push({row:i+1,error:e.message})}}if(!result.length)throw Error('ردیف قابل محاسبه وجود ندارد');return result}
export function registerBatch(state,preview,ids,now){if(!Array.isArray(preview)||!preview.length||preview.some(r=>r.error||!r.draft)||ids.length!==preview.length)throw Error('ابتدا خطاهای گروهی را رفع کنید');let next=state;for(let i=0;i<preview.length;i++)next=register(next,preview[i].draft,ids[i],now);return {...next,draft:state.draft,batchDraft:null}}

export function registerAdvanced(state,job,drafts,ids,now){if(!Array.isArray(drafts)||!drafts.length||drafts.length>200||drafts.length!==ids.length||state.advancedJobs.length>=500)throw Error('ظرفیت ثبت برداشت تکمیلی');let next=state;for(let i=0;i<drafts.length;i++)next=register(next,drafts[i],ids[i],now);return {...next,draft:state.draft,advancedDraft:null,advancedJobs:[...state.advancedJobs,{...structuredClone(job),recordIds:[...ids],created:now}]}}

export const methodGuide=Object.freeze({
 wall:'سطح = طول × ارتفاع منهای کسورات؛ حجم = سطح خالص × ضخامت؛ تعداد مدولار تقریبی = سطح ÷ مساحت مدول. چیدمان و برش واقعی مستقل است.',
 room:'محیط = ۲ × (طول + عرض)؛ سطح دیوار = محیط × ارتفاع منهای کسورات؛ قرنیز = محیط منهای عرض در.',
 area:'سطح خالص = سطح ناخالص منهای اجتماع کسورات بدون همپوشانی.',
 layer:'حجم = سطح خالص × ضخامت یکنواخت.',
 material:'مصرف نظری = سطح خالص × نرخ مستند؛ پرت و سفارش جداگانه.',
 paint:'لیتر نظری = سطح خالص × تعداد دست ÷ پوشش هر لیتر.',
 tile:'تعداد تقریبی = سطح خالص ÷ مساحت مدول؛ جایگزین نقشه برش نیست.',
 roll:'تعداد نظری = سطح خالص ÷ پوشش مفید هر رول/بسته؛ همپوشانی و چیدمان باید در پوشش مفید لحاظ شود.',
 line:'طول واقعی مسیر از نقشه یا برداشت تأییدشده.',
 volume:'حجم منشور = طول × عرض × ارتفاع.',
 count:'تعداد واقعی شمارش یا تأییدشده کاربر؛ بدون استنباط نوع تجهیز.',
 weight:'جرم = طول × جرم واحد مستند.',
 pipe:'سطح خارجی = π × قطر خارجی × طول؛ حجم عایق = π × اختلاف مجذور شعاع‌ها × طول.',
 duct:'سطح ورق مستقیم = ۲ × (عرض + ارتفاع) × طول؛ وزن = سطح × ضخامت × چگالی؛ بدون درز و فلنج.',
 roundDuct:'سطح ورق مستقیم = π × قطر × طول؛ بدون درز و فلنج.',
 wire:'طول هادی مستقل = (طول مسیر + قائم خارج از مسیر + اضافه‌طول) × تعداد هادی مستقل؛ کابل چندرشته‌ای یک کابل است.',
 support:'تعداد نظری = سقف (طول ÷ فاصله مصوب) + ۱؛ با فرض ساپورت در دو انتها.',
 masonryJoints:'مدول از قطعه و بندها؛ حجم بند نظری = حجم خالص دیوار منهای حجم قطعات کامل مدولار.',
 ceilingGrid:'شبکه مستطیلی دوطرفه با فاصله‌های مصوب، حاشیه متقارن و بدون بازشو؛ طول پروفیل‌ها و تعداد آویز از شمارش محورها.',
 cove:'حجم ماهیچه با مقطع مثلثی = طول × عرض × ارتفاع ÷ ۲.',
 core:'حجم سوراخ استوانه‌ای = تعداد × π × قطر² ÷ ۴ × عمق.',
 layered:'سطح مجموع لایه‌ها = سطح خالص × تعداد لایه؛ رول با پوشش مفید تأییدشده.',
 dowel:'طول کل = تعداد × طول هر قطعه؛ جرم = طول کل × جرم واحد.',
 mix:'مصرف = حجم عملیات × نرخ مستند بر حسب حجم.',
 trench:'حجم دو دیواره طولی و کف زیر آن‌ها؛ دیوار انتهایی لحاظ نشده.',
 slope:'حجم شیب خطی = سطح پلان × میانگین ضخامت دو انتها.',
 strip:'حجم نوار یا شیار = طول × عرض × ضخامت.',
 measuredWall:'سطح خالص نما × ضخامت ثابت؛ کسورات از اجتماع بازشوها.',
 measuredRoom:'سطح خالص کف از پلان؛ دیوار = محیط خارجی × ارتفاع منهای کسورات واقعی دیوار؛ وجوه شفت جداگانه.',
 transition:'سطح چهار وجه گسترده تبدیل هم‌محور با تغییر خطی ابعاد؛ بدون درز و فلنج.',
 reveal:'سطح بغل بازشو = عمق × مجموع طول لبه‌های انتخابی.',
 frame:'طول چهارچوب = مجموع اضلاع تأییدشده؛ جرم با جرم واحد مستند.',
 stairs:'سطوح کف و پیشانی = تعداد پله هم‌اندازه × عرض × بعد مربوط.',
 grout:'حجم نظری بند = سطح خالص × سهم بند از مدول × عمق؛ جرم با چگالی مؤثر مستند.',
 roundElbow:'سطح نظری خم گرد = π × قطر خارجی × طول محور قوسی؛ بدون درز و فلنج.',
 manualMass:'وزن خالص و سفارش مطابق خلاصه منبع؛ درستی مرجع و نسخه را بررسی کنید.',
 manualPayment:'مقدار پرداخت جدا از هندسه؛ فقط با قاعده و مرجع قرارداد ثبت شود.'
});
export function technicalGuide(id){const x=itemOf(id);return {method:methodGuide[x.method]||'',source:'هندسه SI و ورودی مصوب پروژه؛ مقادیر پرداخت از قواعد نسخه‌دار و مرجع قرارداد، نه فرض ثابت',limits:'محاسبه متره است نه طراحی مهندسی. واحدها، محدوده، نرخ‌ها و شرایط اجرای واقعی باید تأیید شوند.'}}
export function supersedeStructure(state,source){const old=state.advancedJobs.filter(j=>j.request?.op==='structure'&&j.request.id===source.id&&j.request.revision<source.revision),ids=new Set(old.flatMap(j=>j.recordIds));return {...state,records:state.records.map(r=>ids.has(r.id)?{...r,superseded:true}:r)}}

export function parkTakeoffs(state,id,now){
 if(!state.draft&&!state.advancedDraft)return state;
 const incomplete=[...(state.incomplete||[])];
 if(state.draft)incomplete.unshift({id:id(),when:now,types:typeDrafts(state),index:state.typeIndex||0});
 if(state.advancedDraft)incomplete.unshift({id:id(),when:now,advanced:state.advancedDraft});
 return {...withTypeDrafts(state,[]),advancedDraft:null,incomplete};
}
export function resumeTakeoff(state,key,id,now){
 const parked=parkTakeoffs(state,id,now);
 const job=parked.incomplete?.find(x=>x.id===key);
 if(!job)throw Error('کار ناقص پیدا نشد');
 const next={...parked,incomplete:parked.incomplete.filter(x=>x!==job)};
 return job.advanced?{...next,advancedDraft:job.advanced}:withTypeDrafts(next,job.types,job.index)
}
