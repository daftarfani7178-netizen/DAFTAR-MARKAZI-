/* ============================================================
   ui-settings.js — تنظیمات، انواع قرارداد سفارشی، کتابخانه تعهدات،
   پشتیبان‌گیری و اطلاعات ذخیره‌سازی
   ============================================================ */
(function (global) {
  'use strict';
  var U = global.U, UI = global.UI, Store = global.Store, LIB = global.LIB;

  var info = null;

  /* ---------- کارت پوشه مشترک ---------- */
  function networkCard() {
    if (!Store.isServer()) return '';
    var info = Store.serverInfo() || {};
    var dir = info.dataDir || '';
    var file = (info.dataFile || '').split('\\').pop();
    return '<div class="card" style="margin-bottom:16px"><div class="card-h"><h2>پوشه مشترک برنامه</h2>' +
      '<span class="badge b-ok">همه یک داده</span></div><div class="card-b">' +
      '<p style="font-size:12.5px;color:var(--muted);line-height:1.9;margin-top:0">' +
      'این برنامه از همان پوشه‌ای اجرا می‌شود که فایل داده‌اش در آن است. هر کسی این پوشه را باز کند و ' +
      'فایل اجرایی را اجرا کند، <b>همین داده</b> را می‌بیند و تغییراتش برای بقیه هم ذخیره می‌شود. ' +
      'هیچ رایانه‌ای نقش سرور ندارد.</p>' +
      '<div class="net-url"><code>' + U.esc(dir) + '</code>' +
      '<button class="btn btn-xs btn-ghost" data-copy="' + U.esc(dir) + '">کپی مسیر</button></div>' +
      '<div style="font-size:12px;color:var(--muted);margin-top:8px">' +
      'فایل داده: <b>' + U.esc(file) + '</b> | ' +
      'نسخه: <b>' + UI.num(Store.rev() || 1) + '</b>' +
      '</div>' +
      '<div class="hint" style="margin-top:8px">' +
      'اگر پوشه روی درایو مشترک شبکه است، همه همکاران همان پوشه را باز کنند (می‌توانید برایش میان‌بر بسازید). ' +
      'هم‌زمانی دو نفر هم مشکلی ایجاد نمی‌کند؛ تغییرات با هم ادغام می‌شوند.</div>' +
      '</div></div>';
  }

  function render(root) {
    var db = Store.get();
    var st = db.settings;

    var html = networkCard() + '<div class="grid g-2" style="align-items:start">';

    /* ---------- کارفرما ---------- */
    html += '<div class="card"><div class="card-h"><h2>مشخصات کارفرما</h2>' +
      '<span class="sub">در تمام قراردادها استفاده می‌شود</span></div><div class="card-b">' +
      '<div class="field"><label>نام شرکت</label><input class="input" id="s-name" value="' + U.esc(st.company.name || '') + '"></div>' +
      '<div class="field"><label>نشانی</label><textarea class="textarea" id="s-addr" style="min-height:60px">' + U.esc(st.company.address || '') + '</textarea></div>' +
      '<div class="row-2">' +
      '<div class="field"><label>نماینده / مدیرعامل</label><input class="input" id="s-rep" value="' + U.esc(st.company.rep || '') + '"></div>' +
      '<div class="field"><label>سمت</label><input class="input" id="s-title" value="' + U.esc(st.company.repTitle || '') + '"></div>' +
      '</div>' +
      '<div class="row-2">' +
      '<div class="field"><label>شماره ثبت</label><input class="input" id="s-reg" value="' + U.esc(st.company.regNo || '') + '"></div>' +
      '<div class="field"><label>کد اقتصادی</label><input class="input" id="s-eco" value="' + U.esc(st.company.econCode || '') + '"></div>' +
      '</div>' +
      '<div class="row-2">' +
      '<div class="field"><label>پروژه پیش‌فرض</label><input class="input" id="s-proj" value="' + U.esc(st.project || '') + '"></div>' +
      '<div class="field"><label>شهر</label><input class="input" id="s-city" value="' + U.esc(st.city || '') + '"></div>' +
      '</div>' +
      '<div class="field"><label>نشانی پیش‌فرض کارگاه</label>' +
      '<textarea class="textarea" id="s-site" style="min-height:60px" placeholder="این نشانی خودکار در قرارداد جدید درج می‌شود">' + U.esc(st.defaultSite || '') + '</textarea>' +
      '<span class="hint">فیلد «محل اجرا» در هر قرارداد جدید با این متن پر می‌شود.</span></div>' +
      '<button class="btn btn-primary" id="s-save">ذخیره تنظیمات</button>' +
      '</div></div>';

    /* ---------- پیش‌فرض‌ها ---------- */
    html += '<div class="card"><div class="card-h"><h2>مقادیر پیش‌فرض قرارداد</h2></div><div class="card-b">' +
      '<div class="row-3">' +
      defField('حسن انجام کار (٪)', 'retentionPct') +
      defField('تضمین تعهدات (٪)', 'bondPct') +
      defField('سقف جرایم (٪)', 'penaltyCapPct') +
      '</div><div class="row-3">' +
      defField('دوره تضمین (ماه)', 'guaranteeMonths') +
      defField('روز ارائه صورت‌وضعیت', 'statementDay') +
      defField('مهلت پرداخت (روز)', 'paymentDays') +
      '</div><div class="row-3">' +
      defField('تجهیز کارگاه (روز)', 'mobilizeDays') +
      defField('پرت مجاز مصالح (٪)', 'wastePct') +
      defField('استهلاک پیش‌پرداخت (٪)', 'advanceRecoveryPct') +
      '</div>' +
      '<button class="btn btn-primary" id="s-save-def">ذخیره مقادیر پیش‌فرض</button>' +
      '</div></div>';

    html += '</div>';

    /* ---------- انواع قرارداد ---------- */
    var cats = global.CLAUSES.allCats();
    var custom = cats.filter(function (c) { return c.custom; });
    html += '<div class="card" style="margin-top:16px"><div class="card-h">' +
      '<h2>انواع قرارداد</h2><span class="sub">' + UI.num(cats.length) + ' نوع — ' + UI.num(custom.length) + ' سفارشی</span>' +
      '</div><div class="card-b">';
    html += '<div class="alert info" style="margin-bottom:10px"><div class="ico">i</div><div>' +
      '<span class="msg">برای هر نوع قرارداد، شرح دامنه، آیتم‌های پیش‌فرض، بندهای اختیاری و تعهدات پیشنهادی تعریف شده است. ' +
      'می‌توانید نوع دلخواه خود را اضافه کنید؛ در ویزارد قرارداد جدید قابل انتخاب خواهد بود.</span></div></div>';
    html += '<div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">' +
      '<button class="btn btn-primary btn-sm" id="cat-new">' + UI.ICONS.plus + ' نوع قرارداد جدید</button>' +
      '<input class="input" id="cat-q" placeholder="جستجو در انواع…" style="max-width:240px;padding:5px 10px;font-size:12.5px">' +
      '</div>';
    html += '<div style="max-height:420px;overflow:auto">';
    cats.forEach(function (c) {
      html += '<div class="type-row" data-cat="' + c.id + '">' +
        '<span class="nm">' + U.esc(c.name) + (c.custom ? ' <span class="badge b-ok">سفارشی</span>' : '') + '</span>' +
        '<span class="meta">' + UI.num((c.items || []).length) + ' آیتم</span>' +
        '<button class="btn btn-xs btn-ghost" data-catedit="' + c.id + '" title="ویرایش">' + UI.ICONS.edit + '</button>' +
        (c.custom ? '<button class="btn btn-xs btn-ghost" data-catdel="' + c.id + '" title="حذف">×</button>' : '') +
        '</div>';
    });
    html += '</div></div></div>';

    /* ---------- کتابخانه تعهدات ---------- */
    var obs = LIB.merged(db);
    html += '<div class="card" style="margin-top:16px"><div class="card-h">' +
      '<h2>کتابخانه تعهدات پیمانکار</h2><span class="sub">' + UI.num(obs.length) + ' گروه</span></div><div class="card-b">';
    html += '<div class="alert info" style="margin-bottom:10px"><div class="ico">i</div><div>' +
      '<span class="msg">متن هر گروه را می‌توانید ویرایش کنید؛ تغییرات در قراردادهای جدید اعمال می‌شود. ' +
      'گروه‌های سفارشی قابل حذف هستند.</span></div></div>';
    html += '<button class="btn btn-primary btn-sm" id="ob-new-g" style="margin-bottom:10px">' + UI.ICONS.plus + ' گروه تعهد جدید</button>';
    html += '<div style="max-height:460px;overflow:auto">';
    obs.forEach(function (g) {
      html += '<div class="type-row">' +
        '<span class="nm">' + U.esc(g.group) +
        (g.custom ? ' <span class="badge b-ok">سفارشی</span>' : '') +
        (g.edited ? ' <span class="badge">ویرایش‌شده</span>' : '') +
        (g.defaultOn ? ' <span class="badge b-warn">پایه</span>' : '') +
        '</span>' +
        '<span class="meta">' + UI.num(g.items.length) + ' بند</span>' +
        '<button class="btn btn-xs btn-ghost" data-obedit="' + g.id + '">' + UI.ICONS.edit + '</button>' +
        (g.custom ? '<button class="btn btn-xs btn-ghost" data-obdel="' + g.id + '">×</button>' : '') +
        '</div>';
    });
    html += '</div></div></div>';

    /* ---------- ذخیره‌سازی و پشتیبان ---------- */
    html += '<div class="card" style="margin-top:16px"><div class="card-h"><h2>ذخیره‌سازی و پشتیبان‌گیری</h2>' +
      (Store.isServer() ? '<span class="badge b-ok">ذخیره در فایل مشترک</span>' : '<span class="badge b-warn">حافظه مرورگر</span>') +
      '</div><div class="card-b">' +
      '<p style="font-size:12.5px;color:var(--muted)">' + (Store.isServer()
        ? 'داده‌ها به‌صورت خودکار در فایل زیر (داخل همین پوشه) ذخیره می‌شوند؛ هر کسی برنامه را از این پوشه اجرا کند، همین داده را می‌بیند.'
        : 'داده‌ها در حافظه همین مرورگر ذخیره می‌شوند. برای ذخیره در فایل و اجرای مستقل، از نسخه EXE استفاده کنید.') + '</p>' +
      '<div id="data-path" style="font-size:12px;background:var(--panel-2);border-radius:8px;padding:8px 10px;margin-bottom:10px;word-break:break-all"></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button class="btn btn-primary btn-sm" id="s-export">' + UI.ICONS.download + ' دریافت فایل پشتیبان (JSON)</button>' +
      (Store.isServer() ? '<button class="btn btn-ghost btn-sm" id="s-open-data">باز کردن پوشه داده‌ها</button>' : '') +
      (Store.isServer() ? '<button class="btn btn-danger btn-sm" id="s-quit">بستن برنامه</button>' : '') +
      (Store.isServer() ? '<button class="btn btn-ghost btn-sm" id="s-server-backup">پشتیبان روی دیسک</button>' : '') +
      '<label class="btn btn-ghost btn-sm" style="cursor:pointer">بازیابی از فایل<input type="file" id="s-import" accept=".json" style="display:none"></label>' +
      '<button class="btn btn-danger btn-sm" id="s-reset">پاک‌سازی کامل داده‌ها</button>' +
      '</div>' +
      '<div style="margin-top:12px;font-size:12px;color:var(--muted)">' +
      'قرارداد: <b>' + UI.num(db.contracts.length) + '</b> | ' +
      'پیمانکار: <b>' + UI.num(db.contractors.length) + '</b> | ' +
      'صورت‌وضعیت: <b>' + UI.num(db.statements.length) + '</b> | ' +
      'آخرین تغییر: <b>' + (db.updatedAt ? new Date(db.updatedAt).toLocaleString('fa-IR') : '—') + '</b>' +
      '</div></div></div>';

    /* ---------- راهنما ---------- */
    html += '<div class="card" style="margin-top:16px"><div class="card-h"><h2>راهنمای سریع</h2></div><div class="card-b">' +
      '<div class="grid g-3">' +
      helpCard('۱. قرارداد بسازید', 'از «قرارداد جدید» موضوع را بنویسید؛ نوع قرارداد، شرح دامنه و آیتم‌ها خودکار پیشنهاد می‌شود. ' +
        'در مرحله «تعهدات» گروه‌های لازم را انتخاب/ویرایش و در «بررسی هوشمند» آلارم‌ها را ببینید.') +
      helpCard('۲. جدول قراردادها', 'مبلغ، مدت، روزهای باقیمانده، تجمعی صورت‌وضعیت، وضعیت امضا/تأیید/لغو و آلارم الحاقیه.') +
      helpCard('۳. صورت‌وضعیت', 'ریز متره را وارد کنید؛ خلاصه متره، ریز مالی، خلاصه مالی و روکش خودکار پر و در ۶ شیت اکسل خروجی می‌شود.') +
      '</div></div></div>';

    root.innerHTML = html;

    /* ---------- رویدادها ---------- */
    UI.qa('[data-copy]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var txt = b.getAttribute('data-copy');
        var done = function () { UI.toast('آدرس کپی شد: ' + txt, 'ok'); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(done).catch(function () { fallbackCopy(txt, done); });
        } else {
          fallbackCopy(txt, done);
        }
      });
    });

    function fallbackCopy(txt, done) {
      var ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); }
      catch (e) { UI.toast('کپی نشد؛ آدرس را دستی انتخاب کنید', 'err'); }
      document.body.removeChild(ta);
    }

    UI.q('#s-save', root).addEventListener('click', function () {
      st.company.name = UI.q('#s-name', root).value.trim();
      st.company.address = UI.q('#s-addr', root).value.trim();
      st.company.rep = UI.q('#s-rep', root).value.trim();
      st.company.repTitle = UI.q('#s-title', root).value.trim();
      st.company.regNo = UI.q('#s-reg', root).value.trim();
      st.company.econCode = UI.q('#s-eco', root).value.trim();
      st.project = UI.q('#s-proj', root).value.trim();
      st.city = UI.q('#s-city', root).value.trim();
      st.defaultSite = UI.q('#s-site', root).value.trim();
      Store.save(true);
      UI.toast('تنظیمات ذخیره شد', 'ok');
      global.App.refreshShell();
    });

    UI.q('#s-save-def', root).addEventListener('click', function () {
      UI.qa('[data-def]', root).forEach(function (inp) {
        st.defaults[inp.getAttribute('data-def')] = U.parseNum(inp.value);
      });
      Store.save(true);
      UI.toast('مقادیر پیش‌فرض ذخیره شد', 'ok');
    });

    // انواع قرارداد
    var cq = UI.q('#cat-q', root);
    if (cq) cq.addEventListener('input', U.debounce(function () {
      var t = U.norm(cq.value);
      UI.qa('[data-cat]', root).forEach(function (r) {
        r.style.display = (!t || U.norm(r.textContent).indexOf(t) >= 0) ? '' : 'none';
      });
    }, 180));

    UI.q('#cat-new', root).addEventListener('click', function () { catForm(null); });
    UI.qa('[data-catedit]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-catedit');
        var c = global.CLAUSES.allCats().filter(function (x) { return x.id === id; })[0];
        catForm(c);
      });
    });
    UI.qa('[data-catdel]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-catdel');
        UI.confirm('این نوع قرارداد سفارشی حذف شود؟', { danger: true, yes: 'حذف' }).then(function (ok) {
          if (!ok) return;
          st.customCats = (st.customCats || []).filter(function (x) { return x.id !== id; });
          Store.save(true);
          render(root);
        });
      });
    });

    // کتابخانه تعهدات
    UI.q('#ob-new-g', root).addEventListener('click', function () {
      global.Wizard.editObligation({
        title: 'گروه تعهد جدید', group: '', items: [''],
        onSave: function (g) {
          st.customObs = st.customObs || [];
          st.customObs.push({ id: U.uid('co'), group: g.group, items: g.items, cats: ['*'], defaultOn: false });
          Store.save(true);
          UI.toast('گروه تعهد اضافه شد', 'ok');
          render(root);
        }
      });
    });
    UI.qa('[data-obedit]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-obedit');
        var g = LIB.byId(obs, id);
        if (!g) return;
        global.Wizard.editObligation({
          title: 'ویرایش گروه تعهد', group: g.group, items: g.items.slice(),
          onSave: function (res) {
            if (g.custom) {
              var c = (st.customObs || []).filter(function (x) { return x.id === id; })[0];
              if (c) { c.group = res.group; c.items = res.items; }
            } else {
              st.obOverrides = st.obOverrides || {};
              st.obOverrides[id] = { group: res.group, items: res.items };
            }
            Store.save(true);
            UI.toast('تعهدات به‌روزرسانی شد', 'ok');
            render(root);
          }
        });
      });
    });
    UI.qa('[data-obdel]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-obdel');
        UI.confirm('این گروه تعهد حذف شود؟', { danger: true, yes: 'حذف' }).then(function (ok) {
          if (!ok) return;
          st.customObs = (st.customObs || []).filter(function (x) { return x.id !== id; });
          Store.save(true);
          render(root);
        });
      });
    });

    // پشتیبان
    UI.q('#s-export', root).addEventListener('click', function () {
      var bytes = new TextEncoder().encode(Store.exportJson());
      U.download(bytes, 'backup-contracts-' + U.jStr(U.todayJ()).replace(/\//g, '-') + '.json', 'application/json');
      UI.toast('فایل پشتیبان ساخته شد', 'ok');
    });

    var od = UI.q('#s-open-data', root);
    if (od) od.addEventListener('click', function () {
      fetch('api/open-data', { method: 'POST' }).then(function () {
        UI.toast('پوشه داده‌ها باز شد', 'ok');
      }).catch(function () { UI.toast('باز کردن پوشه ممکن نشد', 'err'); });
    });

    var qt = UI.q('#s-quit', root);
    if (qt) qt.addEventListener('click', function () {
      UI.confirm('برنامه بسته شود؟<br><span style="font-size:12px;color:var(--muted)">' +
        'داده‌ها ذخیره شده‌اند و با اجرای مجدد میان‌بر، همه‌چیز بازمی‌گردد.</span>',
        { yes: 'بستن برنامه' }).then(function (ok) {
        if (!ok) return;
        fetch('api/quit', { method: 'POST' }).then(function () {
          UI.modal({
            title: 'برنامه بسته شد',
            dismissable: false,
            body: '<div style="text-align:center;padding:10px 0">' +
              '<div style="font-size:15px;font-weight:700;color:var(--brand);margin-bottom:6px">سامانه با موفقیت بسته شد</div>' +
              '<p style="font-size:12.5px;color:var(--muted);margin:0">برای اجرای مجدد، روی میان‌بر «سامانه قرارداد و صورت‌وضعیت» ' +
              'روی دسکتاپ یا منوی استارت کلیک کنید.</p></div>',
            footer: '<button class="btn btn-primary" data-act="reload">تلاش برای اتصال مجدد</button>',
            onOpen: function (m) {
              m.root.addEventListener('click', function (e) {
                if (e.target.closest('[data-act="reload"]')) location.reload();
              });
            }
          });
        }).catch(function () { UI.toast('خطا در بستن برنامه', 'err'); });
      });
    });

    var sb = UI.q('#s-server-backup', root);
    if (sb) sb.addEventListener('click', function () {
      Store.serverBackup().then(function (r) {
        if (r && r.ok) UI.toast('پشتیبان ذخیره شد: ' + r.file, 'ok', 6000);
        else UI.toast('خطا در پشتیبان‌گیری', 'err');
      }).catch(function () { UI.toast('خطا در پشتیبان‌گیری', 'err'); });
    });

    UI.q('#s-import', root).addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          Store.importJson(rd.result);
          UI.toast('داده‌ها بازیابی شد', 'ok');
          global.App.go('dashboard');
        } catch (err) {
          UI.toast('فایل معتبر نیست: ' + err.message, 'err');
        }
      };
      rd.readAsText(f);
    });

    UI.q('#s-reset', root).addEventListener('click', function () {
      UI.confirm('تمام قراردادها، پیمانکاران و صورت‌وضعیت‌ها حذف شوند؟<br>' +
        '<span style="color:var(--danger)">این عملیات قابل بازگشت نیست. ابتدا پشتیبان بگیرید.</span>',
        { danger: true, yes: 'پاک کن' }).then(function (ok) {
        if (!ok) return;
        Store.reset(true);
        UI.toast('داده‌ها پاک شد', 'ok');
        global.App.go('dashboard');
      });
    });

    // اطلاعات مسیر داده
    var dp = UI.q('#data-path', root);
    if (Store.isServer()) {
      Store.dataInfo().then(function (i) {
        info = i;
        dp.innerHTML = 'فایل داده: <b>' + U.esc(i.dataFile || '—') + '</b>';
      }).catch(function () { dp.textContent = 'مسیر فایل در دسترس نیست.'; });
    } else {
      dp.textContent = 'حالت اجرا: مرورگر (بدون فایل داده) — برای ذخیره دائمی از نسخه EXE استفاده کنید.';
    }
  }

  /* ---------- فرم نوع قرارداد ---------- */
  function catForm(c) {
    var db = Store.get();
    var isNew = !c;
    var data = c || { id: U.uid('cc'), name: '', keywords: [], scope: '', items: [], clauses: [], obligations: [], custom: true };
    var obList = LIB.merged(db);

    var itemsText = (data.items || []).map(function (it) {
      return [it.desc, it.unit, U.parseNum(it.qty), U.parseNum(it.price)].join(' | ');
    }).join('\n');

    var m = UI.modal({
      title: isNew ? 'نوع قرارداد جدید' : 'ویرایش نوع قرارداد',
      size: 'xwide',
      body:
        '<div class="row-2">' +
        '<div class="field"><label class="req">نام نوع قرارداد</label>' +
        '<input class="input" id="cf-name" value="' + U.esc(data.name || '') + '" placeholder="مثال: اجرای نمای کامپوزیت"></div>' +
        '<div class="field"><label>کلیدواژه‌ها (با کاما جدا کنید)</label>' +
        '<input class="input" id="cf-kw" value="' + U.esc((data.keywords || []).join('، ')) + '" placeholder="نما، کامپوزیت، کرتین وال">' +
        '<span class="hint">برای تشخیص خودکار نوع قرارداد از روی موضوع استفاده می‌شود.</span></div>' +
        '</div>' +
        '<div class="field"><label>شرح دامنه کار (ماده موضوع قرارداد)</label>' +
        '<textarea class="textarea" id="cf-scope" style="min-height:90px">' + U.esc(data.scope || '') + '</textarea></div>' +
        '<div class="field"><label>آیتم‌های پیش‌فرض — هر خط: شرح | واحد | مقدار | قیمت واحد</label>' +
        '<textarea class="textarea" id="cf-items" style="min-height:110px;font-size:12px">' + U.esc(itemsText) + '</textarea>' +
        '<span class="hint">مثال: اجرای نمای کامپوزیت با زیرسازی | مترمربع | 1000 | 4500000</span></div>' +
        '<div class="grid g-2">' +
        '<div><div class="section-title">بندهای اختیاری پیشنهادی</div><div style="max-height:190px;overflow:auto">' +
        global.CLAUSES.OPTIONAL.map(function (o) {
          var on = (data.clauses || []).indexOf(o.id) >= 0;
          return '<label class="check" style="padding:3px 0"><input type="checkbox" data-cf-clause="' + o.id + '"' + (on ? ' checked' : '') + '>' +
            '<span>' + U.esc(o.title) + '</span></label>';
        }).join('') + '</div></div>' +
        '<div><div class="section-title">تعهدات پیشنهادی</div><div style="max-height:190px;overflow:auto">' +
        obList.map(function (g) {
          var on = (data.obligations || []).indexOf(g.id) >= 0;
          return '<label class="check" style="padding:3px 0"><input type="checkbox" data-cf-ob="' + g.id + '"' + (on ? ' checked' : '') + '>' +
            '<span>' + U.esc(g.group) + '</span></label>';
        }).join('') + '</div></div>' +
        '</div>',
      footer: '<button class="btn btn-primary" data-act="save">ذخیره</button>' +
        '<button class="btn btn-ghost" data-act="cancel">انصراف</button>'
    });

    m.root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.getAttribute('data-act') === 'cancel') { m.close(); return; }

      var name = UI.q('#cf-name', m.root).value.trim();
      if (!name) { UI.toast('نام نوع قرارداد را وارد کنید', 'err'); return; }

      var items = UI.q('#cf-items', m.root).value.split('\n').map(function (line) {
        var p = line.split('|').map(function (x) { return x.trim(); });
        if (!p[0]) return null;
        return { desc: p[0], unit: p[1] || '', qty: U.parseNum(p[2]), price: U.parseNum(p[3]) };
      }).filter(Boolean);

      var clauses = UI.qa('[data-cf-clause]', m.root).filter(function (x) { return x.checked; })
        .map(function (x) { return x.getAttribute('data-cf-clause'); });
      var obligations = UI.qa('[data-cf-ob]', m.root).filter(function (x) { return x.checked; })
        .map(function (x) { return x.getAttribute('data-cf-ob'); });

      var obj = {
        id: data.id, custom: true, name: name,
        keywords: UI.q('#cf-kw', m.root).value.split(/[،,]/).map(function (t) { return t.trim(); }).filter(Boolean),
        scope: UI.q('#cf-scope', m.root).value.trim(),
        items: items, clauses: clauses, obligations: obligations
      };

      var st = Store.get().settings;
      st.customCats = st.customCats || [];
      var i = st.customCats.findIndex(function (x) { return x.id === obj.id; });
      if (i >= 0) st.customCats[i] = obj; else st.customCats.push(obj);
      Store.save(true);
      UI.toast('نوع قرارداد ذخیره شد', 'ok');
      m.close();
      render(UI.q('#view'));
    });
  }

  function defField(label, key) {
    var v = Store.get().settings.defaults[key];
    return '<div class="field"><label>' + label + '</label>' +
      '<input class="input num" data-def="' + key + '" value="' + (v === undefined ? '' : v) + '"></div>';
  }

  function helpCard(t, d) {
    return '<div style="background:var(--panel-2);border-radius:10px;padding:12px">' +
      '<div style="font-weight:700;color:var(--brand);font-size:12.5px;margin-bottom:4px">' + t + '</div>' +
      '<div style="font-size:12px;color:var(--ink-2);line-height:1.8">' + d + '</div></div>';
  }

  global.Settings = { render: render };
})(window);
