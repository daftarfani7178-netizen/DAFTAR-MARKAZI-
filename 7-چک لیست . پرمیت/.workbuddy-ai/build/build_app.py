# -*- coding: utf-8 -*-
import json, os

BASE = r"C:\Users\Banasazan 22\Desktop\چک لیست"
data = json.load(open(os.path.join(BASE, ".workbuddy-ai", "build", "data.json"), encoding="utf-8"))

sections = []
for s in data["sections"]:
    sections.append({
        "id": s["id"],
        "c": s["code"],
        "n": s["name"],
        "k": s["kind"],
        "d": (s["pages"][0]["code"] or "").strip(),
        "p": len(s["pages"]),
        "m": s["meta"],
        "i": [[it["group"], it["text"]] for it in s["items"]],
    })

payload = {"total": sum(len(s["i"]) for s in sections), "sections": sections}
js = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
js = js.replace("</", "<\\/")

tpl = open(os.path.join(BASE, ".workbuddy-ai", "build", "app_template.html"), encoding="utf-8").read()
presets = open(os.path.join(BASE, ".workbuddy-ai", "build", "presets.json"), encoding="utf-8").read()
html = tpl.replace("__DATA__", js).replace("__PRESETS__", presets)

out = os.path.join(BASE, "برنامه چک لیست.html")
open(out, "w", encoding="utf-8").write(html)
print("wrote", out, round(len(html) / 1024), "KB")
print("sections:", len(sections), "items:", payload["total"])
