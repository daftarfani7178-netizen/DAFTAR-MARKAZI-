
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
 strip:[L,W,T]
};
export const CATALOG=Object.freeze([
 ...[['wall','wall','دیوارچینی آجر'],['wall','wall','بلوک سیمانی'],['wall','wall','بلوک سفالی'],['wall','wall','بلوک AAC / هبلکس'],['wall','wall','بلوک لیکا'],['wall','layer','دیوار سنگی یا لایه مستقل'],['wall','area','دیوار خشک — سطح پوشش'],['wall','material','ملات / چسب با نرخ مستند'],['wall','weight','میلگرد بستر'],['wall','weight','وال‌پست و وادار'],['wall','line','نعل درگاه و درز اجرایی'],['wall','count','بست و اتصال'],['wall','area','بازشو'],['wall','layer','عایق میان دیوار'],['wall','volume','ترنچ ماسونری / بلوکاژ (هر لایه)'],
 ['finish','room','متره فضا و اتاق مستطیلی'],['finish','layer','زیرسازی کف / شیب‌بندی با ضخامت یکنواخت'],['finish','tile','کاشی، سرامیک، سنگ و موزاییک'],['finish','roll','پارکت، لمینت و کف‌پوش بسته‌ای'],['finish','material','اپوکسی، هاردنر و چسب کاشی'],['finish','line','قرنیز و آب‌چکان'],['finish','material','گچ، بتونه، بندکشی با نرخ مستند'],['finish','layer','اندود سیمانی و ملات'],['finish','paint','رنگ دیوار و سقف'],['finish','area','گچ سقف، نما و سقف کاذب — سطح'],['finish','tile','پنل سقف کاذب / دیوارپوش'],['finish','support','آویز / ساپورت در مسیر مستقیم'],['finish','weight','زیرسازی فلزی نما و پیش‌فریم'],['finish','roll','ایزوگام و عایق رولی'],['finish','layer','عایق حرارتی و صوتی'],['finish','count','در، پنجره، یراق و کرگیری'],['finish','line','کاتر زنی و درزبندی'],['finish','area','سطوح پله و نمای شیشه‌ای'],
 ['mechanical','pipe','لوله آب سرد، گرم و برگشت'],['mechanical','pipe','فاضلاب، ونت و آب باران'],['mechanical','pipe','گاز، آتش‌نشانی، گرمایش و سرمایش'],['mechanical','duct','کانال چهارگوش مستقیم'],['mechanical','roundDuct','کانال گرد مستقیم'],['mechanical','line','کانال انعطاف‌پذیر / رایزر'],['mechanical','count','اتصالات، شیرآلات و دمپر'],['mechanical','count','پمپ، فن، مخزن و تجهیزات بهداشتی'],['mechanical','support','بست و ساپورت مسیر مستقیم'],['mechanical','area','عایق کانال / سطح هوابندی'],['mechanical','count','غلاف و دودبندی عبور تأسیسات'],
 ['electrical','wire','سیم روشنایی، پریز و ارت'],['electrical','wire','کابل قدرت، فرمان و جریان ضعیف'],['electrical','line','لوله برق PVC، فلزی و خرطومی'],['electrical','line','سینی، نردبان کابل و ترانکینگ'],['electrical','line','رایزر برق'],['electrical','count','کلید، پریز، چراغ و تابلو'],['electrical','count','اعلام حریق، شبکه، تلفن و دوربین'],['electrical','count','اتصالات، کابلشو، گلند و جعبه تقسیم'],['electrical','support','ساپورت سینی در مسیر مستقیم'],
 ['wall','masonryJoints','ملات بندهای کامل دیوارچینی مدولار'],['wall','trench','ترنچ ماسونری مستقیم — دو دیواره و کف'],['wall','dowel','داول و قطعات تقویتی با تعداد مصوب'],['wall','strip','نوار پلی‌استایرن و جداساز درز'],['wall','volume','بلوکاژ — لایه مستقل مصالح'],
 ['finish','ceilingGrid','زیرسازی سقف کاذب دوطرفه مستطیلی'],['finish','cove','ماهیچه‌کشی با مقطع مثلثی'],['finish','core','کرگیری — تعداد و حجم هندسی سوراخ'],['finish','layered','عایق رولی چندلایه با همپوشانی'],['finish','mix','الیاف و افزودنی کف صنعتی با نرخ مستند'],['finish','slope','شیب‌بندی مستطیلی با تغییر خطی ضخامت'],['finish','strip','کاتر زنی و شیار — طول و حجم هندسی'],['finish','material','پرایمر عایق و سخت‌کننده کف'],['finish','area','رابیتس یا مش پوشش — سطح خالص'],['finish','layer','لایه ملات محافظ عایق'],['mechanical','layer','ملات یا ماده دودبند روی رابیتس'],['mechanical','dowel','میلگرد ساپورت کف داکت'],['mechanical','area','رابیتس کف داکت']].map(([group,method,label],i)=>Object.freeze({id:'item-'+(i+1),group,method,label,fields:methods[method]}))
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
 default:throw Error('روش نامعتبر')
 }
 return {inputs:d,rows};
}
export const STORAGE_KEY='daftar-markazi.total-takeoff.v1';
export const empty=()=>({version:1,records:[],draft:null});
const str=(v,max=300)=>String(v??'').trim().slice(0,max);
function sourcesOf(raw,item,inputs){
 const out=[];for(const s of (Array.isArray(raw)?raw:[]).slice(0,10)){
  if(!s||!['area','length'].includes(s.target)||out.some(x=>x.target===s.target)||item.fields.find(f=>f.key===s.target)?.unit!==s.unit||!Number.isFinite(s.value)||s.value<=0||Number(inputs[s.target])!==s.value)continue;
  const base={kind:s.kind,target:s.target,unit:s.unit,value:s.value};
  if(s.kind==='record'&&s.sourceId&&Number.isSafeInteger(s.revision)&&s.revision>0)out.push({...base,sourceId:str(s.sourceId,80),revision:s.revision,label:str(s.label,180)});
  else if(s.kind==='cad'&&s.mode===s.target&&/^[A-F0-9]{64}$/.test(s.documentId)&&/^[a-f0-9]{64}$/.test(s.selection)&&Array.isArray(s.handles)&&s.handles.length>0&&s.handles.length<=512&&new Set(s.handles).size===s.handles.length&&s.handles.every(h=>typeof h==='string'&&/^[A-F0-9]{1,32}$/.test(h)))out.push({...base,mode:s.mode,documentId:s.documentId,selection:s.selection,drawing:str(s.drawing,256),handles:[...s.handles]});
 }
 return out;
}
export function cleanDraft(raw){const item=itemOf(raw.item);const inputs={};for(const f of item.fields)inputs[f.key]=str(raw.inputs?.[f.key],60);return {item:item.id,inputs,project:str(raw.project),floor:str(raw.floor),space:str(raw.space),specification:str(raw.specification),reference:str(raw.reference),note:str(raw.note,1000),sources:sourcesOf(raw.sources,item,inputs),editId:raw.editId?str(raw.editId,80):null}}
function useSource(raw,target,s){const d=cleanDraft(raw),field=itemOf(d.item).fields.find(f=>f.key===target);if(!field||field.unit!==s.unit||!Number.isFinite(s.value)||s.value<=0||!['area','length'].includes(target))throw Error('مرجع هندسی ناسازگار است');d.inputs[target]=String(s.value);d.sources=d.sources.filter(x=>x.target!==target);d.sources.push({...s,target});const result=cleanDraft(d);if(!result.sources.some(x=>x.target===target))throw Error('اطلاعات مرجع ناقص است');return result}
export function applyCadSource(raw,target,s){if(s?.kind!=='cad'||s.mode!==target)throw Error('مرجع CAD نامعتبر است');const d=useSource(raw,target,s);if(target==='area'&&Object.hasOwn(d.inputs,'deduct'))d.inputs.deduct='0';if(!d.reference)d.reference=s.drawing;return d}
export function linkGeometry(raw,target,record,index){const d=cleanDraft(raw),q=record?.rows?.[index];if(!q||!['net','geometry'].includes(q.kind)||q.label.includes('کسورات')||record.id===d.editId||(d.project&&d.project!==record.project))throw Error('مرجع ثبت‌شده ناسازگار است');d.project ||= record.project;const linked=useSource(d,target,{kind:'record',sourceId:record.id,revision:record.revision,label:q.label,unit:q.unit,value:q.value});if(target==='area'&&q.kind==='net'&&Object.hasOwn(linked.inputs,'deduct'))linked.inputs.deduct='0';return linked}

export function load(storage){const raw=storage.getItem(STORAGE_KEY);if(!raw)return empty();const s=JSON.parse(raw);if(s.version!==1||!Array.isArray(s.records)||s.records.length>5000)throw Error('ساختار کتابخانه متره کل نامعتبر است');const ids=new Set();for(const r of s.records){if(!r.id||ids.has(r.id)||!Number.isSafeInteger(r.revision)||r.revision<1||!Array.isArray(r.rows)||!r.rows.length||r.rows.some(x=>!Number.isFinite(x.value)||x.value<0||typeof x.label!=='string'||typeof x.unit!=='string'))throw Error('رکورد نامعتبر');ids.add(r.id);itemOf(r.item)}return {version:1,records:s.records,draft:s.draft?cleanDraft(s.draft):null}}
export function persist(storage,state){storage.setItem(STORAGE_KEY,JSON.stringify(state));return state}
export function register(state,raw,id,now){const d=cleanDraft(raw);if(!d.project)throw Error('نام پروژه الزامی است');const result=calculate(d.item,d.inputs),old=state.records.find(r=>r.id===d.editId);if(d.editId&&!old)throw Error('رکورد ویرایش یافت نشد');if(!old&&state.records.length>=5000)throw Error('ظرفیت کتابخانه پر است');if(!old&&state.records.some(r=>r.id===id))throw Error('شناسه تکراری');const history=old?[...(old.history??[]),Object.fromEntries(Object.entries(old).filter(([k])=>k!=='history'))]:[];if(history.length>100)throw Error('سقف نسخه‌های این رکورد پر شده است');const record={...d,editId:null,id:old?.id??id,revision:(old?.revision??0)+1,formulaVersion:1,created:old?.created??now,updated:now,rows:result.rows,history};return {...state,draft:null,records:old?state.records.map(r=>r.id===old.id?record:r):[...state.records,record]}}
export function cloneRecord(state,id,newId,now){const old=state.records.find(r=>r.id===id);if(!old||!newId||state.records.some(r=>r.id===newId)||state.records.length>=5000)throw Error('تکثیر رکورد ممکن نیست');const copy={...structuredClone(old),id:newId,revision:1,created:now,updated:now,history:[]};return {...state,records:[...state.records,copy]}}
const dimensions={wall:['thickness','blockLength','blockHeight'],masonryJoints:['thickness','blockLength','blockHeight','headJoint','bedJoint'],pipe:['diameter','insulation'],duct:['width','height','thickness','density'],roundDuct:['diameter','thickness','density'],weight:['mass'],material:['rate'],paint:['coats','coverage'],tile:['pieceArea'],roll:['coverage'],layered:['layers','coverage'],dowel:['mass'],mix:['rate'],layer:['thickness'],strip:['width','thickness']};
export function aggregate(records){const totals=new Map();for(const r of records){const item=itemOf(r.item),spec=r.specification||'',sig=(dimensions[item.method]||[]).map(k=>Number(r.inputs?.[k]||0));const separate=!spec&&!['room','area','volume','slope','cove','trench'].includes(item.method);for(const q of r.rows){const key=JSON.stringify([r.project,r.floor,r.item,spec,sig,separate?r.id:null,q.kind,q.label,q.unit]);const v=totals.get(key)??{project:r.project,floor:r.floor,item:item.label,specification:spec||(separate?'نامشخص · رکورد مستقل':''),...q,value:0};v.value+=q.value;totals.set(key,v)}}return [...totals.values()]}
export function reportRows(records){return [['پروژه','طبقه','فضا','عملیات','تیپ / مشخصات','مرجع','نسخه','نوع مقدار','شرح مقدار','واحد','مقدار','توضیح'],...records.flatMap(r=>r.rows.map(q=>[r.project,r.floor,r.space,itemOf(r.item).label,r.specification||'',r.reference,r.revision,q.kind,q.label,q.unit,q.value,[r.note,...(r.sources||[]).map(s=>s.kind==='cad'?'CAD '+s.drawing+' · '+s.handles.join(','):s.label+' · '+s.sourceId+' v'+s.revision)].filter(Boolean).join(' | ').slice(0,1000)]))]}
