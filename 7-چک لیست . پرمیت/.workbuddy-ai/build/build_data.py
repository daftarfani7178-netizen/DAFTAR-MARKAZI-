# -*- coding: utf-8 -*-
"""Build normalized section data from the raw sheet dumps."""
import json, glob, re, os

RAW = r"C:\Users\Banasazan 22\Desktop\چک لیست\_build\raw"
OUT = r"C:\Users\Banasazan 22\Desktop\چک لیست\_build\data.json"

# section order -> (name, [sheet indexes])
SECTIONS = [
    ("مجوز (order)", [2, 3], "permit"),
    ("تجهیز کارگاه", [4, 5, 6], "checklist"),
    ("آماده‌سازی قبل از پی‌کنی", [7], "checklist"),
    ("پی‌کنی", [8], "checklist"),
    ("بتن مگر", [9], "checklist"),
    ("قالب‌بندی", [10], "checklist"),
    ("آرماتوربندی", [11, 14, 15, 16], "checklist"),
    ("بتن‌ریزی", [17], "checklist"),
    ("کرسی چینی", [18], "checklist"),
    ("عایق‌کاری روی کرسی", [19], "checklist"),
    ("بلوکاژ", [20], "checklist"),
    ("اسکلت فلزی", [21, 22, 23], "checklist"),
    ("ساخت و نصب اسکلت (ستون)", [24], "checklist"),
    ("ساخت و نصب اسکلت (تیر)", [25], "checklist"),
    ("سقف عرشه فولادی", [26], "checklist"),
    ("تیرریزی پله", [27], "checklist"),
    ("سقف تیرچه و بلوک", [28, 29, 30], "checklist"),
    ("اجرای دیوار", [31], "checklist"),
    ("نعل درگاهی در و پنجره", [32], "checklist"),
    ("کرم‌بندی و شیب‌بندی بام", [33], "checklist"),
    ("عایق رطوبتی بام، سرویس و آبدارخانه‌ها", [34], "checklist"),
    ("قرنیز روی دیوارها", [35], "checklist"),
    ("اندود گچ و خاک", [36, 37], "checklist"),
    ("چهارچوب درب و پنجره", [38], "checklist"),
    ("سنگ‌کاری روی دیوار", [39], "checklist"),
    ("موزاییک و سنگ فرش", [40], "checklist"),
    ("کاشی کاری", [41], "checklist"),
    ("سفیدکاری", [42], "checklist"),
    ("شیشه، قفل، لوله و یراق آلات", [43], "checklist"),
    ("آماده شدن جهت تحویل موقت", [44], "checklist"),
    ("آرماتوربندی و قالب‌بندی ستون", [12], "checklist"),
    ("کنترل نقشه‌برداری", [13], "checklist"),
]

def load(i):
    for f in glob.glob(os.path.join(RAW, "*.json")):
        d = json.load(open(f, encoding="utf-8"))
        if d["index"] == i:
            return d
    raise FileNotFoundError(i)

BAD = {"TRUE", "FALSE"}

def pick_item_col(g, hr, idx_col):
    best, best_score = None, -1
    for c in range(idx_col + 1, min(idx_col + 4, len(g[hr]))):
        score = sum(len(v) for row in g[hr + 1:] for v in [row[c]] if v and v not in BAD)
        if score > best_score:
            best, best_score = c, score
    return best

LABELS = {"کارفرما", "پروژه", "مشاور طراح", "دستگاه نظارت", "دستگاه نظارت کارفرما", "پیمانکار",
          "شماره قرارداد", "تاریخ قرارداد", "موقعیت", "نقشه/دستورکار", "تاریخ تایید نهایی",
          "شماره پرمیت", "شماره صفحه", "کد سند", "کد", "گروه"}

def is_label(v):
    return v.endswith(":") or v.strip(" :") in LABELS

def parse_meta(g, hr):
    meta = {}
    for r in range(0, hr):
        row = g[r]
        for c, cell in enumerate(row):
            if not cell:
                continue
            m2 = re.match(r"^(%s)\s*:\s*(.+)$" % "|".join(map(re.escape, LABELS)), cell)
            if m2:
                meta.setdefault(m2.group(1), m2.group(2).strip())
                continue
            if not cell.endswith(":"):
                continue
            k = cell.rstrip(":").strip()
            if not k or len(k) > 30:
                continue
            v = ""
            for cc in range(c + 1, min(c + 5, len(row))):
                cand = row[cc]
                if not cand:
                    continue
                if is_label(cand) or ":" in cand:
                    break
                if cand != "0":
                    v = cand
                break
            if v and k not in meta:
                meta[k] = v
    if "کد" in meta and "کد سند" not in meta:
        meta["کد سند"] = meta["کد"]
    return meta

def extract_items(d):
    g, nr = d["grid"], d["max_row"]
    hr = next((r for r in range(min(12, nr)) if "ردیف" in g[r]), None)
    if hr is None:
        return None
    idx_col = g[hr].index("ردیف")
    item_col = pick_item_col(g, hr, idx_col)
    group_cols = list(range(idx_col + 1, item_col))
    items, group, groups = [], "", []
    for r in range(hr + 1, nr):
        row = g[r]
        if any("رئیس کارگاه" in c for c in row):
            break
        no = row[idx_col]
        if not re.fullmatch(r"\d+", no or ""):
            continue
        gv = next((row[c] for c in group_cols if row[c]), "")
        if gv:
            group = gv
        txt = row[item_col].strip()
        if not txt:
            # some rows carry the item text in the (otherwise) group column
            fallback = gv
            if not fallback:
                continue
            txt, group = fallback, ""
        items.append({"no": int(no), "group": group, "text": txt, "row": r + 1})
    return {"header_row": hr + 1, "index_col": idx_col, "item_col": item_col,
            "group_cols": group_cols, "items": items}

DEFAULT_META = {
    "کارفرما": "شرکت بنا سازان سیاح",
    "پروژه": "پروژه سبلان",
    "مشاور طراح": "شرکت مشاوره معمار سازه اعلم",
    "دستگاه نظارت": "ایده پردازان هستی",
    "پیمانکار": "آقای سعید تاجیک",
    "شماره قرارداد": "171/404/2737/ی",
    "تاریخ قرارداد": "1404/12/04",
}

sections = []
for si, (name, pages, kind) in enumerate(SECTIONS, start=1):
    sec = {"id": si, "code": f"{si:02d}", "name": name, "kind": kind, "pages": [], "items": [], "meta": {}}
    for p in pages:
        d = load(p)
        info = extract_items(d)
        title = ""
        for r in range(0, 4):
            for v in d["grid"][r]:
                if "چک لیست" in v or "مجوز عملیات" in v:
                    title = v
                    break
            if title:
                break
        meta = parse_meta(d["grid"], info["header_row"] - 1)
        page = {"sheet": d["sheet"], "title": title or d["sheet"],
                "code": meta.get("کد سند") or meta.get("کد") or "",
                "items": info["items"] if info else []}
        sec["pages"].append(page)
        for k in ("کارفرما", "پروژه", "مشاور طراح", "دستگاه نظارت", "دستگاه نظارت کارفرما", "پیمانکار",
                  "شماره قرارداد", "تاریخ قرارداد", "موقعیت", "نقشه/دستورکار", "تاریخ تایید نهایی", "شماره پرمیت"):
            if k in meta and k not in sec["meta"] and meta[k] not in ("0", ""):
                sec["meta"][k] = meta[k]
    for k, v in DEFAULT_META.items():
        sec["meta"].setdefault(k, v)
    n = 0
    for page in sec["pages"]:
        for it in page["items"]:
            n += 1
            sec["items"].append({"no": n, "src_no": it["no"], "group": it["group"],
                                 "text": it["text"], "page": page["sheet"]})
    sections.append(sec)

for s in sections:
    print(f"{s['code']} {s['name'][:38]:<38} pages={len(s['pages'])} items={len(s['items']):<3} "
          f"groups={len({i['group'] for i in s['items'] if i['group']})} "
          f"first={(s['items'][0]['text'][:34] if s['items'] else '-')}")

print("TOTAL items:", sum(len(s["items"]) for s in sections))
json.dump({"sections": sections}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("meta sample:", sections[1]["meta"])
