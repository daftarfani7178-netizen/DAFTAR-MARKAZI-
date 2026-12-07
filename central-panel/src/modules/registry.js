export const MODULES=Object.freeze([
  {
    "id": "contracts",
    "group": "contracts",
    "label": "سامانه قرارداد",
    "description": "قراردادها، صورت‌وضعیت‌ها و استعلام قیمت",
    "icon": "file",
    "phase": 4
  },
  {
    "id": "warehouse",
    "group": "warehouse",
    "label": "انبار",
    "description": "سفارش و بالانس متریال",
    "icon": "box",
    "phase": 4
  },
  {
    "id": "attribute-maker",
    "group": "attribute-maker",
    "label": "ATT Maker",
    "description": "ابزار تخصصی اتریبیوت و AutoCAD",
    "icon": "pen",
    "phase": 5
  },
  {
    "id": "rebar",
    "group": "rebar",
    "label": "متره میلگرد",
    "description": "متره سقف، فونداسیون و میلگرد",
    "icon": "ruler",
    "phase": 3
  },
  {
    "id": "concrete",
    "group": "concrete",
    "label": "حجم بتن و سطح نمایان",
    "description": "حجم، سطح و قالب بتن",
    "icon": "cube",
    "phase": 3
  },
  {
    "id": "coupler",
    "group": "coupler",
    "label": "کوپلر",
    "description": "برداشت از نقشه و کوپلر",
    "icon": "link",
    "phase": 5
  },
  {
    "id": "checklists-permit",
    "group": "checklists",
    "label": "چک لیست و پرمیت",
    "description": "نظارت کارگاهی و مجوزها",
    "icon": "check",
    "phase": 3
  },
  {
    "id": "checklists-asbuilt-shop",
    "group": "checklists",
    "label": "چک لیست ازبیلت و شاپ",
    "description": "کنترل نقشه‌های ازبیلت و شاپ",
    "icon": "check",
    "phase": 3
  },
  {
    "id": "correspondence",
    "group": "correspondence",
    "label": "مکاتبه گر",
    "description": "تولید و آرشیو مکاتبات",
    "icon": "mail",
    "phase": 3
  }
].map(Object.freeze));
export const ROUTES=Object.freeze(['dashboard',...MODULES.map(m=>m.id),'design-system','settings']);
export const findModule=id=>MODULES.find(m=>m.id===id);

export const CHECKLIST_SECTIONS=Object.freeze([
 Object.freeze({id:'checklists-permit',label:'چک‌لیست‌های اجرایی و پرمیت'}),
 Object.freeze({id:'checklists-asbuilt-shop',label:'دفتر فنی · ازبیلت و شاپ'})
]);
export const isChecklist=id=>CHECKLIST_SECTIONS.some(m=>m.id===id);
export const TOP_LEVEL_MODULES=Object.freeze(MODULES.filter(m=>m.id!=='checklists-asbuilt-shop'));
