/* ============ مشخصات پروژه (قابل ویرایش) ============ */
const META_FIELDS = [
  ["کارفرما", "کارفرما"],
  ["پروژه", "پروژه"],
  ["مشاور طراح", "مشاور طراح"],
  ["دستگاه نظارت", "دستگاه نظارت"],
  ["پیمانکار", "پیمانکار"],
  ["شماره قرارداد", "شماره قرارداد"],
  ["تاریخ قرارداد", "تاریخ قرارداد"],
  ["موقعیت", "موقعیت"],
  ["نقشه/دستورکار", "نقشه / دستورکار"]
];

function buildMetaPanel() {
  const grid = $("pinfoGrid");
  grid.innerHTML = META_FIELDS.map(([k, label]) =>
    '<label class="field"><span>' + label + '</span>' +
    '<input type="text" data-k="' + esc(k) + '" placeholder="—" ' +
    'value="' + esc(state.meta[k] || "") + '"></label>').join("");
  grid.querySelectorAll("input").forEach(inp => {
    inp.addEventListener("input", () => {
      state.meta[inp.dataset.k] = inp.value;
      save();
    });
  });
}

/* ---------- indexeddb (نگه‌داری قالب) ---------- */
function idbOpen() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("chk-store", 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("kv")) r.result.createObjectStore("kv"); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbSet(k, v) {
  const db = await idbOpen();
  return new Promise((res, rej) => {
    const tx = db.transaction("kv", "readwrite");
    tx.objectStore("kv").put(v, k);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
async function idbGet(k) {
  const db = await idbOpen();
  return new Promise((res, rej) => {
    const tx = db.transaction("kv", "readonly");
    const rq = tx.objectStore("kv").get(k);
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
async function idbDel(k) {
  const db = await idbOpen();
  return new Promise((res, rej) => {
    const tx = db.transaction("kv", "readwrite");
    tx.objectStore("kv").delete(k);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

/* ---------- نوار قالب ---------- */
function renderTplBar() {
  const bar = $("tplbar");
  if (!state.tpl || !state.tpl.buf) { bar.hidden = true; return; }
  bar.hidden = false;
  $("tplName").textContent = state.tpl.name;
  const info = state.tpl.info || {};
  const bits = [];
  if (info.kind === "checklist") {
    bits.push("سطر هدر: " + fa(info.headerRow));
    if (info.itemCol) bits.push("ستون موارد: " + info.itemCol);
    if (info.indexCol) bits.push("ستون ردیف: " + info.indexCol);
    bits.push("ساختار: چک‌لیست");
  } else {
    bits.push("ساختار: فرم / پرمیت (فقط مشخصات پر می‌شود)");
  }
  if (info.metaLabels) bits.push("فیلد شناسایی‌شده: " + fa(info.metaLabels));
  $("tplInfo").textContent = bits.join("  ·  ");
}

async function loadTemplateFile(file) {
  if (!file) return;
  try {
    const buf = await file.arrayBuffer();
    let info = { kind: "checklist" };
    try {
      const r = await TPL.generate(buf, { mode: "checklist", items: [], meta: {}, dryRun: true });
      info = Object.assign({ kind: "checklist" }, r.info);
    } catch (e) {
      const r2 = await TPL.generate(buf, { mode: "permit", meta: {}, dryRun: true });
      info = Object.assign({ kind: "permit" }, r2.info);
    }
    state.tpl = { name: file.name, buf, info };
    try { await idbSet("tpl", state.tpl); } catch (e) {}
    renderTplBar();
    toast("قالب بارگذاری شد: " + file.name);
  } catch (err) {
    state.tpl = null;
    renderTplBar();
    toast("فایل خوانده نشد: " + (err.message || err));
  }
}

async function clearTemplate() {
  state.tpl = null;
  renderTplBar();
  try { await idbDel("tpl"); } catch (e) {}
  toast("قالب حذف شد؛ از قالب پیش‌فرض استفاده می‌شود");
}
