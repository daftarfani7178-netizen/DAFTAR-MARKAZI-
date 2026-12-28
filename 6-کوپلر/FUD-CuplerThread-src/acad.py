# -*- coding: utf-8 -*-
"""AutoCAD COM bridge.

Everything here runs inside a worker thread, so every call re-connects to the
running AutoCAD instance from that thread's own COM apartment.
"""

import math
import os
import time

import engine
import pythoncom
import win32com.client as win32
from win32com.client import VARIANT, dynamic

RPC_E_CALL_REJECTED = -2147418111
RPC_E_SERVERCALL_RETRYLATER = -2147417846
MK_E_UNAVAILABLE = -2147221021

ACAD_PROGID = "AutoCAD.Application"


class AcadError(Exception):
    pass


STATS = {'calls': 0, 'attr': 0, 'com': 0}


def _retry(fn, tries=90, delay=0.1):
    """AutoCAD answers RPC_E_CALL_REJECTED while it is busy.  Late binding hides
    that behind an AttributeError ('<unknown>.Count'), so both are retried."""
    last = None
    STATS['calls'] += 1
    for _ in range(tries):
        try:
            return fn()
        except pythoncom.com_error as exc:
            STATS['com'] += 1
            last = exc
            if exc.hresult in (RPC_E_CALL_REJECTED, RPC_E_SERVERCALL_RETRYLATER):
                time.sleep(delay)
                continue
            raise
        except AttributeError as exc:
            STATS['attr'] += 1
            last = exc
            if str(exc).startswith("<unknown>."):
                time.sleep(delay)
                continue
            raise
    raise AcadError("اتوکد پاسخ نداد (مشغول است). یک بار دیگر تلاش کنید.") from last


def _dyn(obj):
    """Re-wrap a typelib object as a late-bound one, so entity specific
    properties (InsertionPoint, Coordinates, ...) are reachable."""
    try:
        return dynamic.Dispatch(obj._oleobj_)
    except Exception:
        return obj


def _wrap(raw):
    """Always late-bound: the generated typelib wrapper types every entity as
    IAcadEntity, which hides InsertionPoint / Coordinates / GetAttributes."""
    try:
        if not isinstance(raw, dynamic.CDispatch):
            try:
                raw = raw.QueryInterface(pythoncom.IID_IDispatch)
            except Exception:
                pass
        return dynamic.Dispatch(raw)
    except Exception:
        return raw


def get_app(launch=False):
    try:
        raw = _retry(lambda: pythoncom.GetActiveObject(ACAD_PROGID))
        return _wrap(raw)
    except pythoncom.com_error as exc:
        if exc.hresult != MK_E_UNAVAILABLE:
            raise
        if not launch:
            raise AcadError("اتوکد باز نیست. اول اتوکد را باز کنید.") from exc
        clsid = pythoncom.CLSIDFromProgID(ACAD_PROGID)
        raw = _retry(lambda: pythoncom.CoCreateInstance(
            clsid, None, pythoncom.CLSCTX_LOCAL_SERVER, pythoncom.IID_IDispatch))
        return _wrap(raw)


def list_documents(app):
    try:
        docs = _retry(lambda: app.Documents)
        n = _retry(lambda: docs.Count)
    except Exception:
        return []
    out = []
    for i in range(n):
        try:
            d = _retry(lambda i=i: docs.Item(i))
            out.append(_retry(lambda d=d: d.Name))
        except Exception:
            pass
    return out


def active_document_name(app):
    try:
        return _retry(lambda: app.ActiveDocument.Name)
    except Exception:
        return None


# --------------------------------------------------------------------------- #
#  selection sets
# --------------------------------------------------------------------------- #

def _selection(doc, name, types, values):
    try:
        doc.SelectionSets.Item(name).Delete()
    except Exception:
        pass
    ss = _retry(lambda: doc.SelectionSets.Add(name))
    # the filter has to arrive as a SAFEARRAY of shorts / variants, a plain
    # python list is rejected with "Invalid argument FilterType"
    ftype = VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_I2, list(types))
    fdata = VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_VARIANT, list(values))
    try:
        _retry(lambda: ss.Select(5, None, None, ftype, fdata))
    except Exception:
        try:
            ss.Delete()
        except Exception:
            pass
        raise
    return ss


def _drop(doc, name):
    try:
        doc.SelectionSets.Item(name).Delete()
    except Exception:
        pass


def _insert_point(ent):
    p = _retry(lambda: ent.InsertionPoint)
    return float(p[0]), float(p[1])


def _flat_coords(ent):
    c = _retry(lambda: ent.Coordinates)
    return [float(v) for v in c]


# --------------------------------------------------------------------------- #
#  model extraction
# --------------------------------------------------------------------------- #

def _find_doc(app, name):
    """Pick a document by name using numeric indexing (name lookup is flaky
    through late binding on some AutoCAD builds)."""
    if name:
        docs = _retry(lambda: app.Documents)
        n = _retry(lambda: docs.Count)
        for i in range(n):
            d = _retry(lambda i=i: docs.Item(i))
            try:
                if _retry(lambda d=d: d.Name) == name:
                    return d
            except Exception:
                continue
    return _retry(lambda: app.ActiveDocument)



def _bubble_radius(doc, block_name):
    """Radius of the circle inside the bubble block (unscaled)."""
    base_r = 3.0
    try:
        blk = _retry(lambda: doc.Blocks.Item(block_name))
        cnt = _retry(lambda: blk.Count)
        for i in range(cnt):
            e = _dyn(_retry(lambda i=i: blk.Item(i)))
            try:
                if _retry(lambda e=e: e.EntityName) == "AcDbCircle":
                    base_r = float(_retry(lambda e=e: e.Radius))
                    break
            except Exception:
                continue
    except Exception:
        pass
    return base_r


def _read_attrs(ent, ss=None, i=None):
    """Attribute tag/value map, with one retry on a fresh entity reference."""
    for attempt in range(2):
        try:
            attrs = {}
            for a in _retry(lambda: ent.GetAttributes()):
                tag = str(_retry(lambda a=a: a.TagString) or "").strip().upper()
                val = str(_retry(lambda a=a: a.TextString) or "").strip()
                attrs[tag] = val
            if attrs:
                return attrs
        except Exception:
            pass
        if ss is not None and i is not None and attempt == 0:
            try:
                ent = _dyn(_retry(lambda: ss.Item(i)))
            except Exception:
                break
    return {}


def has_pickfirst(doc):
    try:
        return _retry(lambda: doc.PickfirstSelectionSet.Count, tries=8) > 0
    except Exception:
        return False


def _select_on_screen(doc, ss, ftype, fdata):
    previous = None
    if os.environ.get('DM_NATIVE_HWND_FILE'):
        import win32gui
        try:
            previous = win32gui.GetForegroundWindow()
            hwnd = int(doc.Application.HWND)
            if win32gui.IsIconic(hwnd):
                win32gui.ShowWindow(hwnd, 9)
            win32gui.SetForegroundWindow(hwnd)
        except Exception:
            pass
    try:
        _retry(lambda: ss.SelectOnScreen(ftype, fdata), tries=1)
    finally:
        if previous:
            try:
                win32gui.SetForegroundWindow(previous)
            except Exception:
                pass


def pick_selection(doc):
    """(selection_set, temp_name).  Uses the objects already selected in AutoCAD,
    otherwise asks the user to select on screen."""
    try:
        pf = _retry(lambda: doc.PickfirstSelectionSet, tries=8)
        if _retry(lambda: pf.Count, tries=8) > 0:
            return pf, None
    except Exception:
        pass

    name = "FUDCT_PICK"
    try:
        doc.SelectionSets.Item(name).Delete()
    except Exception:
        pass
    ss = _retry(lambda: doc.SelectionSets.Add(name))
    ftype = VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_I2, [0])
    fdata = VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_VARIANT,
                    ["INSERT,LEADER,LWPOLYLINE,LINE"])
    try:
        try:
            _retry(lambda: doc.Activate(), tries=4)
        except Exception:
            pass
        _select_on_screen(doc, ss, ftype, fdata)
    except Exception as exc:
        try:
            ss.Delete()
        except Exception:
            pass
        raise AcadError("انتخاب لغو شد یا شیئی انتخاب نشد.") from exc
    return ss, name


def pick_member_data(app, source='both'):
    """Read only explicitly selected text and/or attribute blocks."""
    import uuid
    if source not in ('text', 'attribute', 'both'):
        raise AcadError('نوع داده انتخاب معتبر نیست.')
    doc = _find_doc(app, None)
    name = 'FUDCT_MEMBER_' + uuid.uuid4().hex[:12]
    ss = _retry(lambda: doc.SelectionSets.Add(name))
    types = {'text': 'TEXT,MTEXT', 'attribute': 'INSERT', 'both': 'TEXT,MTEXT,INSERT'}
    ftype = VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_I2, [0])
    fdata = VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_VARIANT, [types[source]])
    try:
        _retry(lambda: doc.Activate(), tries=4)
        _select_on_screen(doc, ss, ftype, fdata)
        result = []
        for i in range(_retry(lambda: ss.Count)):
            ent = _dyn(_retry(lambda i=i: ss.Item(i)))
            kind = _retry(lambda: ent.EntityName)
            if kind in ('AcDbText', 'AcDbMText') and source in ('text', 'both'):
                result.append(('text', str(_retry(lambda: ent.TextString) or '')))
            elif kind == 'AcDbBlockReference' and source in ('attribute', 'both'):
                attrs = _read_attrs(ent, ss, i)
                attrs.pop('__DM_COUNT_MODE', None)
                if attrs.get('N2'):
                    types = VARIANT(pythoncom.VT_BYREF | pythoncom.VT_VARIANT, None)
                    values = VARIANT(pythoncom.VT_BYREF | pythoncom.VT_VARIANT, None)
                    _retry(lambda: ent.GetXData('DM_ATT_COLUMN_V1', types, values))
                    if 'column-counts-v1' in (values.value or ()):
                        attrs = dict(attrs, __DM_COUNT_MODE='column-counts-v1')
                result.append(('attribute', attrs))
            else:
                raise AcadError('نوع شیء انتخاب‌شده قابل خواندن نیست.')
        if not result:
            raise AcadError('هیچ متن یا اتریبیوتی انتخاب نشد.')
        return result
    finally:
        _drop(doc, name)


def _coupler_blocks(cfg):
    """block name -> 'end' / 'mid' / None, for every coupler block the user has
    introduced in the settings.  When only the generic block is set, the kind
    stays None and the engine falls back to the geometric rule."""
    out = {}

    def add(raw, kind):
        for nm in str(raw or "").replace("،", ",").split(","):
            nm = nm.strip()
            if nm:
                out[nm] = kind

    add(cfg.get("coupler_block"), None)
    add(cfg.get("coupler_block_end"), "end")
    add(cfg.get("coupler_block_mid"), "mid")
    return out


def _read_all_lines(doc, pump=None):
    """Every LINE/LWPOLYLINE of the drawing with its layer, for layer detection."""
    ss = _selection(doc, "FUDCT_ALL_LINES", [0, 8], ["LINE,LWPOLYLINE"])
    out = []
    try:
        n = _retry(lambda: ss.Count)
        for i in range(n):
            if pump is not None and i % 200 == 0:
                pump()
            e = _dyn(_retry(lambda i=i: ss.Item(i)))
            try:
                kind = _retry(lambda e=e: e.EntityName)
                lay = str(_retry(lambda e=e: e.Layer) or "")
                if kind == "AcDbLine":
                    a = _retry(lambda e=e: e.StartPoint)
                    b = _retry(lambda e=e: e.EndPoint)
                    pts = [(float(a[0]), float(a[1])), (float(b[0]), float(b[1]))]
                else:
                    c = _flat_coords(e)
                    pts = [(c[k], c[k + 1]) for k in range(0, len(c) - 1, 2)]
            except Exception:
                continue
            if len(pts) >= 2:
                out.append({"layer": lay, "pts": pts})
    finally:
        _drop(doc, "FUDCT_ALL_LINES")
    return out


def _model_from_selection(doc, ss, cfg, model):
    """Classify whatever the user picked - no filters are applied in AutoCAD, so
    a window selection over part of the drawing works as expected."""
    bubble_block = cfg.get("bubble_block", "BUBLE-SE")
    cpl_map = _coupler_blocks(cfg)
    layers = set(x.strip().lower() for x in str(cfg.get("bar_layers", "")).split(",") if x.strip())
    base_r = _bubble_radius(doc, bubble_block)

    n = _retry(lambda: ss.Count)
    model["selected"] = n
    lines_tmp = []
    for i in range(n):
        ent = _dyn(_retry(lambda i=i: ss.Item(i)))
        try:
            kind = _retry(lambda ent=ent: ent.EntityName)
        except Exception:
            continue

        if kind == "AcDbBlockReference":
            try:
                nm = str(_retry(lambda ent=ent: ent.Name) or "")
            except Exception:
                continue
            try:
                x, y = _insert_point(ent)
            except Exception:
                continue
            if nm == bubble_block:
                attrs = _read_attrs(ent, ss, i)
                if not attrs:
                    model["skipped"] += 1
                    continue
                try:
                    sx = abs(float(_retry(lambda ent=ent: ent.XScaleFactor) or 1.0))
                except Exception:
                    sx = 1.0
                model["bubbles"].append({"x": x, "y": y, "r": base_r * sx, "attrs": attrs})
            elif nm in cpl_map:
                model["couplers"].append({"x": x, "y": y, "kind": cpl_map[nm]})
            elif "title" in nm.lower():
                model["inserts"].append({"name": nm, "x": x, "y": y})

        elif kind == "AcDbLeader":
            try:
                c = _flat_coords(ent)
            except Exception:
                continue
            pts = [(c[k], c[k + 1]) for k in range(0, len(c) - 2, 3)]
            if len(pts) >= 2:
                model["leaders"].append({"tip": pts[0], "end": pts[-1]})

        elif kind in ("AcDbPolyline", "AcDbLine"):
            try:
                lay = str(_retry(lambda ent=ent: ent.Layer) or "")
            except Exception:
                lay = ""
            try:
                if kind == "AcDbLine":
                    a = _retry(lambda ent=ent: ent.StartPoint)
                    b = _retry(lambda ent=ent: ent.EndPoint)
                    pts = [(float(a[0]), float(a[1])), (float(b[0]), float(b[1]))]
                else:
                    c = _flat_coords(ent)
                    pts = [(c[k], c[k + 1]) for k in range(0, len(c) - 1, 2)]
            except Exception:
                continue
            if len(pts) >= 2:
                lines_tmp.append({"layer": lay, "pts": pts})

    got = engine.detect_bar_layers(lines_tmp, model["leaders"],
                                   fallback=tuple(layers) or ("Rebar", "coupler"))
    model["bar_layers"] = got
    for ln in lines_tmp:
        if ln["layer"] in got:
            model["bars"].append({"pts": ln["pts"]})
    return model


def read_model(app, cfg, doc_name=None, progress=None, tick=None, scope="all"):
    say = progress or (lambda *_: None)
    pump = tick or (lambda: None)

    doc = _find_doc(app, doc_name)
    if doc is None:
        raise AcadError("هیچ نقشه‌ای در اتوکد باز نیست.")

    bubble_block = cfg.get("bubble_block", "BUBLE-SE")
    cpl_map = _coupler_blocks(cfg)
    layers = [s.strip() for s in str(cfg.get("bar_layers", "")).split(",") if s.strip()]
    layer_filter = ",".join(layers) if layers else "*"

    model = {"bubbles": [], "couplers": [], "leaders": [], "bars": [], "inserts": [],
             "skipped": 0, "selected": 0, "scope": scope,
             "drawing": _retry(lambda: doc.Name)}

    if scope == "pick":
        say("انتخاب محدوده در اتوکد…")
        ss, temp = pick_selection(doc)
        try:
            _model_from_selection(doc, ss, cfg, model)
        finally:
            if temp:
                try:
                    doc.SelectionSets.Item(temp).Delete()
                except Exception:
                    pass
        if not model["bubbles"]:
            raise AcadError("در محدوده انتخاب‌شده هیچ حباب مارکی پیدا نشد. "
                            "مطمئن شوید حباب‌ها هم داخل محدوده هستند.")
        say("محاسبه…")
        return model

    base_r = _bubble_radius(doc, bubble_block)

    # ---- bubbles -------------------------------------------------------------
    say("خواندن حباب‌های مارک…")
    ss = _selection(doc, "FUDCT_BUB", [0, 2], ["INSERT", bubble_block])
    try:
        n = _retry(lambda: ss.Count)
        for i in range(n):
            if i % 15 == 0:
                pump()
            ent = _dyn(_retry(lambda i=i: ss.Item(i)))
            x, y = _insert_point(ent)
            attrs = _read_attrs(ent, ss, i)
            try:
                sx = abs(float(_retry(lambda ent=ent: ent.XScaleFactor) or 1.0))
            except Exception:
                sx = 1.0
            if not attrs:
                # never invent a quantity - report it instead
                model["skipped"] += 1
                continue
            model["bubbles"].append({"x": x, "y": y, "r": base_r * sx, "attrs": attrs})
    finally:
        _drop(doc, "FUDCT_BUB")

    if not model["bubbles"]:
        raise AcadError('هیچ بلوکی با نام "%s" پیدا نشد. نام بلوک را در تنظیمات اصلاح کنید.' % bubble_block)

    # ---- couplers ------------------------------------------------------------
    for bi, (cpl_name, cpl_kind) in enumerate(cpl_map.items()):
        say("خواندن کوپلرها%s…" % (" (%s)" % cpl_name if len(cpl_map) > 1 else ""))
        sel = "FUDCT_CPL%d" % bi
        try:
            ss = _selection(doc, sel, [0, 2], ["INSERT", cpl_name])
        except Exception:
            continue
        try:
            n = _retry(lambda: ss.Count)
            for i in range(n):
                if i % 25 == 0:
                    pump()
                ent = _dyn(_retry(lambda i=i: ss.Item(i)))
                x, y = _insert_point(ent)
                model["couplers"].append({"x": x, "y": y, "kind": cpl_kind})
        finally:
            _drop(doc, sel)

    # ---- leaders -------------------------------------------------------------
    say("خواندن لیدرها…")
    ss = _selection(doc, "FUDCT_LEA", [0], ["LEADER"])
    try:
        n = _retry(lambda: ss.Count)
        for i in range(n):
            if i % 25 == 0:
                pump()
            ent = _dyn(_retry(lambda i=i: ss.Item(i)))
            try:
                c = _flat_coords(ent)
            except Exception:
                continue
            pts = [(c[k], c[k + 1]) for k in range(0, len(c) - 2, 3)]
            if len(pts) >= 2:
                model["leaders"].append({"tip": pts[0], "end": pts[-1]})
    finally:
        _drop(doc, "FUDCT_LEA")

    # ---- bars (layer is detected automatically) ------------------------------
    say("تشخیص لایه میلگرد…")
    all_lines = _read_all_lines(doc, pump)
    bar_layers = engine.detect_bar_layers(all_lines, model["leaders"],
                                          fallback=tuple(layers) or ("Rebar", "coupler"))
    model["bar_layers"] = bar_layers
    say("لایه میلگرد: %s" % "، ".join(bar_layers))
    for ln in all_lines:
        if ln["layer"] in bar_layers:
            model["bars"].append({"pts": ln["pts"]})

    # ---- title blocks (for sheet detection) ----------------------------------
    say("تشخیص شیت‌ها…")
    try:
        ss = _selection(doc, "FUDCT_TTL", [0, 2], ["INSERT", "*title*"])
        try:
            n = _retry(lambda: ss.Count)
            for i in range(n):
                ent = _dyn(_retry(lambda i=i: ss.Item(i)))
                x, y = _insert_point(ent)
                model["inserts"].append({"name": str(_retry(lambda ent=ent: ent.Name) or ""),
                                         "x": x, "y": y})
        finally:
            _drop(doc, "FUDCT_TTL")
    except Exception:
        _drop(doc, "FUDCT_TTL")

    say("محاسبه…")
    return model


# --------------------------------------------------------------------------- #
#  coupler shape capture (settings › معرفی شکل کوپلر)
# --------------------------------------------------------------------------- #

def _pt(p):
    return [float(p[0]), float(p[1])]


def _geom_of(ent):
    """One entity -> a tiny json friendly geometry record."""
    kind = _retry(lambda: ent.EntityName)
    if kind == "AcDbLine":
        a = _retry(lambda: ent.StartPoint)
        b = _retry(lambda: ent.EndPoint)
        return {"t": "line", "a": _pt(a), "b": _pt(b)}
    if kind == "AcDbPolyline":
        c = _flat_coords(ent)
        pts = [[c[k], c[k + 1]] for k in range(0, len(c) - 1, 2)]
        try:
            closed = bool(_retry(lambda: ent.Closed))
        except Exception:
            closed = False
        return {"t": "poly", "pts": pts, "closed": closed}
    if kind == "AcDb2dPolyline":
        c = _flat_coords(ent)
        pts = [[c[k], c[k + 1]] for k in range(0, len(c) - 2, 3)]
        return {"t": "poly", "pts": pts, "closed": False}
    if kind == "AcDbCircle":
        c = _retry(lambda: ent.Center)
        return {"t": "circle", "c": _pt(c), "r": float(_retry(lambda: ent.Radius))}
    if kind == "AcDbArc":
        c = _retry(lambda: ent.Center)
        return {"t": "arc", "c": _pt(c), "r": float(_retry(lambda: ent.Radius)),
                "a0": math.degrees(float(_retry(lambda: ent.StartAngle))),
                "a1": math.degrees(float(_retry(lambda: ent.EndAngle)))}
    if kind in ("AcDbSolid", "AcDb3dSolid"):
        c = _flat_coords(ent)
        if len(c) >= 8:
            pts = [[c[k], c[k + 1]] for k in range(0, 8, 2)]
            return {"t": "poly", "pts": pts, "closed": True}
        return None
    if kind in ("AcDbText", "AcDbMText", "AcDbAttributeDefinition"):
        mn, mx = _retry(lambda: ent.GetBoundingBox())
        return {"t": "box", "a": _pt(mn), "b": _pt(mx), "name": ""}
    if kind == "AcDbBlockReference":
        mn, mx = _retry(lambda: ent.GetBoundingBox())
        try:
            nm = str(_retry(lambda: ent.Name) or "")
        except Exception:
            nm = ""
        return {"t": "box", "a": _pt(mn), "b": _pt(mx), "name": nm}
    return None


def _bbox(ents):
    xs, ys = [], []
    for g in ents:
        t = g.get("t")
        if t in ("line", "box"):
            xs += [g["a"][0], g["b"][0]]
            ys += [g["a"][1], g["b"][1]]
        elif t == "poly":
            for p in g["pts"]:
                xs.append(p[0])
                ys.append(p[1])
        elif t in ("circle", "arc"):
            xs += [g["c"][0] - g["r"], g["c"][0] + g["r"]]
            ys += [g["c"][1] - g["r"], g["c"][1] + g["r"]]
    if not xs:
        return [0.0, 0.0, 1.0, 1.0]
    return [min(xs), min(ys), max(xs), max(ys)]


def _shape_from_entities(ents):
    out = []
    for e in ents:
        try:
            g = _geom_of(e)
        except Exception:
            g = None
        if g:
            out.append(g)
    return {"ents": out, "bbox": _bbox(out)}


def list_blocks(app, doc_name=None):
    """Every named block of the drawing (model/paper space blocks skipped)."""
    doc = _find_doc(app, doc_name)
    blks = _retry(lambda: doc.Blocks)
    n = _retry(lambda: blks.Count)
    names = []
    for i in range(n):
        try:
            b = _retry(lambda i=i: blks.Item(i))
            nm = str(_retry(lambda b=b: b.Name) or "")
        except Exception:
            continue
        if nm and not nm.startswith("*"):
            names.append(nm)
    return sorted(set(names), key=lambda s: s.lower())


def shape_from_block(app, block_name, doc_name=None):
    """Geometry of an existing block definition, for the preview."""
    doc = _find_doc(app, doc_name)
    blk = _retry(lambda: doc.Blocks.Item(block_name))
    n = _retry(lambda: blk.Count)
    ents = []
    for i in range(n):
        try:
            ents.append(_dyn(_retry(lambda i=i: blk.Item(i))))
        except Exception:
            continue
    sh = _shape_from_entities(ents)
    sh["name"] = block_name
    sh["source"] = "block"
    if not sh["ents"]:
        raise AcadError('بلاک "%s" هیچ شکل قابل‌خواندنی ندارد.' % block_name)
    return sh


def pick_shape(app, doc_name=None):
    """Let the user select the coupler symbol on screen and return its geometry."""
    doc = _find_doc(app, doc_name)
    name = "FUDCT_SHAPE"
    try:
        doc.SelectionSets.Item(name).Delete()
    except Exception:
        pass
    ss = _retry(lambda: doc.SelectionSets.Add(name))
    ftype = VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_I2, [0])
    fdata = VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_VARIANT,
                    ["LINE,LWPOLYLINE,POLYLINE,CIRCLE,ARC,SOLID,INSERT,TEXT,MTEXT"])
    try:
        try:
            _retry(lambda: doc.Activate(), tries=4)
        except Exception:
            pass
        _select_on_screen(doc, ss, ftype, fdata)
    except Exception as exc:
        try:
            ss.Delete()
        except Exception:
            pass
        raise AcadError("انتخاب شکل در اتوکد لغو شد.") from exc

    ents = []
    preview = None
    try:
        n = _retry(lambda: ss.Count)
        for i in range(n):
            try:
                ents.append(_dyn(_retry(lambda i=i: ss.Item(i))))
            except Exception:
                continue
        if len(ents) == 1:
            preview = _capture_selected_block_preview(app, doc, ss, ents[0])
    finally:
        _drop(doc, name)

    sh = _shape_from_entities(ents)
    sh["name"] = ""
    sh["source"] = "pick"
    if preview:
        sh['_preview_png'] = preview
    if not sh["ents"]:
        raise AcadError("شکلی انتخاب نشد. یک بار دیگر تلاش کنید.")
    return sh


def _capture_selected_block_preview(app, doc, selection, entity):
    """Reuse ATT Maker's WMF renderer for the actual selected block."""
    import base64
    import subprocess
    import tempfile
    try:
        if _retry(lambda: entity.EntityName, tries=2) != 'AcDbBlockReference':
            return None
        lo, hi = _retry(lambda: entity.GetBoundingBox(), tries=2)
        margin = max(hi[0]-lo[0], hi[1]-lo[1]) * .15
        if margin <= 0:
            return None
        renderer = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..',
                                  '3-att maker', 'source', 'bin', 'Release', 'AttributeMaker.exe'))
        if not os.path.isfile(renderer):
            return None
        with tempfile.TemporaryDirectory(prefix='dm-coupler-preview-') as folder:
            base = os.path.join(folder, 'block')
            png = base + '.png'
            zoomed = False
            try:
                point = lambda v: VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_R8, v)
                app.ZoomWindow(point([lo[0]-margin, lo[1]-margin, lo[2]]),
                               point([hi[0]+margin, hi[1]+margin, hi[2]]))
                zoomed = True
                doc.Export(base, 'WMF', selection)
            finally:
                if zoomed:
                    try:
                        app.ZoomPrevious()
                    except Exception:
                        pass
            proc = subprocess.run([renderer, '--render-block-preview', base + '.wmf', png],
                                  timeout=25, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
            if proc.returncode != 0:
                return None
            with open(png, 'rb') as file:
                return base64.b64encode(file.read()).decode('ascii')
    except Exception:
        return None


def preview_existing_block(app, block_name, doc_name=None):
    """Capture one existing reference; never insert a block into the drawing."""
    import uuid
    doc = _find_doc(app, doc_name)
    suffix = uuid.uuid4().hex[:10]
    all_name, one_name = 'FUDCT_BF_' + suffix, 'FUDCT_BO_' + suffix
    found = None
    try:
        found = _selection(doc, all_name, [0, 2], ['INSERT', block_name])
        if not found.Count:
            return None
        entity = _dyn(found.Item(0))
        one = _retry(lambda: doc.SelectionSets.Add(one_name))
        one.AddItems(VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_DISPATCH, [entity]))
        return _capture_selected_block_preview(app, doc, one, entity)
    except Exception:
        return None
    finally:
        _drop(doc, one_name)
        _drop(doc, all_name)


# --------------------------------------------------------------------------- #
#  draw the take-off table inside AutoCAD
# --------------------------------------------------------------------------- #

def _ensure_layer(doc, name, color=3):
    try:
        lay = doc.Layers.Item(name)
    except Exception:
        lay = _retry(lambda: doc.Layers.Add(name))
        try:
            lay.color = color
        except Exception:
            pass
    return lay


def _r8(vals):
    return VARIANT(pythoncom.VT_ARRAY | pythoncom.VT_R8, [float(v) for v in vals])


def pick_point(app, prompt="\nنقطه درج جدول را انتخاب کنید: ", doc_name=None):
    """Ask AutoCAD for a point; raises AcadError when the user cancels."""
    doc = _find_doc(app, doc_name)
    try:
        _retry(lambda: doc.Activate(), tries=4)
    except Exception:
        pass
    try:
        try:
            p = doc.Utility.GetPoint(None, prompt)
        except Exception:
            p = doc.Utility.GetPoint(_r8([0.0, 0.0, 0.0]), prompt)
    except Exception as exc:                           # noqa: BLE001
        raise AcadError("انتخاب نقطه لغو شد.") from exc
    return float(p[0]), float(p[1])


def draw_table(app, headers, rows, point=None, text_h=2.5,
               layer="FUD-TABLE", title="", doc_name=None):
    """Draw a simple ruled table (LINE + TEXT) at the picked point.

    The point is the top-right corner of the table, so it grows down-left —
    the way a table is normally placed next to a detail.
    """
    doc = _find_doc(app, doc_name)
    if point is None:
        point = pick_point(app, doc_name=doc_name)
    x0, y0 = float(point[0]), float(point[1])
    h = max(0.05, float(text_h))

    lay = _ensure_layer(doc, layer, 3)
    msp = doc.ModelSpace

    def line(x1, y1, x2, y2):
        e = _retry(lambda: msp.AddLine(_r8([x1, y1, 0.0]), _r8([x2, y2, 0.0])))
        try:
            e.Layer = lay.Name
        except Exception:
            pass
        return e

    def text(x, y, val, hh=None):
        e = _retry(lambda: msp.AddText(str(val), _r8([x, y, 0.0]), float(hh or h)))
        try:
            e.Layer = lay.Name
        except Exception:
            pass
        return e

    # ---- widths from the content -------------------------------------------
    def cell(v):
        if isinstance(v, float):
            return ('%.1f' % v).rstrip('0').rstrip('.')
        if isinstance(v, int):
            return '{:,}'.format(v)
        return str(v)

    body = [[cell(v) for v in r] for r in rows]
    head = [str(x) for x in headers]
    ncol = len(head)
    widths = []
    for c in range(ncol):
        longest = max([len(head[c])] + [len(r[c]) for r in body] or [1])
        widths.append(max(4.0, longest * 0.62 + 1.4) * h)

    rowh = 1.9 * h
    total_w = sum(widths)
    nrow = len(body) + 1 + (1 if title else 0)

    # rows go down from the picked point; columns from right to left so the
    # first column sits next to the detail on the right
    top = y0
    bottom = top - rowh * nrow
    right = x0
    left = right - total_w

    if title:
        text(left + 0.3 * h, top - 1.25 * h, title, h * 1.25)
        top -= rowh

    # frame
    line(left, top, right, top)
    line(left, bottom, right, bottom)
    line(left, top, left, bottom)
    line(right, top, right, bottom)

    # horizontal rules
    for i in range(1, len(body) + 1):
        yy = top - rowh * i
        line(left, yy, right, yy)

    # vertical rules + text
    xs = [right]
    for w in widths:
        xs.append(xs[-1] - w)
        line(xs[-1], top, xs[-1], bottom)

    def put(r, y, vals, hh=None, bold=False):
        for c, v in enumerate(vals):
            x = xs[c + 1] + 0.3 * h
            text(x, y + 0.45 * h, v, hh or h)

    put(0, top - rowh, head)
    for i, r in enumerate(body):
        put(i + 1, top - rowh * (i + 2), r)

    return {'left': left, 'right': right, 'top': top, 'bottom': bottom,
            'rows': len(body), 'point': (x0, y0)}


def document_info(app):
    """Cheap status probe used by the UI thread."""
    info = {"running": False, "drawing": None, "documents": []}
    try:
        app_ = get_app(launch=False)
        info["running"] = True
        info["documents"] = list_documents(app_)
        info["drawing"] = active_document_name(app_)
    except Exception:
        pass
    return info


def quick_probe():
    """Single, non-retrying probe used by the UI thread on startup."""
    try:
        raw = pythoncom.GetActiveObject(ACAD_PROGID)
        app = _wrap(raw)
        docs = []
        try:
            for d in _retry(lambda: app.Documents, tries=12, delay=0.12):
                docs.append(_retry(lambda d=d: d.Name, tries=12, delay=0.12))
        except Exception:
            pass
        name = None
        try:
            name = _retry(lambda: app.ActiveDocument.Name, tries=12, delay=0.12)
        except Exception:
            name = docs[0] if docs else None
        return {'ok': True, 'drawing': name, 'documents': docs}
    except Exception as exc:                            # noqa: BLE001
        return {'ok': False, 'error': str(exc), 'documents': []}
