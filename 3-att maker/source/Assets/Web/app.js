/* Attribute Maker — Chromium UI layer */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const ICONS = {
    bar: `<svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 6h24M4 12h24M4 18h24"/><path d="M9 3v18M23 3v18" opacity=".45"/></svg>`,
    stirrup: `<svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="7" y="4" width="18" height="15" rx="5"/><path d="M7 4l4-2"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/></svg>`,
    hook: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 17h11a5 5 0 0 0 0-10"/><path d="M15 7l-3-3M15 7l-3 3"/></svg>`,
    gear: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1 1.55V21h-4v-.08a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3v-4h.05A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3h4v.05A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.55 1H21v4h-.05a1.7 1.7 0 0 0-1.55 1z"/></svg>`,
    tag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 5h7l9 7-9 7H4z"/><circle cx="8" cy="12" r="1.2"/></svg>`,
    bubble: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10" cy="10" r="6"/><path d="M15 15l5 5"/></svg>`,
    grid: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 10h16M4 15h16M10 4v16M15 4v16"/></svg>`,
    list: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13"/></svg>`,
    swap: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 8h16M16 4l4 4-4 4M20 16H4M8 12l-4 4 4 4"/></svg>`,
    text: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6h16M12 6v14"/></svg>`,
    mtext: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6h11M9 6v7"/><path d="M4 17h16M4 21h10"/></svg>`,
    export: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v12M8 11l4 4 4-4"/><path d="M4 17v3h16v-3"/></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12l4 4 10-10"/></svg>`,
    column: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="8" y="3" width="8" height="18" rx="1.5"/><path d="M10.5 6v12M13.5 6v12" opacity=".5"/></svg>`,
    beam: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="8" width="18" height="8" rx="1.5"/><path d="M6 10.5h12M6 13.5h12" opacity=".5"/></svg>`,
    foundation: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="13" width="18" height="6" rx="1.5"/><path d="M7 13V8M17 13V8"/><path d="M5 19l2 2M10 19l2 2M15 19l2 2" opacity=".45"/></svg>`,
    wall: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="7" y="3" width="10" height="18" rx="1"/><path d="M9 7h6M9 11h6M9 15h6" opacity=".5"/></svg>`,
    retaining: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M6 3v14h13"/><path d="M9 17v4M13 17v4M17 17v4" opacity=".45"/></svg>`
  };
  // Trusted local vectors from the office engineering kit, embedded for WebView2.
  const officeSymbols = {
    "column": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 21h12M8 19V5l4-3 4 3v14l-4 3zM8 5l4 3 4-3M12 8v14\"/></svg>",
    "beam": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 7l14-3 4 3v10l-14 3-4-3zM3 7l4 3 14-3M7 10v10M5 14l2 1\"/></svg>",
    "foundation": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 16l9-4 9 4v4l-9 2-9-2zM3 16l9 3 9-3M10 13V4l4-2 3 2v10M10 4l4 2 3-2M14 6v7\"/></svg>",
    "wall": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 4l13-2 3 2v16l-13 2-3-2zM7 6l13-2M7 6v16M11 7v13M16 6v13M7 11l13-2M7 16l13-2\"/></svg>",
    "retaining": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 4h4v15h12v3H4zM8 9h12M8 13h12M8 17h12M12 9l2-2M16 13l2-2M10 17l2-2\"/></svg>",
    "bar": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 10h18M3 14h18M6 10l2 4M10 10l2 4M14 10l2 4M18 10l2 4\"/></svg>",
    "stirrup": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M17 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7l-5 5M17 4l-5 5\"/></svg>",
    "swap": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\" /> <path d=\"M3 4a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -2\" /> <path d=\"M17 4a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -2\" /> <path d=\"M17 18a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -2\" /> <path d=\"M3 18a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -2\" /> <path d=\"M5 7l0 10\" /> <path d=\"M19 7l0 10\" /> <path d=\"M7 5l10 0\" /> <path d=\"M7 19l10 0\" /> </svg>",
    "hook": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 4v12a4 4 0 0 0 4 4h12M7 4v12a1 1 0 0 0 1 1h12\"/></svg>",
    "gear": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\" /> <path d=\"M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065\" /> <path d=\"M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0\" /> </svg>",
    "text": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\" /> <path d=\"M3 7v-2h13v2\" /> <path d=\"M10 5v14\" /> <path d=\"M12 19h-4\" /> <path d=\"M15 13v-1h6v1\" /> <path d=\"M18 12v7\" /> <path d=\"M17 19h2\" /> </svg>",
    "list": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\" /> <path d=\"M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14\" /> <path d=\"M3 10h18\" /> <path d=\"M10 3v18\" /> </svg>"
};
  const icon = (n) => officeSymbols[n] || ICONS[n] || ICONS.gear;

  const MOCK = {
    Version: 11,
    AttributeBlock: "",
    AttributeTemplate: "",
    LongBar: {
      Unit: "mm",
      SectionCountSymbol: "No.=", SectionCountAuto: true,
      RebarSymbol: "T", RebarSymbolAuto: true,
      MulSymbol: "X", SpacingSymbol: "@", LengthSymbol: "L=",
      LengthUnit: "mm", LPosMode: "auto", AllowBareNumber: false,
      WholeDrawing: false, LinkMinFactor: 1, LinkMaxFactor: 15,
      LinkFallbackFactor: 60, CountFactor: 1, ColumnRangeRight: 6, ColumnRangeLeft: 4
    },
    Stirrup: {
      ElementType: "beam", CoverCm: 4, CoverUnit: "cm", RegionHeightCm: 9,
      TypeCount: 1, AxisShape: "circle", UseLayer: false, LayerName: ""
    },
    Label: { AutoSize: false, Scale: 100, ScaleUp: false, PaperHeightMm: 2.5, Placement: "auto", TextMultiplier: 0.5 },
    Shapes: { Straight: "TI", OneEnd: "TL", TwoEnd: "TU", Stirrup: "TO", Crosstie: "C", Crosstie90: "L" },
    LongBends: [10,12,14,16,18,20,22,25,28,32].map((d,i)=>({Diameter:d,ArcCm:0,TailCm:0,TotalCm:[140,170,200,220,250,280,300,350,400,450][i]})),
    LongBends180: [10,12,14,16,18,20,22,25,28,32].map((d,i)=>({Diameter:d,ArcCm:0,TailCm:0,TotalCm:[12,14,17,19,22,24,26,30,34,38][i]})),
    StirrupBends: [10,12,14,16,18,20,22,25,28,32].map((d,i)=>({Diameter:d,ArcCm:0,TailCm:0,TotalCm:[9,10,11,12,13,14,15,16.5,18,20][i]})),
    StirrupBends135: [10,12,14,16,18,20,22,25,28,32].map((d,i)=>({Diameter:d,ArcCm:0,TailCm:0,TotalCm:[12,13,14,16,18,20,22,25,28,32][i]})),
    StirrupBends180: [10,12,14,16,18,20,22,25,28,32].map((d,i)=>({Diameter:d,ArcCm:0,TailCm:0,TotalCm:[12,14,17,19,22,24,26,30,34,38][i]})),
    Pl: {ScaleNumerator:1,ScaleDenominator:1}
  };

  const state = {
    view: "dashboard",
    settingsTab: "general",
    settings: null,
    models: [],
    stats: { connected: false, unit: "mm", scale: "1:100", model: "buble" },
    busy: false,
    log: [],
    drag: null
  };

  const referenceShapesReady = fetch("reference-active.json")
    .then(r => { if (!r.ok) throw new Error("reference catalog"); return r.json(); })
    .then(items => { state.referenceShapes = Array.isArray(items) ? items : []; })
    .catch(() => { state.referenceShapes = []; });
  const referenceGeometryReady = fetch("reference-geometry.json")
    .then(r => r.ok ? r.json() : {}).then(items => { state.referenceGeometry = items; })
    .catch(() => { state.referenceGeometry = {}; });

  const MOCK_MODELS = [
    { Id: "ASFFA", Title: "مدل ۱ — ASFFA", BuiltIn: true, Preview: "block_ASFFA.png", Tags: [] },
    { Id: "POSSSSS", Title: "مدل ۲ — POSSSSS", BuiltIn: true, Preview: "block_POSSSSS.png", Tags: [] },
    { Id: "POIS", Title: "مدل ۳ — POIS", BuiltIn: true, Preview: "block_POIS.png", Tags: [] }
  ];

  /* ---------------- title bar ---------------- */
  function post(type, payload) {
    if (hasWebView) window.chrome.webview.postMessage({ id: 0, type, payload });
  }

  function initTitlebar() {
    const bar = document.getElementById("titlebar");
    if (!bar) return;

    bar.querySelectorAll("[data-win]").forEach((b) => {
      b.addEventListener("click", () => {
        const cmd = b.getAttribute("data-win");
        post(cmd);
      });
    });

    // کشیدن پنجره: به موتور برنامه می‌گوییم حلقهٔ جابه‌جایی بومی ویندوز را شروع کند.
    // چون حلقهٔ بومی رویداد dblclick را می‌بلعد، دوبار کلیک را خودمان تشخیص می‌دهیم.
    let lastDown = 0;
    bar.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      if (ev.target.closest("[data-win]")) return;

      const now = Date.now();
      if (now - lastDown < 420) { lastDown = 0; post("maximize"); return; }
      lastDown = now;
      post("drag");
    });

    // تغییر اندازه از هشت لبه
    $$("[data-resize]").forEach((el) => {
      el.addEventListener("pointerdown", (ev) => {
        if (ev.button !== 0) return;
        ev.preventDefault();
        post("resize", el.getAttribute("data-resize"));
      });
    });

    window.__winState = (max) => document.body.classList.toggle("maximized", !!max);
  }

  /* ---------------- bridge ---------------- */
  let seq = 0;
  const pending = new Map();
  const hasWebView = !!(window.chrome && window.chrome.webview);

  if (hasWebView) {
    window.chrome.webview.addEventListener("message", (event) => {
      const msg = event.data;
      if (typeof msg?.progress === "string") {
        clearTimeout(busyTimer);
        applyBusy(!!msg.progress, msg.progress, "", msg.cancellable);
        return;
      }
      if (!msg || msg.id == null) return;
      const p = pending.get(msg.id) || pending.get(Number(msg.id));
      if (!p) return;
      pending.delete(msg.id);
      if (msg.ok) p.resolve(msg.data);
      else p.reject(new Error(msg.message || "خطای نامشخص"));
    });
  }

  const picks = new Set(["action", "geompick", "picktext", "modelpick"]);
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || ![...pending.values()].some(p => picks.has(p.type))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) call("cancel").catch(() => {});
  }, true);

  function call(type, payload, timeoutMs) {
    if (!hasWebView) return Promise.resolve(mockCall(type, payload));
    return new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject, type });
      window.chrome.webview.postMessage({ id, type, payload });
      setTimeout(() => {
        if (!pending.has(id)) return;
        pending.delete(id);
        if (picks.has(type)) call("cancel").catch(() => {});
        reject(new Error("پاسخی از موتور برنامه نرسید"));
      }, timeoutMs || (picks.has(type) ? 320000 : 120000));
    });
  }

  function mockCall(type) {
    if (type === "settings") return JSON.parse(JSON.stringify(MOCK));
    if (type === "models") return { models: MOCK_MODELS, active: "" };
    if (type === "modelselect") return { active: "" };
    if (type === "modelpick") return Promise.reject(new Error("حالت پیش‌نمایش — برای افزودن مدل باید برنامه اجرا شود."));
    if (type === "state") return { connected: false, unit: "mm", scale: "1:100", model: "buble" };
    if (type === "action") return { message: "حالت پیش‌نمایش — اتوکد متصل نیست." };
    if (type === "connect") return { message: "حالت پیش‌نمایش" };
    if (type === "saveSettings") return { message: "ذخیره شد (پیش‌نمایش)" };
    if (type === "pickTemplate") return "";
    return null;
  }

  /* ---------------- helpers ---------------- */
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  const num = (v, d = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : d;
  };

  function getPath(obj, path) {
    return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
  }
  function setPath(obj, path, value) {
    const keys = path.split(".");
    let o = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!o[keys[i]] || typeof o[keys[i]] !== "object") o[keys[i]] = {};
      o = o[keys[i]];
    }
    o[keys[keys.length - 1]] = value;
  }

  function toast(text, error = false) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("error", !!error);
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 3400);
  }

  let busyTimer = null;

  function setBusy(on, title, sub, cancellable) {
    state.busy = !!on;
    updateSummary();

    if (on) {
      // عملیات کوتاه نباید نوار انتظار را یک لحظه نشان دهد
      if (busyTimer) clearTimeout(busyTimer);
      busyTimer = setTimeout(() => applyBusy(true, title, sub, cancellable), 220);
      return;
    }

    if (busyTimer) { clearTimeout(busyTimer); busyTimer = null; }
    applyBusy(false);
  }

  $("#busyCancel").onclick = async () => {
    const button = $("#busyCancel");
    button.disabled = true;
    try { await call("cancel"); }
    catch (err) { toast(err.message, true); }
    finally { button.disabled = false; }
  };

  function applyBusy(on, title, sub, cancellable) {
    const el = $("#busy");
    if (!el) return;
    if (title) $("#busyTitle").textContent = title;
    $("#busySub").textContent = sub || "";
    el.classList.toggle("cancellable", !!on && !!cancellable);
    $("#busyCancel").disabled = !on || !cancellable;
    el.classList.toggle("show", !!on);
    el.setAttribute("aria-hidden", on ? "false" : "true");
  }

  function addLog(title, message, error = false) {
    state.log.unshift({
      title,
      message: message || "",
      error: !!error,
      time: new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })
    });
    state.log = state.log.slice(0, 8);
  }

  function labelScaleText() {
    const l = state.settings && state.settings.Label;
    if (!l) return "1:100";
    return "×" + (l.TextMultiplier || 1);
  }

  function modelText() {
    const m = state.settings && state.settings.AttributeBlock;
    return m || "buble";
  }

  function updateSummary() {
    const st = state.stats || {};
    const connected = !!st.connected;

    const map = {
      sumConn: connected ? "متصل" : "خودکار",
      sumSection: sectionName(activeSection()),
      sumUnit: (state.settings && state.settings.LongBar && state.settings.LongBar.Unit) || st.unit || "mm",
      sumScale: labelScaleText(),
      sumModel: modelText(),
      sumState: state.busy ? "در حال اجرا" : "آماده"
    };
    Object.keys(map).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = map[id];
    });

    const sumConn = document.getElementById("sumConn");
    if (sumConn) sumConn.style.color = connected ? "var(--green)" : "var(--amber)";
  }

  let _lastViewKey = "";

  /**
   * فقط وقتی صفحه یا تب عوض می‌شود گذار نرم اجرا می‌شود؛
   * به‌روزرسانی‌های درون‌صفحه‌ای بدون پرش و بدون محو شدن انجام می‌شوند.
   */
  function render(opts) {
    const main = $("#appMain");
    if (!main) return;

    const key = state.view + "|" + (state.view === "settings" ? state.settingsTab : "");
    // اولین رسم انیمیشن ندارد؛ فقط جابه‌جایی بین صفحه‌ها نرم می‌شود
    const animate = _lastViewKey !== "" && key !== _lastViewKey && !(opts && opts.silent);
    _lastViewKey = key;

    const paint = () => {
      main.innerHTML = state.view === "settings" ? settingsHtml() : dashboardHtml();
      if (state.view === "settings") bindSettings();
      else bindDashboard();
    };

    if (animate && typeof document.startViewTransition === "function") {
      document.startViewTransition(paint);
    } else {
      paint();
    }
    updateSummary();
  }

  function dashboardHtml() {
    return `
    <div class="view">
      <section class="panel">
        <div class="panel-head">
          <span class="step-num">۱</span>
          <div class="panel-title">
            <h2>بخش پروژه و نوع عملیات</h2>
            <p>اول بخش را انتخاب کن؛ هر بخش مدل اتریبیوت خودش را برای میلگرد اصلی، عرضی و هندسه دارد.</p>
          </div>
        </div>
        <div class="panel-body">
          ${sectionBar()}
          <div class="type-grid">
            ${typeCard("mainbar", "میلگرد اصلی", "طولی، یک سر خم و تبدیل کد شکل", "bar", "اصلی", "long", "main")}
            ${typeCard("crossbar", "میلگرد عرضی", "خاموت، سنجاقی و سایر خم‌های عرضی", "stirrup", "عرضی", "stirrup", "cross")}
          </div>
          ${opsFooter()}
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <span class="step-num">۲</span>
          <div class="panel-title">
            <h2>ابزار نقشه</h2>
            <p>پاک‌سازی، تبدیل موجودیت‌ها و آماده‌سازی نقشه برای برچسب‌گذاری.</p>
          </div>
        </div>
        <div class="panel-body">
          <div class="tool-grid">
            ${toolCard("delete", "حذف برچسب‌های ساخته‌شده", "فقط اتریبیوت‌های همین برنامه پاک می‌شوند", "trash", "حذف", true)}
            ${toolCard("fromgeom", "ساخت اتریبیوت از خط و پلی‌لاین", "برداشت هندسه", "swap", "ساخت")}
            ${toolCard("convert", "ابزارهای تبدیل‌سازی", "تبدیل شکل میلگرد", "hook", "انتخاب")}
            ${toolCard("mtexttotext", "Mtext به Text", "تبدیل متن چندخطی به ساده", "text", "تبدیل")}
          </div>
        </div>
      </section>

    </div>`;
  }

  function sectionBar() {
    const cur = activeSection();
    return `<div class="section-bar">
      <span class="section-bar-label">بخش پروژه</span>
      <div class="section-chips">
        ${SECTIONS.map((sec) => `<button class="section-chip ${sec.id === cur ? "active" : ""}" type="button" data-section="${sec.id}">
          ${icon(sec.icon)}<span>${esc(sec.name)}</span>
        </button>`).join("")}
      </div>
    </div>`;
  }

  function opsFooter() {
    const sec = activeSection();
    const others = importableShapes();

    return `<div class="ops-footer">
      <button class="mini-btn" type="button" data-new-bend>${icon("plus")} خم جدید برای «${esc(sectionName(sec))}»</button>
      <button class="link-btn" type="button" data-import-open>
        ${icon("list")} خم‌ها و فراخوانی از سایر اجزا
        ${others.length ? `<span class="link-badge">${others.length}</span>` : ""}
      </button>
    </div>`;
  }

  /**
   * جدول همهٔ خم‌ها: نام، کد، نوع، بخش‌های سازنده.
   * تیک = استفاده در بخش فعال، سطل = حذف از بخش فعال.
   */
  function openImportModal() { return openShapeBankChooser(null); }

  function typeCard(action, title, desc, kind, tag, gear, role) {
    const model = role ? modelLabel(modelForRole(role)) : "";
    return `<div class="type-card" data-action="${action}" role="button" tabindex="0">
      <span class="type-top">
        <span class="type-ico">${icon(kind)}</span>
        <span class="type-tag">${esc(tag)}</span>
        ${gear ? `<button class="type-gear" type="button" data-goto="${gear}" title="تنظیمات این بخش">${icon("gear")}</button>` : ""}
      </span>
      <span class="type-name">${esc(title)}</span>
      <span class="type-desc">${esc(desc)}</span>
      ${role ? `<span class="type-model" title="مدل اتریبیوت این بخش">${icon("tag")} ${esc(model)}</span>` : ""}
    </div>`;
  }

  function toolCard(action, title, desc, kind, side, danger = false) {
    return `<button class="tool-card ${danger ? "danger" : ""}" type="button" data-action="${action}">
      <span class="action-ico">${icon(kind)}</span>
      <span class="action-main">
        <span class="action-title">${esc(title)}</span>
        <span class="action-desc">${esc(desc)}</span>
      </span>
      <span class="go">${esc(side)}</span>
    </button>`;
  }

  function actionRow(action, title, desc, kind, side, danger = false) {
    return `<div class="action-row">
      <span class="action-ico">${icon(kind)}</span>
      <div class="action-main"><div class="action-title">${esc(title)}</div><div class="action-desc">${esc(desc)}</div></div>
      <div class="action-side"><button class="btn small ${danger ? "warn" : ""}" type="button" data-action="${action}">${esc(side)}</button></div>
    </div>`;
  }

  function field(label, control, hint = "") {
    return `<label class="field"><span class="field-label">${esc(label)}</span>${control}${hint ? `<span class="field-hint">${esc(hint)}</span>` : ""}</label>`;
  }

  function inputField(label, path, value, unit = "", hint = "", step = "any") {
    return field(label, `<span class="input-wrap"><input type="number" step="${step}" data-bind="${path}" value="${esc(value)}">${unit ? `<span class="unit">${esc(unit)}</span>` : ""}</span>`, hint);
  }

  function textField(label, path, value, hint = "") {
    return field(label, `<input class="text-input" type="text" data-bind="${path}" value="${esc(value)}">`, hint);
  }

  function selectField(label, path, value, options, hint = "") {
    const opts = options.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(value) ? "selected" : ""}>${esc(t)}</option>`).join("");
    return field(label, `<select class="select" data-bind="${path}">${opts}</select>`, hint);
  }

  function switchHtml(path, checked, label = "") {
    return `<label class="switch"><input type="checkbox" data-bind="${path}" ${checked ? "checked" : ""}><span class="track"></span><span class="sw-label">${esc(label)}</span></label>`;
  }

  function scaleMiniHtml() {
    const c = state.settings.Label;
    const mode = c.AutoSize ? "auto" : (c.ScaleUp ? "up" : "down");
    return `<div class="mini-modes">
        <button class="mini-mode ${mode === "down" ? "active" : ""}" type="button" data-scale-mode="down">کوچک</button>
        <button class="mini-mode ${mode === "up" ? "active" : ""}" type="button" data-scale-mode="up">بزرگ</button>
        <button class="mini-mode ${mode === "auto" ? "active" : ""}" type="button" data-scale-mode="auto">اتومات</button>
      </div>
      ${mode === "auto" ? `<span class="mini-auto">مقیاس غیرفعال — اندازه از متن نقشه</span>` : `<select class="select" data-scale>${scaleOptions()}</select>`}`;
  }

  function scaleOptions() {
    const up = !!state.settings.Label.ScaleUp && !state.settings.Label.AutoSize;
    const vals = ["1:1"];
    [2,5,10,20,25,50,100,200,250,500].forEach((n) => vals.push(up ? n + ":1" : "1:" + n));
    const cur = labelScaleText();
    return vals.map((v) => `<option value="${v}" ${v === cur ? "selected" : ""}>${v}</option>`).join("");
  }

  /* ---------------- settings ---------------- */
  /* ---------------- تم و ظاهر ---------------- */
  function applyAppearance() {
    const params = new URLSearchParams(location.search);
    const root = document.documentElement;
    root.dataset.embedded = params.get("embedded") === "1" ? "1" : "0";
    root.dataset.officeTheme = params.get("office-theme") === "light" ? "light" : "dark";
    root.dataset.theme = root.dataset.officeTheme === "light" ? "light" : "emerald";
  }

  /* ---------------- بخش‌های پروژه ---------------- */
  const SECTIONS = [
    { id: "column", name: "ستون", icon: "column" },
    { id: "beam", name: "تیر", icon: "beam" },
    { id: "foundation", name: "فونداسیون", icon: "foundation" },
    { id: "shearwall", name: "دیوار برشی", icon: "wall" },
    { id: "retaining", name: "دیوار حائل", icon: "retaining" }
  ];

  const ROLES = [
    { id: "main", name: "میلگرد اصلی" },
    { id: "cross", name: "میلگرد عرضی" },
    { id: "geom", name: "از خط و پلی‌لاین" }
  ];

  function activeSection() {
    const s = (state.settings && state.settings.ActiveSection) || "column";
    return SECTIONS.some((x) => x.id === s) ? s : "column";
  }

  function sectionName(id) {
    const s = SECTIONS.find((x) => x.id === id);
    return s ? s.name : id;
  }

  function sectionModels() {
    if (!state.settings) return {};
    if (!state.settings.SectionModels) state.settings.SectionModels = {};
    return state.settings.SectionModels;
  }

  /** مدل اتریبیوتی که برای این نقش در بخش فعال استفاده می‌شود. */
  function modelForRole(role) {
    const key = activeSection() + "|" + role;
    const id = sectionModels()[key];
    if (id) return id;
    return state.settings.AttributeBlock || "";
  }

  function modelLabel(id) {
    if (!id) return "buble";
    const m = (state.models || []).find((x) => x.Id === id);
    return m ? (m.Title || m.Id) : id;
  }

  function rolesOfModel(id) {
    const out = [];
    const map = sectionModels();
    Object.keys(map).forEach((k) => {
      if ((map[k] || "") === id) out.push(k);
    });
    return out;
  }

  const TABS = [
    ["general","تنظیمات کلی"], ["spacing","شمارش فاصله‌ها"], ["long","میلگرد طولی"], ["stirrup","میلگرد عرضی"], ["attr","اتریبیوت‌ها"], ["shape-bank","بانک اشکال خم"]
  ];

  function settingsHtml() {
    return `<div class="view">
      <div class="settings-menu">
      <div class="settings-hero">
        <div><h2>تنظیمات</h2><p>همان ساختار کارتی برنامهٔ مرجع؛ تغییرات با یک دکمه ذخیره می‌شوند.</p></div>
        <div class="header-actions">
          <button class="btn ghost" type="button" data-action="back">بازگشت به داشبورد</button>
          <button class="btn accent" type="button" data-action="save">ذخیرهٔ تنظیمات</button>
        </div>
      </div>
      <div class="tabs">${TABS.map(([id, label]) => `<button class="tab ${state.settingsTab === id ? "active" : ""}" type="button" data-tab="${id}">${label}</button>`).join("")}</div>
      </div>
      <div id="settingsBody">${settingsTabHtml()}</div>
      <div class="savebar"><button class="btn accent" type="button" data-action="save">${icon("check")} ذخیرهٔ تنظیمات</button><span class="saved" id="settingsSaved"></span></div>
    </div>`;
  }

  function settingsTabHtml() {
    switch (state.settingsTab) {
      case "spacing": {
        const s = state.settings, targets = s.SpacingTargets || {};
        return settingsPanel("۱","تنظیم نحوه شمارش فاصله‌ها","فقط برای متن دارای @ و بدون تعداد مشخص", `
          <div class="field-grid">
            ${selectField("گرد کردن طول محدوده ÷ فاصله","SpacingRounding",s.SpacingRounding || "nearest",
              [["nearest","نزدیک‌ترین عدد صحیح (نیم به بالا)"],["up","رو به بالا"],["down","رو به پایین"]])}
            ${field("پس از گرد کردن",switchHtml("SpacingAddOne",s.SpacingAddOne !== false,"یک میلگرد اضافه شود"),"")}
          </div>`) + settingsPanel("۲","محدودهٔ اعمال","برای گزینه‌های فعال، طول محدوده پرسیده می‌شود.",SECTIONS.map(({id,name}) =>
          `<div class="field-grid">${["long","cross"].map((dir,i)=>{
            const key = id+"_"+dir;
            return field(name,switchHtml("SpacingTargets."+key,targets[key] !== false,i?"عرضی":"طولی"),"");
          }).join("")}</div>`).join(""));
      }
      case "long": return longHtml();
      case "stirrup": return stirrupHtml() + bendHtml("stirrup");
      case "attr": return attrHtml();
      case "shape-bank": return shapeBankHtml();
      default: return generalHtml();
    }
  }

  function generalHtml() {
    const c = state.settings.LongBar;
    return `
      ${settingsPanel("۱", "واحدها و خواندن نقشه", "پایهٔ تفسیر متن‌های نقشه", `
        <div class="field-grid">
          ${selectField("واحد طول میلگرد در نقشه", "LongBar.Unit", c.Unit, [["mm","mm"],["cm","cm"],["m","m"]], "واحد اعداد نقشه")}
          ${inputField("ضریب تعداد", "LongBar.CountFactor", c.CountFactor, "×", "هر تعداد یافته‌شده × این مقدار")}
          ${inputField("محدودهٔ ستون — از راست", "LongBar.ColumnRangeRight", c.ColumnRangeRight)}
          ${inputField("محدودهٔ ستون — از چپ", "LongBar.ColumnRangeLeft", c.ColumnRangeLeft)}
          ${field("حالت خواندن", switchHtml("LongBar.WholeDrawing", c.WholeDrawing, "خواندن کل نقشه بدون انتخاب دستی"), "")}
        </div>`)}
      ${settingsPanel("۳", "نمادها و فاصله", "تشخیص نمادها و فاصلهٔ متن‌های غیراستاندارد", `
        <div class="field-grid">
          ${textField("نماد میلگرد", "LongBar.RebarSymbol", c.RebarSymbol)}
          ${field("تشخیص خودکار نماد", switchHtml("LongBar.RebarSymbolAuto", c.RebarSymbolAuto, "خودکار"), "")}
          ${textField("نماد تعداد تیپ", "LongBar.SectionCountSymbol", c.SectionCountSymbol)}
          ${field("تشخیص خودکار تعداد تیپ", switchHtml("LongBar.SectionCountAuto", c.SectionCountAuto, "خودکار"), "")}
          ${textField("نماد ضریب (X)", "LongBar.MulSymbol", c.MulSymbol)}
          ${textField("نماد فاصله (@)", "LongBar.SpacingSymbol", c.SpacingSymbol)}
          ${textField("نماد طول (L=)", "LongBar.LengthSymbol", c.LengthSymbol)}
          ${selectField("موقعیت L=", "LongBar.LPosMode", c.LPosMode, [["auto","تشخیص خودکار"],["start","ابتدا متن"],["middle","اواسط متن"]])}
          ${inputField("حداقل فاصلهٔ متن", "LongBar.LinkMinFactor", c.LinkMinFactor, "×h")}
          ${inputField("حداکثر فاصلهٔ متن", "LongBar.LinkMaxFactor", c.LinkMaxFactor, "×h")}
        </div>`)}
      ${labelHtml()}
      ${settingsPanel("۴", "مقیاس برداشت خط و پلی‌لاین", "نسبت A:B؛ طول واقعی = طول رسم‌شده × B/A", `
        <div class="scale-ratio" dir="ltr">
          ${inputField("A", "Pl.ScaleNumerator", state.settings.Pl?.ScaleNumerator || 1)}
          <span class="ratio-colon" aria-hidden="true">:</span>
          ${inputField("B", "Pl.ScaleDenominator", state.settings.Pl?.ScaleDenominator || 1)}
        </div>`)}`;
  }

  function longHtml() {
    return `${bendHtml("long")}
      ${settingsPanel("۴", "کد شکل‌ها", "مقداری که در اتریبیوت کد شکل نوشته می‌شود", `
        <div class="field-grid">
          ${textField("میلگرد ساده", "Shapes.Straight", state.settings.Shapes.Straight)}
          ${textField("یک سر خم", "Shapes.OneEnd", state.settings.Shapes.OneEnd)}
          ${textField("دو سر خم", "Shapes.TwoEnd", state.settings.Shapes.TwoEnd)}
        </div>`)}`;
  }

  function stirrupHtml() {
    const c = state.settings.Stirrup;
    return `
      ${settingsPanel("۱", "تنظیمات هندسی", "نوع عضو، کاور و محدودهٔ تشخیص", `
        <div class="field-grid">
          ${selectField("نوع نقشه", "Stirrup.ElementType", c.ElementType, [["column","ستون"],["beam","تیر"]])}
          ${inputField("کاور میلگرد عرضی", "Stirrup.CoverCm", c.CoverCm, "cm")}
          ${inputField("ارتفاع محدودهٔ تیر", "Stirrup.RegionHeightCm", c.RegionHeightCm, "cm")}
          ${inputField("تعداد تیپ مشابه", "Stirrup.TypeCount", c.TypeCount)}
          ${selectField("دایره‌های آکس‌بندی", "Stirrup.AxisShape", c.AxisShape, [["circle","دایره"],["ellipse","بیضی"]])}
        </div>`)}
      ${settingsPanel("۲", "لایه و تشخیص", "محدودکردن جست‌وجو به یک لایهٔ مشخص", `
        <div class="field-grid">
          ${field("محدود به لایه", switchHtml("Stirrup.UseLayer", c.UseLayer, "فقط همین لایه"), "")}
          ${textField("نام لایه", "Stirrup.LayerName", c.LayerName, "وقتی گزینهٔ بالا فعال است")}
        </div>`)}
      ${settingsPanel("۳", "کد شکل‌های عرضی", "خاموت و سنجاقی", `
        <div class="field-grid">
          ${textField("خاموت / دورگیر", "Shapes.Stirrup", state.settings.Shapes.Stirrup)}
          ${textField("سنجاقی — دو سر ۱۳۵", "Shapes.Crosstie", state.settings.Shapes.Crosstie)}
          ${textField("سنجاقی — ۹۰ و ۱۳۵", "Shapes.Crosstie90", state.settings.Shapes.Crosstie90)}
        </div>`)}`;
  }

  function bendHtml(kind) {
    if (kind === "stirrup") {
      return `<div class="bend-grid">
        ${bendPanel("۱", "میلگرد عرضی — خم ۹۰", "خاموت و سنجاقی", "StirrupBends")}
        ${bendPanel("۲", "میلگرد عرضی — خم ۱۳۵", "خاموت و سنجاقی", "StirrupBends135")}
        ${bendPanel("۳", "میلگرد عرضی — خم ۱۸۰", "خاموت و سنجاقی", "StirrupBends180")}
      </div>`;
    }
    return `<div class="bend-grid">
      ${bendPanel("۱", "میلگرد طولی — خم ۹۰", "مقدار خم به تفکیک قطر", "LongBends")}
      ${bendPanel("۲", "میلگرد طولی — خم ۱۸۰", "مقدار خم به تفکیک قطر", "LongBends180")}
    </div>`;
  }

  function bendPanel(step, title, sub, arrayName) {
    const rows = state.settings[arrayName] || [];
    const body = rows.map((r, i) => `<tr draggable="true" data-array="${arrayName}" data-index="${i}">
      <td class="handle" title="برای جابه‌جایی بکش">⋮⋮ <button type="button" data-move-array="${arrayName}" data-index="${i}" data-delta="-1" aria-label="انتقال ردیف به بالا" ${i===0?'disabled':''}>↑</button><button type="button" data-move-array="${arrayName}" data-index="${i}" data-delta="1" aria-label="انتقال ردیف به پایین" ${i===rows.length-1?'disabled':''}>↓</button></td>
      <td><input type="number" step="1" data-array="${arrayName}" data-index="${i}" data-key="Diameter" value="${esc(r.Diameter)}"></td>
      <td><input type="number" step="any" data-array="${arrayName}" data-index="${i}" data-key="TotalCm" value="${esc(r.TotalCm)}"></td>
      <td><button class="icon-btn" type="button" data-del-array="${arrayName}" data-index="${i}" title="حذف">−</button></td>
    </tr>`).join("");
    return settingsPanel(step, title, sub, `
      <div class="table-wrap"><table class="table-editor compact">
        <thead><tr><th style="width:95px">ترتیب</th><th>Ø</th><th>مقدار خم</th><th style="width:38px"></th></tr></thead>
        <tbody>${body}</tbody>
      </table></div>
      <div class="savebar"><button class="icon-btn plus" type="button" data-add-array="${arrayName}" title="افزودن سطر">+</button><span class="section-note">سطر جدید با قطر پیش‌فرض ۱۲ اضافه می‌شود؛ برای جابه‌جایی، ردیف را بکش.</span></div>`, true);
  }

  function labelHtml() {
    const c = state.settings.Label;
    return settingsPanel("۳","برچسب و موقعیت قرارگیری اتریبیوت","اندازه از ارتفاع متن انتخابی",`
      <div class="field-grid">
        ${selectField("اندازه اتریبیوت","Label.TextMultiplier",String(c.TextMultiplier || 1),[["0.25","یک‌چهارم اندازه متن"],["0.5","نصف اندازه متن"],["1","اندازه متن"],["2","دو برابر اندازه متن"],["4","چهار برابر اندازه متن"]])}
        ${field("موقعیت قرارگیری اتریبیوت", `<div class="placement-controls"><button type="button" class="btn ${c.Placement==="auto"?"accent":""}" data-place="auto" aria-pressed="${c.Placement==="auto"}">قرارگیری خودکار</button>
          <button type="button" class="btn ${c.Placement!=="auto"?"accent":""}" data-place="${c.Placement==="auto"?"right":esc(c.Placement)}" aria-pressed="${c.Placement!=="auto"}">قرارگیری دستی</button>
          ${c.Placement!=="auto"?`<div class="placement-grid" dir="ltr">${[["top-left","↖ بالا چپ"],["top","↑ بالا"],["top-right","↗ بالا راست"],["left","← چپ"],["","متن"],["right","→ راست"],["bottom-left","↙ پایین چپ"],["bottom","↓ پایین"],["bottom-right","↘ پایین راست"]].map(([id,title])=>id?`<button type="button" class="btn small ${c.Placement===id?"accent":""}" data-place="${id}" aria-pressed="${c.Placement===id}">${title}</button>`:`<span>${title}</span>`).join("")}</div>`:""}</div>`)}
        ${inputField("فاصله از متن", "Label.PlacementGapFactor", c.PlacementGapFactor ?? 0.55, "× ارتفاع متن")}
        ${field("جانمایی برچسب‌ها", switchHtml("Label.AlignInRow", !!c.AlignInRow, "برچسب‌های این عملیات کنار هم در یک ردیف"))}
      </div>`);
  }

  function shapeBankHtml() {
    const custom=shapePresets().map(p=>({id:p.Id,code:p.Code,title:p.Title,kind:p.Kind || 'cross',custom:true}));
    const refs=(state.referenceShapes || []).map(p=>({id:'reference:'+p.code,code:p.code,title:'شکل '+p.code,kind:'cross'}));
    const defaults=Object.values(state.settings.Shapes || {}).filter(Boolean).map(code=>({id:'builtin:'+code,code,title:'شکل پیش‌فرض '+code,kind:'cross',builtin:true}));
    const rows=defaults.concat(custom,refs.filter(p=>!defaults.some(d=>String(d.code).toLowerCase()===String(p.code).toLowerCase()) && !custom.some(c=>String(c.code).toLowerCase()===String(p.code).toLowerCase())));
    return settingsPanel('۱','بانک اشکال خم','تعریف‌ها مستقل از نمایش در هر بخش نگهداری می‌شوند.',`<button type="button" class="btn accent" data-bank-create>ساخت خم جدید</button><div class="bank-grid">${rows.map(p=>`<div class="bank-item bank-entry"><span class="bank-graphic">${shapeDiagram(p.code,p.kind)}</span><b dir="ltr">${esc(p.code)}</b><small>${p.builtin?'پیش‌فرض':archivedShape(p.id)?'بایگانی‌شده':''}</small>${!p.builtin ? `<button type="button" class="btn small" data-bank-${archivedShape(p.id)?'restore':'delete'}="${esc(p.id)}">${archivedShape(p.id)?'بازگردانی':'حذف از بانک'}</button>`:''}</div>`).join('')}</div><p class="modal-hint">حذف از بانک پس از رفع استفاده در بخش‌ها انجام می‌شود؛ تعریف برای حفاظت از داده‌های قبلی نگه داشته می‌شود.</p>`);
  }

  function attrHtml() {
    const current = state.settings.AttributeBlock || "";
    const models = state.models || [];
    return settingsPanel("۱", "مدل‌های اتریبیوت", "همهٔ حالت‌ها داخل خود برنامه ذخیره شده‌اند؛ بدون فایل اتوکد بیرونی", `
      <div class="model-toolbar">
        <div class="model-count"><b>${models.length}</b><span>مدل ذخیره‌شده</span></div>
        <div class="model-tools">
          <button class="btn ghost small" type="button" data-model-reset>بازگردانی پیش‌فرض‌ها</button>
          <button class="btn accent small" type="button" data-model-add>${icon("plus")} افزودن از اتوکد</button>
        </div>
      </div>
      <div class="model-grid">
        ${defaultModelCard(current)}
        ${models.map((m) => modelCard(m, current)).join("")}
      </div>
      <p class="model-note">برای ساختن حالت تازه، «افزودن از اتوکد» را بزن و در اتوکد یک بلاک دارای اتریبیوت انتخاب کن.
      بلاک با همان چیدمان، اندازه و رنگ داخل برنامه ذخیره می‌شود و بعد از آن دیگر به نقشهٔ منبع نیازی نیست.</p>
      <p class="model-note scope-note">با دکمهٔ <b>کاربرد</b> روی هر مدل مشخص کن در کدام بخش (ستون، تیر، فونداسیون، دیوار برشی، دیوار حائل)
      و برای کدام نقش (میلگرد اصلی، میلگرد عرضی، ساخت از خط و پلی‌لاین) استفاده شود. هر بخش فقط از مدل خودش استفاده می‌کند.</p>`);
  }

  function defaultModelCard(current) {
    const active = current === "";
    return `<div class="model-card ${active ? "active" : ""}" data-model-select="">
      <div class="model-preview">
        <svg viewBox="0 0 200 130" width="100%" height="100%" aria-label="buble">
          <circle cx="86" cy="62" r="24" fill="none" stroke="#fbbf24" stroke-width="2.1"/>
          <text x="86" y="68" text-anchor="middle" fill="#fbbf24" font-size="15" font-weight="700" font-family="Vazirmatn, sans-serif">T22</text>
          <text x="133" y="46" text-anchor="middle" fill="#fbbf24" font-size="11.5" font-family="Vazirmatn, sans-serif">L=200</text>
          <text x="133" y="62" text-anchor="middle" fill="#fbbf24" font-size="11.5" font-family="Vazirmatn, sans-serif">TI</text>
          <text x="133" y="78" text-anchor="middle" fill="#fbbf24" font-size="11.5" font-family="Vazirmatn, sans-serif">C25</text>
          <text x="48" y="46" text-anchor="middle" fill="#f87171" font-size="10" font-family="Vazirmatn, sans-serif">3</text>
          <text x="48" y="78" text-anchor="middle" fill="#f87171" font-size="10" font-family="Vazirmatn, sans-serif">35</text>
        </svg>
      </div>
      <div class="model-info">
        <div class="model-title">برچسب پیش‌فرض برنامه</div>
        <div class="model-tags"><span class="tag-chip">buble</span></div>
      </div>
      <div class="model-foot">
        ${active ? `<span class="model-active">${icon("check")} فعال</span>` : `<span class="model-hint">برای انتخاب کلیک کن</span>`}
      </div>
    </div>`;
  }

  function modelCard(m, current) {
    const active = (m.Id || "") === current;
    const tags = m.Tags || [];
    const source = m.BuiltIn && m.Preview ? "assets/" + encodeURIComponent(m.Preview) :
      /^[a-f0-9]{32}\.png$/.test(m.Preview || "") ? "https://model-previews.local/" + m.Preview : "";
    const preview = source ? `<img src="${esc(source)}" alt="پیش‌نمایش بلوک" style="${m.BuiltIn ? "" : "filter:url(#cad-ink)"}">` :
      modelPreviewSvg(tags);
    const chips = tags.slice(0, 5).map((t) => `<span class="tag-chip">${esc(t.Tag)}</span>`).join("") +
      (tags.length > 5 ? `<span class="tag-chip more">+${tags.length - 5}</span>` : "");

    return `<div class="model-card ${active ? "active" : ""}" data-model-select="${esc(m.Id)}">
      <div class="model-preview">${preview}</div>
      <div class="model-info">
        <div class="model-title">${esc(m.Title || m.Id)}</div>
        <div class="model-tags">${chips || `<span class="tag-chip more">بدون تگ</span>`}</div>
        <div class="scope-chips">${scopeChipsHtml(m.Id)}</div>
      </div>
      <div class="model-foot">
        ${active ? `<span class="model-active">${icon("check")} فعال</span>` : `<span class="model-hint">برای انتخاب کلیک کن</span>`}
        <span class="model-actions">
          <button class="btn ghost tiny" type="button" data-scope="${esc(m.Id)}">کاربرد</button>
          <button class="icon-btn danger" type="button" data-model-delete="${esc(m.Id)}" title="حذف مدل">${icon("trash")}</button>
        </span>
      </div>
    </div>`;
  }

  function scopeChipsHtml(id) {
    const roles = rolesOfModel(id);
    if (!roles.length) return `<span class="scope-chip none">بدون کاربرد تعیین‌شده</span>`;
    return roles.map((k) => {
      const parts = k.split("|");
      const role = ROLES.find((r) => r.id === parts[1]);
      return `<span class="scope-chip">${esc(sectionName(parts[0]))} · ${esc(role ? role.name : parts[1])}</span>`;
    }).join("");
  }

  /** مودال تعیین کاربرد یک مدل: کدام بخش، کدام نقش. */
  function openScopeModal(id) {
    const model = (state.models || []).find((m) => m.Id === id);
    const title = model ? (model.Title || model.Id) : id;
    const map = sectionModels();

    const back = document.createElement("div");
    back.className = "modal-backdrop";

    const renderBody = () => {
      const rows = SECTIONS.map((sec) => {
        const cells = ROLES.map((role) => {
          const key = sec.id + "|" + role.id;
          const owner = map[key] || "";
          const on = owner === id;
          const taken = owner && !on;
          return `<button class="scope-cell ${on ? "on" : ""} ${taken ? "taken" : ""}" type="button"
                    data-key="${key}" title="${taken ? "فعلاً " + esc(modelLabel(owner)) : ""}">${on ? "✓" : "—"}</button>`;
        }).join("");
        return `<div class="scope-row">
          <span class="scope-name">${icon(sec.icon)}${esc(sec.name)}</span>
          ${cells}
        </div>`;
      }).join("");

      back.querySelector("#scopeBody").innerHTML = `
        <div class="scope-row head"><span>بخش</span>${ROLES.map((r) => `<span>${esc(r.name)}</span>`).join("")}</div>
        ${rows}`;

      back.querySelectorAll("[data-key]").forEach((b) => {
        b.addEventListener("click", async () => {
          const key = b.dataset.key;
          const on = !(map[key] === id);
          b.disabled = true;
          try {
            await call("modelscope", { id, key, on });
            if (on) map[key] = id;
            else if (map[key] === id) delete map[key];
            renderBody();
          } catch (e) {
            toast(e.message || "ذخیره نشد", true);
          } finally {
            b.disabled = false;
          }
        });
      });
    };

    back.innerHTML = `<div class="modal">
      <div class="modal-head">
        <h3>کاربرد مدل «${esc(title)}»</h3>
        <p>هر خانه که روشن شود، یعنی این مدل در آن بخش و آن نقش استفاده می‌شود. هر خانه فقط یک مدل دارد.</p>
      </div>
      <div class="modal-body">
        <div class="scope-table" id="scopeBody"></div>
        <p class="modal-hint">خانهٔ نقطه‌چین یعنی مدل دیگری آنجا فعال است؛ با زدنش جایگزین می‌شود.</p>
      </div>
      <div class="modal-foot"><button class="btn accent" type="button" data-no>بستن</button></div>
    </div>`;

    const close = () => back.remove();
    back.addEventListener("click", (e) => { if (e.target === back) close(); });
    back.querySelector("[data-no]").addEventListener("click", () => { close(); render(); });
    document.body.appendChild(back);
    renderBody();
  }

  /** پیش‌نمایش شماتیک از روی جای واقعی اتریبیوت‌ها در بلاک. */
  function modelPreviewSvg(tags) {
    if (!tags || !tags.length) return `<div class="model-empty">—</div>`;

    const xs = tags.map((t) => num(t.X));
    const ys = tags.map((t) => num(t.Y));
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const w = Math.max(maxX - minX, 1), h = Math.max(maxY - minY, 1);
    const s = Math.min(152 / w, 74 / h);
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const tx = (x) => (100 + (x - cx) * s).toFixed(1);
    const ty = (y) => (65 - (y - cy) * s).toFixed(1);
    const fs = (t) => Math.max(6.5, Math.min(12, Math.max(num(t.H), 0.5) * s * 1.3)).toFixed(1);

    const bw = Math.min(184, w * s + 20), bh = Math.min(108, h * s + 20);

    return `<svg viewBox="0 0 200 130" width="100%" height="100%">
      <rect x="${(100 - bw / 2).toFixed(1)}" y="${(65 - bh / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}"
            rx="9" fill="rgba(56,189,248,.04)" stroke="rgba(56,189,248,.32)" stroke-width="1.1" stroke-dasharray="4 3"/>
      ${tags.map((t) => `<text x="${tx(num(t.X))}" y="${ty(num(t.Y))}" text-anchor="middle"
            fill="#fbbf24" font-family="Vazirmatn, sans-serif" font-size="${fs(t)}" font-weight="600">${esc(t.Tag)}</text>`).join("")}
    </svg>`;
  }

  function settingsPanel(step, title, sub, body, compact = false) {
    return `<section class="panel">
      <div class="panel-head">
        <span class="step-num">${step}</span>
        <div class="panel-title"><h2>${esc(title)}</h2><p>${esc(sub)}</p></div>
      </div>
      <div class="panel-body" ${compact ? 'style="padding-top:12px"' : ""}>${body}</div>
    </section>`;
  }

  /* ---------------- binding ---------------- */
  function bindDashboard() {
    $$("#appMain [data-action]").forEach((el) => {
      el.addEventListener("click", () => {
        const a = el.dataset.action;
        if (a === "open-settings") return openSettings("general");
        if (a === "refresh") return refreshState();
        if (a === "save-quick") return saveSettings("quickSaved");
        if (a === "stirrups" || a === "crossbar") return openStirrupModal();
        if (a === "shapes") return openShapeManager();
        if (a === "mainbar") return openMainBarMenu();
        if (a === "fromgeom") return openGeomModal();
        if (a === "convert") return openConversionMenu();
        if (a === "listofer") return openListofer();
        runAction(a, el.textContent.trim());
      });
    });
    bindFields($("#appMain"));
    $$("#appMain [data-scale]").forEach((el) => el.addEventListener("change", () => applyScale(el.value)));

    $$("#appMain [data-section]").forEach((el) => el.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      const id = el.dataset.section;
      if (!id || id === activeSection()) return;
      state.settings.ActiveSection = id;
      render();
      try { await call("section", id); }
      catch (e) { toast(e.message || "بخش تغییر نکرد", true); }
    }));

    $$("#appMain [data-goto]").forEach((el) => el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      openSettings(el.dataset.goto);
    }));

    $$("#appMain [data-new-bend]").forEach((el) => el.addEventListener("click", () => openShapeManager()));

    $$("#appMain [data-import-open]").forEach((el) => el.addEventListener("click", () => openImportModal()));

    $$("#appMain [data-scale-mode]").forEach((el) => el.addEventListener("click", () => {
      const m = el.dataset.scaleMode;
      state.settings.Label.AutoSize = (m === "auto");
      if (m !== "auto") state.settings.Label.ScaleUp = (m === "up");
      render();
    }));

    $$("#appMain [data-shape-code]").forEach((el) => el.addEventListener("click", () => {
      runAction("stirrups", "برچسب عرضی", el.dataset.shapeCode);
    }));
    $$("#appMain [data-shape-manage]").forEach((el) => el.addEventListener("click", () => openShapeManager()));
  }

  function bindSettings() {
    $$("#appMain [data-bank-create]").forEach(el=>el.onclick=()=>openShapeManager(()=>render({silent:true})));
    $$("#appMain [data-bank-delete]").forEach(el=>el.onclick=async()=>{
      const id=el.dataset.bankDelete;
      if(SECTIONS.some(s=>['long','cross'].some(k=>sectionSelection(k,s.id).includes(id)))) { toast('این شکل در یک بخش استفاده می‌شود؛ ابتدا از همان بخش حذفش کن.',true); return; }
      if(!await askConfirm('حذف از بانک','این شکل از بانک پنهان شود؟ تعریف محاسباتی برای حفظ داده‌های قبلی باقی می‌ماند.')) return;
      const ids=state.settings.ArchivedShapeIds || (state.settings.ArchivedShapeIds=[]);if(!ids.includes(id))ids.push(id);
      if(!await persistSettings()){state.settings.ArchivedShapeIds=ids.filter(x=>x!==id);return;}render({silent:true});
    });
    $$("#appMain [data-bank-restore]").forEach(el=>el.onclick=async()=>{const before=state.settings.ArchivedShapeIds || [];state.settings.ArchivedShapeIds=before.filter(id=>id!==el.dataset.bankRestore);if(!await persistSettings()){state.settings.ArchivedShapeIds=before;return;}render({silent:true});});
    $$("#appMain [data-tab]").forEach((el) => el.addEventListener("click", () => {
      if (el.dataset.tab === "attr") loadModels().then(() => {
        if (state.view === "settings" && state.settingsTab === "attr") render({ silent: true });
      });
      if (state.settingsTab === el.dataset.tab) return;
      state.settingsTab = el.dataset.tab;
      $("#appMain").scrollTo(0, 0);
      render();
    }));
    $$("#appMain [data-action]").forEach((el) => el.addEventListener("click", () => {
      const a = el.dataset.action;
      if (a === "back") { state.view = "dashboard"; $("#appMain").scrollTo(0, 0); render(); return; }
      if (a === "importStandalone") return importStandalone();
      if (a === "save") return saveSettings("settingsSaved");
      if (a === "rescale") return runAction("rescale", "اعمال اندازه");
    }));
    bindFields($("#appMain"));
    $$("#appMain [data-place]").forEach(button => button.onclick=()=>{
      state.settings.Label.Placement=button.dataset.place;
      render({silent:true});
    });

    /* --- مدل‌های اتریبیوت --- */
    $$("#appMain [data-scale-mode]").forEach((el) => el.addEventListener("click", () => {
      const m = el.dataset.scaleMode;
      state.settings.Label.AutoSize = (m === "auto");
      if (m !== "auto") state.settings.Label.ScaleUp = (m === "up");
      render();
    }));

    $$("#appMain [data-ratio]").forEach((el) => el.addEventListener("click", () => {
      const r = Number(el.dataset.ratio) || 1;
      state.settings.Label.Scale = r;
      state.settings.Label.AutoSize = false;   // ScaleUp همان حالت فعلی می‌ماند
      render();
    }));

    $$("#appMain [data-model-select]").forEach((el) => el.addEventListener("click", (ev) => {
      if (ev.target.closest("[data-model-delete]")) return;
      const id = el.dataset.modelSelect || "";
      if ((state.settings.AttributeBlock || "") === id) return;
      selectModel(id);
    }));
    $$("#appMain [data-scope]").forEach((el) => el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      openScopeModal(el.dataset.scope);
    }));

    $$("#appMain [data-model-delete]").forEach((el) => el.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      const id = el.dataset.modelDelete;
      const ok = await askConfirm("حذف مدل اتریبیوت", `مدل «${id}» از فهرست برنامه حذف شود؟`);
      if (ok) deleteModel(id);
    }));
    $$("#appMain [data-model-add]").forEach((el) => el.addEventListener("click", () => openModelModal()));
    $$("#appMain [data-model-reset]").forEach((el) => el.addEventListener("click", async () => {
      const ok = await askConfirm("بازگردانی پیش‌فرض‌ها", "سه مدل همراه برنامه دوباره به فهرست اضافه شوند؟");
      if (ok) resetModels();
    }));
    $$("#appMain [data-add-array]").forEach((el) => el.addEventListener("click", () => {
      const name = el.dataset.addArray;
      const arr = state.settings[name] || (state.settings[name] = []);
      if (name === "RoundRules") return;
      else arr.push({ Diameter: 12, ArcCm: 0, TailCm: 0, TotalCm: 0 });
      render();
    }));
    $$("#appMain [data-del-array]").forEach((el) => el.addEventListener("click", () => {
      const name = el.dataset.delArray;
      const arr = state.settings[name] || [];
      arr.splice(Number(el.dataset.index), 1);
      render();
    }));
    $$("#appMain [data-move-array]").forEach(el => el.addEventListener("click", () => {
      const arr=state.settings[el.dataset.moveArray] || [], from=Number(el.dataset.index), to=from+Number(el.dataset.delta);
      if (from<0 || to<0 || from>=arr.length || to>=arr.length) return;
      const [item]=arr.splice(from,1); arr.splice(to,0,item); render({silent:true});
      $(`#appMain [data-move-array="${el.dataset.moveArray}"][data-index="${to}"][data-delta="${el.dataset.delta}"]`)?.focus();
    }));
    $$("#appMain [data-array]").forEach((el) => {
      if (el.tagName === "INPUT") {
        el.addEventListener("input", () => {
          const arr = state.settings[el.dataset.array] || [];
          const row = arr[Number(el.dataset.index)];
          if (!row) return;
          row[el.dataset.key] = Number(el.value) || 0;
        });
      }
    });
    bindDrag();
  }

  function bindFields(root) {
    $$("[data-bind]", root).forEach((el) => {
      const handler = () => {
        const path = el.dataset.bind;
        const val = el.type === "checkbox" ? el.checked : (el.type === "number" || path === "Label.TextMultiplier" ? (Number(el.value) || 0) : el.value);
        setPath(state.settings, path, val);
      };
      el.addEventListener("input", handler);
      el.addEventListener("change", handler);
    });
    $$("[data-scale]", root).forEach((el) => el.addEventListener("change", () => applyScale(el.value)));
  }

  function applyScale(text) {
    const parts = String(text).split(":");
    if (parts.length !== 2) return;
    const a = Number(parts[0]), b = Number(parts[1]);
    if (!a || !b) return;
    state.settings.Label.ScaleUp = b === 1;
    state.settings.Label.Scale = b === 1 ? a : b;
  }

  function bindDrag() {
    $$("#appMain tr[draggable]").forEach((row) => {
      row.addEventListener("dragstart", (e) => {
        state.drag = { array: row.dataset.array, index: Number(row.dataset.index) };
        row.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        try { e.dataTransfer.setData("text/plain", row.dataset.index); } catch (_) {}
      });
      row.addEventListener("dragend", () => {
        row.classList.remove("dragging");
        $$("#appMain tr.drop-target").forEach((r) => r.classList.remove("drop-target"));
        const cancelled = !!state.drag;
        state.drag = null;
        if (cancelled) render({ silent: true });
      });
      row.addEventListener("dragover", (e) => {
        if (!state.drag || state.drag.array !== row.dataset.array) return;
        e.preventDefault();
        const dragging = row.parentElement.querySelector("tr.dragging");
        if (dragging && dragging !== row) {
          const after = e.clientY > row.getBoundingClientRect().top + row.offsetHeight / 2;
          row.parentElement.insertBefore(dragging, after ? row.nextSibling : row);
        }
      });
      row.addEventListener("dragleave", () => row.classList.remove("drop-target"));
      row.addEventListener("drop", (e) => {
        e.preventDefault();
        row.classList.remove("drop-target");
        if (!state.drag || state.drag.array !== row.dataset.array) return;
        const arr = state.settings[state.drag.array] || [];
        const dragging = row.parentElement.querySelector("tr.dragging");
        const to = Array.from(row.parentElement.querySelectorAll("tr[draggable]")).indexOf(dragging);
        const from = state.drag.index;
        if (from === to || from < 0 || to < 0) { state.drag = null; render({ silent: true }); return; }
        const [moved] = arr.splice(from, 1);
        arr.splice(to, 0, moved);
        state.drag = null;
        render();
      });
    });
  }

  /* ---------------- attribute models ---------------- */
  async function loadModels() {
    try {
      const r = await call("models");
      state.models = (r && r.models) || [];
      if (r && typeof r.active === "string") state.settings.AttributeBlock = r.active;
    } catch (_) {
      toast("به‌روزرسانی فهرست مدل‌ها انجام نشد.", true);
    }
  }

  async function selectModel(id) {
    const prev = state.settings.AttributeBlock || "";
    state.settings.AttributeBlock = id;
    render();
    try {
      const r = await call("modelselect", id);
      if (r && typeof r.active === "string") state.settings.AttributeBlock = r.active;
      toast(id ? "مدل فعال شد" : "برچسب پیش‌فرض فعال شد");
      await refreshState();
      if (state.view === "settings") render();
    } catch (e) {
      state.settings.AttributeBlock = prev;
      render();
      toast(e.message || "انتخاب مدل انجام نشد", true);
    }
  }

  async function deleteModel(id) {
    try {
      const r = await call("modeldelete", id);
      if (r && r.models) state.models = r.models;
      if (r && typeof r.active === "string") state.settings.AttributeBlock = r.active;
      render();
      toast("مدل حذف شد");
      await refreshState();
    } catch (e) {
      toast(e.message || "حذف انجام نشد", true);
    }
  }

  async function resetModels() {
    try {
      const r = await call("modelreset");
      if (r && r.models) state.models = r.models;
      render();
      toast("مدل‌های پیش‌فرض بازگردانده شد");
    } catch (e) {
      toast(e.message || "بازگردانی انجام نشد", true);
    }
  }

  function askConfirm(title, text) {
    return new Promise((resolve) => {
      const back = document.createElement("div");
      back.className = "modal-backdrop";
      back.innerHTML = `<div class="modal narrow">
        <div class="modal-head"><h3>${esc(title)}</h3><p>${esc(text)}</p></div>
        <div class="modal-foot">
          <button class="btn accent" type="button" data-ok>تأیید</button>
          <button class="btn ghost" type="button" data-no>انصراف</button>
        </div>
      </div>`;
      const close = (v) => { back.remove(); resolve(v); };
      back.addEventListener("click", (e) => { if (e.target === back) close(false); });
      back.querySelector("[data-ok]").addEventListener("click", () => close(true));
      back.querySelector("[data-no]").addEventListener("click", () => close(false));
      document.body.appendChild(back);
    });
  }

  function openModelModal() {
    if (state.busy) return;
    const back = document.createElement("div");
    back.className = "modal-backdrop";
    back.innerHTML = `<div class="modal narrow">
      <div class="modal-head">
        <h3>افزودن مدل اتریبیوت</h3>
        <p>یک بلاک دارای اتریبیوت را در اتوکد انتخاب کن و Enter بزن. مدل در فهرست ذخیره و فعال می‌شود.</p>
      </div>
      <div class="modal-body">
        <label class="modal-field">
          <span>نام نمایشی مدل (اختیاری)</span>
          <input class="text-input" id="amTitle" placeholder="نام بلاک در نقشه">
        </label>
      </div>
      <div class="modal-foot">
        <button class="btn accent" type="button" id="amPickBtn">انتخاب و افزودن از اتوکد</button>
        <button class="btn ghost" type="button" id="amCancel">انصراف</button>
      </div>
    </div>`;
    back.addEventListener("click", e => { if (e.target === back) back.remove(); });
    back.querySelector("#amCancel").onclick = () => back.remove();
    const pick = back.querySelector("#amPickBtn");
    pick.onclick = async () => {
      const title = back.querySelector("#amTitle").value.trim();
      back.remove();
      state.busy = true;
      updateSummary();
      try {
        const r = await call("modelpick", title);
        if (!r?.active || !r.models?.some(m => m.Id === r.active))
          throw new Error("ثبت مدل در فهرست تأیید نشد.");
        state.models = r.models;
        state.settings.AttributeBlock = r.active;
        render({ silent: true });
        document.querySelector('[data-model-select="' + CSS.escape(r.active) + '"]')?.scrollIntoView({block:"center"});
        toast(r.message);
        await refreshState();
      } catch (e) {
        toast(e.message || "افزودن مدل انجام نشد.", true);
      } finally {
        state.busy = false;
        updateSummary();
      }
    };
    document.body.appendChild(back);
    pick.focus();
  }

  /* ---------------- شکل‌های دلخواه ---------------- */
  function shapePresets() {
    if (!state.settings) return [];
    if (!Array.isArray(state.settings.ShapePresets)) state.settings.ShapePresets = [];
    return state.settings.ShapePresets;
  }

  function sectionSelection(kind, section) {
    const sec=section || activeSection(), key=sec+"|"+kind;
    const all=state.settings.ShapeSectionSelections || (state.settings.ShapeSectionSelections={});
    if (!Array.isArray(all[key])) return shapePresets().filter(p => (p.Kind || "cross")===kind && availableInSection(p,sec)).map(p=>p.Id);
    return all[key];
  }
  function setSectionShape(kind,id,on,section) {
    const sec=section || activeSection(), key=sec+"|"+kind;
    const all=state.settings.ShapeSectionSelections || (state.settings.ShapeSectionSelections={});
    const list=sectionSelection(kind,sec).filter(x=>x!==id);
    if(on) list.push(id);
    all[key]=list;
  }
  function archivedShape(id) { return (state.settings.ArchivedShapeIds || []).includes(id); }
  function shapeDiagram(code,kind) {
    const paths=(state.referenceGeometry || {})[String(code || '').toUpperCase()];
    if (Array.isArray(paths) && paths.length) {
      const points=paths.flat().filter(p=>Array.isArray(p) && p.length>=2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
      if(points.length){
        const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]), minx=Math.min(...xs), maxx=Math.max(...xs), miny=Math.min(...ys), maxy=Math.max(...ys);
        const w=Math.max(maxx-minx,0.001), h=Math.max(maxy-miny,0.001), scale=Math.min(84/w,42/h);
        const xx=x=>(50+(x-(minx+maxx)/2)*scale).toFixed(2), yy=y=>(25-(y-(miny+maxy)/2)*scale).toFixed(2);
        return `<svg viewBox="0 0 100 50" aria-hidden="true">${paths.map(path=>`<polyline points="${path.map(p=>xx(p[0])+','+yy(p[1])).join(' ')}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg>`;
      }
    }
    const s=state.settings.Shapes || {}, c=String(code || '').toUpperCase();
    let path='';
    if(c===String(s.Straight || 'TI').toUpperCase()) path='M8 25 H92';
    else if(c===String(s.OneEnd || 'TL').toUpperCase()) path='M10 25 H76 Q86 25 86 15 V7';
    else if(c===String(s.Stirrup || 'TO').toUpperCase()) path='M25 8 H75 V42 H25 Z';
    if(path) return `<svg viewBox="0 0 100 50" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="3"/></svg>`;
    return '<span class="shape-no-diagram">تصویر موجود نیست</span>';
  }

  /** خم‌های قابل استفاده در یک بخش: خم‌های همان بخش + خم‌های عمومی (بدون بخش). */
  function availableInSection(p, section) {
    const list = p && Array.isArray(p.Sections) ? p.Sections : [];
    if (!list.length) return true;                     // خم قدیمی/عمومی
    return list.indexOf(section || activeSection()) >= 0;
  }

  function shapesFor(kind) {
    const sec = activeSection();
    const custom = shapePresets().filter((p) => {
      const k = p.Kind || "cross";
      if (kind === "long" ? k !== "long" : k === "long") return false;
      return !archivedShape(p.Id) && sectionSelection(kind,sec).includes(p.Id);
    });
    const s = state.settings.Shapes || {};
    const reserved = kind === "long" ? [s.Straight, s.OneEnd, s.TwoEnd] : [s.Stirrup, s.Crosstie, s.Crosstie90];
    const used = new Set(shapePresets().filter(p => (p.Kind || "cross") === kind)
      .map(p => String(p.Code || "").toLowerCase()).concat(reserved.map(x => String(x || "").toLowerCase())));
    const reference = (state.referenceShapes || []).filter(p => !archivedShape("reference:"+p.code) && !used.has(p.code.toLowerCase()) && sectionSelection(kind,sec).includes("reference:"+p.code))
      .map(p => ({Id: "reference:" + p.code, Title: "شکل " + p.code, Code: p.code, Kind: kind, Reference: true}));
    return custom.concat(reference);
  }

  async function openShapeBankChooser(kind,onDone) {
    await Promise.all([referenceShapesReady,referenceGeometryReady]);
    const sec=activeSection(), kinds=kind?[kind]:['long','cross'];
    const custom=shapePresets().filter(p=>!archivedShape(p.Id));
    const refs=(state.referenceShapes || []).filter(p=>!archivedShape('reference:'+p.code)).map(p=>({Id:'reference:'+p.code,Code:p.code,Title:'شکل '+p.code,Reference:true}));
    const back=document.createElement('div'); back.className='modal-backdrop';
    const redraw=()=>{
      back.innerHTML=`<div class="modal wide"><div class="modal-head"><h3>افزودن از بانک اشکال خم</h3><p>انتخاب فقط برای «${esc(sectionName(sec))}» و نوع میلگرد مشخص ذخیره می‌شود.</p></div><div class="modal-body">${kinds.map(k=>`<h4>${k==='long'?'میلگرد طولی':'میلگرد عرضی'}</h4><div class="bank-grid">${custom.filter(p=>(p.Kind || 'cross')===k).concat(refs.filter(p=>!custom.some(c=>(c.Kind || 'cross')===k && String(c.Code).toLowerCase()===p.Code.toLowerCase()))).map(p=>`<label class="bank-item"><input type="checkbox" data-bank-kind="${k}" data-bank-id="${esc(p.Id)}" ${sectionSelection(k,sec).includes(p.Id)?'checked':''}><span class="bank-graphic">${shapeDiagram(p.Code,k)}</span><b dir="ltr">${esc(p.Code)}</b><span class="sr-only">${esc(p.Title)}</span></label>`).join('')}</div>`).join('')}</div><div class="modal-foot"><button class="btn accent" type="button" data-close>بستن</button></div></div>`;
      back.querySelector('[data-close]').onclick=()=>{back.remove();if(onDone)onDone();};
      back.querySelectorAll('[data-bank-id]').forEach(el=>el.onchange=async()=>{const wanted=el.checked;setSectionShape(el.dataset.bankKind,el.dataset.bankId,wanted,sec);if(!await persistSettings()){setSectionShape(el.dataset.bankKind,el.dataset.bankId,!wanted,sec);el.checked=!wanted;}});
    };
    back.onclick=e=>{if(e.target===back){back.remove();if(onDone)onDone();}};
    redraw(); document.body.append(back);
  }

  /** خم‌هایی که در بخش دیگری ساخته شده‌اند و اینجا نیستند. */
  function importableShapes() {
    const sec = activeSection();
    return shapePresets().filter((p) => {
      const list = Array.isArray(p.Sections) ? p.Sections : [];
      return list.length > 0 && list.indexOf(sec) < 0;
    });
  }

  function shapeStrip() {
    const list = shapePresets();
    return `<div class="shape-strip">
      <span class="shape-strip-label">سایر انواع خم</span>
      <div class="shape-chips">
        ${list.map((p) => `<button class="shape-chip" type="button" data-shape-code="${esc(p.Code)}" data-shape-title="${esc(p.Title)}">
          <b>${esc(p.Code)}</b><span>${esc(p.Title)}</span>
        </button>`).join("")}
        <button class="shape-chip add" type="button" data-shape-manage>
          <b>+</b><span>تعریف شکل</span>
        </button>
      </div>
    </div>`;
  }

  async function persistSettings() {
    if (!state.fromEngine) { toast("اتصال برای ذخیره تنظیمات در دسترس نیست.", true); return false; }
    try { await call("saveSettings", state.settings); return true; }
    catch (e) { toast(e.message || "ذخیره نشد", true); return false; }
  }

  function openShapeManager(onDone) {
    const back = document.createElement("div");
    back.className = "modal-backdrop";

    const renderList = () => {
      const sec = activeSection();
      const list = shapePresets().filter((p) => !archivedShape(p.Id) && sectionSelection(p.Kind || 'cross',sec).includes(p.Id));
      const rows = list.length
        ? list.map((p) => `<div class="shape-row">
            <span class="shape-code">${esc(p.Code)}</span>
            <span class="shape-name">${esc(p.Title)}<small class="shape-sections">${esc((p.Sections || []).length ? (p.Sections || []).map(sectionName).join(" ، ") : "همهٔ بخش‌ها")}</small></span>
            <button class="btn small" type="button" data-make="${esc(p.Id)}">ساخت برچسب</button>
            <button class="btn small" type="button" data-edit-shape="${esc(p.Id)}">ویرایش</button>
            <button class="icon-btn danger" type="button" data-del="${esc(p.Id)}" title="حذف">${icon("trash")}</button>
          </div>`).join("")
        : `<div class="empty">در این بخش خمی نیست. از فرم پایین بساز یا از «خم‌ها و فراخوانی از سایر اجزا» اضافه کن.</div>`;

      back.querySelector("#shapeList").innerHTML = rows;

      back.querySelectorAll("[data-del]").forEach((b) => {
        b.addEventListener("click", async () => {
          const id = b.dataset.del;
          const p = shapePresets().find((x) => x.Id === id);
          if (!p) return;

          setSectionShape(p.Kind || 'cross',id,false,sec);

          if(!await persistSettings()){setSectionShape(p.Kind || 'cross',id,true,sec);return;}
          renderList();
          render({ silent: true });
          toast("از «" + sectionName(sec) + "» حذف شد");
        });
      });

      back.querySelectorAll("[data-edit-shape]").forEach(button => button.onclick = () => {
        const p = shapePresets().find(x=>x.Id===button.dataset.editShape);
        if (!p) return;
        editingId=p.Id;
        newKind=p.Kind || "cross";
        back.querySelectorAll("[data-kind]").forEach(x=>x.classList.toggle("active",x.dataset.kind===newKind));
        [["shapeTitle",p.Title],["shapeCode",p.Code],["shapeNotation",p.NotationExample],["shapeMapping",p.DimensionMapping],["shapeSegments",p.LengthSegments],["shapeRemainingTag",p.RemainingDimension]].forEach(([id,value])=>back.querySelector("#"+id).value=value||"");
        back.querySelector("#shapeAdd").textContent="ذخیره شکل";
      });
      back.querySelectorAll("[data-make]").forEach((b) => {
        b.addEventListener("click", () => {
          const p = shapePresets().find((x) => x.Id === b.dataset.make);
          if (!p) return;
          back.remove();
          if (onDone) onDone();
          runAction(p.Kind === "long" ? "labels" : "stirrups", p.Title, p.Code);
        });
      });
    };

    back.innerHTML = `<div class="modal">
      <div class="modal-head">
        <h3>سایر انواع خم — ${esc(sectionName(activeSection()))}</h3>
        <p>هر شکلی که اینجا می‌سازی فقط در بخش «${esc(sectionName(activeSection()))}» می‌آید؛ برای استفاده در بخش دیگر از «فراخوانی از سایر اجزا» استفاده کن.</p>
      </div>
      <div class="modal-body">
        <div class="shape-list" id="shapeList"></div>
        <div class="kind-row">
          <button class="kind-chip active" type="button" data-kind="cross">میلگرد عرضی</button>
          <button class="kind-chip" type="button" data-kind="long">میلگرد اصلی</button>
        </div>
        <div class="shape-form">
          <label class="modal-field">
            <span>نام شکل</span>
            <input class="text-input" id="shapeTitle" type="text" placeholder="مثلاً سنجاقی سه‌شاخه">
          </label>
          <label class="modal-field">
            <span>کد شکل (در اتریبیوت نوشته می‌شود)</span>
            <input class="text-input" id="shapeCode" type="text" placeholder="S3" maxlength="12">
          </label>
          <label class="modal-field"><span>نمونه‌های نقشه مرجع</span><select class="select" id="shapeReference"><option value="">انتخاب نمونه (اختیاری)</option></select></label>
          <p class="modal-hint" id="shapeReferenceDetails"></p>
          <label class="modal-field"><span>نمونه نوشتار شکل خم</span><input class="text-input" id="shapeNotation" placeholder="S,200,100"></label>
          <label class="modal-field"><span>نگاشت هر عدد، به‌ترتیب</span><input class="text-input" id="shapeMapping" placeholder="wide,bend90"></label>
          <label class="modal-field"><span>اجزای طول برش (هر قطعه را جداگانه بنویس)</span><input class="text-input" id="shapeSegments" placeholder="wide,bend90,bend90"></label>
          <label class="modal-field"><span>تگ طول باقیمانده (برای remaining)</span><input class="text-input" dir="ltr" id="shapeRemainingTag" placeholder="L3" maxlength="3"></label>
          <p class="modal-hint">length: طول متن، remaining: طول باقی‌مانده پس از کسر قطعات مشخص (بین تکرارهای remaining تقسیم می‌شود)، wide و narrow: ابعاد پس از کاور، bend90 / bend135 / bend180: جدول خم؛ d1 تا d99: اندازه‌ای که هنگام ساخت پرسیده می‌شود.</p>
          <button class="btn accent" type="button" id="shapeAdd">افزودن</button>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn accent" type="button" data-no>بستن</button>
      </div>
    </div>`;

    const close = () => back.remove();
    back.addEventListener("click", (e) => { if (e.target === back) close(); });
    back.querySelector("[data-no]").addEventListener("click", () => { close(); if (onDone) onDone(); });

    let newKind = "cross", editingId = null;
    back.querySelectorAll("[data-kind]").forEach((b) => {
      b.addEventListener("click", () => {
        newKind = b.dataset.kind;
        back.querySelectorAll("[data-kind]").forEach((x) => x.classList.toggle("active", x === b));
      });
    });

    fetch("reference-shapes.json").then(r=>r.json()).then(catalog=>{
      const select = back.querySelector("#shapeReference");
      if (!select) return;
      catalog.shapes.forEach(item => {
        const option = document.createElement("option");
        const active = (state.referenceShapes || []).find(p=>p.code===item.code);
        option.value = item.code;
        option.textContent = item.code + " — " + (active?.notation || item.notation) + (active ? " (تعریف‌شده)" : " (پیش‌فرض)");
        select.append(option);
      });
      select.onchange = () => {
        const item = catalog.shapes.find(p=>p.code===select.value);
        if (!item) return;
        back.querySelector("#shapeCode").value = item.code;
        const active = (state.referenceShapes || []).find(p=>p.code===item.code);
        back.querySelector("#shapeNotation").value = active?.notation || item.notation;
        const suggested = active ? {DimensionMapping:active.mapping,LengthSegments:active.segments} : item.suggestedDefinition;
        back.querySelector("#shapeMapping").value = suggested?.DimensionMapping || "";
        back.querySelector("#shapeSegments").value = suggested?.LengthSegments || "";
        back.querySelector("#shapeRemainingTag").value = active?.remainingTag || "";
        const details = (item.referenceDimensions || []).map(d=>d.tag+"="+d.value).join(" ، ");
        toast(suggested ? "نمونه مرجع با جمع قطعات سازگار است؛ نگاشت و دسته را تأیید کن." : "نگاشت این نمونه نیاز به تعیین دستی دارد.");
        back.querySelector("#shapeReferenceDetails").textContent = details;
      };
    }).catch(()=>{});
    back.querySelector("#shapeAdd").addEventListener("click", async () => {
      const title = back.querySelector("#shapeTitle").value.trim();
      const code = back.querySelector("#shapeCode").value.trim();
      const notation = back.querySelector("#shapeNotation").value.trim();
      const mapping = back.querySelector("#shapeMapping").value.trim();
      const segments = back.querySelector("#shapeSegments").value.trim();
      const remaining = segments.split(",").some(v=>v.trim()==="remaining");
      const tag = remaining ? back.querySelector("#shapeRemainingTag").value.trim().toUpperCase() : "";
      if (mapping.split(",").some(v=>v.trim()==="remaining")&&!remaining) { toast("قطعه باقیمانده را در اجزای طول وارد کنید.",true); return; }
      if (remaining && (!/^L[1-9][0-9]?$/.test(tag) || [...mapping.split(","),...segments.split(",")].some(v=>v.trim()==="d"+tag.slice(1)))) {
        toast("برای طول باقیمانده یک تگ آزاد مانند L3 وارد کنید.", true); return;
      }
      const names = newKind === "long" ? ["length","remaining","bend90","bend180"] : ["length","remaining","wide","narrow","bend90","bend135","bend180"];
      const mapped = mapping ? mapping.split(",").map(v=>v.trim()) : [];
      const numericPart = /[0-9]/.test(code) && notation.toLowerCase().startsWith(code.toLowerCase()) ? notation.slice(code.length) : notation;
      const numbers = numericPart.match(/[0-9]+(?:\.[0-9]+)?/g) || [];
      if (!notation || !segments || mapped.length !== numbers.length || [...mapped,...segments.split(",").map(v=>v.trim())].some(v=>!names.includes(v) && !/^d[1-9][0-9]?$/.test(v))) {
        toast("نگاشت و اجزای طول شکل را کامل کن.", true); return;
      }
      if (!title || !code) { toast("نام و کد شکل را پر کن.", true); return; }

      const list = shapePresets();
      if (Object.values(state.settings.Shapes || {}).some(v=>String(v).toLowerCase() === code.toLowerCase())) { toast("کد شکل پیش‌فرض است.", true); return; }
      if (list.some((x) => x.Id !== editingId && (x.Code || "").toLowerCase() === code.toLowerCase())) {
        toast("این کد قبلاً استفاده شده است.", true);
        return;
      }
      if (!editingId && (state.referenceShapes || []).some(x=>String(x.code).toLowerCase()===code.toLowerCase())) { toast("این کد در بانک مرجع موجود است.",true); return; }

      const existing = list.find(x=>x.Id===editingId);
      if (existing && (existing.Code !== code || (existing.Kind || 'cross') !== newKind)) { toast('برای حفظ داده‌های قبلی، کد و نوع شکل موجود قابل تغییر نیست؛ شکل تازه بساز.',true); return; }
      const beforePresets=JSON.parse(JSON.stringify(list));
      const beforeSelections=JSON.parse(JSON.stringify(state.settings.ShapeSectionSelections || {}));
      const definition = {Title:title, Code:code, Kind:newKind, NotationExample:notation, DimensionMapping:mapping, LengthSegments:segments, RemainingDimension:tag, DefinitionVersion:1};
      if (existing) Object.assign(existing,definition);
      else { const id="s"+Date.now(); list.push({...definition, Id:id, Sections:[activeSection()]}); setSectionShape(newKind,id,true); }
      if(!await persistSettings()){state.settings.ShapePresets=beforePresets;state.settings.ShapeSectionSelections=beforeSelections;return;}
      editingId=null;
      back.querySelector("#shapeAdd").textContent="افزودن";
      back.querySelector("#shapeTitle").value = "";
      back.querySelector("#shapeCode").value = "";
      back.querySelector("#shapeRemainingTag").value = "";
      renderList();
      render();
      toast("شکل اضافه شد");
    });

    document.body.appendChild(back);
    renderList();
  }

  /* ---------------- ساخت اتریبیوت از هندسه ---------------- */
  async function openGeomModal() {
    if (state.busy) return;

    setBusy(true, "انتخاب خط یا پلی‌لاین", "در اتوکد خط یا پلی‌لاین را انتخاب کن؛ برای انصراف «لغو» را بزن", true);
    let info = null;
    try {
      info = await call("geompick");
    } catch (e) {
      setBusy(false);
      toast(e.message || "انتخاب انجام نشد", true);
      return;
    }
    setBusy(false);
    if (!info) return;
    showGeomModal(info);
  }

  function showGeomModal(info) {
    const tags = ((info && info.tags) || []).map((t) => String(t).toUpperCase());
    const numeric = tags.filter((t) => /^N\d*$/.test(t));
    const lengths = (info && info.lengths) || [];

    const defs = (state.settings && state.settings.GeomDefaults) || {};
    const pl = (state.settings && state.settings.Pl) || {};
    const fallback = {
      PO: "//",
      DES1: (pl.Symbol || "T") + (pl.Diameter || 18),
      DES3: (info && info.shape) || (state.settings.Shapes && state.settings.Shapes.Stirrup) || ""
    };
    const valueOf = (tag, def) => (defs[tag] != null && defs[tag] !== "" ? defs[tag] : (fallback[tag] != null ? fallback[tag] : def));

    const fieldHtml = (tag, label, def) => `
      <label class="modal-field">
        <span>${esc(label)} <em class="tag-hint">${esc(tag)}</em></span>
        <div class="field-with-pick">
          <input class="text-input" type="text" data-tag="${esc(tag)}" value="${esc(valueOf(tag, def))}">
          <button class="pick-btn" type="button" data-pick="${esc(tag)}" title="انتخاب از اتوکد">${icon("tag")}</button>
        </div>
      </label>`;

    const numFields = numeric.map((t, i) => fieldHtml(t, i === 0 ? "تعداد" : "تعداد " + (i + 1), "1")).join("");

    const back = document.createElement("div");
    back.className = "modal-backdrop";
    back.innerHTML = `<div class="modal">
      <div class="modal-head">
        <h3>جزئیات اتریبیوت</h3>
        <p>${lengths.length} هندسه انتخاب شد — طول‌ها: ${lengths.map((n) => esc(n)).join(" ، ")} (واحد نقشه)</p>
      </div>
      <div class="modal-body">
        <div class="geom-grid">
          ${fieldHtml("PO", "پوز", "//")}
          ${fieldHtml("DES1", "قطر", "")}
          ${fieldHtml("DES3", "کد خم", "")}
          ${numFields}
        </div>
        <p class="modal-hint">طول هر برچسب از خودِ هندسه گرفته می‌شود. با دکمهٔ کنار هر فیلد می‌توانی مقدارش را از یک متن در اتوکد برداری.</p>
      </div>
      <div class="modal-foot">
        <button class="btn accent" type="button" data-ok>ساخت اتریبیوت</button>
        <button class="btn ghost" type="button" data-save>ذخیرهٔ پیش‌فرض‌ها</button>
        <button class="btn ghost" type="button" data-no>انصراف</button>
      </div>
    </div>`;

    const close = () => back.remove();
    const collect = () => {
      const v = {};
      back.querySelectorAll("[data-tag]").forEach((el) => { v[el.dataset.tag] = el.value.trim(); });
      return v;
    };

    back.addEventListener("click", (e) => { if (e.target === back) close(); });
    back.querySelector("[data-no]").addEventListener("click", close);

    // برداشتن مقدار از اتوکد
    back.querySelectorAll("[data-pick]").forEach((b) => {
      b.addEventListener("click", async () => {
        b.disabled = true;
        setBusy(true, "انتخاب متن در اتوکد", "یک متن را انتخاب کن؛ برای انصراف «لغو» را بزن", true);
        try {
          const r = await call("picktext");
          const input = back.querySelector(`[data-tag="${b.dataset.pick}"]`);
          if (input && r && r.value != null) input.value = r.value;
        } catch (e) {
          toast(e.message || "مقداری خوانده نشد", true);
        } finally {
          setBusy(false);
          b.disabled = false;
        }
      });
    });

    // ذخیرهٔ پیش‌فرض‌ها
    back.querySelector("[data-save]").addEventListener("click", async () => {
      state.settings.GeomDefaults = collect();
      await persistSettings();
      toast("مقادیر پیش‌فرض ذخیره شد");
    });

    // ساخت
    back.querySelector("[data-ok]").addEventListener("click", async () => {
      const values = collect();
      if (lengths.length) values.DES2 = "L=" + lengths[0];

      const btn = back.querySelector("[data-ok]");
      btn.disabled = true;
      btn.textContent = "در حال ساخت…";

      try {
        const r = await call("geomcreate", values);
        if (!(r?.created > 0)) throw new Error("اتریبیوتی ثبت نشد.");
        close();
        toast((r && r.message) || "ساخته شد");
        addLog("ساخت از هندسه", (r && r.message) || "");
        await refreshState();
      } catch (e) {
        toast(e.message || "ساخت انجام نشد", true);
        btn.disabled = false;
        btn.textContent = "ساخت اتریبیوت";
      }
    });

    document.body.appendChild(back);
  }

  /* ---------------- منوی میلگرد اصلی ---------------- */
  function openConversionMenu() {
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `<div class="modal narrow"><div class="modal-head"><h3>ابزارهای تبدیل‌سازی</h3></div><div class="modal-body"><button class="btn" data-convert="oneend">تبدیل به یک سر خم</button> <button class="btn" data-convert="twoend">تبدیل به دو سر خم</button></div><div class="modal-foot"><button class="btn" data-close>لغو</button></div></div>`;
    modal.querySelector("[data-close]").onclick = () => modal.remove();
    modal.querySelectorAll("[data-convert]").forEach(button => button.onclick = () => {
      modal.remove();
      runAction(button.dataset.convert, button.textContent);
    });
    document.body.append(modal);
  }

  async function openMainBarMenu() {
    await Promise.all([referenceShapesReady,referenceGeometryReady]);
    const sh = state.settings.Shapes || {};
    const options = [
      { id: "labels", title: "میلگرد طولی", sub: "خواندن متن‌های نقشه و ساخت برچسب", code: sh.Straight || "TI", icon: "bar" },
      { id: "labelsone", title: "میلگرد یک سر خم", sub: "همان مسیر با کد شکل یک سر خم", code: sh.OneEnd || "TL", icon: "hook" },
      { id: "labelstwo", title: "میلگرد دو سر خم", sub: "ساخت برچسب با کد شکل دو سر خم", code: sh.TwoEnd || "TU", icon: "hook" },
    ].concat(shapesFor("long").map((p) => ({
      id: "shape:" + p.Code, bankId:p.Id, title: p.Title, sub: p.Reference ? "بر اساس نمونه نقشه؛ ابعاد L را وارد کن" : "خم دلخواه میلگرد اصلی", code: p.Code || "", icon: "hook", shape: true
    })));
    let selected = options[0].id;

    const back = document.createElement("div");
    back.className = "modal-backdrop";
    back.innerHTML = `<div class="modal">
      <div class="modal-head">
        <h3>میلگرد اصلی</h3>
        <p>ساخت برچسب طولی یا تبدیل کد شکل برچسب‌های موجود.</p>
      </div>
      <div class="modal-body">
        <div class="choice-list">
          ${options.map((o) => `<div class="shape-choice-wrap"><button class="choice shape-choice ${o.id === selected ? "active" : ""}" type="button" data-choice="${esc(o.id)}" aria-pressed="${o.id === selected}" aria-label="${esc(o.title+'، کد '+o.code)}">
            <span class="shape-choice-graphic">${shapeDiagram(o.code,'long')}</span><span class="code-badge">${esc(o.code || "—")}</span>
          </button>${o.bankId?`<button type="button" class="icon-btn danger" data-remove-choice="${esc(o.bankId)}" aria-label="حذف ${esc(o.code)} از این بخش">${icon('trash')}</button>`:''}</div>`).join("")}
          <button class="btn ghost" type="button" data-bank>افزودن از بانک اشکال خم</button>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn accent" type="button" data-ok>ساخت برچسب</button>
        <button class="btn ghost" type="button" data-no>بستن</button>
      </div>
    </div>`;

    const close = () => back.remove();
    back.addEventListener("click", (e) => { if (e.target === back) close(); });
    back.querySelector("[data-no]").addEventListener("click", close);
    back.querySelector('[data-bank]').onclick=()=>{close();openShapeBankChooser('long',openMainBarMenu);};
    back.querySelectorAll('[data-remove-choice]').forEach(b=>b.onclick=async()=>{const id=b.dataset.removeChoice;const before=JSON.parse(JSON.stringify(state.settings.ShapeSectionSelections || {}));setSectionShape('long',id,false);if(!await persistSettings()){state.settings.ShapeSectionSelections=before;return;}close();openMainBarMenu();});

    back.querySelectorAll("[data-choice]").forEach((b) => {
      b.addEventListener("click", (e) => {
        if (e.target.closest("[data-remove-choice]")) return;
        selected = b.dataset.choice;
        back.querySelectorAll("[data-choice]").forEach(x => {
          x.classList.toggle("active", x === b);
          x.setAttribute("aria-pressed", String(x === b));
        });
      });
    });
    back.querySelector('[data-ok]').onclick = () => {
      const opt = options.find(o => o.id === selected);
      if (!opt) return;
      close();
      if (opt.shape) runAction("labels", opt.title, opt.code);
      else if (opt.id === "labels") runAction("labels", "میلگرد طولی");
      else if (opt.id === "labelsone") runAction("labelsone", "میلگرد یک سر خم", opt.code);
      else if (opt.id === "labelstwo") runAction("labels", "میلگرد دو سر خم", opt.code);
      else if (opt.id === "oneend") runAction("oneend", "یک سر خم");
      else if (opt.id === "twoend") runAction("twoend", "دو سر خم");
    };

    document.body.appendChild(back);
  }

  /* ---------------- action menus ---------------- */  /* ---------------- action menus ---------------- */
  function stirrupIcon(kind) {
    if (kind === "stirrup") {
      return `<svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="7" y="4" width="18" height="15" rx="5"/><path d="M7 4l4-2"/></svg>`;
    }
    return `<svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M7 17h18"/><path d="M7 17l-3-4"/><path d="M25 17l3-4"/></svg>`;
  }

  async function openStirrupModal() {
    await Promise.all([referenceShapesReady,referenceGeometryReady]);
    const sh = state.settings.Shapes || {};
    const options = [
      { id: "stirrup", title: "خاموت / دورگیر", sub: "قفل بسته با قلاب ۱۳۵ درجه", code: sh.Stirrup || "", icon: "stirrup" },
      { id: "crosstie90", title: "سنجاقی — یک سر ۹۰، یک سر ۱۳۵", sub: "میلگرد عرضی تک‌شاخه", code: sh.Crosstie90 || "", icon: "crosstie" },
      { id: "crosstie", title: "سنجاقی — دو سر ۱۳۵", sub: "میلگرد عرضی تک‌شاخه", code: sh.Crosstie || "", icon: "crosstie" }
    ].concat(shapesFor("cross").map((p) => ({
      id: p.Id, title: p.Title, sub: p.Reference ? "بر اساس نمونه نقشه؛ ابعاد L را وارد کن" : "شکل دلخواه شما", code: p.Code || "", icon: "crosstie", removable: true
    })));
    const selected = new Set([options[0].id]);

    const back = document.createElement("div");
    back.className = "modal-backdrop";
    back.innerHTML = `<div class="modal">
      <div class="modal-head">
        <h3>میلگرد عرضی</h3>
        <p>خاموت، سنجاقی و خم‌های عرضی؛ کد شکلی که در اتریبیوت نوشته می‌شود را انتخاب کن.</p>
      </div>
      <div class="modal-body">
        <div class="choice-list">
          ${options.map((o) => `<div class="shape-choice-wrap cross-pick"><button class="choice shape-choice ${selected.has(o.id) ? "active" : ""}" type="button" data-choice="${esc(o.id)}" aria-pressed="${selected.has(o.id)}" aria-label="${esc(o.title+'، کد '+o.code)}">
            <span class="cross-check" aria-hidden="true">✓</span><span class="shape-choice-graphic">${shapeDiagram(o.code,'cross')}</span><span class="code-badge">${esc(o.code || "—")}</span>
          </button>${o.removable?`<button type="button" class="icon-btn danger" data-remove-choice="${esc(o.id)}" aria-label="حذف ${esc(o.code)} از این بخش">${icon('trash')}</button>`:''}</div>`).join("")}
          <button class="btn ghost" type="button" data-bank>افزودن از بانک اشکال خم</button>
        </div>
        <p class="modal-hint">متن تمام محدوده‌ها و تعداد تیپ عضو را یک‌بار انتخاب کنید. اشکال انتخاب‌شده برای هر محدوده با تعداد همان محدوده ساخته می‌شوند.</p>
      </div>
      <div class="modal-foot">
        <button class="btn accent" type="button" data-ok>ساخت برچسب عرضی</button>
        <button class="btn ghost" type="button" data-no>انصراف</button>
      </div>
    </div>`;

    const q = (x) => back.querySelector(x);
    const close = () => back.remove();

    back.addEventListener("click", (e) => { if (e.target === back) close(); });
    q("[data-no]").addEventListener("click", close);

    q('[data-bank]').onclick=()=>{close();openShapeBankChooser('cross',openStirrupModal);};
    back.querySelectorAll("[data-remove-choice]").forEach((d) => {
      d.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        const id = d.dataset.removeChoice;
        const before=JSON.parse(JSON.stringify(state.settings.ShapeSectionSelections || {}));
        setSectionShape('cross',id,false);
        if(!await persistSettings()){state.settings.ShapeSectionSelections=before;return;}
        close();
        render();
        openStirrupModal();
      });
    });

    back.querySelectorAll("[data-choice]").forEach((b) => {
      b.addEventListener("click", () => {
        if (b.dataset.choice === "__new") {
          close();
          openShapeManager(() => openStirrupModal());
          return;
        }
        if (selected.has(b.dataset.choice)) selected.delete(b.dataset.choice);
        else selected.add(b.dataset.choice);
        b.classList.toggle("active", selected.has(b.dataset.choice));
        b.setAttribute("aria-pressed", String(selected.has(b.dataset.choice)));
        q("[data-ok]").disabled = selected.size === 0;
      });
    });

    q("[data-ok]").addEventListener("click", () => {
      const chosen = options.filter(o => selected.has(o.id)).filter(o=>o.code?.trim());
      if (!chosen.length) { toast("یک شکل با کد معتبر انتخاب کنید.",true); return; }
      close();
      runShapeBatch(chosen);
    });

    document.body.appendChild(back);
  }

  async function openListofer() {
    if (state.busy) return;
    setBusy(true, "خواندن برچسب‌ها…", "در حال پیمایش نقشه", true);
    try {
      const r = await call("listofer");
      setBusy(false);
      showListoferModal((r && r.rows) || []);
    } catch (e) {
      setBusy(false);
      toast(e.message || "خواندن انجام نشد", true);
    }
  }

  function showListoferModal(rows) {
    const body = rows.length
      ? rows.map((r, i) => `<tr>
          <td class="idx">${i + 1}</td>
          <td>${esc(r[0])}</td>
          <td class="mono">${esc(r[1])}</td>
          <td class="mono">${esc(r[2])}</td>
          <td class="mono">${esc(r[3])}</td>
          <td class="mono">${esc(r[4])}</td>
        </tr>`).join("")
      : `<tr><td colspan="6" class="empty">برچسبی در نقشه پیدا نشد.</td></tr>`;

    const back = document.createElement("div");
    back.className = "modal-backdrop";
    back.innerHTML = `<div class="modal wide">
      <div class="modal-head">
        <h3>لیستوفر</h3>
        <p>${rows.length} برچسب از نقشهٔ فعال خوانده شد.</p>
      </div>
      <div class="modal-body">
        <div class="table-wrap listofer-wrap">
          <table class="table-editor listofer">
            <thead><tr><th>#</th><th>پوز</th><th>قطر</th><th>طول</th><th>شکل</th><th>تعداد</th></tr></thead>
            <tbody>${body}</tbody>
          </table>
        </div>
      </div>
      <div class="modal-foot"><button class="btn accent" type="button" data-no>بستن</button></div>
    </div>`;

    const close = () => back.remove();
    back.addEventListener("click", (e) => { if (e.target === back) close(); });
    back.querySelector("[data-no]").addEventListener("click", close);
    document.body.appendChild(back);
  }

  /* ---------------- operations ---------------- */
  async function openSettings(tab) {
    state.view = "settings";
    state.settingsTab = tab || "general";
    $("#appMain").scrollTo(0, 0);
    render();
  }

  async function refreshState() {
    try {
      const st = await call("state");
      if (st) state.stats = st;
      updateSummary();
    } catch (_) {}
  }

  async function loadSettings() {
    state.fromEngine = false;
    try {
      const s = await call("settings");
      if (s && s.LongBar) {
        state.settings = s;
        state.fromEngine = true;
      } else {
        state.settings = JSON.parse(JSON.stringify(MOCK));
      }
    } catch (_) {
      state.settings = JSON.parse(JSON.stringify(MOCK));
    }
    if (!state.settings.LongBar) state.settings.LongBar = MOCK.LongBar;
    if (!state.settings.Stirrup) state.settings.Stirrup = MOCK.Stirrup;
    if (!state.settings.Label) state.settings.Label = MOCK.Label;
    if (!state.settings.Shapes) state.settings.Shapes = MOCK.Shapes;
  }

  async function importStandalone() {
    if (!await askConfirm("ورود تنظیمات نسخهٔ مستقل",
      "تنظیمات محاسبه و مدل‌های فعال پنل جایگزین می‌شوند. نسخهٔ پشتیبان از تنظیمات ذخیره‌شده تهیه می‌شود. ادامه می‌دهید؟")) return;
    try {
      const settings = await call("importstandalone");
      if (!settings?.LongBar) throw new Error("تنظیمات خوانده نشد.");
      state.settings = settings;
      state.fromEngine = true;
      await loadModels();
      await refreshState();
      render({ silent: true });
      toast("تنظیمات نسخهٔ مستقل وارد شد.");
    } catch (e) {
      toast(e.message, true);
    }
  }

  async function saveSettings(savedId) {
    if (hasWebView && !state.fromEngine) {
      toast("تنظیمات از موتور برنامه خوانده نشد؛ ذخیره انجام نشد.", true);
      return;
    }
    try {
      const r = await call("saveSettings", state.settings);
      const msg = (r && r.message) || "ذخیره شد";
      toast(msg);
      const el = savedId ? document.getElementById(savedId) : null;
      if (el) { el.textContent = "ذخیره شد"; setTimeout(() => { el.textContent = ""; }, 2600); }
      await refreshState();
    } catch (e) {
      toast(e.message || "ذخیره نشد", true);
    }
  }

  async function runAction(action, label, arg) {
    if (state.busy) return {ok:false, message:"عملیات دیگری در حال اجراست."};
    if (["labels", "create", "labelsone", "stirrups"].includes(action)) { state.busy = true; updateSummary(); }
    else setBusy(true, label || "در حال اجرا…", "در اتوکد انتخاب کن؛ برای انصراف دکمهٔ «لغو» را بزن", true);
    try {
      const r = await call("action", arg === undefined ? action : { action, arg });
      if (["labels", "create", "labelsone", "stirrups"].includes(action) && !r?.message)
        throw new Error(r?.message || "برچسبی ثبت نشد.");
      const msg = (r && r.message) || "انجام شد";
      addLog(label || action, msg);
      if (["labels", "create", "labelsone", "stirrups"].includes(action)) labelOutcome(action==="stirrups" ? "نتیجه ساخت عرضی" : "نتیجه ساخت طولی", msg, !!r?.partial || !(r?.created>0));
      else toast(msg);
      await refreshState();
      if (state.view === "dashboard") render();
      return {ok:!r?.partial, message:msg, created:r?.created||0};
    } catch (e) {
      addLog(label || action, e.message, true);
      if (["labels", "create", "labelsone", "stirrups"].includes(action)) labelOutcome("گزارش ساخت برچسب", e.message||"عملیات انجام نشد", true);
      else toast(e.message || "خطا", true);
      if (state.view === "dashboard") render();
      return {ok:false, message:e.message || "خطا"};
    } finally {
      setBusy(false);
    }
  }

  function labelOutcome(title, message, warning) {
    const modal=document.createElement("div");
    modal.className="label-outcome modal-backdrop";
    modal.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="label-summary-title" class="modal narrow"><div class="modal-head"><h3 id="label-summary-title"></h3></div><div class="modal-body"><p dir="rtl"></p></div><div class="modal-foot"><button type="button" class="btn accent">بستن</button></div></section>';
    modal.querySelector("h3").textContent=title;
    modal.querySelector("p").textContent=message;
    if(warning) modal.classList.add("with-issues");
    const prior=document.activeElement;
    const dismiss=()=>{modal.remove();if(prior?.isConnected)prior.focus();};
    const button=modal.querySelector("button");
    button.onclick=dismiss;
    modal.onkeydown=e=>{if(e.key==="Escape"){e.stopPropagation();dismiss();}else if(e.key==="Tab"){e.preventDefault();button.focus();}};
    document.body.append(modal);
    button.focus();
  }

  function runShapeBatch(options) {
    return runAction("stirrups", "برچسب عرضی", options.map(o=>o.code).join("|"));
  }



  /* ---------------- init ---------------- */
  async function init() {
    initTitlebar();

    $("#btnSettings").addEventListener("click", () => openSettings("general"));
    const hash = (location.hash || "").replace("#", "");
    if (hash.indexOf("settings") === 0) {
      state.view = "settings";
      state.settingsTab = hash.split("/")[1] || "long";
    }
    await Promise.all([referenceShapesReady,referenceGeometryReady]);
    await loadSettings();
    applyAppearance();
    await loadModels();
    await refreshState();
    render();
    addLog("برنامه", "رابط Chromium آماده است");

    // قلاب تست/عیب‌یابی (از بیرون فقط برای بررسی خودکار رابط)
    window.__amOpenModel = openModelModal;
    window.__amStirrup = openStirrupModal;
    window.__amListofer = showListoferModal;
    window.__amShapes = openShapeManager;
    window.__amMainBar = openMainBarMenu;
    window.__amGeomShow = showGeomModal;
    window.__amBusy = setBusy;
  }

  document.addEventListener("DOMContentLoaded", init);
})();
