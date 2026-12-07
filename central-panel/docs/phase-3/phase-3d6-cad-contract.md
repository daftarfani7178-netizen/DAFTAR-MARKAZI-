# Phase 3D6 — CAD data contract and offline preview
At the D6 baseline, no live CAD commands or IPC were enabled. The exact concrete workspace can import a user-selected JSON measurement, validate the schema, display a confirmation, and populate the manual field without saving or modifying an existing row automatically. The file is not authenticated; user must verify source.
Live bridge implementation must call measure(raw, expected) with request/document/mode from an active request; offline file selection does not prove freshness. Format:
{"version":1,"requestId":"unique-request","documentId":"unique-document","status":"done","mode":"area","insunits":4,"entities":[{"handle":"A","type":"LWPOLYLINE","closed":true,"area":12000000}]}
Units are drawing INSUNITS; for 0 require an explicitly confirmed factor. Multiple areas require areaResult {method:"cad-boolean-net"|"verified-disjoint",handles:[...unique handles],netArea:<actual drawing units squared>}. The native CAD worker must compute union/subtraction using selected outer/opening roles, not fabricate netArea; validate noncoplanar, self-intersecting or unsupported shapes. The validator checks result identity and bounds, not the truth of CAD geometry.
Length mode supports actual linear dimensions only (never angular). Duplicate handles removed only if consistent. Cancellation/empty do not apply data. No arbitrary commands, no change to SECURELOAD, no shared temporary file. Four pure JS test groups passed. Actual CAD export/COM worker, request-specific isolation, timeout/abort, native security settings, live UI and end-to-end acceptance are pending.

## مسیر زندهٔ محدود در ویندوز

فرمان ساخت پنل در ویندوز، خوانندهٔ C# را با کامپایلر .NET Framework می‌سازد. خواننده فقط به نمونهٔ باز AutoCAD متصل می‌شود و انتخاب از پیش انجام‌شده را می‌خواند. ورودی خواننده شناسهٔ درخواست و نوع اندازه‌گیری است. در Renderer مسیر، فرمان یا شناسهٔ شیء قابل ارسال نیست. خواننده نقشه را ذخیره نمی‌کند، افزونه یا LISP بار نمی‌کند و تنظیمات AutoCAD را تغییر نمی‌دهد.

مقدار SECURELOAD باید از پیش ۱ یا ۲ باشد. نقشه باید ذخیره‌شده باشد و شناسه و واحد آن در طول برداشت تغییر نکند. نقشهٔ بدون واحد نیازمند تعیین صریح واحد است. نتیجه قبل از پر کردن فرم به کاربر نمایش داده می‌شود و برای ثبت در پروژه باید قلم جداگانه ثبت شود. درخواست هم‌زمان رد می‌شود و مهلت هر فراخوان ۱۰ ثانیه است.

برای چندضلعی‌های خطی هم‌صفحه، اجتماع و تفاضل با هندسهٔ مرزهای برداشت‌شده انجام می‌شود. برای مرزهای منحنی بسته، حلقهٔ دارای قوس، بیضی، دایره، Region و Hatch ارتباطی، محاسبهٔ بومی AutoCAD با Regionهای یک پایگاه جداگانه اجرا می‌شود. مرزهای محاسبهٔ مرکب باید در یک صفحهٔ افقی نسبت به دستگاه مختصات جهان (WCS) باشند.

پس از خواندن، فهرست اشیای انتخاب‌شده در پنل نمایش داده می‌شود. بازشوها علامت می‌خورند و قبل از انتقال مقدار خالص به فرم، کاربر پیش‌نمایش را تأیید می‌کند. تغییر نقشه، اشیا، فرم یا ماژول پیش‌نمایش قبلی را برای اعمال نامعتبر می‌کند.

AutoCAD ActiveX در این محیط حلقه‌های Hatch غیرارتباطی را برنمی‌گرداند. مساحت یک Hatch غیرارتباطی منفرد قابل خواندن است. در محاسبهٔ مرکب باید مرز معتبر یا Region آن در AutoCAD انتخاب شود. قوس یا خط منفردِ باز سطح محسوب نمی‌شود. مسیر آفلاین جداگانه باقی است.

[مستند AutoCAD برای کپی به پایگاه دیگر](https://help.autodesk.com/cloudhelp/2024/KOR/AutoCAD-ActiveX-Reference/files/GUID-D9E0A89C-2D81-4141-8B88-B9AC6EAABD62.htm) · [مستند Region و عملیات Boolean](https://help.autodesk.com/cloudhelp/2024/ENU/AutoCAD-ActiveX-Reference/files/GUID-DFE47717-F7AF-443B-AD78-4E0BB60121C7.htm)
