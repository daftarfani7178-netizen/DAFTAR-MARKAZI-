/* ============================================================
   متره بتن — قالب، سطح نمایان و حجم
   چیدمان و یو‌آی بر اساس برنامه متره میلگرد
   ============================================================ */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (v, d = 2) => {
  const n = Number(v);
  if (!isFinite(n)) return '0';
  return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
};
const nf0 = (v) => nf(v, 0);
const num = (v) => { const n = parseFloat(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : 0; };
const rnd = (v, d = 3) => Math.round((Number(v) || 0) * 10 ** d) / 10 ** d;
let seq = 0;
const nextId = () => ++seq;
function syncSeq() {
  let mx = 0;
  Object.values(state.items || {}).forEach((arr) => (arr || []).forEach((it) => { if (+it.id > mx) mx = +it.id; }));
  seq = mx;
}

/* ============================================================
   آیکون‌ها
   ============================================================ */
const ICONS = {
  form: `<svg viewBox="0 0 44 30" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="4" width="16" height="22" rx="1.5"/><rect x="25" y="4" width="16" height="22" rx="1.5"/><path d="M7 9h8M7 14h8M7 19h8M29 9h8M29 14h8M29 19h8"/></svg>`,
  surface: `<svg viewBox="0 0 44 30" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 22l18-9 18 9-18 8z"/><path d="M4 15l18-9 18 9"/><path d="M22 13v17"/></svg>`,
  cube: `<svg viewBox="0 0 44 30" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M22 3l17 8v10l-17 8-17-8V11z"/><path d="M22 13l17-8M22 13v16M22 13L5 5"/></svg>`,
  layers: `<svg viewBox="0 0 44 30" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M22 3l18 8-18 8-18-8z"/><path d="M4 17l18 8 18-8"/><path d="M4 23l18 8 18-8" opacity=".55"/></svg>`,
  brick: `<svg viewBox="0 0 44 30" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="6" width="38" height="18" rx="1.5"/><path d="M3 15h38M15 6v9M29 15v9"/></svg>`,
  wall: `<svg viewBox="0 0 44 30" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 27V4h12v23"/><path d="M26 27V4h12v23"/><path d="M18 15h8"/></svg>`
};

/* ============================================================
   انواع قالب
   ============================================================ */
const FW_TYPES = {
  wall: { label: 'قالب دیوار', use: { a: 'طول', b: 'ارتفاع', faces: 'وجه', op: 'بازشو' }, A: (d) => d.a * d.b * d.faces - d.op * d.faces, f: 'a × h × وجه − بازشو' },
  col: { label: 'قالب ستون', use: { a: 'بعد a', b: 'بعد b', c: 'ارتفاع' }, A: (d) => 2 * (d.a + d.b) * d.c, f: '۲(a+b) × h' },
  beam: { label: 'قالب تیر', use: { a: 'طول', b: 'عرض', c: 'ارتفاع' }, A: (d) => (2 * d.c + d.b) * d.a, f: '(۲h+b) × L' },
  slab: { label: 'قالب سقف', use: { a: 'طول', b: 'عرض', c: 'ضخامت' }, A: (d) => d.a * d.b + 2 * (d.a + d.b) * d.c, f: 'a×b + محیط×t' },
  found: { label: 'قالب فونداسیون', use: { a: 'طول', b: 'عرض', c: 'ارتفاع' }, A: (d) => 2 * (d.a + d.b) * d.c, f: '۲(a+b) × h' },
  corner: { label: 'قالب کنج', use: { a: 'طول کنج', b: 'ارتفاع', faces: 'تعداد بال' }, A: (d) => d.a * d.b * d.faces, f: 'L × h × تعداد بال' },
  stair: { label: 'قالب پله', use: { a: 'طول', b: 'عرض' }, A: (d) => d.a * d.b, f: 'a × b' },
  opening: { label: 'قالب بازشو', use: { a: 'عرض', b: 'ارتفاع', c: 'تعداد وجه' }, A: (d) => d.a * d.b * d.c, f: 'a × h × وجه' },
  other: { label: 'سایر (دستی)', manual: true, use: {}, A: (d) => d.manual, f: 'ورود دستی' }
};

const FW_MATERIALS = ['چوب', 'فلز (استیل)', 'فلز (گالوانیزه)', 'پلیمر / PVC', 'آلومینیوم', 'چندلایی', 'سایر'];

/* ============================================================
   سطح نمایان بتن
   ============================================================ */
const SF_MODES = {
  one: { label: 'یک وجه (بیرونی)', A: (d) => d.a * d.c, op: 1 },
  two: { label: 'دو وجه', A: (d) => 2 * d.a * d.c, op: 2 },
  three: { label: 'سه وجه', A: (d) => 3 * d.a * d.c, op: 3 },
  four: { label: 'چهار وجه', A: (d) => 4 * d.a * d.c, op: 4 },
  perim: { label: 'محیط کامل مقطع', A: (d) => 2 * (d.a + d.b) * d.c, op: 2 },
  coef: { label: 'ضریب دستی', A: (d) => d.a * d.c * d.coef, op: 'coef' }
};

const SF_TYPES = {
  wall: 'دیوار برشی', retain: 'دیوار حائل', col: 'ستون', beam: 'تیر / اویز',
  slab: 'سقف / دال', found: 'فونداسیون', stair: 'پله', other: 'سایر'
};

/* ============================================================
   حجم بتن
   ============================================================ */
const VOL_TYPES = {
  foot: { label: 'فونداسیون منفرد', use: { a: 'طول', b: 'عرض', c: 'ارتفاع' }, V: (d) => d.a * d.b * d.c, f: 'a×b×h' },
  strip: { label: 'فونداسیون نواری', use: { a: 'طول', b: 'عرض', c: 'ارتفاع' }, V: (d) => d.a * d.b * d.c, f: 'a×b×h' },
  raft: { label: 'رادیه / گسترده', use: { a: 'طول', b: 'عرض', c: 'ضخامت' }, V: (d) => d.a * d.b * d.c, f: 'a×b×t' },
  lean: { label: 'بتن مگر', use: { a: 'طول', b: 'عرض', c: 'ضخامت' }, V: (d) => d.a * d.b * d.c, f: 'a×b×t' },
  pile: { label: 'شمع', use: { a: 'قطر', c: 'طول' }, V: (d) => Math.PI / 4 * d.a * d.a * d.c, f: 'π/4 · D² · L' },
  col: { label: 'ستون', use: { a: 'بعد a', b: 'بعد b', c: 'ارتفاع' }, V: (d) => d.a * d.b * d.c, f: 'a×b×h' },
  shear: { label: 'دیوار برشی', use: { a: 'طول', b: 'ضخامت', c: 'ارتفاع', op: 'بازشو' }, V: (d) => d.a * d.b * d.c - d.op * d.b, f: 'a×t×h − بازشو×t' },
  retain: { label: 'دیوار حائل', use: { a: 'طول', b: 'ضخامت', c: 'ارتفاع' }, V: (d) => d.a * d.b * d.c, f: 'a×t×h' },
  beam: { label: 'تیر', use: { a: 'طول', b: 'عرض', c: 'ارتفاع' }, V: (d) => d.a * d.b * d.c, f: 'a×b×h' },
  drop: { label: 'اویز تیر', use: { a: 'طول', b: 'عرض', c: 'ارتفاع اویز' }, V: (d) => d.a * d.b * d.c, f: 'a×b×h' },
  slab: { label: 'دال تخت', use: { a: 'طول', b: 'عرض', c: 'ضخامت' }, V: (d) => d.a * d.b * d.c, f: 'a×b×t' },
  joist: {
    label: 'تیرچه بلوک', use: { a: 'طول', b: 'عرض', c: 'ضخامت کل' },
    ex: [{ k: 't', l: 'دال رویه', u: 'm', v: 0.05 }, { k: 'bw', l: 'عرض تیرچه', u: 'm', v: 0.12 }, { k: 's', l: 'فاصله تیرچه', u: 'm', v: 0.55 }],
    V: (d) => d.a * d.b * d.t + (Math.floor(d.b / Math.max(d.s, 0.01)) + 1) * d.bw * Math.max(0, d.c - d.t) * d.a,
    f: 'a·b·t + n·bw·(h−t)·a'
  },
  composite: { label: 'کامپوزیت (عرشه)', use: { a: 'طول', b: 'عرض', c: 'ضخامت بتن' }, V: (d) => d.a * d.b * d.c, f: 'a×b×t' },
  bubble: { label: 'دال حبابدار (کوبیاکس)', use: { a: 'طول', b: 'عرض', c: 'ضخامت' }, ex: [{ k: 'k', l: 'ضریب توخالی', u: '—', v: 0.35 }], V: (d) => d.a * d.b * d.c * (1 - d.k), f: 'a·b·t·(۱−k)' },
  hollow: { label: 'دال مجوف (U-Boot)', use: { a: 'طول', b: 'عرض', c: 'ضخامت' }, ex: [{ k: 'k', l: 'ضریب توخالی', u: '—', v: 0.30 }], V: (d) => d.a * d.b * d.c * (1 - d.k), f: 'a·b·t·(۱−k)' },
  stair: { label: 'پله', use: { a: 'طول', b: 'عرض', c: 'ضخامت میانگین' }, V: (d) => d.a * d.b * d.c, f: 'a×b×t' },
  ramp: { label: 'رمپ', use: { a: 'طول', b: 'عرض', c: 'ضخامت' }, V: (d) => d.a * d.b * d.c, f: 'a×b×t' },
  other: { label: 'سایر (دستی)', manual: true, use: {}, V: (d) => d.manual, f: 'ورود دستی' }
};

/* ============================================================
   پس از سازه
   ============================================================ */
const POST_TYPES = {
  plasterG: { cat: 'nazok', label: 'اندود گچ', unit: 'm²', op: true, faces: true, q: (d) => (d.a * d.c - d.op) * d.faces, f: '(a·h − بازشو) × وجه' },
  plasterC: { cat: 'nazok', label: 'اندود سیمانی', unit: 'm²', op: true, faces: true, q: (d) => (d.a * d.c - d.op) * d.faces, f: '(a·h − بازشو) × وجه' },
  tile: { cat: 'nazok', label: 'کاشی / سرامیک', unit: 'm²', op: true, q: (d) => d.a * d.c - d.op, f: 'a·h − بازشو' },
  stone: { cat: 'nazok', label: 'سنگ‌کاری نما', unit: 'm²', op: true, q: (d) => d.a * d.c - d.op, f: 'a·h − بازشو' },
  paint: { cat: 'nazok', label: 'نقاشی', unit: 'm²', op: true, faces: true, q: (d) => (d.a * d.c - d.op) * d.faces, f: '(a·h − بازشو) × وجه' },
  knauf: { cat: 'nazok', label: 'کناف سقف', unit: 'm²', q: (d) => d.a * d.b, f: 'a × b' },
  door: { cat: 'nazok', label: 'درب و پنجره', unit: 'm²', q: (d) => d.a * d.b, f: 'a × b' },

  lean2: { cat: 'saft', label: 'بتن مگر', unit: 'm³', q: (d) => d.a * d.b * d.c, f: 'a×b×t' },
  blockage: { cat: 'saft', label: 'بلوکاژ', unit: 'm³', q: (d) => d.a * d.b * d.c, f: 'a×b×h' },
  waterpf: { cat: 'saft', label: 'عایق رطوبتی', unit: 'm²', q: (d) => d.a * d.b, f: 'a × b' },
  insul: { cat: 'saft', label: 'عایق حرارتی', unit: 'm²', q: (d) => d.a * d.b, f: 'a × b' },
  screed: { cat: 'saft', label: 'کفسازی', unit: 'm²', q: (d) => d.a * d.b, f: 'a × b' },
  slope: { cat: 'saft', label: 'شیب‌بندی', unit: 'm³', q: (d) => d.a * d.b * d.c, f: 'a×b×t' },
  ajor: { cat: 'saft', label: 'آجرکاری', unit: 'm²', op: true, q: (d) => d.a * d.c - d.op, f: 'a·h − بازشو' },

  brick: { cat: 'tigh', label: 'تیغه بلوک سفالی', unit: 'm²', op: true, q: (d) => d.a * d.c - d.op, f: 'a·h − بازشو' },
  aac: { cat: 'tigh', label: 'تیغه AAC', unit: 'm²', op: true, q: (d) => d.a * d.c - d.op, f: 'a·h − بازشو' },
  knaufP: { cat: 'tigh', label: 'پارتیشن کناف', unit: 'm²', op: true, q: (d) => d.a * d.c - d.op, f: 'a·h − بازشو' },
  panel: { cat: 'tigh', label: 'پانل بتنی / گچی', unit: 'm²', op: true, q: (d) => d.a * d.c - d.op, f: 'a·h − بازشو' },
  glass: { cat: 'tigh', label: 'پارتیشن شیشه‌ای', unit: 'm²', op: true, q: (d) => d.a * d.c - d.op, f: 'a·h − بازشو' }
};

const MATERIALS = {
  nazok: ['گچ ساختمانی', 'گچ پلیمری', 'سیمان سفید', 'کاشی لعاب‌دار', 'سرامیک', 'سنگ تراورتن', 'سنگ گرانیت', 'رنگ پلاستیک', 'رنگ اکریلیک', 'کناف', 'MDF'],
  saft: ['بتن مگر C10', 'بلوکاژ سنگی', 'عایق ایزوگام', 'عایق پلی‌یورتان', 'پوکه معدنی', 'ماسه شسته', 'آجر فشاری'],
  tigh: ['بلوک سفالی ۱۰', 'بلوک سفالی ۱۵', 'بلوک AAC', 'کناف', 'پانل گچی', 'پانل بتنی', 'آجر فشاری']
};

/* ============================================================
   بخش‌ها
   ============================================================ */
const MODULES = {
  fw: {
    id: 'fw', order: 1, group: 'اسکلت بتنی',
    name: 'سطح نمایان قالب', tag: 'برآورد سفارش', icon: 'form', accent: 'amber',
    desc: 'سطح کامل قالب‌بندی شامل قالب کنج، با جنس، مدل، وزن و قیمت واحد',
    paramsDesc: 'ضرایب عمومی قالب‌بندی؛ روی همه اقلام این بخش اعمال می‌شود.',
    params: [
      { k: 'waste', l: 'پرت و ضایعات قالب', u: '%', v: 3, step: 0.5 },
      { k: 'price', l: 'قیمت واحد پیش‌فرض', u: 'ریال/m²', v: 0, step: 100000 },
      { k: 'weight', l: 'وزن واحد پیش‌فرض', u: 'kg/m²', v: 0, step: 0.5 }
    ]
  },
  sf: {
    id: 'sf', order: 2, group: 'اسکلت بتنی',
    name: 'سطح نمایان بتن', tag: 'صورت‌وضعیت', icon: 'surface', accent: '',
    desc: 'یک وجه، دو وجه، محیط کامل مقطع یا ضریب دستی — برای صورت‌وضعیت',
    paramsDesc: 'پارامترهای عمومی صورت‌وضعیت سطح نمایان بتن.',
    params: [
      { k: 'waste', l: 'پرت محاسبه', u: '%', v: 0, step: 0.5 },
      { k: 'price', l: 'قیمت واحد سطح', u: 'ریال/m²', v: 0, step: 100000 }
    ]
  },
  vol: {
    id: 'vol', order: 3, group: 'اسکلت بتنی',
    name: 'حجم بتن', tag: 'سفارش بتن', icon: 'cube', accent: '',
    desc: 'تمامی اجزای سازه‌ای: فونداسیون، ستون، دیوار، تیر، اویز و انواع سقف',
    paramsDesc: 'پارامترهای سفارش بتن؛ روی همه اقلام این بخش اعمال می‌شود.',
    params: [
      { k: 'waste', l: 'پرت و اضافه‌ریخت', u: '%', v: 3, step: 0.5 },
      { k: 'cement', l: 'عیار سیمان', u: 'kg/m³', v: 350, step: 10 },
      { k: 'mixer', l: 'حجم هر میکسر', u: 'm³', v: 6, step: 0.5 }
    ]
  },
  nazok: {
    id: 'nazok', order: 4, group: 'پس از سازه', cat: 'nazok',
    name: 'نازک‌کاری', tag: 'اندود و پوشش', icon: 'layers', accent: '',
    desc: 'اندود گچ و سیمانی، کاشی، سنگ، نقاشی، کناف و درب و پنجره',
    paramsDesc: 'ضرایب عمومی نازک‌کاری.',
    params: [
      { k: 'waste', l: 'پرت مصالح', u: '%', v: 5, step: 0.5 },
      { k: 'price', l: 'قیمت واحد پیش‌فرض', u: 'ریال', v: 0, step: 100000 }
    ]
  },
  saft: {
    id: 'saft', order: 5, group: 'پس از سازه', cat: 'saft',
    name: 'سفت‌کاری', tag: 'زیرکار', icon: 'brick', accent: '',
    desc: 'بتن مگر، بلوکاژ، عایق رطوبتی و حرارتی، کفسازی و شیب‌بندی',
    paramsDesc: 'ضرایب عمومی سفت‌کاری.',
    params: [
      { k: 'waste', l: 'پرت مصالح', u: '%', v: 5, step: 0.5 },
      { k: 'price', l: 'قیمت واحد پیش‌فرض', u: 'ریال', v: 0, step: 100000 }
    ]
  },
  tigh: {
    id: 'tigh', order: 6, group: 'پس از سازه', cat: 'tigh',
    name: 'تیغه‌چینی', tag: 'پارتیشن', icon: 'wall', accent: '',
    desc: 'تیغه بلوک سفالی، AAC، کناف، پانل و پارتیشن شیشه‌ای',
    paramsDesc: 'ضرایب عمومی تیغه‌چینی.',
    params: [
      { k: 'waste', l: 'پرت مصالح', u: '%', v: 5, step: 0.5 },
      { k: 'price', l: 'قیمت واحد پیش‌فرض', u: 'ریال', v: 0, step: 100000 }
    ]
  }
};
const MODULE_LIST = Object.values(MODULES).sort((a, b) => a.order - b.order);

/* ============================================================
   سه بخش اصلی
   ============================================================ */
const SECTIONS = {
  saze: {
    id: 'saze', name: 'سازه', accent: 'cyan', icon: 'saze',
    desc: 'قالب‌بندی، سطح نمایان بتن و حجم بتن — تمام اجزای سازه‌ای اسکلت بتنی',
    modules: ['fw', 'sf', 'vol']
  },
  saft: {
    id: 'saft', name: 'سفت‌کاری', accent: 'amber', icon: 'saft',
    desc: 'بتن مگر، بلوکاژ، عایق، کفسازی، شیب‌بندی و تیغه‌چینی',
    modules: ['saft', 'tigh']
  },
  nazok: {
    id: 'nazok', name: 'نازک‌کاری', accent: 'violet', icon: 'nazok',
    desc: 'اندود گچ و سیمانی، کاشی، سنگ، نقاشی، کناف و درب و پنجره',
    modules: ['nazok']
  }
};
const SECTION_LIST = [SECTIONS.saze, SECTIONS.saft, SECTIONS.nazok];

const SECT_ICONS = {
  saze: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 28h24"/><path d="M7 28V11l9-6 9 6v17"/><path d="M13 28v-8h6v8"/><path d="M7 15h18M7 21h18"/></svg>',
  saft: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="26" height="16" rx="2"/><path d="M3 16h26M11 8v8M21 16v8"/></svg>',
  nazok: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4l12 6-12 6L4 10z"/><path d="M4 16l12 6 12-6"/><path d="M4 22l12 6 12-6"/></svg>'
};

const TAB_ICONS = {
  fw: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 3v18"/>',
  sf: '<path d="M4 20l8-4 8 4-8 4z"/><path d="M4 14l8-4 8 4"/>',
  vol: '<path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 12l9-5M12 12v10M12 12L3 7"/>',
  nazok: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  saft: '<rect x="3" y="6" width="18" height="12" rx="1"/><path d="M3 12h18M9 6v6M15 12v6"/>',
  tigh: '<path d="M4 20V5h6v15"/><path d="M14 20V5h6v15"/><path d="M10 12h4"/>'
};

/* ============================================================
   داده مرجع نقشه
   ============================================================ */
const WALLDATA = {
  meta: { h: 3.70, ho: 1.20 },
  w80len: 143.82, w80op: 11.00, w80t: 0.80,
  w40len: 56.55, w40t: 0.40,
  rwlen: 370.117, rwt: 0.50
};
const H = WALLDATA.meta.h;
const HO = WALLDATA.meta.ho;

/* ============================================================
   state
   ============================================================ */
const LS_KEY = 'metre-beton-v3';

function defaultParams() {
  const o = {};
  MODULE_LIST.forEach((m) => {
    o[m.id] = {};
    m.params.forEach((p) => { o[m.id][p.k] = p.v; });
  });
  return o;
}

function newItem(mod, over = {}) {
  const base = { id: nextId(), name: '', count: 1, a: 0, b: 0, c: 0, op: 0, faces: 1, coef: 2, mat: '', model: '', price: '', wunit: '', manual: 0, x: {} };
  if (mod === 'fw') return { ...base, type: 'wall', faces: 2, ...over };
  if (mod === 'sf') return { ...base, type: 'wall', mode: 'two', ...over };
  if (mod === 'vol') return { ...base, type: 'col', ...over };
  return { ...base, type: mod === 'nazok' ? 'plasterG' : mod === 'saft' ? 'lean2' : 'brick', ...over };
}

function defaultItems() {
  return {
    fw: [
      newItem('fw', { name: 'قالب دیوار برشی ۸۰', type: 'wall', a: rnd(WALLDATA.w80len, 2), b: H, faces: 2, op: rnd(WALLDATA.w80op * HO, 2), mat: 'فلز (گالوانیزه)' }),
      newItem('fw', { name: 'قالب دیوار برشی ۴۰', type: 'wall', a: rnd(WALLDATA.w40len, 2), b: H, faces: 2, mat: 'فلز (گالوانیزه)' }),
      newItem('fw', { name: 'قالب دیوار حائل (یک وجه)', type: 'wall', a: rnd(WALLDATA.rwlen, 3), b: H, faces: 1, mat: 'فلز (گالوانیزه)' })
    ],
    sf: [
      newItem('sf', { name: 'دیوار برشی ۸۰ سانتی‌متر', type: 'wall', a: rnd(WALLDATA.w80len, 2), b: WALLDATA.w80t, c: H, op: rnd(WALLDATA.w80op * HO, 2), mode: 'two' }),
      newItem('sf', { name: 'دیوار برشی ۴۰ سانتی‌متر', type: 'wall', a: rnd(WALLDATA.w40len, 2), b: WALLDATA.w40t, c: H, mode: 'two' }),
      newItem('sf', { name: 'دیوار حائل — کل محیط', type: 'retain', a: rnd(WALLDATA.rwlen, 3), b: WALLDATA.rwt, c: H, mode: 'one' })
    ],
    vol: [
      newItem('vol', { name: 'دیوار برشی ۸۰ سانتی‌متر', type: 'shear', a: rnd(WALLDATA.w80len, 2), b: WALLDATA.w80t, c: H, op: rnd(WALLDATA.w80op * HO, 2) }),
      newItem('vol', { name: 'دیوار برشی ۴۰ سانتی‌متر', type: 'shear', a: rnd(WALLDATA.w40len, 2), b: WALLDATA.w40t, c: H }),
      newItem('vol', { name: 'دیوار حائل — کل محیط', type: 'retain', a: rnd(WALLDATA.rwlen, 3), b: WALLDATA.rwt, c: H })
    ],
    nazok: [], saft: [], tigh: []
  };
}

let state;
try {
  const raw = localStorage.getItem(LS_KEY);
  state = raw ? JSON.parse(raw) : null;
} catch (e) { state = null; }

if (!state || !state.items || !state.params) {
  state = {
    v: 3,
    project: 'بلوک E',
    page: 'home',
    sectionId: 'saze',
    moduleId: 'vol',
    settings: { cadModes: ['line', 'dim', 'att'], theme: 'dark', cadSelect: 'pick' },
    params: defaultParams(),
    items: defaultItems()
  };
}

/* اطمینان از کامل بودن ساختار */
MODULE_LIST.forEach((m) => {
  if (!state.params[m.id]) state.params[m.id] = {};
  m.params.forEach((p) => { if (state.params[m.id][p.k] === undefined) state.params[m.id][p.k] = p.v; });
  if (!Array.isArray(state.items[m.id])) state.items[m.id] = [];
});

if (!state.settings) state.settings = { cadModes: ['line', 'dim', 'att'], theme: 'dark', cadSelect: 'pick' };
if (!Array.isArray(state.settings.cadModes) || !state.settings.cadModes.length) state.settings.cadModes = ['line', 'dim', 'att'];
if (!state.settings.theme) state.settings.theme = 'dark';
if (!state.settings.cadSelect) state.settings.cadSelect = 'pick';

function applyTheme() {
  document.documentElement.dataset.theme = state.settings.theme || 'dark';
}

let lastCalc = {};

/* ============================================================
   محاسبه
   ============================================================ */
function P() { return state.params[state.moduleId] || {}; }
function mod() { return MODULES[state.moduleId]; }

function calcFw(it, p) {
  const T = FW_TYPES[it.type] || FW_TYPES.other;
  const d = { a: num(it.a), b: num(it.b), c: num(it.c), faces: num(it.faces) || 1, op: num(it.op), manual: num(it.manual) };
  const unit = Math.max(0, T.A(d));
  const cnt = num(it.count) || 0;
  const area = unit * cnt;
  const wUnit = it.wunit !== '' && it.wunit !== null && it.wunit !== undefined ? num(it.wunit) : num(p.weight);
  const price = it.price !== '' && it.price !== null && it.price !== undefined ? num(it.price) : num(p.price);
  const waste = num(p.waste) / 100;
  return { unit, cnt, area, areaW: area * (1 + waste), weight: area * (1 + waste) * wUnit, cost: area * (1 + waste) * price, price, wUnit };
}

function calcSf(it, p) {
  const M = SF_MODES[it.mode] || SF_MODES.two;
  const d = { a: num(it.a), b: num(it.b), c: num(it.c), op: num(it.op), coef: num(it.coef) || 1 };
  const om = M.op === 'coef' ? d.coef : M.op;
  const unit = Math.max(0, M.A(d) - d.op * om);
  const cnt = num(it.count) || 0;
  const area = unit * cnt;
  const waste = num(p.waste) / 100;
  return { unit, cnt, area, areaW: area * (1 + waste), cost: area * (1 + waste) * num(p.price) };
}

function calcVol(it, p) {
  const T = VOL_TYPES[it.type] || VOL_TYPES.other;
  const d = { a: num(it.a), b: num(it.b), c: num(it.c), op: num(it.op), manual: num(it.manual) };
  if (T.ex) T.ex.forEach((e) => { d[e.k] = (it.x && it.x[e.k] !== undefined && it.x[e.k] !== '') ? num(it.x[e.k]) : e.v; });
  const unit = Math.max(0, T.V(d));
  const cnt = num(it.count) || 0;
  const vol = unit * cnt;
  const waste = num(p.waste) / 100;
  return { unit, cnt, vol, volW: vol * (1 + waste) };
}

function calcPost(it, p) {
  const T = POST_TYPES[it.type] || POST_TYPES.brick;
  const d = { a: num(it.a), b: num(it.b), c: num(it.c), op: num(it.op), faces: num(it.faces) || 1, manual: num(it.manual) };
  const unit = Math.max(0, T.q(d));
  const cnt = num(it.count) || 0;
  const q = unit * cnt;
  const waste = num(p.waste) / 100;
  return { unit, cnt, q, qW: q * (1 + waste), unitName: T.unit };
}

function compute(modId) {
  const p = state.params[modId] || {};
  const items = state.items[modId] || [];
  const rows = items.map((it) => {
    if (modId === 'fw') return { it, ...calcFw(it, p) };
    if (modId === 'sf') return { it, ...calcSf(it, p) };
    if (modId === 'vol') return { it, ...calcVol(it, p) };
    return { it, ...calcPost(it, p) };
  });
  return { rows, p, items };
}

function computeAll() {
  const fw = compute('fw'), sf = compute('sf'), vol = compute('vol');
  return {
    fwArea: fw.rows.reduce((s, r) => s + r.area, 0),
    fwCost: fw.rows.reduce((s, r) => s + r.cost, 0),
    fwWeight: fw.rows.reduce((s, r) => s + r.weight, 0),
    sfArea: sf.rows.reduce((s, r) => s + r.area, 0),
    volVol: vol.rows.reduce((s, r) => s + r.vol, 0)
  };
}

/* ============================================================
   رندر — بخش‌ها
   ============================================================ */
function updatePageVisibility() {
  const home = state.page === 'home';
  $('#page-home').classList.toggle('hidden', !home);
  $('#page-section').classList.toggle('hidden', home);
}

function sectionBadge(id) {
  if (id === 'saze') {
    const a = computeAll();
    return nf(a.volVol, 1) + ' m³ بتن';
  }
  let n = 0;
  SECTIONS[id].modules.forEach((m) => { n += (state.items[m] || []).length; });
  return nf0(n) + ' قلم';
}

function renderHome() {
  $('#homeGrid').innerHTML = SECTION_LIST.map((s) => `
    <button class="home-card" data-section="${s.id}" data-accent="${s.accent}" type="button">
      <span class="hc-badge">${sectionBadge(s.id)}</span>
      <div class="hc-ico">${SECT_ICONS[s.icon] || ''}</div>
      <h3>${s.name}</h3>
      <p>${s.desc}</p>
      <div class="hc-list">${s.modules.map((mid) => `<span>${MODULES[mid].name}</span>`).join('')}</div>
      <div class="hc-go">ورود به بخش
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M15 6l-6 6 6 6"/></svg>
      </div>
    </button>
  `).join('');
}

function renderSection() {
  const s = SECTIONS[state.sectionId] || SECTIONS.saze;
  $('#secTitle').textContent = s.name;
  $('#secDesc').textContent = s.desc;
  $('#subTabs').dataset.accent = s.accent || 'cyan';
  $('#subTabs').innerHTML = s.modules.map((mid) => {
    const m = MODULES[mid];
    return `<button class="mode-btn${mid === state.moduleId ? ' active' : ''}" data-module="${mid}" type="button">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">${TAB_ICONS[mid] || ''}</svg>
      ${m.name}
    </button>`;
  }).join('');
}

function goHome() {
  state.page = 'home';
  renderAll();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function goSection(id) {
  const s = SECTIONS[id];
  if (!s) return;
  state.sectionId = id;
  if (!s.modules.includes(state.moduleId)) state.moduleId = s.modules[0];
  state.page = 'section';
  saveLocal();
  renderAll();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function goModule(id) {
  state.moduleId = id;
  saveLocal();
  renderAll();
}

/* ============================================================
   رندر — پارامترها
   ============================================================ */
function renderParams() {
  const m = mod();
  const p = P();
  $('#paramsDesc').textContent = m.paramsDesc;

  const fields = m.params.map((f) => `
    <label class="field">
      <span class="field-label">${f.l}</span>
      <span class="input-wrap">
        <input type="number" inputmode="decimal" min="0" step="${f.step || 1}" value="${p[f.k] ?? f.v}" data-param="${f.k}">
        <span class="unit">${f.u}</span>
      </span>
    </label>
  `).join('');

  $('#paramsGrid').innerHTML = `
    <label class="field">
      <span class="field-label">نام پروژه</span>
      <input class="text-input" data-proj value="${esc(state.project)}" placeholder="نام پروژه">
    </label>` + fields;

  renderDerived();
}

function renderDerived() {
  const id = state.moduleId;
  const d = compute(id);
  const A = computeAll();
  let chips = [];

  if (id === 'fw') {
    const area = d.rows.reduce((s, r) => s + r.area, 0);
    const w = d.rows.reduce((s, r) => s + r.weight, 0);
    const c = d.rows.reduce((s, r) => s + r.cost, 0);
    chips = [
      { l: 'سطح قالب', v: nf(area, 2), u: 'm²' },
      { l: 'با پرت', v: nf(area * (1 + num(d.p.waste) / 100), 2), u: 'm²' },
      { l: 'وزن کل', v: nf(w, 1), u: 'kg' },
      { l: 'مبلغ کل', v: nf0(c), u: 'ریال' }
    ];
  } else if (id === 'sf') {
    const area = d.rows.reduce((s, r) => s + r.area, 0);
    chips = [
      { l: 'سطح نمایان', v: nf(area, 2), u: 'm²' },
      { l: 'با پرت', v: nf(area * (1 + num(d.p.waste) / 100), 2), u: 'm²' },
      { l: 'تعداد اقلام', v: nf0(d.rows.length), u: 'قلم' }
    ];
  } else if (id === 'vol') {
    const v = d.rows.reduce((s, r) => s + r.vol, 0);
    const vw = v * (1 + num(d.p.waste) / 100);
    chips = [
      { l: 'حجم بتن', v: nf(v, 2), u: 'm³' },
      { l: 'با پرت', v: nf(vw, 2), u: 'm³' },
      { l: 'سیمان', v: nf(vw * num(d.p.cement) / 1000, 1), u: 'تن' },
      { l: 'میکسر', v: nf0(Math.ceil(vw / Math.max(num(d.p.mixer), 0.5))), u: 'بار' }
    ];
  } else {
    const q = d.rows.reduce((s, r) => s + r.q, 0);
    const u = d.rows[0] ? d.rows[0].unitName : 'm²';
    chips = [
      { l: 'مقدار', v: nf(q, 2), u },
      { l: 'با پرت', v: nf(q * (1 + num(d.p.waste) / 100), 2), u },
      { l: 'تعداد اقلام', v: nf0(d.rows.length), u: 'قلم' }
    ];
  }

  $('#derivedRow').innerHTML = chips.map((c) => `<span class="chip"><i>${c.l}</i><b>${c.v}</b><em>${c.u}</em></span>`).join('');
}

/* ============================================================
   رندر — اقلام
   ============================================================ */
function fieldNum(f, label, unit, val, step = 'any') {
  return `<label class="field">
    <span class="field-label">${label}</span>
    <span class="input-wrap">
      <input type="number" inputmode="decimal" min="0" step="${step}" data-f="${f}" value="${val}">
      <span class="unit">${unit}</span>
    </span>
  </label>`;
}

function countField(it) {
  return fieldNum('count', 'تعداد', 'عدد', it.count, '1');
}

function typeOptions(dict, sel) {
  return Object.entries(dict).map(([k, v]) => {
    const label = typeof v === 'string' ? v : v.label;
    return `<option value="${k}"${k === sel ? ' selected' : ''}>${label}</option>`;
  }).join('');
}

/* ---- قالب ---- */
function itemFw(it) {
  const T = FW_TYPES[it.type] || FW_TYPES.other;
  const use = T.use || {};
  let fields = '';
  if (T.manual) {
    fields = fieldNum('manual', 'سطح دستی', 'm²', it.manual) + countField(it);
  } else {
    if (use.a) fields += fieldNum('a', use.a, 'm', it.a);
    if (use.b) fields += fieldNum('b', use.b, 'm', it.b);
    if (use.c) fields += fieldNum('c', use.c, 'm', it.c);
    if (use.faces) fields += fieldNum('faces', use.faces, 'عدد', it.faces, '1');
    if (use.op) fields += fieldNum('op', use.op, 'm²', it.op);
    fields += countField(it);
  }

  const spec = `
    <div class="item-fields spec">
      <label class="field">
        <span class="field-label">جنس قالب</span>
        <select class="select" data-f="mat">
          <option value=""${!it.mat ? ' selected' : ''}>—</option>
          ${FW_MATERIALS.map((m) => `<option value="${m}"${m === it.mat ? ' selected' : ''}>${m}</option>`).join('')}
        </select>
      </label>
      <label class="field">
        <span class="field-label">مدل / کد</span>
        <input class="text-input" data-f="model" value="${esc(it.model)}" placeholder="مثلاً PANEL-60">
      </label>
      ${fieldNum('price', 'قیمت واحد', 'ریال/m²', it.price, '100000')}
      ${fieldNum('wunit', 'وزن واحد', 'kg/m²', it.wunit, '0.5')}
    </div>`;

  return `<div class="item" data-item="${it.id}">
    <div class="item-top c3">
      <input class="text-input item-name" data-f="name" value="${esc(it.name)}" placeholder="شرح قلم" aria-label="شرح قلم">
      <select class="select" data-f="type" aria-label="نوع قالب">${typeOptions(FW_TYPES, it.type)}</select>
      <button class="icon-btn" data-act="del" type="button" title="حذف قلم">×</button>
    </div>
    <div class="item-fields">${fields}</div>
    ${spec}
    <div class="item-out">
      <span>سطح قلم: <b data-out="area-${it.id}">—</b> m²</span>
      <span>وزن: <b class="green" data-out="w-${it.id}">—</b> kg</span>
      <span>مبلغ: <b class="amber" data-out="c-${it.id}">—</b> ریال</span>
      <div class="item-tools">
        <button class="cad-run" data-cad-run="${it.id}" type="button" title="خواندن طول از اتوکد">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h7v7H4z"/><path d="M13 13h7v7h-7z"/><path d="M11 7h5a2 2 0 0 1 2 2v4"/></svg>
          <span>اتومتره</span>
        </button>
        <button class="cad-cfg" data-cad-cfg="${it.id}" type="button" title="نحوه خواندن از اتوکد">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
        </button>
      </div>
    </div>
  </div>`;
}

/* ---- سطح بتن ---- */
function itemSf(it) {
  const fields =
    fieldNum('a', 'طول', 'm', it.a) +
    fieldNum('b', 'عرض / ضخامت', 'm', it.b) +
    fieldNum('c', 'ارتفاع', 'm', it.c) +
    fieldNum('op', 'بازشو', 'm²', it.op) +
    (it.mode === 'coef' ? fieldNum('coef', 'ضریب دستی', '—', it.coef) : '') +
    countField(it);

  return `<div class="item" data-item="${it.id}">
    <div class="item-top c4">
      <input class="text-input item-name" data-f="name" value="${esc(it.name)}" placeholder="شرح عضو" aria-label="شرح عضو">
      <select class="select" data-f="type" aria-label="نوع عضو">${typeOptions(SF_TYPES, it.type)}</select>
      <select class="select" data-f="mode" aria-label="حالت محاسبه">${typeOptions(SF_MODES, it.mode)}</select>
      <button class="icon-btn" data-act="del" type="button" title="حذف قلم">×</button>
    </div>
    <div class="item-fields">${fields}</div>
    <div class="item-out">
      <span>سطح واحد: <b data-out="u-${it.id}">—</b> m²</span>
      <span>سطح کل: <b data-out="a-${it.id}">—</b> m²</span>
      <div class="item-tools">
        <button class="cad-run" data-cad-run="${it.id}" type="button" title="خواندن طول از اتوکد">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h7v7H4z"/><path d="M13 13h7v7h-7z"/><path d="M11 7h5a2 2 0 0 1 2 2v4"/></svg>
          <span>اتومتره</span>
        </button>
        <button class="cad-cfg" data-cad-cfg="${it.id}" type="button" title="نحوه خواندن از اتوکد">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
        </button>
      </div>
    </div>
  </div>`;
}

/* ---- حجم بتن ---- */
function itemVol(it) {
  const T = VOL_TYPES[it.type] || VOL_TYPES.other;
  const use = T.use || {};
  let fields = '';
  if (T.manual) {
    fields = fieldNum('manual', 'حجم دستی', 'm³', it.manual) + countField(it);
  } else {
    if (use.a) fields += fieldNum('a', use.a, 'm', it.a);
    if (use.b) fields += fieldNum('b', use.b, 'm', it.b);
    if (use.c) fields += fieldNum('c', use.c, 'm', it.c);
    if (use.op) fields += fieldNum('op', use.op, 'm²', it.op);
    fields += countField(it);
  }

  let extras = '';
  if (T.ex && T.ex.length) {
    extras = `<div class="item-fields spec">${T.ex.map((e) => fieldNum('x.' + e.k, e.l, e.u, (it.x && it.x[e.k] !== undefined && it.x[e.k] !== '') ? it.x[e.k] : e.v, '0.01')).join('')}</div>`;
  }

  return `<div class="item" data-item="${it.id}">
    <div class="item-top c3">
      <input class="text-input item-name" data-f="name" value="${esc(it.name)}" placeholder="شرح عضو" aria-label="شرح عضو">
      <select class="select" data-f="type" aria-label="نوع عضو">${typeOptions(VOL_TYPES, it.type)}</select>
      <button class="icon-btn" data-act="del" type="button" title="حذف قلم">×</button>
    </div>
    <div class="item-fields">${fields}</div>
    ${extras}
    <div class="item-out">
      <span>حجم واحد: <b data-out="u-${it.id}">—</b> m³</span>
      <span>حجم کل: <b class="amber" data-out="v-${it.id}">—</b> m³</span>
      <div class="item-tools">
        <button class="cad-run" data-cad-run="${it.id}" type="button" title="خواندن طول از اتوکد">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h7v7H4z"/><path d="M13 13h7v7h-7z"/><path d="M11 7h5a2 2 0 0 1 2 2v4"/></svg>
          <span>اتومتره</span>
        </button>
        <button class="cad-cfg" data-cad-cfg="${it.id}" type="button" title="نحوه خواندن از اتوکد">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
        </button>
      </div>
    </div>
  </div>`;
}

/* ---- پس از سازه ---- */
function itemPost(it) {
  const T = POST_TYPES[it.type] || POST_TYPES.brick;
  let fields =
    fieldNum('a', 'طول', 'm', it.a) +
    fieldNum('b', 'عرض', 'm', it.b) +
    fieldNum('c', 'ارتفاع', 'm', it.c);
  if (T.op) fields += fieldNum('op', 'بازشو', 'm²', it.op);
  if (T.faces) fields += fieldNum('faces', 'وجه', 'عدد', it.faces, '1');
  fields += countField(it);

  const matList = (MATERIALS[T.cat] || []).map((m) => `<option value="${esc(m)}">`).join('');

  return `<div class="item" data-item="${it.id}">
    <div class="item-top c3">
      <input class="text-input item-name" data-f="name" value="${esc(it.name)}" placeholder="شرح کار" aria-label="شرح کار">
      <select class="select" data-f="type" aria-label="نوع کار">${typeOptions(POST_TYPES, it.type)}</select>
      <button class="icon-btn" data-act="del" type="button" title="حذف قلم">×</button>
    </div>
    <div class="item-fields">
      ${fields}
      <label class="field">
        <span class="field-label">جنس / متریال</span>
        <input class="text-input" data-f="mat" list="mat-${T.cat}-${it.id}" value="${esc(it.mat)}" placeholder="انتخاب یا ورود دستی">
        <datalist id="mat-${T.cat}-${it.id}">${matList}</datalist>
      </label>
    </div>
    <div class="item-out">
      <span>مقدار واحد: <b data-out="u-${it.id}">—</b> ${T.unit}</span>
      <span>مقدار کل: <b class="green" data-out="q-${it.id}">—</b> ${T.unit}</span>
      <div class="item-tools">
        <button class="cad-run" data-cad-run="${it.id}" type="button" title="خواندن طول از اتوکد">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h7v7H4z"/><path d="M13 13h7v7h-7z"/><path d="M11 7h5a2 2 0 0 1 2 2v4"/></svg>
          <span>اتومتره</span>
        </button>
        <button class="cad-cfg" data-cad-cfg="${it.id}" type="button" title="نحوه خواندن از اتوکد">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
        </button>
      </div>
    </div>
  </div>`;
}

function renderItems() {
  const id = state.moduleId;
  const m = mod();
  const items = state.items[id];

  $('#itemsTitle').textContent = 'اقلام — ' + m.name;
  $('#itemsDesc').textContent = id === 'fw'
    ? 'برای هر قلم نوع قالب و ابعاد را تعیین کنید؛ جنس، مدل، قیمت و وزن واحد در ردیف دوم وارد می‌شود.'
    : id === 'vol'
      ? 'هر عضو سازه‌ای یک قلم است؛ نوع را انتخاب کنید تا فیلدهای همان عضو نمایش داده شود.'
      : id === 'sf'
        ? 'حالت محاسبه هر قلم (یک وجه، دو وجه، محیط کامل یا ضریب دستی) جداگانه انتخاب می‌شود.'
        : 'نوع کار و جنس متریال را انتخاب کنید؛ متریال را می‌توانید دستی هم تایپ کنید.';

  if (!items.length) {
    $('#itemsList').innerHTML = '<div class="empty">قلمی تعریف نشده است. با دکمه «افزودن قلم» شروع کنید.</div>';
    return;
  }

  $('#itemsList').innerHTML = items.map((it) => {
    if (id === 'fw') return itemFw(it);
    if (id === 'sf') return itemSf(it);
    if (id === 'vol') return itemVol(it);
    return itemPost(it);
  }).join('');
}

/* ============================================================
   رندر — نتایج
   ============================================================ */
function kpi(label, value, unit, sub, cls = '') {
  return `<div class="kpi ${cls}">
    <span class="kpi-label">${label}</span>
    <span class="kpi-value">${value}<em>${unit}</em></span>
    <span class="kpi-sub">${sub}</span>
  </div>`;
}

function execRow(label, value, cls = '') {
  return `<div class="exec-row"><span>${label}</span><b class="${cls}">${value}</b></div>`;
}

function renderResults() {
  const id = state.moduleId;
  const m = mod();
  const d = compute(id);
  const p = d.p;
  lastCalc = d;

  $('#resultsDesc').textContent = 'جمع‌بندی ' + m.name + ' — ' + nf0(d.rows.length) + ' قلم.';

  const byType = {};
  d.rows.forEach((r) => {
    const key = id === 'sf' ? (SF_TYPES[r.it.type] || 'سایر')
      : id === 'fw' ? (FW_TYPES[r.it.type] || {}).label
        : id === 'vol' ? (VOL_TYPES[r.it.type] || {}).label
          : (POST_TYPES[r.it.type] || {}).label;
    const val = id === 'fw' ? r.area : id === 'sf' ? r.area : id === 'vol' ? r.vol : r.q;
    byType[key] = (byType[key] || 0) + val;
  });
  const entries = Object.entries(byType).sort((a, b) => b[1] - a[1]);
  const maxV = Math.max(...entries.map((e) => e[1]), 1);
  const unit = id === 'vol' ? 'm³' : id === 'post' ? (d.rows[0] ? d.rows[0].unitName : 'm²') : 'm²';

  $('#chart').innerHTML = entries.length
    ? entries.map(([k, v]) => `
      <div class="chart-row">
        <span class="chart-label" title="${esc(k)}">${esc(k)}</span>
        <span class="bar"><i style="width:${Math.max(1.5, (v / maxV) * 100).toFixed(1)}%"></i></span>
        <span class="chart-val">${nf(v, id === 'vol' ? 2 : 1)} ${unit}</span>
      </div>`).join('')
    : '<div class="empty">با تکمیل اقلام، نمودار نمایش داده می‌شود.</div>';

  if (id === 'fw') return resultsFw(d, p);
  if (id === 'sf') return resultsSf(d, p);
  if (id === 'vol') return resultsVol(d, p);
  return resultsPost(d, p);
}

function resultsFw(d, p) {
  const area = d.rows.reduce((s, r) => s + r.area, 0);
  const waste = num(p.waste) / 100;
  const areaW = area * (1 + waste);
  const weight = d.rows.reduce((s, r) => s + r.weight, 0);
  const cost = d.rows.reduce((s, r) => s + r.cost, 0);
  const corners = d.rows.filter((r) => r.it.type === 'corner').reduce((s, r) => s + r.area, 0);

  $('#kpis').innerHTML =
    kpi('سطح کل قالب', nf(area, 2), 'm²', 'با پرت ' + nf(p.waste, 1) + '٪ → ' + nf(areaW, 2) + ' m²', 'primary amber') +
    kpi('وزن کل قالب', nf(weight, 1), 'kg', 'میانگین ' + nf(area > 0 ? weight / area : 0, 1) + ' kg/m²') +
    kpi('مبلغ کل', nf0(cost), 'ریال', 'میانگین ' + nf0(area > 0 ? cost / area : 0) + ' ریال/m²') +
    kpi('سطح قالب کنج', nf(corners, 2), 'm²', nf(area > 0 ? (corners / area) * 100 : 0, 1) + '٪ از کل قالب') +
    kpi('تعداد اقلام', nf0(d.rows.length), 'قلم', 'شامل انواع قالب');

  $('#execSummary').innerHTML =
    execRow('سطح قالب (خالص)', nf(area, 2) + ' m²', 'hi') +
    execRow('پرت ' + nf(p.waste, 1) + '٪', nf(areaW - area, 2) + ' m²', 'amber') +
    execRow('سطح با پرت', nf(areaW, 2) + ' m²') +
    execRow('وزن کل', nf(weight, 1) + ' kg') +
    execRow('مبلغ کل', nf0(cost) + ' ریال', 'amber') +
    execRow('قالب کنج', nf(corners, 2) + ' m²') +
    execRow('میانگین وزن', nf(area > 0 ? weight / area : 0, 1) + ' kg/m²');

  $('#tableTitle').textContent = 'ریزش اقلام قالب‌بندی';

  const body = d.rows.map((r, i) => {
    const T = FW_TYPES[r.it.type] || {};
    const dims = [r.it.a, r.it.b, r.it.c].filter((v) => num(v) > 0).map((v) => nf(v, 2)).join(' × ');
    return `<tr>
      <td class="dim">${i + 1}</td>
      <td class="name">${esc(r.it.name || T.label || '—')}<small>${esc(T.label || '')}${r.it.model ? ' • ' + esc(r.it.model) : ''}</small></td>
      <td>${dims || '—'}</td>
      <td>${nf(r.cnt, 0)}</td>
      <td>${nf(r.unit, 2)}</td>
      <td class="strong">${nf(r.area, 2)}</td>
      <td>${nf(r.weight, 1)}</td>
      <td>${nf0(r.cost)}</td>
    </tr>`;
  }).join('');

  $('#mainTable').innerHTML = `
    <thead><tr>
      <th>#</th><th>شرح</th><th>ابعاد<br><span>m</span></th><th>تعداد</th>
      <th>سطح واحد<br><span>m²</span></th><th>سطح کل<br><span>m²</span></th>
      <th>وزن<br><span>kg</span></th><th>مبلغ<br><span>ریال</span></th>
    </tr></thead>
    <tbody>${body || '<tr><td colspan="8" class="dim">قلمی ثبت نشده است</td></tr>'}</tbody>
    <tfoot><tr>
      <td>جمع کل</td><td>—</td><td>—</td><td>${nf0(d.rows.reduce((s, r) => s + r.cnt, 0))}</td>
      <td>—</td><td>${nf(area, 2)}</td><td>${nf(weight, 1)}</td><td>${nf0(cost)}</td>
    </tr></tfoot>`;

  $('#helpBody').innerHTML = helpFw();
  renderPrintMeta('قالب‌بندی', [['سطح قالب', nf(area, 2) + ' m²'], ['وزن کل', nf(weight, 1) + ' kg'], ['مبلغ', nf0(cost) + ' ریال'], ['قالب کنج', nf(corners, 2) + ' m²']]);
}

function resultsSf(d, p) {
  const area = d.rows.reduce((s, r) => s + r.area, 0);
  const waste = num(p.waste) / 100;
  const areaW = area * (1 + waste);
  const cost = d.rows.reduce((s, r) => s + r.cost, 0);
  const oneFace = d.rows.filter((r) => r.it.mode === 'one').reduce((s, r) => s + r.area, 0);

  $('#kpis').innerHTML =
    kpi('سطح نمایان کل', nf(area, 2), 'm²', 'مبنای صورت‌وضعیت', 'primary') +
    kpi('سطح با پرت', nf(areaW, 2), 'm²', 'پرت ' + nf(p.waste, 1) + '٪') +
    kpi('مبلغ', nf0(cost), 'ریال', 'بر اساس قیمت واحد واردشده') +
    kpi('یک‌وجه', nf(oneFace, 2), 'm²', nf(area > 0 ? (oneFace / area) * 100 : 0, 1) + '٪ از کل') +
    kpi('تعداد اقلام', nf0(d.rows.length), 'قلم', 'با حالت‌های مختلف');

  $('#execSummary').innerHTML =
    execRow('سطح نمایان', nf(area, 2) + ' m²', 'hi') +
    execRow('سطح با پرت', nf(areaW, 2) + ' m²') +
    execRow('مبلغ', nf0(cost) + ' ریال', 'amber') +
    execRow('یک‌وجه (بیرونی)', nf(oneFace, 2) + ' m²') +
    execRow('دو وجه', nf(d.rows.filter((r) => r.it.mode === 'two').reduce((s, r) => s + r.area, 0), 2) + ' m²') +
    execRow('محیط کامل', nf(d.rows.filter((r) => r.it.mode === 'perim').reduce((s, r) => s + r.area, 0), 2) + ' m²');

  $('#tableTitle').textContent = 'ریزش اقلام سطح نمایان بتن';

  const body = d.rows.map((r, i) => {
    const dims = [r.it.a, r.it.b, r.it.c].filter((v) => num(v) > 0).map((v) => nf(v, 2)).join(' × ');
    return `<tr>
      <td class="dim">${i + 1}</td>
      <td class="name">${esc(r.it.name || SF_TYPES[r.it.type] || '—')}<small>${esc(SF_TYPES[r.it.type] || '')} • ${esc((SF_MODES[r.it.mode] || {}).label || '')}</small></td>
      <td>${dims || '—'}</td>
      <td>${nf(num(r.it.op), 2)}</td>
      <td>${nf(r.cnt, 0)}</td>
      <td>${nf(r.unit, 2)}</td>
      <td class="strong">${nf(r.area, 2)}</td>
    </tr>`;
  }).join('');

  $('#mainTable').innerHTML = `
    <thead><tr>
      <th>#</th><th>شرح</th><th>ابعاد<br><span>m</span></th><th>بازشو<br><span>m²</span></th>
      <th>تعداد</th><th>سطح واحد<br><span>m²</span></th><th>سطح کل<br><span>m²</span></th>
    </tr></thead>
    <tbody>${body || '<tr><td colspan="7" class="dim">قلمی ثبت نشده است</td></tr>'}</tbody>
    <tfoot><tr>
      <td>جمع کل</td><td>—</td><td>—</td><td>—</td>
      <td>${nf0(d.rows.reduce((s, r) => s + r.cnt, 0))}</td><td>—</td><td>${nf(area, 2)}</td>
    </tr></tfoot>`;

  $('#helpBody').innerHTML = helpSf();
  renderPrintMeta('سطح نمایان بتن', [['سطح نمایان', nf(area, 2) + ' m²'], ['با پرت', nf(areaW, 2) + ' m²'], ['مبلغ', nf0(cost) + ' ریال'], ['تعداد اقلام', nf0(d.rows.length)]]);
}

function resultsVol(d, p) {
  const vol = d.rows.reduce((s, r) => s + r.vol, 0);
  const waste = num(p.waste) / 100;
  const volW = vol * (1 + waste);
  const cement = volW * num(p.cement) / 1000;
  const mixers = Math.ceil(volW / Math.max(num(p.mixer), 0.5));
  const drops = d.rows.filter((r) => r.it.type === 'drop').reduce((s, r) => s + r.vol, 0);
  const slabs = d.rows.filter((r) => ['slab', 'joist', 'composite', 'bubble', 'hollow'].includes(r.it.type)).reduce((s, r) => s + r.vol, 0);

  $('#kpis').innerHTML =
    kpi('حجم کل بتن', nf(vol, 2), 'm³', 'با پرت ' + nf(p.waste, 1) + '٪ → ' + nf(volW, 2) + ' m³', 'primary') +
    kpi('وزن سیمان', nf(cement, 1), 'تن', 'عیار ' + nf0(p.cement) + ' kg/m³') +
    kpi('تعداد میکسر', nf0(mixers), 'بار', 'حجم هر میکسر ' + nf(p.mixer, 1) + ' m³') +
    kpi('حجم سقف‌ها', nf(slabs, 2), 'm³', nf(vol > 0 ? (slabs / vol) * 100 : 0, 1) + '٪ از کل') +
    kpi('اویز تیر', nf(drops, 2), 'm³', nf(vol > 0 ? (drops / vol) * 100 : 0, 1) + '٪ از کل');

  $('#execSummary').innerHTML =
    execRow('حجم بتن (خالص)', nf(vol, 2) + ' m³', 'hi') +
    execRow('پرت ' + nf(p.waste, 1) + '٪', nf(volW - vol, 2) + ' m³', 'amber') +
    execRow('حجم سفارش', nf(volW, 2) + ' m³', 'amber') +
    execRow('سیمان', nf(cement, 1) + ' تن') +
    execRow('میکسر', nf0(mixers) + ' بار') +
    execRow('سقف‌ها', nf(slabs, 2) + ' m³') +
    execRow('اویز تیر', nf(drops, 2) + ' m³') +
    execRow('تعداد اقلام', nf0(d.rows.length) + ' قلم');

  $('#tableTitle').textContent = 'ریزش اقلام حجم بتن';

  const body = d.rows.map((r, i) => {
    const T = VOL_TYPES[r.it.type] || {};
    const dims = [r.it.a, r.it.b, r.it.c].filter((v) => num(v) > 0).map((v) => nf(v, 2)).join(' × ');
    return `<tr>
      <td class="dim">${i + 1}</td>
      <td class="name">${esc(r.it.name || T.label || '—')}<small>${esc(T.label || '')}${T.f ? ' • ' + T.f : ''}</small></td>
      <td>${dims || '—'}</td>
      <td>${nf(r.cnt, 0)}</td>
      <td>${nf(r.unit, 3)}</td>
      <td class="strong">${nf(r.vol, 2)}</td>
      <td>${nf(vol > 0 ? (r.vol / vol) * 100 : 0, 1)}٪</td>
    </tr>`;
  }).join('');

  $('#mainTable').innerHTML = `
    <thead><tr>
      <th>#</th><th>شرح عضو</th><th>ابعاد<br><span>m</span></th><th>تعداد</th>
      <th>حجم واحد<br><span>m³</span></th><th>حجم کل<br><span>m³</span></th><th>سهم</th>
    </tr></thead>
    <tbody>${body || '<tr><td colspan="7" class="dim">عضوی ثبت نشده است</td></tr>'}</tbody>
    <tfoot><tr>
      <td>جمع کل</td><td>—</td><td>—</td>
      <td>${nf0(d.rows.reduce((s, r) => s + r.cnt, 0))}</td>
      <td>—</td><td>${nf(vol, 2)}</td><td>100٪</td>
    </tr></tfoot>`;

  $('#helpBody').innerHTML = helpVol();
  renderPrintMeta('حجم بتن', [['حجم خالص', nf(vol, 2) + ' m³'], ['حجم سفارش', nf(volW, 2) + ' m³'], ['سیمان', nf(cement, 1) + ' تن'], ['میکسر', nf0(mixers) + ' بار']]);
}

function resultsPost(d, p) {
  const q = d.rows.reduce((s, r) => s + r.q, 0);
  const waste = num(p.waste) / 100;
  const qW = q * (1 + waste);
  const unit = d.rows[0] ? d.rows[0].unitName : 'm²';
  const m2 = d.rows.filter((r) => r.unitName === 'm²').reduce((s, r) => s + r.q, 0);
  const m3 = d.rows.filter((r) => r.unitName === 'm³').reduce((s, r) => s + r.q, 0);

  $('#kpis').innerHTML =
    kpi('مقدار کل', nf(q, 2), unit, 'با پرت ' + nf(p.waste, 1) + '٪ → ' + nf(qW, 2) + ' ' + unit, 'primary') +
    kpi('سطحی (m²)', nf(m2, 2), 'm²', 'اندود، کاشی، نقاشی، تیغه') +
    kpi('حجمی (m³)', nf(m3, 2), 'm³', 'بتن مگر، بلوکاژ، شیب‌بندی') +
    kpi('تعداد اقلام', nf0(d.rows.length), 'قلم', 'در این دسته');

  $('#execSummary').innerHTML =
    execRow('مقدار خالص', nf(q, 2) + ' ' + unit, 'hi') +
    execRow('پرت ' + nf(p.waste, 1) + '٪', nf(qW - q, 2) + ' ' + unit, 'amber') +
    execRow('مقدار با پرت', nf(qW, 2) + ' ' + unit) +
    execRow('سطحی', nf(m2, 2) + ' m²') +
    execRow('حجمی', nf(m3, 2) + ' m³') +
    execRow('تعداد اقلام', nf0(d.rows.length) + ' قلم');

  $('#tableTitle').textContent = 'ریزش اقلام';

  const body = d.rows.map((r, i) => {
    const T = POST_TYPES[r.it.type] || {};
    const dims = [r.it.a, r.it.b, r.it.c].filter((v) => num(v) > 0).map((v) => nf(v, 2)).join(' × ');
    return `<tr>
      <td class="dim">${i + 1}</td>
      <td class="name">${esc(r.it.name || T.label || '—')}<small>${esc(T.label || '')}</small></td>
      <td>${esc(r.it.mat || '—')}</td>
      <td>${dims || '—'}</td>
      <td>${nf(r.cnt, 0)}</td>
      <td class="strong">${nf(r.q, 2)} <span class="dim">${r.unitName}</span></td>
    </tr>`;
  }).join('');

  $('#mainTable').innerHTML = `
    <thead><tr>
      <th>#</th><th>شرح کار</th><th>جنس / متریال</th><th>ابعاد<br><span>m</span></th>
      <th>تعداد</th><th>مقدار</th>
    </tr></thead>
    <tbody>${body || '<tr><td colspan="6" class="dim">کاری ثبت نشده است</td></tr>'}</tbody>
    <tfoot><tr>
      <td>جمع کل</td><td>—</td><td>—</td><td>—</td>
      <td>${nf0(d.rows.reduce((s, r) => s + r.cnt, 0))}</td><td>${nf(q, 2)}</td>
    </tr></tfoot>`;

  $('#helpBody').innerHTML = helpPost();
  renderPrintMeta(mod().name, [['مقدار', nf(q, 2) + ' ' + unit], ['با پرت', nf(qW, 2) + ' ' + unit], ['سطحی', nf(m2, 2) + ' m²'], ['حجمی', nf(m3, 2) + ' m³']]);
}

function renderPrintMeta(title, pairs) {
  $('#printMeta').innerHTML = `
    <div class="pm-title">${esc(state.project || '')} — متره ${esc(title)}</div>
    <div class="pm-grid">${pairs.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;
}

/* ============================================================
   رندر — نوار خلاصه
   ============================================================ */
function renderSummary() {
  const a = computeAll();
  $('#sumModule').textContent = state.page === 'home' ? 'خانه' : mod().name;
  $('#sumFw').textContent = nf(a.fwArea, 1) + ' m²';
  $('#sumSf').textContent = nf(a.sfArea, 1) + ' m²';
  $('#sumVol').textContent = nf(a.volVol, 1) + ' m³';
  $('#sumCost').textContent = nf0(a.fwCost) + ' ریال';
}

/* ============================================================
   رندر — مقادیر زنده اقلام
   ============================================================ */
function updateItemOutputs() {
  const id = state.moduleId;
  const d = compute(id);
  d.rows.forEach((r) => {
    const set = (k, v) => { const el = $(`[data-out="${k}-${r.it.id}"]`); if (el) el.textContent = v; };
    if (id === 'fw') {
      set('area', nf(r.area, 2)); set('w', nf(r.weight, 1)); set('c', nf0(r.cost));
    } else if (id === 'sf') {
      set('u', nf(r.unit, 2)); set('a', nf(r.area, 2));
    } else if (id === 'vol') {
      set('u', nf(r.unit, 3)); set('v', nf(r.vol, 2));
    } else {
      set('u', nf(r.unit, 2)); set('q', nf(r.q, 2));
    }
  });
}

/* ============================================================
   راهنما
   ============================================================ */
function helpFw() {
  return `<h4>فرمول سطح قالب</h4><ul>
    ${Object.entries(FW_TYPES).filter(([, t]) => t.f).map(([, t]) => `<li><b>${t.label}:</b> <code>${t.f}</code></li>`).join('')}
  </ul>
  <h4>نکات</h4><ul>
    <li>سطح قالب برای <b>برآورد سفارش و خرید قالب</b> است و شامل تمام سطوح قالب‌بندی‌شده از جمله <b>قالب کنج</b> می‌شود.</li>
    <li>قیمت و وزن واحد اگر خالی بمانند، از مقدار پیش‌فرض بخش استفاده می‌شوند.</li>
    <li>وزن کل = سطح با پرت × وزن واحد — مبلغ کل = سطح با پرت × قیمت واحد.</li>
  </ul>`;
}

function helpSf() {
  return `<h4>حالت‌های محاسبه</h4><ul>
    ${Object.entries(SF_MODES).map(([, m]) => `<li><b>${m.label}</b></li>`).join('')}
  </ul>
  <h4>نکات</h4><ul>
    <li>سطح نمایان بتن مبنای <b>صورت‌وضعیت</b> است؛ حالت محاسبه برای هر قلم جداگانه انتخاب می‌شود.</li>
    <li>بازشو به متر مربع (یک وجه) وارد می‌شود و متناسب با حالت انتخابی کسر می‌گردد.</li>
    <li>این عدد با حجم بتن برابر نیست و نباید مبنای سفارش بتن قرار گیرد.</li>
  </ul>`;
}

function helpVol() {
  return `<h4>فرمول حجم بتن</h4><ul>
    ${Object.entries(VOL_TYPES).filter(([, t]) => t.f).map(([, t]) => `<li><b>${t.label}:</b> <code>${t.f}</code></li>`).join('')}
  </ul>
  <h4>نکات</h4><ul>
    <li>حجم بتن از هندسه خالص عضو محاسبه می‌شود و <b>با سطح نمایان × ارتفاع برابر نیست</b>؛ در محل تلاقی اعضا سطوح هم‌پوشانی دارند ولی بتن یک بار وجود دارد.</li>
    <li>برای تیر و <b>اویز تیر</b> دو قلم جداگانه بزنید تا حجم هر بخش دقیق باشد.</li>
    <li>تیرچه بلوک: <code>V = a·b·t + n·bw·(h−t)·a</code> که در آن t دال رویه، bw عرض تیرچه و s فاصله تیرچه است.</li>
    <li>کوبیاکس و دال مجوف با <b>ضریب توخالی</b> محاسبه می‌شوند.</li>
    <li>وزن سیمان = حجم سفارش × عیار سیمان.</li>
  </ul>`;
}

function helpPost() {
  return `<h4>فرمول‌ها</h4><ul>
    ${Object.entries(POST_TYPES).filter(([, t]) => t.cat === mod().cat).map(([, t]) => `<li><b>${t.label}:</b> <code>${t.f}</code> — واحد ${t.unit}</li>`).join('')}
  </ul>
  <h4>نکات</h4><ul>
    <li>جنس متریال را می‌توانید از لیست انتخاب یا دستی تایپ کنید.</li>
    <li>برای اندود و نقاشی، تعداد وجه را وارد کنید (دو طرف دیوار = ۲).</li>
  </ul>`;
}

/* ============================================================
   مودال‌ها
   ============================================================ */
function openModal(title, body, foot) {
  $('#mTitle').textContent = title;
  $('#mBody').innerHTML = body;
  $('#mFoot').innerHTML = foot || '';
  $('#overlay').classList.remove('hidden');
}
function closeModal() {
  $('#overlay').classList.add('hidden');
}
function setFoot(html) { $('#mFoot').innerHTML = html; }

/* ============================================================
   تنظیمات — پلاگین اتو متره و تم
   ============================================================ */
const THEMES = [
  { id: 'dark', name: 'تیره', bg: '#0f1724', dot: '#38bdf8' },
  { id: 'ocean', name: 'آبی', bg: '#0a1c29', dot: '#38bdf8' },
  { id: 'forest', name: 'سبز', bg: '#0a1c14', dot: '#34d399' },
  { id: 'plum', name: 'بنفش', bg: '#150e21', dot: '#a78bfa' },
  { id: 'graphite', name: 'خاکستری', bg: '#131518', dot: '#fbbf24' },
  { id: 'light', name: 'روشن', bg: '#ffffff', dot: '#0ea5e9' }
];

function modeOptions(sel) {
  const m = sel || state.settings.cadModes;
  const row = (k, t, d) => `<label class="opt">
      <input type="checkbox" data-sm="${k}" ${m.includes(k) ? 'checked' : ''}>
      <span><b>${t}</b><small>${d}</small></span>
    </label>`;
  return row('line', 'خط و پلی‌لاین', 'Line، Polyline، Arc، Circle — طول واقعی') +
    row('dim', 'اندازه (Dimension)', 'مقدار اندازه‌گذاری‌شده روی نقشه') +
    row('att', 'ویژگی بلوک (Attribute)', 'مثل SEC=800x800 — مقطع ستون خودکار پر می‌شود');
}

function bindModeChecks() {
  $$('[data-sm]').forEach((cb) => {
    cb.onchange = () => {
      const set = new Set(state.settings.cadModes);
      if (cb.checked) set.add(cb.dataset.sm); else set.delete(cb.dataset.sm);
      if (!set.size) { cb.checked = true; set.add(cb.dataset.sm); }
      state.settings.cadModes = ['line', 'dim', 'att'].filter((x) => set.has(x));
      saveLocal();
    };
  });
}

function openSettings() {
  const body = `
    <div class="settings-sec">
      <h4>پلاگین اتو متره</h4>
      <p>منبع خواندن طول از نقشه را انتخاب کنید. این تنظیم پیش‌فرض همه اقلام است و هنگام اتصال هر قلم هم قابل تغییر است.</p>
      ${modeOptions()}
    </div>
    <div class="settings-sec">
      <h4>تم</h4>
      <p>رنگ پوسته و پس‌زمینه برنامه.</p>
      <div class="theme-grid">
        ${THEMES.map((t) => `<button class="theme-swatch ${state.settings.theme === t.id ? 'on' : ''}" data-theme-btn="${t.id}" type="button">
          <span class="theme-dot" style="background:${t.bg};box-shadow:inset 0 0 0 3px ${t.dot}"></span>${t.name}
        </button>`).join('')}
      </div>
    </div>`;
  openModal('تنظیمات', body, '<button class="btn small" id="mDone" type="button">بستن</button>');
  bindModeChecks();
  $$('[data-theme-btn]').forEach((b) => {
    b.onclick = () => {
      state.settings.theme = b.dataset.themeBtn;
      applyTheme();
      saveLocal();
      $$('[data-theme-btn]').forEach((x) => x.classList.toggle('on', x === b));
    };
  });
  $('#mDone').onclick = closeModal;
}

/* ============================================================
   پلاگین اتو متره
   ============================================================ */
let cadBusy = false;

function parseSec(name, attr) {
  const t = (name || '') + ' ' + (attr || '');
  const m = t.match(/(\d{2,4})\s*[x×X*]\s*(\d{2,4})/);
  if (m) {
    const a = +m[1] / 1000, b = +m[2] / 1000;
    if (a > 0 && b > 0 && a < 3 && b < 3) return { a, b };
  }
  return null;
}

function parseCad(text) {
  const lines = String(text).split(/\r?\n/);
  const rows = [];
  let inSum = false;
  for (const ln of lines) {
    if (!ln.trim()) continue;
    if (ln.startsWith('#SUMMARY')) { inSum = true; continue; }
    if (inSum) continue;
    if (ln.startsWith('TYPE|')) continue;
    const p = ln.split('|');
    if (p.length < 6) continue;
    const rec = { type: p[0], layer: p[1], len: num(p[2]), area: num(p[3]), name: p[4], attr: p[5] };
    rec.sec = parseSec(rec.name, rec.attr);
    rows.push(rec);
  }
  return rows;
}

/* ---------- چرخ‌دنده: نحوه خواندن ---------- */
function openModeModal() {
  const sel = state.settings.cadSelect || 'pick';
  const body = `
    <p class="cad-note">نحوه کار دکمه <b>اتومتره</b> را اینجا تعیین کنید.</p>
    <div class="settings-sec" style="margin-bottom:14px">
      <h4>روش انتخاب</h4>
      <p>بعد از زدن دکمه، چه اتفاقی بیفتد؟</p>
      <label class="opt">
        <input type="radio" name="selmode" value="pick" ${sel === 'pick' ? 'checked' : ''}>
        <span><b>خودم در اتوکد انتخاب می‌کنم</b><small>اتوکد جلو می‌آید و منتظر می‌ماند تا اشیا را انتخاب و Enter بزنید</small></span>
      </label>
      <label class="opt">
        <input type="radio" name="selmode" value="current" ${sel === 'current' ? 'checked' : ''}>
        <span><b>از انتخاب فعلی نقشه</b><small>هر چه از قبل در اتوکد انتخاب شده است، بدون پرسش خوانده می‌شود</small></span>
      </label>
    </div>
    <div class="settings-sec" style="margin-bottom:10px">
      <h4>منبع خواندن</h4>
      <p>طول از کدام نوع شیء خوانده شود.</p>
      ${modeOptions()}
    </div>
    <div class="cad-status" id="cadBox">برای بررسی اتصال، «تست اتصال» را بزنید.</div>`;

  openModal('نحوه خواندن از اتوکد', body,
    `<button class="btn small" id="cadTest" type="button">تست اتصال</button>
     <button class="btn small" id="mDone" type="button">بستن</button>`);

  bindModeChecks();
  $$('input[name="selmode"]').forEach((r) => {
    r.onchange = () => {
      if (!r.checked) return;
      state.settings.cadSelect = r.value;
      saveLocal();
    };
  });
  $('#mDone').onclick = closeModal;

  $('#cadTest').onclick = async () => {
    const b = $('#cadBox');
    if (!window.api?.cadTest) { b.className = 'cad-status err'; b.textContent = 'فقط در نسخه ویندوزی.'; return; }
    b.className = 'cad-status wait';
    b.textContent = 'در حال تست اتصال...';
    const r = await window.api.cadTest();
    if (r && r.ok) {
      const parts = String(r.out).split('|');
      b.className = 'cad-status ok';
      b.textContent = 'اتصال برقرار است — نسخه ' + (parts[1] || '?') + ' — نقشه: ' + parts.slice(2).join('|');
    } else {
      b.className = 'cad-status err';
      b.textContent = 'اتصال برقرار نشد — ' + ((r && (r.out || r.err)) || 'خطای نامشخص');
    }
  };
}

/* ---------- اجرای خواندن برای یک قلم ---------- */
async function runCad(itemId) {
  if (cadBusy) { toast('در حال خواندن از اتوکد — کمی صبر کنید'); return; }
  const it = findItem(itemId);
  if (!it) return;
  if (!window.api?.cadConnect) { toast('این قابلیت فقط در نسخه ویندوزی است'); return; }

  cadBusy = true;
  const btn = document.querySelector('[data-cad-run="' + itemId + '"]');
  const span = btn ? btn.querySelector('span') : null;
  const original = span ? span.textContent : 'اتومتره';
  if (btn) btn.classList.add('busy');
  if (span) span.textContent = 'صبر...';

  const restore = () => {
    cadBusy = false;
    if (btn) btn.classList.remove('busy');
    if (span) span.textContent = original;
  };

  let r;
  try {
    r = await window.api.cadConnect(state.settings.cadModes, state.settings.cadSelect);
  } catch (err) {
    restore();
    toast('خطا: ' + err.message);
    return;
  }

  if (!r || !r.ok) {
    restore();
    const msg = {
      MULTIPLE_CAD_INSTANCES: 'چند نمونه AutoCAD باز است؛ فقط نمونه موردنظر را باز نگه دارید.',
      NOACAD: 'اتوکد در حال اجرا نیست. اول اتوکد را باز کنید.',
      NODOC: 'در اتوکد هیچ نقشه‌ای باز نیست.',
      BUSY: 'اتوکد مشغول است — یک بار ESC بزنید و دوباره بزنید.',
      NOLSP: 'فایل لیسپ پیدا نشد.',
      COPYFAIL: 'کپی لیسپ در پوشه موقت ناموفق بود.'
    }[r && r.code];
    toast(msg || ('اتصال برقرار نشد' + (r && r.detail ? ' — ' + String(r.detail).slice(0, 80) : '')));
    return;
  }

  if (span) span.textContent = (state.settings.cadSelect === 'current') ? 'خواندن…' : 'انتخاب کنید…';
  const w = await waitForCad();
  restore();

  if (!w.ok) {
    const msg = {
      EMPTY: 'در اتوکد هیچ شیئی انتخاب نشده — اول اشیا را انتخاب کنید، بعد اتومتره را بزنید.',
      BUSY: 'اتوکد فرمان را نپذیرفت — یک بار ESC بزنید و دوباره تلاش کنید.',
      NOACAD: 'اتوکد بسته شد.',
      NODOC: 'نقشه‌ای باز نیست.',
      DRAWING_CHANGED: 'نقشه یا نمونه اتوکد تغییر کرده؛ دوباره برداشت کنید.',
      CANCELLED: 'برداشت لغو شد یا اتوکد هنگام استخراج خطا داد.',
      LISP_LOAD_BLOCKED: 'بارگذاری مستقیم ابزار داخلی توسط اتوکد پذیرفته نشد. تنظیمات امنیتی تغییر نکرده است.',
      TIMEOUT: 'پاسخی از اتوکد نرسید — دوباره تلاش کنید.'
    }[w.code];
    toast(msg || 'اتصال ناموفق بود');
    return;
  }

  const res = await window.api.readCad();
  if (!res) { toast('فایل خروجی اتوکد پیدا نشد'); return; }
  const rows = parseCad(res.text);
  if (!rows.length) { toast('شیء قابل استفاده‌ای خوانده نشد'); return; }

  if (rows.length === 1) applySum(itemId, rows);
  else openSumPicker(itemId, rows);
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function waitForCad() {
  const t0 = Date.now();
  while (Date.now() - t0 < 180000) {
    await sleep(900);
    const st = await window.api.cadStatus();
    if (!st) continue;
    if (st.status && st.status.startsWith('DONE')) return { ok: true };
    if (st.status && st.status.startsWith('EMPTY')) return { ok: false, code: 'EMPTY' };
    if (st.status && st.status.startsWith('FAIL')) {
      const c = st.status.split('|')[1] || 'FAIL';
      return { ok: false, code: c, detail: st.status };
    }
  }
  return { ok: false, code: 'TIMEOUT' };
}

function applySum(itemId, rows) {
  const it = findItem(itemId);
  if (!it || !rows.length) return;
  const total = rows.reduce((s, r) => s + (r.len || 0), 0);
  it.a = rnd(total, 3);
  if (rows.length === 1 && rows[0].sec) {
    if (!num(it.b)) it.b = rnd(rows[0].sec.a, 3);
    if (!num(it.c)) it.c = rnd(rows[0].sec.b, 3);
  }
  saveLocal();
  renderItems();
  recalc();
  toast(rows.length > 1
    ? 'جمع ' + nf0(rows.length) + ' شیء = ' + nf(total, 2) + ' متر اعمال شد'
    : 'طول ' + nf(total, 2) + ' متر اعمال شد');
}

function openSumPicker(itemId, rows) {
  const body = `
    <p class="cad-note">${nf0(rows.length)} شیء خوانده شد. هر کدام را می‌خواهید تیک بزنید —
    جمع طول‌های انتخاب‌شده در قلم می‌نشیند.</p>
    <div class="table-wrap cad-table">
      <table style="min-width:0">
        <thead><tr>
          <th style="width:40px"><input type="checkbox" id="cadAll" checked title="همه"></th>
          <th>نوع</th><th>لایه</th><th>طول<br><span>m</span></th><th>مقطع<br><span>m</span></th>
        </tr></thead>
        <tbody>
          ${rows.map((r, i) => `<tr>
            <td><input type="checkbox" class="cadrow" data-i="${i}" checked></td>
            <td class="dim">${esc(r.type)}</td>
            <td class="name">${esc(r.layer)}${r.name ? '<small>' + esc(r.name) + '</small>' : ''}</td>
            <td>${nf(r.len, 3)}</td>
            <td>${r.sec ? nf(r.sec.a, 2) + '×' + nf(r.sec.b, 2) : '—'}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
    <div class="cad-result">
      <span class="chip"><i>تعداد</i><b id="cadCount">${nf0(rows.length)}</b></span>
      <span class="chip"><i>جمع طول</i><b id="cadTotal">${nf(rows.reduce((a, r) => a + r.len, 0), 2)}</b><em>m</em></span>
    </div>`;

  openModal('انتخاب و جمع', body,
    `<button class="btn small" id="cadApply" type="button">اعمال جمع</button>
     <button class="btn small ghost" id="mDone" type="button">انصراف</button>`);

  const picked = () => $$('.cadrow').filter((c) => c.checked).map((c) => rows[+c.dataset.i]);

  const update = () => {
    const list = picked();
    $('#cadCount').textContent = nf0(list.length);
    $('#cadTotal').textContent = nf(list.reduce((a, r) => a + r.len, 0), 2);
    $('#cadApply').disabled = !list.length;
    const all = $('#cadAll');
    if (all) all.checked = list.length === rows.length;
  };

  $$('.cadrow').forEach((c) => { c.onchange = update; });
  const all = $('#cadAll');
  if (all) all.onchange = () => {
    $$('.cadrow').forEach((c) => { c.checked = all.checked; });
    update();
  };

  $('#mDone').onclick = closeModal;
  $('#cadApply').onclick = () => {
    const list = picked();
    if (!list.length) return;
    closeModal();
    applySum(itemId, list);
  };
  update();
}

/* ============================================================
   ذخیره
   ============================================================ */
function saveLocal() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}

async function saveProject() {
  const data = JSON.stringify(state, null, 2);
  const name = 'متره بتن - ' + (state.project || 'پروژه') + '.json';
  if (window.api?.saveText) {
    const p = await window.api.saveText(name, data);
    if (p) toast('پروژه ذخیره شد');
  } else {
    downloadBlob(new Blob([data], { type: 'application/json' }), name);
    toast('پروژه دانلود شد');
  }
}

async function openProject() {
  if (window.api?.openText) {
    const r = await window.api.openText();
    if (!r) return;
    try {
      const o = JSON.parse(r.data);
      if (!o.items) throw new Error('bad');
      state = o;
      MODULE_LIST.forEach((m) => {
        if (!state.params[m.id]) state.params[m.id] = {};
        if (!Array.isArray(state.items[m.id])) state.items[m.id] = [];
      });
      saveLocal(); renderAll();
      toast('پروژه باز شد');
    } catch (e) { toast('فایل معتبر نیست'); }
  } else {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try { state = JSON.parse(rd.result); saveLocal(); renderAll(); toast('پروژه باز شد'); }
        catch (e) { toast('فایل معتبر نیست'); }
      };
      rd.readAsText(f);
    };
    inp.click();
  }
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

let toastT;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ============================================================
   XLSX
   ============================================================ */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();
function crc32(u8) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function zipStore(files) {
  const enc = new TextEncoder();
  const parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const nameB = enc.encode(f.name);
    const data = f.data;
    const crc = crc32(data);
    const lh = new Uint8Array(30 + nameB.length);
    const dv = new DataView(lh.buffer);
    dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true);
    dv.setUint16(8, 0, true); dv.setUint16(10, 0, true); dv.setUint16(12, 0x21, true);
    dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
    dv.setUint16(26, nameB.length, true); dv.setUint16(28, 0, true);
    lh.set(nameB, 30);
    parts.push(lh, data);

    const cd = new Uint8Array(46 + nameB.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint16(12, 0, true); cv.setUint16(14, 0x21, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameB.length, true); cv.setUint32(42, offset, true);
    cd.set(nameB, 46);
    central.push(cd);
    offset += lh.length + data.length;
  }
  const cdSize = central.reduce((s, c) => s + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
  return new Blob([...parts, ...central, eocd], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="0.00"/><numFmt numFmtId="165" formatCode="0.000"/><numFmt numFmtId="166" formatCode="#,##0.00"/></numFmts>
<fonts count="5">
<font><sz val="10"/><name val="Tahoma"/></font>
<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Tahoma"/></font>
<font><b/><sz val="10"/><color rgb="FF1E5C3A"/><name val="Tahoma"/></font>
<font><b/><sz val="10"/><color rgb="FF7F6000"/><name val="Tahoma"/></font>
<font><sz val="9"/><color rgb="FF6B7A90"/><name val="Tahoma"/></font>
</fonts>
<fills count="7">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF1F3864"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF2E5C8A"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE2EFDA"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFD6E4F0"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FFBFBFBF"/></left><right style="thin"><color rgb="FFBFBFBF"/></right><top style="thin"><color rgb="FFBFBFBF"/></top><bottom style="thin"><color rgb="FFBFBFBF"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="10">
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"><alignment horizontal="center" vertical="center" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" readingOrder="2"/></xf>
<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" readingOrder="2"/></xf>
<xf numFmtId="166" fontId="2" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" readingOrder="2"/></xf>
<xf numFmtId="166" fontId="3" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="1" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" readingOrder="2"/></xf>
<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" readingOrder="2"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1" readingOrder="2"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const colLetter = (n) => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const xesc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function sheetXml(sh) {
  const rows = sh.rows.map((row, ri) => {
    const cells = row.map((cell, ci) => {
      if (cell === null || cell === undefined || cell === '') return '';
      const ref = colLetter(ci + 1) + (ri + 1);
      const st = cell.s !== undefined ? cell.s : 0;
      if (typeof cell === 'number' || (cell && typeof cell.v === 'number')) {
        const v = typeof cell === 'number' ? cell : cell.v;
        return `<c r="${ref}" s="${st}"><v>${v}</v></c>`;
      }
      const v = typeof cell === 'string' ? cell : cell.v;
      return `<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${xesc(v)}</t></is></c>`;
    }).join('');
    return `<row r="${ri + 1}" ht="20" customHeight="1">${cells}</row>`;
  }).join('');
  const cols = (sh.widths || []).map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const merges = (sh.merges || []).map((m) => `<mergeCell ref="${m}"/>`).join('');
  const sel = sh.selected ? ' tabSelected="1"' : '';
  const maxC = Math.max(1, ...sh.rows.map((r) => r.length));
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<dimension ref="A1:${colLetter(maxC)}${Math.max(1, sh.rows.length)}"/>
<sheetViews><sheetView${sel} rightToLeft="1" workbookViewId="0"/></sheetViews>
<sheetFormatPr defaultRowHeight="18"/>
${cols ? `<cols>${cols}</cols>` : ''}
<sheetData>${rows}</sheetData>
${merges ? `<mergeCells count="${(sh.merges || []).length}">${merges}</mergeCells>` : ''}
<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
}

function buildXlsx(sheets) {
  const enc = new TextEncoder();
  const ct = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;
  const wbXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets>${sheets.map((s, i) => `<sheet name="${xesc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>
</workbook>`;
  const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}
<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
  const files = [
    { name: '[Content_Types].xml', data: enc.encode(ct) },
    { name: '_rels/.rels', data: enc.encode(rels) },
    { name: 'xl/workbook.xml', data: enc.encode(wbXml) },
    { name: 'xl/_rels/workbook.xml.rels', data: enc.encode(wbRels) },
    { name: 'xl/styles.xml', data: enc.encode(STYLES_XML) },
    ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: enc.encode(sheetXml(s)) }))
  ];
  return zipStore(files);
}

const T = (v, s = 1) => ({ v, s });
const N = (v, s = 4) => ({ v: Math.round((isFinite(v) ? v : 0) * 1000) / 1000, s });

function buildSheets() {
  const sheets = [];
  const a = computeAll();

  /* summary */
  const s0 = { name: 'خلاصه', widths: [6, 32, 14, 10, 14, 16], rows: [], merges: ['A1:F1', 'A2:F2'] };
  s0.rows.push([T('خلاصه متره — قالب، سطح نمایان و حجم بتن', 1)]);
  s0.rows.push([T('پروژه: ' + (state.project || '') + '   |   تاریخ: ' + new Date().toLocaleDateString('fa-IR'), 2)]);
  s0.rows.push([]);
  s0.rows.push([T('بخش', 2), T('شرح', 2), T('مقدار', 2), T('واحد', 2), T('تعداد اقلام', 2), T('ملاحظات', 2)]);
  s0.rows.push([T('اسکلت', 3), T('سطح نمایان قالب', 3), N(a.fwArea), T('m²', 0), N(state.items.fw.length), T('شامل قالب کنج', 0)]);
  s0.rows.push([T('اسکلت', 3), T('سطح نمایان بتن', 3), N(a.sfArea), T('m²', 0), N(state.items.sf.length), T('صورت‌وضعیت', 0)]);
  s0.rows.push([T('اسکلت', 3), T('حجم بتن', 3), N(a.volVol), T('m³', 0), N(state.items.vol.length), T('سفارش بتن', 0)]);
  s0.rows.push([T('قالب', 3), T('وزن کل قالب', 3), N(a.fwWeight), T('kg', 0), T('', 0), T('', 0)]);
  s0.rows.push([T('قالب', 3), T('مبلغ کل قالب', 3), N(a.fwCost), T('ریال', 0), T('', 0), T('', 0)]);
  sheets.push(s0);

  /* per module sheets */
  MODULE_LIST.forEach((m) => {
    const d = compute(m.id);
    if (!d.rows.length) return;
    const isVol = m.id === 'vol', isFw = m.id === 'fw', isSf = m.id === 'sf';
    const sh = { name: m.name, widths: [6, 34, 18, 20, 9, 14, 14, 14, 14], rows: [], merges: ['A1:I1'] };
    sh.rows.push([T(m.name + ' — ' + m.group, 1)]);
    sh.rows.push([T('ردیف', 2), T('شرح', 2), T('نوع', 2), T('ابعاد / مشخصات', 2), T('تعداد', 2),
    T(isVol ? 'حجم واحد m³' : isSf ? 'سطح واحد m²' : isFw ? 'سطح واحد m²' : 'مقدار واحد', 2),
    T(isVol ? 'حجم کل m³' : isSf ? 'سطح کل m²' : isFw ? 'سطح کل m²' : 'مقدار کل', 2),
    T(isFw ? 'وزن kg' : 'جنس', 2), T(isFw ? 'مبلغ ریال' : 'ملاحظات', 2)]);

    let tot1 = 0, tot2 = 0;
    d.rows.forEach((r, i) => {
      const label = isSf ? (SF_TYPES[r.it.type] || '') : isVol ? (VOL_TYPES[r.it.type] || {}).label : isFw ? (FW_TYPES[r.it.type] || {}).label : (POST_TYPES[r.it.type] || {}).label;
      const dims = [r.it.a, r.it.b, r.it.c].filter((v) => num(v) > 0).map((v) => nf(v, 2)).join(' × ');
      const c1 = isVol ? r.unit : (isSf || isFw) ? r.unit : r.unit;
      const c2 = isVol ? r.vol : (isSf || isFw) ? r.area : r.q;
      tot1 += c1; tot2 += c2;
      sh.rows.push([
        T(i + 1, 0), T(r.it.name || '', 3), T(label || '', 3), T(dims, 0), N(r.cnt),
        N(c1), N(c2),
        T(isFw ? nf(r.weight, 1) : (r.it.mat || ''), 0),
        T(isFw ? nf0(r.cost) : '', 0)
      ]);
    });
    sh.rows.push([T(''), T('جمع کل', 2), T(''), T(''), T(''), N(tot1, 7), N(tot2, 7), T(''), T('')]);
    sheets.push(sh);
  });

  if (sheets[0]) sheets[0].selected = true;
  return sheets;
}

function toBase64(u8) {
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
  return btoa(s);
}

async function exportXlsx() {
  const blob = buildXlsx(buildSheets());
  const fname = 'متره بتن - ' + (state.project || 'پروژه') + '.xlsx';
  if (window.api?.saveBinary) {
    const buf = await blob.arrayBuffer();
    const p = await window.api.saveBinary(fname, toBase64(new Uint8Array(buf)));
    if (p) toast('فایل اکسل ذخیره شد');
  } else {
    downloadBlob(blob, fname);
    toast('فایل اکسل دانلود شد');
  }
}

window.__testXlsx = async () => toBase64(new Uint8Array(await buildXlsx(buildSheets()).arrayBuffer()));

/* ============================================================
   رندر کل
   ============================================================ */
function renderAll() {
  updatePageVisibility();
  renderHome();
  renderSection();
  renderParams();
  renderItems();
  renderResults();
  updateItemOutputs();
  renderSummary();
}

function recalc() {
  renderDerived();
  updateItemOutputs();
  renderResults();
  renderSummary();
  saveLocal();
}

/* ============================================================
   رویدادها
   ============================================================ */
function bindEvents() {
  /* خانه → بخش */
  $('#homeGrid').addEventListener('click', (e) => {
    const card = e.target.closest('[data-section]');
    if (card) goSection(card.dataset.section);
  });

  /* زیربخش‌ها */
  $('#subTabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-module]');
    if (b) goModule(b.dataset.module);
  });

  $('#btnBack').addEventListener('click', goHome);

  /* پارامترها */
  $('#paramsGrid').addEventListener('input', (e) => {
    const el = e.target;
    if (el.hasAttribute('data-proj')) {
      state.project = el.value;
      saveLocal();
      renderResults();
      return;
    }
    const k = el.dataset.param;
    if (!k) return;
    P()[k] = num(el.value);
    recalc();
  });

  $('#resetParams').addEventListener('click', () => {
    mod().params.forEach((p) => { P()[p.k] = p.v; });
    saveLocal();
    renderParams();
    recalc();
    toast('پارامترها به پیش‌فرض بازگشت');
  });

  /* اقلام */
  $('#itemsList').addEventListener('input', (e) => {
    const el = e.target;
    const itemEl = el.closest('[data-item]');
    if (!itemEl) return;
    const it = findItem(+itemEl.dataset.item);
    if (!it) return;

    const f = el.dataset.f;
    if (f) {
      if (f === 'name' || f === 'mat' || f === 'model') it[f] = el.value;
      else if (f.startsWith('x.')) { it.x = it.x || {}; it.x[f.slice(2)] = el.value; }
      else it[f] = el.value === '' ? '' : num(el.value);
      updateItemOutputs();
      renderDerived();
      renderSummary();
      renderResults();
      saveLocalDebounced();
      return;
    }
    if (el.hasAttribute('data-act')) return;
  });

  $('#itemsList').addEventListener('change', (e) => {
    const el = e.target;
    const itemEl = el.closest('[data-item]');
    if (!itemEl) return;
    const it = findItem(+itemEl.dataset.item);
    if (!it) return;
    const f = el.dataset.f;
    if (f === 'type' || f === 'mode') {
      it[f] = el.value;
      if (f === 'type' && state.moduleId === 'fw') { it.a = it.a || 0; }
      saveLocal();
      renderItems();
      recalc();
    }
  });

  $('#itemsList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act="del"]');
    if (!btn) return;
    const itemEl = btn.closest('[data-item]');
    const id = +itemEl.dataset.item;
    const arr = state.items[state.moduleId];
    const i = arr.findIndex((x) => x.id === id);
    if (i > -1) arr.splice(i, 1);
    saveLocal();
    renderAll();
  });

  $('#addItem').addEventListener('click', () => {
    state.items[state.moduleId].push(newItem(state.moduleId));
    saveLocal();
    renderItems();
    recalc();
    const list = $$('#itemsList .item');
    if (list.length) list[list.length - 1].querySelector('.item-name')?.focus();
  });

  /* دکمه‌های سربرگ */
  $('#btnXlsx').addEventListener('click', exportXlsx);
  $('#btnPrint').addEventListener('click', () => window.print());
  $('#btnSave').addEventListener('click', saveProject);
  $('#btnOpen').addEventListener('click', openProject);

  /* تنظیمات */
  $('#btnSettings').addEventListener('click', openSettings);
  $('#mClose').addEventListener('click', closeModal);
  $('#overlay').addEventListener('click', (e) => { if (e.target.id === 'overlay') closeModal(); });

  /* پلاگین اتو متره */
  $('#itemsList').addEventListener('click', (e) => {
    const run = e.target.closest('[data-cad-run]');
    if (run) { runCad(+run.dataset.cadRun); return; }
    const cfg = e.target.closest('[data-cad-cfg]');
    if (cfg) openModeModal();
  });
}

function findItem(id) {
  return state.items[state.moduleId].find((x) => x.id === id);
}

let saveT;
function saveLocalDebounced() {
  clearTimeout(saveT);
  saveT = setTimeout(saveLocal, 400);
}

/* ============================================================
   شروع
   ============================================================ */
function init() {
  syncSeq();
  applyTheme();
  state.page = 'home';
  if (!SECTIONS[state.sectionId]) state.sectionId = 'saze';
  bindEvents();
  renderAll();
}

init();
