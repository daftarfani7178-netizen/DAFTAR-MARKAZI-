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
  const icon = (n) => ICONS[n] || ICONS.gear;

  const MOCK = {
    Version: 8,
    AttributeBlock: "",
    AttributeTemplate: "",
    LongBar: {
      Unit: "mm", BentMode: "two", HookFactor: 10, HookAngle: 90,
      Over12Enabled: true, Over12ThresholdM: 12, LapMode: "fixed",
      LapFixedCm: 100, LapMinCm: 250, Fc: 25, Fy: 400, PsiFactor: 1,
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
    Label: { AutoSize: false, Scale: 100, ScaleUp: false, PaperHeightMm: 2.5, Placement: "right" },
    Shapes: { Straight: "TI", OneEnd: "TL", TwoEnd: "TL", Stirrup: "TO", Crosstie: "C", Crosstie90: "L" },
    LongBends: [10,12,14,16,18,20,22,25,28,32].map((d,i)=>({Diameter:d,ArcCm:0,TailCm:0,TotalCm:[140,170,200,220,250,280,300,350,400,450][i]})),
    LongBends180: [10,12,14,16,18,20,22,25,28,32].map((d,i)=>({Diameter:d,ArcCm:0,TailCm:0,TotalCm:[12,14,17,19,22,24,26,30,34,38][i]})),
    StirrupBends: [10,12,14,16,18,20,22,25,28,32].map((d,i)=>({Diameter:d,ArcCm:0,TailCm:0,TotalCm:[9,10,11,12,13,14,15,16.5,18,20][i]})),
    StirrupBends135: [10,12,14,16,18,20,22,25,28,32].map((d,i)=>({Diameter:d,ArcCm:0,TailCm:0,TotalCm:[12,13,14,16,18,20,22,25,28,32][i]})),
    StirrupBends180: [10,12,14,16,18,20,22,25,28,32].map((d,i)=>({Diameter:d,ArcCm:0,TailCm:0,TotalCm:[12,14,17,19,22,24,26,30,34,38][i]})),
    RoundRules: [
      {FromM:4.2,ToM:4.5,InDrawingM:4.5,ConsiderM:4.5},
      {FromM:4.5,ToM:4.8,InDrawingM:4.8,ConsiderM:4.8},
      {FromM:4.8,ToM:5,InDrawingM:5,ConsiderM:5},
      {FromM:5,ToM:5.2,InDrawingM:5.2,ConsiderM:5.2},
      {FromM:5.2,ToM:5.5,InDrawingM:5.5,ConsiderM:5.5},
      {FromM:5.5,ToM:6,InDrawingM:6,ConsiderM:6}
    ]
  };

  const state = {
    view: "dashboard",
    settingsTab: "long",
    settings: null,
    models: [],
    stats: { connected: false, unit: "mm", scale: "1:100", model: "buble" },
    busy: false,
    log: [],
    drag: null
  };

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

    if (on) {
      // عملیات کوتاه نباید نوار انتظار را یک لحظه نشان دهد
      if (busyTimer) clearTimeout(busyTimer);
      busyTimer = setTimeout(() => applyBusy(true, title, sub, cancellable), 220);
      return;
    }

    if (busyTimer) { clearTimeout(busyTimer); busyTimer = null; }
    applyBusy(false);
  }

  function applyBusy(on, title, sub, cancellable) {
    const el = $("#busy");
    if (!el) return;
    if (title) $("#busyTitle").textContent = title;
    if (sub) $("#busySub").textContent = sub;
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
    return l.ScaleUp ? `${l.Scale || 1}:1` : `1:${l.Scale || 1}`;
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
    const connected = !!state.stats.connected;
    const log = state.log.length ? state.log.map((l) => `
      <div class="log-row">
        <span class="log-time">${esc(l.time)}</span>
        <span class="log-text"><b>${esc(l.title)}</b>${l.message ? " — " + esc(l.message) : ""}</span>
      </div>`).join("") : `<div class="empty">هنوز عملیاتی اجرا نشده است. یکی از کارت‌های بالا را انتخاب کن.</div>`;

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
            ${typeCard("fromgeom", "ساخت اتریبیوت از خط و پلی‌لاین", "طول از هندسه، بقیهٔ مقادیر را خودت می‌دهی", "swap", "هندسه", "label", "geom")}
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
            ${toolCard("f2lines", "باز کردن بلوک به خطوط", "بلوک‌های انتخاب‌شده را به خط و پلی‌لاین باز می‌کند", "text", "Explode")}
            ${toolCard("texttomtext", "Text به Mtext", "تبدیل متن ساده به چندخطی", "mtext", "تبدیل")}
            ${toolCard("mtexttotext", "Mtext به Text", "تبدیل متن چندخطی به ساده", "text", "تبدیل")}
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <span class="step-num">۳</span>
          <div class="panel-title">
            <h2>تنظیمات سریع</h2>
            <p>واحد، مقیاس و مدل اتریبیوت؛ تغییرات با دکمهٔ ذخیره اعمال می‌شوند.</p>
          </div>
          <div class="panel-head-actions">
            <button class="mini-btn" type="button" data-action="open-settings">تنظیمات کامل</button>
          </div>
        </div>
        <div class="panel-body">
          <div class="field-grid">
            ${selectField("واحد نقشه", "LongBar.Unit", getPath(state.settings, "LongBar.Unit"), [["mm","mm"],["cm","cm"],["m","m"]], "واحد اعداد میلگرد")}
            ${selectField("مدل اتریبیوت", "AttributeBlock", state.settings.AttributeBlock || "", [["","buble (پیش‌فرض)"],["ASFFA","ASFFA"],["POSSSSS","POSSSSS"],["POIS","POIS"]], "مدل بلاک برای درج")}
            ${field("مقیاس برچسب", `<div class="mini-scale">${scaleMiniHtml()}</div>`, "حالت اندازه و نسبت")}
            ${field("خواندن نقشه", switchHtml("LongBar.WholeDrawing", getPath(state.settings, "LongBar.WholeDrawing"), "کل نقشه بدون انتخاب دستی"), "")}
          </div>
          <div class="savebar">
            <button class="btn accent" type="button" data-action="save-quick">${icon("check")} ذخیرهٔ تنظیمات سریع</button>
            <span class="saved" id="quickSaved"></span>
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <span class="step-num">۴</span>
          <div class="panel-title">
            <h2>وضعیت و گزارش</h2>
            <p>آخرین عملیات‌ها و خلاصهٔ تنظیمات فعال.</p>
          </div>
          <div class="panel-head-actions">
            <button class="mini-btn" type="button" data-action="refresh">به‌روزرسانی</button>
          </div>
        </div>
        <div class="panel-body">
          <div class="kpis">
            <div class="kpi primary"><span class="kpi-label">اتصال اتوکد</span><b class="kpi-value">${connected ? "متصل" : "خودکار"}</b><span class="kpi-sub">${connected ? "آمادهٔ اجرای دستور" : "در اولین دستور وصل می‌شود"}</span></div>
            <div class="kpi"><span class="kpi-label">واحد نقشه</span><b class="kpi-value">${esc((state.settings.LongBar && state.settings.LongBar.Unit) || "mm")}</b><span class="kpi-sub">واحد اعداد ورودی</span></div>
            <div class="kpi"><span class="kpi-label">مقیاس برچسب</span><b class="kpi-value">${esc(labelScaleText())}</b><span class="kpi-sub">ارتفاع کاغذ ${esc(state.settings.Label.PaperHeightMm)} mm</span></div>
            <div class="kpi"><span class="kpi-label">مدل اتریبیوت</span><b class="kpi-value">${esc(modelText())}</b><span class="kpi-sub">بلاک درج برچسب</span></div>
          </div>
          <div class="log-list" id="logList">${log}</div>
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
  function openImportModal() {
    const sec = activeSection();
    const back = document.createElement("div");
    back.className = "modal-backdrop";

    const rowHtml = (p) => {
      const secs = Array.isArray(p.Sections) ? p.Sections.slice() : [];
      const global = secs.length === 0;
      const here = global || secs.indexOf(sec) >= 0;
      const where = global ? "همهٔ بخش‌ها" : secs.map(sectionName).join(" ، ");
      const kind = (p.Kind || "cross") === "long" ? "میلگرد اصلی" : "میلگرد عرضی";

      return `<tr class="${here ? "on" : ""}" data-row="${esc(p.Id)}">
        <td class="pick"><input type="checkbox" data-tick="${esc(p.Id)}" ${here ? "checked" : ""}></td>
        <td class="shape-title">${esc(p.Title || "—")}</td>
        <td class="mono">${esc(p.Code || "—")}</td>
        <td class="dim">${esc(kind)}</td>
        <td class="dim">${esc(where)}</td>
        <td class="act">${here ? `<button class="icon-btn danger" type="button" data-rm="${esc(p.Id)}" title="حذف از «${esc(sectionName(sec))}»">${icon("trash")}</button>` : `<span class="act-off" title="این خم در این بخش نیست">—</span>`}</td>
      </tr>`;
    };

    const bodyHtml = () => {
      const list = shapePresets();
      if (!list.length) return `<tr><td colspan="6" class="empty">هنوز خمی ساخته نشده است.</td></tr>`;
      return list.map(rowHtml).join("");
    };

    back.innerHTML = `<div class="modal wide">
      <div class="modal-head">
        <h3>خم‌ها — فراخوانی از سایر اجزا</h3>
        <p>تیک هر خم یعنی در بخش «${esc(sectionName(sec))}» استفاده شود. سطل زباله فقط از همین بخش حذف می‌کند.</p>
      </div>
      <div class="modal-body">
        <div class="table-wrap shape-table-wrap">
          <table class="table-editor shape-table">
            <thead><tr>
              <th class="pick">در این بخش</th><th>نام شکل</th><th>کد</th><th>نوع</th><th>ساخته‌شده در</th><th></th>
            </tr></thead>
            <tbody id="shapeTableBody">${bodyHtml()}</tbody>
          </table>
        </div>
        <p class="modal-hint">اگر خمی فقط در یک بخش باشد، برداشتن تیک آن را پاک نمی‌کند؛ برای پاک‌کردن از سطل زباله استفاده کن.</p>
      </div>
      <div class="modal-foot"><button class="btn accent" type="button" data-no>بستن</button></div>
    </div>`;

    const close = () => back.remove();
    back.addEventListener("click", (e) => { if (e.target === back) close(); });
    back.querySelector("[data-no]").addEventListener("click", close);

    const refresh = () => {
      back.querySelector("#shapeTableBody").innerHTML = bodyHtml();
      bindRows();
    };

    const bindRows = () => {
      back.querySelectorAll("[data-tick]").forEach((el) => {
        el.addEventListener("change", async () => {
          const p = shapePresets().find((x) => x.Id === el.dataset.tick);
          if (!p) return;

          if (!Array.isArray(p.Sections)) p.Sections = [];
          const wasGlobal = p.Sections.length === 0;

          if (el.checked) {
            if (!wasGlobal && p.Sections.indexOf(sec) < 0) p.Sections.push(sec);
          } else if (wasGlobal) {
            // خم عمومی: همهٔ بخش‌ها به‌جز این بخش
            p.Sections = SECTIONS.map((x) => x.id).filter((x) => x !== sec);
          } else if (p.Sections.length <= 1) {
            el.checked = true;
            toast("این خم فقط در همین بخش است؛ برای حذف از سطل زباله استفاده کن.", true);
            return;
          } else {
            p.Sections = p.Sections.filter((x) => x !== sec);
          }

          try { await persistSettings(); } catch (e) { toast(e.message || "ذخیره نشد", true); }
          refresh();
          render({ silent: true });
        });
      });

      back.querySelectorAll("[data-rm]").forEach((el) => {
        el.addEventListener("click", async () => {
          const id = el.dataset.rm;
          const p = shapePresets().find((x) => x.Id === id);
          if (!p) return;

          const secs = Array.isArray(p.Sections) ? p.Sections : [];
          if (!secs.length) {
            state.settings.ShapePresets = shapePresets().filter((x) => x.Id !== id);
          } else {
            const left = secs.filter((x) => x !== sec);
            if (!left.length) {
              state.settings.ShapePresets = shapePresets().filter((x) => x.Id !== id);
            } else {
              p.Sections = left;
            }
          }

          try { await persistSettings(); } catch (e) { toast(e.message || "ذخیره نشد", true); }
          refresh();
          render({ silent: true });
          toast("از «" + sectionName(sec) + "» حذف شد");
        });
      });
    };

    document.body.appendChild(back);
    bindRows();
  }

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
  const THEMES = [
    { id: "dark", name: "شبانه", sw: ["#070b12", "#0f1724", "#38bdf8"] },
    { id: "midnight", name: "نیمه‌شب", sw: ["#05060f", "#0e1024", "#818cf8"] },
    { id: "slate", name: "سنگی", sw: ["#0b0d11", "#171b21", "#60a5fa"] },
    { id: "emerald", name: "زمردی", sw: ["#04100c", "#0a1a15", "#34d399"] },
    { id: "plum", name: "بنفش", sw: ["#0a0610", "#170f20", "#e879f9"] },
    { id: "light", name: "روشن", sw: ["#eef2f8", "#ffffff", "#0284c7"] }
  ];
  let officeTheme = new URLSearchParams(location.search).get("office-theme");
  document.documentElement.dataset.embedded = new URLSearchParams(location.search).get("embedded") === "1" ? "1" : "0";
  if (officeTheme !== "light" && officeTheme !== "dark") officeTheme = null;
  const activeTheme = settings => officeTheme === "light" ? "light" : officeTheme === "dark" ? "emerald" :
    THEMES.some(t => t.id === settings.Theme) ? settings.Theme : "dark";

  /** تم، شیشه‌ای بودن و عکس پس‌زمینه را روی ریشهٔ صفحه اعمال می‌کند. */
  function applyAppearance() {
    const s = state.settings || {};
    const root = document.documentElement;

    root.dataset.theme = activeTheme(s);
    if (officeTheme) root.dataset.officeTheme = officeTheme;
    else delete root.dataset.officeTheme;
    root.dataset.glass = s.Glass ? "1" : "0";

    const img = String(s.BackgroundImage || "").trim();
    if (img) {
      root.style.setProperty("--bg-image", `url("${img.replace(/"/g, "")}")`);
      root.style.setProperty("--bg-opacity", String(Math.max(0, Math.min(100, Number(s.BackgroundOpacity) || 0)) / 100));
      root.style.setProperty("--bg-blur", Math.max(0, Math.min(30, Number(s.BackgroundBlur) || 0)) + "px");
    } else {
      root.style.setProperty("--bg-image", "none");
      root.style.setProperty("--bg-opacity", "0");
      root.style.setProperty("--bg-blur", "0px");
    }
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
    ["long", "میلگرد طولی"],
    ["stirrup", "دورگیر و سنجاقی"],
    ["bendlong", "خم طولی"],
    ["bendstirrup", "خم عرضی"],
    ["round", "رندسازی"],
    ["label", "برچسب"],
    ["attr", "اتریبیوت‌ها"],
    ["appear", "ظاهر"]
  ];

  function settingsHtml() {
    return `<div class="view">
      <div class="settings-hero">
        <div><h2>تنظیمات</h2><p>همان ساختار کارتی برنامهٔ مرجع؛ تغییرات با یک دکمه ذخیره می‌شوند.</p></div>
        <div class="header-actions">
          <button class="btn ghost" type="button" data-action="back">بازگشت به داشبورد</button>
          ${document.documentElement.dataset.embedded === "1" ? '<button class="btn ghost" type="button" data-action="importStandalone">ورود تنظیمات نسخهٔ مستقل</button>' : ""}
          <button class="btn accent" type="button" data-action="save">ذخیرهٔ تنظیمات</button>
        </div>
      </div>
      <div class="tabs">${TABS.map(([id, label]) => `<button class="tab ${state.settingsTab === id ? "active" : ""}" type="button" data-tab="${id}">${label}</button>`).join("")}</div>
      <div id="settingsBody">${settingsTabHtml()}</div>
      <div class="savebar"><button class="btn accent" type="button" data-action="save">${icon("check")} ذخیرهٔ تنظیمات</button><span class="saved" id="settingsSaved"></span></div>
    </div>`;
  }

  function settingsTabHtml() {
    switch (state.settingsTab) {
      case "stirrup": return stirrupHtml();
      case "bendlong": return bendHtml("long");
      case "bendstirrup": return bendHtml("stirrup");
      case "bend": return bendHtml("long");
      case "round": return roundHtml();
      case "label": return labelHtml();
      case "attr": return attrHtml();
      case "appear": return appearHtml();
      default: return longHtml();
    }
  }

  function longHtml() {
    const c = state.settings.LongBar;
    return `
      ${settingsPanel("۱", "واحدها و خواندن نقشه", "پایهٔ تفسیر متن‌های نقشه", `
        <div class="field-grid">
          ${selectField("واحد طول میلگرد در نقشه", "LongBar.Unit", c.Unit, [["mm","mm"],["cm","cm"],["m","m"]], "واحد اعداد نقشه")}
          ${selectField("واحد اعداد L= بدون واحد", "LongBar.LengthUnit", c.LengthUnit, [["mm","mm"],["cm","cm"],["m","m"]])}
          ${inputField("ضریب تعداد", "LongBar.CountFactor", c.CountFactor, "×", "هر تعداد یافته‌شده × این مقدار")}
          ${inputField("محدودهٔ ستون — از راست", "LongBar.ColumnRangeRight", c.ColumnRangeRight)}
          ${inputField("محدودهٔ ستون — از چپ", "LongBar.ColumnRangeLeft", c.ColumnRangeLeft)}
          ${field("حالت خواندن", switchHtml("LongBar.WholeDrawing", c.WholeDrawing, "خواندن کل نقشه بدون انتخاب دستی"), "")}
        </div>`)}
      ${settingsPanel("۲", "قلاب و وصله", "طول خم و محاسبهٔ وصلهٔ بیش از ۱۲ متر", `
        <div class="field-grid">
          ${selectField("تبدیل به میلگرد خمدار", "LongBar.BentMode", c.BentMode, [["one","یک سر خم"],["two","دو سر خم"]])}
          ${inputField("طول قلاب", "LongBar.HookFactor", c.HookFactor, "×Ø", "ضریب قطر میلگرد")}
          ${field("وصلهٔ بیش از ۱۲ متر", switchHtml("LongBar.Over12Enabled", c.Over12Enabled, "فعال"), "")}
          ${inputField("آستانهٔ طول", "LongBar.Over12ThresholdM", c.Over12ThresholdM, "m")}
          ${selectField("روش محاسبهٔ وصله", "LongBar.LapMode", c.LapMode, [["fixed","مقدار ثابت"],["mabhas9","روابط مبحث ۹"]])}
          ${inputField("طول وصلهٔ ثابت", "LongBar.LapFixedCm", c.LapFixedCm, "cm")}
          ${inputField("حداقل طول وصله", "LongBar.LapMinCm", c.LapMinCm, "cm")}
          ${inputField("F'c", "LongBar.Fc", c.Fc, "kg/cm²")}
          ${inputField("Fy", "LongBar.Fy", c.Fy, "kg/cm²")}
          ${inputField("ضریب ψeψs/λ", "LongBar.PsiFactor", c.PsiFactor)}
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
          ${field("کاور میلگرد عرضی", `<div class="field-row"><input class="text-input" type="number" step="any" data-bind="Stirrup.CoverCm" value="${esc(c.CoverCm)}"><select class="select" data-bind="Stirrup.CoverUnit">${["mm","cm","m"].map(v=>`<option value="${v}" ${v===c.CoverUnit?"selected":""}>${v}</option>`).join("")}</select></div>`, "واحد کاور را جدا انتخاب کن")}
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
      <td class="handle" title="برای جابه‌جایی بکش">⋮⋮</td>
      <td><input type="number" step="1" data-array="${arrayName}" data-index="${i}" data-key="Diameter" value="${esc(r.Diameter)}"></td>
      <td><input type="number" step="any" data-array="${arrayName}" data-index="${i}" data-key="TotalCm" value="${esc(r.TotalCm)}"></td>
      <td><button class="icon-btn" type="button" data-del-array="${arrayName}" data-index="${i}" title="حذف">−</button></td>
    </tr>`).join("");
    return settingsPanel(step, title, sub, `
      <div class="table-wrap"><table class="table-editor compact">
        <thead><tr><th style="width:30px"></th><th>Ø</th><th>مقدار خم</th><th style="width:38px"></th></tr></thead>
        <tbody>${body}</tbody>
      </table></div>
      <div class="savebar"><button class="icon-btn plus" type="button" data-add-array="${arrayName}" title="افزودن سطر">+</button><span class="section-note">سطر جدید با قطر پیش‌فرض ۱۲ اضافه می‌شود؛ برای جابه‌جایی، ردیف را بکش.</span></div>`, true);
  }

  function roundHtml() {
    const rows = state.settings.RoundRules || [];
    const body = rows.map((r, i) => `<tr draggable="true" data-array="RoundRules" data-index="${i}">
      <td class="handle">⋮⋮</td>
      <td><input type="number" step="any" data-array="RoundRules" data-index="${i}" data-key="FromM" value="${esc(r.FromM)}"></td>
      <td><input type="number" step="any" data-array="RoundRules" data-index="${i}" data-key="ToM" value="${esc(r.ToM)}"></td>
      <td><input type="number" step="any" data-array="RoundRules" data-index="${i}" data-key="InDrawingM" value="${esc(r.InDrawingM)}"></td>
      <td><input type="number" step="any" data-array="RoundRules" data-index="${i}" data-key="ConsiderM" value="${esc(r.ConsiderM)}"></td>
      <td><button class="icon-btn" type="button" data-del-array="RoundRules" data-index="${i}">−</button></td>
    </tr>`).join("");
    return settingsPanel("۱", "جدول رندسازی طول", "بازهٔ طول → مقدار لحاظ‌شده در محاسبه", `
      <div class="table-wrap"><table class="table-editor">
        <thead><tr><th style="width:34px"></th><th>از (m)</th><th>تا (m)</th><th>در نقشه (m)</th><th>در نظر بگیر (m)</th><th style="width:44px"></th></tr></thead>
        <tbody>${body}</tbody>
      </table></div>
      <div class="savebar"><button class="icon-btn plus" type="button" data-add-array="RoundRules">+</button><span class="section-note">ردیف‌ها را می‌توانی بکشی و جابه‌جا کنی.</span></div>`);
  }

  function labelHtml() {
    const c = state.settings.Label;
    const mode = c.AutoSize ? "auto" : (c.ScaleUp ? "up" : "down");
    const ratios = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500];

    const modeCard = (id, title, sub) => `<button class="scale-mode ${mode === id ? "active" : ""}" type="button" data-scale-mode="${id}">
      <b>${esc(title)}</b><small>${esc(sub)}</small>
    </button>`;

    const ratioChips = ratios.map((r) => {
      const text = mode === "up" ? r + ":1" : "1:" + r;
      const active = !c.AutoSize && Number(c.Scale) === r && (!!c.ScaleUp === (mode === "up"));
      return `<button class="ratio ${active ? "active" : ""}" type="button" data-ratio="${r}">${text}</button>`;
    }).join("");

    return settingsPanel("۱", "مقیاس و اندازهٔ برچسب", "کوچک‌کردن، بزرگ‌کردن یا گرفتن اندازه از خود متن", `
      <div class="scale-modes">
        ${modeCard("down", "کوچک‌سازی", "۱:n — نقشه بزرگ‌تر از کاغذ")}
        ${modeCard("up", "بزرگ‌سازی", "n:۱ — جزئیات بزرگ‌نمایی‌شده")}
        ${modeCard("auto", "اندازهٔ متن", "هم‌اندازهٔ متن خودِ نقشه")}
      </div>

      ${mode === "auto"
        ? `<div class="scale-note">در این حالت نسبت مقیاس نادیده گرفته می‌شود و ارتفاع برچسب دقیقاً از
             ارتفاع متنِ همان فراخوان در نقشه گرفته می‌شود؛ برای نقشه‌هایی که متن‌هایشان اندازه‌های
             مختلف دارند مناسب‌ترین حالت است.</div>`
        : `<div class="ratio-grid">${ratioChips}</div>`}

      <div class="field-grid" style="margin-top:16px">
        ${inputField("ارتفاع متن روی کاغذ", "Label.PaperHeightMm", c.PaperHeightMm, "mm", mode === "auto" ? "در حالت اندازهٔ متن استفاده نمی‌شود" : "ارتفاع برچسب بعد از اعمال مقیاس")}
        ${selectField("محل برچسب", "Label.Placement", c.Placement, [["right", "راست متن"], ["left", "چپ متن"], ["top", "بالای متن"]], "اگر جا نبود، خودکار جای دیگر امتحان می‌شود")}
      </div>

      <div class="kpis" style="margin-top:16px">
        <div class="kpi primary"><span class="kpi-label">مقیاس فعال</span><b class="kpi-value">${esc(labelScaleText())}</b><span class="kpi-sub">${mode === "auto" ? "اندازه از متن نقشه" : esc(c.PaperHeightMm) + " mm روی کاغذ"}</span></div>
        <div class="kpi"><span class="kpi-label">حالت اندازه</span><b class="kpi-value">${mode === "auto" ? "AUTO" : (mode === "up" ? "بزرگ‌سازی" : "کوچک‌سازی")}</b><span class="kpi-sub">ارتفاع برچسب</span></div>
        <div class="kpi"><span class="kpi-label">جلوگیری از هم‌پوشانی</span><b class="kpi-value">فعال</b><span class="kpi-sub">در صورت نبود جا، برچسب کوچک می‌شود</span></div>
      </div>

      <div class="savebar"><button class="btn" type="button" data-action="rescale">اعمال روی برچسب‌های انتخاب‌شده</button></div>`);
  }

  function appearHtml() {
    const s = state.settings;
    const img = String(s.BackgroundImage || "").trim();
    const op = Number(s.BackgroundOpacity == null ? 100 : s.BackgroundOpacity);
    const bl = Number(s.BackgroundBlur == null ? 0 : s.BackgroundBlur);

    return `
      ${settingsPanel("۱", "تم رنگی", "یک تم انتخاب کن؛ بلافاصله اعمال می‌شود", `
        <div class="theme-grid">
          ${THEMES.map((t) => `<button class="theme-card ${activeTheme(s) === t.id ? "active" : ""}" type="button" data-theme-id="${t.id}">
            <span class="theme-swatches">${t.sw.map((c) => `<span style="background:${c}"></span>`).join("")}</span>
            <span class="theme-name">${esc(t.name)}</span>
          </button>`).join("")}
        </div>`)}

      ${settingsPanel("۲", "شیشه و مات", "پنل‌ها نیمه‌شفاف می‌شوند و پشتشان محو می‌شود", `
        <div class="field-grid">
          ${field("حالت شیشه‌ای", switchHtml("Glass", !!s.Glass, "پنل‌ها با بلور پشت"), "برای دیدن عکس پس‌زمینه زیر پنل‌ها مناسب است")}
        </div>`)}

      ${settingsPanel("۳", "عکس پس‌زمینه", "یک عکس انتخاب کن و شفافیت و محوش را تنظیم کن", `
        <div class="bg-box">
          <div class="bg-preview ${img ? "has" : ""}" id="bgPreview" ${img ? `style="background-image:url('${esc(img)}')"` : ""}>
            ${img ? "" : "بدون عکس"}
          </div>
          <div class="bg-controls">
            <div class="bg-actions">
              <button class="btn accent small" type="button" data-bg-pick>${icon("plus")} انتخاب عکس</button>
              ${img ? `<button class="btn ghost small" type="button" data-bg-clear>حذف عکس</button>` : ""}
            </div>
            <div class="range-row">
              <span>شفافیت</span>
              <input type="range" min="0" max="100" step="1" value="${op}" data-range="BackgroundOpacity">
              <b id="bgOpVal">${op}%</b>
            </div>
            <div class="range-row">
              <span>میزان محو</span>
              <input type="range" min="0" max="30" step="1" value="${bl}" data-range="BackgroundBlur">
              <b id="bgBlVal">${bl}px</b>
            </div>
          </div>
        </div>`)}

      <div class="savebar">
        <button class="btn accent" type="button" data-action="save">${icon("check")} ذخیرهٔ تنظیمات ظاهر</button>
      </div>`;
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
    const preview = source ? `<img src="${esc(source)}" alt="پیش‌نمایش بلوک" style="${m.BuiltIn ? "" : "background:white;object-fit:contain"}">` :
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
        if (a === "open-settings") return openSettings("long");
        if (a === "refresh") return refreshState();
        if (a === "save-quick") return saveSettings("quickSaved");
        if (a === "stirrups" || a === "crossbar") return openStirrupModal();
        if (a === "shapes") return openShapeManager();
        if (a === "mainbar") return openMainBarMenu();
        if (a === "fromgeom") return openGeomModal();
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
    $$("#appMain [data-tab]").forEach((el) => el.addEventListener("click", () => {
      if (el.dataset.tab === "attr") loadModels().then(() => {
        if (state.view === "settings" && state.settingsTab === "attr") render({ silent: true });
      });
      if (state.settingsTab === el.dataset.tab) return;
      state.settingsTab = el.dataset.tab;
      window.scrollTo(0, 0);
      render();
    }));
    $$("#appMain [data-action]").forEach((el) => el.addEventListener("click", () => {
      const a = el.dataset.action;
      if (a === "back") { state.view = "dashboard"; window.scrollTo(0, 0); render(); return; }
      if (a === "importStandalone") return importStandalone();
      if (a === "save") return saveSettings("settingsSaved");
      if (a === "rescale") return runAction("rescale", "اعمال اندازه");
    }));
    bindFields($("#appMain"));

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

    /* ---------- ظاهر ---------- */
    $$("#appMain [data-theme-id]").forEach((el) => el.addEventListener("click", () => {
      officeTheme = null;
      state.settings.Theme = el.dataset.themeId;
      applyAppearance();
      render({ silent: true });
      persistSettings();
    }));

    const glassEl = document.querySelector('#appMain [data-bind="Glass"]');
    if (glassEl) {
      glassEl.addEventListener("change", () => {
        state.settings.Glass = !!glassEl.checked;
        applyAppearance();
        persistSettings();
      });
    }

    $$("#appMain [data-bg-pick]").forEach((el) => el.addEventListener("click", async () => {
      el.disabled = true;
      try {
        const r = await call("pickimage");
        if (r && r.file) {
          state.settings.BackgroundImage = r.file;
          applyAppearance();
          render({ silent: true });
          toast("عکس پس‌زمینه تنظیم شد");
        }
      } catch (e) {
        toast(e.message || "عکسی انتخاب نشد", true);
      } finally {
        el.disabled = false;
      }
    }));

    $$("#appMain [data-bg-clear]").forEach((el) => el.addEventListener("click", () => {
      state.settings.BackgroundImage = "";
      applyAppearance();
      render({ silent: true });
      persistSettings();
    }));

    $$("#appMain [data-range]").forEach((el) => {
      const path = el.dataset.range;
      const out = document.getElementById(path === "BackgroundOpacity" ? "bgOpVal" : "bgBlVal");
      const fmt = (v) => (path === "BackgroundOpacity" ? v + "%" : v + "px");

      el.addEventListener("input", () => {
        const v = Number(el.value) || 0;
        state.settings[path] = v;
        if (out) out.textContent = fmt(v);
        applyAppearance();
      });
      el.addEventListener("change", () => persistSettings());
    });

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
      if (name === "RoundRules") arr.push({ FromM: 0, ToM: 0, InDrawingM: 0, ConsiderM: 0 });
      else arr.push({ Diameter: 12, ArcCm: 0, TailCm: 0, TotalCm: 0 });
      render();
    }));
    $$("#appMain [data-del-array]").forEach((el) => el.addEventListener("click", () => {
      const name = el.dataset.delArray;
      const arr = state.settings[name] || [];
      arr.splice(Number(el.dataset.index), 1);
      render();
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
        const val = el.type === "checkbox" ? el.checked : (el.type === "number" ? (Number(el.value) || 0) : el.value);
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
        state.drag = null;
      });
      row.addEventListener("dragover", (e) => {
        e.preventDefault();
        row.classList.add("drop-target");
      });
      row.addEventListener("dragleave", () => row.classList.remove("drop-target"));
      row.addEventListener("drop", (e) => {
        e.preventDefault();
        row.classList.remove("drop-target");
        if (!state.drag) return;
        const arr = state.settings[state.drag.array] || [];
        const to = Number(row.dataset.index);
        const from = state.drag.index;
        if (from === to || from < 0 || to < 0) return;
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
    let picked = null;

    const back = document.createElement("div");
    back.className = "modal-backdrop";
    back.innerHTML = `<div class="modal">
      <div class="modal-head">
        <h3>افزودن مدل اتریبیوت</h3>
        <p>بلاک را از اتوکد بگیر تا با همان چیدمان و رنگ داخل برنامه ذخیره شود.</p>
      </div>
      <div class="modal-body">
        <div class="pick-box">
          <div class="pick-icon">${icon("grid")}</div>
          <b id="amPickTitle">هنوز بلاکی انتخاب نشده</b>
          <span id="amPickSub">دکمه را بزن، بعد در اتوکد یک بلاک دارای اتریبیوت انتخاب کن.</span>
          <div id="amPreview" class="model-preview" hidden></div>
          <button class="btn accent" type="button" id="amPickBtn">انتخاب بلاک از اتوکد</button>
        </div>
        <label class="modal-field">
          <span>نام نمایشی مدل</span>
          <input class="text-input" id="amTitle" type="text" placeholder="مثلاً مدل ۴ — خاموت" disabled>
        </label>
        <div class="model-tags" id="amTags"></div>
      </div>
      <div class="modal-foot">
        <button class="btn accent" type="button" id="amCommit" disabled>ذخیره در برنامه</button>
        <button class="btn ghost" type="button" id="amCancel">انصراف</button>
      </div>
    </div>`;

    const q = (s) => back.querySelector(s);
    const close = () => back.remove();

    back.addEventListener("click", (e) => { if (e.target === back) close(); });
    q("#amCancel").addEventListener("click", () => {
      if (q("#amPickBtn").disabled && !picked) call("cancel").catch(() => {});
      close();
    });

    q("#amPickBtn").addEventListener("click", async () => {
      const btn = q("#amPickBtn");
      btn.disabled = true;
      picked = null;
      q("#amCommit").disabled = true;
      q("#amPreview").hidden = true;
      q("#amPreview").replaceChildren();
      btn.textContent = "در اتوکد بلاک را انتخاب کن…";
      q("#amPickTitle").textContent = "در حال انتظار برای انتخاب در اتوکد";
      q("#amPickSub").textContent = "پنجرهٔ اتوکد فعال می‌شود؛ یک بلاک دارای اتریبیوت انتخاب کن.";

      // یک لحظه صبر تا متن دکمه روی صفحه رسم شود؛ بعد از آن موتور برنامه
      // تا پایان انتخاب در اتوکد منتظر می‌ماند.
      await new Promise((r) => setTimeout(r, 180));

      try {
        if (!back.isConnected) return;
        const r = await call("modelpick", null, 180000);
        picked = r;
        q("#amPickTitle").textContent = `بلاک «${r.name}» خوانده شد`;
        q("#amPickSub").textContent = `${r.count} اتریبیوت — آمادهٔ ذخیره در برنامه`;
        if (r.preview && /^[A-Za-z0-9+/]+={0,2}$/.test(r.preview)) {
          const img = document.createElement("img");
          img.src = "data:image/png;base64," + r.preview;
          img.alt = "پیش‌نمایش بلوک انتخاب‌شده";
          img.style.background = "white";
          q("#amPreview").appendChild(img);
          q("#amPreview").hidden = false;
        } else {
          q("#amPickSub").textContent += " · تصویر واقعی در دسترس نیست.";
        }
        q("#amTags").innerHTML = (r.tags || []).map((t) => `<span class="tag-chip">${esc(t.Tag)}</span>`).join("");

        const input = q("#amTitle");
        input.disabled = false;
        input.value = r.name;
        input.focus();
        input.select();

        q("#amCommit").disabled = false;
        btn.textContent = "انتخاب دوباره";
      } catch (e) {
        q("#amPickTitle").textContent = "انتخاب انجام نشد";
        q("#amPickSub").textContent = e.message || "خطای نامشخص";
        btn.textContent = "تلاش دوباره";
      } finally {
        btn.disabled = false;
      }
    });

    q("#amCommit").addEventListener("click", async () => {
      if (!picked) return;
      const commit = q("#amCommit");
      commit.disabled = true;
      commit.textContent = "در حال ذخیره…";

      try {
        const r = await call("modelcommit", { title: q("#amTitle").value.trim() || picked.name });
        if (!r?.active || !r.models?.some(m => m.Id === r.active))
          throw new Error("ثبت مدل در فهرست تأیید نشد.");
        state.models = r.models;
        state.settings.AttributeBlock = r.active;
        close();
        render({ silent: true });
        document.querySelector('[data-model-select="' + CSS.escape(r.active) + '"]')?.scrollIntoView({block:"center"});
        toast(r.message || "مدل اضافه شد");
        await refreshState();
      } catch (e) {
        toast(e.message || "ذخیرهٔ مدل انجام نشد", true);
        commit.disabled = false;
        commit.textContent = "ذخیره در برنامه";
      }
    });

    document.body.appendChild(back);
    setTimeout(() => q("#amPickBtn").focus(), 60);
  }

  /* ---------------- شکل‌های دلخواه ---------------- */
  function shapePresets() {
    if (!state.settings) return [];
    if (!Array.isArray(state.settings.ShapePresets)) state.settings.ShapePresets = [];
    return state.settings.ShapePresets;
  }

  /** خم‌های قابل استفاده در یک بخش: خم‌های همان بخش + خم‌های عمومی (بدون بخش). */
  function availableInSection(p, section) {
    const list = p && Array.isArray(p.Sections) ? p.Sections : [];
    if (!list.length) return true;                     // خم قدیمی/عمومی
    return list.indexOf(section || activeSection()) >= 0;
  }

  function shapesFor(kind) {
    const sec = activeSection();
    return shapePresets().filter((p) => {
      const k = p.Kind || "cross";
      if (kind === "long" ? k !== "long" : k === "long") return false;
      return availableInSection(p, sec);
    });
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
    if (!state.fromEngine) return;
    try { await call("saveSettings", state.settings); }
    catch (e) { toast(e.message || "ذخیره نشد", true); }
  }

  function openShapeManager(onDone) {
    const back = document.createElement("div");
    back.className = "modal-backdrop";

    const renderList = () => {
      const sec = activeSection();
      const list = shapePresets().filter((p) => availableInSection(p, sec));
      const rows = list.length
        ? list.map((p) => `<div class="shape-row">
            <span class="shape-code">${esc(p.Code)}</span>
            <span class="shape-name">${esc(p.Title)}<small class="shape-sections">${esc((p.Sections || []).length ? (p.Sections || []).map(sectionName).join(" ، ") : "همهٔ بخش‌ها")}</small></span>
            <button class="btn small" type="button" data-make="${esc(p.Id)}">ساخت برچسب</button>
            <button class="icon-btn danger" type="button" data-del="${esc(p.Id)}" title="حذف">${icon("trash")}</button>
          </div>`).join("")
        : `<div class="empty">در این بخش خمی نیست. از فرم پایین بساز یا از «خم‌ها و فراخوانی از سایر اجزا» اضافه کن.</div>`;

      back.querySelector("#shapeList").innerHTML = rows;

      back.querySelectorAll("[data-del]").forEach((b) => {
        b.addEventListener("click", async () => {
          const id = b.dataset.del;
          const p = shapePresets().find((x) => x.Id === id);
          if (!p) return;

          const secs = Array.isArray(p.Sections) ? p.Sections : [];
          if (!secs.length) {
            // خم عمومی قدیمی: کامل پاک می‌شود
            state.settings.ShapePresets = shapePresets().filter((x) => x.Id !== id);
          } else {
            const left = secs.filter((x) => x !== sec);
            if (!left.length) state.settings.ShapePresets = shapePresets().filter((x) => x.Id !== id);
            else p.Sections = left;
          }

          await persistSettings();
          renderList();
          render({ silent: true });
          toast("از «" + sectionName(sec) + "» حذف شد");
        });
      });

      back.querySelectorAll("[data-make]").forEach((b) => {
        b.addEventListener("click", () => {
          const p = shapePresets().find((x) => x.Id === b.dataset.make);
          if (!p) return;
          back.remove();
          if (onDone) onDone();
          runAction("stirrups", "برچسب عرضی", p.Code);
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

    let newKind = "cross";
    back.querySelectorAll("[data-kind]").forEach((b) => {
      b.addEventListener("click", () => {
        newKind = b.dataset.kind;
        back.querySelectorAll("[data-kind]").forEach((x) => x.classList.toggle("active", x === b));
      });
    });

    back.querySelector("#shapeAdd").addEventListener("click", async () => {
      const title = back.querySelector("#shapeTitle").value.trim();
      const code = back.querySelector("#shapeCode").value.trim();
      if (!title || !code) { toast("نام و کد شکل را پر کن.", true); return; }

      const list = shapePresets();
      if (list.some((x) => (x.Code || "").toLowerCase() === code.toLowerCase())) {
        toast("این کد قبلاً استفاده شده است.", true);
        return;
      }

      list.push({ Id: "s" + Date.now(), Title: title, Code: code, Kind: newKind, Sections: [activeSection()] });
      await persistSettings();
      back.querySelector("#shapeTitle").value = "";
      back.querySelector("#shapeCode").value = "";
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
  function openMainBarMenu() {
    const sh = state.settings.Shapes || {};
    const options = [
      { id: "labels", title: "میلگرد طولی", sub: "خواندن متن‌های نقشه و ساخت برچسب", code: "دو سر خم", icon: "bar" },
      { id: "labelsone", title: "میلگرد یک سر خم", sub: "همان مسیر با کد شکل یک سر خم", code: sh.OneEnd || "TL", icon: "hook" },
      { id: "oneend", title: "تبدیل دو سر ساده به یک سر خم", sub: "روی برچسب‌های انتخاب‌شده", code: sh.OneEnd || "TL", icon: "hook" },
      { id: "twoend", title: "تبدیل دو سر ساده به دو سر خم", sub: "روی برچسب‌های انتخاب‌شده", code: sh.TwoEnd || "TU", icon: "hook" }
    ].concat(shapesFor("long").map((p) => ({
      id: "shape:" + p.Code, title: p.Title, sub: "خم دلخواه میلگرد اصلی", code: p.Code || "", icon: "hook", shape: true
    })));

    const back = document.createElement("div");
    back.className = "modal-backdrop";
    back.innerHTML = `<div class="modal">
      <div class="modal-head">
        <h3>میلگرد اصلی</h3>
        <p>ساخت برچسب طولی یا تبدیل کد شکل برچسب‌های موجود.</p>
      </div>
      <div class="modal-body">
        <div class="choice-list">
          ${options.map((o) => `<button class="choice" type="button" data-choice="${esc(o.id)}">
            <span class="choice-ico">${stirrupIcon(o.icon)}</span>
            <span class="choice-main"><b>${esc(o.title)}</b><small>${esc(o.sub)}</small></span>
            <span class="code-badge">${esc(o.code || "—")}</span>
          </button>`).join("")}
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn ghost" type="button" data-no>بستن</button>
      </div>
    </div>`;

    const close = () => back.remove();
    back.addEventListener("click", (e) => { if (e.target === back) close(); });
    back.querySelector("[data-no]").addEventListener("click", close);

    back.querySelectorAll("[data-choice]").forEach((b) => {
      b.addEventListener("click", () => {
        const opt = options.find((o) => o.id === b.dataset.choice);
        if (!opt) return;
        close();
        if (opt.shape) runAction("labels", opt.title, opt.code);
        else if (opt.id === "labels") runAction("labels", "میلگرد طولی");
        else if (opt.id === "labelsone") runAction("labelsone", "میلگرد یک سر خم");
        else if (opt.id === "oneend") runAction("oneend", "یک سر خم");
        else if (opt.id === "twoend") runAction("twoend", "دو سر خم");
      });
    });

    document.body.appendChild(back);
  }

  /* ---------------- action menus ---------------- */  /* ---------------- action menus ---------------- */
  function stirrupIcon(kind) {
    if (kind === "stirrup") {
      return `<svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="7" y="4" width="18" height="15" rx="5"/><path d="M7 4l4-2"/></svg>`;
    }
    return `<svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M7 17h18"/><path d="M7 17l-3-4"/><path d="M25 17l3-4"/></svg>`;
  }

  function openStirrupModal() {
    const sh = state.settings.Shapes || {};
    const options = [
      { id: "stirrup", title: "خاموت / دورگیر", sub: "قفل بسته با قلاب ۱۳۵ درجه", code: sh.Stirrup || "", icon: "stirrup" },
      { id: "crosstie90", title: "سنجاقی — یک سر ۹۰، یک سر ۱۳۵", sub: "میلگرد عرضی تک‌شاخه", code: sh.Crosstie90 || "", icon: "crosstie" },
      { id: "crosstie", title: "سنجاقی — دو سر ۱۳۵", sub: "میلگرد عرضی تک‌شاخه", code: sh.Crosstie || "", icon: "crosstie" }
    ].concat(shapesFor("cross").map((p) => ({
      id: p.Id, title: p.Title, sub: "شکل دلخواه شما", code: p.Code || "", icon: "crosstie", custom: true
    })));
    let selected = options[0].id;

    const back = document.createElement("div");
    back.className = "modal-backdrop";
    back.innerHTML = `<div class="modal">
      <div class="modal-head">
        <h3>میلگرد عرضی</h3>
        <p>خاموت، سنجاقی و خم‌های عرضی؛ کد شکلی که در اتریبیوت نوشته می‌شود را انتخاب کن.</p>
      </div>
      <div class="modal-body">
        <div class="choice-list">
          ${options.map((o) => `<button class="choice ${o.id === selected ? "active" : ""}" type="button" data-choice="${o.id}">
            <span class="choice-ico">${stirrupIcon(o.icon)}</span>
            <span class="choice-main"><b>${esc(o.title)}</b><small>${esc(o.sub)}</small></span>
            <span class="code-badge">${esc(o.code || "—")}</span>
            ${o.custom ? `<span class="choice-del" data-del="${esc(o.id)}" title="حذف این شکل">${icon("trash")}</span>` : ""}
          </button>`).join("")}
          <button class="choice add" type="button" data-choice="__new">
            <span class="choice-ico">${icon("plus")}</span>
            <span class="choice-main"><b>تعریف شکل جدید</b><small>یک نوع خم دلخواه با کد خودت بساز</small></span>
            <span class="code-badge">+</span>
          </button>
        </div>
        <p class="modal-hint">این کد در اتریبیوت «شکل» نوشته می‌شود؛ بعداً از تنظیمات ← خم قابل تغییر است.</p>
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

    back.querySelectorAll("[data-del]").forEach((d) => {
      d.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        const id = d.dataset.del;
        state.settings.ShapePresets = shapePresets().filter((x) => x.Id !== id);
        await persistSettings();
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
        selected = b.dataset.choice;
        back.querySelectorAll("[data-choice]").forEach((x) => x.classList.toggle("active", x === b));
      });
    });

    q("[data-ok]").addEventListener("click", () => {
      const opt = options.find((o) => o.id === selected);
      close();
      runAction("stirrups", "برچسب عرضی", opt ? opt.code : "");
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
    state.settingsTab = tab || "long";
    window.scrollTo(0, 0);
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
    if (state.busy) return;
    setBusy(true, label || "در حال اجرا…", "در اتوکد انتخاب کن؛ برای انصراف دکمهٔ «لغو» را بزن", true);
    try {
      const r = await call("action", arg === undefined ? action : { action, arg });
      if (["labels", "create", "labelsone", "stirrups"].includes(action) && !(r?.created > 0))
        throw new Error(r?.message || "برچسبی ثبت نشد.");
      const msg = (r && r.message) || "انجام شد";
      addLog(label || action, msg);
      toast(msg);
      await refreshState();
      if (state.view === "dashboard") render();
    } catch (e) {
      addLog(label || action, e.message, true);
      toast(e.message || "خطا", true);
      if (state.view === "dashboard") render();
    } finally {
      setBusy(false);
    }
  }



  /* ---------------- init ---------------- */
  async function init() {
    initTitlebar();

    $("#btnSettings").addEventListener("click", () => openSettings("long"));
    const hash = (location.hash || "").replace("#", "");
    if (hash.indexOf("settings") === 0) {
      state.view = "settings";
      state.settingsTab = hash.split("/")[1] || "long";
    }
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
