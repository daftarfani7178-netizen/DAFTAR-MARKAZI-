# فاز دو — سیستم طراحی فارسی دفتر مرکزی

پایه توسعه: 237bbc07e2a471d7df6b55a83e2e8eea12b60e91. نسخه 0.2.0؛ فقط central-panel. مطابق قرارداد مصوب فاز صفر، پیاده‌سازی مستقل و بدون کپی کد یا دارایی آرشیو Gr8r Studio با مجوز نامشخص. فونت Vazirmatn از Fontsource، آیکون Lucide نسخه 0.468.0 با importهای مشخص و بدون CDN. مجوزهای خود پکیج‌ها و انتشار تجاری باید هنگام بسته‌بندی بررسی و همراه بسته حفظ شوند.

## ساختار
- `src/styles/tokens.css`: توکن معنایی رنگ، تم، فونت، اندازه، فاصله، radius، تراکم، نمودار؛ alias برای پوسته موجود.
- `src/styles/design-system.css`: کامپوننت‌های scope‌شده dm-؛ به CSS ماژول‌های legacy تزریق نشود.
- `src/design-system/model.js`: tone/variant allowlist، جستجوی فارسی، مرتب‌سازی، ناوبری RTL تب، محدودسازی progress.
- `src/design-system/icons.js`: آیکون‌های Lucide مشترک؛ shell و گالری از یک مرجع استفاده می‌کنند.
- `src/design-system/components.js`: element، button، iconButton، badge، panel، field، choice، alertBox، progress، stateView، tabs، dataTable، overlay. API DOM با متن امن؛ داده پویا از textContent، نه HTML.
- `src/design-system/gallery.js`: گالری در route سیستمی design-system، نه ماژول دهم. چهار تب مبانی، فرم، داده و بازخورد؛ جستجو/مرتب‌سازی، اعتبارسنجی، toast، modal/drawer و نمونه نمودار.

## قرارداد استفاده در فاز سه
کامپوننت‌های جدید فقط برای presentation/adapter؛ هیچ نام فیلد، گزینه، تب، متن، پیش‌فرض، اعتبارسنجی یا منطق legacy از گالری برداشت یا جایگزین نشود. UI واقعی از خط مبنای همان ماژول ساخته شود. تاریخ میلادی گالری تنها نمونه کنترل native است؛ نوع تقویم و ارقام هر برنامه باید حفظ شود. جدول نمونه هیچ API ندارد. نمودار CSS آموزشی است؛ Chart.js و اتصال خواندنی واقعی در فاز شش.

نمونه:
```js
import {button, field, badge, dataTable, overlay} from './design-system/components.js';
const save = button('متن دقیق دکمه مرجع', {variant:'primary', onClick: legacyAction});
```

## گیت پذیرش
- npm install، npm test، npm run build و npm start؛ lockfile پس از نصب معتبر ثبت شود.
- باز کردن سیستم طراحی از سایدبار بدون پنجره جدید. کنترل همه ۴ تب، keyboard، focus، Escape، دیالوگ و drawer؛ جستجو و sort جدول؛ اعتبارسنجی فرم؛ هر دکمه فعال.
- تم روشن/تاریک/سیستم، تراکم عادی/متراکم، Vazirmatn و Lucide بدون اینترنت بعد از نصب، RTL و LTR مقادیر مهندسی، DPI 100–200%، contrast و focus.
- اطمینان از اینکه تنظیمات/علاقه‌مندی/recent فقط پوسته‌اند و هیچ برنامه اصلی فراخوانی نشده است.
- بررسی بصری روی ویندوز و تأیید کاربر قبل از مهاجرت. تست‌های عملی فاز صفر برای نخستین ماژول همچنان الزامی هستند.

## وضعیت آزمون
آزمون‌های مستقل منطق مدل و route اضافه شده‌اند. بررسی ایستا و اجرای منطق بدون DOM انجام می‌شود؛ نصب npm، build، تست مرورگر/Electron، بررسی بصری و accessibility عملی در این محیط تأیید نشده‌اند. هیچ تست اجرا نشده به عنوان PASS ثبت نشده است.
