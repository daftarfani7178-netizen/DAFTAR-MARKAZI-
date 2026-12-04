# -*- coding: utf-8 -*-
"""ساخت نسخه ویندوزی (Electron portable) از اپ چک‌لیست"""
import os
import shutil
import sys
import zipfile

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(BASE)
TARGET = os.path.join(OUT, "چک لیست ازبیلت و شاپ (ویندوز)")
ELECTRON_ZIP = os.path.join(
    os.environ.get("LOCALAPPDATA", ""),
    "electron", "Cache",
    "c94f2fc32e1fb05767f75322ea533eeb9828155f017ec184140930a3ec825e81",
    "electron-v31.7.7-win32-x64.zip",
)
EXE_NAME = "چک لیست ازبیلت و شاپ.exe"
HTML = os.path.join(OUT, "چک‌لیست ازبیلت و شاپ.html")

README = """چک‌لیست ازبیلت و نقشه‌های شاپ — نسخه ویندوز
==================================================

نسخه پرتابل (اپ مستقل)  ← همین را استفاده کنید
--------------------------------------------------
پوشه را باز کنید و روی فایل
«{exe}» دوبار کلیک کنید.
برنامه در پنجره مستقل خودش باز می‌شود:
بدون مرورگر، بدون نوار آدرس، بدون نیاز به اینترنت.

  • میانبر روی دسکتاپ:
      روی فایل exe راست‌کلیک → Send to → Desktop (create shortcut)
  • سنجاق به نوار وظیفه (Taskbar):
      وقتی برنامه باز است، روی آیکونش راست‌کلیک → Pin to taskbar
  • برنامه پرتابل است؛ می‌توانید کل پوشه را کپی/جابه‌جا کنید.
  • در اولین اجرا ممکن است ویندوز پیام «Windows protected your PC» بدهد
    (چون فایل امضای دیجیتال ندارد). روی More info بزنید و
    Run anyway را انتخاب کنید. این پیام فقط یک‌بار ظاهر می‌شود.

محل ذخیره داده‌ها
------------------
وضعیت آیتم‌ها، یادداشت‌ها و آیتم‌های سفارشی شما خودکار ذخیره می‌شوند:
      %APPDATA%\\AsBuiltChecklist

  • برای انتقال به کامپیوتر دیگر: در برنامه → دکمه «پشتیبان» (JSON)
    را بزنید، فایل را به سیستم دیگر ببرید و آنجا «بازیابی» کنید.
  • برای پاک کردن کامل داده‌ها همین پوشه را حذف کنید.

محتوای برنامه
---------------
  • تب «نقشه‌های شاپ»: ۲۲۲ آیتم کنترلی در ۱۷ بخش
  • تب «ازبیلت»: ۱۹۱ آیتم برداشت در ۱۷ بخش
  • فونداسیون، ستون، دیوار برشی، دیوار حائل، تیر، سقف، پله و رمپ،
    بازشوها، درزها، آرماتوربندی، تاسیسات، نازک‌کاری، محوطه و تحویل
  • افزودن آیتم جدید در هر بخش + ساخت بخش دلخواه
  • جستجو، فیلتر، نوار پیشرفت هر بخش، خروجی اکسل، چاپ/PDF
  • تم تاریک و روشن

نسخه مرورگری
--------------
پوشه «نسخه مرورگری» همان برنامه به‌صورت یک فایل HTML تک‌فایلی است
(فونت و داده‌ها داخل خودش جاسازی شده). اگر exe باز نشد، آن فایل را
دوبار کلیک کنید — کاملاً آفلاین کار می‌کند.
"""


def main():
    if not os.path.exists(ELECTRON_ZIP):
        sys.exit("Electron zip not found: " + ELECTRON_ZIP)
    if not os.path.exists(HTML):
        sys.exit("App HTML not found: " + HTML)

    if os.path.isdir(TARGET):
        marker = os.path.join(TARGET, ".build-marker")
        if not os.path.exists(marker):
            sys.exit("Target exists and is not a build output: " + TARGET)
        shutil.rmtree(TARGET)

    os.makedirs(TARGET)
    with zipfile.ZipFile(ELECTRON_ZIP) as z:
        z.extractall(TARGET)

    # تغییر نام exe
    src_exe = os.path.join(TARGET, "electron.exe")
    if not os.path.exists(src_exe):
        sys.exit("electron.exe missing in extracted runtime")
    os.rename(src_exe, os.path.join(TARGET, EXE_NAME))

    # ساخت اپ
    app_dir = os.path.join(TARGET, "resources", "app")
    os.makedirs(os.path.join(app_dir, "renderer"), exist_ok=True)
    os.makedirs(os.path.join(app_dir, "assets"), exist_ok=True)

    shutil.copy2(os.path.join(BASE, "electron", "main.js"), os.path.join(app_dir, "main.js"))
    shutil.copy2(os.path.join(BASE, "electron", "package.json"), os.path.join(app_dir, "package.json"))
    shutil.copy2(HTML, os.path.join(app_dir, "renderer", "index.html"))
    shutil.copy2(os.path.join(BASE, "icon.ico"), os.path.join(app_dir, "assets", "icon.ico"))

    # نسخه مرورگری
    web_dir = os.path.join(TARGET, "نسخه مرورگری")
    os.makedirs(web_dir, exist_ok=True)
    shutil.copy2(HTML, os.path.join(web_dir, "چک‌لیست ازبیلت و شاپ.html"))

    # راهنما
    with open(os.path.join(TARGET, "راهنمای اجرا.txt"), "w", encoding="utf-8-sig") as f:
        f.write(README.format(exe=EXE_NAME))

    # نشانه ساخت (برای بازسازی ایمن)
    open(os.path.join(TARGET, ".build-marker"), "w").write("1")

    total = sum(
        os.path.getsize(os.path.join(dp, f))
        for dp, _, fs in os.walk(TARGET)
        for f in fs
    )
    print("BUILT:", TARGET)
    print("exe  :", os.path.join(TARGET, EXE_NAME))
    print("size : %.0f MB" % (total / 1024 / 1024))


if __name__ == "__main__":
    main()
