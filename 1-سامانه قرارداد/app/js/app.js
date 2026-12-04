/* ============================================================
   app.js — مسیریابی، پوسته‌ی برنامه و جزئیات قرارداد
   ============================================================ */
(function (global) {
  'use strict';
  var U = global.U, UI = global.UI, Store = global.Store;

  var TITLES = {
    dashboard: ['داشبورد', 'وضعیت قراردادها، آلارم‌ها و صورت‌وضعیت‌ها'],
    contracts: ['جدول قراردادها', 'مشخصات قرارداد، مبلغ، مدت، وضعیت و آلارم‌ها'],
    new: ['قرارداد جدید', 'ساخت قرارداد با بررسی هوشمند بندها'],
    statements: ['صورت‌وضعیت‌ها', 'ریز متره و شیت‌های خودکار مالی'],
    inquiries: ['استعلام قیمت', 'استعلام پیمانکار، مشاور و مصالح با شرح خدمات و بایگانی اسکن'],
    inquiry: ['فرم استعلام', 'ثبت مشخصات طرف استعلام، شرح خدمات و اقلام'],
    'inquiry-summary': ['خلاصه استعلام‌ها', 'مقایسه استعلام‌های هر حوزه و استعلام تأییدشده'],
    contractors: ['پیمانکاران', 'مشخصات هویتی، بانکی و نماینده'],
    settings: ['تنظیمات', 'مشخصات کارفرما، پیش‌فرض‌ها و پشتیبان‌گیری']
  };

  var current = 'dashboard';
  var lastArg = null;

  function go(view, arg) {
    if (view === 'new') {
      current = 'new';
      setTitle(view);
      setActive('new');
      global.Wizard.openNew();
      return;
    }
    current = view;
    lastArg = arg;
    setTitle(view);
    setActive(view);
    renderCurrent(arg);
  }

  function renderCurrent(arg) {
    var root = UI.q('#view');
    if (current === 'dashboard') global.Dashboard.render(root);
    else if (current === 'contracts') global.Registry.render(root);
    else if (current === 'statements') global.Statements.render(root, arg);
    else if (current === 'inquiries') global.Inquiries.render(root);
    else if (current === 'inquiry') global.Inquiries.openForm(root, (arg && arg.id) || 'new');
    else if (current === 'inquiry-summary') global.Inquiries.renderSummary(root);
    else if (current === 'contractors') global.Registry.renderContractors(root);
    else if (current === 'settings') global.Settings.render(root);
    refreshShell();
  }

  function rerender() { renderCurrent(lastArg); }
  function currentView() { return current; }

  function setTitle(view) {
    var t = TITLES[view] || TITLES.dashboard;
    UI.q('#page-title').textContent = t[0];
    UI.q('#page-sub').textContent = t[1];
  }

  function setActive(view) {
    UI.qa('.nav-item').forEach(function (n) {
      var active = n.getAttribute('data-view') === view;
      n.classList.toggle('active', active);
      if (active) n.setAttribute('aria-current', 'page');
      else n.removeAttribute('aria-current');
    });
  }

  function refreshShell() {
    var db = Store.get();
    var active = db.contracts.filter(function (c) { return c.status === 'approved' || c.status === 'signed'; });
    var alerts = Store.allAlerts();
    UI.q('#sb-contracts').textContent = UI.num(active.length);
    UI.q('#sb-alerts').textContent = UI.num(alerts.length);
    var t = U.todayJ();
    UI.q('#today-box').innerHTML = U.toFa(t.jd + ' ' + U.J.MONTHS[t.jm - 1] + ' ' + t.jy) +
      ' <span style="opacity:.6">|</span> ' + ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'][(new Date().getDay() + 1) % 7];
  }

  /* ================= جزئیات قرارداد ================= */
  function openContract(id) {
    var c = Store.contractById(id);
    if (!c) return;
    var s = Store.stats(c);
    var con = s.contractor;

    var body = '';
    body += '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:12px">' +
      '<div><div style="font-size:15px;font-weight:700">' + U.esc(con ? con.name : '—') + '</div>' +
      '<div style="font-size:12.5px;color:var(--muted);line-height:1.8">' + U.esc(c.subject) + '</div></div>' +
      '<div style="text-align:left">' + UI.statusBadge(c.status) +
      '<div style="font-size:11.5px;color:var(--muted);margin-top:4px">قرارداد ' + U.esc(c.no || '—') + '</div></div></div>';

    body += '<div class="grid g-4" style="gap:8px;margin-bottom:14px">' +
      mini('مبلغ قرارداد', UI.money(s.amount)) +
      mini('تجمعی صورت‌وضعیت', UI.money(s.cum.approved)) +
      mini('باقیمانده', UI.money(s.remaining)) +
      mini('روز باقیمانده', s.daysLeft === null ? '—' : UI.num(s.daysLeft)) +
      '</div>';

    body += '<div class="grid g-2" style="gap:12px;margin-bottom:14px">' +
      '<div style="font-size:12.5px;line-height:2">' +
      '<div><span style="color:var(--muted)">تاریخ قرارداد:</span> ' + UI.jdate(c.date) + '</div>' +
      '<div><span style="color:var(--muted)">شروع:</span> ' + UI.jdate(c.startDate) + '</div>' +
      '<div><span style="color:var(--muted)">پایان:</span> ' + UI.jdate(s.end) +
      (Store.addendaDays(c) ? ' <span class="badge b-info">+' + UI.num(Store.addendaDays(c)) + ' روز الحاقیه</span>' : '') + '</div>' +
      '<div><span style="color:var(--muted)">مدت:</span> ' + UI.num(Store.effDuration(c)) + ' روز</div>' +
      '</div>' +
      '<div style="font-size:12.5px;line-height:2">' +
      '<div><span style="color:var(--muted)">پیشرفت مالی:</span> ' + UI.pct(s.progress) + '</div>' +
      '<div><span style="color:var(--muted)">صورت‌وضعیت‌ها:</span> ' + UI.num(s.cum.count) + ' مورد</div>' +
      '<div><span style="color:var(--muted)">دوره تضمین:</span> ' + UI.num(c.guaranteeMonths || 0) + ' ماه</div>' +
      '<div><span style="color:var(--muted)">تضمین:</span> ' + UI.num(c.pay.bondPct || 0) + '٪</div>' +
      '</div></div>';

    if (s.alerts.length) {
      body += '<div style="margin-bottom:12px">' + s.alerts.map(function (a) {
        return UI.alertBox(a.level, U.esc(a.text), U.esc(a.hint || ''));
      }).join('') + '</div>';
    }

    // الحاقیه‌ها
    body += '<div class="section-title">الحاقیه‌ها</div>';
    if ((c.addenda || []).length) {
      body += '<table class="tbl tbl-compact"><thead><tr><th>#</th><th>تاریخ</th><th>افزایش مبلغ</th>' +
        '<th>تمدید (روز)</th><th>توضیح</th><th></th></tr></thead><tbody>' +
        c.addenda.map(function (a, i) {
          return '<tr><td class="num">' + UI.num(i + 1) + '</td><td class="num">' + UI.jdate(a.date) + '</td>' +
            '<td class="num">' + UI.money(a.amountDelta) + '</td>' +
            '<td class="num">' + UI.num(a.daysDelta || 0) + '</td>' +
            '<td style="font-size:11.5px">' + U.esc(a.note || '') + '</td>' +
            '<td><button class="btn btn-xs btn-ghost" data-deladd="' + a.id + '">×</button></td></tr>';
        }).join('') + '</tbody></table>';
    } else {
      body += '<p style="font-size:12.5px;color:var(--muted);margin:0 0 8px">الحاقیه‌ای ثبت نشده است.</p>';
    }
    body += '<button class="btn btn-ghost btn-sm" id="btn-add-addendum">+ ثبت الحاقیه</button>';

    body += '<div class="section-title">تغییر وضعیت</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
      '<button class="btn btn-ghost btn-sm" data-st="signed">امضا شد</button>' +
      '<button class="btn btn-ghost btn-sm" data-st="approved">تأیید شد</button>' +
      '<button class="btn btn-ghost btn-sm" data-st="draft">بازگشت به پیش‌نویس</button>' +
      '<button class="btn btn-danger btn-sm" data-st="canceled">لغو قرارداد</button>' +
      '</div>';

    body += '<div class="sub-h">اسکن و مدارک قرارداد</div><div id="c-files"></div>';

    var m = UI.modal({
      title: 'جزئیات قرارداد',
      size: 'wide',
      body: body,
      footer:
        '<button class="btn btn-primary" data-act="docx">' + UI.ICONS.download + ' فایل Word</button>' +
        '<button class="btn btn-ghost" data-act="preview">' + UI.ICONS.eye + ' پیش‌نمایش</button>' +
        '<button class="btn btn-ghost" data-act="edit">ویرایش</button>' +
        '<button class="btn btn-ghost" data-act="stmt">صورت‌وضعیت</button>' +
        '<div style="flex:1"></div>' +
        '<button class="btn btn-danger" data-act="del">حذف</button>'
    });

    if (global.Inquiries && global.Inquiries.filesPanel) {
      global.Inquiries.filesPanel(UI.q('#c-files', m.root), 'contract', c.id, {
        files: c.files || [],
        onChange: function (list) { c.files = list; Store.upsertContract(c); }
      });
    }

    m.root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (b) {
        var a = b.getAttribute('data-act');
        if (a === 'docx') global.Wizard.buildDocx(c);
        if (a === 'preview') { m.close(); global.Wizard.previewContract(c.id); }
        if (a === 'edit') { m.close(); editContract(c.id); }
        if (a === 'stmt') { m.close(); go('statements', c.id); }
        if (a === 'del') {
          UI.confirm('قرارداد <b>' + U.esc(c.no || '') + '</b> و همه صورت‌وضعیت‌های آن حذف شود؟',
            { danger: true, yes: 'حذف' }).then(function (ok) {
            if (!ok) return;
            Store.removeContract(c.id);
            m.close();
            UI.toast('قرارداد حذف شد', 'ok');
            rerender();
          });
        }
        return;
      }

      var sb = e.target.closest('[data-st]');
      if (sb) {
        var st = sb.getAttribute('data-st');
        if (st === 'canceled') {
          UI.prompt('دلیل لغو قرارداد', 'توضیح لغو (اختیاری)', c.cancelNote || '').then(function (txt) {
            if (txt === null) return;
            c.status = 'canceled';
            c.cancelDate = U.jStr(U.todayJ());
            c.cancelNote = txt;
            Store.upsertContract(c);
            m.close();
            UI.toast('قرارداد لغو شد', 'ok');
            rerender();
          });
        } else {
          c.status = st;
          if (st === 'signed') c.signDate = c.signDate || U.jStr(U.todayJ());
          if (st === 'approved') c.approveDate = U.jStr(U.todayJ());
          if (st === 'draft') { c.signDate = ''; c.approveDate = ''; }
          Store.upsertContract(c);
          m.close();
          UI.toast('وضعیت به‌روزرسانی شد', 'ok');
          rerender();
        }
        return;
      }

      var da = e.target.closest('[data-deladd]');
      if (da) {
        c.addenda = c.addenda.filter(function (x) { return x.id !== da.getAttribute('data-deladd'); });
        Store.upsertContract(c);
        m.close();
        openContract(id);
        return;
      }

      if (e.target.closest('#btn-add-addendum')) {
        m.close();
        addendumForm(c);
      }
    });

    function mini(l, v) {
      return '<div style="background:var(--panel-2);border-radius:9px;padding:8px 10px">' +
        '<div style="font-size:11px;color:var(--muted)">' + l + '</div>' +
        '<div style="font-size:13px;font-weight:700">' + v + '</div></div>';
    }
  }

  function addendumForm(c) {
    var no = (c.addenda || []).length + 1;
    var m = UI.modal({
      title: 'ثبت الحاقیه شماره ' + UI.num(no),
      body:
        '<div class="alert info"><div class="ico">i</div><div>' +
        '<span class="msg">الحاقیه مبلغ/مدت قرارداد را اصلاح می‌کند و در محاسبات باقیمانده و آلارم‌ها لحاظ می‌شود.</span></div></div>' +
        '<div class="row-2">' +
        '<div class="field"><label>تاریخ الحاقیه</label><input class="input" data-type="jalali" id="ad-date" value="' + U.jStr(U.todayJ()) + '"></div>' +
        '<div class="field"><label>افزایش مبلغ (ریال) — کاهش با منفی</label><input class="input num" id="ad-amt" placeholder="۰"></div>' +
        '</div>' +
        '<div class="field"><label>تمدید مدت (روز) — کاهش با منفی</label><input class="input num" id="ad-days" placeholder="۰"></div>' +
        '<div class="field"><label>موضوع / توضیح الحاقیه</label><textarea class="textarea" id="ad-note" placeholder="مثال: افزایش حجم دیوار برشی و تمدید مدت"></textarea></div>',
      footer: '<button class="btn btn-primary" data-act="ok">ثبت الحاقیه</button>' +
        '<button class="btn btn-ghost" data-act="no">انصراف</button>'
    });
    UI.initForm(m.root);
    m.root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.getAttribute('data-act') === 'no') { m.close(); return; }
      var a = {
        id: U.uid('ad'), no: no,
        date: U.jStr(U.jParse(UI.q('#ad-date', m.root).value) || U.todayJ()),
        amountDelta: U.parseNum(UI.q('#ad-amt', m.root).value),
        daysDelta: Math.round(U.parseNum(UI.q('#ad-days', m.root).value)),
        note: UI.q('#ad-note', m.root).value.trim()
      };
      c.addenda = c.addenda || [];
      c.addenda.push(a);
      Store.upsertContract(c);
      m.close();
      UI.toast('الحاقیه ثبت شد', 'ok');
      rerender();
    });
  }

  function editContract(id) {
    current = 'new';
    setActive('new');
    setTitle('new');
    global.Wizard.openEdit(id);
  }

  function openStatement(id) {
    current = 'statements';
    setActive('statements');
    setTitle('statements');
    global.Statements.open(id);
  }

  /* ================= راه‌اندازی ================= */
  function updateSaveState() {
    var el = UI.q('#save-state');
    if (!el) return;
    if (Store.isServer()) {
      var st = Store.saveState();
      var cls = 'save-state ok';
      var txt = 'پوشه مشترک — نسخه ' + UI.num(Store.rev() || 1);
      if (st === 'error') { cls = 'save-state err'; txt = 'خطا در ذخیره روی سرور'; }
      else if (st === 'saving') { cls = 'save-state'; txt = 'در حال ذخیره…'; }
      else if (st === 'conflict') { cls = 'save-state err'; txt = 'هم‌زمانی ویرایش — نسخه ' + UI.num(Store.rev() || 1); }
      el.className = cls;
      el.innerHTML = '<span class="dot"></span>' + txt;
      el.title = 'همه کسانی که این پوشه را باز می‌کنند همین داده را می‌بینند';
    } else {
      el.className = 'save-state';
      el.innerHTML = '<span class="dot"></span> ذخیره در حافظه مرورگر';
      el.title = '';
    }
  }

  // وقتی تغییرات من و همکارم هم‌زمان بود و با هم ذخیره شدند
  function onMerge() {
    updateSaveState();
    UI.toast('تغییرات شما و همکارتان با هم ذخیره شد', 'ok');
    var busy = current === 'new' ||
      document.querySelectorAll('#modal-host .modal-overlay').length > 0;
    if (!busy) renderCurrent();
  }

  // قطع/وصل شدن ارتباط با سرور مشترک
  function onConnection(ok) {
    var el = UI.q('#save-state');
    if (!el) return;
    if (!ok) {
      el.className = 'save-state err';
      el.innerHTML = '<span class="dot"></span>قطع ارتباط با سرور';
      el.title = 'رایانه‌ای که برنامه روی آن اجراست خاموش یا بسته شده است';
      UI.toast('ارتباط با سرور قطع شد؛ تا روشن‌شدن آن، تغییرات ذخیره نمی‌شوند', 'err');
    } else {
      UI.toast('ارتباط با سرور برقرار شد', 'ok');
      updateSaveState();
    }
  }

  // وقتی کاربر دیگری در شبکه ذخیره می‌کند
  function onRemoteChange(conflict) {
    updateSaveState();
    var busy = current === 'new' ||
      document.querySelectorAll('#modal-host .modal-overlay').length > 0;
    if (busy) {
      UI.toast(conflict
        ? 'همکار شما هم‌زمان ذخیره کرد؛ داده‌های جدید در پس‌زمینه بارگذاری شد'
        : 'داده‌ها توسط همکار شما به‌روز شد', 'warn');
      return;
    }
    renderCurrent();
    UI.toast(conflict
      ? 'نسخه همکار شما اعمال شد و صفحه به‌روز شد'
      : 'آخرین تغییرات همکارانتان بارگذاری شد', conflict ? 'warn' : 'ok');
  }

  function init() {
    global.officeTheme();
    Store.init(function () {
      UI.qa('.nav-item').forEach(function (n) {
        n.addEventListener('click', function () { go(n.getAttribute('data-view')); });
      });
      UI.q('#btn-new').addEventListener('click', function () { go('new'); });
      UI.q('#btn-backup').addEventListener('click', function () { go('settings'); });

      document.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
          e.preventDefault();
          go('contracts');
          setTimeout(function () {
            var f = UI.q('#f-q');
            if (f) f.focus();
          }, 60);
        }
      });

      go('dashboard');
      updateSaveState();
    });
  }

  global.App = {
    go: go, rerender: rerender, refreshShell: refreshShell,
    currentView: currentView,
    onSaveState: function () { updateSaveState(); },
    onRemoteChange: onRemoteChange,
    onMerge: onMerge,
    onConnection: onConnection,
    openContract: openContract, editContract: editContract, openStatement: openStatement,
    addendumForm: addendumForm
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
