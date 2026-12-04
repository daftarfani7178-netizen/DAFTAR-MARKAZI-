/* ============================================================
   ui-dashboard.js — داشبورد، آلارم‌ها و نمای کلی
   ============================================================ */
(function (global) {
  'use strict';
  var U = global.U, UI = global.UI, Store = global.Store;

  function render(root) {
    var db = Store.get();
    var contracts = db.contracts.filter(function (c) { return c.status !== 'canceled'; });
    var active = db.contracts.filter(function (c) { return c.status === 'approved' || c.status === 'signed'; });
    var totalAmount = active.reduce(function (a, c) { return a + Store.effAmount(c); }, 0);
    var cumAll = active.reduce(function (a, c) { return a + Store.cumulative(c.id).approved; }, 0);
    var alerts = Store.allAlerts();
    var critical = alerts.filter(function (a) { return a.level === 'critical'; });
    var warn = alerts.filter(function (a) { return a.level === 'warn'; });

    var expiring = db.contracts.filter(function (c) {
      if (c.status === 'canceled') return false;
      var s = Store.stats(c);
      return s.daysLeft !== null && s.daysLeft <= 30;
    }).sort(function (a, b) {
      return Store.stats(a).daysLeft - Store.stats(b).daysLeft;
    });

    var recentSt = db.statements.slice().sort(function (a, b) {
      return String(b.date).localeCompare(String(a.date));
    }).slice(0, 6);

    var html = '';

    // هشدار داده‌ی موقت
    if (Store.isMemOnly()) {
      html += UI.alertBox('warn', 'ذخیره‌سازی مرورگر غیرفعال است',
        'تغییرات فقط تا بستن صفحه باقی می‌ماند. برنامه را از طریق فایل <b>run.bat</b> اجرا کنید تا داده‌ها دائمی ذخیره شوند.');
    }

    // KPI
    html += '<div class="grid g-4" style="margin-bottom:18px">' +
      kpi('قراردادهای فعال', UI.num(active.length) + ' <small>از ' + UI.num(db.contracts.length) + '</small>',
        'در جریان اجرا', '') +
      kpi('مبلغ کل قراردادها', UI.money(totalAmount), 'ریال — قراردادهای فعال', 'ok') +
      kpi('جمع صورت‌وضعیت تأییدشده', UI.money(cumAll),
        'پیشرفت مالی ' + (totalAmount ? UI.pct(cumAll / totalAmount) : '۰٪'), '') +
      kpi('آلارم باز', UI.num(alerts.length) + ' <small>مورد</small>',
        UI.num(critical.length) + ' بحرانی، ' + UI.num(warn.length) + ' هشدار',
        critical.length ? 'danger' : (warn.length ? 'warn' : 'ok')) +
      '</div>';

    html += '<div class="grid" style="grid-template-columns:1.35fr 1fr;align-items:start">';

    // آلارم‌ها
    html += '<div class="card"><div class="card-h"><h2>آلارم‌ها و اقدامات لازم</h2>' +
      '<span class="sub">' + UI.num(alerts.length) + ' مورد</span></div><div class="card-b">';
    if (!alerts.length) {
      html += UI.alertBox('ok', 'همه‌چیز مرتب است', 'در حال حاضر آلارم فعالی وجود ندارد.');
    } else {
      alerts.slice(0, 14).forEach(function (a) {
        var ico = a.level === 'critical' ? '!' : (a.level === 'warn' ? '!' : 'i');
        html += '<div class="alert ' + a.level + '" style="cursor:pointer" data-goto="' + a.contractId + '">' +
          '<div class="ico">' + ico + '</div><div style="flex:1">' +
          '<span class="ttl">' + U.esc(a.text) + '</span>' +
          '<span class="msg">' + U.esc(a.contractor) + ' — قرارداد ' + U.esc(a.contractNo || '—') + '</span>' +
          '<div class="hint">' + U.esc(a.hint || '') + '</div></div>' +
          '<span class="badge ' + (a.kind === 'duration' ? 'b-warn' : (a.kind === 'amount' ? 'b-danger' : 'b-info')) + '">' +
          kindLabel(a.kind) + '</span></div>';
      });
      if (alerts.length > 14) {
        html += '<div style="text-align:center;padding:6px"><a href="#" data-view-link="contracts">مشاهده همه در جدول قراردادها ←</a></div>';
      }
    }
    html += '</div></div>';

    // نزدیک به انقضا
    html += '<div class="card"><div class="card-h"><h2>وضعیت زمانی قراردادها</h2>' +
      '<span class="sub">۳۰ روز آینده</span></div><div class="card-b tight">';
    if (!expiring.length) {
      html += UI.empty('🗓', 'قراردادی در آستانه اتمام نیست', 'هیچ قراردادی در ۳۰ روز آینده به پایان نمی‌رسد.');
    } else {
      html += '<table class="tbl"><thead><tr><th>پیمانکار</th><th>موضوع</th><th>تاریخ پایان</th><th>روز باقیمانده</th></tr></thead><tbody>';
      expiring.forEach(function (c) {
        var s = Store.stats(c);
        var cls = s.daysLeft < 0 ? 'row-danger' : 'row-warn';
        html += '<tr class="' + cls + '" style="cursor:pointer" data-goto="' + c.id + '">' +
          '<td class="strong">' + U.esc(s.contractor ? s.contractor.name : '—') + '</td>' +
          '<td style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + U.esc(c.subject) + '</td>' +
          '<td class="num">' + UI.jdate(s.end) + '</td>' +
          '<td class="num">' + (s.daysLeft < 0
            ? '<span class="badge b-danger">' + UI.num(Math.abs(s.daysLeft)) + ' روز گذشته</span>'
            : '<span class="badge ' + (s.daysLeft <= 14 ? 'b-warn' : 'b-ok') + '">' + UI.num(s.daysLeft) + ' روز</span>') +
          '</td></tr>';
      });
      html += '</tbody></table>';
    }
    html += '</div></div>';
    html += '</div>';

    // آخرین صورت‌وضعیت‌ها
    html += '<div class="card" style="margin-top:16px"><div class="card-h"><h2>آخرین صورت‌وضعیت‌ها</h2>' +
      '<a href="#" data-view-link="statements" class="sub">همه ←</a></div><div class="card-b tight">';
    if (!recentSt.length) {
      html += UI.empty('📄', 'صورت‌وضعیتی ثبت نشده', 'برای شروع، یک قرارداد را انتخاب و صورت‌وضعیت ایجاد کنید.',
        '<button class="btn btn-primary btn-sm" data-view-link="statements">ایجاد صورت‌وضعیت</button>');
    } else {
      html += '<table class="tbl"><thead><tr><th>شماره</th><th>پیمانکار</th><th>قرارداد</th><th>دوره</th>' +
        '<th>مبلغ دوره (ریال)</th><th>تجمعی (ریال)</th><th>وضعیت</th></tr></thead><tbody>';
      recentSt.forEach(function (s) {
        var c = Store.contractById(s.contractId);
        if (!c) return;
        var calc = Store.stCalc(c, s);
        var con = Store.contractorById(c.contractorId);
        html += '<tr style="cursor:pointer" data-st="' + s.id + '">' +
          '<td class="num strong">' + UI.num(s.no) + '</td>' +
          '<td>' + U.esc(con ? con.name : '—') + '</td>' +
          '<td class="num">' + U.esc(c.no) + '</td>' +
          '<td class="num" style="font-size:11px">' + UI.jdate(s.periodFrom) + ' تا ' + UI.jdate(s.periodTo) + '</td>' +
          '<td class="num">' + UI.money(calc.periodAmount) + '</td>' +
          '<td class="num">' + UI.money(calc.cumGross) + '</td>' +
          '<td class="center">' + (s.status === 'approved'
            ? '<span class="badge b-ok">تأیید شده</span>'
            : '<span class="badge b-warn">در جریان</span>') + '</td></tr>';
      });
      html += '</tbody></table>';
    }
    html += '</div></div>';

    root.innerHTML = html;

    // رویدادها
    UI.qa('[data-goto]', root).forEach(function (elm) {
      elm.addEventListener('click', function () {
        global.App.openContract(elm.getAttribute('data-goto'));
      });
    });
    UI.qa('[data-st]', root).forEach(function (elm) {
      elm.addEventListener('click', function () {
        global.App.openStatement(elm.getAttribute('data-st'));
      });
    });
    UI.qa('[data-view-link]', root).forEach(function (elm) {
      elm.addEventListener('click', function (e) {
        e.preventDefault();
        global.App.go(elm.getAttribute('data-view-link'));
      });
    });
  }

  function kindLabel(k) {
    return { duration: 'مدت', amount: 'مبلغ', status: 'وضعیت', statement: 'صورت‌وضعیت', addendum: 'الحاقیه', warranty: 'تضمین' }[k] || 'عمومی';
  }

  function kpi(lbl, val, hint, tone) {
    return '<div class="kpi ' + (tone || '') + '"><span class="lbl">' + lbl + '</span>' +
      '<span class="val">' + val + '</span><span class="hint">' + hint + '</span></div>';
  }

  global.Dashboard = { render: render };
})(window);
