# نقشه ماژول‌ها

تمام مسیرها نسبت به ریشه گیت هستند. کاندید مرجع به معنی نسخه تأییدشده اجرایی نیست.

| شناسه | مرجع کاندید | وابستگی / حفاظت | ریسک باقی‌مانده |
|---|---|---|---|
| contracts | `1-سامانه قرارداد/app/index.html` و `app/js/ui-*.js` | BanaSazanContracts.exe، data/contracts.json، backup، revs، files؛ API نسبی api/ping, api/state, api/backup, api/info؛ localStorage و polling | رابط موجود؛ سورس موتور سرویس مشاهده نشد. اجرای بی‌صدا و عدم باز شدن مرورگر باید تست شود. |
| warehouse | `2-انبار/app/index.html` و `app/js/pages.js` | BanaWarehouse.exe، loopback 8791، data/state.json، revs و files؛ api/sync, api/import, api/order-docx, api/delete-file, api/quit | رابط موجود؛ سورس موتور سرویس مشاهده نشد. حفظ ذخیره مشترک و توقف فقط سرویس متعلق به پنل. |
| attribute-maker | `3-att maker/source/Assets/Web/index.html`، `UI/WebShellForm.cs`، Core، Ac | net48 x64، WinForms/WebView2، COM، مدل‌های DWG و LISP، %APPDATA%/AttributeMaker/settings.json | استخراج bridge با حفظ STA/focus، انتخاب، لغو و پیام‌ها؛ تست AutoCAD. |
| rebar | `4-برنامه متره میلگرد/برنامه متره میلگرد (ویندوز)/resources/app.asar` | Electron، %APPDATA%/RebarSlabTakeoff، نمونه‌های CSV/PDF | دو ASAR متفاوت ۲۷۷۶۴۴ و ۳۰۰۸۶۴ بایت؛ هیچ‌کدام هنوز قطعی نیست. |
| concrete | `5-حجم بتن و سطح نمایان/برنامه متره بتن (ویندوز)/resources/app/` | Electron، preload/main، CAD/MetreCAD.lsp، PowerShell/COM، XLSX | نسخه ریشه با نسخه ویندوز متفاوت است؛ index.html نسخه مرورگری و ویندوز blob یکسان دارند؛ مقایسه کامل و تست CAD لازم. |
| coupler | `6-کوپلر/FUD-CuplerThread-src/` | Python/PySide6، pythoncom، acad.py، engine.py، exporter.py، shapes.py، coupler_shapes.json | بازسازی لایه نمایشی بدون تغییر منطق؛ حفظ locale انگلیسی اعداد، RTL، COM و خروجی. |
| checklists-permit | `7-چک لیست . پرمیت/برنامه چک لیست (ویندوز)/resources/app/renderer/index.html` | Electron، HTML مستقل، build/presets/permit/xlsx | HTML نهایی و نسخه standalone دارای blob یکسان؛ renderer قدیمی .workbuddy-ai متفاوت؛ تست build و Excel. |
| checklists-asbuilt-shop | `7-چک لیست . پرمیت/چک لیست ازبیلت و شاپ/چک لیست ازبیلت و شاپ (ویندوز)/resources/app/renderer/index.html` | Electron، seed_asbuilt.py، seed_shop.py، Excel | renderer و دو HTML مستقل blob یکسان؛ حفظ داده و فرآیند جداگانه. |
| correspondence | `8-مکاتبه گر/مکاتبه گر (ویندوز)/resources/app/` | renderer، preload/main، lib/compose, docx, pdf, xlsx, template, tokens, zip؛ آرشیو و مسیرها | ثبت مسیر واقعی userData، preview و export و تطابق اسناد. |

## سطح‌های کاری مشاهده‌شده (اولیه)
- قرارداد: داشبورد و آلارم‌ها، جدول قراردادها، قرارداد جدید هفت مرحله، صورت‌وضعیت‌ها و اسکن، استعلام قیمت، پیمانکاران و تنظیمات؛ اطلاعات حقیقی/حقوقی، اقلام، قیمت، تعهدات و پیوست‌ها.
- انبار: بالانس متریال، سفارش کالا، ورودی متریال، مصالح، تنظیمات؛ گروه، کد، شرح، مشخصات، واحد، مقدار، محل مصرف، تاریخ، شماره، مقصد، درخواست‌کننده؛ واردات ASA/Excel/RDF، ثبت مصرف و چاپ A5. پای کار = وارده − مصرف، مانده سفارش = سفارش − وارده.
- ATT Maker: حذف، تبدیل PL به میلگرد/خاموت، تبدیل f به خطوط، Text/Mtext، میلگردهای طولی، دوبخشی و سنجاقی، ایجاد میلگردها، لیستوفرگیری، رندسازی و خروجی اکسل طبق README.
- متره میلگرد: ۱۳ سقف و ۷ فونداسیون، اقلام میلگرد، اورلب، خرک، اسپیسر، پرت و هزینه؛ نمونه رادیه و وافل.
- متره بتن: قالب، سطح و حجم؛ CAD و انتخاب محدوده، خروجی اکسل.
- کوپلر: تنظیمات، راهنما، بررسی اتصال، خواندن از نقشه، خروجی اکسل، CSV، جدول در اتوکد، انتخاب بلاک/شکل و تنظیمات عمومی/اعضا.
- چک لیست و پرمیت و ازبیلت/شاپ: هر مجموعه preset، انتخاب، خروجی، قالب‌ها و داده مستقل حفظ شوند.
- مکاتبه گر: انتخاب قالب و مسیر، پیش‌نمایش، خروجی، آرشیو و تنظیمات؛ APIهای preload مرجع اتصال.

فهرست بالا جامع نیست؛ UI پویا، فیلدها و متن‌های دقیق با fixture و اجرای مرجع ثبت می‌شوند. داده واقعی کاربران نباید وارد مخزن عمومی شود. هیچ رفتار یا فرمولی با برداشت از نام فایل جایگزین نشود.
