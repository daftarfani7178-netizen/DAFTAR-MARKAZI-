# فاز ۳ — مرحله ۳A: پایلوت چک‌لیست‌ها

> **Current acceptance authority:** [Phase 3 final acceptance register](phase-3-final-acceptance.md). The older gates and manual LISP instructions below are historical records, not current requirements. Independent LISP execution, APPLOAD, and standalone JSON import are explicitly out of scope.


مبنای توسعه: 0ad11e37c35ce25418fe4e05b96e88ea09efec65. این کامیت انتقال کامل فاز سه یا تأیید تطابق عملی نیست. دو ماژول چک‌لیست به‌صورت آزمایشی در WebContentsView داخلی میزبان می‌شوند؛ HTML اصلی و کد محاسبه و خروجی بدون بازنویسی بارگذاری می‌شوند. اجرای آزمایشی نیازمند کلیک آگاهانه کاربر است. برنامه‌های مستقل و main گیت تغییر نمی‌کنند.

## خط مبنا
- پرمیت: `7-چک لیست . پرمیت/برنامه چک لیست (ویندوز)/resources/app/renderer/index.html` blob `ac8f742c076bfcb380c51c5f0ba444911d193f59`؛ کلید localStorage `chk.abnieh.v1`، IndexedDB `chk-store` (قالب). HTML مستقل و renderer ویندوز blob یکسان دارند. خروجی blob XLSX و print، فونت Google خارجی.
- ازبیلت/شاپ: `7-چک لیست . پرمیت/چک لیست ازبیلت و شاپ/چک لیست ازبیلت و شاپ (ویندوز)/resources/app/renderer/index.html` blob `cfe414fcf8aceaaec2f2d83bd319527bcfd0445c`؛ کلید `asbuilt_shop_checklist_v1` و پسوند theme؛ پشتیبان/بازیابی JSON، XLS/XLSX، print و confirm حذف، فونت جاسازی‌شده.
- پوشه داده مستقل ازبیلت نسخه قدیمی: %APPDATA%/AsBuiltChecklist؛ مسیر واقعی پرمیت باید در Windows ثبت شود.

## حفاظت و محدودیت
- هر ماژول partition پایدار مجزا دارد و **داده قدیمی خودکار کپی یا خوانده نمی‌شود**. این محیط پایلوت فقط برای داده مصنوعی است؛ به جای نسخه عملیاتی استفاده نشود. برای ازبیلت از backup/restore خود برنامه با داده آزمایشی استفاده شود. برای پرمیت، انتقال localStorage و IndexedDB قالب نیازمند روش مهاجرت/بازگشت تأییدشده است.
- SHA Git renderer قبل از loadFile کنترل می‌شود؛ CRLF/LF معادل پذیرفته می‌شود. هیچ فایل legacy تغییر نمی‌کند. پنل تنها از checkout کامل با مسیرهای موجود کار می‌کند؛ EXE بسته‌بندی‌شده نیست.
- یک BrowserWindow و دو WebContentsView جدا، sandbox، عدم Node و preload در renderer قدیمی، منع popup/navigation/permission و شبکه خارجی. برای پرمیت فونت خارجی مسدود و fallback ممکن است؛ ظاهر دقیق هنوز تطبیق نشده. CSS داخلی ماژول‌ها بدون بازنویسی است؛ نوار میزبان از توکن‌های فاز دو استفاده می‌کند.
- دانلود فقط blob مجاز و پسوندهای شناخته‌شده، Save As بومی و لغو؛ print و confirm موجود باید در Windows آزموده شوند. confirm بومی قدیمی هنوز به modal مشترک تبدیل نشده؛ تغییر آن قبل از ثبت متن/رفتار مرجع انجام نمی‌شود. میانبر Ctrl+K میزبان، hide/show حفظ view و session، resize و scroll نیازمند آزمون عملی.
- عدم اتصال به سرویس‌های مکاتبه‌گر، متره میلگرد یا بتن؛ این سه مرحله بعد از تعیین ASAR و تطابق IPC/فایل/CAD انجام می‌شوند.

## آزمون‌های لازم (هنوز اجرا نشده)
1. npm ci، npm test، npm run build، npm start روی Windows؛ اجرا در همان پنل، بدون EXE قدیمی.
2. تمام فیلدها/تب‌ها/متن‌ها/حالت‌های پویا و presetهای هر دو ماژول را در مرجع و پایلوت ثبت و مقایسه کنید.
3. پرمیت: چک/پاک کردن، اطلاعات پروژه، وارد کردن قالب، IndexedDB، خروجی Excel، print، restart، cancel Save As.
4. ازبیلت: جستجو، شاپ/ازبیلت، ویرایش و حذف/لغو، تم، backup و restore JSON، Excel و print، restart.
5. جابه‌جایی بین دو ماژول و داشبورد بدون از دست رفتن فرم، جستجوی Ctrl+K، collapse، DPI، پیام‌ها، خطای فایل و renderer، دانلود لغوشده.
6. مقایسه خروجی طلایی با fixture مصنوعی؛ طراحی مهاجرت داده و rollback؛ تأیید کاربر قبل از استفاده عملیاتی یا بازطراحی CSS.

آزمون‌های مستقل policy به مخزن اضافه شده‌اند. تست GUI/Windows و تطابق خروجی واقعی انجام نشده است. 

## مرحله ۳B — پوشش پنج فضای کاری (0.3.1)
- متره میلگرد: هر دو ASAR بررسی شدند؛ هر دو نسخه 2.0.0 و main.js یکسان، renderer جدیدتر داخل پوشه ویندوز (app.js 129633 و index.html 20426 بایت، در برابر 107103 و 19736). نسخه ویندوز به عنوان **کاندید** قفل SHA انتخاب شده؛ ASAR مستقیماً توسط Electron loadFile خوانده می‌شود؛ CSV، محاسبات و چاپ اصلی بدون بازنویسی. فونت CDN مسدود است. localStorage مستقل. نسخه قطعی پس از مقایسه نمونه‌های خروجی.
- بتن: index.html/app.js/styles.css/fonts.css نسخه ویندوز و مرورگری دارای blob یکسان‌اند؛ نسخه ویندوز قفل شده و renderer بدون تغییر اجرا می‌شود. adapter برای ذخیره XLSX، JSON با BOM، بازکردن JSON و ذخیره LISP با picker بومی. اتوماسیون CAD قدیمی SECURELOAD را صفر می‌کند؛ در پایلوت اجرا نمی‌شود و فایل موقت مشترک خوانده نمی‌شود. روش امن مورد تأیید و تست COM لازم است. 
- مکاتبه‌گر: renderer و تمام فایل‌های lib/font مرجع قفل شده‌اند. موتورهای اصلی compose/docx/xlsx/template/pdf.buildHtml بدون تغییر فراخوانی می‌شوند؛ نام‌گذاری از main.js اصلی استخراج و settings به صورت صریح تزریق شده. archive/settings/templates در userData مستقل؛ native picker برای قالب، خروجی و پوشه؛ Word/Excel و PDF با HTML اصلی و WebContentsView پنهان بدون BrowserWindow دوم. PDF worker و فونت/صفحه‌بندی هنوز آزموده نشده‌اند. برای PDF با سربرگ تصویری background اصلی بازاستفاده شده؛ rasterize قالب PDF، drag/drop مسیرها، بازکردن فایل در برنامه خارجی، reveal و حذف فایل خارج از پوشه آزمایشی عمداً محدود شده‌اند. پوشه خارج از پایلوت فقط با picker همان جلسه و Save As؛ هیچ فایل عملیاتی خودکار خوانده/پاک نمی‌شود. 
- پنج فضای کاری از طریق همان host ایزوله و بارگذاری منابع محلی دقیق؛ SHA قبل از اجرا، IPC بر اساس webContents و frame اصلی و allowlist اختصاصی. بدون کپی سورس یا تغییر legacy. نمونه‌ها و داده‌های واقعی خارج از partition پایلوت می‌مانند.

## گیت نهایی فاز سه (باز)
تست Windows/Electron و npm ci، آزمون تمام فیلدها و حالت‌ها، تطابق خروجی طلایی (میلگرد CSV/PDF رادیه و وافل؛ بتن XLSX/JSON و CAD؛ مکاتبه‌گر Word/Excel/PDF و قالب/آرشیو)، مهاجرت داده با rollback، فعال‌سازی امن CAD و قابلیت‌های محدودشده مکاتبه‌گر، تطبیق بصری با Design System بدون تغییر محتوای مرجع. نسخه 0.3.1 **پوشش آزمایشی هر پنج فضای کاری است نه پذیرش نهایی فاز سه**.

### کنترل پس از کامیت
۷ آزمون منطق policy، registry و نام‌گذاری با بازخوانی سورس ثبت‌شده و شبیه‌سازی path اجرا و موفق شدند؛ آزمون Node/Electron و I/O واقعی محسوب نمی‌شوند. import Electron برای خواندن بایت خام ASAR از `original-fs` استفاده می‌کند (بدون پیشوند node:).
