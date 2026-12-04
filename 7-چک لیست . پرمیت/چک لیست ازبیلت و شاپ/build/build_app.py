# -*- coding: utf-8 -*-
"""ساخت اپ تک‌فایلی کاملاً آفلاین: جاسازی فونت + داده‌ها در یک فایل HTML"""
import base64
import json
import os
import sys

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(BASE)
sys.path.insert(0, BASE)

import seed_shop
import seed_asbuilt

FONT_DIR = os.path.join(BASE, "fonts")
FACES = [
    ("Vazirmatn-Regular.woff2", 400),
    ("Vazirmatn-SemiBold.woff2", 600),
    ("Vazirmatn-Bold.woff2", 700),
    ("Vazirmatn-ExtraBold.woff2", 800),
]


def font_css():
    """@font-face با فونت base64 — اپ بدون اینترنت هم دقیقاً همین‌شکل است"""
    out = []
    for fname, weight in FACES:
        path = os.path.join(FONT_DIR, fname)
        if not os.path.exists(path):
            continue
        with open(path, "rb") as f:
            b64 = base64.b64encode(f.read()).decode("ascii")
        out.append(
            "@font-face{font-family:'Vazirmatn';font-style:normal;font-weight:%d;"
            "font-display:swap;src:url(data:font/woff2;base64,%s) format('woff2')}" % (weight, b64)
        )
    return "\n".join(out)


def pack(seed, prefix):
    """کد آیتم‌ها دقیقاً مطابق فایل اکسل ساخته می‌شود: PREFIX-XX-YY"""
    order = {s["key"]: i + 1 for i, s in enumerate(seed.SECTIONS)}
    counters = {s["key"]: 0 for s in seed.SECTIONS}
    items = []
    for it in seed.ITEMS:
        skey = it[0]
        counters[skey] += 1
        code = "%s-%02d-%02d" % (prefix, order[skey], counters[skey])
        items.append({
            "id": code, "s": skey, "t": it[1], "d": it[2], "a": it[3], "b": it[4],
        })
    return {
        "sections": [{"key": s["key"], "icon": s["icon"], "title": s["title"]} for s in seed.SECTIONS],
        "items": items,
    }


data = {
    "shop": pack(seed_shop, "SH"),
    "asbuilt": pack(seed_asbuilt, "AB"),
}

payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
payload = payload.replace("</", "<\\/").replace("<script", "\\u003cscript")

with open(os.path.join(BASE, "app_template.html"), encoding="utf-8") as f:
    tpl = f.read()

html = tpl.replace("__SEED__", payload).replace("__FONTS__", font_css())

target = os.path.join(OUT, "چک‌لیست ازبیلت و شاپ.html")
with open(target, "w", encoding="utf-8") as f:
    f.write(html)

external = [l for l in html.splitlines() if "http://" in l or "https://" in l]
print("APP:", target)
print("shop:", len(data["shop"]["items"]), "| asbuilt:", len(data["asbuilt"]["items"]))
print("size KB:", round(len(html.encode("utf-8")) / 1024, 1))
print("external refs:", len(external))
