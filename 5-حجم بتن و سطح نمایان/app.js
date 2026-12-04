'use strict';

/* ============================================================
   Helpers
   ============================================================ */

const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const nf = (v, d = 2) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
};
const nf0 = (v) => nf(v, 0);
const clamp = (v, min = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, n) : min;
};
const rnd = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

/** وزن واحد میلگرد: d²/162 کیلوگرم بر متر */
const wUnit = (d) => (d * d) / 162;

const SIZES = [6, 8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 32];

const METHOD_LABEL = {
  mesh:   'مش دوطرفه',
  count:  'تعدادی در ماژول',
  rib:    'سنجاقی در تیرچه',
  direct: 'وزن مستقیم'
};

/** توابع خودکار تعداد (بر اساس هندسه و مساحت مبنا) */
const AUTOS = {
  twoPerRib: (p, A) => (p.spacing > 0 ? A * (100 / p.spacing) * 2 : 0),
  onePerRib: (p, A) => (p.spacing > 0 ? A * (100 / p.spacing) : 0)
};

/* ============================================================
   Icons
   ============================================================ */

const ICONS = {
  joist: `<svg viewBox="0 0 56 36" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="4" y="7" width="48" height="7" rx="1.5"/><path d="M11 14v14M23 14v14M35 14v14M47 14v14"/><path d="M4 28h48" stroke-dasharray="2 3" opacity=".45"/></svg>`,
  truss: `<svg viewBox="0 0 56 36" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="4" y="6" width="48" height="6" rx="1.5"/><path d="M7 29l6.5-8 6.5 8 6.5-8 6.5 8 6.5-8 6.5 8"/><path d="M7 21h42" opacity=".35"/></svg>`,
  eps: `<svg viewBox="0 0 56 36" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="6" width="48" height="6" rx="1.5"/><rect x="8" y="17" width="10" height="10" rx="2" stroke-dasharray="3 2"/><rect x="22" y="17" width="10" height="10" rx="2" stroke-dasharray="3 2"/><rect x="36" y="17" width="10" height="10" rx="2" stroke-dasharray="3 2"/></svg>`,
  kermit: `<svg viewBox="0 0 56 36" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M6 7h44M6 12h44"/><path d="M12 7v25M44 7v25"/><rect x="18" y="15" width="8" height="10" rx="1.5" opacity=".6"/><rect x="30" y="15" width="8" height="10" rx="1.5" opacity=".6"/></svg>`,
  deck: `<svg viewBox="0 0 56 36" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M4 9h48"/><path d="M4 29l6-13h9l5 13h8l6-13h9l5 13"/></svg>`,
  waffle: `<svg viewBox="0 0 56 36" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="6" width="46" height="24" rx="2"/><path d="M5 14h46M5 22h46M17 6v24M29 6v24M41 6v24" opacity=".5"/></svg>`,
  cobiax: `<svg viewBox="0 0 56 36" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="8" width="48" height="20" rx="3"/><circle cx="15" cy="18" r="4.6"/><circle cx="28" cy="18" r="4.6"/><circle cx="41" cy="18" r="4.6"/></svg>`,
  solid1: `<svg viewBox="0 0 56 36" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="9" width="48" height="18" rx="2"/><path d="M12 9v18M22 9v18M32 9v18M42 9v18" opacity=".45"/></svg>`,
  solid2: `<svg viewBox="0 0 56 36" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="9" width="48" height="18" rx="2"/><path d="M4 15h48M4 21h48M16 9v18M28 9v18M40 9v18" opacity=".42"/></svg>`
};

/* ============================================================
   Slab types
   ============================================================ */

const TYPES = [
  {
    id: 'joistPre',
    name: 'تیرچه و بلوک پیش‌تنیده',
    tag: 'یک‌طرفه',
    icon: 'joist',
    desc: 'تیرچه پیش‌تنیده با بلوک سفالی یا بتنی؛ میلگرد پایین و بالای تیرچه، مهار عرضی و مش حرارتی رویه.',
    params: [
      { k: 'blockW', l: 'عرض بلوک', u: 'cm', v: 40, step: 1 },
      { k: 'joistW', l: 'عرض تیرچه', u: 'cm', v: 12, step: 1 },
      { k: 'h',      l: 'ارتفاع سقف', u: 'cm', v: 25, step: 1 },
      { k: 'span',   l: 'دهانه', u: 'm', v: 4, step: 0.1 }
    ],
    derive: (p) => ({ spacing: p.blockW + p.joistW }),
    derived: (p) => [
      { l: 'فاصله محور تیرچه‌ها', v: nf(p.spacing, 0), u: 'cm' },
      { l: 'تیرچه در هر متر عرض', v: nf(100 / p.spacing, 2), u: 'عدد' }
    ],
    items: () => [
      { name: 'میلگرد پایین تیرچه', size: 12, method: 'count', len: 1, auto: 'twoPerRib' },
      { name: 'میلگرد بالا تیرچه', size: 8, method: 'count', len: 1, auto: 'twoPerRib' },
      { name: 'مهار / میلگرد عرضی تیرچه', size: 6, method: 'rib', stir: 25, len: 0.45, dirs: 1 },
      { name: 'مش حرارتی رویه', size: 6, method: 'mesh', sx: 20, sy: 20 },
      { name: 'میلگرد تقویتی (نقشه)', size: 12, method: 'direct', wm2: 2 }
    ]
  },
  {
    id: 'joistTruss',
    name: 'تیرچه و بلوک خرپایی',
    tag: 'یک‌طرفه',
    icon: 'truss',
    desc: 'تیرچه خرپایی با میلگرد بالا و پایین و خاموت؛ مناسب دهانه‌های متوسط با امکان کنترل خیز.',
    params: [
      { k: 'blockW', l: 'عرض بلوک', u: 'cm', v: 40, step: 1 },
      { k: 'joistW', l: 'عرض تیرچه', u: 'cm', v: 12, step: 1 },
      { k: 'h',      l: 'ارتفاع سقف', u: 'cm', v: 25, step: 1 },
      { k: 'span',   l: 'دهانه', u: 'm', v: 4, step: 0.1 }
    ],
    derive: (p) => ({ spacing: p.blockW + p.joistW }),
    derived: (p) => [
      { l: 'فاصله محور تیرچه‌ها', v: nf(p.spacing, 0), u: 'cm' },
      { l: 'تیرچه در هر متر عرض', v: nf(100 / p.spacing, 2), u: 'عدد' }
    ],
    items: () => [
      { name: 'میلگرد پایین تیرچه', size: 12, method: 'count', len: 1, auto: 'twoPerRib' },
      { name: 'میلگرد بالا تیرچه', size: 10, method: 'count', len: 1, auto: 'twoPerRib' },
      { name: 'خاموت تیرچه', size: 6, method: 'rib', stir: 20, len: 0.5, dirs: 1 },
      { name: 'مش حرارتی رویه', size: 6, method: 'mesh', sx: 20, sy: 20 },
      { name: 'میلگرد تقویتی (نقشه)', size: 12, method: 'direct', wm2: 2 }
    ]
  },
  {
    id: 'joistEPS',
    name: 'تیرچه و بلوک پلی‌استایرن (EPS)',
    tag: 'یک‌طرفه',
    icon: 'eps',
    desc: 'بلوک سبک EPS با فاصله محور بیشتر؛ کاهش بار مرده و وزن میلگرد نسبت به بلوک سفالی.',
    params: [
      { k: 'blockW', l: 'عرض بلوک', u: 'cm', v: 50, step: 1 },
      { k: 'joistW', l: 'عرض تیرچه', u: 'cm', v: 12, step: 1 },
      { k: 'h',      l: 'ارتفاع سقف', u: 'cm', v: 25, step: 1 },
      { k: 'span',   l: 'دهانه', u: 'm', v: 4.5, step: 0.1 }
    ],
    derive: (p) => ({ spacing: p.blockW + p.joistW }),
    derived: (p) => [
      { l: 'فاصله محور تیرچه‌ها', v: nf(p.spacing, 0), u: 'cm' },
      { l: 'تیرچه در هر متر عرض', v: nf(100 / p.spacing, 2), u: 'عدد' }
    ],
    items: () => [
      { name: 'میلگرد پایین تیرچه', size: 12, method: 'count', len: 1, auto: 'twoPerRib' },
      { name: 'میلگرد بالا تیرچه', size: 8, method: 'count', len: 1, auto: 'twoPerRib' },
      { name: 'مهار / میلگرد عرضی تیرچه', size: 6, method: 'rib', stir: 25, len: 0.45, dirs: 1 },
      { name: 'مش حرارتی رویه', size: 6, method: 'mesh', sx: 20, sy: 20 },
      { name: 'میلگرد تقویتی (نقشه)', size: 12, method: 'direct', wm2: 2 }
    ]
  },
  {
    id: 'kermit',
    name: 'کامپوزیت کرمیت',
    tag: 'کامپوزیت',
    icon: 'kermit',
    desc: 'تیر فولادی با بلوک کرمیت و دال بتنی؛ مش حرارتی رویه، برشگیر و میلگرد تقویتی روی تیرها.',
    params: [
      { k: 'beamSpacing', l: 'فاصله تیرهای فرعی', u: 'cm', v: 60, step: 5 },
      { k: 'blockH',      l: 'ارتفاع بلوک', u: 'cm', v: 25, step: 1 },
      { k: 'slabT',       l: 'ضخامت دال', u: 'cm', v: 12, step: 1 },
      { k: 'span',        l: 'دهانه', u: 'm', v: 5, step: 0.1 }
    ],
    derive: (p) => ({ spacing: p.beamSpacing }),
    derived: (p) => [
      { l: 'تیر فرعی در هر متر', v: nf(100 / p.beamSpacing, 2), u: 'عدد' },
      { l: 'ضخامت کل سقف', v: nf(p.blockH + p.slabT, 0), u: 'cm' }
    ],
    items: () => [
      { name: 'مش حرارتی رویه', size: 8, method: 'mesh', sx: 20, sy: 20 },
      { name: 'برشگیر / گل‌میخ', size: 8, method: 'rib', stir: 30, len: 0.3, dirs: 1 },
      { name: 'میلگرد تقویتی روی تیرها', size: 12, method: 'direct', wm2: 2.5 }
    ]
  },
  {
    id: 'metalDeck',
    name: 'عرشه فولادی (متال دک)',
    tag: 'کامپوزیت',
    icon: 'deck',
    desc: 'عرشه فولادی با دال بتنی روی آن؛ مش حرارتی بالا، برشگیر و میلگرد منفی/تقویتی.',
    params: [
      { k: 'slabT',       l: 'ضخامت دال', u: 'cm', v: 12, step: 1 },
      { k: 'deckH',       l: 'ارتفاع عرشه', u: 'cm', v: 5, step: 0.5 },
      { k: 'beamSpacing', l: 'فاصله تیرهای فرعی', u: 'cm', v: 60, step: 5 },
      { k: 'span',        l: 'دهانه', u: 'm', v: 4, step: 0.1 }
    ],
    derive: (p) => ({ spacing: p.beamSpacing }),
    derived: (p) => [
      { l: 'تیر فرعی در هر متر', v: nf(100 / p.beamSpacing, 2), u: 'عدد' },
      { l: 'ضخامت بتن بالای عرشه', v: nf(Math.max(0, p.slabT - p.deckH), 1), u: 'cm' }
    ],
    items: () => [
      { name: 'مش حرارتی بالا', size: 8, method: 'mesh', sx: 20, sy: 20 },
      { name: 'میلگرد برشگیر / سنجاقی', size: 10, method: 'rib', stir: 30, len: 0.25, dirs: 1 },
      { name: 'میلگرد منفی و تقویتی', size: 12, method: 'direct', wm2: 3 }
    ]
  },
  {
    id: 'waffle',
    name: 'وافل (دوطرفه)',
    tag: 'دوطرفه',
    icon: 'waffle',
    desc: 'قالب‌های وافل با تیرچه‌های متقاطع؛ مش پایین و بالا، سنجاقی تیرچه‌ها و میلگرد تقویتی.',
    params: [
      { k: 'waffleW',    l: 'عرض وافل', u: 'cm', v: 50, step: 5 },
      { k: 'waffleL',    l: 'طول وافل', u: 'cm', v: 50, step: 5 },
      { k: 'ribW',       l: 'عرض تیرچه', u: 'cm', v: 12, step: 1 },
      { k: 'ribSpacing', l: 'فاصله محور تیرچه‌ها', u: 'cm', v: 62, step: 1 },
      { k: 'h',          l: 'ارتفاع سقف', u: 'cm', v: 30, step: 1 },
      { k: 'stir',       l: 'فاصله سنجاقی', u: 'cm', v: 20, step: 5 }
    ],
    derive: (p) => ({ spacing: p.ribSpacing }),
    derived: (p) => {
      const vr = (p.waffleW * p.waffleL) / ((p.waffleW + p.ribW) * (p.waffleL + p.ribW));
      return [
        { l: 'درصد توخالی', v: nf(vr * 100, 1), u: '٪' },
        { l: 'تیرچه در هر متر', v: nf(100 / p.ribSpacing, 2), u: 'عدد' }
      ];
    },
    items: () => [
      { name: 'مش پایین (دوطرفه)', size: 8, method: 'mesh', sx: 15, sy: 15 },
      { name: 'مش بالا (دوطرفه)', size: 8, method: 'mesh', sx: 20, sy: 20 },
      { name: 'سنجاقی تیرچه‌ها', size: 6, method: 'rib', stir: 20, len: 0.6, dirs: 2 },
      { name: 'میلگرد تقویتی (نقشه)', size: 12, method: 'direct', wm2: 2.5 }
    ]
  },
  {
    id: 'cobiax',
    name: 'کوبیاکس (دال مجوف)',
    tag: 'دوطرفه',
    icon: 'cobiax',
    desc: 'گوی‌های پلاستیکی در دال دوطرفه؛ مش پایین و بالا، سنجاقی و تقویتی نواحی توپر.',
    params: [
      { k: 'ballD',  l: 'قطر گوی', u: 'cm', v: 22, step: 1 },
      { k: 'gap',    l: 'فاصله بین گوی‌ها', u: 'cm', v: 4, step: 1 },
      { k: 'slabT',  l: 'ضخامت دال', u: 'cm', v: 30, step: 1 },
      { k: 'span',   l: 'دهانه', u: 'm', v: 7, step: 0.1 }
    ],
    derive: (p) => ({ spacing: 0 }),
    derived: (p) => {
      const cell = (p.ballD + p.gap) / 100;
      const vol = cell > 0 ? (Math.PI * Math.pow(p.ballD / 100, 3) / 6) / (cell * cell) : 0;
      const ratio = p.slabT > 0 ? (vol / (p.slabT / 100)) * 100 : 0;
      return [
        { l: 'حجم حذف‌شده بتن', v: nf(vol, 3), u: 'm³/m²' },
        { l: 'کاهش وزن دال', v: nf(ratio, 1), u: '٪' }
      ];
    },
    items: () => [
      { name: 'مش پایین (دوطرفه)', size: 8, method: 'mesh', sx: 15, sy: 15 },
      { name: 'مش بالا (دوطرفه)', size: 8, method: 'mesh', sx: 15, sy: 15 },
      { name: 'سنجاقی / برشگیر', size: 8, method: 'count', count: 4, len: 0.6 },
      { name: 'میلگرد تقویتی نواحی توپر', size: 12, method: 'direct', wm2: 4 }
    ]
  },
  {
    id: 'solid1',
    name: 'دال توپر یک‌طرفه',
    tag: 'یک‌طرفه',
    icon: 'solid1',
    desc: 'دال بتنی توپر با آرماتور اصلی یک‌جهته در پایین و مش حرارتی در بالا.',
    params: [
      { k: 't',    l: 'ضخامت دال', u: 'cm', v: 20, step: 1 },
      { k: 'span', l: 'دهانه', u: 'm', v: 4, step: 0.1 }
    ],
    derive: (p) => ({ spacing: 0 }),
    derived: (p) => [
      { l: 'نسبت دهانه به ضخامت', v: nf(p.span / (p.t / 100), 1), u: '—' }
    ],
    items: () => [
      { name: 'آرماتور اصلی پایین', size: 12, method: 'mesh', sx: 15, sy: 0 },
      { name: 'مش حرارتی بالا', size: 8, method: 'mesh', sx: 20, sy: 20 },
      { name: 'میلگرد تقویتی (نقشه)', size: 12, method: 'direct', wm2: 2.5 }
    ]
  },
  {
    id: 'solid2',
    name: 'دال توپر دوطرفه',
    tag: 'دوطرفه',
    icon: 'solid2',
    desc: 'دال دوطرفه با مش پایین و بالا در دو جهت و میلگرد تقویتی گوشه‌ها و لبه‌ها.',
    params: [
      { k: 't',    l: 'ضخامت دال', u: 'cm', v: 20, step: 1 },
      { k: 'span', l: 'دهانه', u: 'm', v: 5, step: 0.1 }
    ],
    derive: (p) => ({ spacing: 0 }),
    derived: (p) => [
      { l: 'نسبت دهانه به ضخامت', v: nf(p.span / (p.t / 100), 1), u: '—' }
    ],
    items: () => [
      { name: 'مش پایین (دوطرفه)', size: 10, method: 'mesh', sx: 15, sy: 15 },
      { name: 'مش بالا (دوطرفه)', size: 10, method: 'mesh', sx: 20, sy: 20 },
      { name: 'میلگرد تقویتی (نقشه)', size: 12, method: 'direct', wm2: 1.5 }
    ]
  }
];

/* ============================================================
   State
   ============================================================ */

const LS_KEY = 'rebar-slab-calc-v1';
let seq = 0;
const nextId = () => ++seq;

const state = {
  typeId: 'joistPre',
  params: {},
  items: [],
  unitArea: 1,
  totalArea: 100,
  waste: 5,
  prices: {}
};

const cache = {};
let last = null;

/* ============================================================
   Item helpers
   ============================================================ */

function normalizeItem(it) {
  return {
    id: it.id || nextId(),
    name: it.name || 'قلم جدید',
    size: SIZES.includes(Number(it.size)) ? Number(it.size) : 10,
    method: METHOD_LABEL[it.method] ? it.method : 'mesh',
    sx: clamp(it.sx ?? 20, 0),
    sy: clamp(it.sy ?? 20, 0),
    count: clamp(it.count ?? 1, 0),
    len: clamp(it.len ?? 1, 0),
    stir: clamp(it.stir ?? 20, 0),
    rib: clamp(it.rib ?? 60, 0),
    dirs: Number(it.dirs) === 2 ? 2 : 1,
    wm2: clamp(it.wm2 ?? 1, 0),
    auto: it.auto || null,
    manual: !!it.manual
  };
}

function makeItem(o) {
  return normalizeItem({ ...o, id: nextId() });
}

function getType(id = state.typeId) {
  return TYPES.find((t) => t.id === id) || TYPES[0];
}

function withDerived(t, p) {
  return t.derive ? { ...p, ...t.derive(p) } : { ...p };
}

function defaultsFor(t) {
  const params = {};
  t.params.forEach((f) => { params[f.k] = f.v; });
  return { params, items: t.items().map(makeItem) };
}

function ensureParams(t) {
  t.params.forEach((f) => {
    if (!Number.isFinite(Number(state.params[f.k]))) state.params[f.k] = f.v;
  });
}

/* ============================================================
   Calculation
   ============================================================ */

function syncAutoCounts() {
  const t = getType();
  const p = withDerived(t, state.params);
  const A = Number(state.unitArea) > 0 ? Number(state.unitArea) : 1;

  state.items.forEach((it) => {
    if (it.auto && !it.manual && AUTOS[it.auto]) {
      it.count = rnd(Math.max(0, AUTOS[it.auto](p, A)), 2);
      const input = document.querySelector(`[data-item="${it.id}"] [data-f="count"]`);
      if (input) input.value = it.count;
    }
  });
}

function compute() {
  const t = getType();
  const p = withDerived(t, state.params);
  const A = Number(state.unitArea) > 0 ? Number(state.unitArea) : 1;
  const totalArea = Math.max(0, Number(state.totalArea) || 0);
  const waste = Math.max(0, Number(state.waste) || 0);
  const factor = 1 + waste / 100;
  const mult = totalArea / A;

  const rows = state.items.map((it) => {
    const w = wUnit(it.size);
    let m2 = 0;
    let lenM2 = 0;

    if (it.method === 'mesh') {
      const lx = it.sx > 0 ? 100 / it.sx : 0;
      const ly = it.sy > 0 ? 100 / it.sy : 0;
      lenM2 = lx + ly;
      m2 = lenM2 * w;
    } else if (it.method === 'count') {
      lenM2 = (it.count * it.len) / A;
      m2 = lenM2 * w;
    } else if (it.method === 'rib') {
      const ribCm = p.spacing > 0 ? p.spacing : it.rib;
      const rib = ribCm > 0 ? ribCm / 100 : 0;
      const stir = it.stir > 0 ? it.stir / 100 : 0;
      const n = rib > 0 && stir > 0 ? (it.dirs / rib) / stir : 0;
      lenM2 = n * it.len;
      m2 = lenM2 * w;
    } else if (it.method === 'direct') {
      m2 = Math.max(0, it.wm2);
      lenM2 = w > 0 ? m2 / w : 0;
    }

    const total = m2 * totalArea * factor;
    return {
      ...it,
      w,
      m2,
      lenM2,
      mod: m2 * A,
      total,
      lenTotal: w > 0 ? total / w : 0
    };
  });

  const map = new Map();
  rows.forEach((r) => {
    if (!(r.m2 > 0)) return;
    const e = map.get(r.size) || { size: r.size, m2: 0, total: 0, lenTotal: 0, count: 0 };
    e.m2 += r.m2;
    e.total += r.total;
    e.lenTotal += r.lenTotal;
    e.count += 1;
    map.set(r.size, e);
  });

  const bySize = [...map.values()].sort((a, b) => a.size - b.size);
  const totals = bySize.reduce(
    (acc, e) => ({ m2: acc.m2 + e.m2, total: acc.total + e.total, len: acc.len + e.lenTotal }),
    { m2: 0, total: 0, len: 0 }
  );

  return { t, p, A, totalArea, waste, factor, mult, rows, bySize, totals };
}

/* ============================================================
   Rendering — type cards
   ============================================================ */

function renderTypeGrid() {
  $('#typeGrid').innerHTML = TYPES.map((t) => `
    <button class="type-card${t.id === state.typeId ? ' active' : ''}" data-type="${t.id}" type="button">
      <span class="type-top">
        <span class="type-ico">${ICONS[t.icon] || ''}</span>
        <span class="type-tag">${t.tag}</span>
      </span>
      <span class="type-name">${t.name}</span>
      <span class="type-desc">${t.desc}</span>
    </button>
  `).join('');
}

/* ============================================================
   Rendering — geometry
   ============================================================ */

function renderParams() {
  const t = getType();
  ensureParams(t);

  $('#geomGrid').innerHTML = t.params.map((f) => `
    <label class="field">
      <span class="field-label">${f.l}</span>
      <span class="input-wrap">
        <input type="number" inputmode="decimal" min="0" step="${f.step || 1}"
               value="${state.params[f.k]}" data-param="${f.k}">
        <span class="unit">${f.u}</span>
      </span>
    </label>
  `).join('');

  renderDerived();
}

function renderDerived() {
  const t = getType();
  const p = withDerived(t, state.params);
  const list = t.derived ? t.derived(p) : [];
  $('#derivedRow').innerHTML = list.map((d) =>
    `<span class="chip"><i>${d.l}</i><b>${d.v}</b><em>${d.u}</em></span>`
  ).join('');
}

/* ============================================================
   Rendering — items
   ============================================================ */

function fieldNum(f, label, unit, val, readonly) {
  return `<label class="field">
    <span class="field-label">${label}</span>
    <span class="input-wrap">
      <input type="number" inputmode="decimal" min="0" step="any" data-f="${f}" value="${val}"${readonly ? ' readonly' : ''}>
      <span class="unit">${unit}</span>
    </span>
  </label>`;
}

function itemHTML(it, p, A) {
  const isAuto = !!it.auto && !it.manual;
  const sizeOpts = SIZES.map((s) =>
    `<option value="${s}"${s === it.size ? ' selected' : ''}>Φ${s}</option>`
  ).join('');
  const methodOpts = Object.keys(METHOD_LABEL).map((k) =>
    `<option value="${k}"${k === it.method ? ' selected' : ''}>${METHOD_LABEL[k]}</option>`
  ).join('');

  let fields = '';

  if (it.method === 'mesh') {
    const lm = (it.sx > 0 ? 100 / it.sx : 0) + (it.sy > 0 ? 100 / it.sy : 0);
    fields =
      fieldNum('sx', 'فاصله جهت ۱', 'cm', it.sx) +
      fieldNum('sy', 'فاصله جهت ۲', 'cm', it.sy) +
      `<div class="chip sm">${nf(lm, 1)} متر میلگرد در هر m²</div>`;
  } else if (it.method === 'count') {
    fields =
      fieldNum('count', 'تعداد در ماژول' + (isAuto ? ' <span class="auto-badge">خودکار</span>' : ''), 'عدد', it.count, isAuto) +
      fieldNum('len', 'طول هر شاخه', 'm', it.len) +
      (it.auto
        ? `<button class="mini-btn ${it.manual ? 'manual' : 'auto'}" data-act="auto" type="button"
             title="${it.manual ? 'محاسبه خودکار تعداد از روی هندسه' : 'ورود دستی تعداد'}">${it.manual ? 'حالت دستی' : 'حالت خودکار'}</button>`
        : '');
  } else if (it.method === 'rib') {
    fields =
      (p.spacing > 0
        ? `<div class="chip sm">فاصله تیرچه: <b>${nf(p.spacing, 0)}</b> cm</div>`
        : fieldNum('rib', 'فاصله تیرچه', 'cm', it.rib)) +
      fieldNum('stir', 'فاصله سنجاقی', 'cm', it.stir) +
      fieldNum('len', 'طول هر سنجاقی', 'm', it.len) +
      `<label class="field"><span class="field-label">تعداد جهت</span>
        <select class="select" data-f="dirs">
          <option value="1"${it.dirs === 1 ? ' selected' : ''}>۱ جهت</option>
          <option value="2"${it.dirs === 2 ? ' selected' : ''}>۲ جهت</option>
        </select>
      </label>`;
  } else {
    fields = fieldNum('wm2', 'وزن در هر متر مربع', 'kg/m²', it.wm2);
  }

  return `<div class="item" data-item="${it.id}">
    <div class="item-top">
      <input class="text-input item-name" data-f="name" value="${esc(it.name)}" placeholder="شرح قلم" aria-label="شرح قلم">
      <select class="select" data-f="size" aria-label="سایز میلگرد">${sizeOpts}</select>
      <select class="select" data-f="method" aria-label="روش محاسبه">${methodOpts}</select>
      <button class="icon-btn" data-act="del" type="button" title="حذف قلم" aria-label="حذف قلم">×</button>
    </div>
    <div class="item-fields">${fields}</div>
    <div class="item-out">
      <span>وزن در ${nf(A, 2)} متر مربع: <b data-out="mod-${it.id}">—</b> kg</span>
      <span>وزن هر متر مربع: <b data-out="m2-${it.id}">—</b> kg/m²</span>
    </div>
  </div>`;
}

function renderItems() {
  syncAutoCounts();
  const t = getType();
  const p = withDerived(t, state.params);
  const A = Number(state.unitArea) > 0 ? Number(state.unitArea) : 1;

  if (!state.items.length) {
    $('#itemsList').innerHTML = '<div class="empty">قلمی تعریف نشده است. با دکمه «افزودن قلم» شروع کنید.</div>';
    return;
  }

  $('#itemsList').innerHTML = state.items.map((it) => itemHTML(it, p, A)).join('');
}

/* ============================================================
   Rendering — results
   ============================================================ */

function detail(r) {
  if (r.method === 'mesh') {
    if (r.sx > 0 && r.sy > 0) return `شبکه ${nf(r.sx, 0)} × ${nf(r.sy, 0)} سانتی‌متر`;
    if (r.sx > 0) return `فقط جهت ۱، @${nf(r.sx, 0)} سانتی‌متر`;
    if (r.sy > 0) return `فقط جهت ۲، @${nf(r.sy, 0)} سانتی‌متر`;
    return 'بدون میلگرد';
  }
  if (r.method === 'count') return `${nf(r.count, 2)} شاخه × ${nf(r.len, 2)} متر`;
  if (r.method === 'rib') return `@${nf(r.stir, 0)} سانتی‌متر، ${r.dirs} جهت، طول ${nf(r.len, 2)} متر`;
  return 'وزن واردشده برای هر متر مربع';
}

function renderResults(d) {
  const t = d.t;

  $('#sumType').textContent = t.name;
  $('#sumM2').textContent = nf(d.totals.m2, 2) + ' kg/m²';
  $('#sumTotal').textContent = nf(d.totals.total, 0) + ' kg';
  $('#sumBars').textContent = nf0(Math.ceil(d.totals.len / 12)) + ' شاخه';
  $('#sumArea').textContent = nf(d.totalArea, 0) + ' m²';

  const top = [...d.bySize].sort((a, b) => b.total - a.total)[0];

  /* KPI cards */
  $('#kpis').innerHTML = `
    <div class="kpi primary">
      <span class="kpi-label">وزن کل میلگرد</span>
      <span class="kpi-value">${nf(d.totals.total, 0)}<em>kg</em></span>
      <span class="kpi-sub">${nf(d.totals.total / 1000, 2)} تن با پرت ${nf(d.waste, 1)}٪</span>
    </div>
    <div class="kpi">
      <span class="kpi-label">وزن هر متر مربع</span>
      <span class="kpi-value">${nf(d.totals.m2, 2)}<em>kg/m²</em></span>
      <span class="kpi-sub">بدون احتساب پرت</span>
    </div>
    <div class="kpi">
      <span class="kpi-label">مساحت کل</span>
      <span class="kpi-value">${nf(d.totalArea, 0)}<em>m²</em></span>
      <span class="kpi-sub">ضریب تعمیم ${nf(d.mult, 1)}×</span>
    </div>
    <div class="kpi">
      <span class="kpi-label">طول کل میلگرد</span>
      <span class="kpi-value">${nf(d.totals.len, 0)}<em>m</em></span>
      <span class="kpi-sub">معادل ${nf0(Math.ceil(d.totals.len / 12))} شاخه ۱۲ متری</span>
    </div>
    <div class="kpi cost-kpi">
      <span class="kpi-label">هزینه تقریبی</span>
      <span class="kpi-value" data-cost-kpi>—</span>
      <span class="kpi-sub" data-total-cost-t>قیمت واحد را در جدول وارد کنید</span>
    </div>
  `;

  /* chart */
  if (d.bySize.length) {
    const max = Math.max(...d.bySize.map((e) => e.total), 1);
    $('#chart').innerHTML = d.bySize.map((e) => `
      <div class="chart-row">
        <span class="chart-label">Φ${e.size}</span>
        <span class="bar"><i style="width:${Math.max(1.5, (e.total / max) * 100).toFixed(1)}%"></i></span>
        <span class="chart-val">${nf(e.total, 0)} kg</span>
      </div>
    `).join('');
  } else {
    $('#chart').innerHTML = '<div class="empty">با تکمیل اقلام، نمودار نمایش داده می‌شود.</div>';
  }

  /* exec summary */
  $('#execSummary').innerHTML = `
    <div class="exec-row"><span>وزن هر متر مربع</span><b class="hi">${nf(d.totals.m2, 2)} kg/m²</b></div>
    <div class="exec-row"><span>مساحت مبنا</span><b>${nf(d.A, 2)} m²</b></div>
    <div class="exec-row"><span>مساحت کل</span><b>${nf(d.totalArea, 0)} m²</b></div>
    <div class="exec-row"><span>ضریب تعمیم</span><b>${nf(d.mult, 2)}×</b></div>
    <div class="exec-row"><span>وزن خالص (بدون پرت)</span><b>${nf(d.totals.total / d.factor, 1)} kg</b></div>
    <div class="exec-row"><span>پرت ${nf(d.waste, 1)}٪</span><b class="amber">${nf(d.totals.total - d.totals.total / d.factor, 1)} kg</b></div>
    <div class="exec-row"><span>وزن کل</span><b>${nf(d.totals.total, 1)} kg</b></div>
    <div class="exec-row"><span>سایز غالب</span><b>${top ? `Φ${top.size} — ${nf((top.total / d.totals.total) * 100, 1)}٪` : '—'}</b></div>
  `;

  /* size table */
  const sizeRows = d.bySize.map((e) => `
    <tr>
      <td class="strong">Φ${e.size}</td>
      <td>${nf(wUnit(e.size), 3)}</td>
      <td>${nf(e.lenTotal, 0)}</td>
      <td>${nf(e.m2, 2)}</td>
      <td class="strong">${nf(e.total, 1)}</td>
      <td>${nf(d.totals.total > 0 ? (e.total / d.totals.total) * 100 : 0, 1)}٪</td>
      <td>${nf0(Math.ceil(e.lenTotal / 12))}</td>
      <td><input class="mini" type="number" min="0" step="1000" inputmode="decimal"
                 data-price="${e.size}" value="${state.prices[e.size] ?? ''}" placeholder="—"
                 aria-label="قیمت واحد میلگرد Φ${e.size}"></td>
      <td data-cost="${e.size}">—</td>
    </tr>
  `).join('');

  $('#sizeTable').innerHTML = `
    <thead>
      <tr>
        <th>سایز</th>
        <th>وزن واحد<br><span>kg/m</span></th>
        <th>طول کل<br><span>m</span></th>
        <th>وزن هر m²<br><span>kg</span></th>
        <th>وزن کل<br><span>kg</span></th>
        <th>سهم</th>
        <th>شاخه ۱۲م</th>
        <th>قیمت واحد<br><span>تومان/kg</span></th>
        <th>هزینه<br><span>تومان</span></th>
      </tr>
    </thead>
    <tbody>${sizeRows || '<tr><td colspan="9" class="dim">موردی برای نمایش نیست</td></tr>'}</tbody>
    <tfoot>
      <tr>
        <td>جمع کل</td>
        <td>—</td>
        <td>${nf(d.totals.len, 0)}</td>
        <td>${nf(d.totals.m2, 2)}</td>
        <td>${nf(d.totals.total, 1)}</td>
        <td>۱۰۰٪</td>
        <td>${nf0(Math.ceil(d.totals.len / 12))}</td>
        <td>—</td>
        <td data-total-cost>—</td>
      </tr>
    </tfoot>
  `;

  /* item table */
  const itemRows = d.rows.filter((r) => r.m2 > 0).map((r) => `
    <tr>
      <td class="name">${esc(r.name)}<small>${detail(r)}</small></td>
      <td class="strong">Φ${r.size}</td>
      <td class="dim">${METHOD_LABEL[r.method]}</td>
      <td>${nf(r.m2, 2)}</td>
      <td class="strong">${nf(r.total, 1)}</td>
      <td>${nf(d.totals.total > 0 ? (r.total / d.totals.total) * 100 : 0, 1)}٪</td>
    </tr>
  `).join('');

  $('#itemTable').innerHTML = `
    <thead>
      <tr>
        <th>شرح قلم</th>
        <th>سایز</th>
        <th>روش محاسبه</th>
        <th>وزن هر m²<br><span>kg</span></th>
        <th>وزن کل<br><span>kg</span></th>
        <th>سهم</th>
      </tr>
    </thead>
    <tbody>${itemRows || '<tr><td colspan="6" class="dim">موردی برای نمایش نیست</td></tr>'}</tbody>
  `;

  /* per-item outputs */
  d.rows.forEach((r) => {
    const a = document.querySelector(`[data-out="mod-${r.id}"]`);
    const b = document.querySelector(`[data-out="m2-${r.id}"]`);
    if (a) a.textContent = nf(r.mod, 2);
    if (b) b.textContent = nf(r.m2, 2);
  });

  updateCosts();
  updateBasis(d);
}

function updateBasis(d) {
  $('#multiplier').innerHTML = `
    <span>ضریب تعمیم</span>
    <b>${nf(d.mult, 2)}×</b>
    <span class="muted" dir="ltr">${nf(d.totalArea, 0)} ÷ ${nf(d.A, 2)}</span>
  `;

  $$('#sec-basis [data-unit]').forEach((b) => {
    b.classList.toggle('on', Number(b.dataset.unit) === Number(state.unitArea));
  });
  $$('#sec-basis [data-area]').forEach((b) => {
    b.classList.toggle('on', Number(b.dataset.area) === Number(state.totalArea));
  });
}

function updateCosts() {
  if (!last) return;
  let sum = 0;

  last.bySize.forEach((e) => {
    const price = Math.max(0, Number(state.prices[e.size]) || 0);
    const cost = e.total * price;
    sum += cost;
    const cell = document.querySelector(`[data-cost="${e.size}"]`);
    if (cell) cell.textContent = cost > 0 ? nf(cost, 0) : '—';
  });

  $$('[data-total-cost]').forEach((el) => {
    el.textContent = sum > 0 ? nf(sum, 0) : '—';
  });

  const kpi = $('[data-cost-kpi]');
  if (kpi) {
    kpi.innerHTML = sum > 0 ? `${nf(sum / 1e6, 2)}<em>میلیون تومان</em>` : '—';
  }

  const sub = $('[data-total-cost-t]');
  if (sub) {
    sub.textContent = sum > 0
      ? `${nf(sum, 0)} تومان`
      : 'قیمت واحد را در جدول وارد کنید';
  }
  document.body.classList.toggle('has-cost', sum > 0);
}

function renderPrintMeta(d) {
  const t = d.t;
  $('#printMeta').innerHTML = `
    <div class="pm-title">${t.name} — برآورد میلگرد مصرفی</div>
    <div class="pm-grid">
      ${t.params.map((f) => `<div><span>${f.l}</span><b>${nf(state.params[f.k], 1)} ${f.u}</b></div>`).join('')}
      <div><span>مساحت مبنا</span><b>${nf(d.A, 2)} m²</b></div>
      <div><span>مساحت کل</span><b>${nf(d.totalArea, 0)} m²</b></div>
      <div><span>پرت</span><b>${nf(d.waste, 1)}٪</b></div>
      <div><span>وزن هر متر مربع</span><b>${nf(d.totals.m2, 2)} kg</b></div>
    </div>
  `;
}

/* ============================================================
   Main recalculation
   ============================================================ */

function recalc() {
  syncAutoCounts();
  const d = compute();
  last = d;
  renderResults(d);
  renderPrintMeta(d);
  saveLocalDebounced();
}

/* ============================================================
   Type switching
   ============================================================ */

function loadType(id) {
  if (!getType(id)) return;

  cache[state.typeId] = {
    params: { ...state.params },
    items: state.items.map((it) => ({ ...it }))
  };

  state.typeId = id;

  if (cache[id]) {
    state.params = { ...cache[id].params };
    state.items = cache[id].items.map((it) => normalizeItem({ ...it }));
  } else {
    const d = defaultsFor(getType(id));
    state.params = d.params;
    state.items = d.items;
  }

  renderTypeGrid();
  renderParams();
  renderItems();
  recalc();
  saveLocal();
}

/* ============================================================
   Persistence
   ============================================================ */

let saveTimer = null;

function saveLocal() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({ v: 1, state, cache }));
  } catch (e) { /* storage may be unavailable */ }
}

function saveLocalDebounced() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveLocal, 450);
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || data.v !== 1 || !data.state) return false;

    const s = data.state;
    state.typeId = getType(s.typeId).id;
    state.params = s.params && typeof s.params === 'object' ? { ...s.params } : {};
    state.items = Array.isArray(s.items) ? s.items.map((it) => normalizeItem(it)) : [];
    state.unitArea = Number(s.unitArea) > 0 ? Number(s.unitArea) : 1;
    state.totalArea = Math.max(0, Number(s.totalArea) || 0);
    state.waste = Math.max(0, Number(s.waste) || 0);
    state.prices = s.prices && typeof s.prices === 'object' ? { ...s.prices } : {};

    Object.keys(data.cache || {}).forEach((k) => {
      const c = data.cache[k];
      if (c && Array.isArray(c.items)) {
        cache[k] = {
          params: { ...(c.params || {}) },
          items: c.items.map((it) => normalizeItem({ ...it }))
        };
      }
    });

    state.items.forEach((it) => { seq = Math.max(seq, it.id); });
    Object.values(cache).forEach((c) => c.items.forEach((it) => { seq = Math.max(seq, it.id); }));

    return true;
  } catch (e) {
    return false;
  }
}

/* ============================================================
   Toast / export / reset
   ============================================================ */

let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

function exportCSV() {
  const d = last || compute();
  const t = d.t;
  const lines = [];

  lines.push(['نوع سقف', t.name].join(','));
  t.params.forEach((f) => lines.push([f.l, state.params[f.k], f.u].join(',')));
  lines.push(['مساحت مبنا (m²)', state.unitArea].join(','));
  lines.push(['مساحت کل (m²)', state.totalArea].join(','));
  lines.push(['پرت (%)', state.waste].join(','));
  lines.push('');
  lines.push(['سایز', 'وزن واحد (kg/m)', 'طول کل (m)', 'وزن هر m² (kg)', 'وزن کل (kg)', 'سهم (%)', 'شاخه ۱۲ متری'].join(','));
  d.bySize.forEach((e) => {
    lines.push([
      `Φ${e.size}`,
      rnd(wUnit(e.size), 3),
      rnd(e.lenTotal, 1),
      rnd(e.m2, 2),
      rnd(e.total, 1),
      rnd(d.totals.total > 0 ? (e.total / d.totals.total) * 100 : 0, 1),
      Math.ceil(e.lenTotal / 12)
    ].join(','));
  });
  lines.push(['جمع', '', rnd(d.totals.len, 1), rnd(d.totals.m2, 2), rnd(d.totals.total, 1), 100, Math.ceil(d.totals.len / 12)].join(','));
  lines.push('');
  lines.push(['شرح قلم', 'سایز', 'روش', 'وزن هر m² (kg)', 'وزن کل (kg)'].join(','));
  d.rows.filter((r) => r.m2 > 0).forEach((r) => {
    lines.push([
      `"${String(r.name).replace(/"/g, '""')}"`,
      `Φ${r.size}`,
      METHOD_LABEL[r.method],
      rnd(r.m2, 2),
      rnd(r.total, 1)
    ].join(','));
  });

  const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rebar-${t.id}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  toast('فایل CSV دانلود شد');
}

/* ============================================================
   Events
   ============================================================ */

function bindEvents() {
  /* type cards */
  $('#typeGrid').addEventListener('click', (e) => {
    const card = e.target.closest('[data-type]');
    if (!card) return;
    if (card.dataset.type === state.typeId) return;
    loadType(card.dataset.type);
  });

  /* geometry params */
  $('#geomGrid').addEventListener('input', (e) => {
    const k = e.target.dataset.param;
    if (!k) return;
    state.params[k] = clamp(e.target.value, 0);
    renderDerived();
    recalc();
  });

  /* item fields — text / number */
  $('#itemsList').addEventListener('input', (e) => {
    if (e.target.tagName === 'SELECT') return;
    const wrap = e.target.closest('[data-item]');
    if (!wrap) return;
    const it = state.items.find((x) => x.id === Number(wrap.dataset.item));
    if (!it) return;
    const f = e.target.dataset.f;
    if (!f) return;

    if (f === 'name') it.name = e.target.value;
    else it[f] = clamp(e.target.value, 0);

    recalc();
  });

  /* item fields — selects */
  $('#itemsList').addEventListener('change', (e) => {
    const wrap = e.target.closest('[data-item]');
    if (!wrap) return;
    const it = state.items.find((x) => x.id === Number(wrap.dataset.item));
    if (!it) return;
    const f = e.target.dataset.f;

    if (f === 'method') {
      it.method = e.target.value;
      renderItems();
      recalc();
    } else if (f === 'size') {
      it.size = Number(e.target.value);
      recalc();
    } else if (f === 'dirs') {
      it.dirs = Number(e.target.value);
      recalc();
    }
  });

  /* item actions */
  $('#itemsList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const wrap = btn.closest('[data-item]');
    if (!wrap) return;
    const idx = state.items.findIndex((x) => x.id === Number(wrap.dataset.item));
    if (idx < 0) return;

    if (btn.dataset.act === 'del') {
      state.items.splice(idx, 1);
      renderItems();
      recalc();
    } else if (btn.dataset.act === 'auto') {
      const it = state.items[idx];
      it.manual = !it.manual;
      renderItems();
      recalc();
    }
  });

  /* add item */
  $('#addItem').addEventListener('click', () => {
    state.items.push(makeItem({ name: 'قلم جدید', size: 10, method: 'mesh', sx: 20, sy: 20 }));
    renderItems();
    recalc();
  });

  /* reset current type */
  $('#resetType').addEventListener('click', () => {
    delete cache[state.typeId];
    const d = defaultsFor(getType());
    state.params = d.params;
    state.items = d.items;
    renderParams();
    renderItems();
    recalc();
    saveLocal();
    toast('مقادیر پیش‌فرض این سقف بازگردانی شد');
  });

  /* basis inputs */
  $('#unitArea').addEventListener('input', (e) => {
    state.unitArea = clamp(e.target.value, 0.1);
    recalc();
  });
  $('#totalArea').addEventListener('input', (e) => {
    state.totalArea = clamp(e.target.value, 0);
    recalc();
  });
  $('#waste').addEventListener('input', (e) => {
    state.waste = clamp(e.target.value, 0);
    recalc();
  });

  /* quick chips */
  $('#sec-basis').addEventListener('click', (e) => {
    const unit = e.target.closest('[data-unit]');
    const area = e.target.closest('[data-area]');
    if (unit) {
      state.unitArea = Number(unit.dataset.unit);
      $('#unitArea').value = state.unitArea;
      recalc();
    } else if (area) {
      state.totalArea = Number(area.dataset.area);
      $('#totalArea').value = state.totalArea;
      recalc();
    }
  });

  /* prices */
  $('#sizeTable').addEventListener('input', (e) => {
    const price = e.target.dataset.price;
    if (price == null) return;
    state.prices[price] = clamp(e.target.value, 0);
    updateCosts();
    saveLocalDebounced();
  });

  /* print + csv */
  $('#btnPrint').addEventListener('click', () => window.print());
  $('#btnCsv').addEventListener('click', exportCSV);

  /* reset all (two-step, no native dialog) */
  let armed = false;
  let armTimer = null;
  const resetBtn = $('#btnResetAll');

  const disarm = () => {
    armed = false;
    resetBtn.textContent = 'بازنشانی کل';
    resetBtn.classList.remove('warn');
    clearTimeout(armTimer);
  };

  resetBtn.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      resetBtn.textContent = 'مطمئنید؟';
      resetBtn.classList.add('warn');
      armTimer = setTimeout(disarm, 3500);
      return;
    }
    disarm();
    try { localStorage.removeItem(LS_KEY); } catch (err) { /* ignore */ }
    Object.keys(cache).forEach((k) => delete cache[k]);
    state.typeId = TYPES[0].id;
    state.params = defaultsFor(TYPES[0]).params;
    state.items = defaultsFor(TYPES[0]).items;
    state.unitArea = 1;
    state.totalArea = 100;
    state.waste = 5;
    state.prices = {};
    $('#unitArea').value = 1;
    $('#totalArea').value = 100;
    $('#waste').value = 5;
    renderTypeGrid();
    renderParams();
    renderItems();
    recalc();
    toast('همه‌چیز به حالت اولیه بازگشت');
  });
}

/* ============================================================
   Init
   ============================================================ */

function init() {
  const restored = loadLocal();

  if (!restored) {
    const d = defaultsFor(getType());
    state.params = d.params;
    state.items = d.items;
  }

  ensureParams(getType());

  $('#unitArea').value = state.unitArea;
  $('#totalArea').value = state.totalArea;
  $('#waste').value = state.waste;

  renderTypeGrid();
  renderParams();
  renderItems();
  bindEvents();
  recalc();

  if (restored) toast('آخرین کار شما بازیابی شد');
}

init();
