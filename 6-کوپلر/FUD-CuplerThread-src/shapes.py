# -*- coding: utf-8 -*-
"""Coupler shape library.

The user introduces the coupler symbol once (picked in AutoCAD or taken from a
block), the geometry is stored next to the executable and drawn as a preview.
The preview is what the app shows in the settings and in the coupler list, so
reading the geometry of a drawing never depends on guessing the shape.
"""

import json
import os
import sys

from PySide6.QtCore import QPointF, QRectF, Qt
from PySide6.QtGui import QColor, QFont, QPainter, QPen, QPixmap

KINDS = ('end', 'mid')
TITLES = {'end': 'کوپلر انتهایی', 'mid': 'کوپلر میانی'}
LINE = '#7dd3fc'
LINE_SOFT = '#38bdf8'


def app_dir():
    if getattr(sys, 'frozen', False):
        return os.path.dirname(sys.executable)
    return os.path.dirname(os.path.abspath(__file__))


def data_dir():
    """Next to the exe (portable); falls back to %APPDATA% if not writable."""
    profile = os.environ.get('DM_COUPLER_PROFILE')
    if profile:
        os.makedirs(profile, exist_ok=True)
        return os.path.abspath(profile)
    d = app_dir()
    try:
        probe = os.path.join(d, '.fud_probe')
        with open(probe, 'w', encoding='utf-8') as fh:
            fh.write('1')
        os.remove(probe)
        return d
    except Exception:
        base = os.environ.get('APPDATA') or os.path.expanduser('~')
        d = os.path.join(base, 'FUD', 'CuplerThread')
        try:
            os.makedirs(d, exist_ok=True)
        except Exception:
            pass
        return d


def json_path():
    return os.path.join(data_dir(), 'coupler_shapes.json')


def load():
    try:
        path = json_path()
        if os.environ.get('DM_COUPLER_PROFILE') and not os.path.exists(path):
            for folder in (os.path.dirname(app_dir()), app_dir(),
                           os.path.join(os.getenv('APPDATA', ''), 'FUD', 'CuplerThread')):
                candidate = os.path.join(folder, 'coupler_shapes.json')
                if os.path.isfile(candidate):
                    path = candidate
                    break
        with open(path, 'r', encoding='utf-8') as fh:
            data = json.load(fh)
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def save(data):
    try:
        with open(json_path(), 'w', encoding='utf-8') as fh:
            json.dump(data, fh, ensure_ascii=False, indent=1)
        return True
    except Exception:
        return False


# --------------------------------------------------------------------------- #
#  drawing
# --------------------------------------------------------------------------- #

def _bounds(shape):
    bb = shape.get('bbox')
    if not bb or len(bb) < 4:
        ents = shape.get('ents') or []
        xs, ys = [], []
        for g in ents:
            t = g.get('t')
            if t in ('line', 'box'):
                xs += [g['a'][0], g['b'][0]]
                ys += [g['a'][1], g['b'][1]]
            elif t == 'poly':
                for p in g.get('pts') or []:
                    xs.append(p[0])
                    ys.append(p[1])
            elif t in ('circle', 'arc'):
                xs += [g['c'][0] - g['r'], g['c'][0] + g['r']]
                ys += [g['c'][1] - g['r'], g['c'][1] + g['r']]
        bb = [min(xs), min(ys), max(xs), max(ys)] if xs else [0, 0, 1, 1]
    x0, y0, x1, y1 = [float(v) for v in bb[:4]]
    if x1 - x0 < 1e-9:
        x0, x1 = x0 - 0.5, x1 + 0.5
    if y1 - y0 < 1e-9:
        y0, y1 = y0 - 0.5, y1 + 0.5
    return x0, y0, x1, y1


def image_pixmap(rec):
    """The screenshot the user attached to this shape, if any."""
    fn = (rec or {}).get('image')
    if not fn:
        return None
    path = fn if os.path.isabs(fn) else os.path.join(data_dir(), fn)
    pm = QPixmap(path)
    return pm if not pm.isNull() else None


def render(shape, w=300, h=170, pad=None, tint=None, bg=None, dpr=3):
    """Draw a shape dict (as produced by acad.shape_from_block) into a pixmap.

    Rendered at `dpr` times the requested size so the preview stays sharp on
    high-dpi screens, and fitted with a real margin so nothing is cropped.
    """
    W, H = int(w), int(h)
    pm = QPixmap(W * dpr, H * dpr)
    pm.setDevicePixelRatio(dpr)
    pm.fill(QColor(bg) if bg else Qt.transparent)

    shot = image_pixmap(shape)
    if shot is not None:
        p = QPainter(pm)
        p.setRenderHint(QPainter.SmoothPixmapTransform, True)
        scaled = shot.scaled(int(W * dpr), int(H * dpr), Qt.KeepAspectRatio,
                             Qt.SmoothTransformation)
        sw, sh = scaled.width() / float(dpr), scaled.height() / float(dpr)
        p.drawPixmap(QPointF((W - sw) / 2.0, (H - sh) / 2.0), scaled)
        p.end()
        return pm

    if not shape or not (shape.get('ents') or []):
        p = QPainter(pm)
        p.setRenderHint(QPainter.Antialiasing, True)
        pen = QPen(QColor('#2c3648'))
        pen.setStyle(Qt.DashLine)
        pen.setWidthF(1.2)
        p.setPen(pen)
        p.drawRoundedRect(QRectF(4, 4, W - 8, H - 8), 10, 10)
        p.setPen(QColor('#4b5a72'))
        p.setFont(QFont('Segoe UI', 9))
        p.drawText(QRectF(0, 0, W, H), Qt.AlignCenter, 'شکلی معرفی نشده')
        p.end()
        return pm

    x0, y0, x1, y1 = _bounds(shape)
    bw, bh = (x1 - x0), (y1 - y0)
    if pad is None:
        pad = max(4.0, min(W, H) * 0.10)
    s = min((W - 2 * pad) / bw, (H - 2 * pad) / bh)
    ox = (W - bw * s) / 2.0
    oy = (H - bh * s) / 2.0

    def T(x, y):
        return QPointF(ox + (x - x0) * s, H - oy - (y - y0) * s)

    p = QPainter(pm)
    p.setRenderHint(QPainter.Antialiasing, True)
    pen = QPen(QColor(tint or LINE))
    pen.setWidthF(max(1.6, min(W, H) / 78.0))
    pen.setCapStyle(Qt.RoundCap)
    pen.setJoinStyle(Qt.RoundJoin)
    p.setPen(pen)
    p.setBrush(Qt.NoBrush)

    for g in shape.get('ents') or []:
        t = g.get('t')
        if t == 'line':
            p.drawLine(T(g['a'][0], g['a'][1]), T(g['b'][0], g['b'][1]))
        elif t == 'poly':
            pts = [T(q[0], q[1]) for q in g.get('pts') or []]
            if len(pts) >= 2:
                if g.get('closed'):
                    p.drawPolygon(pts)
                else:
                    p.drawPolyline(pts)
        elif t == 'circle':
            c = T(g['c'][0], g['c'][1])
            r = g['r'] * s
            p.drawEllipse(c, r, r)
        elif t == 'arc':
            c = T(g['c'][0], g['c'][1])
            r = g['r'] * s
            rect = QRectF(c.x() - r, c.y() - r, 2 * r, 2 * r)
            a0 = float(g.get('a0') or 0.0)
            a1 = float(g.get('a1') or 0.0)
            sweep = a1 - a0
            while sweep <= 0:
                sweep += 360.0
            p.drawArc(rect, int(round(a0 * 16)), int(round(sweep * 16)))
        elif t == 'box':
            a = T(g['a'][0], g['a'][1])
            b = T(g['b'][0], g['b'][1])
            p.drawRect(QRectF(min(a.x(), b.x()), min(a.y(), b.y()),
                              abs(b.x() - a.x()), abs(b.y() - a.y())))
    p.end()
    return pm


def store_image(kind, image):
    """Attach a screenshot to the shape (kept alongside the geometry)."""
    data = load()
    rec = dict(data.get(kind) or {})
    fn = 'shape_%s.png' % kind
    pm = image if isinstance(image, QPixmap) else QPixmap(image)
    try:
        if not pm.isNull() and pm.save(os.path.join(data_dir(), fn), 'PNG'):
            rec['image'] = fn
    except Exception:
        pass
    rec['source'] = 'image'
    data[kind] = rec
    save(data)
    return rec


def store(kind, shape):
    """Persist the shape and its preview; returns the stored record."""
    data = load()
    rec = dict(shape or {})
    try:
        pm = render(rec, 480, 280, dpr=2)
        fn = 'shape_%s.png' % kind
        if pm.save(os.path.join(data_dir(), fn), 'PNG'):
            rec['png'] = fn
    except Exception:
        pass
    data[kind] = rec
    save(data)
    return rec


def clear(kind):
    data = load()
    data.pop(kind, None)
    save(data)
    return data


def pixmap(rec, w=300, h=170, tint=None, bg=None):
    return render(rec or {}, w, h, tint=tint, bg=bg)


def icon(rec, w=46, h=26):
    return render(rec or {}, w, h, pad=2)
