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
    "group": "takeoff",
    "label": "متره میلگرد",
    "description": "متره سقف، فونداسیون و میلگرد",
    "icon": "ruler",
    "phase": 3
  },
  {
    "id": "concrete",
    "group": "takeoff",
    "label": "حجم بتن و سطح نمایان",
    "description": "حجم، سطح و قالب بتن",
    "icon": "cube",
    "phase": 3
  },
  {
    "id": "total-takeoff",
    "group": "total-takeoff",
    "label": "متره کل",
    "description": "سفت‌کاری، نازک‌کاری، تأسیسات مکانیکی و برقی",
    "icon": "calculator",
    "phase": 3,
    "kind": "native"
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
// Group and library are shell routes, not extra legacy tools or data stores.
export const TAKEOFF_GROUP=Object.freeze({id:'takeoff',group:'takeoff',label:'متره و برآورد',description:'میلگرد، بتن، قالب‌بندی، سطوح و کتابخانه متره‌ها',icon:'calculator',phase:3,kind:'group'});
export const TAKEOFF_LIBRARY=Object.freeze({id:'takeoff-library',group:'takeoff',label:'کتابخانه متره و برآورد',description:'دسترسی به متره‌های ثبت‌شده؛ فعلاً کتابخانه میلگرد فعال است',icon:'folder',phase:3,kind:'library'});
export const TAKEOFF_SECTIONS=Object.freeze(MODULES.filter(m=>m.group==='takeoff'||m.id==='total-takeoff'));
// These routes are views over existing tools, not new calculation engines.
export const TAKEOFF_CATEGORIES=Object.freeze([
 {id:'takeoff-saze',group:'takeoff',label:'سازه',description:'میلگرد، سطح نمایان قالب و بتن، حجم بتن',icon:'cube',accent:'cyan',kind:'category',phase:3},
 {id:'takeoff-saft',group:'takeoff',label:'سفت‌کاری',description:'بتن مگر، بلوکاژ، عایق، کفسازی، شیب‌بندی و تیغه‌چینی',icon:'box',accent:'amber',kind:'category',phase:3},
 {id:'takeoff-nazok',group:'takeoff',label:'نازک‌کاری',description:'اندود و پوشش‌های موجود',icon:'ruler',accent:'violet',kind:'category',phase:3}
].map(Object.freeze));
export const TAKEOFF_LIBRARY_CATEGORIES=Object.freeze(TAKEOFF_CATEGORIES.map(m=>Object.freeze({...m,id:m.id.replace('takeoff-','takeoff-library-'),label:'کتابخانه '+m.label,icon:'folder',kind:'library-category'})));
export const isTakeoff=id=>id===TAKEOFF_GROUP.id||id===TAKEOFF_LIBRARY.id||[...TAKEOFF_SECTIONS,...TAKEOFF_CATEGORIES,...TAKEOFF_LIBRARY_CATEGORIES].some(m=>m.id===id);
export const TOOLS_GROUP=Object.freeze({id:"tools",group:"tools",label:"ابزار",description:"ATT Maker و کوپلر",icon:"pen",phase:5,kind:"group"});
export const SEARCH_MODULES=Object.freeze([...MODULES.filter(m=>m.id!=='total-takeoff'),TOOLS_GROUP,TAKEOFF_GROUP,TAKEOFF_LIBRARY,...TAKEOFF_CATEGORIES]);
// Retain old route IDs for saved preferences and redirect them in the shell.
export const ROUTES=Object.freeze(['dashboard',...SEARCH_MODULES.map(m=>m.id),'total-takeoff',...TAKEOFF_LIBRARY_CATEGORIES.map(m=>m.id),'design-system','settings']);
export const findModule=id=>[...SEARCH_MODULES,...MODULES,...TAKEOFF_LIBRARY_CATEGORIES].find(m=>m.id===id);

export const CHECKLIST_SECTIONS=Object.freeze([
 Object.freeze({id:'checklists-permit',label:'چک‌لیست‌های اجرایی و پرمیت'}),
 Object.freeze({id:'checklists-asbuilt-shop',label:'دفتر فنی · ازبیلت و شاپ'})
]);
export const isChecklist=id=>CHECKLIST_SECTIONS.some(m=>m.id===id);
export const TOP_LEVEL_MODULES=Object.freeze(MODULES.flatMap(m=>m.id==='attribute-maker'?[TOOLS_GROUP]:m.id==='coupler'?[]:m.id==='rebar'?[TAKEOFF_GROUP]:m.group==='takeoff'||m.id==='total-takeoff'||m.id==='checklists-asbuilt-shop'?[]:[m]));
