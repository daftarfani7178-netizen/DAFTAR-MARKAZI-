# -*- coding: utf-8 -*-
"""Excel / CSV export."""

import csv
import datetime

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

import engine

HDR_FILL = PatternFill('solid', fgColor='1F3864')
SUB_FILL = PatternFill('solid', fgColor='D9E2F3')
TOT_FILL = PatternFill('solid', fgColor='FFF2CC')
THIN = Side(style='thin', color='8EA9DB')
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
F_HDR = Font(name='Calibri', size=11, bold=True, color='FFFFFF')
F_TTL = Font(name='Calibri', size=15, bold=True, color='1F3864')
F_SUB = Font(name='Calibri', size=9, italic=True, color='606060')
F_B = Font(name='Calibri', size=11, bold=True)
CEN = Alignment(horizontal='center', vertical='center', wrap_text=True)
RGT = Alignment(horizontal='right', vertical='center', wrap_text=True)


def _header(ws, row, values):
    for i, v in enumerate(values, 1):
        c = ws.cell(row=row, column=i, value=v)
        c.font = F_HDR
        c.fill = HDR_FILL
        c.alignment = CEN
        c.border = BORDER
    ws.row_dimensions[row].height = 34


def _widths(ws, widths):
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w


def export_xlsx(path, res, cfg, drawing_name, scope_label=''):
    wb = Workbook()
    t = res['totals']
    stamp = datetime.datetime.now().strftime('%Y/%m/%d')

    # ---------------- summary ----------------
    ws = wb.active
    ws.title = 'خلاصه'
    ws.sheet_view.rightToLeft = True
    ws['A1'] = 'برداشت رزوه و کوپلر — %s   (%s)' % (
        drawing_name or 'نقشه', engine.element_label(cfg.get('element')))
    ws['A1'].font = F_TTL
    ws.merge_cells('A1:I1')
    ws['A2'] = 'تاریخ: %s   |   شبکه: %s   |   تعداد شاخه = N × TN%s' % (
        stamp, '۲ (بالا + پایین)' if int(cfg.get('mesh', 1)) == 2 else '۱',
        ('   |   ' + scope_label) if scope_label else '')
    ws['A2'].font = F_SUB
    ws.merge_cells('A2:I2')
    if any(m.get('length_missing') for m in res['marks']):
        ws['A3'] = 'هشدار: طول بعضی شاخه‌ها نامشخص است و جمع طول ناقص است.'

    _header(ws, 4, ['سایز', 'تعداد مارک', 'شاخه', 'بدون رزوه', 'یک‌سر رزوه',
                    'دو‌سر رزوه', 'کل سر رزوه', 'تعداد کوپلر',
                    'کوپلر انتهایی', 'کوپلر میانی', 'طول کل (m)', 'شاخه نامشخص'])
    r = 5
    for s in res['sizes']:
        vals = ['Ø%d' % s['size'] if s['size'] else '—', s['marks'], s['pieces'],
                s['e0'], s['e1'], s['e2'], s['ends'], s['couplers'],
                s.get('cpl_end', 0), s.get('cpl_mid', 0), s['length'], s['uncertain_pieces']]
        for i, v in enumerate(vals, 1):
            c = ws.cell(row=r, column=i, value=v)
            c.alignment = CEN
            c.border = BORDER
            if i == 7:
                c.font = F_B
                c.fill = SUB_FILL
        r += 1
    vals = ['جمع کل', t['marks'], t['pieces'], t['e0'], t['e1'], t['e2'],
            t['ends'], t['couplers'], t.get('cpl_end', 0), t.get('cpl_mid', 0),
            t['length'], t['uncertain_pieces']]
    for i, v in enumerate(vals, 1):
        c = ws.cell(row=r, column=i, value=v)
        c.alignment = CEN
        c.border = BORDER
        c.fill = TOT_FILL
        c.font = F_B
    _widths(ws, [10, 12, 12, 13, 13, 13, 15, 12, 14, 12, 14, 17])
    ws.freeze_panes = 'A5'

    # ---------------- marks ----------------
    ws2 = wb.create_sheet('ریز مارک‌ها')
    ws2.sheet_view.rightToLeft = True
    ws2['A1'] = 'ریز مارک‌ها — شاخه، سر رزوه و کوپلر'
    ws2['A1'].font = F_TTL
    ws2.merge_cells('A1:M1')
    _header(ws2, 3, ['مارک', 'سایز', 'شکل', 'طول (m)', 'شاخه', 'بدون رزوه',
                     'یک‌سر', 'دو‌سر', 'سر رزوه', 'کوپلر', 'انتهایی', 'میانی', 'منبع', 'شاخه نامشخص'])
    r = 4
    for m in res['marks']:
        src = 'نیاز به بررسی' if m['uncertain_pieces'] else 'شاهد اتصال / شکل'
        if m.get('reviewed'):
            src += ' · تأیید کاربر'
        vals = [m['pos'], 'Ø%d' % m['size'] if m['size'] else '', m['shape'] or '',
                (engine.mark_length_display(m) if m.get('length_missing') or m.get('length_mixed') else round(m['len'], 2) if m['len'] is not None else ''), m['pieces'], m['e0'], m['e1'],
                m['e2'], m['ends'], m['couplers'], m.get('cpl_end', 0),
                m.get('cpl_mid', 0), src, m['uncertain_pieces']]
        for i, v in enumerate(vals, 1):
            c = ws2.cell(row=r, column=i, value=v)
            c.alignment = CEN
            c.border = BORDER
        r += 1
    vals = ['جمع', '', '', '', t['pieces'], t['e0'], t['e1'], t['e2'],
            t['ends'], t['couplers'], t.get('cpl_end', 0), t.get('cpl_mid', 0), '', t['uncertain_pieces']]
    for i, v in enumerate(vals, 1):
        c = ws2.cell(row=r, column=i, value=v)
        c.alignment = CEN
        c.border = BORDER
        c.fill = TOT_FILL
        c.font = F_B
    _widths(ws2, [8, 8, 10, 10, 12, 11, 10, 10, 12, 10, 10, 10, 12, 17])
    ws2.freeze_panes = 'A4'
    ws2.auto_filter.ref = 'A3:N%d' % (r - 1)

    # ---------------- couplers ----------------
    ws3 = wb.create_sheet('کوپلرها')
    ws3.sheet_view.rightToLeft = True
    ws3['A1'] = 'لیست نمادهای کوپلر'
    ws3['A1'].font = F_TTL
    ws3.merge_cells('A1:F1')
    _header(ws3, 3, ['#', 'شیت', 'مارک', 'سایز', 'X', 'Y', 'طرف اتصال'])
    r = 4
    for c_ in res['couplers']:
        vals = [c_['i'], c_['sheet'], c_['pos'], 'Ø%d' % c_['size'] if c_['size'] else '',
                round(c_['x'], 2), round(c_['y'], 2),
                'تک‌طرف' if c_.get('sides', 2) < 2 else 'دو‌طرف']
        for i, v in enumerate(vals, 1):
            cell = ws3.cell(row=r, column=i, value=v)
            cell.alignment = CEN
            cell.border = BORDER
        r += 1
    _widths(ws3, [7, 12, 9, 9, 12, 12, 12])
    ws3.freeze_panes = 'A4'

    review = wb.create_sheet('بررسی رزوه‌ها')
    review.sheet_view.rightToLeft = True
    _header(review, 1, ['مارک', 'سایز', 'شکل', 'شیت', 'شاخه', 'سر قطعی هر شاخه',
                        'سر نامشخص هر شاخه', 'سر اول', 'سر دوم', 'حباب X', 'حباب Y',
                        'سر اول X', 'سر اول Y', 'سر دوم X', 'سر دوم Y'])
    labels = {'connected': 'اتصال دوطرفه', 'one-sided': 'نماد تک‌طرف', 'unknown': 'بدون شاهد', 'ambiguous': 'انتساب مبهم', 'shape-conflict': 'تعارض با شکل'}
    for row in res.get('thread_review', []):
        evidence = [labels.get(v, v) for v in row['evidence']]
        if row.get('reviewed'):
            evidence = ['تأیید کاربر · ' + label for label in evidence]
        bar = row.get('bar') or []
        endpoints = list(bar[0]) + list(bar[-1]) if bar else [None] * 4
        review.append([row['pos'], row['size'], row['shape'], row['sheet'], row['pieces'],
                       row['confirmed'], row['unknown'], evidence[0], evidence[1], row['x'], row['y']] + endpoints)
    _widths(review, [10, 10, 12, 18, 12, 18, 20, 18, 18, 15, 15, 15, 15, 15, 15])

    # ---------------- notes ----------------
    ws4 = wb.create_sheet('راهنما')
    ws4.sheet_view.rightToLeft = True
    ws4['A1'] = 'روش محاسبه'
    ws4['A1'].font = F_TTL
    ws4.merge_cells('A1:B1')
    notes = [
        ('تعداد شاخه', 'از اتریبیوت N هر حباب %s ضرب در TN. هیچ تعدادی از خطوط نقشه شمرده نمی‌شود.'
         % cfg.get('bubble_block', '')),
        ('سر رزوه', 'از هندسه: لیدر → میلگرد → بررسی وجود بلوک %s روی دو انتهای آن میلگرد.'
         % cfg.get('coupler_block', '')),
        ('قاعده شکل', 'حداکثر سر ساده بر اساس شکل: %s%s' % (
            cfg.get('shape_map', ''),
            '' if cfg.get('use_shape', True) else '  (خاموش — سرهای بدون شاهد نامشخص‌اند)')),
        ('کوپلر', 'روش فعال: %s — روش پیشین سر رزوه ÷ ۲ = %s | نماد × تعداد مارک = %s%s' % (
            'نماد × تعداد مارک' if res.get('element') == 'foundation_retro'
            or cfg.get('coupler_mode') == 'symbols' else 'سر رزوه ÷ ۲',
            '{:,}'.format(res['totals'].get('couplers_ends', 0)),
            '{:,}'.format(res['totals'].get('couplers_uniq', 0)),
            '  (تقویتی: کمترِ دو طرف)' if res.get('element') == 'foundation_retro' else '')),
        ('عضو', 'نوع عضو این برداشت: %s' % engine.element_label(cfg.get('element'))),
        ('انتهایی / میانی', (
            'این عضو کوپلر انتهایی ندارد (جای خم ابتدای میلگرد عمودی نیست)، '
            'پس همه کوپلرها میانی‌اند.' if not res.get('end_allowed', True) else
            'کوپلر انتهایی جای خم ابتدای میلگرد عمودی می‌نشیند؛ تفکیک بر پایه '
            'هم‌راستایی میلگردها و بلوک معرفی‌شده است و ملاک قطعی خرید ستون «کوپلر» است.')),
        ('کوپلر تک‌طرف', '%d عدد — کوپلری که فقط یک میلگرد رویش نشسته و اتصال واقعی نیست؛ %s.' % (
            len(res.get('one_sided') or []),
            'حساب شده' if cfg.get('count_one_sided') else 'نادیده گرفته شده')),
        ('ضریب شبکه', '۲ — شبکه بالا عیناً برابر پایین.' if int(cfg.get('mesh', 1)) == 2
         else '۱ — فقط همان شبکه‌ای که در نقشه است.'),
        ('کنترل', '%s + %s + %s + %s نامشخص = %s شاخه' % (
            '{:,}'.format(t['e0']), '{:,}'.format(t['e1']), '{:,}'.format(t['e2']),
            '{:,}'.format(t['uncertain_pieces']),
            '{:,}'.format(t['pieces']))),
        ('رزوه', '%s سر دارای شاهد، %s سر نامشخص؛ شاخه نامشخص ممکن است یک سر دارای شاهد داشته باشد. کوپلر مستقل محاسبه شده است.' % (
            '{:,}'.format(t['ends']), '{:,}'.format(t['thread_unknown']))),
    ]
    r = 3
    for a, b in notes:
        c1 = ws4.cell(row=r, column=1, value=a)
        c1.font = F_B
        c1.alignment = RGT
        c1.border = BORDER
        c2 = ws4.cell(row=r, column=2, value=b)
        c2.alignment = RGT
        c2.border = BORDER
        r += 1
    _widths(ws4, [18, 110])

    wb.save(path)


def export_csv(path, res, cfg):
    with open(path, 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f)
        w.writerow(['Pos', 'Size', 'Shape', 'L(m)', 'Pieces', '0-end', '1-end',
                    '2-end', 'Threaded Ends', 'Couplers', 'Source', 'Uncertain pieces'])
        for m in res['marks']:
            w.writerow([m['pos'], m['size'], m['shape'],
                        (engine.mark_length_display(m) if m.get('length_missing') or m.get('length_mixed') else round(m['len'], 2) if m['len'] is not None else ''),
                        m['pieces'], m['e0'], m['e1'], m['e2'],
                        m['ends'], m['couplers'], 'needs-review' if m['uncertain_pieces'] else 'reviewed' if m.get('reviewed') else 'evidence', m['uncertain_pieces']])
        t = res['totals']
        w.writerow(['ALL', '', '', '', t['pieces'], t['e0'], t['e1'], t['e2'],
                    t['ends'], t['couplers'], 'طول کل ناقص است' if any(m.get('length_missing') for m in res['marks']) else '', t['uncertain_pieces']])
