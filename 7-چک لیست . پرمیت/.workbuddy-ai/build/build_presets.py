# -*- coding: utf-8 -*-
"""Generate 10 ready-made checklist / permit templates + gallery thumbnails."""
import os, json
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.properties import PageSetupProperties

BASE = r"C:\Users\Banasazan 22\Desktop\چک لیست"
OUT = os.path.join(BASE, "قالب های آماده")
os.makedirs(OUT, exist_ok=True)

def C(h): return "FF" + h.lstrip("#").upper()

def thin(color, style="thin"):
    return Side(style=style, color=C(color))

def box(color):
    s = thin(color)
    return Border(left=s, right=s, top=s, bottom=s)

def al(h="right", v="center", wrap=True):
    return Alignment(horizontal=h, vertical=v, wrap_text=wrap, readingOrder=2)

DEFAULTS = dict(
    band="#1F3864", band_text="#FFFFFF", head_bg="#2E5395", head_text="#FFFFFF",
    label_bg="#EDF1F7", border="#B4C0D3", accent="#B98A2E", text="#1A1A1A",
    font="Tahoma", base=10, title_size=14, orientation="landscape",
)

def build_checklist(cfg):
    cfg = {**DEFAULTS, **cfg}
    wb = Workbook(); ws = wb.active
    ws.title = cfg["sheet"][:31]
    ws.sheet_view.rightToLeft = True
    ws.sheet_view.showGridLines = False

    cols = cfg["cols"]
    n = len(cols)
    last = get_column_letter(n)
    for i, (_, w) in enumerate(cols, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w

    F_TITLE = Font(name=cfg["font"], size=cfg["title_size"], bold=True, color=C(cfg["band_text"]))
    F_SUB = Font(name=cfg["font"], size=9, color=C(cfg["text"]))
    F_LABEL = Font(name=cfg["font"], size=9, bold=True, color=C(cfg["band"]))
    F_BODY = Font(name=cfg["font"], size=cfg["base"], color=C(cfg["text"]))
    F_HEAD = Font(name=cfg["font"], size=cfg["base"] - 0.5, bold=True, color=C(cfg["head_text"]))
    F_NUM = Font(name=cfg["font"], size=9, color=C("#6B7A90"))

    FILL_BAND = PatternFill("solid", fgColor=C(cfg["band"]))
    FILL_HEAD = PatternFill("solid", fgColor=C(cfg["head_bg"]))
    FILL_LABEL = PatternFill("solid", fgColor=C(cfg["label_bg"]))
    FILL_ALT = PatternFill("solid", fgColor=C(cfg.get("alt", "#F7F9FC")))
    BOX = box(cfg["border"])

    r = 1
    # title band
    ws.merge_cells(f"A1:{last}1")
    c = ws["A1"]; c.value = cfg["title"]
    c.font = F_TITLE; c.fill = FILL_BAND; c.alignment = al("center")
    ws.row_dimensions[1].height = cfg.get("band_h", 38)
    r = 2

    if cfg.get("accent_line", True):
        ws.merge_cells(f"A2:{last}2")
        c = ws["A2"]; c.value = None
        c.fill = PatternFill("solid", fgColor=C(cfg["accent"]))
        ws.row_dimensions[2].height = 4
        r = 3

    if cfg.get("subtitle"):
        ws.merge_cells(f"A{r}:{last}{r}")
        c = ws.cell(r, 1, cfg["subtitle"])
        c.font = F_SUB; c.alignment = al("right")
        ws.row_dimensions[r].height = 18
        r += 1

    # meta grid: one field per row -> [label][value ..............]
    for (label, key) in cfg["meta"]:
        lc = ws.cell(r, 1, label + ":")
        lc.font = F_LABEL; lc.fill = FILL_LABEL; lc.alignment = al("right"); lc.border = BOX
        ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=n)
        vc = ws.cell(r, 2, "")
        vc.font = F_BODY; vc.alignment = al("right")
        for cc in range(1, n + 1):
            ws.cell(r, cc).border = BOX
        ws.row_dimensions[r].height = 19
        r += 1

    r += 1  # spacer

    # table header
    head_row = r
    for i, (h, _) in enumerate(cols, start=1):
        c = ws.cell(r, i, h)
        c.font = F_HEAD; c.fill = FILL_HEAD; c.alignment = al("center"); c.border = BOX
    ws.row_dimensions[r].height = 32
    r += 1

    # sample rows
    for k in range(cfg.get("sample_rows", 9)):
        for i in range(1, n + 1):
            c = ws.cell(r, i)
            c.border = BOX
            c.alignment = al("center" if i != 2 else "right")
            c.font = F_NUM if i == 1 else F_BODY
            if k % 2 == 1 and cfg.get("zebra", False):
                c.fill = FILL_ALT
        ws.cell(r, 1, k + 1)
        ws.row_dimensions[r].height = cfg.get("row_h", 22)
        r += 1

    r += 1
    # signature block
    sig = cfg.get("signature", [])
    if sig:
        ws.row_dimensions[r].height = cfg.get("sig_space", 42)
        for cc in range(1, n + 1):
            ws.cell(r, cc).border = BOX
        r += 1
        col = 1
        for (label, span_cols) in sig:
            if span_cols > 1:
                ws.merge_cells(start_row=r, start_column=col, end_row=r, end_column=min(n, col + span_cols - 1))
            c = ws.cell(r, col, label)
            c.font = F_LABEL; c.fill = FILL_LABEL; c.alignment = al("center")
            for cc in range(col, min(n, col + span_cols - 1) + 1):
                ws.cell(r, cc).border = BOX
            col += span_cols
        ws.row_dimensions[r].height = 22

    ws.page_setup.orientation = cfg["orientation"]
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.page_margins.left = ws.page_margins.right = 0.3
    ws.page_margins.top = ws.page_margins.bottom = 0.4
    ws.print_title_rows = f"{head_row}:{head_row}"
    wb.properties.title = cfg["title"]
    return wb


def build_permit(cfg):
    cfg = {**DEFAULTS, **cfg}
    wb = Workbook(); ws = wb.active
    ws.title = cfg["sheet"][:31]
    ws.sheet_view.rightToLeft = True
    ws.sheet_view.showGridLines = False
    widths = [18, 42, 26, 15, 15]
    n = len(widths)
    last = get_column_letter(n)
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w

    F_TITLE = Font(name="Tahoma", size=14, bold=True, color=C("#FFFFFF"))
    F_LABEL = Font(name="Tahoma", size=9, bold=True, color=C(cfg["band"]))
    F_BODY = Font(name="Tahoma", size=9, color=C("#1A1A1A"))
    F_HEAD = Font(name="Tahoma", size=9, bold=True, color=C("#FFFFFF"))
    F_SEC = Font(name="Tahoma", size=10, bold=True, color=C(cfg["band"]))
    BOX = box(cfg["border"])

    ws.merge_cells(f"A1:{last}1")
    c = ws["A1"]; c.value = cfg["title"]
    c.font = F_TITLE; c.fill = PatternFill("solid", fgColor=C(cfg["band"])); c.alignment = al("center")
    ws.row_dimensions[1].height = 40
    ws.merge_cells(f"A2:{last}2")
    c = ws["A2"]; c.value = "گروه : نظارت     |     کد سند : ______     |     فرم مجوز عملیات"
    c.font = F_BODY; c.alignment = al("right")
    ws.row_dimensions[2].height = 18

    r = 3
    for a, b in cfg["fields"]:
        lc = ws.cell(r, 1, a); lc.font = F_LABEL; lc.fill = PatternFill("solid", fgColor=C(cfg["label_bg"])); lc.alignment = al("right")
        ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=n)
        vc = ws.cell(r, 2, b); vc.font = F_BODY; vc.alignment = al("right")
        for cc in range(1, n + 1):
            ws.cell(r, cc).border = BOX
        ws.row_dimensions[r].height = 20
        r += 1

    ws.merge_cells(start_row=r + 1, start_column=1, end_row=r + 1, end_column=n)
    c = ws.cell(r + 1, 1, "با توجه به تکمیل عملیات جدول شماره ۱، خواهشمند است جهت شروع عملیات جدول شماره ۲ دستور لازم صادر فرمایید.")
    c.font = F_BODY; c.alignment = al("right", "top")
    for cc in range(1, n + 1):
        ws.cell(r + 1, cc).border = BOX
    ws.row_dimensions[r + 1].height = 34
    r += 3

    heads = ["ردیف", "شرح عملیات", "محدوده / آکس‌بندی", "تاریخ", "امضا"]
    for title in ("جدول شماره ۱ — عملیات انجام‌شده", "جدول شماره ۲ — عملیات درخواستی"):
        ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=n)
        c = ws.cell(r, 1, title); c.font = F_SEC
        c.fill = PatternFill("solid", fgColor=C(cfg["label_bg"])); c.alignment = al("right")
        for cc in range(1, n + 1):
            ws.cell(r, cc).border = BOX
        ws.row_dimensions[r].height = 22
        r += 1
        for i, h in enumerate(heads, start=1):
            c = ws.cell(r, i, h); c.font = F_HEAD
            c.fill = PatternFill("solid", fgColor=C(cfg["head_bg"])); c.alignment = al("center"); c.border = BOX
        ws.row_dimensions[r].height = 26
        r += 1
        for k in range(1, 7):
            for i in range(1, n + 1):
                c = ws.cell(r, i); c.border = BOX; c.alignment = al("center")
            ws.cell(r, 1, k)
            ws.row_dimensions[r].height = 20
            r += 1

    ws.row_dimensions[r].height = 8
    r += 1
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=2)
    ws.merge_cells(start_row=r, start_column=3, end_row=r, end_column=3)
    ws.merge_cells(start_row=r, start_column=4, end_row=r, end_column=5)
    for cc in range(1, n + 1):
        ws.cell(r, cc).border = BOX
    ws.row_dimensions[r].height = 40
    r += 1
    labels = [("رئیس کارگاه", 2), ("مسئول HSE پیمانکار", 1), ("سرپرست نظارت", 2)]
    col = 1
    for label, span in labels:
        if span > 1:
            ws.merge_cells(start_row=r, start_column=col, end_row=r, end_column=col + span - 1)
        c = ws.cell(r, col, label); c.font = F_LABEL
        c.fill = PatternFill("solid", fgColor=C(cfg["label_bg"])); c.alignment = al("center")
        for cc in range(col, col + span):
            ws.cell(r, cc).border = BOX
        col += span
    ws.row_dimensions[r].height = 22

    ws.page_setup.orientation = "landscape"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.page_margins.left = ws.page_margins.right = 0.3
    wb.properties.title = cfg["title"]
    return wb


META4 = [("کارفرما", "کارفرما"), ("پروژه", "پروژه"), ("پیمانکار", "پیمانکار"), ("شماره قرارداد", "شماره قرارداد")]
META6 = [("کارفرما", "کارفرما"), ("پروژه", "پروژه"), ("مشاور طراح", "مشاور طراح"),
         ("دستگاه نظارت", "دستگاه نظارت"), ("پیمانکار", "پیمانکار"), ("شماره قرارداد", "شماره قرارداد")]
META8 = META6 + [("تاریخ قرارداد", "تاریخ قرارداد"), ("موقعیت", "موقعیت")]

SPECS = []

SPECS.append(dict(
    file="01 - کلاسیک نظارتی", sheet="کلاسیک", title="چک لیست نظارت کارگاهی",
    subtitle="گروه : نظارت        کد سند : ______        تاریخ : ______",
    band="#1F3864", head_bg="#2E5395", accent="#B98A2E",
    meta=META8, meta_per_row=2,
    cols=[("ردیف", 16), ("موارد کنترل", 52), ("تایید پیمانکار", 13), ("نقص نظارت", 12),
          ("رفع نقص پیمانکار", 14), ("تایید نظارت", 12), ("ملاحظات و شرح عدم انطباق", 24)],
    signature=[("رئیس کارگاه", 2), ("مسئول HSE پیمانکار", 2), ("نظارت مقیم", 2), ("سرپرست نظارت", 1)],
))

SPECS.append(dict(
    file="02 - مینیمال روشن", sheet="مینیمال", title="چک لیست کنترل کیفیت",
    subtitle="بخش : ____________          شماره برگ : ______",
    band="#334155", band_text="#FFFFFF", head_bg="#E2E8F0", head_text="#1E293B",
    label_bg="#F1F5F9", border="#CBD5E1", accent="#94A3B8", base=10,
    meta=META6, meta_per_row=3, orientation="portrait",
    cols=[("ردیف", 16), ("موارد کنترل", 40), ("وضعیت", 9), ("مسئول", 14), ("ملاحظات", 18)],
    signature=[("بازدیدکننده", 2), ("مدیر پروژه", 3)],
))

SPECS.append(dict(
    file="03 - سبز سازمانی", sheet="سبز", title="چک لیست ارزیابی و امتیازدهی",
    subtitle="دورهٔ ارزیابی : ____________        تاریخ : ______",
    band="#1E6F5C", head_bg="#2A8A73", label_bg="#E6F2EE", border="#A8CFC3",
    accent="#D9A441", base=10,
    meta=META6, meta_per_row=2,
    cols=[("ردیف", 16), ("موارد کنترل", 42), ("وزن", 8), ("امتیاز", 9), ("وضعیت", 9), ("ملاحظات", 20)],
    signature=[("ارزیاب", 3), ("تاییدکننده", 3)], zebra=True,
))

SPECS.append(dict(
    file="04 - زرشکی اداری", sheet="زرشکی", title="چک لیست بازرسی اداری",
    subtitle="گروه : نظارت        کد سند : ______",
    band="#7B1E2B", head_bg="#9B2C3C", label_bg="#F7E9EB", border="#D9B3B9",
    accent="#C9A227", base=10,
    meta=META6, meta_per_row=2,
    cols=[("ردیف", 16), ("موارد کنترل", 46), ("تایید", 11), ("وضعیت", 10), ("ملاحظات", 24)],
    signature=[("رئیس کارگاه", 2), ("ناظر", 2), ("سرپرست نظارت", 1)],
))

SPECS.append(dict(
    file="05 - کارتی مدرن", sheet="کارتی", title="چک لیست پیگیری اقدامات",
    subtitle="پروژه : ____________        برگ : ______",
    band="#0F172A", head_bg="#1E293B", label_bg="#EEF2F7", border="#94A3B8",
    accent="#38BDF8", base=10,
    meta=META6, meta_per_row=2,
    cols=[("ردیف", 16), ("موارد کنترل", 40), ("مسئول", 14), ("مهلت", 11), ("وضعیت", 9), ("ملاحظات", 20)],
    signature=[("مسئول پیگیری", 2), ("مدیر پروژه", 2), ("تایید نهایی", 2)],
))

SPECS.append(dict(
    file="06 - پرمیت عملیات", sheet="پرمیت", title="مجوز عملیات  (Permit / Order)",
    kind="permit",
    fields=[("کارفرما :", ""), ("پروژه :", ""), ("پیمانکار :", ""),
            ("شماره قرارداد :", ""), ("تاریخ :", ""), ("شماره مجوز :", "")],
))

SPECS.append(dict(
    file="07 - فشرده عمودی", sheet="فشرده", title="چک لیست فشرده بازدید",
    subtitle="بازدید : ____________        تاریخ : ______",
    band="#374151", head_bg="#4B5563", label_bg="#F3F4F6", border="#D1D5DB",
    accent="#9CA3AF", base=9, orientation="portrait", row_h=18, band_h=32, title_size=13,
    meta=META4, meta_per_row=2,
    cols=[("ردیف", 16), ("موارد کنترل", 46), ("وضعیت", 8), ("ملاحظات", 16)],
    signature=[("بازدیدکننده", 2), ("تایید", 2)],
))

SPECS.append(dict(
    file="08 - وزنی و امتیازی", sheet="وزنی", title="چک لیست کنترل وزنی (Weighted)",
    subtitle="حداکثر امتیاز : ۱۰۰        تاریخ : ______",
    band="#0E7490", head_bg="#0891B2", label_bg="#E0F2F7", border="#A5D8E5",
    accent="#F59E0B", base=10,
    meta=META8, meta_per_row=2,
    cols=[("ردیف", 16), ("موارد کنترل", 42), ("وزن", 8), ("حداکثر", 9), ("کسب‌شده", 9), ("وضعیت", 9), ("ملاحظات", 18)],
    signature=[("ارزیاب", 2), ("بازبینی", 2), ("تایید", 2)],
))

SPECS.append(dict(
    file="09 - پیگیری اقدام", sheet="اقدام", title="چک لیست عدم انطباق و اقدام اصلاحی",
    subtitle="شمارهٔ گزارش : ______        تاریخ : ______",
    band="#7C2D12", head_bg="#9A3412", label_bg="#FDF0E8", border="#E7B99E",
    accent="#F97316", base=9,
    meta=META6, meta_per_row=2,
    cols=[("ردیف", 14), ("شرح عدم انطباق", 34), ("اقدام اصلاحی", 34), ("مسئول", 13), ("مهلت", 10), ("وضعیت", 9)],
    signature=[("بازرس", 2), ("مسئول اجرا", 2), ("تایید", 2)],
))

SPECS.append(dict(
    file="10 - تیره لوکس", sheet="لوکس", title="چک لیست کنترل نهایی (Handover)",
    subtitle="تحویل موقت        تاریخ : ______",
    band="#111827", band_text="#F9FAFB", head_bg="#B98A2E", head_text="#111827",
    label_bg="#F5F0E1", border="#C9B37E", accent="#B98A2E", base=10,
    meta=META8, meta_per_row=2,
    cols=[("ردیف", 16), ("موارد کنترل", 46), ("تایید نظارت", 12), ("وضعیت", 10), ("ملاحظات", 22)],
    signature=[("پیمانکار", 2), ("نظارت", 2), ("کارفرما", 2)],
))

manifest = []
for spec in SPECS:
    wb = build_permit(spec) if spec.get("kind") == "permit" else build_checklist(spec)
    path = os.path.join(OUT, spec["file"] + ".xlsx")
    wb.save(path)
    manifest.append({"file": spec["file"], "title": spec["title"],
                     "kind": spec.get("kind", "checklist"),
                     "cols": len(spec.get("cols", [])),
                     "theme": spec.get("band", "#1F3864")})
    print("saved", spec["file"], round(os.path.getsize(path) / 1024, 1), "KB")

json.dump(manifest, open(os.path.join(BASE, ".workbuddy-ai", "build", "presets_raw.json"), "w", encoding="utf-8"),
          ensure_ascii=False, indent=1)
print("total", len(manifest))
