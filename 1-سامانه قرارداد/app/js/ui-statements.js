/* ============================================================
   ui-statements.js — صورت وضعیت: فهرست، ریز متره و شیت‌های خودکار
   ============================================================ */
(function (global) {
  'use strict';
  var U = global.U, UI = global.UI, Store = global.Store;

  var cur = null;      // صورت وضعیت در حال ویرایش
  var tab = 'riz';
  var filterContract = '';

  /* ================= فهرست ================= */
  function render(root, preselect) {
    if (preselect) filterContract = preselect;
    var db = Store.get();

    var rows = db.statements.slice().map(function (s) {
      var c = Store.contractById(s.contractId);
      return { s: s, c: c };
    }).filter(function (r) { return r.c; });

    if (filterContract) rows = rows.filter(function (r) { return r.c.id === filterContract; });

    rows.sort(function (a, b) {
      return String(b.s.date).localeCompare(String(a.s.date)) || (b.s.no - a.s.no);
    });

    var html = '<div class="filters">' +
      '<select class="select" id="st-contract" style="min-width:320px">' +
      '<option value="">همه قراردادها</option>' +
      db.contracts.map(function (c) {
        var con = Store.contractorById(c.contractorId);
        return '<option value="' + c.id + '"' + (filterContract === c.id ? ' selected' : '') + '>' +
          U.esc(c.no + ' — ' + (con ? con.name : '') + ' — ' + (c.subject || '').slice(0, 40)) + '</option>';
      }).join('') + '</select>' +
      '<div class="spacer"></div>' +
      '<button class="btn btn-primary btn-sm" id="btn-new-st">' + UI.ICONS.plus + ' صورت‌وضعیت جدید</button>' +
      '</div>';

    html += '<div class="card"><div class="card-h"><h2>صورت‌وضعیت‌های پیمانکاران</h2>' +
      '<span class="sub">' + UI.num(rows.length) + ' مورد</span></div><div class="card-b tight">';

    if (!rows.length) {
      html += UI.empty('📄', 'صورت‌وضعیتی ثبت نشده',
        'برای شروع، قرارداد را انتخاب کنید و اولین صورت‌وضعیت را بسازید.',
        '<button class="btn btn-primary" id="btn-new-empty">' + UI.ICONS.plus + ' صورت‌وضعیت جدید</button>');
    } else {
      html += '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>شماره</th><th>پیمانکار</th><th>قرارداد</th><th>دوره کارکرد</th>' +
        '<th>مبلغ دوره (ریال)</th><th>تجمعی (ریال)</th><th>باقیمانده</th>' +
        '<th>وضعیت</th><th style="width:130px">عملیات</th></tr></thead><tbody>';

      rows.forEach(function (r) {
        var s = r.s, c = r.c;
        var calc = Store.stCalc(c, s);
        var con = Store.contractorById(c.contractorId);
        var remaining = Store.effAmount(c) - calc.cumGross;
        html += '<tr>' +
          '<td class="num strong">' + UI.num(s.no) + '</td>' +
          '<td>' + U.esc(con ? con.name : '—') + '</td>' +
          '<td class="num">' + U.esc(c.no) + '</td>' +
          '<td class="num" style="font-size:11.5px">' + UI.jdate(s.periodFrom) + ' — ' + UI.jdate(s.periodTo) + '</td>' +
          '<td class="num">' + UI.money(calc.periodAmount) + '</td>' +
          '<td class="num">' + UI.money(calc.cumGross) + '</td>' +
          '<td class="num" style="color:' + (remaining < 0 ? 'var(--danger)' : 'inherit') + '">' + UI.money(remaining) + '</td>' +
          '<td class="center">' + (s.status === 'approved'
            ? '<span class="badge b-ok">تأیید شده</span>'
            : '<span class="badge b-warn">در جریان</span>') + '</td>' +
          '<td class="center" style="white-space:nowrap">' +
          '<button class="btn btn-icon btn-ghost" data-open="' + s.id + '" title="ویرایش">' + UI.ICONS.edit + '</button>' +
          '<button class="btn btn-icon btn-ghost" data-xls="' + s.id + '" title="خروجی اکسل">' + UI.ICONS.xls + '</button>' +
          '<button class="btn btn-icon btn-ghost" data-del="' + s.id + '" title="حذف">' + UI.ICONS.trash + '</button>' +
          '</td></tr>';
      });
      html += '</tbody></table></div>';
    }
    html += '</div></div>';
    root.innerHTML = html;

    var sel = UI.q('#st-contract', root);
    if (sel) sel.addEventListener('change', function () {
      filterContract = sel.value;
      render(root);
    });
    ['#btn-new-st', '#btn-new-empty'].forEach(function (id) {
      var b = UI.q(id, root);
      if (b) b.addEventListener('click', function () { newStatementDialog(); });
    });
    UI.qa('[data-open]', root).forEach(function (b) {
      b.addEventListener('click', function () { open(b.getAttribute('data-open')); });
    });
    UI.qa('[data-xls]', root).forEach(function (b) {
      b.addEventListener('click', function () { exportXlsx(b.getAttribute('data-xls')); });
    });
    UI.qa('[data-del]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        UI.confirm('این صورت‌وضعیت حذف شود؟ مبالغ تجمعی قرارداد بازمحاسبه می‌شود.', { danger: true, yes: 'حذف' })
          .then(function (ok) {
            if (!ok) return;
            Store.removeStatement(b.getAttribute('data-del'));
            UI.toast('صورت‌وضعیت حذف شد', 'ok');
            render(UI.q('#view'));
          });
      });
    });
  }

  /* ================= ایجاد ================= */
  function newStatementDialog(contractId) {
    var db = Store.get();
    var contracts = db.contracts.filter(function (c) { return c.status !== 'canceled'; });
    if (!contracts.length) {
      UI.toast('ابتدا یک قرارداد ثبت کنید', 'err');
      return;
    }
    var defId = contractId || filterContract || contracts[0].id;
    var m = UI.modal({
      title: 'صورت‌وضعیت جدید',
      body:
        '<div class="field"><label class="req">قرارداد</label><select class="select" id="ns-contract">' +
        contracts.map(function (c) {
          var con = Store.contractorById(c.contractorId);
          return '<option value="' + c.id + '"' + (c.id === defId ? ' selected' : '') + '>' +
            U.esc(c.no + ' — ' + (con ? con.name : '') + ' — ' + (c.subject || '').slice(0, 45)) + '</option>';
        }).join('') + '</select></div>' +
        '<div class="row-3">' +
        '<div class="field"><label>شماره صورت‌وضعیت</label><input class="input num" id="ns-no" value="' + Store.nextStatementNo(defId) + '"></div>' +
        '<div class="field"><label>تاریخ تنظیم</label><input class="input" data-type="jalali" id="ns-date" value="' + U.jStr(U.todayJ()) + '"></div>' +
        '<div class="field"><label>شماره نامه پیمانکار</label><input class="input" id="ns-letter"></div>' +
        '</div>' +
        '<div class="row-2">' +
        '<div class="field"><label>دوره از</label><input class="input" data-type="jalali" id="ns-from"></div>' +
        '<div class="field"><label>دوره تا</label><input class="input" data-type="jalali" id="ns-to"></div>' +
        '</div>' +
        '<div class="hint" id="ns-info"></div>',
      footer: '<button class="btn btn-primary" data-act="ok">ایجاد و ورود به ریز متره</button>' +
        '<button class="btn btn-ghost" data-act="no">انصراف</button>'
    });

    UI.initForm(m.root);

    function info() {
      var cid = UI.q('#ns-contract', m.root).value;
      var c = Store.contractById(cid);
      if (!c) return;
      var cum = Store.cumulative(cid);
      UI.q('#ns-no', m.root).value = Store.nextStatementNo(cid);
      UI.q('#ns-info', m.root).innerHTML =
        'مبلغ قرارداد: <b>' + UI.money(Store.effAmount(c)) + '</b> ریال | ' +
        'تجمعی صورت‌وضعیت‌های قبلی: <b>' + UI.money(cum.approved) + '</b> ریال | ' +
        'باقیمانده: <b>' + UI.money(Store.effAmount(c) - cum.approved) + '</b> ریال' +
        (cum.count ? ' | آخرین دوره: ' + UI.jdate(cum.lastDate) : '');
    }
    UI.q('#ns-contract', m.root).addEventListener('change', info);
    info();

    m.root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.getAttribute('data-act') === 'no') { m.close(); return; }
      var cid = UI.q('#ns-contract', m.root).value;
      var c = Store.contractById(cid);
      var no = U.parseNum(UI.q('#ns-no', m.root).value);
      var st = {
        id: U.uid('st'), contractId: cid, no: no, seq: no,
        date: U.jStr(U.jParse(UI.q('#ns-date', m.root).value) || U.todayJ()),
        periodFrom: UI.q('#ns-from', m.root).value,
        periodTo: UI.q('#ns-to', m.root).value,
        letterNo: UI.q('#ns-letter', m.root).value,
        type: 'صورت وضعیت', status: 'draft',
        riz: [], overrides: {},
        deductions: { penalties: 0, other: 0 },
        notes: '', createdAt: new Date().toISOString()
      };
      // ردیف‌های پیش‌فرض برای هر آیتم قرارداد
      (c.items || []).forEach(function (it) {
        st.riz.push(blankRow(it.id, it.unit, ''));
      });
      Store.upsertStatement(st);
      m.close();
      cur = st;
      tab = 'riz';
      renderEditor(UI.q('#view'));
    });
  }

  function blankRow(itemId, unit, desc) {
    return {
      id: U.uid('rz'), itemId: itemId || '', desc: desc || '', unit: unit || '',
      count: '', len: '', wid: '', hgt: '', coef: '', note: ''
    };
  }

  /* ================= ویرایشگر ================= */
  function open(id) {
    var s = Store.get().statements.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    cur = s;
    tab = 'riz';
    renderEditor(UI.q('#view'));
  }

  function renderEditor(root) {
    var c = Store.contractById(cur.contractId);
    if (!c) { root.innerHTML = UI.empty('⚠', 'قرارداد یافت نشد', ''); return; }
    var con = Store.contractorById(c.contractorId);
    var calc = Store.stCalc(c, cur);
    var cumBefore = calc.prevGross;

    var html = '';
    // هدر
    html += '<div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;flex-wrap:wrap">' +
      '<button class="btn btn-ghost btn-sm" id="st-back">بازگشت به فهرست</button>' +
      '<div style="flex:1"></div>' +
      '<select class="select" id="st-status" style="width:auto">' +
      '<option value="draft"' + (cur.status === 'draft' ? ' selected' : '') + '>در جریان</option>' +
      '<option value="approved"' + (cur.status === 'approved' ? ' selected' : '') + '>تأیید شده</option>' +
      '</select>' +
      '<button class="btn btn-ghost btn-sm" id="st-save">ذخیره</button>' +
      '<button class="btn btn-primary btn-sm" id="st-xls">' + UI.ICONS.xls + ' خروجی اکسل (۶ شیت)</button>' +
      '</div>';

    // کارت مشخصات
    html += '<div class="card" style="margin-bottom:14px"><div class="card-b">' +
      '<div class="grid g-4" style="gap:10px">' +
      '<div><span style="font-size:11.5px;color:var(--muted)">پیمانکار</span><div style="font-weight:700">' +
      U.esc(con ? con.name : '—') + '</div></div>' +
      '<div><span style="font-size:11.5px;color:var(--muted)">قرارداد</span><div style="font-weight:700">' +
      U.esc(c.no || '—') + '</div></div>' +
      '<div><span style="font-size:11.5px;color:var(--muted)">مبلغ قرارداد</span><div style="font-weight:700">' +
      UI.money(Store.effAmount(c)) + ' ریال</div></div>' +
      '<div><span style="font-size:11.5px;color:var(--muted)">تجمعی قبل از این دوره</span><div style="font-weight:700">' +
      UI.money(cumBefore) + ' ریال</div></div>' +
      '</div>' +
      '<div style="height:1px;background:var(--line-2);margin:12px 0"></div>' +
      '<div class="row-3">' +
      '<div class="field"><label>شماره صورت‌وضعیت</label><input class="input num" data-field="no" data-type="num"></div>' +
      '<div class="field"><label>تاریخ تنظیم</label><input class="input" data-field="date" data-type="jalali"></div>' +
      '<div class="field"><label>شماره نامه پیمانکار</label><input class="input" data-field="letterNo"></div>' +
      '</div>' +
      '<div class="row-2">' +
      '<div class="field"><label>دوره از</label><input class="input" data-field="periodFrom" data-type="jalali"></div>' +
      '<div class="field"><label>دوره تا</label><input class="input" data-field="periodTo" data-type="jalali"></div>' +
      '</div>' +
      '</div></div>';

    // تب‌ها
    var tabs = [
      ['riz', 'ریز متره (ورود دستی)'], ['kholase', 'خلاصه متره'], ['mali', 'ریز مالی'],
      ['kholaseMali', 'خلاصه مالی'], ['cover', 'روکش'], ['files', 'اسکن و مدارک']
    ];
    html += '<div class="tabs">' + tabs.map(function (t) {
      return '<div class="tab ' + (tab === t[0] ? 'active' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</div>';
    }).join('') + '</div>';

    html += '<div id="st-body"></div>';
    root.innerHTML = html;

    UI.bindForm(root, cur);
    UI.initForm(root);
    UI.qa('[data-field]', root).forEach(function (inp) {
      inp.addEventListener('change', function () {
        var p = UI.readForm(root);
        cur.no = p.no || cur.no;
        cur.seq = cur.no;
        cur.date = p.date || cur.date;
        cur.letterNo = p.letterNo;
        cur.periodFrom = p.periodFrom;
        cur.periodTo = p.periodTo;
        Store.upsertStatement(cur);
      });
    });

    UI.q('#st-back', root).addEventListener('click', function () {
      Store.upsertStatement(cur);
      render(UI.q('#view'));
    });
    UI.q('#st-save', root).addEventListener('click', function () {
      Store.upsertStatement(cur);
      UI.toast('صورت‌وضعیت ذخیره شد', 'ok');
      renderEditor(UI.q('#view'));
    });
    UI.q('#st-xls', root).addEventListener('click', function () {
      Store.upsertStatement(cur);
      exportXlsx(cur.id);
    });
    UI.q('#st-status', root).addEventListener('change', function (e) {
      cur.status = e.target.value;
      Store.upsertStatement(cur);
      UI.toast('وضعیت به‌روزرسانی شد', 'ok');
    });

    UI.qa('[data-tab]', root).forEach(function (t) {
      t.addEventListener('click', function () {
        tab = t.getAttribute('data-tab');
        renderEditor(root);
      });
    });

    renderTab(UI.q('#st-body', root), c);
  }

  function renderTab(body, c) {
    if (tab === 'riz') return tabRiz(body, c);
    if (tab === 'kholase') return tabKholase(body, c);
    if (tab === 'mali') return tabMali(body, c);
    if (tab === 'kholaseMali') return tabKholaseMali(body, c);
    if (tab === 'cover') return tabCover(body, c);
    if (tab === 'files') return tabFiles(body, c);
  }

  /* ---------- ریز متره ---------- */
  function tabRiz(body, c) {
    var items = c.items || [];
    var html = '<div class="card"><div class="card-h"><h2>ریز متره کارکرد</h2>' +
      '<span class="sub">مقدار = تعداد × طول × عرض × ارتفاع × ضریب</span></div><div class="card-b">';

    html += '<div class="sheet"><table class="grid-tbl" id="riz-tbl"><thead><tr>' +
      '<th style="width:38px">#</th><th>شرح / محل</th><th style="width:70px">واحد</th>' +
      '<th style="width:70px">تعداد</th><th style="width:70px">طول</th><th style="width:70px">عرض</th>' +
      '<th style="width:70px">ارتفاع</th><th style="width:60px">ضریب</th>' +
      '<th style="width:90px">مقدار</th><th style="width:140px">ملاحظات</th><th style="width:34px"></th>' +
      '</tr></thead><tbody>';

    items.forEach(function (it, idx) {
      var rows = cur.riz.filter(function (r) { return r.itemId === it.id; });
      var itemQty = rows.reduce(function (a, r) { return a + rizQty(r); }, 0);
      html += '<tr class="grp"><td colspan="11">' +
        '<span style="display:flex;justify-content:space-between;align-items:center;gap:10px">' +
        '<span>آیتم ' + UI.num(idx + 1) + ': ' + U.esc(it.desc) + '</span>' +
        '<span style="font-weight:400;font-size:11px;color:var(--muted)">' +
        'واحد: ' + U.esc(it.unit || '—') + ' | قراردادی: ' + UI.num(it.qty) + ' | ' +
        'جمع این دوره: <b data-itemqty="' + it.id + '">' + UI.num(itemQty) + '</b> ' + U.esc(it.unit || '') + '</span></span>' +
        '</td></tr>';

      rows.forEach(function (r, i) {
        html += rizRowHtml(r, i + 1);
      });

      html += '<tr><td colspan="11" style="padding:4px 6px">' +
        '<button class="btn btn-xs btn-ghost" data-addrow="' + it.id + '">+ افزودن ردیف متره</button></td></tr>';
    });

    // ردیف‌های بدون آیتم
    var freeRows = cur.riz.filter(function (r) { return !r.itemId || !items.some(function (i) { return i.id === r.itemId; }); });
    if (freeRows.length) {
      html += '<tr class="grp"><td colspan="11">ردیف‌های بدون آیتم (فقط یادداشت)</td></tr>';
      freeRows.forEach(function (r, i) { html += rizRowHtml(r, i + 1); });
    }

    html += '</tbody></table></div>';

    html += '<div style="display:flex;gap:8px;margin-top:10px">' +
      '<button class="btn btn-ghost btn-sm" id="add-free">+ ردیف آزاد</button>' +
      '</div>';

    html += '<div class="hint" style="margin-top:10px">' +
      'شیت‌های «خلاصه متره»، «ریز مالی»، «خلاصه مالی» و «روکش» به‌صورت خودکار از این جدول پر می‌شوند.</div>';

    html += '</div></div>';
    body.innerHTML = html;

    var tbl = UI.q('#riz-tbl', body);

    tbl.addEventListener('input', function (e) {
      var inp = e.target;
      var rid = inp.getAttribute('data-r');
      if (!rid) return;
      var k = inp.getAttribute('data-k');
      var row = cur.riz.filter(function (r) { return r.id === rid; })[0];
      if (!row) return;
      if (k === 'desc' || k === 'note' || k === 'unit') row[k] = inp.value;
      else row[k] = U.parseNum(inp.value);
      var qty = rizQty(row);
      var cell = UI.q('[data-q="' + rid + '"]', tbl);
      if (cell) cell.textContent = UI.num(U.round(qty, 3));
      // جمع آیتم
      var itemId = row.itemId;
      var sum = cur.riz.filter(function (r) { return r.itemId === itemId; })
        .reduce(function (a, r) { return a + rizQty(r); }, 0);
      var iq = UI.q('[data-itemqty="' + itemId + '"]', tbl);
      if (iq) iq.textContent = UI.num(U.round(sum, 3));
      Store.upsertStatement(cur);
    });

    tbl.addEventListener('click', function (e) {
      var add = e.target.closest('[data-addrow]');
      if (add) {
        var itemId = add.getAttribute('data-addrow');
        var it = items.filter(function (x) { return x.id === itemId; })[0];
        cur.riz.push(blankRow(itemId, it ? it.unit : '', ''));
        Store.upsertStatement(cur);
        renderTab(body, c);
        return;
      }
      var del = e.target.closest('[data-delrow]');
      if (del) {
        var id = del.getAttribute('data-delrow');
        cur.riz = cur.riz.filter(function (r) { return r.id !== id; });
        Store.upsertStatement(cur);
        renderTab(body, c);
      }
    });

    var af = UI.q('#add-free', body);
    if (af) af.addEventListener('click', function () {
      cur.riz.push(blankRow('', '', ''));
      Store.upsertStatement(cur);
      renderTab(body, c);
    });
  }

  function rizRowHtml(r, n) {
    var q = rizQty(r);
    function inp(k, val, cls) {
      var txt = '';
      if (val !== '' && val !== null && val !== undefined) {
        txt = (typeof val === 'number' && val % 1 === 0) ? U.fmtNum(val, 0) : U.fmtNum(val, 2);
      }
      return '<input data-r="' + r.id + '" data-k="' + k + '" value="' + U.esc(txt) + '"' +
        (cls ? ' class="' + cls + '"' : '') + '>';
    }
    return '<tr>' +
      '<td class="calc">' + U.toFa(n) + '</td>' +
      '<td><input class="txt" data-r="' + r.id + '" data-k="desc" value="' + U.esc(r.desc || '') + '"></td>' +
      '<td><input data-r="' + r.id + '" data-k="unit" value="' + U.esc(r.unit || '') + '"></td>' +
      '<td>' + inp('count', r.count) + '</td>' +
      '<td>' + inp('len', r.len) + '</td>' +
      '<td>' + inp('wid', r.wid) + '</td>' +
      '<td>' + inp('hgt', r.hgt) + '</td>' +
      '<td>' + inp('coef', r.coef) + '</td>' +
      '<td class="calc" data-q="' + r.id + '">' + UI.num(U.round(q, 3)) + '</td>' +
      '<td><input class="txt" data-r="' + r.id + '" data-k="note" value="' + U.esc(r.note || '') + '"></td>' +
      '<td class="calc"><button class="btn btn-xs btn-ghost" data-delrow="' + r.id + '" title="حذف ردیف">×</button></td>' +
      '</tr>';
  }

  function rizQty(r) { return Store.rizQty(r); }

  /* ---------- خلاصه متره ---------- */
  function tabKholase(body, c) {
    var calc = Store.stCalc(c, cur);
    var html = '<div class="card"><div class="card-h"><h2>خلاصه متره</h2>' +
      '<span class="sub">مقادیر به‌صورت خودکار از ریز متره محاسبه می‌شود</span></div><div class="card-b tight">';
    html += '<table class="tbl"><thead><tr><th style="width:36px">#</th><th>شرح آیتم</th><th>واحد</th>' +
      '<th>مقدار دوره</th><th>مقدار تجمعی</th><th>مقدار قراردادی</th><th>مانده</th><th>پیشرفت</th></tr></thead><tbody>';
    calc.rows.forEach(function (r, i) {
      var rem = r.contractQty - r.cumQty;
      var p = r.contractQty ? r.cumQty / r.contractQty : 0;
      html += '<tr>' +
        '<td class="num">' + UI.num(i + 1) + '</td>' +
        '<td>' + U.esc(r.item.desc) + '</td>' +
        '<td class="center">' + U.esc(r.item.unit || '—') + '</td>' +
        '<td class="num strong">' + UI.num(U.round(r.qty, 2)) + '</td>' +
        '<td class="num">' + UI.num(U.round(r.cumQty, 2)) + '</td>' +
        '<td class="num">' + UI.num(r.contractQty) + '</td>' +
        '<td class="num" style="color:' + (rem < 0 ? 'var(--danger)' : 'inherit') + '">' + UI.num(U.round(rem, 2)) + '</td>' +
        '<td class="center">' + UI.pct(p) + '</td></tr>';
    });
    html += '</tbody></table></div></div>';
    body.innerHTML = html;
  }

  /* ---------- ریز مالی ---------- */
  function tabMali(body, c) {
    var calc = Store.stCalc(c, cur);
    var html = '<div class="card"><div class="card-h"><h2>ریز مالی (برگه مالی)</h2>' +
      '<span class="sub">مبالغ از مقدار × قیمت واحد محاسبه می‌شود؛ «فعلی تأییدشده» قابل ویرایش است</span></div><div class="card-b tight">';
    html += '<table class="tbl"><thead><tr><th style="width:34px">#</th><th>شرح</th>' +
      '<th>قبلی<br>تأییدشده</th><th>فعلی<br>ادعایی</th><th>فعلی<br>تأییدشده</th>' +
      '<th>تجمعی<br>ادعایی</th><th>تجمعی<br>تأییدشده</th><th>قیمت واحد</th>' +
      '<th>مبلغ دوره</th><th>مبلغ تجمعی</th></tr></thead><tbody>';
    calc.rows.forEach(function (r, i) {
      html += '<tr>' +
        '<td class="num">' + UI.num(i + 1) + '</td>' +
        '<td style="max-width:280px;font-size:11.5px">' + U.esc(r.item.desc) + '</td>' +
        '<td class="num">' + UI.money(r.prevApproved) + '</td>' +
        '<td class="num">' + UI.money(r.claimed) + '</td>' +
        '<td class="num"><input class="input num" style="padding:3px;font-size:11.5px;max-width:110px" ' +
        'data-appr="' + r.item.id + '" value="' + UI.money(r.approved) + '"></td>' +
        '<td class="num">' + UI.money(r.prevApproved + r.claimed) + '</td>' +
        '<td class="num">' + UI.money(r.cumApproved) + '</td>' +
        '<td class="num">' + UI.money(r.price) + '</td>' +
        '<td class="num strong">' + UI.money(r.approved) + '</td>' +
        '<td class="num">' + UI.money(r.cumApproved) + '</td></tr>';
    });
    html += '</tbody><tfoot><tr><td colspan="8">جمع کل</td>' +
      '<td>' + UI.money(calc.grossApproved) + '</td><td>' + UI.money(calc.cumGross) + '</td></tr></tfoot></table>';
    html += '</div></div>';
    body.innerHTML = html;

    UI.qa('[data-appr]', body).forEach(function (inp) {
      inp.addEventListener('blur', function () {
        var id = inp.getAttribute('data-appr');
        var v = U.parseNum(inp.value);
        cur.overrides = cur.overrides || {};
        cur.overrides[id] = { approved: v };
        Store.upsertStatement(cur);
        renderTab(body, c);
      });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') inp.blur(); });
    });
  }

  /* ---------- خلاصه مالی ---------- */
  function tabKholaseMali(body, c) {
    var calc = Store.stCalc(c, cur);
    var d = cur.deductions || {};
    var html = '<div class="card"><div class="card-h"><h2>خلاصه مالی</h2>' +
      '<span class="sub">کسورات مطابق قرارداد اعمال می‌شود</span></div><div class="card-b">';

    html += '<div class="grid g-2" style="gap:20px">';

    // محاسبات
    html += '<div><table class="tbl"><tbody>' +
      row2('مبلغ ناخالص دوره (تأییدشده)', UI.money(calc.grossApproved), true) +
      row2('مبلغ صورت‌وضعیت‌های قبلی', UI.money(calc.prevGross)) +
      row2('مبلغ تجمعی تا این دوره', UI.money(calc.cumGross)) +
      row2('کسر حسن انجام کار (' + UI.num(calc.retentionPct) + '٪)', '− ' + UI.money(calc.retention)) +
      row2('استهلاک پیش‌پرداخت', '− ' + UI.money(calc.advanceRecovery)) +
      row2('جرایم', '− ' + UI.money(calc.penalties)) +
      row2('سایر کسور', '− ' + UI.money(calc.other)) +
      row2('<b>خالص قابل پرداخت</b>', '<b>' + UI.money(calc.net) + '</b>', true) +
      row2('مالیات بر ارزش افزوده (' + UI.num(calc.vatPct) + '٪)', UI.money(calc.vat)) +
      row2('<b>مبلغ قابل پرداخت</b>', '<b>' + UI.money(calc.payable) + '</b>', true) +
      '</tbody></table>' +
      '<div style="background:var(--panel-2);border-radius:10px;padding:10px 12px;margin-top:10px;font-size:12.5px">' +
      'به حروف: <b>' + U.moneyToWords(calc.payable, 'ریال') + '</b></div></div>';

    // ورودی‌ها
    html += '<div>' +
      '<div class="field"><label>درصد حسن انجام کار</label>' +
      '<input class="input num" id="km-ret" value="' + calc.retentionPct + '"></div>' +
      '<div class="field"><label>جرایم (ریال)</label>' +
      '<input class="input num" id="km-pen" value="' + UI.money(calc.penalties) + '"></div>' +
      '<div class="field"><label>سایر کسور (ریال)</label>' +
      '<input class="input num" id="km-oth" value="' + UI.money(calc.other) + '"></div>' +
      '<div class="field"><label>درصد ارزش افزوده</label>' +
      '<input class="input num" id="km-vat" value="' + calc.vatPct + '"></div>' +
      '<div class="field"><label>توضیحات صورت‌وضعیت</label>' +
      '<textarea class="textarea" id="km-note" style="min-height:70px">' + U.esc(cur.notes || '') + '</textarea></div>' +
      '<div class="hint">استهلاک پیش‌پرداخت به‌صورت خودکار بر مبنای ' + UI.num(calc.recoveryPct ?? U.parseNum(c.pay.advanceRecoveryPct)) +
      '٪ هر صورت‌وضعیت محاسبه می‌شود (تا سقف مبلغ پیش‌پرداخت).</div>' +
      '</div>';

    html += '</div></div></div>';
    body.innerHTML = html;

    function upd() {
      cur.deductions = cur.deductions || {};
      cur.deductions.retentionPct = U.parseNum(UI.q('#km-ret', body).value);
      cur.deductions.penalties = U.parseNum(UI.q('#km-pen', body).value);
      cur.deductions.other = U.parseNum(UI.q('#km-oth', body).value);
      cur.deductions.vatPct = U.parseNum(UI.q('#km-vat', body).value);
      cur.notes = UI.q('#km-note', body).value;
      Store.upsertStatement(cur);
      renderTab(body, c);
    }
    ['#km-ret', '#km-pen', '#km-oth', '#km-vat'].forEach(function (s) {
      var e = UI.q(s, body);
      e.addEventListener('blur', upd);
      e.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') e.blur(); });
    });
    UI.q('#km-note', body).addEventListener('change', function () {
      cur.notes = UI.q('#km-note', body).value;
      Store.upsertStatement(cur);
    });
  }

  function row2(a, b, strong) {
    return '<tr' + (strong ? ' style="background:#f4f8fc"' : '') + '><td' + (strong ? ' class="strong"' : '') + '>' + a +
      '</td><td class="num" style="text-align:left">' + b + '</td></tr>';
  }

  /* ---------- اسکن و مدارک ---------- */
  function tabFiles(body, c) {
    var html = '<div class="card"><div class="card-h"><h2>اسکن و مدارک صورت‌وضعیت</h2>' +
      '<span class="sub">صورت‌وضعیت شماره ' + UI.num(cur.no) + ' — ' + UI.jdate(cur.date) + '</span></div>' +
      '<div class="card-b"><div id="st-files"></div>' +
      '<div class="hint" style="margin-top:8px">فایل‌های اسکن‌شده (PDF یا تصویر) در پوشه داده‌ها بایگانی می‌شوند و بعداً قابل مشاهده و دانلود هستند.</div>' +
      '</div></div>';
    body.innerHTML = html;
    if (global.Inquiries && global.Inquiries.filesPanel) {
      global.Inquiries.filesPanel(UI.q('#st-files', body), 'statement', cur.id, {
        files: cur.files || [],
        onChange: function (list) { cur.files = list; Store.upsertStatement(cur); }
      });
    }
  }

  /* ---------- روکش ---------- */
  function tabCover(body, c) {
    var calc = Store.stCalc(c, cur);
    var con = Store.contractorById(c.contractorId);
    var html = '<div class="card"><div class="card-h"><h2>روکش صورت‌وضعیت</h2>' +
      '<span class="sub">پیش‌نمایش برگه درخواست پرداخت</span></div><div class="card-b">';
    html += '<div class="preview-doc" style="max-height:none">' + coverHtml(c, cur, calc, con) + '</div>';
    html += '</div></div>';
    body.innerHTML = html;
  }

  function coverHtml(c, st, calc, con) {
    var emp = (Store.get().settings.company || {});
    var jd = function (x) { return x ? UI.jdate(x) : '—'; };
    var other = (calc.advanceRecovery || 0) + (calc.penalties || 0) + (calc.other || 0);

    function row(label, value, unit, cls) {
      return '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' +
        '<td class="cov-l">' + label + '</td>' +
        '<td class="cov-v">' + value + '</td>' +
        '<td class="cov-u">' + (unit || '') + '</td></tr>';
    }
    function band(text) {
      return '<tr class="cov-hdr"><td colspan="3">' + text + '</td></tr>';
    }

    var rows = '';
    rows += row('۱- عنوان پروژه', '<b class="cov-proj">' + U.esc(c.project || '—') + '</b>');
    rows += row('۲- پیمانکار', U.esc((con && con.name) || '—'));
    rows += row('۳- شماره قرارداد', U.esc(c.no || '—'));
    rows += row('۴- تاریخ عقد قرارداد', jd(c.date));
    rows += row('۵- مبلغ کل تفاهم‌نامه', UI.money(Store.effAmount(c)), 'ریال');
    rows += row('۶- تاریخ تنظیم صورت‌وضعیت', jd(st.date));
    rows += row('دوره کارکرد', jd(st.periodFrom) + ' الی ' + jd(st.periodTo));
    rows += row('۷- شماره این صورت‌وضعیت', UI.num(st.no));
    rows += row('۸- شماره نامه پیمانکار', U.esc(st.letterNo || '—'));
    rows += row('۹- کارکرد تجمعی بر اساس این صورت‌وضعیت', UI.money(calc.cumGross), 'ریال');
    rows += row('۱۰- کارکرد بر اساس صورت‌وضعیت قبلی', UI.money(calc.prevGross), 'ریال');
    rows += row('۱۱- مبلغ ناخالص قابل پرداخت (تفاضل دو ردیف بالا)', UI.money(calc.periodAmount), 'ریال');
    rows += band('۱۲- کسورات');
    rows += row('۱۳- کسر ۱۰ درصد حسن انجام کار', UI.money(calc.retention), 'ریال');
    rows += row('۱۴- کسور کارگاهی', other ? UI.money(other) : '—', 'ریال');
    rows += row('۱۵- قابل پرداخت بر اساس پیشرفت فیزیکی (پس از اعمال کسورات)', UI.money(calc.net), 'ریال');
    rows += row('۱۶- مالیات بر ارزش افزوده', calc.vat ? UI.money(calc.vat) : '—', 'ریال');
    rows += row('۱۷- مجموع ردیف‌های ۱۵ و ۱۶', UI.money(calc.payable), 'ریال');
    rows += row('۱۸- بابت', U.esc(c.subject || '—'));
    rows += row('۱۹- صورت', 'صورت‌وضعیت شماره ' + UI.num(st.no));
    rows += row('توضیحات', U.esc(st.notes || '—'));

    var signers = [
      ['۱- پیمانکار', '۲- کارشناس اجرایی'],
      ['۳- سرپرست اجرایی', '۴- کارشناس دفتر فنی'],
      ['۵- سرپرست دفتر فنی', '۶- مسئول HSE کارگاه'],
      ['۷- سرپرست کارگاه', '۸- مدیر پروژه']
    ];
    var signRows = signers.map(function (r) {
      return '<tr>' + r.map(function (t) {
        return '<td><div class="cov-sign-t">' + t + '</div>' +
          '<div class="cov-sign-d">تاریخ تأیید: ..................</div>' +
          '<div class="cov-sign-s">امضاء: ..................</div></td>';
      }).join('') + '</tr>';
    }).join('');

    var html = '<div class="cov-wrap">' +
      '<div class="cov-head">' +
      '<div class="cov-logo"><img src="assets/logo.png" alt=""></div>' +
      '<div class="cov-title">درخواست پرداخت صورت وضعیت پیمانکاران جزء</div>' +
      '<div class="cov-box"><div>تاریخ: ' + jd(st.date) + '</div><div>شماره: ' + UI.num(st.no) + '</div></div>' +
      '</div>' +
      '<div class="cov-body">' +
      '<div class="cov-data"><table class="cov-tbl">' + rows + '</table></div>' +
      '<div class="cov-sign"><table class="cov-sign-tbl">' + signRows + '</table></div>' +
      '</div></div>';
    return html;
  }

  /* ---------- خروجی اکسل ---------- */
  function exportXlsx(id) {
    var st = Store.get().statements.filter(function (x) { return x.id === id; })[0];
    if (!st) return;
    var c = Store.contractById(st.contractId);
    if (!c) return;
    if (Store.isServer()) { exportXlsxServer(c, st); return; }
    try {
      var bytes = global.StmtXlsx.build(c, st);
      var con = Store.contractorById(c.contractorId);
      var fname = U.safeFile('صورت وضعیت ' + st.no + ' - ' + ((con && con.name) || '') + ' - ' + (c.no || '')) + '.xlsx';
      U.download(bytes, fname, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      UI.toast('فایل اکسل با ۶ شیت ساخته شد', 'ok');
    } catch (e) {
      console.error(e);
      UI.toast('خطا در ساخت فایل اکسل: ' + e.message, 'err');
    }
  }


  /* ---------- خروجی اکسل با قالب رسمی شرکت (نسخه نصبی) ---------- */
  function stmtPayload(c, st) {
    var con = Store.contractorById(c.contractorId) || {};
    var calc = Store.stCalc(c, st);
    var items = calc.rows.map(function (r, i) {
      return {
        idx: i + 1,
        desc: r.item.desc,
        unit: r.item.unit || '',
        prev_qty: U.round(r.prevQty, 3),
        qty: U.round(r.qty, 3),
        cum_qty: U.round(r.cumQty, 3),
        price: U.parseNum(r.item.price),
        amount: U.round(r.approved, 0),
        note: ''
      };
    });
    var riz = [];
    calc.rows.forEach(function (entry) {
      var it = entry.item;
      (st.riz || []).filter(function (x) { return x.itemId === it.id; }).forEach(function (row) {
        riz.push({
          idx: riz.length + 1,
          desc: row.desc || it.desc,
          unit: row.unit || it.unit || '',
          count: U.parseNum(row.count),
          len: U.parseNum(row.len),
          wid: U.parseNum(row.wid),
          hgt: U.parseNum(row.hgt),
          coef: U.parseNum(row.coef),
          qty: U.round(Store.rizQty(row), 3),
          note: row.note || ''
        });
      });
    });

    return {
      filename: U.safeFile('صورت وضعیت ' + st.no + ' - ' + (con.name || '')),
      contractor: { name: con.name || '' },
      project: c.project || '',
      subject: c.subject || '',
      contract_no: c.no || '',
      contract_date: U.toFa(U.jStr(c.date || '')),
      contract_amount: Store.effAmount(c),
      no: U.parseNum(st.no),
      date: U.toFa(U.jStr(st.date || '')),
      letter_no: st.letterNo || '',
      period_from: U.toFa(U.jStr(st.periodFrom || '')),
      period_to: U.toFa(U.jStr(st.periodTo || '')),
      period_text: 'از ' + U.toFa(U.jStr(st.periodFrom || '')) + ' الی ' + U.toFa(U.jStr(st.periodTo || '')),
      items: items, riz: riz,
      gross: calc.grossApproved,
      cum_gross: calc.cumGross,
      prev_gross: calc.prevGross,
      cum_amount: calc.cumGross,
      period_amount: calc.periodAmount,
      retention: calc.retention,
      retention_pct: calc.retentionPct,
      other_deductions: calc.advanceRecovery + calc.penalties + calc.other,
      net: calc.net,
      vat: calc.vat,
      payable: calc.payable,
      payable_words: U.moneyToWords(calc.payable, 'ریال'),
      notes: st.notes || ''
    };
  }

  function exportXlsxServer(c, st) {
    var payload = stmtPayload(c, st);
    UI.toast('در حال ساخت اکسل با قالب رسمی…');
    fetch('api/statement-xlsx', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) throw new Error('server ' + r.status);
      return r.blob();
    }).then(function (blob) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = payload.filename + '.xlsx';
      document.body.appendChild(a); a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(a.href); }, 1500);
      UI.toast('فایل اکسل با قالب رسمی ساخته شد', 'ok');
    }).catch(function (e) {
      console.error(e);
      UI.toast('خطا در ساخت فایل: ' + e.message, 'err');
    });
  }

  global.Statements = {
    render: render, open: open, newStatementDialog: newStatementDialog, exportXlsx: exportXlsx,
    coverHtml: coverHtml
  };
})(window);
