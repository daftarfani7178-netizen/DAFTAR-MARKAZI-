# Attribute Maker — سورس‌کد

پروژهٔ کامل برای **VS Code** (نه Visual Studio).

---

## پیش‌نیاز

1. **VS Code** — از code.visualstudio.com
2. افزونهٔ **C#** (ناشر: Microsoft) — شناسه: `ms-dotnettools.csharp`
3. **.NET SDK 8** — روی این سیستم در `C:\Users\Amir\dotnet` نصب شده است

اگر جای دیگری نصبش می‌کنی، مسیرش را در `.vscode/tasks.json` و `build.bat` عوض کن.

---

## ساختن

**راه ساده:** روی `build.bat` دابل‌کلیک کن.

**در VS Code:** `Ctrl+Shift+B` (همان task پیش‌فرض «build»).

خروجی: `bin\Debug\AttributeMaker.exe`

---

## اجرا و دیباگ

`F5` بزن. تنظیمات `launch.json` آماده است (نوع `clr` برای .NET Framework).

---

## ساختار فایل‌ها

```
AttributeMakerApp.csproj     تنظیمات پروژه (net48، x64، WinForms)
build.bat                    ساخت با دابل‌کلیک
Program.cs                   نقطهٔ شروع، پاک کردن لاگ
Log.cs                       لاگ در %TEMP%\am_log.txt
app.manifest                 DPI و دسترسی‌ها

Ac\Acad.cs                   لایهٔ COM: اتصال، انتخاب، ساخت بلوک، خواندن برچسب
Core\TextParser.cs           پارس L= و تعداد/قطر و لینک سه‌طرفه
Core\AmSettings.cs           تنظیمات + جدول خم + ذخیره JSON
Core\Listofer.cs             ساخت جدول و خروجی xlsx (ZIP دستی)

UI\MainForm.cs               پنجرهٔ اصلی (منوی دو ستونی)
UI\SettingsForms.cs          چهار دیالوگ تنظیمات
UI\ListoferForm.cs           جدول لیستوفر
```

---

## نکات فنی برای ادامهٔ کار

- **اتصال:** `Marshal.GetActiveObject("AutoCAD.Application")` — اگر باز نباشد، `Activator.CreateInstance` با ProgID.
- **انتخاب:** عبارت LISP به‌صورت **inline** فرستاده می‌شود (`sssetfirst` + `ssget`) و نتیجه از `PickfirstSelectionSet` خوانده می‌شود. هیچ فایل LISP نوشته نمی‌شود، چون `SECURELOAD` مانع می‌شد.
- **ساخت برچسب:** `ModelSpace.InsertBlock` + `GetAttributes` + `TextString` + `Update`.
- **اتریبیوت‌ها:** `PO` / `Des1` / `Des2` / `Des3` / `n` — همان ساختار فایل `(All Shapes).dwg`.
- **لاگ:** هر اجرا `%TEMP%\am_log.txt` را از نو می‌سازد؛ برای عیب‌یابی اولین جایی است که باید نگاه کنی.

---

## کارهای باقی‌مانده

- `PlToRebar` و `PlToStirrup` در `MainForm.cs` خالی‌اند (در نسخهٔ پلاگین پیاده شده بودند؛ باید با COM پورت شوند).
- محاسبهٔ طول خاموت از ابعاد مقطع (`40X40`) هنوز وصل نشده.
- برش بهینه میلگرد پیاده نشده.
