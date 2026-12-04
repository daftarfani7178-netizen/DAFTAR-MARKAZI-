# -*- coding: utf-8 -*-
"""Generate one polished checklist workbook per section."""
import json, os, re, datetime
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.properties import PageSetupProperties

BASE = r"C:\Users\Banasazan 22\Desktop\چک لیست"
DATA = os.path.join(BASE, "_build", "data.json")
ROOT = os.path.join(BASE, "چک لیست ها")

def xl(css):
    return "FF" + css.lstrip("#").upper()

NAVY = xl("#1F3864")
BLUE = xl("#2E5395")
LABEL_BG = xl("#EDF1F7")
GROUP_BG = xl("#D9E2F3")
LINE = xl("#B4C0D3")
WHITE = xl("#FFFFFF")

thin = Side(style="thin", color=LINE)
BOX = Border(left=thin, right=thin, top=thin, bottom=thin)
BOTTOM = Border(bottom=thin)

F_TITLE = Font(name="Tahoma", size=14, bold=True, color=WHITE)
F_SUB = Font(name="Tahoma", size=9, color="FF44546A")
F_LABEL = Font(name="Tahoma", size=9, bold=True, color="FF1F3864")
F_HEAD = Font(name="Tahoma", size=10, bold=True, color=WHITE)
F_BODY = Font(name="Tahoma", size=10, color="FF1A1A1A")
F_GROUP = Font(name="Tahoma", size=10, bold=True, color="FF1F3864")
F_NUM = Font(name="Tahoma", size=9, color="FF44546A")

FILL_TITLE = PatternFill("solid", fgColor=NAVY)
FILL_HEAD = PatternFill("solid", fgColor=BLUE)
FILL_LABEL = PatternFill("solid", fgColor=LABEL_BG)
FILL_GROUP = PatternFill("solid", fgColor=GROUP_BG)

AL_C = Alignment(horizontal="center", vertical="center", wrap_text=True, readingOrder=2)
AL_R = Alignment(horizontal="right", vertical="center", wrap_text=True, readingOrder=2)
AL_RT = Alignment(horizontal="right", vertical="top", wrap_text=True, readingOrder=2)

COLS = [("A", 14), ("B", 52), ("C", 13), ("D", 12), ("E", 14), ("F", 12), ("G", 24)]
HEADERS = ["ردیف", "موارد کنترل", "تایید پیمانکار", "نقص نظارت",
           "رفع نقص پیمانکار", "تایید نظارت", "ملاحظات و شرح عدم انطباق"]

META_ROWS = [
    ("کارفرما", "کارفرما"),
    ("پروژه", "پروژه"),
    ("مشاور طراح", "مشاور طراح"),
    ("نظارت", "دستگاه نظارت"),
    ("پیمانکار", "پیمانکار"),
    ("شماره قرارداد", "شماره قرارداد"),
    ("تاریخ قرارداد", "تاریخ قرارداد"),
    ("موقعیت / نقشه", ["موقعیت", "نقشه/دستورکار"]),
]

def clean_name(s):
    return re.sub(r'[\[\]\*/\\\?:]', "", s).strip()[:31]

def build(sec):
    wb = Workbook()
    ws = wb.active
    ws.title = clean_name(sec["name"])
    ws.sheet_view.rightToLeft = True
    ws.sheet_view.showGridLines = False

    for col, w in COLS:
        ws.column_dimensions[col].width = w

    last = "G"
    title = f"چک لیست {sec['name']}" if sec["kind"] == "checklist" else "مجوز عملیات (Permit / Order)"
    ws.merge_cells(f"A1:{last}1")
    c = ws["A1"]
    c.value = title
    c.font = F_TITLE
    c.fill = FILL_TITLE
    c.alignment = AL_C
    ws.row_dimensions[1].height = 36

    ws.merge_cells(f"A2:{last}2")
    c = ws["A2"]
    n = len(sec["items"])
    c.value = (f"گروه : نظارت     |     کد سند : {sec['pages'][0]['code'] or '—'}     |     "
               f"تعداد موارد کنترل : {n if n else '—'}     |     ابنیه")
    c.font = F_SUB
    c.alignment = AL_R
    ws.row_dimensions[2].height = 18

    row = 3
    for label, keys in META_ROWS:
        keys = keys if isinstance(keys, list) else [keys]
        val = "     |     ".join(f"{sec['meta'].get(k, '')}".strip() for k in keys if sec["meta"].get(k))
        ws.cell(row=row, column=1, value=label + ":").font = F_LABEL
        ws.cell(row=row, column=1).fill = FILL_LABEL
        ws.cell(row=row, column=1).alignment = AL_R
        ws.cell(row=row, column=1).border = BOX
        ws.merge_cells(start_row=row, start_column=2, end_row=row, end_column=7)
        vc = ws.cell(row=row, column=2, value=val)
        vc.font = F_BODY
        vc.alignment = AL_R
        for cc in range(1, 8):
            ws.cell(row=row, column=cc).border = BOX
        ws.row_dimensions[row].height = 26
        row += 1

    row += 1  # spacer
    head_row = row
    for i, h in enumerate(HEADERS, start=1):
        c = ws.cell(row=head_row, column=i, value=h)
        c.font = F_HEAD
        c.fill = FILL_HEAD
        c.alignment = AL_C
        c.border = BOX
    ws.row_dimensions[head_row].height = 32

    r = head_row + 1
    cur_group = None
    for it in sec["items"]:
        if it["group"] and it["group"] != cur_group:
            cur_group = it["group"]
            ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=7)
            c = ws.cell(row=r, column=1, value=cur_group)
            c.font = F_GROUP
            c.fill = FILL_GROUP
            c.alignment = AL_R
            for cc in range(1, 8):
                ws.cell(row=r, column=cc).border = BOX
            ws.row_dimensions[r].height = 22
            r += 1
        elif not it["group"]:
            cur_group = None

        c = ws.cell(row=r, column=1, value=it["no"])
        c.font = F_NUM
        c.alignment = AL_C
        c.border = BOX

        c = ws.cell(row=r, column=2, value=it["text"])
        c.font = F_BODY
        c.alignment = AL_RT
        c.border = BOX

        for cc in range(3, 8):
            c = ws.cell(row=r, column=cc)
            c.border = BOX
            c.alignment = AL_C
            c.font = F_BODY

        longest = len(it["text"])
        ws.row_dimensions[r].height = 30 if longest > 95 else (24 if longest > 55 else 20)
        r += 1

    # signature block
    ws.row_dimensions[r].height = 8
    r += 1
    sig = [("A", "B", "رئیس کارگاه"), ("C", "D", "مسئول HSE پیمانکار"),
           ("E", "F", "نظارت مقیم کارفرما"), ("G", "G", "سرپرست نظارت")]
    for c1, c2, _ in sig:
        if c1 != c2:
            ws.merge_cells(f"{c1}{r}:{c2}{r}")
        for cc in range(1, 8):
            ws.cell(row=r, column=cc).border = BOX
    ws.row_dimensions[r].height = 46
    r += 1
    for c1, c2, label in sig:
        if c1 != c2:
            ws.merge_cells(f"{c1}{r}:{c2}{r}")
        cell = ws[f"{c1}{r}"]
        cell.value = label
        cell.font = F_LABEL
        cell.fill = FILL_LABEL
        cell.alignment = AL_C
        for cc in range(1, 8):
            ws.cell(row=r, column=cc).border = BOX
    ws.row_dimensions[r].height = 24

    ws.print_title_rows = f"{head_row}:{head_row}"
    ws.page_setup.orientation = "landscape"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.page_margins.left = ws.page_margins.right = 0.3
    ws.page_margins.top = ws.page_margins.bottom = 0.4
    ws.freeze_panes = ws.cell(row=head_row + 1, column=1)

    wb.properties.title = title
    wb.properties.creator = "چک لیست نظارت کارگاهی"
    return wb

data = json.load(open(DATA, encoding="utf-8"))
os.makedirs(ROOT, exist_ok=True)
manifest = []
for sec in data["sections"]:
    folder = os.path.join(ROOT, f"{sec['code']} - {sec['name']}")
    os.makedirs(folder, exist_ok=True)
    wb = build(sec)
    fn = f"چک لیست - {sec['name']}.xlsx"
    path = os.path.join(folder, fn)
    wb.save(path)
    manifest.append({"code": sec["code"], "name": sec["name"], "items": len(sec["items"]),
                     "file": os.path.relpath(path, BASE)})
    print(f"{sec['code']}  {len(sec['items']):>3} items -> {path}")

json.dump(manifest, open(os.path.join(BASE, "_build", "manifest.json"), "w", encoding="utf-8"),
          ensure_ascii=False, indent=1)
print("sections:", len(manifest), "total items:", sum(m["items"] for m in manifest))
