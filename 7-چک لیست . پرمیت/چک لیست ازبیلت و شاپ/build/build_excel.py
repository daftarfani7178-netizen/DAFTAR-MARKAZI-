# -*- coding: utf-8 -*-
"""ساخت فایل‌های اکسل چک‌لیست (نقشه شاپ و ازبیلت)"""
import math
import os
import sys

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
from openpyxl.worksheet.properties import PageSetupProperties

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(BASE)
sys.path.insert(0, BASE)

import seed_shop
import seed_asbuilt

# ---------------- پالت رنگ ----------------
C_DARK = "1B2A41"
C_ACCENT = "C9A227"
C_HEAD = "243B55"
C_BAND1 = "F2F5F9"
C_BAND2 = "FFFFFF"
C_SECTION = "DCE4EE"
C_GRID = "B8C2CC"
C_TEXT = "1A1A1A"
C_MUTED = "5A6470"
C_GREEN = "C6EFCE"
C_RED = "FFC7CE"
C_AMBER = "FFEB9C"
C_BLUE = "DDEBF7"

FONT = "Tahoma"
THIN = Side(style="thin", color=C_GRID)
MED = Side(style="medium", color="8A97A6")


def fill(hexcolor):
    return PatternFill("solid", start_color=hexcolor, end_color=hexcolor)


def est_height(values, widths, base=18):
    """تخمین ارتفاع ردیف بر اساس طول متن و عرض ستون"""
    lines = 1
    for txt, w in zip(values, widths):
        if not txt:
            continue
        per_line = max(8, int(w * 0.94))
        n = 0
        for part in str(txt).split("\n"):
            n += max(1, math.ceil(len(part) / per_line))
        lines = max(lines, n)
    return max(base, lines * 13.9 + 6)


def build(cfg):
    wb = Workbook()
    ws_cover = wb.active
    ws_cover.title = "راهنما"
    ws = wb.create_sheet("چک‌لیست")
    ws_tol = wb.create_sheet("رواداری‌ها")
    ws_dash = wb.create_sheet("داشبورد")

    sections = cfg["sections"]
    items = cfg["items"]
    prefix = cfg["prefix"]
    cols = cfg["columns"]          # list of (header, width)
    ncol = len(cols)

    sec_title = {s["key"]: s["title"] for s in sections}
    sec_icon = {s["key"]: s["icon"] for s in sections}

    # شماره‌گذاری بخش‌ها به ترتیب
    order = {s["key"]: i + 1 for i, s in enumerate(sections)}
    counters = {s["key"]: 0 for s in sections}

    rows = []
    for it in items:
        skey = it[0]
        counters[skey] += 1
        code = f"{prefix}-{order[skey]:02d}-{counters[skey]:02d}"
        rows.append((code, skey, it))

    # ==================== شیت چک‌لیست ====================
    ws.sheet_view.rightToLeft = True
    ws.sheet_view.showGridLines = False
    widths = [c[1] for c in cols]
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w

    last_col = get_column_letter(ncol)

    # ردیف ۱ — عنوان
    ws.merge_cells(f"A1:{last_col}1")
    c = ws["A1"]
    c.value = cfg["title"]
    c.font = Font(name=FONT, size=16, bold=True, color="FFFFFF")
    c.fill = fill(C_DARK)
    c.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 38

    # ردیف ۲ — اطلاعات پروژه
    ws.merge_cells(f"A2:{last_col}2")
    c = ws["A2"]
    c.value = cfg["subtitle"]
    c.font = Font(name=FONT, size=9, bold=True, color="FFFFFF")
    c.fill = fill(C_HEAD)
    c.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[2].height = 22

    # ردیف ۳ — راهنمای وضعیت
    ws.merge_cells(f"A3:{last_col}3")
    c = ws["A3"]
    c.value = cfg["status_hint"]
    c.font = Font(name=FONT, size=8.5, color=C_MUTED)
    c.fill = fill("F7F9FB")
    c.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[3].height = 20

    # ردیف ۴ — سرستون‌ها
    for j, (h, w) in enumerate(cols, start=1):
        c = ws.cell(row=4, column=j, value=h)
        c.font = Font(name=FONT, size=9, bold=True, color="FFFFFF")
        c.fill = fill(C_HEAD)
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        c.border = Border(left=THIN, right=THIN, top=MED, bottom=MED)
    ws.row_dimensions[4].height = 34

    # ردیف‌های داده
    r = 5
    prev_sec = None
    band = 0
    for idx, (code, skey, it) in enumerate(rows, start=1):
        if skey != prev_sec:
            band = 1 - band
            prev_sec = skey
        bg = C_BAND1 if band else C_BAND2

        label = f"{sec_icon[skey]} {sec_title[skey]}"
        values = cfg["row_values"](idx, code, label, it)
        for j, v in enumerate(values, start=1):
            c = ws.cell(row=r, column=j, value=v)
            c.font = Font(name=FONT, size=9, color=C_TEXT)
            c.fill = fill(bg)
            c.border = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
            if j in (1, 2):
                c.alignment = Alignment(horizontal="center", vertical="center")
            elif j == 3:
                c.alignment = Alignment(horizontal="right", vertical="center", wrap_text=True)
                c.font = Font(name=FONT, size=9, bold=True, color=C_HEAD)
            else:
                c.alignment = Alignment(horizontal="right", vertical="center", wrap_text=True)

        # ستون کد
        ws.cell(row=r, column=2).font = Font(name=FONT, size=8, color=C_MUTED)
        ws.row_dimensions[r].height = est_height(values, widths, base=22)
        r += 1

    last_row = r - 1

    # فیلتر و فریز
    ws.auto_filter.ref = f"A4:{last_col}{last_row}"
    ws.freeze_panes = "D5"

    # اعتبارسنجی وضعیت
    status_col = cfg["status_col"]
    dv = DataValidation(
        type="list",
        formula1='"' + ",".join(cfg["statuses"]) + '"',
        allow_blank=True,
        showDropDown=False,
    )
    dv.error = "لطفاً یکی از گزینه‌های فهرست را انتخاب کنید."
    dv.errorTitle = "مقدار نامعتبر"
    ws.add_data_validation(dv)
    sc = get_column_letter(status_col)
    dv.add(f"{sc}5:{sc}{last_row + 200}")

    # رنگ‌بندی شرطی وضعیت
    rng = f"{sc}5:{sc}{last_row + 200}"
    for word, color in cfg["status_colors"].items():
        ws.conditional_formatting.add(
            rng,
            FormulaRule(formula=[f'EXACT(${sc}5,"{word}")'], fill=fill(color), stopIfTrue=False),
        )

    # ستون اختلاف (ازبیلت)
    if cfg.get("diff_col"):
        dc = get_column_letter(cfg["diff_col"])
        dcol = get_column_letter(cfg["diff_col"] - 2)
        acol = get_column_letter(cfg["diff_col"] - 1)
        for rr in range(5, last_row + 1):
            ws[f"{dc}{rr}"] = f'=IF(AND(ISNUMBER({dcol}{rr}),ISNUMBER({acol}{rr})),{acol}{rr}-{dcol}{rr},"")'
            ws[f"{dc}{rr}"].alignment = Alignment(horizontal="center", vertical="center")
            ws[f"{dc}{rr}"].number_format = "0.0;-0.0;0"
        ws.conditional_formatting.add(
            f"{dc}5:{dc}{last_row}",
            FormulaRule(formula=[f'AND(ISNUMBER(${dc}5),ABS(${dc}5)>0.0001)'], fill=fill(C_AMBER)),
        )

    # تنظیمات چاپ
    ws.page_setup.orientation = "landscape"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
    ws.page_setup.fitToWidth = 1
    ws.page_setup.fitToHeight = 0
    ws.print_title_rows = "1:4"
    ws.print_options.horizontalCentered = True
    ws.oddFooter.center.text = "صفحه &P از &N"
    ws.oddFooter.center.size = 8
    ws.oddFooter.center.font = FONT
    ws.oddHeader.right.text = cfg["title"]
    ws.oddHeader.right.size = 8
    ws.oddHeader.right.font = FONT

    # ==================== شیت رواداری‌ها ====================
    ws_tol.sheet_view.rightToLeft = True
    ws_tol.sheet_view.showGridLines = False
    tol_cols = [("ردیف", 7), ("عضو / بخش", 26), ("پارامتر کنترل", 40), ("رواداری مجاز", 22), ("مرجع", 22), ("روش کنترل", 22)]
    for i, (h, w) in enumerate(tol_cols, start=1):
        ws_tol.column_dimensions[get_column_letter(i)].width = w
    ws_tol.merge_cells("A1:F1")
    c = ws_tol["A1"]
    c.value = "جدول رواداری‌های مجاز اجرایی (مرجع کنترل ازبیلت)"
    c.font = Font(name=FONT, size=14, bold=True, color="FFFFFF")
    c.fill = fill(C_DARK)
    c.alignment = Alignment(horizontal="center", vertical="center")
    ws_tol.row_dimensions[1].height = 34

    ws_tol.merge_cells("A2:F2")
    c = ws_tol["A2"]
    c.value = "مقادیر پیشنهادی بر مبنای مبحث ۹ مقررات ملی، ACI 117 و رویه‌های متعارف است. در صورت مغایرت، مشخصات فنی پروژه حاکم است."
    c.font = Font(name=FONT, size=8.5, color=C_MUTED)
    c.fill = fill("F7F9FB")
    c.alignment = Alignment(horizontal="center", vertical="center")
    ws_tol.row_dimensions[2].height = 20

    for j, (h, w) in enumerate(tol_cols, start=1):
        c = ws_tol.cell(row=3, column=j, value=h)
        c.font = Font(name=FONT, size=9, bold=True, color="FFFFFF")
        c.fill = fill(C_HEAD)
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        c.border = Border(left=THIN, right=THIN, top=MED, bottom=MED)
    ws_tol.row_dimensions[3].height = 28

    for i, (grp, param, tol, ref) in enumerate(cfg["tolerances"], start=1):
        rr = i + 3
        vals = [i, grp, param, tol, ref, cfg["tol_method"]]
        bg = C_BAND1 if i % 2 else C_BAND2
        for j, v in enumerate(vals, start=1):
            c = ws_tol.cell(row=rr, column=j, value=v)
            c.font = Font(name=FONT, size=9, color=C_TEXT)
            c.fill = fill(bg)
            c.border = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
            c.alignment = Alignment(horizontal="center" if j in (1, 4) else "right", vertical="center", wrap_text=True)
        ws_tol.cell(row=rr, column=4).font = Font(name=FONT, size=9, bold=True, color=C_HEAD)
        ws_tol.row_dimensions[rr].height = est_height(vals, [w for _, w in tol_cols], base=20)

    ws_tol.freeze_panes = "A4"
    ws_tol.auto_filter.ref = f"A3:F{3 + len(cfg['tolerances'])}"
    ws_tol.page_setup.orientation = "portrait"
    ws_tol.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
    ws_tol.page_setup.fitToWidth = 1
    ws_tol.page_setup.fitToHeight = 0

    # ==================== شیت داشبورد ====================
    ws_dash.sheet_view.rightToLeft = True
    ws_dash.sheet_view.showGridLines = False
    ws_dash.column_dimensions["A"].width = 4
    ws_dash.column_dimensions["B"].width = 34
    ws_dash.column_dimensions["C"].width = 14
    ws_dash.column_dimensions["D"].width = 14
    ws_dash.column_dimensions["E"].width = 14
    ws_dash.column_dimensions["F"].width = 14
    ws_dash.column_dimensions["G"].width = 18

    ws_dash.merge_cells("B2:G2")
    c = ws_dash["B2"]
    c.value = "داشبورد پیشرفت"
    c.font = Font(name=FONT, size=16, bold=True, color="FFFFFF")
    c.fill = fill(C_DARK)
    c.alignment = Alignment(horizontal="center", vertical="center")
    ws_dash.row_dimensions[2].height = 36

    sc_letter = get_column_letter(status_col)
    total_f = f"COUNTA('چک‌لیست'!$D$5:$D${last_row})"
    s = cfg["statuses"]
    done_w, ok_w = s[1], s[1]
    ok2 = s[2] if len(s) > 2 else None

    boxes = [
        ("کل آیتم‌ها", f"={total_f}", C_BLUE),
        ("انجام‌شده / تاییدشده", f'=COUNTIF(\'چک‌لیست\'!${sc_letter}$5:${sc_letter}${last_row},"{s[1]}")', C_GREEN),
        ("در جریان / مشروط", f'=COUNTIF(\'چک‌لیست\'!${sc_letter}$5:${sc_letter}${last_row},"{s[2]}")' if ok2 else "=0", C_AMBER),
        ("دارای مشکل / رد شده", f'=COUNTIF(\'چک‌لیست\'!${sc_letter}$5:${sc_letter}${last_row},"{s[3]}")' if len(s) > 3 else "=0", C_RED),
    ]
    for i, (label, formula, color) in enumerate(boxes):
        rr = 4 + i
        c1 = ws_dash.cell(row=rr, column=2, value=label)
        c1.font = Font(name=FONT, size=10, bold=True, color=C_TEXT)
        c1.fill = fill(color)
        c1.alignment = Alignment(horizontal="right", vertical="center")
        c1.border = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
        c2 = ws_dash.cell(row=rr, column=3, value=formula)
        c2.font = Font(name=FONT, size=11, bold=True, color=C_HEAD)
        c2.fill = fill(color)
        c2.alignment = Alignment(horizontal="center", vertical="center")
        c2.border = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
        ws_dash.row_dimensions[rr].height = 24

    # درصد پیشرفت
    ws_dash.cell(row=8, column=2, value="درصد پیشرفت").font = Font(name=FONT, size=10, bold=True)
    pc = ws_dash.cell(row=8, column=3, value=f"=IF(C4=0,0,C5/C4)")
    pc.number_format = "0%"
    pc.font = Font(name=FONT, size=12, bold=True, color="1F7A45")
    pc.alignment = Alignment(horizontal="center")
    pc.fill = fill(C_GREEN)

    # جدول بخش‌ها
    hdr_row = 10
    ws_dash.cell(row=hdr_row, column=2, value="بخش")
    ws_dash.cell(row=hdr_row, column=3, value="تعداد")
    ws_dash.cell(row=hdr_row, column=4, value="انجام‌شده")
    ws_dash.cell(row=hdr_row, column=5, value="باقی‌مانده")
    ws_dash.cell(row=hdr_row, column=6, value="درصد")
    for j in range(2, 7):
        c = ws_dash.cell(row=hdr_row, column=j)
        c.font = Font(name=FONT, size=9, bold=True, color="FFFFFF")
        c.fill = fill(C_HEAD)
        c.alignment = Alignment(horizontal="center", vertical="center")
        c.border = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)

    for i, sec in enumerate(sections, start=1):
        rr = hdr_row + i
        label = f"{sec['icon']} {sec['title']}"
        ws_dash.cell(row=rr, column=2, value=label)
        ws_dash.cell(row=rr, column=3, value=f"=COUNTIF('چک‌لیست'!$C$5:$C${last_row},\"{label}\")")
        ws_dash.cell(row=rr, column=4, value=(
            f"=COUNTIFS('چک‌لیست'!$C$5:$C${last_row},\"{label}\","
            f"'چک‌لیست'!${sc_letter}$5:${sc_letter}${last_row},\"{s[1]}\")"
        ))
        ws_dash.cell(row=rr, column=5, value=f"=C{rr}-D{rr}")
        ws_dash.cell(row=rr, column=6, value=f"=IF(C{rr}=0,0,D{rr}/C{rr})")
        ws_dash.cell(row=rr, column=6).number_format = "0%"
        for j in range(2, 7):
            c = ws_dash.cell(row=rr, column=j)
            c.font = Font(name=FONT, size=9, color=C_TEXT)
            c.fill = fill(C_BAND1 if i % 2 else C_BAND2)
            c.border = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
            c.alignment = Alignment(horizontal="right" if j == 2 else "center", vertical="center", wrap_text=(j == 2))
        ws_dash.row_dimensions[rr].height = 22

    # ==================== شیت راهنما ====================
    ws_cover.sheet_view.rightToLeft = True
    ws_cover.sheet_view.showGridLines = False
    for col, w in {"A": 3, "B": 30, "C": 62, "D": 22}.items():
        ws_cover.column_dimensions[col].width = w

    ws_cover.merge_cells("B2:D2")
    c = ws_cover["B2"]
    c.value = cfg["title"]
    c.font = Font(name=FONT, size=18, bold=True, color="FFFFFF")
    c.fill = fill(C_DARK)
    c.alignment = Alignment(horizontal="center", vertical="center")
    ws_cover.row_dimensions[2].height = 52

    ws_cover.merge_cells("B3:D3")
    c = ws_cover["B3"]
    c.value = cfg["subtitle"]
    c.font = Font(name=FONT, size=10, bold=True, color="FFFFFF")
    c.fill = fill(C_HEAD)
    c.alignment = Alignment(horizontal="center", vertical="center")
    ws_cover.row_dimensions[3].height = 26

    y = 5
    ws_cover.cell(row=y, column=2, value="اطلاعات پروژه").font = Font(name=FONT, size=11, bold=True, color=C_HEAD)
    y += 1
    for lbl in ["نام پروژه", "کارفرما", "پیمانکار", "مشاور / ناظر", "شماره قرارداد", "تاریخ شروع کنترل", "تهیه‌کننده"]:
        c1 = ws_cover.cell(row=y, column=2, value=lbl)
        c1.font = Font(name=FONT, size=9, bold=True)
        c1.fill = fill(C_BAND1)
        c1.border = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
        c1.alignment = Alignment(horizontal="right", vertical="center")
        c2 = ws_cover.cell(row=y, column=3, value="")
        c2.border = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
        c2.fill = fill("FFFFFF")
        ws_cover.row_dimensions[y].height = 22
        y += 1

    y += 1
    ws_cover.cell(row=y, column=2, value="راهنمای استفاده").font = Font(name=FONT, size=11, bold=True, color=C_HEAD)
    y += 1
    for line in cfg["guide"]:
        ws_cover.merge_cells(start_row=y, start_column=2, end_row=y, end_column=3)
        c = ws_cover.cell(row=y, column=2, value="• " + line)
        c.font = Font(name=FONT, size=9, color=C_TEXT)
        c.alignment = Alignment(horizontal="right", vertical="center", wrap_text=True)
        ws_cover.row_dimensions[y].height = est_height(["• " + line], [92], base=20)
        y += 1

    y += 1
    ws_cover.cell(row=y, column=2, value="راهنمای وضعیت‌ها").font = Font(name=FONT, size=11, bold=True, color=C_HEAD)
    y += 1
    for st, color, desc in cfg["legend"]:
        c1 = ws_cover.cell(row=y, column=2, value=st)
        c1.fill = fill(color)
        c1.font = Font(name=FONT, size=9, bold=True)
        c1.alignment = Alignment(horizontal="center", vertical="center")
        c1.border = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
        c2 = ws_cover.cell(row=y, column=3, value=desc)
        c2.font = Font(name=FONT, size=9)
        c2.alignment = Alignment(horizontal="right", vertical="center", wrap_text=True)
        c2.border = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
        ws_cover.row_dimensions[y].height = est_height([desc], [62], base=20)
        y += 1

    y += 1
    ws_cover.merge_cells(start_row=y, start_column=2, end_row=y, end_column=4)
    c = ws_cover.cell(row=y, column=2, value=cfg["footer_note"])
    c.font = Font(name=FONT, size=8.5, italic=True, color=C_MUTED)
    c.alignment = Alignment(horizontal="right", vertical="center", wrap_text=True)
    ws_cover.row_dimensions[y].height = 40

    ws_cover.sheet_view.zoomScale = 100

    # رنگ تب‌ها
    ws_cover.sheet_properties.tabColor = "1B2A41"
    ws.sheet_properties.tabColor = "C9A227"
    ws_tol.sheet_properties.tabColor = "2E7D9A"
    ws_dash.sheet_properties.tabColor = "1F7A45"

    wb.properties.title = cfg["title"]
    wb.properties.creator = "چک‌لیست پروژه"
    wb.properties.description = cfg["subtitle"]

    path = os.path.join(OUT, cfg["filename"])
    wb.save(path)
    return path, len(rows), last_row


# ---------------- پیکربندی نقشه شاپ ----------------
SHOP_STATUS = ["بررسی نشده", "تایید شد", "تایید مشروط", "رد شد", "شامل نمی‌شود"]

shop_cfg = {
    "title": "چک‌لیست کنترل نقشه‌های کارگاهی (SHOP DRAWING)",
    "subtitle": "فاز تهیه و کنترل نقشه شاپ — سازه بتنی و فولادی",
    "filename": "چک‌لیست نقشه های شاپ.xlsx",
    "prefix": "SH",
    "sections": seed_shop.SECTIONS,
    "items": seed_shop.ITEMS,
    "columns": [
        ("ردیف", 6),
        ("کد", 12),
        ("بخش", 26),
        ("آیتم کنترلی", 38),
        ("معیار پذیرش / شرح کنترل", 62),
        ("مرجع", 20),
        ("روش کنترل", 18),
        ("وضعیت", 14),
        ("مسئول", 14),
        ("تاریخ", 12),
        ("ملاحظات و اقدام اصلاحی", 30),
    ],
    "status_col": 8,
    "statuses": SHOP_STATUS,
    "status_colors": {
        "تایید شد": C_GREEN,
        "تایید مشروط": C_AMBER,
        "رد شد": C_RED,
        "شامل نمی‌شود": "E7E6E6",
    },
    "row_values": lambda i, code, label, it: [i, code, label, it[1], it[2], it[3], it[4], "", "", "", ""],
    "status_hint": "ستون وضعیت را از فهرست کشویی انتخاب کنید  |  آیتم‌های رد‌شده را در ستون ملاحظات با اقدام اصلاحی ثبت کنید",
    "guide": [
        "پیش از شروع، آخرین ویرایش نقشه‌های معماری، سازه و تاسیسات را دریافت و شماره ویرایش را ثبت کنید.",
        "آیتم‌ها را به ترتیب بخش‌ها (مدارک پایه ← کنترل عمومی ← هماهنگی ← اعضا ← صدور) بررسی کنید.",
        "برای هر آیتم یکی از گزینه‌های ستون وضعیت را انتخاب کنید؛ آیتم‌های «رد شد» نیاز به اقدام اصلاحی دارند.",
        "در ستون ملاحظات، شماره نقشه، بند مشخصات فنی یا شماره RFI مرتبط را ذکر کنید.",
        "پس از رفع ایراد، وضعیت را به «تایید شد» تغییر داده و تاریخ بازبینی را ثبت کنید.",
        "شیت «داشبورد» به‌صورت خودکار درصد پیشرفت کل و هر بخش را محاسبه می‌کند.",
        "شیت «رواداری‌ها» مرجع مقادیر مجاز برای کنترل ابعاد و تراز است.",
        "این فایل را می‌توانید به‌عنوان ضمیمه ترانسمیتال نقشه‌ها به مشاور ارسال کنید.",
    ],
    "legend": [
        ("بررسی نشده", "FFFFFF", "آیتم هنوز کنترل نشده است."),
        ("تایید شد", C_GREEN, "آیتم مطابق نقشه، مشخصات فنی و آیین‌نامه است."),
        ("تایید مشروط", C_AMBER, "با اصلاح جزئی قابل قبول است؛ اصلاح باید در ویرایش بعد اعمال شود."),
        ("رد شد", C_RED, "مغایرت مؤثر دارد و نیاز به اصلاح و بازبینی مجدد است."),
        ("شامل نمی‌شود", "E7E6E6", "این آیتم در محدوده این پروژه یا این نقشه نیست."),
    ],
    "footer_note": "این چک‌لیست ابزار کمکی کنترل کیفیت است و جایگزین مشخصات فنی پروژه، آیین‌نامه‌ها و مسئولیت مهندس ناظر نیست. در صورت مغایرت، مشخصات فنی و دستورالعمل کارفرما حاکم است.",
    "tol_method": "اندازه‌گیری / بازرسی",
    "tolerances": [
        ("عمومی", "فاصله محورهای سازه", "± ۱۰ میلی‌متر", "مبحث ۹ / ACI 117"),
        ("عمومی", "فاصله محور پی‌ها", "± ۲۵ میلی‌متر", "مبحث ۹"),
        ("عمومی", "ارتفاع آزاد طبقه", "± ۱۰ میلی‌متر", "مشخصات فنی"),
        ("فونداسیون", "ابعاد پی (طول و عرض)", "± ۲۵ میلی‌متر", "مبحث ۹"),
        ("فونداسیون", "ضخامت پی", "± ۱۰ میلی‌متر", "مبحث ۹"),
        ("فونداسیون", "تراز کف و روی پی", "± ۱۵ میلی‌متر", "مبحث ۹"),
        ("فونداسیون", "موقعیت بولت صفحه ستون", "± ۳ میلی‌متر", "ACI 117"),
        ("فونداسیون", "تراز صفحه ستون", "± ۲ میلی‌متر", "ACI 117"),
        ("فونداسیون", "طول بیرون‌زدگی ریشه ستون", "± ۲۰ میلی‌متر", "رویه اجرایی"),
        ("ستون", "ابعاد مقطع ستون", "− ۵ / + ۱۰ میلی‌متر", "ACI 117"),
        ("ستون", "انحراف مرکز ستون از محور", "± ۱۰ میلی‌متر", "ACI 117"),
        ("ستون", "شاقولی ستون در ارتفاع طبقه", "H/500 و حداکثر ۲۵ میلی‌متر", "مبحث ۹"),
        ("ستون", "تراز سر ستون", "± ۱۰ میلی‌متر", "مبحث ۹"),
        ("دیوار برشی", "ضخامت دیوار", "− ۵ / + ۱۰ میلی‌متر", "ACI 117"),
        ("دیوار برشی", "شاقولی دیوار", "H/500 و حداکثر ۲۵ میلی‌متر", "مبحث ۹"),
        ("تیر", "عرض و ارتفاع تیر", "− ۵ / + ۱۰ میلی‌متر", "ACI 117"),
        ("تیر", "تراز زیر تیر", "± ۱۰ میلی‌متر", "مبحث ۹"),
        ("تیر", "خیز تیر و دال (بار بهره‌برداری)", "L/360", "مبحث ۹"),
        ("تیر", "خیز کنسول", "L/180", "مبحث ۹"),
        ("سقف", "ضخامت دال", "± ۵ میلی‌متر", "ACI 117"),
        ("سقف", "تراز سقف", "± ۱۰ میلی‌متر", "مبحث ۹"),
        ("سقف", "صافی سطح (شابلون ۳ متری)", "۵ میلی‌متر", "ACI 117"),
        ("سقف", "شیب بام", "۱ تا ۲ درصد", "مبحث ۳"),
        ("آرماتور", "پوشش بتن", "± ۵ میلی‌متر", "مبحث ۹"),
        ("آرماتور", "فاصله خاموت", "± ۲۰ میلی‌متر", "مبحث ۹"),
        ("آرماتور", "فاصله میلگرد اصلی", "± ۲۰ میلی‌متر", "ACI 117"),
        ("آرماتور", "طول وصله", "۰ تا + ۲۵ میلی‌متر", "ACI 318"),
        ("بازشو", "موقعیت و ابعاد بازشو", "± ۱۰ میلی‌متر", "مشخصات فنی"),
        ("دیوار حائل", "ضخامت ساق", "± ۱۰ میلی‌متر", "مبحث ۹"),
        ("دیوار حائل", "عرض کف پی", "± ۲۰ میلی‌متر", "مبحث ۹"),
        ("دیوار حائل", "تراز تاج دیوار", "± ۱۰ میلی‌متر", "مبحث ۹"),
        ("پله", "ارتفاع پله و کف پله", "± ۵ میلی‌متر", "مبحث ۴"),
        ("خاک", "درصد تراکم خاکریز", "حداقل ۹۵ درصد", "مبحث ۷"),
        ("محوطه", "شیب محوطه", "۰.۵ تا ۲ درصد", "مبحث ۱۵"),
        ("عمومی", "شاقولی کل ساختمان", "H/1000 و حداکثر ۳۰ میلی‌متر", "مبحث ۹"),
    ],
}

# ---------------- پیکربندی ازبیلت ----------------
AB_STATUS = ["برداشت نشده", "مطابق نقشه", "مغایرت جزئی", "مغایرت مؤثر", "اصلاح شد"]

ab_cfg = {
    "title": "چک‌لیست برداشت و تهیه نقشه چون‌ساخت (AS-BUILT)",
    "subtitle": "کنترل ابعاد، تراز و مطابقت اجرا با نقشه — سازه بتنی و فولادی",
    "filename": "چک‌لیست ازبیلت.xlsx",
    "prefix": "AB",
    "sections": seed_asbuilt.SECTIONS,
    "items": seed_asbuilt.ITEMS,
    "columns": [
        ("ردیف", 6),
        ("کد", 12),
        ("بخش", 24),
        ("آیتم برداشت", 36),
        ("شرح و روش برداشت", 56),
        ("ابزار", 18),
        ("رواداری مجاز", 18),
        ("مقدار طراحی", 14),
        ("مقدار اجرا", 14),
        ("اختلاف", 10),
        ("وضعیت", 14),
        ("ملاحظات", 26),
    ],
    "status_col": 11,
    "statuses": AB_STATUS,
    "status_colors": {
        "مطابق نقشه": C_GREEN,
        "مغایرت جزئی": C_AMBER,
        "مغایرت مؤثر": C_RED,
        "اصلاح شد": C_BLUE,
    },
    "row_values": lambda i, code, label, it: [i, code, label, it[1], it[2], it[3], it[4], "", "", None, "", ""],
    "diff_col": 10,
    "status_hint": "مقدار طراحی و مقدار اجرا را با واحد یکسان وارد کنید؛ ستون اختلاف خودکار محاسبه می‌شود  |  مقادیر مجاز در شیت رواداری‌ها",
    "guide": [
        "پیش از هر برداشت، نسخه مرجع نقشه (Red-Line Set) را با آخرین ویرایش تاییدشده تطبیق دهید.",
        "برداشت را در حضور ناظر انجام دهید و تاریخ، برداشت‌کننده و شماره نقشه را در فرم ثبت کنید.",
        "مقدار طراحی را از نقشه و مقدار اجرا را با ابزار کالیبره‌شده وارد کنید؛ واحد هر دو یکسان باشد (میلی‌متر).",
        "ستون اختلاف به‌صورت خودکار محاسبه می‌شود و مقادیر غیرصفر با رنگ زرد مشخص می‌شوند.",
        "برای اعضای پوشیده‌شده، مستندات تصویری قبل از پوشش را ضمیمه کنید و در ملاحظات ارجاع دهید.",
        "آیتم‌های «مغایرت مؤثر» باید در شیت داشبورد پیگیری و با تاییدیه طراح بسته شوند.",
        "شیت «رواداری‌ها» مقادیر مجاز مرجع را برای مقایسه سریع در اختیار شما قرار می‌دهد.",
        "پس از تکمیل، نقشه‌های چون‌ساخت را با مهر «AS-BUILT» و امضا تحویل دهید.",
    ],
    "legend": [
        ("برداشت نشده", "FFFFFF", "آیتم هنوز اندازه‌گیری یا کنترل نشده است."),
        ("مطابق نقشه", C_GREEN, "مقدار اجرا در محدوده رواداری مجاز و منطبق بر نقشه است."),
        ("مغایرت جزئی", C_AMBER, "انحراف در محدوده قابل پذیرش ولی نیازمند ثبت در نقشه چون‌ساخت است."),
        ("مغایرت مؤثر", C_RED, "انحراف خارج از رواداری؛ نیاز به ارزیابی، اقدام اصلاحی و تایید طراح."),
        ("اصلاح شد", C_BLUE, "مغایرت شناسایی و اصلاح شده و نتیجه مجدداً کنترل شده است."),
    ],
    "footer_note": "این چک‌لیست ابزار کمکی کنترل کیفیت است و جایگزین مشخصات فنی پروژه، آیین‌نامه‌ها و مسئولیت مهندس ناظر نیست. رواداری‌های مندرج، مقادیر متعارف و پیشنهادی است؛ در صورت مغایرت، مشخصات فنی پروژه حاکم است.",
    "tol_method": "اندازه‌گیری میدانی",
    "tolerances": [
        ("عمومی", "فاصله محورهای سازه", "± ۱۰ میلی‌متر", "مبحث ۹ / ACI 117"),
        ("عمومی", "فاصله محور پی‌ها", "± ۲۵ میلی‌متر", "مبحث ۹"),
        ("عمومی", "ابعاد کلی ساختمان", "± ۱۰ میلی‌متر", "مبحث ۹"),
        ("عمومی", "شاقولی کل ساختمان", "H/1000 و حداکثر ۳۰ میلی‌متر", "مبحث ۹"),
        ("عمومی", "ارتفاع آزاد طبقه", "± ۱۰ میلی‌متر", "مشخصات فنی"),
        ("عمومی", "تراز کف تمام‌شده", "± ۵ میلی‌متر", "مبحث ۴"),
        ("خاک", "تراز کف گود", "± ۲۰ میلی‌متر", "مبحث ۷"),
        ("خاک", "درصد تراکم خاکریز", "حداقل ۹۵ درصد", "مبحث ۷"),
        ("خاک", "ضخامت لایه خاکریز", "حداکثر ۲۰۰ میلی‌متر", "مبحث ۷"),
        ("فونداسیون", "ابعاد پی (طول و عرض)", "± ۲۵ میلی‌متر", "مبحث ۹"),
        ("فونداسیون", "ضخامت پی", "± ۱۰ میلی‌متر", "مبحث ۹"),
        ("فونداسیون", "تراز کف و روی پی", "± ۱۵ میلی‌متر", "مبحث ۹"),
        ("فونداسیون", "موقعیت بولت صفحه ستون", "± ۳ میلی‌متر", "ACI 117"),
        ("فونداسیون", "تراز صفحه ستون", "± ۲ میلی‌متر", "ACI 117"),
        ("فونداسیون", "ضخامت ملات زیر صفحه", "۲۰ تا ۵۰ میلی‌متر", "رویه اجرایی"),
        ("فونداسیون", "طول بیرون‌زدگی ریشه ستون", "± ۲۰ میلی‌متر", "رویه اجرایی"),
        ("ستون", "ابعاد مقطع ستون", "− ۵ / + ۱۰ میلی‌متر", "ACI 117"),
        ("ستون", "انحراف مرکز ستون از محور", "± ۱۰ میلی‌متر", "ACI 117"),
        ("ستون", "شاقولی ستون در ارتفاع طبقه", "H/500 و حداکثر ۲۵ میلی‌متر", "مبحث ۹"),
        ("ستون", "تراز سر ستون", "± ۱۰ میلی‌متر", "مبحث ۹"),
        ("دیوار برشی", "ضخامت دیوار", "− ۵ / + ۱۰ میلی‌متر", "ACI 117"),
        ("دیوار برشی", "شاقولی دیوار", "H/500 و حداکثر ۲۵ میلی‌متر", "مبحث ۹"),
        ("تیر", "عرض و ارتفاع تیر", "− ۵ / + ۱۰ میلی‌متر", "ACI 117"),
        ("تیر", "تراز زیر تیر", "± ۱۰ میلی‌متر", "مبحث ۹"),
        ("تیر", "خیز تیر و دال (بار بهره‌برداری)", "L/360", "مبحث ۹"),
        ("تیر", "خیز کنسول", "L/180", "مبحث ۹"),
        ("سقف", "ضخامت دال", "± ۵ میلی‌متر", "ACI 117"),
        ("سقف", "تراز سقف", "± ۱۰ میلی‌متر", "مبحث ۹"),
        ("سقف", "صافی سطح (شابلون ۳ متری)", "۵ میلی‌متر", "ACI 117"),
        ("سقف", "شیب بام", "۱ تا ۲ درصد", "مبحث ۳"),
        ("آرماتور", "پوشش بتن", "± ۵ میلی‌متر", "مبحث ۹"),
        ("آرماتور", "فاصله خاموت", "± ۲۰ میلی‌متر", "مبحث ۹"),
        ("آرماتور", "فاصله میلگرد اصلی", "± ۲۰ میلی‌متر", "ACI 117"),
        ("آرماتور", "طول وصله", "۰ تا + ۲۵ میلی‌متر", "ACI 318"),
        ("بازشو", "موقعیت و ابعاد بازشو", "± ۱۰ میلی‌متر", "مشخصات فنی"),
        ("دیوار حائل", "ضخامت ساق", "± ۱۰ میلی‌متر", "مبحث ۹"),
        ("دیوار حائل", "عرض کف پی", "± ۲۰ میلی‌متر", "مبحث ۹"),
        ("دیوار حائل", "تراز تاج دیوار", "± ۱۰ میلی‌متر", "مبحث ۹"),
        ("پله", "ارتفاع پله و کف پله", "± ۵ میلی‌متر", "مبحث ۴"),
        ("محوطه", "شیب محوطه", "۰.۵ تا ۲ درصد", "مبحث ۱۵"),
        ("تاسیسات", "تراز کفشور و دریچه", "± ۵ میلی‌متر", "مشخصات فنی"),
    ],
}

if __name__ == "__main__":
    p1, n1, _ = build(shop_cfg)
    print("SHOP :", p1, "| items:", n1)
    p2, n2, _ = build(ab_cfg)
    print("ASBLT:", p2, "| items:", n2)
