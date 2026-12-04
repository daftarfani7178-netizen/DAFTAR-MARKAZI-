# -*- coding: utf-8 -*-
"""Build the permit / order form workbook (section 01)."""
import os
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.properties import PageSetupProperties

BASE = r"C:\Users\Banasazan 22\Desktop\چک لیست"
OUT = os.path.join(BASE, "چک لیست ها", "01 - مجوز (order)", "چک لیست - مجوز (order).xlsx")

NAVY, BLUE = "FF1F3864", "FF2E5395"
LABEL_BG, GROUP_BG, LINE, WHITE = "FFEDF1F7", "FFD9E2F3", "FFB4C0D3", "FFFFFFFF"
thin = Side(style="thin", color=LINE)
BOX = Border(left=thin, right=thin, top=thin, bottom=thin)

F_TITLE = Font(name="Tahoma", size=14, bold=True, color=WHITE)
F_SUB = Font(name="Tahoma", size=9, color="FF44546A")
F_LABEL = Font(name="Tahoma", size=9, bold=True, color=NAVY)
F_HEAD = Font(name="Tahoma", size=9, bold=True, color=WHITE)
F_BODY = Font(name="Tahoma", size=9, color="FF1A1A1A")
F_SEC = Font(name="Tahoma", size=10, bold=True, color=NAVY)
F_NUM = Font(name="Tahoma", size=9, color="FF44546A")

FILL_TITLE = PatternFill("solid", fgColor=NAVY)
FILL_HEAD = PatternFill("solid", fgColor=BLUE)
FILL_LABEL = PatternFill("solid", fgColor=LABEL_BG)
FILL_SEC = PatternFill("solid", fgColor=GROUP_BG)

AL_C = Alignment(horizontal="center", vertical="center", wrap_text=True, readingOrder=2)
AL_R = Alignment(horizontal="right", vertical="center", wrap_text=True, readingOrder=2)
AL_RT = Alignment(horizontal="right", vertical="top", wrap_text=True, readingOrder=2)

wb = Workbook()
ws = wb.active
ws.title = "مجوز (order)"
ws.sheet_view.rightToLeft = True
ws.sheet_view.showGridLines = False
for col, w in [("A", 6), ("B", 46), ("C", 30), ("D", 15), ("E", 17)]:
    ws.column_dimensions[col].width = w

r = 1
ws.merge_cells("A1:E1")
c = ws["A1"]; c.value = "مجوز عملیات  (Permit / Order)"
c.font = F_TITLE; c.fill = FILL_TITLE; c.alignment = AL_C
ws.row_dimensions[1].height = 36

ws.merge_cells("A2:E2")
c = ws["A2"]; c.value = "گروه : نظارت     |     کد سند : 436313     |     فرم مجوز عملیات     |     ابنیه"
c.font = F_SUB; c.alignment = AL_R
ws.row_dimensions[2].height = 18

fields = [
    ("شماره مجوز :", "", "تاریخ :", ""),
    ("پیوست :", "", "پروژه :", "پروژه سبلان"),
    ("قرارداد :", "171/404/2737/ی", "تاریخ عملیات :", ""),
]
r = 3
for l1, v1, l2, v2 in fields:
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=2)
    a = ws.cell(row=r, column=1, value=l1)
    a.font = F_LABEL; a.fill = FILL_LABEL; a.alignment = AL_R
    b = ws.cell(row=r, column=3, value=v1)
    b.font = F_BODY; b.alignment = AL_R
    d = ws.cell(row=r, column=4, value=l2)
    d.font = F_LABEL; d.fill = FILL_LABEL; d.alignment = AL_C
    e = ws.cell(row=r, column=5, value=v2)
    e.font = F_BODY; e.alignment = AL_C
    for cc in range(1, 6):
        ws.cell(row=r, column=cc).border = BOX
    ws.row_dimensions[r].height = 22
    r += 1

para = ("احتراماً، نظر به اینکه انجام عملیات به شرح جدول شماره ۱ مطابق نقشه‌های اجرایی به اتمام رسیده است، "
        "خواهشمند است جهت شروع عملیات جدول شماره ۲ دستورات لازم را صادر فرمائید.")
ws.merge_cells(start_row=r + 1, start_column=1, end_row=r + 1, end_column=5)
c = ws.cell(row=r + 1, column=1, value=para)
c.font = F_BODY; c.alignment = AL_RT
for cc in range(1, 6):
    ws.cell(row=r + 1, column=cc).border = BOX
ws.row_dimensions[r + 1].height = 34
r += 2

HEAD = ["ردیف", "نام عضو / شرح", "محدوده با قید آکس‌بندی‌ها", "طبقه / تراز", "حجم / مقدار"]

def table(title, rows=6):
    global r
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=5)
    c = ws.cell(row=r, column=1, value=title)
    c.font = F_SEC; c.fill = FILL_SEC; c.alignment = AL_R
    for cc in range(1, 6):
        ws.cell(row=r, column=cc).border = BOX
    ws.row_dimensions[r].height = 22
    r += 1
    for i, h in enumerate(HEAD, start=1):
        c = ws.cell(row=r, column=i, value=h)
        c.font = F_HEAD; c.fill = FILL_HEAD; c.alignment = AL_C; c.border = BOX
    ws.row_dimensions[r].height = 26
    r += 1
    for n in range(1, rows + 1):
        c = ws.cell(row=r, column=1, value=n)
        c.font = F_NUM; c.alignment = AL_C; c.border = BOX
        for cc in range(2, 6):
            ws.cell(row=r, column=cc).border = BOX
        ws.row_dimensions[r].height = 20
        r += 1

table("جدول شماره ۱ — عملیات انجام شده", 6)
table("جدول شماره ۲ — عملیات درخواستی (جهت صدور دستور شروع)", 6)

# signatures row 1
ws.row_dimensions[r].height = 8
r += 1
sig1 = [("A", "B", "رئیس کارگاه"), ("C", "C", "مسئول HSE پیمانکار"), ("D", "E", "کارشناس برق / مکانیک")]
for c1, c2, _ in sig1:
    if c1 != c2:
        ws.merge_cells(f"{c1}{r}:{c2}{r}")
    for cc in range(1, 6):
        ws.cell(row=r, column=cc).border = BOX
ws.row_dimensions[r].height = 38
r += 1
for c1, c2, label in sig1:
    if c1 != c2:
        ws.merge_cells(f"{c1}{r}:{c2}{r}")
    cell = ws[f"{c1}{r}"]; cell.value = label
    cell.font = F_LABEL; cell.fill = FILL_LABEL; cell.alignment = AL_C
    for cc in range(1, 6):
        ws.cell(row=r, column=cc).border = BOX
ws.row_dimensions[r].height = 20
r += 1

note = "توجه: مواردی که مربوط به کارهای تأسیسات برقی و مکانیکی می‌باشد، باید توسط کارشناس مربوطه امضاء گردد."
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=5)
c = ws.cell(row=r, column=1, value=note)
c.font = F_SUB; c.alignment = AL_RT
ws.row_dimensions[r].height = 20
r += 2

order = ("سرپرست محترم کارگاه — Order: احتراماً، با توجه به انجام عملیات به شرح جدول شماره ۱ با مشخصات فنی و "
         "نقشه‌های اجرایی مربوط، به آگاهی می‌رساند نسبت به انجام عملیات در قسمت‌های تأیید شده طبق جدول زیر اقدام گردد "
         "و از انجام عملیات در قسمت‌هایی که تأیید نشده جداً خودداری شود.")
ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=5)
c = ws.cell(row=r, column=1, value=order)
c.font = F_BODY; c.alignment = AL_RT
for cc in range(1, 6):
    ws.cell(row=r, column=cc).border = BOX
ws.row_dimensions[r].height = 40
r += 1

table("جدول شماره ۳ — عملیات تأیید شده", 6)

ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=5)
c = ws.cell(row=r, column=1, value="توضیحات :")
c.font = F_LABEL; c.alignment = AL_RT
for cc in range(1, 6):
    ws.cell(row=r, column=cc).border = BOX
ws.row_dimensions[r].height = 44
r += 1

sig2 = [("A", "C", "مهندس ناظر"), ("D", "E", "سرپرست نظارت")]
ws.row_dimensions[r].height = 8
r += 1
for c1, c2, _ in sig2:
    if c1 != c2:
        ws.merge_cells(f"{c1}{r}:{c2}{r}")
    for cc in range(1, 6):
        ws.cell(row=r, column=cc).border = BOX
ws.row_dimensions[r].height = 38
r += 1
for c1, c2, label in sig2:
    if c1 != c2:
        ws.merge_cells(f"{c1}{r}:{c2}{r}")
    cell = ws[f"{c1}{r}"]; cell.value = label
    cell.font = F_LABEL; cell.fill = FILL_LABEL; cell.alignment = AL_C
    for cc in range(1, 6):
        ws.cell(row=r, column=cc).border = BOX
ws.row_dimensions[r].height = 20
r += 1

foot = ("توجه: این گواهی می‌بایستی حداقل ۲۴ ساعت کاری قبل از انجام عملیات جدول شماره ۲ به دستگاه نظارت جهت اقدامات لازم تسلیم گردد. "
        "صدور گواهی فوق به منزله تطبیق کار انجام شده در همین مرحله با مشخصات و جزئیات اجرایی بوده و پیمانکار موظف است "
        "قبل از شروع، هر مرحله را کنترل و با مرحله قبلی و بعدی تطبیق نماید.")
ws.merge_cells(start_row=r + 1, start_column=1, end_row=r + 1, end_column=5)
c = ws.cell(row=r + 1, column=1, value=foot)
c.font = F_SUB; c.alignment = AL_RT
ws.row_dimensions[r + 1].height = 40

ws.page_setup.orientation = "landscape"
ws.page_setup.paperSize = ws.PAPERSIZE_A4
ws.sheet_properties.pageSetUpPr = PageSetupProperties(fitToPage=True)
ws.page_setup.fitToWidth = 1
ws.page_setup.fitToHeight = 0
ws.page_margins.left = ws.page_margins.right = 0.3
ws.page_margins.top = ws.page_margins.bottom = 0.4
ws.print_title_rows = "1:2"
wb.properties.title = "مجوز عملیات (Permit / Order)"
wb.save(OUT)
print("saved", OUT)
