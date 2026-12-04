# دفتر مرکزی — فاز یک

پوسته مستقل Electron + Vite + JavaScript با زبان فارسی و RTL. هشت گروه و نه فضای کاری. **هنوز هیچ برنامه قدیمی به پوسته متصل نشده است**؛ داده و سورس فعلی دست‌نخورده هستند.

## اجرا در Windows
Node.js 22.12+ و npm لازم است. در ریشه مخزن:
```powershell
cd central-panel
npm install
npm test
npm run build
npm start
```
npm start دوباره build می‌کند و Electron را باز می‌کند. npm run dev فقط پیش‌نمایش مرورگر است. فونت وزیرمتن با Fontsource نصب و محلی bundle می‌شود؛ بدون CDN.

## امکانات
سایدبار راست ثابت و جمع‌شونده، ناوبری بدون بازکردن EXE، جستجو Ctrl+K، علاقه‌مندی، آخرین فضاهای کاری، تم روشن/تاریک/سیستم، تراکم، پیام و تأیید داخلی. هر ۹ فضای کاری placeholder صریح دارند. state پوسته در localStorage مستقل و view در DOM جلسه نگه داشته می‌شود. هیچ داده عملیاتی یا نمودار ساختگی وجود ندارد.

IPC فقط اطلاعات نسخه؛ contextIsolation، sandbox، عدم Node integration و منع popup/navigation/webview/permission. هیچ اجرای پردازش یا دسترسی فایل از renderer اضافه نشده.

جزئیات و گیت پذیرش: [فاز یک](docs/phase-1/README.md). [فاز صفر](docs/phase-0/README.md).
