# -*- coding: utf-8 -*-
"""FUD Cupler Thread - analysis engine.

Pure python, no COM.  The model passed in has the shape:

    {
      'bubbles' : [{'x','y','r','attrs':{TAG:VALUE}}],
      'couplers': [{'x','y'}],
      'leaders' : [{'tip':(x,y), 'end':(x,y)}],
      'bars'    : [{'pts':[(x,y), ...]}],
      'inserts' : [{'name','x','y'}],
    }
"""

import json
import math
import re

CFG_DEFAULT = {
    'bubble_block': 'BUBLE-SE',
    'coupler_block': 'coopler-det',
    'coupler_block_end': '',
    'coupler_block_mid': '',
    'bar_layers': 'Rebar,coupler',
    'mesh': 1,
    'use_shape': True,
    'shape_map': 'TI=2, TL=1, TU=0, TO=0',
    'sheet_mode': 'title',
    'band_height': 84.0,
    'tol_scale': 1.0,
    'count_one_sided': False,
    'coupler_mode': 'symbols',       # 'symbols' = هر نماد × N | 'ends' = سر رزوه ÷ ۲
    'member_source': 'both',        # انتخاب صریح متن، اتریبیوت یا هر دو
    'element': 'column_main',         # leaf key of ELEMENT_TREE
    'rule_overrides': '',             # json: {key: {"end": bool, "geom": 0..1}}
    'cfg_version': 2,
}


# --------------------------------------------------------------------------- #
#  member tree
# --------------------------------------------------------------------------- #
#  «ریشه» کوپلر انتهایی دارد (هم در ستون و هم در دیوار برشی) چون جای خم
#  ابتدای میلگرد عمودی می‌نشیند.  فونداسیون و تیر کوپلر انتهایی ندارند.
#  فونداسیون تقویتی: شمارش با وزن سنگین روی هندسه انجام می‌شود، چون ممکن است
#  اتریبیوت‌ها اصلاح نشده باشند.

ELEMENT_TREE = [
    {'key': 'foundation', 'label': 'فونداسیون', 'children': [
        {'key': 'foundation_main', 'label': 'میلگرد اصلی'},
        {'key': 'foundation_retro', 'label': 'تقویتی'},
    ]},
    {'key': 'column', 'label': 'ستون', 'children': [
        {'key': 'column_main', 'label': 'میلگرد اصلی'},
        {'key': 'column_starter', 'label': 'میلگرد ریشه'},
    ]},
    {'key': 'wall', 'label': 'دیوار برشی', 'children': [
        {'key': 'wall_curb', 'label': 'کمرکش'},
        {'key': 'wall_main', 'label': 'میلگرد اصلی', 'children': [
            {'key': 'wall_main_bar', 'label': 'میلگرد اصلی'},
            {'key': 'wall_starter', 'label': 'میلگرد ریشه'},
        ]},
    ]},
    {'key': 'beam', 'label': 'تیر', 'children': [
        {'key': 'beam_main', 'label': 'میلگرد اصلی'},
    ]},
]

# end   : کوپلر انتهایی مجاز است؟
# geom  : وزن هندسه در شمارش (۰ = فقط اتریبیوت، ۱ = فقط هندسه)
ELEMENT_RULES = {
    'foundation_main':  {'end': False, 'geom': 0.0,  'label': 'فونداسیون — میلگرد اصلی'},
    'foundation_retro': {'end': False, 'geom': 0.78, 'label': 'فونداسیون — تقویتی'},
    'column_main':      {'end': True,  'geom': 0.0,  'label': 'ستون — میلگرد اصلی'},
    'column_starter':   {'end': True,  'geom': 0.0,  'label': 'ستون — میلگرد ریشه'},
    'wall_curb':        {'end': True,  'geom': 0.0,  'label': 'دیوار برشی — کمرکش'},
    'wall_main_bar':    {'end': True,  'geom': 0.0,  'label': 'دیوار برشی — میلگرد اصلی'},
    'wall_starter':     {'end': True,  'geom': 0.0,  'label': 'دیوار برشی — میلگرد ریشه'},
    'beam_main':        {'end': False, 'geom': 0.0,  'label': 'تیر — میلگرد اصلی'},
}

# کلیدهای نسخه قبلی که در QSettings ذخیره شده‌اند
ELEMENT_ALIASES = {
    'ستون': 'column_main',
    'تیر': 'beam_main',
    'ریشه': 'column_starter',
    'کمرکش دیوار': 'wall_curb',
    'دیوار برشی': 'wall_main_bar',
    'فونداسیون': 'foundation_main',
    'فونداسیون اصلی': 'foundation_main',
    'فونداسیون تقویتی': 'foundation_retro',
}


def mark_key(pos, size):
    """مارک با «شماره + سایز» یکتا می‌شود؛ در بعضی نقشه‌ها یک شماره برای
    چند قطر تکرار می‌شود و نباید با هم جمع شوند."""
    return "%s|%s" % (pos or "", "" if size is None else size)


def mark_length_display(mark):
    if mark.get('length_missing'):
        return 'نامشخص'
    if mark.get('length_mixed'):
        return 'متفاوت'
    return '%.2f' % mark['len'] if mark['len'] is not None else '—'


def element_key(key):
    k = str(key or '').strip()
    if k in ELEMENT_RULES:
        return k
    if k in ELEMENT_ALIASES:
        return ELEMENT_ALIASES[k]
    return 'column_main'


def parse_rules(cfg):
    """قواعد هر عضو، با احترام به تغییرهای کاربر در تنظیمات."""
    data = {}
    raw = (cfg or {}).get('rule_overrides') or ''
    if raw:
        try:
            got = json.loads(raw) if isinstance(raw, str) else raw
            if isinstance(got, dict):
                data = got
        except Exception:
            data = {}
    out = {}
    for k, base in ELEMENT_RULES.items():
        o = data.get(k) or {}
        try:
            geom = float(o.get('geom', base['geom']))
        except (TypeError, ValueError):
            geom = base['geom']
        out[k] = {'end': bool(o.get('end', base['end'])),
                  'geom': max(0.0, min(1.0, geom)),
                  'label': base['label']}
    return out


def element_rules(key, cfg=None):
    if cfg is None:
        return ELEMENT_RULES.get(element_key(key), ELEMENT_RULES['column_main'])
    return parse_rules(cfg).get(element_key(key), ELEMENT_RULES['column_main'])


def members_of(section):
    """Every leaf under a top-level section, with its breadcrumb."""
    for node in ELEMENT_TREE:
        if node['key'] != section:
            continue
        return list(_walk(node.get('children') or [], (node['label'],)))
    return []


def _walk(nodes, trail=()):
    for n in nodes:
        here = trail + (n['label'],)
        if n.get('children'):
            for item in _walk(n['children'], here):
                yield item
        else:
            yield n['key'], ' › '.join(here)


def element_label(key):
    k = element_key(key)
    for kk, lab in _walk(ELEMENT_TREE):
        if kk == k:
            return lab
    return ELEMENT_RULES[k]['label']


def element_short(key):
    """«دیوار برشی › میلگرد ریشه» — top section + leaf, for the small button."""
    k = element_key(key)
    for kk, lab in _walk(ELEMENT_TREE):
        if kk == k:
            parts = lab.split(' › ')
            if len(parts) == 1:
                return lab
            return '%s › %s' % (parts[0], parts[-1])
    return ELEMENT_RULES[k]['label']


# --------------------------------------------------------------------------- #
#  value parsing
# --------------------------------------------------------------------------- #

def size_of(des1):
    if not des1:
        return None
    i = des1.upper().find('T')
    while i != -1:
        j = i + 1
        digits = ''
        while j < len(des1) and des1[j].isdigit():
            digits += des1[j]
            j += 1
        if digits:
            return int(digits)
        i = des1.upper().find('T', i + 1)
    return None


def len_of(des2):
    """Convert explicit mm/cm/m lengths to metres; legacy values use cm."""
    if not des2:
        return None
    s = str(des2).upper().translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'))
    match = re.search(r'L\s*=\s*(\d+(?:[.,]\d+)?|[.,]\d+)\s*([A-Z]*)', s)
    if not match:
        return None
    value = float(match.group(1).replace(',', '.'))
    unit = match.group(2)
    factors = {'': 0.01, 'MM': 0.001, 'CM': 0.01, 'M': 1.0}
    if unit not in factors:
        return None
    return value * factors[unit]


def parse_shape_map(text):
    out = {}
    for part in (text or '').split(','):
        part = part.strip()
        if '=' not in part:
            continue
        k, v = part.split('=', 1)
        k = k.strip().upper()
        try:
            out[k] = int(v.strip())
        except ValueError:
            pass
    return out


def shape_ends(code, mapping):
    if not code:
        return None
    c = str(code).strip().upper()
    for k in sorted(mapping, key=len, reverse=True):
        if c.startswith(k):
            return mapping[k]
    return None


# --------------------------------------------------------------------------- #
#  geometry
# --------------------------------------------------------------------------- #

def dist(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def dist_pt_seg(p, a, b):
    dx = b[0] - a[0]
    dy = b[1] - a[1]
    l2 = dx * dx + dy * dy
    if l2 == 0:
        return dist(p, a)
    u = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2
    u = 0.0 if u < 0 else (1.0 if u > 1 else u)
    return dist(p, (a[0] + u * dx, a[1] + u * dy))


def dist_pt_poly(p, pts):
    m = float('inf')
    for i in range(len(pts) - 1):
        d = dist_pt_seg(p, pts[i], pts[i + 1])
        if d < m:
            m = d
    return m


class Grid(object):
    def __init__(self, cell):
        self.cell = cell if cell > 0 else 1.0
        self.map = {}

    def _key(self, i, j):
        return (i, j)

    def insert(self, item, x0, y0, x1, y1):
        c = self.cell
        i0 = int(math.floor(min(x0, x1) / c))
        i1 = int(math.floor(max(x0, x1) / c))
        j0 = int(math.floor(min(y0, y1) / c))
        j1 = int(math.floor(max(y0, y1) / c))
        for i in range(i0, i1 + 1):
            for j in range(j0, j1 + 1):
                self.map.setdefault(self._key(i, j), []).append(item)

    def query(self, x, y, r):
        c = self.cell
        i0 = int(math.floor((x - r) / c))
        i1 = int(math.floor((x + r) / c))
        j0 = int(math.floor((y - r) / c))
        j1 = int(math.floor((y + r) / c))
        seen = set()
        out = []
        for i in range(i0, i1 + 1):
            for j in range(j0, j1 + 1):
                for it in self.map.get(self._key(i, j), ()):
                    k = id(it)
                    if k not in seen:
                        seen.add(k)
                        out.append(it)
        return out


def round_keep_total(values):
    """رُند کردن اعداد اعشاری طوری که جمع کل دقیقاً حفظ شود
    (باقیمانده به بزرگ‌ترین کسرها داده می‌شود)."""
    keys = list(values.keys())
    if not keys:
        return {}
    base = {k: int(math.floor(values[k] + 1e-9)) for k in keys}
    target = int(round(sum(values.values())))
    rem = target - sum(base.values())
    if rem > 0:
        order = sorted(keys, key=lambda k: -(values[k] - base[k]))
        for i in range(rem):
            base[order[i % len(order)]] += 1
    elif rem < 0:
        order = sorted(keys, key=lambda k: (values[k] - base[k]))
        for i in range(-rem):
            base[order[i % len(order)]] -= 1
    return base


def poly_len(pts):
    return sum(dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1))


def detect_bar_layers(lines, leaders, fallback=("Rebar", "coupler")):
    """لایه میلگرد را خودکار پیدا می‌کند.

    هر لیدر به یک میله اشاره می‌کند؛ لایه‌ای که بیشترین سرِ لیدرها را
    می‌گیرد لایه میلگرد است. خط‌های کوتاهِ روی خود کوپلر (همان لایه
    coupler) با «خط بلندتر برنده است» کنار گذاشته می‌شوند.
    """
    if not lines or not leaders:
        return list(fallback)

    lengths = {}
    for ln in lines:
        lengths.setdefault(ln["layer"], []).append(poly_len(ln["pts"]))
    med = {k: sorted(v)[len(v) // 2] for k, v in lengths.items()}

    xs, ys = [], []
    for ln in lines:
        for p in ln["pts"]:
            xs.append(p[0])
            ys.append(p[1])
    span = max((max(xs) - min(xs)) if xs else 100.0,
               (max(ys) - min(ys)) if ys else 100.0, 1.0)
    grid = Grid(max(span / 200.0, 0.5))
    for ln in lines:
        px = [p[0] for p in ln["pts"]]
        py = [p[1] for p in ln["pts"]]
        grid.insert(ln, min(px), min(py), max(px), max(py))

    wins = {}
    for l in leaders:
        tip = l["tip"]
        best, bd, bl = None, 1e18, -1.0
        for ln in grid.query(tip[0], tip[1], max(span / 60.0, 2.0)):
            dd = dist_pt_poly(tip, ln["pts"])
            ll = poly_len(ln["pts"])
            if dd < bd - 1e-9 or (abs(dd - bd) <= 1e-9 and ll > bl):
                bd, best, bl = dd, ln["layer"], ll
        if best is not None and bd <= 1.0:
            wins[best] = wins.get(best, 0) + 1

    if not wins:
        return list(fallback)
    top = max(wins.values())
    top_layer = max(wins, key=wins.get)
    base_med = med.get(top_layer, 1.0)
    keep = [k for k, n in wins.items()
            if n >= max(3, top * 0.10) and med.get(k, 0.0) >= base_med * 0.6]
    return sorted(keep) or [top_layer]


# --------------------------------------------------------------------------- #
#  sheets
# --------------------------------------------------------------------------- #

def detect_sheets(model, cfg):
    bounds = []
    mode = cfg.get('sheet_mode', 'title')

    if mode == 'title':
        ys = sorted([i['y'] for i in model.get('inserts', [])
                     if 'title' in i.get('name', '').lower()], reverse=True)
        uniq = []
        for y in ys:
            if not uniq or abs(uniq[-1] - y) > 1.0:
                uniq.append(y)
        if len(uniq) >= 2:
            for k in range(len(uniq)):
                top = float('inf') if k == 0 else (uniq[k - 1] + uniq[k]) / 2.0
                bot = float('-inf') if k == len(uniq) - 1 else (uniq[k] + uniq[k + 1]) / 2.0
                bounds.append({'name': 'شیت %d' % (len(uniq) - k), 'y0': bot, 'y1': top})

    elif mode == 'band' and cfg.get('band_height', 0) > 0:
        ys = [b['y'] for b in model.get('bubbles', [])]
        if ys:
            lo, hi = min(ys), max(ys)
            h = float(cfg['band_height'])
            n = max(1, int(round((hi - lo) / h)) + 1)
            for k in range(n):
                bounds.append({'name': 'باند %d' % (k + 1),
                               'y0': lo + k * h, 'y1': lo + (k + 1) * h})

    if not bounds:
        label = 'محدوده انتخابی' if model.get('scope') == 'pick' else 'کل نقشه'
        bounds = [{'name': label, 'y0': float('-inf'), 'y1': float('inf')}]
    return bounds


def sheet_of(bounds, y):
    for b in bounds:
        if b['y0'] <= y < b['y1']:
            return b['name']
    return bounds[-1]['name']


# --------------------------------------------------------------------------- #
#  analysis
# --------------------------------------------------------------------------- #

def analyze(model, cfg):
    mesh = 2 if int(cfg.get('mesh', 1)) == 2 else 1
    shape_map = parse_shape_map(cfg.get('shape_map', ''))
    sheets = detect_sheets(model, cfg)

    bars = model.get('bars', [])
    couplers = model.get('couplers', [])
    leaders = model.get('leaders', [])
    bubbles = model.get('bubbles', [])

    # extent -> grid cell size
    xs, ys = [], []
    for b in bars:
        for p in b['pts']:
            xs.append(p[0]); ys.append(p[1])
    for c in couplers:
        xs.append(c['x']); ys.append(c['y'])
    for l in leaders:
        xs.extend([l['tip'][0], l['end'][0]])
        ys.extend([l['tip'][1], l['end'][1]])
    span = max((max(xs) - min(xs)) if xs else 100.0,
               (max(ys) - min(ys)) if ys else 100.0, 1.0)
    cell = max(span / 220.0, 0.5)

    g_lead = Grid(cell)
    for l in leaders:
        g_lead.insert(l, l['end'][0], l['end'][1], l['end'][0], l['end'][1])

    g_bar = Grid(cell)
    for idx, b in enumerate(bars):
        b['i'] = idx
        px = [p[0] for p in b['pts']]
        py = [p[1] for p in b['pts']]
        g_bar.insert(b, min(px), min(py), max(px), max(py))

    g_cpl = Grid(cell)
    for idx, c in enumerate(couplers):
        c['i'] = idx
        g_cpl.insert(c, c['x'], c['y'], c['x'], c['y'])

    # A coupler only means something when it actually joins two bars.  Count the
    # distinct bars sitting on each symbol so a dangling one can be recognised.
    radii = sorted([b.get('r') or 0.42 for b in bubbles])
    med_r = radii[len(radii) // 2] if radii else 0.42
    cpl_tol = med_r * 0.85 * float(cfg.get('tol_scale', 1.0) or 1.0)

    cpl_bars = {}
    for c in couplers:
        hit = set()
        for bar in g_bar.query(c['x'], c['y'], cpl_tol * 2.5):
            p0, p1 = bar['pts'][0], bar['pts'][-1]
            if (dist((c['x'], c['y']), p0) < cpl_tol
                    or dist((c['x'], c['y']), p1) < cpl_tol):
                hit.add(bar['i'])
        cpl_bars[c['i']] = hit

    def opposing_pair(symbol, bar):
        """Extra check before resolving an otherwise ambiguous leader."""
        indices = cpl_bars[symbol['i']]
        if len(indices) != 2 or bar['i'] not in indices:
            return False
        centre = symbol['x'], symbol['y']
        vectors = []
        for index in indices:
            path = bars[index]['pts']
            ends = [k for k in (0, -1) if dist(centre, path[k]) < cpl_tol]
            if len(ends) != 1 or len(path) < 2:
                return False
            k = ends[0]
            first, second = path[k], path[1 if k == 0 else -2]
            length = dist(first, second)
            if length <= 1e-9 or dist(first, centre) > cpl_tol * .01:
                return False
            vectors.append(((first[0]-second[0])/length, (first[1]-second[1])/length))
        return sum(x*y for x, y in zip(*vectors)) <= -.9999

    count_one_sided = bool(cfg.get('count_one_sided', False))

    def near_lead(p, tol):
        best, bd = None, tol
        for l in g_lead.query(p[0], p[1], tol):
            d = dist(p, l['end'])
            if d < bd:
                bd, best = d, l
        return best

    def near_bar(p, tol):
        best, bd = None, tol
        for b in g_bar.query(p[0], p[1], tol):
            d = dist_pt_poly(p, b['pts'])
            if d < bd:
                bd, best = d, b
        return best

    def near_cpl(p, tol):
        best, bd = None, tol
        for c in g_cpl.query(p[0], p[1], tol):
            d = dist(p, (c['x'], c['y']))
            if d < bd:
                bd, best = d, c
        return best

    bar_owners = {}
    recs = []
    unresolved = []

    for b in bubbles:
        attrs = b.get('attrs', {})
        pos = (attrs.get('PO') or '').strip()
        shape = (attrs.get('DES3') or '').strip()
        des1 = attrs.get('DES1') or attrs.get('DES') or ''
        des2 = attrs.get('DES2') or ''

        try:
            n = int(float(attrs.get('N') or 1))
        except (TypeError, ValueError):
            n = 1
        try:
            tn = int(float(attrs.get('TN') or 1))
        except (TypeError, ValueError):
            tn = 1
        if tn <= 0:
            tn = 1
        qty = n * tn

        size = size_of(des1)
        length = len_of(des2)

        rad = b.get('r') or 0.42
        ts = float(cfg.get('tol_scale', 1.0) or 1.0)
        tol_l = rad * 2.0 * ts
        tol_b = rad * 1.2 * ts
        tol_c = rad * 0.85 * ts

        ends = None
        selected_bar = None
        lead = near_lead((b['x'], b['y']), tol_l)
        leader_candidates = [l for l in g_lead.query(b['x'], b['y'], tol_l)
                             if dist((b['x'], b['y']), l['end']) < tol_l]
        thread_ambiguous = len(leader_candidates) > 1
        if lead is None:
            # حبابی که لیدر ندارد ولی روی میله نشسته: هندسه همان میله ملاک است
            # (جلوگیری از برگشتن به قاعدهٔ شکل و ساختن سر رزوه‌های خیالی)
            own_bar = near_bar((b['x'], b['y']), rad * 4.0)
            if own_bar is not None:
                selected_bar = own_bar
                p0 = own_bar['pts'][0]
                p1 = own_bar['pts'][-1]
                c0 = near_cpl(p0, tol_c)
                c1 = near_cpl(p1, tol_c) if dist(p0, p1) > 1e-6 else None
                if c1 is c0:
                    c1 = None
                ends = 0
                for cc in (c0, c1):
                    if cc is None:
                        continue
                    if len(cpl_bars.get(cc['i'], ())) >= 2 or count_one_sided:
                        ends += 1
                bar_owners.setdefault(own_bar['i'], []).append(
                    {'pos': pos, 'size': size, 'x': b['x'], 'y': b['y'],
                     'qty': qty * mesh})
        if lead is not None:
            bar = near_bar(lead['tip'], tol_b)
            if bar is not None:
                selected_bar = bar
                p0 = bar['pts'][0]
                p1 = bar['pts'][-1]
                c0 = near_cpl(p0, tol_c)
                c1 = near_cpl(p1, tol_c) if dist(p0, p1) > 1e-6 else None
                if c1 is c0:
                    c1 = None
                ends = 0
                for cc in (c0, c1):
                    if cc is None:
                        continue
                    # a coupler with a single bar is a dangling connection: it is
                    # ignored unless the user asks to count it
                    if len(cpl_bars.get(cc['i'], ())) >= 2 or count_one_sided:
                        ends += 1
                bar_owners.setdefault(bar['i'], []).append(
                    {'pos': pos, 'size': size, 'x': b['x'], 'y': b['y'],
                     'qty': qty * mesh})

        src = 'geom'
        if ends is None:
            se = shape_ends(shape, shape_map)
            if cfg.get('use_shape', True) and se is not None:
                ends = se
                src = 'shape'
            else:
                ends = 0
                src = 'none'
                unresolved.append({'pos': pos, 'x': b['x'], 'y': b['y'],
                                   'shape': shape, 'qty': qty * mesh})

        # Thread evidence is tracked independently from the existing coupler
        # allocation. A missing symbol does not prove an end is unthreaded.
        endpoint_evidence = []
        direct_hit = False
        confirmed = 0
        if selected_bar is not None:
            anchor = lead['tip'] if lead is not None else (b['x'], b['y'])
            radius = tol_b if lead is not None else rad * 4.0
            candidates = [bar for bar in g_bar.query(anchor[0], anchor[1], radius)
                          if dist_pt_poly(anchor, bar['pts']) < radius]
            if len(candidates) > 1:
                # A leader can end on one bar while a parallel bar is also inside
                # the search radius. Keep crossings and near-coincident bars open.
                direct_hit = (lead is not None and len(leader_candidates) == 1
                              and dist_pt_poly(anchor, selected_bar['pts']) <= rad * .01
                              and all(other is selected_bar or
                                      dist_pt_poly(anchor, other['pts']) > rad * .5
                                      for other in candidates))
                thread_ambiguous = thread_ambiguous or not direct_hit
        if selected_bar is not None and not thread_ambiguous:
            points = [selected_bar['pts'][0], selected_bar['pts'][-1]]
            seen_couplers = set()
            for point in points:
                nearby = [c for c in g_cpl.query(point[0], point[1], tol_c)
                          if dist(point, (c['x'], c['y'])) < tol_c]
                symbol = nearby[0] if len(nearby) == 1 else None
                if len(nearby) > 1:
                    endpoint_evidence.append('ambiguous')
                elif symbol is None:
                    endpoint_evidence.append('unknown')
                elif symbol['i'] in seen_couplers:
                    endpoint_evidence.append('unknown')
                elif direct_hit and not opposing_pair(symbol, selected_bar):
                    endpoint_evidence.append('ambiguous')
                elif (selected_bar['i'] in cpl_bars.get(symbol['i'], ()) and
                      len(cpl_bars[symbol['i']]) >= 2):
                    seen_couplers.add(symbol['i'])
                    confirmed += 1
                    endpoint_evidence.append('connected')
                else:
                    seen_couplers.add(symbol['i'])
                    endpoint_evidence.append('one-sided')
        else:
            endpoint_evidence = ['ambiguous', 'ambiguous'] if thread_ambiguous else ['unknown', 'unknown']
        expected = shape_ends(shape, shape_map) if cfg.get('use_shape', True) else None
        possible = 2 if expected is None else max(0, min(2, int(expected)))
        if expected is not None and confirmed > possible:
            confirmed = 0
            endpoint_evidence = ['shape-conflict', 'shape-conflict']
        # The shape determines the maximum simple ends, not which end is cut
        # short or anchored. Never discard a directly observed connection.
        uncertain = max(max(0, possible - confirmed), endpoint_evidence.count('one-sided') + endpoint_evidence.count('ambiguous'))
        if 'shape-conflict' in endpoint_evidence:
            uncertain = 2
        if thread_ambiguous:
            uncertain = 2 - confirmed
            # A configured closed shape has no simple ends. Ambiguous bar
            # identity alone cannot create two potential threads. Retain the
            # conflict for review if any candidate actually touches a symbol.
            if (possible == 0 and selected_bar is not None and len(leader_candidates) == 1
                    and not any(near_cpl(point, tol_c) for candidate in candidates
                                for point in (candidate['pts'][0], candidate['pts'][-1]))):
                uncertain = 0
        uncertain = min(2 - confirmed, uncertain)
        recs.append({
            'pos': pos, 'size': size, 'shape': shape, 'len': length,
            'qty': qty, 'ends': ends, 'src': src,
            'x': b['x'], 'y': b['y'],
            'sheet': sheet_of(sheets, b['y']),
            'pieces': qty * mesh,
            'ends_total': qty * ends * mesh,
            'thread_confirmed': confirmed,
            'thread_unknown': uncertain,
            'thread_evidence': endpoint_evidence,
            'thread_bar': selected_bar['pts'] if selected_bar else None,
        })

    # ---- group by mark ----
    mark_map = {}
    order = []
    for r in recs:
        key = mark_key(r['pos'], r['size'])
        m = mark_map.get(key)
        if m is None:
            m = {'pos': r['pos'] or '—', 'key': key, 'size': None, 'shape': '', 'len': None,
                 'length_total': 0.0, 'length_mixed': False, 'length_missing': False,
                 'pieces': 0, 'e0': 0, 'e1': 0, 'e2': 0, 'ends': 0,
                 'src_geom': 0, 'src_shape': 0, 'src_none': 0,
                 'sheets': []}
            mark_map[key] = m
            order.append(key)
        if m['size'] is None and r['size'] is not None:
            m['size'] = r['size']
        if not m['shape'] and r['shape']:
            m['shape'] = r['shape']
        if r['len'] is None:
            m['length_missing'] = True
        else:
            if m['len'] is None:
                m['len'] = r['len']
            elif not math.isclose(m['len'], r['len'], rel_tol=1e-9, abs_tol=1e-9):
                m['length_mixed'] = True
            m['length_total'] += r['len'] * r['pieces']
        m['pieces'] += r['pieces']
        m['ends'] += r['ends_total']
        if r['ends'] == 0:
            m['e0'] += r['pieces']
        elif r['ends'] == 1:
            m['e1'] += r['pieces']
        else:
            m['e2'] += r['pieces']
        if r['src'] == 'geom':
            m['src_geom'] += 1
        elif r['src'] == 'shape':
            m['src_shape'] += 1
        else:
            m['src_none'] += 1
        if r['sheet'] not in m['sheets']:
            m['sheets'].append(r['sheet'])

    marks = list(mark_map.values())

    # --- distinct coupler count -------------------------------------------------
    # every coupler symbol is credited once, to the bubble nearest to it, and is
    # worth that bubble's piece count (one coupler per bar of the group)
    # which bar ends carry a coupler -> a coupler is "end" when one of its bars
    # has nothing on the far end (that is where the run starts / finishes)
    bar_ends = {}
    for c in couplers:
        for bi in cpl_bars.get(c['i'], ()):
            bar = bars[bi]
            p0, p1 = bar['pts'][0], bar['pts'][-1]
            d0 = dist((c['x'], c['y']), p0)
            d1 = dist((c['x'], c['y']), p1)
            slot = 0 if d0 <= d1 else 1
            bar_ends.setdefault(bi, {0: False, 1: False})[slot] = True

    # «کوپلر انتهایی» جای خم ابتدای میلگرد عمودی می‌نشیند (ریشه ستون یا دیوار).
    # در فونداسیون و تیر چنین خمی وجود ندارد، پس همه کوپلرها میانی‌اند.
    element = element_key(cfg.get('element'))
    rules = element_rules(element, cfg)
    end_allowed = bool(rules['end'])
    geom_w = float(rules.get('geom', 0.0) or 0.0)

    def cpl_is_end(c):
        if not end_allowed:
            return False
        # اگر کاربر بلوک انتهایی/میانی را در تنظیمات معرفی کرده باشد، همان ملاک است
        k = c.get('kind')
        if k in ('end', 'mid'):
            return k == 'end'
        bs = list(cpl_bars.get(c['i'], ()))
        if len(bs) < 2:
            return True
        for bi in bs[:2]:
            bar = bars[bi]
            p0, p1 = bar['pts'][0], bar['pts'][-1]
            d0 = dist((c['x'], c['y']), p0)
            d1 = dist((c['x'], c['y']), p1)
            slot = 0 if d0 <= d1 else 1
            if not bar_ends.get(bi, {0: False, 1: False}).get(1 - slot, False):
                return True
        return False

    # هر نماد کوپلر یک کوپلر است، به‌اندازه‌ی تعداد میلگردِ مارکی که به آن
    # کوپلر «تعمیم» داده شده (N × TN).  صاحب نماد اول از روی میله‌ای که نماد
    # روی سرش نشسته پیدا می‌شود؛ اگر نماد به هیچ میله‌ای نچسبد (مثل جزئیات
    # تیپ)، نزدیک‌ترین حبابِ همان محدوده صاحبش می‌شود.
    g_rec = Grid(cell)
    for r in recs:
        g_rec.insert(r, r['x'], r['y'], r['x'], r['y'])

    def nearest_rec(p, tol):
        best, bd = None, tol
        for r in g_rec.query(p[0], p[1], tol):
            dd = dist(p, (r['x'], r['y']))
            if dd < bd:
                bd, best = dd, r
        return best

    # هر لیدر مالِ حبابی است که انتهایش روی آن نشسته؛ برای نمادهایی که به
    # هیچ میله‌ای نمی‌چسبند (جزئیات تیپ) همان لیدرِ اشاره‌کننده به نماد ملاک است
    lead_owner = {}
    for l in leaders:
        r = nearest_rec(l['end'], med_r * 6.0)
        if r is not None:
            lead_owner[id(l)] = r

    g_tip = Grid(cell)
    for l in leaders:
        if id(l) in lead_owner:
            g_tip.insert(l, l['tip'][0], l['tip'][1], l['tip'][0], l['tip'][1])

    # روش قدیمی BBS: هر شاخه روی دو سرش چند کوپلر دارد (۰ تا ۲) و در تعداد
    # همان مارک ضرب می‌شود — برای وقتی که فقط یک شاخه را می‌خواهیم بشماریم.
    bar_cpl = {}
    for c in couplers:
        for bi in cpl_bars.get(c['i'], ()):
            bar_cpl[bi] = bar_cpl.get(bi, 0) + 1
    perbar_pos = {}
    for bi, owners in bar_owners.items():
        n = min(2, bar_cpl.get(bi, 0))
        if not n:
            continue
        for o in owners:
            k = mark_key(o['pos'], o['size'])
            perbar_pos[k] = max(perbar_pos.get(k, 0), n)

    uniq = {}
    uniq_end = {}
    uniq_mid = {}
    raw = {}
    loose = 0
    for c in couplers:
        # only bubbles whose bar actually touches this symbol may own it, so a
        # mark without couplers can never receive one
        # قاعدهٔ نسخهٔ LISP: کوپلر بین دو میلگرد مشترک است، پس مقدارش بین
        # طرف‌هایی که واقعاً در برداشت هستند تقسیم می‌شود —
        #   هر دو طرف موجود  → نصف برای هر طرف (جمع کل دقیق می‌ماند)
        #   فقط یک طرف      → تمام مقدار برای همان طرف (۴۵ شاخه → ۴۵)
        sides = {}
        for bi in cpl_bars.get(c['i'], ()):
            own = bar_owners.get(bi) or []
            if not own:
                continue
            o = min(own, key=lambda o: (o['x'] - c['x']) ** 2 + (o['y'] - c['y']) ** 2)
            k = mark_key(o['pos'], o['size'])
            sides[k] = max(sides.get(k, 0), o['qty'])
        if not sides:
            near_l, bd = None, med_r * 12.0
            for l in g_tip.query(c['x'], c['y'], med_r * 12.0):
                dd = dist((c['x'], c['y']), l['tip'])
                if dd < bd:
                    bd, near_l = dd, l
            if near_l is None:
                continue
            near = lead_owner[id(near_l)]
            sides[mark_key(near['pos'], near['size'])] = near['pieces']
            loose += 1

        # تقویتی فونداسیون: طبق قرار قبلی فقط «کمترِ دو طرف» (بدون تقسیم)
        if element == 'foundation_retro' and len(sides) > 1:
            k = min(sides, key=lambda kk: sides[kk])
            sides = {k: sides[k]}

        share = 1.0 / len(sides)
        end_side = cpl_is_end(c)
        for k, q in sides.items():
            add = q * share
            uniq[k] = uniq.get(k, 0) + add
            raw[k] = raw.get(k, 0) + 1
            if end_side:
                uniq_end[k] = uniq_end.get(k, 0) + add
            else:
                uniq_mid[k] = uniq_mid.get(k, 0) + add

    mode = cfg.get('coupler_mode', 'symbols')
    if mode in ('distinct', 'raw'):   # نام‌های قدیمی؛ «واحد یکتا» حذف شد
        mode = 'symbols'
    # تقویتی فونداسیون فقط با روش نمادها (کمترِ دو طرف) حساب می‌شود
    if element == 'foundation_retro':
        mode = 'symbols'
    for m in marks:
        m['couplers_ends'] = int(math.ceil(m['ends'] / 2.0))
        m['couplers_uniq'] = int(round(uniq.get(m.get('key', m['pos']), 0)))
        m['couplers_symbols'] = m['couplers_uniq']
        m['couplers_raw'] = int(raw.get(m.get('key', m['pos']), 0))
        m['cpl_per_bar'] = int(perbar_pos.get(m.get('key', m['pos']), 0))
        m['couplers_perbar'] = int(m['cpl_per_bar'] * m['pieces'])
        base = m['couplers_symbols'] if mode == 'symbols' else m['couplers_ends']
        # تخمین هندسی سر رزوه: هر کوپلر میانی دو سر و هر کوپلر انتهایی یک سر
        m['ends_attr'] = int(m['ends'])
        m['ends_geo'] = int(2 * uniq_mid.get(m['key'], 0) + uniq_end.get(m['key'], 0))
        if geom_w > 0 and mode == 'ends':
            m['ends'] = int(round((1 - geom_w) * m['ends_attr'] + geom_w * m['ends_geo']))
            m['couplers'] = int(round((1 - geom_w) * base + geom_w * m['couplers_uniq']))
            m['conflict'] = abs(m['ends_attr'] - m['ends_geo']) >= 2
        else:
            m['couplers'] = base
            m['conflict'] = False
        if end_allowed:
            m['cpl_end'] = int(round(uniq_end.get(m.get('key', m['pos']), 0)))
            m['cpl_mid'] = max(0, m['couplers_uniq'] - m['cpl_end'])
        else:
            # every coupler of a foundation bar is a middle splice, so the
            # middle column simply mirrors the coupler column of that row
            m['cpl_end'] = 0
            m['cpl_mid'] = m['couplers']
        m['src'] = 'none' if m['src_none'] else ('shape' if m['src_shape'] else 'geom')

    # رُند نهایی با حفظ جمع کل (وگرنه تقسیم/رُندِ هر مارک، جمع را چند واحد بالا می‌برد)
    uniq_r = round_keep_total(uniq)
    end_r = round_keep_total(uniq_end)
    half_r = round_keep_total({m['key']: m['ends'] / 2.0 for m in marks})
    for m in marks:
        k = m.get('key', m['pos'])
        m['couplers_uniq'] = int(uniq_r.get(k, 0))
        m['couplers_symbols'] = m['couplers_uniq']
        m['couplers_ends'] = int(half_r.get(k, 0))
        if mode == 'symbols':
            m['couplers'] = m['couplers_uniq']
        else:
            m['couplers'] = m['couplers_ends']
        if end_allowed:
            m['cpl_end'] = int(end_r.get(k, 0))
            m['cpl_mid'] = max(0, m['couplers_uniq'] - m['cpl_end'])
        else:
            m['cpl_end'] = 0
            m['cpl_mid'] = m['couplers']

    def sort_key(m):
        try:
            return (0, int(m['pos']), '')
        except (TypeError, ValueError):
            return (1, 0, str(m['pos']))

    marks.sort(key=sort_key)

    # ---- by size ----
    size_map = {}
    for m in marks:
        key = m['size'] if m['size'] is not None else '?'
        s = size_map.get(key)
        if s is None:
            s = {'size': m['size'], 'pieces': 0, 'e0': 0, 'e1': 0, 'e2': 0,
                 'ends': 0, 'marks': 0, 'length': 0}
            size_map[key] = s
        s['pieces'] += m['pieces']
        s['e0'] += m['e0']
        s['e1'] += m['e1']
        s['e2'] += m['e2']
        s['ends'] += m['ends']
        s['marks'] += 1
        s['length'] += m['length_total']

    sizes = sorted(size_map.values(),
                   key=lambda s: (1, 0) if s['size'] is None else (0, s['size']))
    for s in sizes:
        s['couplers'] = int(math.ceil(s['ends'] / 2.0))
        s['length'] = round(s['length'])

    totals = {'pieces': 0, 'e0': 0, 'e1': 0, 'e2': 0, 'ends': 0,
              'length': 0, 'marks': len(marks), 'couplers_uniq': 0}
    for s in sizes:
        for k in ('pieces', 'e0', 'e1', 'e2', 'ends', 'length'):
            totals[k] += s[k]
    totals['couplers_ends'] = sum(m['couplers_ends'] for m in marks)
    totals['couplers_uniq'] = sum(m['couplers_uniq'] for m in marks)
    totals['cpl_end'] = sum(m['cpl_end'] for m in marks)
    totals['cpl_mid'] = sum(m['cpl_mid'] for m in marks)
    totals['couplers_symbols'] = totals['couplers_uniq']
    totals['couplers_perbar'] = sum(m['couplers_perbar'] for m in marks)
    totals['couplers_raw'] = sum(m['couplers_raw'] for m in marks)
    totals['couplers'] = sum(m['couplers'] for m in marks)
    if not end_allowed:
        totals['cpl_end'] = 0
        totals['cpl_mid'] = totals['couplers']
    for s in sizes:
        s['cpl_end'] = sum(m['cpl_end'] for m in marks if m['size'] == s['size'])
        s['cpl_mid'] = sum(m['cpl_mid'] for m in marks if m['size'] == s['size'])
        s['couplers'] = sum(m['couplers'] for m in marks if m['size'] == s['size'])
        if not end_allowed:
            s['cpl_end'] = 0
            s['cpl_mid'] = s['couplers']

    # فونداسیون تقویتی: عدد نهایی از آمیختن اتریبیوت و هندسه می‌آید، پس جدول
    # سایز هم باید از همان جمع مارک‌ها ساخته شود تا با ریز مارک‌ها یکی باشد.
    if geom_w > 0:
        for s in sizes:
            s['couplers'] = sum(m['couplers'] for m in marks if m['size'] == s['size'])
            s['ends'] = sum(m['ends'] for m in marks if m['size'] == s['size'])
            if not end_allowed:
                s['cpl_mid'] = s['couplers']
        totals['ends'] = sum(s['ends'] for s in sizes)
        totals['couplers'] = sum(m['couplers'] for m in marks)
        if not end_allowed:
            totals['cpl_mid'] = totals['couplers']

    # ---- coupler list ----
    cpl_rows = []
    for idx, c in enumerate(couplers):
        owner = None
        for b in g_bar.query(c['x'], c['y'], 0.9):
            p0, p1 = b['pts'][0], b['pts'][-1]
            if dist((c['x'], c['y']), p0) < 0.6 or dist((c['x'], c['y']), p1) < 0.6:
                own = bar_owners.get(b['i'])
                if own:
                    owner = own[0]
                    break
        cpl_rows.append({
            'i': idx + 1, 'x': c['x'], 'y': c['y'],
            'size': owner['size'] if owner else None,
            'pos': owner['pos'] if owner else '',
            'sheet': sheet_of(sheets, c['y']),
            'sides': len(cpl_bars.get(c['i'], ())),
            'kind': 'انتهایی' if cpl_is_end(c) else 'میانی',
        })

    # ---- per sheet ----
    sheet_rows = [{'name': s['name'], 'pieces': 0, 'ends': 0, 'marks': 0,
                   'e0': 0, 'e1': 0, 'e2': 0, 'couplers': 0} for s in sheets]
    by_name = {s['name']: s for s in sheet_rows}
    for m in marks:
        for sn in m['sheets']:
            if sn in by_name:
                by_name[sn]['marks'] += 1
    for r in recs:
        s = by_name.get(r['sheet'])
        if not s:
            continue
        s['pieces'] += r['pieces']
        s['ends'] += r['ends_total']
        if r['ends'] == 0:
            s['e0'] += r['pieces']
        elif r['ends'] == 1:
            s['e1'] += r['pieces']
        else:
            s['e2'] += r['pieces']
    for s in sheet_rows:
        s['couplers'] = int(math.ceil(s['ends'] / 2.0))

    # Recompute thread results without changing any of the coupler allocation
    # calculated above. Uncertain ends are not silently treated as threaded.
    for m in marks:
        m.update(ends=0, e0=0, e1=0, e2=0, thread_unknown=0, uncertain_pieces=0)
    for s in sizes:
        s.update(ends=0, e0=0, e1=0, e2=0, thread_unknown=0, uncertain_pieces=0)
    for s in sheet_rows:
        s.update(ends=0, e0=0, e1=0, e2=0, thread_unknown=0, uncertain_pieces=0)
    thread_review = []
    for r in recs:
        m = mark_map[mark_key(r['pos'], r['size'])]
        s = size_map[r['size'] if r['size'] is not None else '?']
        sheet = by_name.get(r['sheet'])
        targets = [m, s] + ([sheet] if sheet is not None else [])
        confirmed = r['thread_confirmed']
        unknown = r['thread_unknown']
        for target in targets:
            target['ends'] += confirmed * r['pieces']
            target['thread_unknown'] += unknown * r['pieces']
            if unknown:
                target['uncertain_pieces'] += r['pieces']
            else:
                target['e%d' % confirmed] += r['pieces']
        if unknown:
            thread_review.append({
                'pos': r['pos'], 'size': r['size'], 'shape': r['shape'],
                'pieces': r['pieces'], 'confirmed': confirmed, 'unknown': unknown,
                'x': r['x'], 'y': r['y'], 'sheet': r['sheet'],
                'evidence': r['thread_evidence'], 'bar': r['thread_bar'],
            })
    for name in ('ends', 'e0', 'e1', 'e2', 'thread_unknown', 'uncertain_pieces'):
        totals[name] = sum(s[name] for s in sizes)

    one_sided = [{'x': c['x'], 'y': c['y'], 'sheet': sheet_of(sheets, c['y'])}
                 for c in couplers if len(cpl_bars.get(c['i'], ())) == 1]
    orphan = [c for c in couplers if not cpl_bars.get(c['i'])]

    return {
        'element': element,
        'element_label': element_label(element),
        'end_allowed': end_allowed,
        'geom_bias': geom_w,
        'conflicts': sum(1 for m in marks if m.get('conflict')),
        'marks': marks,
        'one_sided': one_sided,
        'orphan_couplers': len(orphan),
        'sizes': sizes,
        'totals': totals,
        'couplers': cpl_rows,
        'unresolved': unresolved,
        'thread_review': thread_review,
        'sheets': sheet_rows,
        'multi_sheet': len(sheet_rows) > 1,
        'counts': {
            'bubbles': len(bubbles),
            'couplers': len(couplers),
            'bars': len(bars),
            'leaders': len(leaders),
        },
    }


def review_threads(result, row, count):
    """Override one callout in the current report. A new extraction starts clean."""
    if not any(candidate is row for candidate in result['thread_review']):
        raise ValueError('ردیف متعلق به گزارش جاری نیست.')
    original = row.get('observed', row['confirmed'])
    if count is not None and (type(count) is not int or count < original or count > 2):
        raise ValueError('تعداد باید بین تعداد اتصال‌های قطعی و دو باشد.')
    mark = next(m for m in result['marks'] if m['key'] == mark_key(row['pos'], row['size']))
    size = next(s for s in result['sizes'] if s['size'] == row['size'])
    sheet = next((s for s in result['sheets'] if s['name'] == row['sheet']), None)
    targets = [mark, size, result['totals']] + ([sheet] if sheet is not None else [])
    pieces = row['pieces']
    uncertain = row.get('unresolved_count', row['unknown'])
    ends, unknown = (original, uncertain) if count is None else (count, 0)
    for target in targets:
        target['ends'] += (ends - row['confirmed']) * pieces
        target['thread_unknown'] += (unknown - row['unknown']) * pieces
        if row['unknown']:
            target['uncertain_pieces'] -= pieces
        else:
            target['e%d' % row['confirmed']] -= pieces
        if unknown:
            target['uncertain_pieces'] += pieces
        else:
            target['e%d' % ends] += pieces
    row.update(observed=original, unresolved_count=uncertain, confirmed=ends,
               unknown=unknown, reviewed=count is not None)
    mark['reviewed'] = any(r.get('reviewed') and mark_key(r['pos'], r['size']) == mark['key']
                           for r in result['thread_review'])
