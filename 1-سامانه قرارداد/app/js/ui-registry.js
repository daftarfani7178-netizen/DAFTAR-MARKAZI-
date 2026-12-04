/* ============================================================
   ui-registry.js — جدول قراردادها (شبیه اکسل) و فهرست پیمانکاران
   ============================================================ */
(function (global) {
  'use strict';
  var U = global.U, UI = global.UI, Store = global.Store;

  var state = { q: '', status: '', cat: '', onlyAlerts: false };

  function render(root) {
    var db = Store.get();
    var rows = db.contracts.map(function (c) {
      return { c: c, s: Store.stats(c) };
    });

    // فیلتر
    rows = rows.filter(function (r) {
      var c = r.c;
      if (state.status && c.status !== state.status) return false;
      if (state.cat && c.catId !== state.cat) return false;
      if (state.onlyAlerts && !r.s.alerts.length) return false;
      if (state.q) {
        var hay = U.norm([c.subject, c.no, (r.s.contractor && r.s.contractor.name) || '', c.site, c.project].join(' '));
        if (hay.indexOf(U.norm(state.q)) < 0) return false;
      }
      return true;
    });

    rows.sort(function (a, b) { return String(b.c.date).localeCompare(String(a.c.date)); });

    var totalAmount = rows.reduce(function (a, r) { return a + r.s.amount; }, 0);
    var totalCum = rows.reduce(function (a, r) { return a + r.s.cum.approved; }, 0);

    var html = '';
    html += '<div class="filters">' +
      '<input class="input" id="f-q" placeholder="جستجو: پیمانکار، موضوع، شماره قرارداد…" value="' + U.esc(state.q) + '" style="min-width:280px">' +
      '<select class="select" id="f-status">' +
      '<option value="">همه وضعیت‌ها</option>' +
      Object.keys(Store.STATUS).map(function (k) {
        return '<option value="' + k + '"' + (state.status === k ? ' selected' : '') + '>' + Store.STATUS[k].label + '</option>';
      }).join('') + '</select>' +
      '<select class="select" id="f-cat"><option value="">همه موضوعات</option>' +
      global.CLAUSES.allCats().map(function (c) {
        return '<option value="' + c.id + '"' + (state.cat === c.id ? ' selected' : '') + '>' + U.esc(c.name) + '</option>';
      }).join('') + '</select>' +
      '<label class="chip ' + (state.onlyAlerts ? 'active' : '') + '" id="f-alerts">⚠ فقط دارای آلارم</label>' +
      '<div class="spacer"></div>' +
      '<button class="btn btn-ghost btn-sm" id="btn-export">' + UI.ICONS.xls + ' خروجی اکسل</button>' +
      '<button class="btn btn-primary btn-sm" id="btn-new-c">' + UI.ICONS.plus + ' قرارداد جدید</button>' +
      '</div>';

    html += '<div class="card"><div class="card-h">' +
      '<h2>جدول مشخصات قرارداد و صورت‌وضعیت پیمانکاران جزء</h2>' +
      '<span class="sub">' + UI.num(rows.length) + ' قرارداد | جمع مبلغ: ' + UI.money(totalAmount) +
      ' ریال | صورت‌وضعیت: ' + UI.money(totalCum) + ' ریال</span></div>' +
      '<div class="card-b tight"><div class="table-wrap">';

    if (!rows.length) {
      html += UI.empty('📋', 'قراردادی یافت نشد', 'با دکمه «قرارداد جدید» اولین قرارداد را بسازید.',
        '<button class="btn btn-primary" id="btn-new-empty">' + UI.ICONS.plus + ' قرارداد جدید</button>');
    } else {
      html += '<table class="tbl tbl-compact"><thead><tr>' +
        '<th style="width:34px">#</th>' +
        '<th style="min-width:150px">نام پیمانکار</th>' +
        '<th style="min-width:240px">موضوع قرارداد</th>' +
        '<th>شماره</th><th>تاریخ</th><th>مبلغ قرارداد (ریال)</th>' +
        '<th>تاریخ پایان</th><th>مدت<br>(روز)</th><th>روز<br>باقیمانده</th>' +
        '<th>صورت‌وضعیت<br>تجمعی</th><th>باقیمانده<br>مبلغ</th><th>پیشرفت</th>' +
        '<th>وضعیت</th><th>الحاقیه</th><th style="width:118px">عملیات</th>' +
        '</tr></thead><tbody>';

      rows.forEach(function (r, i) {
        var c = r.c, s = r.s;
        var rowCls = '';
        if (s.alerts.some(function (a) { return a.level === 'critical'; })) rowCls = 'row-danger';
        else if (s.alerts.length) rowCls = 'row-warn';

        var daysCell = '—';
        if (s.daysLeft !== null) {
          if (s.daysLeft < 0) daysCell = '<span class="badge b-danger">' + UI.num(Math.abs(s.daysLeft)) + '−</span>';
          else if (s.daysLeft <= 14) daysCell = '<span class="badge b-warn">' + UI.num(s.daysLeft) + '</span>';
          else daysCell = '<span class="badge b-ok">' + UI.num(s.daysLeft) + '</span>';
        }

        var prog = Math.max(0, Math.min(1, s.progress));
        var progColor = prog >= 1 ? 'var(--danger)' : (prog > .85 ? 'var(--accent)' : 'var(--ok)');

        html += '<tr class="' + rowCls + '">' +
          '<td class="num">' + UI.num(i + 1) + '</td>' +
          '<td class="strong" data-open="' + c.id + '" style="cursor:pointer">' + U.esc(s.contractor ? s.contractor.name : '—') +
          (s.contractor && !s.contractor.idNo ? ' <span class="badge b-warn" title="شماره شناسایی ثبت نشده">!</span>' : '') + '</td>' +
          '<td style="max-width:300px" title="' + U.esc(c.subject) + '">' +
          '<div style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.6">' +
          U.esc(c.subject) + '</div></td>' +
          '<td class="num">' + U.esc(c.no || '—') + '</td>' +
          '<td class="num">' + UI.jdate(c.date) + '</td>' +
          '<td class="num strong">' + UI.money(s.amount) + '</td>' +
          '<td class="num">' + UI.jdate(s.end) + '</td>' +
          '<td class="num">' + (Store.effDuration(c) ? UI.num(Store.effDuration(c)) : '—') + '</td>' +
          '<td class="center">' + daysCell + '</td>' +
          '<td class="num">' + UI.money(s.cum.approved) + '</td>' +
          '<td class="num">' + UI.money(s.remaining) + '</td>' +
          '<td class="center" style="min-width:70px">' +
          '<div style="height:6px;background:#eef2f7;border-radius:4px;overflow:hidden">' +
          '<div style="height:100%;width:' + (prog * 100).toFixed(1) + '%;background:' + progColor + '"></div></div>' +
          '<span style="font-size:10.5px;color:var(--muted)">' + UI.pct(prog) + '</span></td>' +
          '<td class="center">' + UI.statusBadge(c.status) + '</td>' +
          '<td class="center">' + ((c.addenda || []).length
            ? '<span class="badge b-info">' + UI.num(c.addenda.length) + '</span>'
            : '<span style="color:#c3cdda">—</span>') + '</td>' +
          '<td class="center" style="white-space:nowrap">' +
          '<button class="btn btn-icon btn-ghost" title="صورت‌وضعیت" data-st="' + c.id + '">' + UI.ICONS.doc + '</button>' +
          '<button class="btn btn-icon btn-ghost" title="ویرایش قرارداد" data-edit="' + c.id + '">' + UI.ICONS.edit + '</button>' +
          '<button class="btn btn-icon btn-ghost" title="دانلود Word" data-docx="' + c.id + '">' + UI.ICONS.download + '</button>' +
          '</td></tr>';
      });

      html += '</tbody><tfoot><tr><td colspan="5">جمع کل</td>' +
        '<td class="num">' + UI.money(totalAmount) + '</td><td colspan="3"></td>' +
        '<td class="num">' + UI.money(totalCum) + '</td>' +
        '<td class="num">' + UI.money(totalAmount - totalCum) + '</td>' +
        '<td colspan="4"></td></tr></tfoot></table>';
    }
    html += '</div></div></div>';

    html += '<div class="grid g-3" style="margin-top:16px">' +
      '<div class="card"><div class="card-h"><h2>راهنمای رنگ‌ها</h2></div><div class="card-b">' +
      '<p style="font-size:12.5px;margin-bottom:6px"><span class="badge b-ok">۳۰</span> بیش از ۱۴ روز تا پایان قرارداد</p>' +
      '<p style="font-size:12.5px;margin-bottom:6px"><span class="badge b-warn">۱۲</span> کمتر از ۱۴ روز — نیاز به پیگیری تمدید</p>' +
      '<p style="font-size:12.5px;margin-bottom:0"><span class="badge b-danger">۸−</span> مدت قرارداد منقضی شده — الحاقیه لازم است</p>' +
      '</div></div>' +
      '<div class="card"><div class="card-h"><h2>خلاصه وضعیت</h2></div><div class="card-b">' +
      summaryLine('پیش‌نویس', rows.filter(function (r) { return r.c.status === 'draft'; }).length) +
      summaryLine('امضا شده', rows.filter(function (r) { return r.c.status === 'signed'; }).length) +
      summaryLine('تأیید شده', rows.filter(function (r) { return r.c.status === 'approved'; }).length) +
      summaryLine('ملغی شده', rows.filter(function (r) { return r.c.status === 'canceled'; }).length) +
      '</div></div>' +
      '<div class="card"><div class="card-h"><h2>الحاقیه‌ها</h2></div><div class="card-b">' +
      (function () {
        var withAdd = rows.filter(function (r) { return (r.c.addenda || []).length; });
        if (!withAdd.length) return '<p style="font-size:12.5px;color:var(--muted);margin:0">الحاقیه‌ای ثبت نشده است.</p>';
        return withAdd.map(function (r) {
          var a = Store.addendaAmount(r.c), d = Store.addendaDays(r.c);
          return '<p style="font-size:12px;margin-bottom:6px">' + U.esc(r.s.contractor ? r.s.contractor.name : '') +
            ': <b>' + UI.num(r.c.addenda.length) + '</b> الحاقیه' +
            (a ? ' | مبلغ ' + UI.money(a) : '') + (d ? ' | ' + UI.num(d) + ' روز' : '') + '</p>';
        }).join('');
      })() +
      '</div></div></div>';

    root.innerHTML = html;

    // رویدادها
    var fq = UI.q('#f-q', root);
    if (fq) fq.addEventListener('input', U.debounce(function () {
      state.q = fq.value; render(root);
      var n = UI.q('#f-q', root); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
    }, 260));
    var fs = UI.q('#f-status', root);
    if (fs) fs.addEventListener('change', function () { state.status = fs.value; render(root); });
    var fc = UI.q('#f-cat', root);
    if (fc) fc.addEventListener('change', function () { state.cat = fc.value; render(root); });
    var fa = UI.q('#f-alerts', root);
    if (fa) fa.addEventListener('click', function () { state.onlyAlerts = !state.onlyAlerts; render(root); });

    ['#btn-export'].forEach(function (s) {
      var b = UI.q(s, root); if (b) b.addEventListener('click', function () { exportXlsx(rows); });
    });
    ['#btn-new-c', '#btn-new-empty'].forEach(function (s) {
      var b = UI.q(s, root); if (b) b.addEventListener('click', function () { global.App.go('new'); });
    });
    UI.qa('[data-open]', root).forEach(function (e) {
      e.addEventListener('click', function () { global.App.openContract(e.getAttribute('data-open')); });
    });
    UI.qa('[data-edit]', root).forEach(function (e) {
      e.addEventListener('click', function () { global.App.editContract(e.getAttribute('data-edit')); });
    });
    UI.qa('[data-st]', root).forEach(function (e) {
      e.addEventListener('click', function () { global.App.go('statements', e.getAttribute('data-st')); });
    });
    UI.qa('[data-docx]', root).forEach(function (e) {
      e.addEventListener('click', function () {
        var c = Store.contractById(e.getAttribute('data-docx'));
        global.Wizard.buildDocx(c);
      });
    });
  }

  function summaryLine(lbl, n) {
    return '<div style="display:flex;justify-content:space-between;font-size:12.5px;padding:4px 0;border-bottom:1px dashed var(--line-2)">' +
      '<span style="color:var(--ink-2)">' + lbl + '</span><b>' + UI.num(n) + '</b></div>';
  }

  /* ---------------- خروجی اکسل جدول ---------------- */
  function exportXlsx(rows) {
    var S = XLSX.S;
    var head = ['ردیف', 'نام پیمانکار', 'موضوع قرارداد', 'شماره قرارداد', 'تاریخ قرارداد', 'مبلغ قرارداد (ریال)',
      'تاریخ پایان', 'مدت (روز)', 'روزهای باقیمانده', 'صورت وضعیت تجمعی', 'باقیمانده مبلغ',
      'پیشرفت', 'وضعیت', 'الحاقیه', 'تاریخ تحویل موقت', 'ملاحظات'];

    var data = rows.map(function (r, i) {
      var c = r.c, s = r.s;
      return [
        { v: i + 1, s: S.TDC },
        { v: (s.contractor && s.contractor.name) || '', s: S.TD },
        { v: c.subject, s: S.TD },
        { v: c.no, s: S.TDC },
        { v: U.toFa(U.jStr(c.date)), s: S.TDC },
        { v: s.amount, s: S.MONEY },
        { v: U.toFa(U.jStr(s.end)), s: S.TDC },
        { v: Store.effDuration(c), s: S.TDC },
        { v: s.daysLeft === null ? '' : s.daysLeft, s: s.daysLeft < 0 ? S.RED : S.TDC },
        { v: s.cum.approved, s: S.MONEY },
        { v: s.remaining, s: S.MONEY },
        { v: s.progress, s: S.PCT },
        { v: Store.STATUS[c.status].label, s: S.TDC },
        { v: (c.addenda || []).length, s: S.TDC },
        { v: c.tempDeliveryDate ? U.toFa(U.jStr(c.tempDeliveryDate)) : '', s: S.TDC },
        { v: s.alerts.map(function (a) { return a.text; }).join(' | '), s: S.SMALL }
      ];
    });

    var sheetRows = [
      [{ v: 'جدول مشخصات قرارداد و صورت وضعیت پیمانکاران جزء — ' + (Store.get().settings.project || ''), s: S.TITLE }],
      [{ v: 'تاریخ گزارش: ' + U.toFa(U.jStr(U.todayJ())) + '  |  تعداد: ' + U.toFa(rows.length), s: S.SUB }],
      head.map(function (h) { return { v: h, s: S.TH }; })
    ].concat(data);

    var bytes = XLSX.build({
      title: 'جدول قراردادها',
      sheets: [{
        name: 'قراردادها',
        cols: [6, 24, 55, 16, 13, 20, 13, 10, 12, 20, 18, 9, 12, 8, 14, 40],
        rows: sheetRows,
        merges: ['A1:P1', 'A2:P2'],
        freeze: 'A4',
        landscape: true,
        rowHeights: { 1: 26, 2: 20, 3: 34 }
      }]
    });
    U.download(bytes, 'جدول قراردادها-' + U.jStr(U.todayJ()).replace(/\//g, '-') + '.xlsx',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    UI.toast('فایل اکسل جدول قراردادها ساخته شد', 'ok');
  }

  /* ---------------- پیمانکاران ---------------- */
  function renderContractors(root) {
    var db = Store.get();
    var list = db.contractors.slice().sort(function (a, b) {
      return String(a.name).localeCompare(String(b.name), 'fa');
    });

    var html = '<div class="filters">' +
      '<input class="input" id="cq" placeholder="جستجوی پیمانکار…" style="min-width:260px">' +
      '<div class="spacer"></div>' +
      '<button class="btn btn-primary btn-sm" id="btn-add-con">' + UI.ICONS.plus + ' پیمانکار جدید</button>' +
      '</div>';

    html += '<div class="card"><div class="card-h"><h2>فهرست پیمانکاران</h2>' +
      '<span class="sub">' + UI.num(list.length) + ' نفر</span></div><div class="card-b tight">';

    if (!list.length) {
      html += UI.empty('👷', 'پیمانکاری ثبت نشده', 'مشخصات پیمانکار را وارد کنید تا در قراردادها قابل انتخاب باشد.');
    } else {
      html += '<table class="tbl"><thead><tr><th style="width:36px">#</th><th>نام</th><th>شماره شناسایی</th>' +
        '<th>تلفن</th><th>نشانی</th><th>شبا</th><th>قراردادها</th><th style="width:100px">عملیات</th></tr></thead><tbody>';
      list.forEach(function (c, i) {
        var ctrs = db.contracts.filter(function (x) { return x.contractorId === c.id; });
        html += '<tr data-row="' + c.id + '">' +
          '<td class="num">' + UI.num(i + 1) + '</td>' +
          '<td class="strong">' + U.esc(c.name) + '</td>' +
          '<td class="num">' + U.esc(c.idNo || '—') + '</td>' +
          '<td class="num">' + U.esc(c.mobile || c.phone || '—') + '</td>' +
          '<td style="max-width:280px;font-size:11.5px">' + U.esc(c.address || '—') + '</td>' +
          '<td class="num" style="font-size:11px">' + U.esc(c.sheba || '—') + '</td>' +
          '<td class="center"><span class="badge b-info">' + UI.num(ctrs.length) + '</span></td>' +
          '<td class="center" style="white-space:nowrap">' +
          '<button class="btn btn-icon btn-ghost" data-cdocs="' + c.id + '" title="پرونده و اسناد">📁</button>' +
          '<button class="btn btn-icon btn-ghost" data-cedit="' + c.id + '" title="ویرایش">' + UI.ICONS.edit + '</button>' +
          '<button class="btn btn-icon btn-ghost" data-cdel="' + c.id + '" title="حذف">' + UI.ICONS.trash + '</button>' +
          '</td></tr>';
      });
      html += '</tbody></table>';
    }
    html += '</div></div>';
    root.innerHTML = html;

    UI.qa('[data-cdocs]', root).forEach(function (b) {
      b.addEventListener('click', function () { openContractorDocs(b.getAttribute('data-cdocs')); });
    });

    var cq = UI.q('#cq', root);
    if (cq) cq.addEventListener('input', U.debounce(function () {
      var t = U.norm(cq.value);
      UI.qa('[data-row]', root).forEach(function (tr) {
        var id = tr.getAttribute('data-row');
        var c = Store.contractorById(id);
        tr.style.display = (!t || U.norm([c.name, c.idNo, c.mobile, c.address].join(' ')).indexOf(t) >= 0) ? '' : 'none';
      });
    }, 200));

    var add = UI.q('#btn-add-con', root);
    if (add) add.addEventListener('click', function () { contractorForm(null); });
    UI.qa('[data-cedit]', root).forEach(function (b) {
      b.addEventListener('click', function () { contractorForm(Store.contractorById(b.getAttribute('data-cedit'))); });
    });
    UI.qa('[data-cdel]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var c = Store.contractorById(b.getAttribute('data-cdel'));
        var used = Store.get().contracts.filter(function (x) { return x.contractorId === c.id; }).length;
        UI.confirm('حذف پیمانکار <b>' + U.esc(c.name) + '</b>؟' +
          (used ? '<br><span style="color:var(--danger)">این پیمانکار در ' + UI.num(used) + ' قرارداد استفاده شده است.</span>' : ''),
          { danger: true, yes: 'حذف' }).then(function (ok) {
          if (!ok) return;
          Store.removeContractor(c.id);
          UI.toast('پیمانکار حذف شد', 'ok');
          renderContractors(root);
        });
      });
    });
  }

  /* ---------- پرونده و اسناد پیمانکار ---------- */
  function openContractorDocs(id) {
    var db = Store.get();
    var con = Store.contractorById(id);
    if (!con) return;
    var ctrs = db.contracts.filter(function (x) { return x.contractorId === id; });
    var ids = ctrs.map(function (c) { return c.id; });
    var sts = db.statements.filter(function (s) { return ids.indexOf(s.contractId) >= 0; })
      .sort(function (a, b) { return String(b.no).localeCompare(String(a.no)); });

    function cno(cid) {
      var c = Store.contractById(cid);
      return c ? c.no : '—';
    }
    function csub(cid) {
      var c = Store.contractById(cid);
      return c ? (c.subject || '') : '';
    }
    function stLabel(s) {
      return Store.STATUS ? s.status : s.status;
    }

    var body = '<div class="cdocs">' +
      '<div class="cdocs-h"><b>' + U.esc(con.name) + '</b>' +
      '<span class="badge b-info">' + UI.num(ctrs.length) + ' قرارداد</span>' +
      '<span class="badge">' + UI.num(sts.length) + ' صورت‌وضعیت</span></div>' +
      '<div class="sub-h">قراردادها</div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th style="width:100px">شماره</th><th>موضوع</th>' +
      '<th style="width:120px">مبلغ</th><th style="width:90px">وضعیت</th><th style="width:70px">اسکن</th>' +
      '<th style="width:90px"></th></tr></thead><tbody>' +
      (ctrs.length ? ctrs.map(function (c) {
        return '<tr><td><b>' + U.esc(c.no || '—') + '</b></td>' +
          '<td>' + U.esc((c.subject || '').slice(0, 70)) + '</td>' +
          '<td class="num">' + (Store.effAmount(c) ? UI.money(Store.effAmount(c)) : '—') + '</td>' +
          '<td>' + UI.statusBadge(c.status) + '</td>' +
          '<td class="num">' + ((c.files || []).length || '—') + '</td>' +
          '<td><button class="btn btn-xs btn-ghost" data-cf="' + c.id + '">اسکن قرارداد</button></td></tr>' +
          '<tr class="cf-row" data-cfrow="' + c.id + '" style="display:none"><td colspan="6"><div class="files-slot"></div></td></tr>';
      }).join('') : '<tr><td colspan="6" class="empty sm">قراردادی ثبت نشده است</td></tr>') +
      '</tbody></table></div>' +
      '<div class="sub-h">صورت‌وضعیت‌ها (بر اساس شماره)</div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th style="width:110px">شماره</th><th style="width:110px">قرارداد</th>' +
      '<th style="width:100px">تاریخ</th><th style="width:100px">وضعیت</th>' +
      '<th style="width:110px">مبلغ</th><th style="width:70px">اسکن</th><th style="width:110px"></th></tr></thead><tbody>' +
      (sts.length ? sts.map(function (s) {
        var calc = Store.stCalc(Store.contractById(s.contractId), s);
        return '<tr><td><b>' + U.esc(s.no) + '</b></td>' +
          '<td class="num">' + U.esc(cno(s.contractId)) + '</td>' +
          '<td>' + UI.jdate(s.date) + '</td>' +
          '<td>' + UI.statusBadge(s.status) + '</td>' +
          '<td class="num">' + (calc.payable ? UI.money(calc.payable) : '—') + '</td>' +
          '<td class="num">' + ((s.files || []).length || '—') + '</td>' +
          '<td><button class="btn btn-xs btn-ghost" data-sf="' + s.id + '">اسکن صورت‌وضعیت</button></td></tr>' +
          '<tr class="sf-row" data-sfrow="' + s.id + '" style="display:none"><td colspan="7"><div class="files-slot"></div></td></tr>';
      }).join('') : '<tr><td colspan="7" class="empty sm">صورت‌وضعیتی ثبت نشده است</td></tr>') +
      '</tbody></table></div>' +
      '<div class="hint" style="margin-top:10px">اسکن‌ها داخل پوشه داده‌ها بایگانی می‌شوند و در تب «اسکن و مدارک» همان صورت‌وضعیت هم دیده می‌شوند.</div>' +
      '</div>';

    var m = UI.modal({ title: 'پرونده و اسناد — ' + con.name, size: 'xwide', body: body,
      footer: '<button class="btn btn-ghost" data-act="close">بستن</button>' });

    m.root.addEventListener('click', function (e) {
      var cf = e.target.closest('[data-cf]');
      var sf = e.target.closest('[data-sf]');
      var close = e.target.closest('[data-act="close"]');
      if (close) { m.close(); return; }
      if (cf) {
        var cid = cf.getAttribute('data-cf');
        var row = UI.q('[data-cfrow="' + cid + '"]', m.root);
        var slot = UI.q('.files-slot', row);
        var open = row.style.display !== 'none';
        row.style.display = open ? 'none' : '';
        if (!open && !slot.getAttribute('data-built')) {
          slot.setAttribute('data-built', '1');
          var c = Store.contractById(cid);
          global.Inquiries.filesPanel(slot, 'contract', cid, {
            files: c.files || [],
            onChange: function (list) { c.files = list; Store.upsertContract(c); }
          });
        }
        return;
      }
      if (sf) {
        var sid = sf.getAttribute('data-sf');
        var r2 = UI.q('[data-sfrow="' + sid + '"]', m.root);
        var slot2 = UI.q('.files-slot', r2);
        var open2 = r2.style.display !== 'none';
        r2.style.display = open2 ? 'none' : '';
        if (!open2 && !slot2.getAttribute('data-built')) {
          slot2.setAttribute('data-built', '1');
          var st = Store.get().statements.filter(function (x) { return x.id === sid; })[0];
          global.Inquiries.filesPanel(slot2, 'statement', sid, {
            files: st.files || [],
            onChange: function (list) { st.files = list; Store.upsertStatement(st); }
          });
        }
      }
    });
  }

  function contractorForm(c) {
    var isNew = !c;
    var data = c || {
      id: U.uid('con'), firstName: '', lastName: '', name: '', company: '', idNo: '', idType: 'کد ملی',
      father: '', address: '', postal: '', phone: '', mobile: '', email: '', sheba: '', bank: '',
      repName: '', repId: '', repAddress: '', notes: ''
    };

    var m = UI.modal({
      title: isNew ? 'پیمانکار جدید' : 'ویرایش پیمانکار',
      size: 'wide',
      body:
        '<div class="section-title">مشخصات هویتی</div>' +
        '<div class="row-3">' +
        field('نام', 'firstName', 'text') + field('نام خانوادگی', 'lastName', 'text') + field('نام شرکت (اختیاری)', 'company', 'text') +
        '</div>' +
        '<div class="row-3">' +
        '<div class="field"><label>نوع شناسه</label><select class="select" data-field="idType">' +
        ['کد ملی', 'شماره پاسپورت', 'شناسه ملی شرکت', 'کد اقتصادی'].map(function (x) {
          return '<option' + (data.idType === x ? ' selected' : '') + '>' + x + '</option>';
        }).join('') + '</select></div>' +
        field('شماره شناسایی', 'idNo', 'text') +
        field('نام پدر', 'father', 'text') +
        '</div>' +
        '<div class="row-2">' + field('نشانی', 'address', 'text') + field('کد پستی', 'postal', 'text') + '</div>' +
        '<div class="row-3">' + field('تلفن ثابت', 'phone', 'text') + field('تلفن همراه', 'mobile', 'text') + field('ایمیل', 'email', 'text') + '</div>' +

        '<div class="section-title">اطلاعات بانکی و نماینده</div>' +
        '<div class="row-2">' + field('شماره شبا', 'sheba', 'text') + field('بانک', 'bank', 'text') + '</div>' +
        '<div class="row-2">' + field('نام نماینده تام‌الاختیار', 'repName', 'text') + field('کد ملی نماینده', 'repId', 'text') + '</div>' +
        field('نشانی نماینده', 'repAddress', 'text') +
        '<div class="field"><label>یادداشت</label><textarea class="textarea" data-field="notes"></textarea></div>',
      footer: '<button class="btn btn-primary" data-act="save">ذخیره</button>' +
        '<button class="btn btn-ghost" data-act="cancel">انصراف</button>'
    });

    UI.bindForm(m.root, data);
    UI.initForm(m.root);

    m.root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.getAttribute('data-act') === 'cancel') { m.close(); return; }
      var patch = UI.readForm(m.root);
      var obj = Object.assign({}, data, patch);
      obj.name = [obj.firstName, obj.lastName].filter(Boolean).join(' ') || obj.company || 'بدون نام';
      Store.upsertContractor(obj);
      UI.toast('پیمانکار ذخیره شد', 'ok');
      m.close();
      global.App.rerender();
    });

    function field(label, key, type) {
      return '<div class="field"><label>' + label + '</label><input class="input" data-field="' + key + '"></div>';
    }
  }

  global.Registry = { render: render, renderContractors: renderContractors, exportXlsx: exportXlsx, contractorForm: contractorForm };
})(window);
